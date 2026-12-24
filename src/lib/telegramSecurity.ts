/**
 * Security utilities for Telegram Bot API webhook verification, stream-bounded body reading,
 * sender/chat access control, HTML escaping, and strict notification reply parsing.
 *
 * Compatible with Cloudflare Workers (Web Crypto API & Web Streams) and Node.js 20+.
 */

import { isValidEmail } from "./apiSecurity";

const TELEGRAM_WEBHOOK_SECRET_RE = /^[A-Za-z0-9_-]{1,256}$/;
const TELEGRAM_USER_ID_RE = /^\d{1,20}$/;
const REQUEST_ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
const EMAIL_VALUE_RE = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/;

const BLOCKED_RECIPIENT_EMAILS = new Set([
  "kontakt@calcupdf.com",
  "noreply@calcupdf.com",
  "no-reply@calcupdf.com",
  "nieznany@nadawca",
]);

const BLOCKED_RECIPIENT_DOMAINS = new Set([
  "localhost",
  "localhost.localdomain",
  "local",
  "internal",
  "invalid",
  "example",
]);

/**
 * Validates that a Telegram webhook secret complies with Telegram Bot API spec:
 * 1-256 characters using only A-Z, a-z, 0-9, _ and -.
 */
export function isValidTelegramWebhookSecret(secret: string): boolean {
  return TELEGRAM_WEBHOOK_SECRET_RE.test(secret);
}

/**
 * Constant-time string comparison using SHA-256 digests + fixed-length XOR accumulation.
 * Prevents timing side-channels including length leaks; uses only Web Crypto API.
 */
export async function timingSafeEqualStrings(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

/**
 * Reads a JSON object from `Request` while enforcing a hard byte limit directly
 * on the underlying ReadableStream (does NOT trust `Content-Length` alone).
 */
export async function readStreamBoundedJson<T = Record<string, unknown>>(
  req: Request,
  maxBytes: number
): Promise<{ ok: true; data: T } | { ok: false; status: 400 | 413; error: string }> {
  const declaredLen = req.headers.get("content-length");
  if (declaredLen !== null) {
    const parsedLen = Number(declaredLen);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large" };
    }
  }

  let rawBytes: Uint8Array;
  if (req.body) {
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, status: 413, error: "Payload too large" };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, status: 400, error: "Unable to read request body" };
    } finally {
      reader.releaseLock();
    }

    rawBytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      rawBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    let text: string;
    try {
      text = await req.text();
    } catch {
      return { ok: false, status: 400, error: "Unable to read request body" };
    }
    rawBytes = new TextEncoder().encode(text);
    if (rawBytes.byteLength > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large" };
    }
  }

  let rawText: string;
  try {
    rawText = new TextDecoder("utf-8", { fatal: true }).decode(rawBytes);
  } catch {
    return { ok: false, status: 400, error: "Invalid UTF-8 payload" };
  }

  if (!rawText.trim()) {
    return { ok: false, status: 400, error: "Empty request body" };
  }

  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: "Expected JSON object" };
    }
    return { ok: true, data: parsed as T };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON" };
  }
}

/**
 * Parses `TELEGRAM_ALLOWED_USER_IDS` (comma/semicolon/whitespace separated numeric Telegram user IDs).
 */
export function parseAllowedTelegramUserIds(raw: string | undefined): ReadonlySet<string> {
  const out = new Set<string>();
  if (!raw) return out;
  for (const part of raw.split(/[\s,;]+/)) {
    const cleaned = part.trim();
    if (cleaned && TELEGRAM_USER_ID_RE.test(cleaned)) {
      out.add(cleaned);
    }
  }
  return out;
}

/**
 * Returns true if the Telegram chat represents a group, supergroup, or channel
 * (negative chat ID or non-private chat.type).
 */
export function isTelegramGroupChat(chatId: string, chatType?: string): boolean {
  if (chatId.startsWith("-")) return true;
  if (chatType && chatType !== "private") return true;
  return false;
}

/**
 * Strict HTML escaping to prevent HTML injection in outbound email templates.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Validates that an outbound recipient email address is syntactically valid,
 * free of control characters, and not an internal/self-loop address.
 */
