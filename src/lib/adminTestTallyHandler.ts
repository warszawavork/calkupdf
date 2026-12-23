/**
 * Authenticated admin-only diagnostic endpoint handler for Tally webhook configuration.
 *
 * Security guarantees:
 * - Protected by P0-01 Firebase RS256 ID Token + server-only admin allowlist (FAIL CLOSED).
 * - Never writes to production `tally_submissions` collection.
 * - Never exposes secrets, passwords, emails, or UIDs in responses or logs.
 * - Runs a synthetic HMAC-SHA256 sign/verify + payload schema self-test in memory.
 */

import { NextResponse } from "next/server";
import { AdminAuthOptions, requireAdminAuth } from "./adminAuth";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  logApiEvent,
  rateLimitHeaders,
} from "./apiSecurity";
import { parseTallyWebhookPayload, verifyTallySignature } from "./tallyWebhook";

const ROUTE_NAME = "/api/admin/test-tally";
const LIMIT_PER_10_MIN = 15;
const RATE_WINDOW_MS = 10 * 60_000;
const UID_PLACEHOLDER = "REPLACE_WITH_TALLY_WEBHOOK_UID";

export interface AdminTestTallyDeps extends AdminAuthOptions {
  /** Override for tests */
  nowIso?: string;
}

function getEnvMap(deps?: AdminTestTallyDeps): Record<string, string | undefined> {
  return deps?.env ?? process.env;
}

async function signBase64HmacSha256(body: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  const bytes = new Uint8Array(sig);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function handleAdminTestTallyPost(
  req: Request,
  deps?: AdminTestTallyDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const baseHeaders = apiSecurityHeaders(requestId);
  const env = getEnvMap(deps);
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(`admin-tally-test:ip:${cfIp}`, LIMIT_PER_10_MIN * 2, RATE_WINDOW_MS, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Limit zapytań diagnostycznych został przekroczony.", requestId },
      { status: 429, headers: apiSecurityHeaders(requestId, rateLimitHeaders(ipRl, LIMIT_PER_10_MIN * 2, nowMs)) }
    );
  }

  const auth = await requireAdminAuth(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
  });

  if (!auth.ok) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Authorization denied", {
      status: auth.status,
      code: auth.code,
    });
    return NextResponse.json(
      { ok: false, error: auth.error, requestId },
      { status: auth.status, headers: baseHeaders }
    );
  }

  const uidRl = checkRateLimit(`admin-tally-test:uid:${auth.admin.uid}`, LIMIT_PER_10_MIN, RATE_WINDOW_MS, nowMs);
  const headers = apiSecurityHeaders(requestId, rateLimitHeaders(uidRl, LIMIT_PER_10_MIN, nowMs));
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit sprawdzeń konfiguracji Tally (15 / 10 min).", requestId },
      { status: 429, headers }
    );
  }

  const webhookSecret = env.TALLY_WEBHOOK_SECRET?.trim() || "";
  const techEmail = env.TALLY_WEBHOOK_EMAIL?.trim() || "";
  const techPassword = env.TALLY_WEBHOOK_PASSWORD?.trim() || "";
  const techUid = env.TALLY_WEBHOOK_UID?.trim() || "";
  const firebaseApiKey = env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "";
  const firebaseProjectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "";

  const uidConfigured = Boolean(techUid && techUid !== UID_PLACEHOLDER);
  const checks = {
    webhookSecretConfigured: webhookSecret.length >= 16,
    techEmailConfigured: techEmail.length > 0 && techEmail.includes("@"),
    techPasswordConfigured: techPassword.length > 0,
    techUidConfigured: uidConfigured,
    firebaseConfigPresent: Boolean(firebaseApiKey && firebaseProjectId),
    hmacSelfTestPassed: false,
    schemaSelfTestPassed: false,
    firestoreWriteSkipped: true,
  };

  const testNowIso = deps?.nowIso ?? new Date(nowMs).toISOString();
  const syntheticPayload = {
    eventId: "self-test-event",
    eventType: "FORM_RESPONSE",
    createdAt: testNowIso,
    data: {
      responseId: "self-test-response",
      formId: "selftest1",
      formName: "Syntetyczny test konfiguracji CalcuPDF",
      createdAt: testNowIso,
      fields: [
        { key: "h1", label: "company", type: "HIDDEN_FIELDS", value: "DANE PRZYKŁADOWE" },
        { key: "q1", label: "Zakres", type: "INPUT_TEXT", value: "Test schematu" },
      ],
    },
  };

  const rawBody = JSON.stringify(syntheticPayload);
  const secretForSelfTest = checks.webhookSecretConfigured ? webhookSecret : "synthetic-self-test-key-only";
  const validSig = await signBase64HmacSha256(rawBody, secretForSelfTest);
  const sigOk = await verifyTallySignature(rawBody, validSig, secretForSelfTest);
  const badSigRejected = !(await verifyTallySignature(rawBody, "invalid-signature", secretForSelfTest));
  checks.hmacSelfTestPassed = sigOk && badSigRejected;

  const parsedRecord = parseTallyWebhookPayload(syntheticPayload, testNowIso);
  checks.schemaSelfTestPassed = Boolean(
    parsedRecord &&
      parsedRecord.status === "new" &&
      parsedRecord.source === "calcupdf-tally-webhook" &&
      parsedRecord.answers.length === 1
  );

  const readyForLiveWebhooks =
    checks.webhookSecretConfigured &&
    checks.techEmailConfigured &&
    checks.techPasswordConfigured &&
    checks.techUidConfigured &&
    checks.firebaseConfigPresent &&
    checks.hmacSelfTestPassed &&
    checks.schemaSelfTestPassed;

  logApiEvent("info", ROUTE_NAME, requestId, "Admin Tally configuration self-test executed", {
    admin: auth.admin.uid.slice(0, 8),
    readyForLiveWebhooks,
  });

  const missing: string[] = [];
  if (!checks.webhookSecretConfigured) missing.push("TALLY_WEBHOOK_SECRET");
  if (!checks.techEmailConfigured) missing.push("TALLY_WEBHOOK_EMAIL");
  if (!checks.techPasswordConfigured) missing.push("TALLY_WEBHOOK_PASSWORD");
  if (!checks.techUidConfigured) missing.push("TALLY_WEBHOOK_UID (oraz podmiana placeholdera w firestore.rules)");
  if (!checks.firebaseConfigPresent) missing.push("NEXT_PUBLIC_FIREBASE_API_KEY / PROJECT_ID");

  return NextResponse.json(
    {
      ok: true,
      ready: readyForLiveWebhooks,
      checks,
      missing,
      message: readyForLiveWebhooks
        ? "Konfiguracja Tally oraz test podpisu HMAC-SHA256 i schematu przeszły poprawnie (bez zapisu do bazy produkcyjnej)."
        : `Self-test HMAC i schematu działa, ale brakuje konfiguracji: ${missing.join(", ")}. Żadne dane nie zostały zapisane w bazie produkcyjnej.`,
      requestId,
    },
    { status: 200, headers }
  );
}
