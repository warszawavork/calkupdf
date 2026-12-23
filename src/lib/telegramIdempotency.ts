/**
 * Pure, runtime-agnostic cryptographic fingerprinting, canonical Resend payload builder,
 * idempotency-key generator, and Resend HTTP response classifier (P0-05).
 *
 * Compatible with Cloudflare Workers (Web Crypto API) and Node.js 20+.
 *
 * Security invariants:
 * - Derives a dedicated HMAC-SHA256 key from `TELEGRAM_WEBHOOK_SECRET` via HKDF-SHA256
 *   with fixed domain separation info (`calcupdf/telegram-email-fingerprint/v1`).
 *   Never uses the raw webhook secret directly as an HMAC key.
 * - Fingerprint is deterministic across retries and contains zero PII or secrets.
 * - Resend `Idempotency-Key` is deterministic, <= 256 chars, PII-free, and never rotated on retry.
 * - Canonical Resend payload contains zero volatile timestamps or random IDs.
 */

import { timingSafeEqualStrings } from "./telegramSecurity";

export const TELEGRAM_IDEMPOTENCY_DO_NAME = "calcupdf-telegram-email-idempotency-v1";
export const TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY = "email_reply" as const;
export const RESEND_IDEMPOTENCY_KEY_PREFIX = "calcupdf:telegram-reply:v1:";
export const RESEND_MAX_IDEMPOTENCY_KEY_LEN = 256;

export const FINGERPRINT_HKDF_SALT = "calcupdf-hkdf-salt-v1";
export const FINGERPRINT_HKDF_INFO = "calcupdf/telegram-email-fingerprint/v1";

/** Lease duration for an in-flight Resend request (strictly above 8 s fetch timeout). */
export const IDEMPOTENCY_LEASE_MS = 30_000;
/** Safe automated retry window: 23 hours (strictly below Resend's 24-hour retention). */
export const RESEND_RETRY_SAFE_WINDOW_MS = 23 * 60 * 60 * 1000;
/** Retention window for terminal states (`RESEND_ACCEPTED`, `FAILED_PERMANENT`). */
export const RETENTION_TERMINAL_MS = 180 * 24 * 60 * 60 * 1000;
/** Small cleanup batch size to avoid blocking webhook traffic. */
export const CLEANUP_BATCH_SIZE = 100;
/** Cap Retry-After propagation from upstream 429 responses. */
export const MAX_RETRY_AFTER_SEC = 120;

export type TelegramIdempotencyOperation = typeof TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY;

export type TelegramIdempotencyStatus =
  | "PROCESSING"
  | "RESEND_ACCEPTED"
  | "RETRYABLE_UNCERTAIN"
  | "FAILED_PERMANENT"
  | "MANUAL_REVIEW";

export interface CanonicalResendReplyPayload {
  from: string;
  to: [string];
  reply_to: string;
  subject: string;
  text: string;
  html: string;
}

const UPDATE_ID_STR_RE = /^(?:0|[1-9]\d{0,15})$/;
const FINGERPRINT_HEX_RE = /^[0-9a-f]{64}$/;
const RESEND_MESSAGE_ID_RE = /^[A-Za-z0-9._-]{1,128}$/;

/**
 * Strictly validates Telegram `update_id`.
 * Rejects non-integers, negatives, strings, floats, and values outside JS safe integer range
 * so no silent precision loss can ever occur during JSON parsing or conversion.
 */
export function parseValidTelegramUpdateId(raw: unknown): string | null {
  if (typeof raw !== "number" || !Number.isSafeInteger(raw) || raw < 0) {
    return null;
  }
  const asString = String(raw);
  if (!UPDATE_ID_STR_RE.test(asString)) {
    return null;
  }
  return asString;
}

export function isValidUpdateIdString(updateId: unknown): updateId is string {
  if (typeof updateId !== "string" || !UPDATE_ID_STR_RE.test(updateId)) {
    return false;
  }
  const asNum = Number(updateId);
  return Number.isSafeInteger(asNum) && asNum >= 0 && String(asNum) === updateId;
}

export function isValidOperation(operation: unknown): operation is TelegramIdempotencyOperation {
  return operation === TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY;
}

export function isValidFingerprint(fp: unknown): fp is string {
  return typeof fp === "string" && FINGERPRINT_HEX_RE.test(fp);
}

/**
 * Builds the deterministic Resend `Idempotency-Key` for one logical Telegram reply update.
 * Format: `calcupdf:telegram-reply:v1:<update_id>` (zero PII, zero secrets, <= 256 chars).
 */
export function buildResendIdempotencyKey(updateId: string): string {
  if (!isValidUpdateIdString(updateId)) {
    throw new Error("INVALID_UPDATE_ID");
  }
  const key = `${RESEND_IDEMPOTENCY_KEY_PREFIX}${updateId}`;
  if (key.length > RESEND_MAX_IDEMPOTENCY_KEY_LEN) {
    throw new Error("IDEMPOTENCY_KEY_TOO_LONG");
  }
  return key;
}

/**
 * Builds a deterministic, canonical Resend payload object with fixed property order.
 * Contains zero current timestamps or random identifiers so retries produce identical bytes.
 */
