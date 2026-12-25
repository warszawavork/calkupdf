/**
 * Hardened server-side handler for `/api/tally-webhook`.
 *
 * Enforced processing pipeline:
 * 1. POST-only (HTTP 405 for other methods), `Content-Type: application/json` (HTTP 415).
 * 2. Trusted Cloudflare IP (`cf-connecting-ip`) isolate-scoped rate limiting.
 * 3. Mandatory `TALLY_WEBHOOK_SECRET` check (FAIL CLOSED HTTP 503 in all environments).
 * 4. Mandatory `tally-signature` header check before reading body (HTTP 401).
 * 5. Stream-bounded raw byte read (256 KB max, never trusts `Content-Length` alone -> HTTP 413).
 * 6. Constant-time HMAC-SHA256 verification on exact raw bytes -> HTTP 401 on mismatch.
 * 7. JSON parse + strict 13-field Tally payload validation -> HTTP 400 on invalid data.
 * 8. Dedicated Firebase Authentication ID Token (`accounts:signInWithPassword`) with strict
 *    `localId === TALLY_WEBHOOK_UID` check (FAIL CLOSED -> HTTP 503/502, zero anonymous fallback).
 * 9. Authenticated Firestore REST API create (`Authorization: Bearer <ID_TOKEN>`) governed by
 *    Firestore Security Rules, with single retry on 401 expired token and 409 duplicate handling.
 */

import { NextResponse } from "next/server";
import { fetchWithTimeout } from "./cloudflareFetch";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  logApiEvent,
  rateLimitHeaders,
} from "./apiSecurity";
import {
  getTallyFirebaseIdToken,
  invalidateTallyFirebaseTokenCache,
} from "./tallyFirebaseAuth";
import {
  parseTallyWebhookPayload,
  toFirestoreRestDocument,
  verifyTallySignature,
} from "./tallyWebhook";

const ROUTE_NAME = "/api/tally-webhook";
export const MAX_TALLY_WEBHOOK_BYTES = 256 * 1024; // 256 KB
const WEBHOOK_LIMIT_PER_MIN = 30;
const FIRESTORE_TIMEOUT_MS = 8_000;

export interface TallyWebhookDeps {
  env?: Record<string, string | undefined>;
  nowMs?: number;
  authFetchImpl?: typeof fetch;
  firestoreFetchImpl?: typeof fetch;
}

export function handleTallyWebhookMethodNotAllowed(): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obsługiwana.", requestId },
    {
      status: 405,
      headers: apiSecurityHeaders(requestId, { Allow: "POST" }),
    }
  );
}

/**
 * Reads exact raw request bytes from the underlying ReadableStream with a hard cap.
 * Required so HMAC-SHA256 is verified on exact wire bytes before UTF-8/JSON decoding.
 */
async function readStreamBoundedRawBytes(
  req: Request,
  maxBytes: number
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; status: 400 | 413; error: string }> {
  const contentLength = req.headers.get("content-length");
  if (contentLength !== null) {
    const parsedLen = Number(contentLength);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large" };
    }
  }

  let bytes: Uint8Array;
  if (req.body) {
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, status: 413, error: "Payload too large" };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, status: 400, error: "Invalid request body" };
    } finally {
      reader.releaseLock();
    }

    bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    try {
      const ab = await req.arrayBuffer();
      if (ab.byteLength > maxBytes) {
        return { ok: false, status: 413, error: "Payload too large" };
      }
      bytes = new Uint8Array(ab);
    } catch {
      return { ok: false, status: 400, error: "Invalid request body" };
    }
  }

  if (bytes.byteLength === 0) {
    return { ok: false, status: 400, error: "Empty request body" };
  }

  return { ok: true, bytes };
}

