import test from "node:test";
import assert from "node:assert/strict";
import {
  handleAdminTestAiKeyGet,
  handleAdminTestAiKeyMethodNotAllowed,
  handleAdminTestAiKeyPost,
} from "@/lib/adminTestAiKeyHandler";
import { FirebaseJwk, resetAdminAuthCacheForTest } from "@/lib/adminAuth";
import { resetRateLimitBucketsForTest } from "@/lib/apiSecurity";

const TEST_PROJECT_ID = "calcupdf-test-proj";
const ADMIN_EMAIL = "owner@calcupdf.com";
const ADMIN_UID = "uid-owner-00001";
const USER_EMAIL = "regular.user@example.com";
const USER_UID = "uid-regular-99999";
const NOW_MS = 1_750_000_000_000;
const NOW_SEC = Math.floor(NOW_MS / 1000);

const BASE_ENV: Record<string, string | undefined> = {
  FIREBASE_PROJECT_ID: TEST_PROJECT_ID,
  ADMIN_EMAILS: ADMIN_EMAIL,
  ADMIN_UIDS: ADMIN_UID,
  GEMINI_API_KEY: "AIzaSy-SUPER-SECRET-GEMINI-KEY-987654",
  GROQ_API_KEY: "gsk_SUPER_SECRET_GROQ_KEY_123456",
  OPENAI_API_KEY: "sk-proj-SUPER-SECRET-OPENAI-KEY-555555",
  TELEGRAM_BOT_TOKEN: "123456789:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQRRSST",
  TELEGRAM_CHAT_ID: "512345678",
  TELEGRAM_WEBHOOK_SECRET: "WhSec_CalcuPDF_AdminTest_12345678",
  RESEND_API_KEY: "re_SUPER_SECRET_RESEND_KEY_999999",
  NEXT_PUBLIC_SITE_URL: "https://calcupdf.com",
};

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

let cachedKeyPair: { privateKey: CryptoKey; publicJwk: FirebaseJwk } | null = null;

async function getTestKeyPair() {
  if (cachedKeyPair) return cachedKeyPair;
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"]
  );
  const exported = await crypto.subtle.exportKey("jwk", pair.publicKey);
  cachedKeyPair = {
    privateKey: pair.privateKey,
    publicJwk: { ...exported, kid: "route-test-kid", kty: "RSA", alg: "RS256", use: "sig" },
  };
  return cachedKeyPair;
}

async function issueToken(overrides: Record<string, unknown> = {}): Promise<string> {
  const { privateKey } = await getTestKeyPair();
  const header = toBase64Url(
    new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "route-test-kid" }))
  );
  const payload = toBase64Url(
    new TextEncoder().encode(
      JSON.stringify({
        iss: `https://securetoken.google.com/${TEST_PROJECT_ID}`,
        aud: TEST_PROJECT_ID,
        sub: ADMIN_UID,
        email: ADMIN_EMAIL,
        email_verified: true,
        iat: NOW_SEC - 30,
        auth_time: NOW_SEC - 30,
        exp: NOW_SEC + 3600,
        ...overrides,
      })
    )
  );
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(`${header}.${payload}`)
  );
  return `${header}.${payload}.${toBase64Url(new Uint8Array(sig))}`;
}