export function buildCanonicalResendReplyPayload(input: {
  from: string;
  toEmail: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}): CanonicalResendReplyPayload {
  return {
    from: input.from,
    to: [input.toEmail.trim().toLowerCase()],
    reply_to: input.replyTo ?? "kontakt@calcupdf.com",
    subject: input.subject,
    text: input.text,
    html: input.html,
  };
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

/**
 * Derives a dedicated HMAC-SHA256 key from `TELEGRAM_WEBHOOK_SECRET` using HKDF-SHA256
 * with fixed salt and domain-separated `info`.
 */
async function deriveFingerprintHmacKey(webhookSecret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    "raw",
    toArrayBuffer(enc.encode(webhookSecret)),
    "HKDF",
    false,
    ["deriveKey"]
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: toArrayBuffer(enc.encode(FINGERPRINT_HKDF_SALT)),
      info: toArrayBuffer(enc.encode(FINGERPRINT_HKDF_INFO)),
    },
    baseKey,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    false,
    ["sign"]
  );
}

/**
 * Computes deterministic HMAC-SHA256 payload fingerprint for persistent idempotency checks.
 * Only this hex digest is stored in SQLite — never the email address or message body.
 */
export async function computeResendPayloadFingerprint(
  webhookSecret: string,
  updateId: string,
  operation: TelegramIdempotencyOperation,
  payload: CanonicalResendReplyPayload
): Promise<string> {
  if (!webhookSecret) {
    throw new Error("MISSING_WEBHOOK_SECRET");
  }
  if (!isValidUpdateIdString(updateId)) {
    throw new Error("INVALID_UPDATE_ID");
  }
  if (!isValidOperation(operation)) {
    throw new Error("INVALID_OPERATION");
  }

  const canonical = JSON.stringify([
    operation,
    updateId,
    payload.from,
    payload.to,
    payload.reply_to,
    payload.subject,
    payload.text,
    payload.html,
  ]);
  const hmacKey = await deriveFingerprintHmacKey(webhookSecret);
  const sig = await globalThis.crypto.subtle.sign(
    "HMAC",
    hmacKey,
    toArrayBuffer(new TextEncoder().encode(canonical))
  );
  return bytesToHex(new Uint8Array(sig));
}

export async function fingerprintsEqualConstantTime(a: string, b: string): Promise<boolean> {
  if (!isValidFingerprint(a) || !isValidFingerprint(b)) return false;
  return timingSafeEqualStrings(a, b);
}

/**
 * Safely extracts a validated Resend message ID from a parsed JSON response object.
 * Never returns raw error bodies or untrusted arbitrary text.
 */
export function extractSafeResendMessageId(body: unknown): string | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const rawId = (body as Record<string, unknown>).id;
  if (typeof rawId !== "string") return null;
  const trimmed = rawId.trim();
  return RESEND_MESSAGE_ID_RE.test(trimmed) ? trimmed : null;
}

export function parseBoundedRetryAfterSeconds(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (!/^\d{1,6}$/.test(trimmed)) return null;
  const sec = Number(trimmed);
  if (!Number.isFinite(sec) || sec <= 0) return null;
  return Math.min(sec, MAX_RETRY_AFTER_SEC);
}

export type ResendClassification =
  | {
      kind: "RESEND_ACCEPTED";
      messageId: string | null;
    }
  | {
      kind: "RETRYABLE_UNCERTAIN";
      reason: "CONCURRENT_IDEMPOTENT_REQUEST" | "RATE_LIMITED" | "UPSTREAM_5XX" | "NETWORK_OR_TIMEOUT";
      retryAfterSec: number | null;
    }
  | {
      kind: "MANUAL_REVIEW";
      reason: "INVALID_IDEMPOTENT_REQUEST" | "UNKNOWN_CONFLICT_409";
    }
  | {
      kind: "FAILED_PERMANENT";
      reason: "PERMANENT_4XX";
    };

/**
 * Classifies Resend API HTTP responses without ever logging or returning raw response bodies.
 */
export function classifyResendHttpResponse(
  status: number,
  parsedBody: unknown,
  retryAfterHeader: string | null
): ResendClassification {
  if (status >= 200 && status < 300) {
    return {
      kind: "RESEND_ACCEPTED",
      messageId: extractSafeResendMessageId(parsedBody),
    };
  }

  if (status === 409) {
    const errName =
      parsedBody && typeof parsedBody === "object" && !Array.isArray(parsedBody)
        ? String((parsedBody as Record<string, unknown>).name ?? "").trim()
        : "";

    if (errName === "concurrent_idempotent_requests") {
      return {
        kind: "RETRYABLE_UNCERTAIN",
        reason: "CONCURRENT_IDEMPOTENT_REQUEST",
        retryAfterSec: parseBoundedRetryAfterSeconds(retryAfterHeader) ?? 5,
      };
    }

    if (errName === "invalid_idempotent_request") {
      return {
        kind: "MANUAL_REVIEW",
        reason: "INVALID_IDEMPOTENT_REQUEST",
      };
    }

    // Unknown 409 conflict: fail safe to MANUAL_REVIEW rather than blind-retrying
    return {
      kind: "MANUAL_REVIEW",
      reason: "UNKNOWN_CONFLICT_409",
    };
  }

  if (status === 429) {
    return {
      kind: "RETRYABLE_UNCERTAIN",
      reason: "RATE_LIMITED",
      retryAfterSec: parseBoundedRetryAfterSeconds(retryAfterHeader) ?? 15,
    };
  }

  if (status >= 500) {
    return {
      kind: "RETRYABLE_UNCERTAIN",
      reason: "UPSTREAM_5XX",
      retryAfterSec: parseBoundedRetryAfterSeconds(retryAfterHeader),
    };
  }

  // Remaining 4xx (e.g. 400, 401, 403, 422): permanent failure, no blind retry
  return {
    kind: "FAILED_PERMANENT",
    reason: "PERMANENT_4XX",
  };
}