async function postToFirestoreWithBearer(
  firestoreFetch: typeof fetch,
  projectId: string,
  documentId: string,
  idToken: string,
  firestoreDocument: ReturnType<typeof toFirestoreRestDocument>
): Promise<Response> {
  const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/tally_submissions?documentId=${encodeURIComponent(documentId)}`;

  return fetchWithTimeout(
    firestoreUrl,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(firestoreDocument),
      timeoutMs: FIRESTORE_TIMEOUT_MS,
    },
    firestoreFetch
  );
}

export async function handleTallyWebhookPost(
  req: Request,
  deps?: TallyWebhookDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);
  const authFetch = deps?.authFetchImpl ?? fetch;
  const firestoreFetch = deps?.firestoreFetchImpl ?? fetch;

  // 1. Isolate-scoped rate limit keyed on trusted Cloudflare cf-connecting-ip
  const rl = checkRateLimit(`tally:ip:${cfIp}`, WEBHOOK_LIMIT_PER_MIN, 60_000, nowMs);
  const headers = apiSecurityHeaders(
    requestId,
    rateLimitHeaders(rl, WEBHOOK_LIMIT_PER_MIN, nowMs)
  );
  if (!rl.allowed) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Tally webhook rate limit exceeded");
    return NextResponse.json(
      { ok: false, error: "Too many webhook requests", requestId },
      { status: 429, headers }
    );
  }

  // 2. Enforce Content-Type: application/json
  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Content-Type application/json is required", requestId },
      { status: 415, headers }
    );
  }

  // 3. Mandatory FAIL-CLOSED signing secret check in ALL environments
  const signingSecret = env.TALLY_WEBHOOK_SECRET?.trim() || "";
  if (!signingSecret) {
    logApiEvent("error", ROUTE_NAME, requestId, "Tally webhook disabled: TALLY_WEBHOOK_SECRET missing");
    return NextResponse.json(
      {
        ok: false,
        error: "Webhook endpoint is disabled until TALLY_WEBHOOK_SECRET is configured.",
        requestId,
      },
      { status: 503, headers }
    );
  }

  // 4. Require tally-signature header BEFORE reading body
  const signatureHeader = req.headers.get("tally-signature");
  if (!signatureHeader || !signatureHeader.trim()) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Rejected Tally webhook: missing signature header");
    return NextResponse.json(
      { ok: false, error: "Missing Tally webhook signature", requestId },
      { status: 401, headers }
    );
  }

  // 5. Read exact raw bytes from stream with hard 256 KB cap
  const rawRead = await readStreamBoundedRawBytes(req, MAX_TALLY_WEBHOOK_BYTES);
  if (!rawRead.ok) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Rejected Tally webhook body", {
      status: rawRead.status,
    });
    return NextResponse.json(
      { ok: false, error: rawRead.error, requestId },
      { status: rawRead.status, headers }
    );
  }

  // 6. Verify HMAC-SHA256 on exact raw bytes BEFORE parsing JSON
  const signatureValid = await verifyTallySignature(rawRead.bytes, signatureHeader, signingSecret);
  if (!signatureValid) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Rejected Tally webhook: invalid HMAC signature");
    return NextResponse.json(
      { ok: false, error: "Invalid Tally webhook signature", requestId },
      { status: 401, headers }
    );
  }

  // 7. Decode UTF-8 and parse JSON only after signature succeeded
  let rawText: string;
  try {
    rawText = new TextDecoder("utf-8", { fatal: true }).decode(rawRead.bytes);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid UTF-8 payload", requestId },
      { status: 400, headers }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    logApiEvent("warn", ROUTE_NAME, requestId, "Rejected Tally webhook: malformed JSON");
    return NextResponse.json(
      { ok: false, error: "Malformed JSON payload", requestId },
      { status: 400, headers }
    );
  }

  // 8. Validate and normalize exact 13-field submission record
  const record = parseTallyWebhookPayload(parsedJson, new Date(nowMs).toISOString());
  if (!record) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Rejected Tally webhook: invalid payload fields");
    return NextResponse.json(
      { ok: false, error: "Unsupported or invalid Tally payload", requestId },
      { status: 400, headers }
    );
  }

  // 9. Authenticate dedicated Tally Firebase account & verify UID === TALLY_WEBHOOK_UID (FAIL CLOSED)
  let authResult = await getTallyFirebaseIdToken({
    env,
    nowMs,
    fetchImpl: authFetch,
  });

  if (!authResult.ok) {
    logApiEvent("error", ROUTE_NAME, requestId, "Firebase technical account authentication failed", {
      code: authResult.code,
    });
    return NextResponse.json(
      { ok: false, error: authResult.error, requestId },
      { status: authResult.status, headers }
    );
  }

  // 10. Authenticated Firestore REST create governed by Firestore Security Rules
  const firestoreDoc = toFirestoreRestDocument(record);
  try {
    let fsRes = await postToFirestoreWithBearer(
      firestoreFetch,
      authResult.projectId,
      record.id,
      authResult.idToken,
      firestoreDoc
    );

    // If cached token expired server-side (HTTP 401), invalidate cache and retry once with fresh token
    if (fsRes.status === 401 && authResult.fromCache) {
      invalidateTallyFirebaseTokenCache();
      authResult = await getTallyFirebaseIdToken({
        env,
        nowMs,
        fetchImpl: authFetch,
        forceRefresh: true,
      });
      if (!authResult.ok) {
        logApiEvent("error", ROUTE_NAME, requestId, "Firebase re-authentication failed after 401", {
          code: authResult.code,
        });
        return NextResponse.json(
          { ok: false, error: authResult.error, requestId },
          { status: authResult.status, headers }
        );
      }
      fsRes = await postToFirestoreWithBearer(
        firestoreFetch,
        authResult.projectId,
        record.id,
        authResult.idToken,
        firestoreDoc
      );
    }

    if (fsRes.status === 409) {
      logApiEvent("info", ROUTE_NAME, requestId, "Duplicate Tally submission skipped (409)", {
        formId: record.formId,
      });
      return NextResponse.json(
        {
          ok: true,
          id: record.id,
          formId: record.formId,
          answersCount: record.answers.length,
          duplicate: true,
          requestId,
        },
        { status: 200, headers }
      );
    }

    if (!fsRes.ok) {
      logApiEvent("error", ROUTE_NAME, requestId, "Firestore authenticated create failed", {
        status: fsRes.status,
      });
      return NextResponse.json(
        {
          ok: false,
          error:
            fsRes.status === 401 || fsRes.status === 403
              ? "Brak uprawnień zapisu do Firestore dla konta technicznego Tally."
              : "Nie udało się zapisać zgłoszenia w Firestore.",
          requestId,
        },
        { status: 502, headers }
      );
    }

    logApiEvent("info", ROUTE_NAME, requestId, "Tally submission stored cleanly", {
      formId: record.formId,
      answersCount: record.answers.length,
    });

    return NextResponse.json(
      {
        ok: true,
        id: record.id,
        formId: record.formId,
        answersCount: record.answers.length,
        duplicate: false,
        requestId,
      },
      { status: 200, headers }
    );
  } catch {
    logApiEvent("error", ROUTE_NAME, requestId, "Network error or timeout writing to Firestore");
    return NextResponse.json(
      {
        ok: false,
        error: "Błąd połączenia z Firestore podczas zapisu zgłoszenia.",
        requestId,
      },
      { status: 502, headers }
    );
  }
}