function makeJsonPost(
  body: unknown,
  headers: Record<string, string> = {}
): Request {
  return new Request("https://calcupdf.com/api/admin/test-ai-key", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "cf-connecting-ip": "198.51.100.10",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("1. GET without token returns 401 and does not disclose secret configuration", async () => {
  resetRateLimitBucketsForTest();
  resetAdminAuthCacheForTest();
  const { publicJwk } = await getTestKeyPair();

  const req = new Request("https://calcupdf.com/api/admin/test-ai-key", {
    method: "GET",
    headers: { "cf-connecting-ip": "198.51.100.1" },
  });
  const res = await handleAdminTestAiKeyGet(req, {
    env: BASE_ENV,
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });

  assert.equal(res.status, 401);
  const json = (await res.json()) as Record<string, unknown>;
  assert.equal(json.ok, false);
  assert.equal("configured" in json, false);
  assert.equal("envStatus" in json, false);
});

test("2. POST without token returns 401 and executes zero outbound provider calls", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  let outboundCalls = 0;

  const req = makeJsonPost(
    { provider: "gemini", useServerEnv: true, isAdmin: true, uid: ADMIN_UID, email: ADMIN_EMAIL },
    { "X-Admin": "true" }
  );
  const res = await handleAdminTestAiKeyPost(req, {
    env: BASE_ENV,
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
    providerFetchImpl: async () => {
      outboundCalls++;
      return new Response("{}", { status: 200 });
    },
  });

  assert.equal(res.status, 401);
  assert.equal(outboundCalls, 0);
});

test("3. Invalid / malformed / forged token is rejected with 401", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();

  const req = makeJsonPost(
    { provider: "gemini", useServerEnv: true },
    { Authorization: "Bearer not.a.valid.jwt" }
  );
  const res = await handleAdminTestAiKeyPost(req, {
    env: BASE_ENV,
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(res.status, 401);
});

test("4. Token with unverified email is denied with 403", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  const unverifiedToken = await issueToken({ email_verified: false });

  const reqGet = new Request("https://calcupdf.com/api/admin/test-ai-key", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${unverifiedToken}`,
      "cf-connecting-ip": "198.51.100.2",
    },
  });
  const resGet = await handleAdminTestAiKeyGet(reqGet, {
    env: BASE_ENV,
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(resGet.status, 403);

  const resPost = await handleAdminTestAiKeyPost(
    makeJsonPost(
      { provider: "gemini", useServerEnv: true },
      { Authorization: `Bearer ${unverifiedToken}` }
    ),
    { env: BASE_ENV, nowMs: NOW_MS, jwksOverride: [publicJwk] }
  );
  assert.equal(resPost.status, 403);
});

test("5. Regular authenticated user (non-admin) receives 403 even with client-forged X-Admin/body flags", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  const userToken = await issueToken({
    sub: USER_UID,
    email: USER_EMAIL,
    email_verified: true,
  });

  const reqGet = new Request("https://calcupdf.com/api/admin/test-ai-key", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${userToken}`,
      "X-Admin": "true",
      "cf-connecting-ip": "198.51.100.3",
    },
  });
  const resGet = await handleAdminTestAiKeyGet(reqGet, {
    env: BASE_ENV,
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(resGet.status, 403);

  const resPost = await handleAdminTestAiKeyPost(
    makeJsonPost(
      { provider: "gemini", useServerEnv: true, isAdmin: true, email: ADMIN_EMAIL, uid: ADMIN_UID },
      { Authorization: `Bearer ${userToken}`, "X-Admin": "true" }
    ),
    { env: BASE_ENV, nowMs: NOW_MS, jwksOverride: [publicJwk] }
  );
  assert.equal(resPost.status, 403);
});

test("6. Valid admin token gains access to GET status returning only safe booleans", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  const adminToken = await issueToken();

  const req = new Request("https://calcupdf.com/api/admin/test-ai-key", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "cf-connecting-ip": "198.51.100.4",
    },
  });
  const res = await handleAdminTestAiKeyGet(req, {
    env: BASE_ENV,
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });

  assert.equal(res.status, 200);
  const raw = await res.text();
  const json = JSON.parse(raw) as {
    ok: boolean;
    configured: Record<string, boolean>;
  };
  assert.equal(json.ok, true);
  assert.deepEqual(json.configured, {
    gemini: true,
    groq: true,
    openai: true,
    openrouter: false,
    anthropic: false,
    telegram: true,
    telegramWebhookSecret: true,
    resend: true,
  });
  assert.equal(raw.includes("SUPER-SECRET"), false);
  assert.equal(raw.includes("WhSec_CalcuPDF"), false);
  assert.equal(raw.includes("AIzaSy"), false);
});