export function isAllowedReplyRecipientEmail(email: string): boolean {
  const cleaned = email.trim().toLowerCase();
  if (!cleaned || cleaned.length > 254) return false;
  if (/[\r\n\0\t<>,"';:]/.test(cleaned)) return false;
  if (!isValidEmail(cleaned)) return false;
  if (BLOCKED_RECIPIENT_EMAILS.has(cleaned)) return false;

  const atIdx = cleaned.lastIndexOf("@");
  if (atIdx < 1) return false;
  const domain = cleaned.slice(atIdx + 1);
  if (
    BLOCKED_RECIPIENT_DOMAINS.has(domain) ||
    domain.endsWith(".local") ||
    domain.endsWith(".internal") ||
    domain.endsWith(".localhost")
  ) {
    return false;
  }

  return true;
}

export interface TelegramReplySourceMessage {
  from?: {
    id?: number | string;
    is_bot?: boolean;
  };
  text?: string;
  caption?: string;
}

export type ParsedReplyTargetResult =
  | {
      ok: true;
      sourceType: "contact_form" | "incoming_email";
      email: string;
      subject: string;
      ticketId: string | null;
    }
  | {
      ok: false;
      code:
        | "NOT_BOT_NOTIFICATION"
        | "UNRECOGNIZED_NOTIFICATION"
        | "INVALID_EMAIL"
        | "INVALID_TICKET_ID";
      userMessage: string;
    };

/**
 * Strictly extracts the reply target ONLY from authentic CalcuPDF bot notification messages:
 * 1. Contact form notifications (`/api/contact`):
 *      📩 CalcuPDF - Nowa wiadomość (...)
 *      👤 Od: ...
 *      📧 E-mail: <email>
 *      🆔 ID: <requestId>
 * 2. Incoming email notifications (`cloudflare-email-worker/email-to-telegram.js`):
 *      📥 Nowy e-mail na kontakt@calcupdf.com
 *      📧 E-mail: <email>
 *      📌 Temat: <subject>
 *
 * Security invariants:
 * - Verifies `reply_to_message.from.is_bot === true` and `from.id === expectedBotId` (derived from token).
 * - Inspects ONLY the structured header block before the first blank line (`\n\n`), so customer
 *   message body text cannot spoof `E-mail:` or `Temat:` headers.
 * - Rejects arbitrary user messages (no loose fallback regex).
 * - Strictly validates recipient email and contact ticket ID format.
 */
export function parseTrustedNotificationReply(
  replyToMessage: TelegramReplySourceMessage | undefined,
  expectedBotId: string
): ParsedReplyTargetResult {
  if (!replyToMessage) {
    return {
      ok: false,
      code: "NOT_BOT_NOTIFICATION",
      userMessage: "ℹ️ Aby wysłać odpowiedź e-mail, kliknij „Odpowiedz” (Reply) na powiadomienie bota od klienta.",
    };
  }

  const from = replyToMessage.from;
  if (!from || from.is_bot !== true || String(from.id ?? "") !== expectedBotId) {
    return {
      ok: false,
      code: "NOT_BOT_NOTIFICATION",
      userMessage:
        "⛔ Można odpowiadać wyłącznie na oryginalne powiadomienia wygenerowane przez bota CalcuPDF (nie na zwykłe wiadomości czatu).",
    };
  }

  const fullText = (replyToMessage.text || replyToMessage.caption || "").replace(/\r\n/g, "\n");
  if (!fullText.trim()) {
    return {
      ok: false,
      code: "UNRECOGNIZED_NOTIFICATION",
      userMessage: "⚠️ Powiadomienie nie zawiera rozpoznawalnych danych klienta.",
    };
  }

  // Only inspect structured header lines above the first blank line separator
  const headerBlock = fullText.split(/\n\s*\n/, 1)[0] || "";
  const headerLines = headerBlock.split("\n").map((l) => l.trim()).filter(Boolean);
  if (headerLines.length < 2) {
    return {
      ok: false,
      code: "UNRECOGNIZED_NOTIFICATION",
      userMessage: "⚠️ Nie rozpoznano nagłówka powiadomienia CalcuPDF.",
    };
  }

  const firstLine = headerLines[0];
  let sourceType: "contact_form" | "incoming_email" | null = null;
  if (firstLine.startsWith("📩 CalcuPDF")) {
    sourceType = "contact_form";
  } else if (firstLine.startsWith("📥 Nowy e-mail na kontakt@calcupdf.com")) {
    sourceType = "incoming_email";
  }

  if (!sourceType) {
    return {
      ok: false,
      code: "UNRECOGNIZED_NOTIFICATION",
      userMessage:
        "⛔ Odpowiedzi e-mail są dozwolone wyłącznie dla powiadomień z formularza /kontakt lub poczty kontakt@calcupdf.com.",
    };
  }

  let extractedEmail: string | null = null;
  let subject = "Odpowiedź z CalcuPDF";
  let ticketId: string | null = null;
  let hasIdLine = false;

  for (const line of headerLines.slice(1)) {
    if (!extractedEmail && /^📧\s*e-?mail\s*:/i.test(line)) {
      const valuePart = line.replace(/^📧\s*e-?mail\s*:\s*/i, "").trim();
      const match = valuePart.match(EMAIL_VALUE_RE);
      if (match) {
        extractedEmail = match[1].trim().toLowerCase();
      }
    } else if (/^📌\s*(?:temat|subject)\s*:/i.test(line)) {
      const cleaned = line
        .replace(/^📌\s*(?:temat|subject)\s*:\s*/i, "")
        .replace(/[\r\n\0\t]/g, " ")
        .replace(/<[^>]*>/g, "")
        .trim()
        .slice(0, 140);
      if (cleaned && cleaned !== "(bez tematu)") {
        subject = /^re:/i.test(cleaned) ? cleaned : `Re: ${cleaned}`;
      }
    } else if (/^🆔\s*id\s*:/i.test(line)) {
      hasIdLine = true;
      const rawId = line.replace(/^🆔\s*id\s*:\s*/i, "").trim();
      if (REQUEST_ID_RE.test(rawId)) {
        ticketId = rawId;
      } else {
        return {
          ok: false,
          code: "INVALID_TICKET_ID",
          userMessage: "⚠️ Nieprawidłowy identyfikator zgłoszenia w powiadomieniu.",
        };
      }
    }
  }

  if (sourceType === "contact_form" && !hasIdLine) {
    return {
      ok: false,
      code: "INVALID_TICKET_ID",
      userMessage: "⚠️ Brak wymaganego identyfikatora zgłoszenia w powiadomieniu z formularza.",
    };
  }

  if (!extractedEmail || !isAllowedReplyRecipientEmail(extractedEmail)) {
    return {
      ok: false,
      code: "INVALID_EMAIL",
      userMessage: "⚠️ Adres e-mail odbiorcy w powiadomieniu jest nieprawidłowy lub niedozwolony.",
    };
  }

  if (sourceType === "contact_form" && ticketId && subject === "Odpowiedź z CalcuPDF") {
    subject = `Re: Zgłoszenie CalcuPDF [${ticketId}]`;
  }

  return {
    ok: true,
    sourceType,
    email: extractedEmail,
    subject: subject.slice(0, 160),
    ticketId,
  };
}