test("7. Missing ADMIN_EMAILS and ADMIN_UIDS fails closed with 503", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  const adminToken = await issueToken();

  const envWithoutAdmins: Record<string, string | undefined> = {
    ...BASE_ENV,
    ADMIN_EMAILS: "",
    ADMIN_UIDS: "",
  };

  const resGet = await handleAdminTestAiKeyGet(
    new Request("https://calcupdf.com/api/admin/test-ai-key", {
      method: "GET",
      headers: { Authorization: `Bearer ${adminToken}` },
    }),
    { env: envWithoutAdmins, nowMs: NOW_MS, jwksOverride: [publicJwk] }
  );
  assert.equal(resGet.status, 503);

  const resPost = await handleAdminTestAiKeyPost(
    makeJsonPost({ provider: "gemini", useServerEnv: true }, { Authorization: `Bearer ${adminToken}` }),
    { env: envWithoutAdmins, nowMs: NOW_MS, jwksOverride: [publicJwk] }
  );
  assert.equal(resPost.status, 503);
});

test("8 & 9. Arbitrary baseUrl and SSRF attempts are rejected with 400 and zero outbound fetches", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  const adminToken = await issueToken();
  let outboundCalls = 0;

  const payloads = [
    { provider: "openai", baseUrl: "https://attacker.example.com/steal", useServerEnv: true },
    { provider: "openai", baseUrl: "http://169.254.169.254/latest/meta-data/", useServerEnv: true },
    { provider: "openai", baseUrl: "http://127.0.0.1:8080/internal", useServerEnv: true },
    { provider: "openai", url: "https://metadata.google.internal/computeMetadata/v1/", useServerEnv: true },
    { provider: "openai", endpoint: "http://localhost:3000/api/health", useServerEnv: true },
  ];

  for (const payload of payloads) {
    const res = await handleAdminTestAiKeyPost(
      makeJsonPost(payload, { Authorization: `Bearer ${adminToken}` }),
      {
        env: BASE_ENV,
        nowMs: NOW_MS,
        jwksOverride: [publicJwk],
        providerFetchImpl: async () => {
          outboundCalls++;
          return new Response("{}", { status: 200 });
        },
      }
    );
    assert.equal(res.status, 400);
  }
  assert.equal(outboundCalls, 0);
});

test("10. Disallowed provider (including 'custom') is rejected with 400 and zero outbound fetches", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  const adminToken = await issueToken();
  let outboundCalls = 0;

  for (const badProvider of ["custom", "ollama", "internal", "", 123]) {
    const res = await handleAdminTestAiKeyPost(
      makeJsonPost({ provider: badProvider, useServerEnv: true }, { Authorization: `Bearer ${adminToken}` }),
      {
        env: BASE_ENV,
        nowMs: NOW_MS,
        jwksOverride: [publicJwk],
        providerFetchImpl: async () => {
          outboundCalls++;
          return new Response("{}", { status: 200 });
        },
      }
    );
    assert.equal(res.status, 400);
  }
  assert.equal(outboundCalls, 0);
});

test("11. Oversized body (>4 KB), invalid Content-Type, and unsupported HTTP methods are rejected", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  const adminToken = await issueToken();

  // Oversized body -> 413
  const bigRes = await handleAdminTestAiKeyPost(
    makeJsonPost(
      { provider: "gemini", model: "a".repeat(5000), useServerEnv: true },
      { Authorization: `Bearer ${adminToken}` }
    ),
    { env: BASE_ENV, nowMs: NOW_MS, jwksOverride: [publicJwk] }
  );
  assert.equal(bigRes.status, 413);

  // Wrong Content-Type -> 415
  const wrongCtReq = new Request("https://calcupdf.com/api/admin/test-ai-key", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "text/plain",
      "cf-connecting-ip": "198.51.100.11",
    },
    body: JSON.stringify({ provider: "gemini", useServerEnv: true }),
  });
  const wrongCtRes = await handleAdminTestAiKeyPost(wrongCtReq, {
    env: BASE_ENV,
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
  });
  assert.equal(wrongCtRes.status, 415);

  // Unsupported method -> 405 with Allow header
  const methodRes = handleAdminTestAiKeyMethodNotAllowed();
  assert.equal(methodRes.status, 405);
  assert.equal(methodRes.headers.get("allow"), "GET, POST");
});

test("12 & 13. Valid admin provider test succeeds with mocked fetch and NEVER leaks secrets in response or logs", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  const adminToken = await issueToken();

  const capturedLogs: string[] = [];
  const origInfo = console.info;
  const origWarn = console.warn;
  const origError = console.error;
  console.info = (...args: unknown[]) => capturedLogs.push(args.map(String).join(" "));
  console.warn = (...args: unknown[]) => capturedLogs.push(args.map(String).join(" "));
  console.error = (...args: unknown[]) => capturedLogs.push(args.map(String).join(" "));

  try {
    // 13a. Successful Gemini test - key must go via x-goog-api-key header, NOT URL query string, Cloudflare-safe redirect=follow
    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;
    const okRes = await handleAdminTestAiKeyPost(
      makeJsonPost(
        { provider: "gemini", model: "gemini-flash-lite-latest", useServerEnv: true },
        { Authorization: `Bearer ${adminToken}` }
      ),
      {
        env: BASE_ENV,
        nowMs: NOW_MS,
        jwksOverride: [publicJwk],
        providerFetchImpl: async (input, init) => {
          capturedUrl = String(input);
          capturedInit = init;
          return new Response(
            JSON.stringify({ candidates: [{ content: { parts: [{ text: "OK" }] } }] }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        },
      }
    );

    assert.equal(okRes.status, 200);
    assert.equal(
      capturedUrl,
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent"
    );
    assert.equal(capturedUrl.includes("AIzaSy"), false);
    assert.equal(capturedInit?.redirect, "follow");
    assert.equal(
      (capturedInit?.headers as Record<string, string>)["x-goog-api-key"],
      BASE_ENV.GEMINI_API_KEY
    );

    const okText = await okRes.text();
    const okJson = JSON.parse(okText) as { ok: boolean; provider: string; message: string };
    assert.equal(okJson.ok, true);
    assert.equal(okJson.provider, "gemini");
    assert.ok(okJson.message.length > 0);
    assert.equal(okText.includes("SUPER-SECRET"), false);

    // 12. Upstream error echoing secret MUST NOT leak into API response or logs
    const errRes = await handleAdminTestAiKeyPost(
      makeJsonPost(
        { provider: "openai", useServerEnv: true },
        { Authorization: `Bearer ${adminToken}` }
      ),
      {
        env: BASE_ENV,
        nowMs: NOW_MS,
        jwksOverride: [publicJwk],
        providerFetchImpl: async () =>
          new Response(
            JSON.stringify({
              error: {
                message: `Invalid API key provided: ${BASE_ENV.OPENAI_API_KEY} and token ${BASE_ENV.TELEGRAM_BOT_TOKEN}`,
              },
            }),
            { status: 401, headers: { "Content-Type": "application/json" } }
          ),
      }
    );

    assert.equal(errRes.status, 200);
    const errText = await errRes.text();
    const errJson = JSON.parse(errText) as { ok: boolean; status: number; error: string };
    assert.equal(errJson.ok, false);
    assert.equal(errJson.status, 401);
    assert.equal(errText.includes("SUPER-SECRET"), false);
    assert.equal(errText.includes("sk-proj"), false);
    assert.equal(errText.includes("AABBCCDDEEFF"), false);

    // Ensure no log line contains any secret or bearer token
    const allLogs = capturedLogs.join("\n");
    assert.equal(allLogs.includes("SUPER-SECRET"), false);
    assert.equal(allLogs.includes("sk-proj"), false);
    assert.equal(allLogs.includes("AIzaSy"), false);
    assert.equal(allLogs.includes(adminToken), false);
  } finally {
    console.info = origInfo;
    console.warn = origWarn;
    console.error = origError;
  }
});

test("Rate limit enforces test quota using Cloudflare cf-connecting-ip (cannot be bypassed by changing X-Forwarded-For)", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  const adminToken = await issueToken();

  let lastStatus = 200;
  for (let i = 0; i < 11; i++) {
    const res = await handleAdminTestAiKeyPost(
      makeJsonPost(
        { provider: "groq", useServerEnv: true },
        {
          Authorization: `Bearer ${adminToken}`,
          "cf-connecting-ip": "203.0.113.55",
          "x-forwarded-for": `10.0.0.${i + 1}`,
        }
      ),
      {
        env: BASE_ENV,
        nowMs: NOW_MS,
        jwksOverride: [publicJwk],
        providerFetchImpl: async () =>
          new Response(JSON.stringify({ choices: [{ message: { content: "OK" } }] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
      }
    );
    lastStatus = res.status;
  }

  // 11th request within 10 minutes must hit per-admin limit (10 / 10 min) -> 429
  assert.equal(lastStatus, 429);
});

test("setWebhook passes secret_token=TELEGRAM_WEBHOOK_SECRET, fails closed when missing, and never leaks secret in response", async () => {
  resetRateLimitBucketsForTest();
  const { publicJwk } = await getTestKeyPair();
  const adminToken = await issueToken();

  // Case 1: Missing TELEGRAM_WEBHOOK_SECRET -> fails closed 503 with zero Telegram API calls
  let callsWhenMissing = 0;
  const missingRes = await handleAdminTestAiKeyPost(
    makeJsonPost(
      { provider: "telegram_webhook", useServerEnv: true },
      { Authorization: `Bearer ${adminToken}` }
    ),
    {
      env: { ...BASE_ENV, TELEGRAM_WEBHOOK_SECRET: "" },
      nowMs: NOW_MS,
      jwksOverride: [publicJwk],
      providerFetchImpl: async () => {
        callsWhenMissing++;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    }
  );
  assert.equal(missingRes.status, 503);
  assert.equal(callsWhenMissing, 0);

  // Case 2: Valid TELEGRAM_WEBHOOK_SECRET -> setWebhook receives secret_token, response never leaks secret
  let capturedSetWebhookBody: Record<string, unknown> | null = null;
  const okRes = await handleAdminTestAiKeyPost(
    makeJsonPost(
      { provider: "telegram_webhook", useServerEnv: true },
      { Authorization: `Bearer ${adminToken}` }
    ),
    {
      env: BASE_ENV,
      nowMs: NOW_MS,
      jwksOverride: [publicJwk],
      providerFetchImpl: async (url, init) => {
        if (String(url).includes("/setWebhook")) {
          capturedSetWebhookBody = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }
        return new Response(JSON.stringify({ ok: true, result: { pending_update_count: 0 } }), {
          status: 200,
        });
      },
    }
  );

  assert.equal(okRes.status, 200);
  assert.ok(capturedSetWebhookBody);
  assert.equal(
    (capturedSetWebhookBody as Record<string, unknown>).secret_token,
    BASE_ENV.TELEGRAM_WEBHOOK_SECRET
  );
  assert.equal(
    (capturedSetWebhookBody as Record<string, unknown>).url,
    "https://calcupdf.com/api/telegram-webhook"
  );

  const rawBody = await okRes.text();
  assert.equal(rawBody.includes(String(BASE_ENV.TELEGRAM_WEBHOOK_SECRET)), false);
  assert.equal(rawBody.includes(String(BASE_ENV.TELEGRAM_BOT_TOKEN)), false);
});

