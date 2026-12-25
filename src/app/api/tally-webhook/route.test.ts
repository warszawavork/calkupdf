import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resetRateLimitBucketsForTest } from "@/lib/apiSecurity";
import {
  getTallyFirebaseIdToken,
  parseTallyFirebaseConfig,
  resetTallyFirebaseAuthCacheForTest,
  TALLY_UID_PLACEHOLDER,
} from "@/lib/tallyFirebaseAuth";
import {
  parseTallyWebhookPayload,
  verifyTallySignature,
} from "@/lib/tallyWebhook";
import {
  handleTallyWebhookMethodNotAllowed,
  handleTallyWebhookPost,
  MAX_TALLY_WEBHOOK_BYTES,
} from "@/lib/tallyWebhookHandler";
import { DELETE, GET, PATCH, PUT } from "./route";
import { FIRESTORE_SECURITY_RULES } from "@/lib/adminConfig";

const TEST_SECRET = "tally-signing-secret-super-secure-99999";
const TEST_API_KEY = "AIzaSyTestFakeKey1234567890ABCDEF";
const TEST_PROJECT_ID = "calcupdf-test-project";
const TEST_TALLY_EMAIL = "tally-webhook-bot@calcupdf.invalid";
const TEST_TALLY_PASSWORD = "VeryStrongTechPassword!2026";
const TEST_TALLY_UID = "tallyTechUid1234567890";

function makeValidEnv(overrides: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  return {
    NODE_ENV: "production",
    TALLY_WEBHOOK_SECRET: TEST_SECRET,
    FIREBASE_API_KEY: TEST_API_KEY,
    FIREBASE_PROJECT_ID: TEST_PROJECT_ID,
    TALLY_WEBHOOK_EMAIL: TEST_TALLY_EMAIL,
    TALLY_WEBHOOK_PASSWORD: TEST_TALLY_PASSWORD,
    TALLY_WEBHOOK_UID: TEST_TALLY_UID,
    ...overrides,
  };
}

function makeSampleTallyPayload(overrides: Record<string, unknown> = {}) {
  return {
    eventId: "evt_001_abc",
    eventType: "FORM_RESPONSE",
    createdAt: "2026-04-10T10:15:00.000Z",
    data: {
      responseId: "resp_001_xyz",
      submissionId: "sub_001_xyz",
      formId: "wL2aB9",
      formName: "Konfigurator Kuchni Premium",
      createdAt: "2026-04-10T10:15:00.000Z",
      fields: [
        { key: "f_email", label: "user_email", type: "HIDDEN_FIELDS", value: "jan.kowalski@example.com" },
        { key: "f_company", label: "company", type: "HIDDEN_FIELDS", value: "Meble Jan Sp. z o.o." },
        { key: "f_slug", label: "cfg_slug", type: "HIDDEN_FIELDS", value: "kuchnia-premium" },
        { key: "f_name", label: "Imię i nazwisko", type: "INPUT_TEXT", value: "Jan Kowalski" },
        { key: "f_phone", label: "Telefon", type: "INPUT_PHONE_NUMBER", value: "+48 500 600 700" },
        { key: "f_size", label: "Szerokość zabudowy", type: "INPUT_TEXT", value: "420 cm" },
      ],
    },
    ...overrides,
  };
}

async function signBodyBytes(raw: Uint8Array | string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const bytes = typeof raw === "string" ? enc.encode(raw) : raw;
  const sigBuffer = await crypto.subtle.sign("HMAC", key, new Uint8Array(bytes).buffer);
  let binary = "";
  for (const b of new Uint8Array(sigBuffer)) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary);
}

function makeRequest(
  body: string | Uint8Array | ReadableStream<Uint8Array>,
  headersInit: Record<string, string> = {}
): Request {
  const headers = new Headers({
    "content-type": "application/json",
    "cf-connecting-ip": "198.51.100.42",
    ...headersInit,
  });
  const init: RequestInit & { duplex?: "half" } = {
    method: "POST",
    headers,
    body: body as BodyInit,
  };
  if (body instanceof ReadableStream) {
    init.duplex = "half";
  }
  return new Request("https://calcupdf.com/api/tally-webhook", init);
}

function makeAuthOkFetch(
  overrides: {
    idToken?: string;
    refreshToken?: string;
    localId?: string;
    expiresIn?: string;
    calls?: Array<{ url: string; init?: RequestInit }>;
  } = {}
): typeof fetch {
  return async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    overrides.calls?.push({ url, init });
    if (url.includes("securetoken.googleapis.com")) {
      return new Response(
        JSON.stringify({
          id_token: overrides.idToken ?? "refreshed-id-token-001",
          refresh_token: overrides.refreshToken ?? "refresh-token-002",
          user_id: overrides.localId ?? TEST_TALLY_UID,
          expires_in: overrides.expiresIn ?? "3600",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify({
        localId: overrides.localId ?? TEST_TALLY_UID,
        idToken: overrides.idToken ?? "fresh-id-token-001",
        refreshToken: overrides.refreshToken ?? "refresh-token-001",
        expiresIn: overrides.expiresIn ?? "3600",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };
}

function makeFirestoreOkFetch(
  status = 200,
  calls?: Array<{ url: string; init?: RequestInit }>
): typeof fetch {
  return async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    calls?.push({ url, init });
    return new Response(JSON.stringify({ name: "projects/test/documents/tally_submissions/resp_001_xyz" }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
}

test.beforeEach(() => {
  resetRateLimitBucketsForTest();
  resetTallyFirebaseAuthCacheForTest();
});

test("1. Missing tally-signature header -> 401 with zero Firebase Auth or Firestore calls", async () => {
  let authCalls = 0;
  let fsCalls = 0;
  const body = JSON.stringify(makeSampleTallyPayload());
  const req = makeRequest(body);

  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv(),
    authFetchImpl: async () => {
      authCalls++;
      throw new Error("should not call auth");
    },
    firestoreFetchImpl: async () => {
      fsCalls++;
      throw new Error("should not call firestore");
    },
  });

  assert.equal(res.status, 401);
  assert.equal(authCalls, 0);
  assert.equal(fsCalls, 0);
});

test("2. Invalid HMAC signature -> 401 with zero Firebase Auth or Firestore calls", async () => {
  let authCalls = 0;
  let fsCalls = 0;
  const body = JSON.stringify(makeSampleTallyPayload());
  const req = makeRequest(body, { "tally-signature": "invalid-base64-signature==" });

  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv(),
    authFetchImpl: async () => {
      authCalls++;
      throw new Error("should not call auth");
    },
    firestoreFetchImpl: async () => {
      fsCalls++;
      throw new Error("should not call firestore");
    },
  });

  assert.equal(res.status, 401);
  assert.equal(authCalls, 0);
  assert.equal(fsCalls, 0);
});

test("3. Body tampered after signing (single byte / whitespace change) -> 401", async () => {
  const originalBody = JSON.stringify(makeSampleTallyPayload());
  const validSig = await signBodyBytes(originalBody, TEST_SECRET);
  const tamperedBody = `${originalBody} `;
  const req = makeRequest(tamperedBody, { "tally-signature": validSig });

  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv(),
    authFetchImpl: async () => {
      throw new Error("should not call auth");
    },
    firestoreFetchImpl: async () => {
      throw new Error("should not call firestore");
    },
  });

  assert.equal(res.status, 401);
});

test("4. Missing TALLY_WEBHOOK_SECRET -> 503 FAIL CLOSED even in development mode", async () => {
  const body = JSON.stringify(makeSampleTallyPayload());
  const sig = await signBodyBytes(body, TEST_SECRET);
  const req = makeRequest(body, { "tally-signature": sig });

  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv({ NODE_ENV: "development", TALLY_WEBHOOK_SECRET: "" }),
    authFetchImpl: async () => {
      throw new Error("should not call auth");
    },
    firestoreFetchImpl: async () => {
      throw new Error("should not call firestore");
    },
  });

  assert.equal(res.status, 503);
  assert.equal(await verifyTallySignature(body, sig, ""), false);
});

test("5. Malformed JSON (even with valid HMAC signature) -> 400", async () => {
  const rawBody = "{ invalid-json-payload";
  const sig = await signBodyBytes(rawBody, TEST_SECRET);
  const req = makeRequest(rawBody, { "tally-signature": sig });

  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv(),
    authFetchImpl: async () => {
      throw new Error("should not call auth");
    },
    firestoreFetchImpl: async () => {
      throw new Error("should not call firestore");
    },
  });

  assert.equal(res.status, 400);
});

test("6. Invalid Tally payload fields (short formId / invalid chars / missing data) -> 400", async () => {
  const badPayload = JSON.stringify({
    eventId: "evt_bad",
    data: { formId: "ab", fields: [] },
  });
  const sig = await signBodyBytes(badPayload, TEST_SECRET);
  const req = makeRequest(badPayload, { "tally-signature": sig });

  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv(),
    authFetchImpl: async () => {
      throw new Error("should not call auth");
    },
    firestoreFetchImpl: async () => {
      throw new Error("should not call firestore");
    },
  });

  assert.equal(res.status, 400);
  assert.equal(parseTallyWebhookPayload({ data: { formId: "../bad/id" } }), null);
});

test("7. Oversized streaming body (>256 KB without Content-Length) -> 413", async () => {
  const chunk = new Uint8Array(64 * 1024).fill(65); // 64 KB
  let chunksSent = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (chunksSent < 5) {
        // 5 * 64 KB = 320 KB > 256 KB
        chunksSent++;
        controller.enqueue(chunk);
      } else {
        controller.close();
      }
    },
  });

  assert.equal(MAX_TALLY_WEBHOOK_BYTES, 256 * 1024);
  const req = makeRequest(stream, { "tally-signature": "any-signature-header" });
  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv(),
    authFetchImpl: async () => {
      throw new Error("should not call auth");
    },
    firestoreFetchImpl: async () => {
      throw new Error("should not call firestore");
    },
  });

  assert.equal(res.status, 413);
});

test("8. Non-POST HTTP methods -> 405 with Allow: POST; non-JSON Content-Type -> 415", async () => {
  for (const handler of [GET, PUT, PATCH, DELETE]) {
    const res = await handler();
    assert.equal(res.status, 405);
    assert.equal(res.headers.get("allow"), "POST");
  }
  const direct = handleTallyWebhookMethodNotAllowed();
  assert.equal(direct.status, 405);
  assert.equal(direct.headers.get("allow"), "POST");

  const req = makeRequest("plain text body", {
    "content-type": "text/plain",
    "tally-signature": "abc",
  });
  const res = await handleTallyWebhookPost(req, { env: makeValidEnv() });
  assert.equal(res.status, 415);
});

test("9. Missing Firebase technical account config or literal placeholder UID -> 503 FAIL CLOSED", async () => {
  const body = JSON.stringify(makeSampleTallyPayload());
  const sig = await signBodyBytes(body, TEST_SECRET);

  // Case A: placeholder UID still present
  assert.equal(
    parseTallyFirebaseConfig(makeValidEnv({ TALLY_WEBHOOK_UID: TALLY_UID_PLACEHOLDER })),
    null
  );
  const resPlaceholder = await handleTallyWebhookPost(
    makeRequest(body, { "tally-signature": sig }),
    {
      env: makeValidEnv({ TALLY_WEBHOOK_UID: TALLY_UID_PLACEHOLDER }),
      authFetchImpl: async () => {
        throw new Error("should not call auth with placeholder UID");
      },
      firestoreFetchImpl: async () => {
        throw new Error("should never call firestore without auth");
      },
    }
  );
  assert.equal(resPlaceholder.status, 503);

  // Case B: missing password
  const resMissingPw = await handleTallyWebhookPost(
    makeRequest(body, { "tally-signature": sig }),
    {
      env: makeValidEnv({ TALLY_WEBHOOK_PASSWORD: "" }),
      firestoreFetchImpl: async () => {
        throw new Error("should never call firestore without auth");
      },
    }
  );
  assert.equal(resMissingPw.status, 503);
});

test("10. Wrong technical account password (Firebase Auth 400) -> 503 FAIL CLOSED, zero anonymous Firestore fallback", async () => {
  let fsCalls = 0;
  const body = JSON.stringify(makeSampleTallyPayload());
  const sig = await signBodyBytes(body, TEST_SECRET);
  const req = makeRequest(body, { "tally-signature": sig });

  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv(),
    authFetchImpl: async () =>
      new Response(JSON.stringify({ error: { code: 400, message: "INVALID_LOGIN_CREDENTIALS" } }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    firestoreFetchImpl: async () => {
      fsCalls++;
      throw new Error("anonymous firestore fallback is forbidden");
    },
  });

  assert.equal(res.status, 503);
  assert.equal(fsCalls, 0);
});

test("11. Returned Firebase localId !== TALLY_WEBHOOK_UID -> 503 FAIL CLOSED, zero Firestore calls", async () => {
  let fsCalls = 0;
  const body = JSON.stringify(makeSampleTallyPayload());
  const sig = await signBodyBytes(body, TEST_SECRET);
  const req = makeRequest(body, { "tally-signature": sig });

  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv(),
    authFetchImpl: makeAuthOkFetch({ localId: "different-rogue-uid-999" }),
    firestoreFetchImpl: async () => {
      fsCalls++;
      throw new Error("must not write to firestore when UID mismatches");
    },
  });

  assert.equal(res.status, 503);
  assert.equal(fsCalls, 0);
});

test("12. Firebase Auth unreachable / timeout -> 503 FAIL CLOSED, zero Firestore calls", async () => {
  let fsCalls = 0;
  const body = JSON.stringify(makeSampleTallyPayload());
  const sig = await signBodyBytes(body, TEST_SECRET);
  const req = makeRequest(body, { "tally-signature": sig });

  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv(),
    authFetchImpl: async () => {
      throw new TypeError("network unreachable");
    },
    firestoreFetchImpl: async () => {
      fsCalls++;
      throw new Error("must not fall back to anonymous write");
    },
  });

  assert.equal(res.status, 503);
  assert.equal(fsCalls, 0);
});

test("13. Cached token reuse, refresh on expiry, 401 invalidation + retry, and single-flight deduplication", async () => {
  const authCalls: Array<{ url: string; init?: RequestInit }> = [];
  let signInCount = 0;
  let refreshCount = 0;

  const authFetch: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    authCalls.push({ url, init });
    if (url.includes("securetoken.googleapis.com")) {
      refreshCount++;
      return new Response(
        JSON.stringify({
          id_token: `refreshed-token-${refreshCount}`,
          refresh_token: "refresh-token-v2",
          user_id: TEST_TALLY_UID,
          expires_in: "3600",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    signInCount++;
    await new Promise((r) => setTimeout(r, 10));
    return new Response(
      JSON.stringify({
        localId: TEST_TALLY_UID,
        idToken: `signin-token-${signInCount}`,
        refreshToken: "refresh-token-v1",
        expiresIn: "3600",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  // Single-flight deduplication: 3 concurrent calls trigger only 1 signInWithPassword
  const env = makeValidEnv();
  const baseMs = 1_700_000_000_000;
  const [a, b, c] = await Promise.all([
    getTallyFirebaseIdToken({ env, nowMs: baseMs, fetchImpl: authFetch }),
    getTallyFirebaseIdToken({ env, nowMs: baseMs, fetchImpl: authFetch }),
    getTallyFirebaseIdToken({ env, nowMs: baseMs, fetchImpl: authFetch }),
  ]);
  assert.equal(a.ok && b.ok && c.ok, true);
  assert.equal(signInCount, 1);

  // Subsequent call within TTL reuses cache without network call
  const cached = await getTallyFirebaseIdToken({ env, nowMs: baseMs + 60_000, fetchImpl: authFetch });
  assert.equal(cached.ok, true);
  if (cached.ok) {
    assert.equal(cached.fromCache, true);
    assert.equal(cached.idToken, "signin-token-1");
  }
  assert.equal(signInCount, 1);

  // Near/past expiry triggers refresh via securetoken.googleapis.com
  const refreshed = await getTallyFirebaseIdToken({
    env,
    nowMs: baseMs + 56 * 60_000,
    fetchImpl: authFetch,
  });
  assert.equal(refreshed.ok, true);
  if (refreshed.ok) {
    assert.equal(refreshed.idToken, "refreshed-token-1");
  }
  assert.equal(refreshCount, 1);

  // Now simulate Firestore returning 401 on cached token -> handler invalidates cache, re-signs in, retries once -> 200
  const fsTokensSeen: string[] = [];
  let fsAttempt = 0;
  const body = JSON.stringify(makeSampleTallyPayload());
  const sig = await signBodyBytes(body, TEST_SECRET);
  const res = await handleTallyWebhookPost(makeRequest(body, { "tally-signature": sig }), {
    env,
    nowMs: baseMs + 57 * 60_000,
    authFetchImpl: authFetch,
    firestoreFetchImpl: async (_input, init) => {
      fsAttempt++;
      const authHeader = new Headers(init?.headers).get("authorization") || "";
      fsTokensSeen.push(authHeader);
      if (fsAttempt === 1) {
        return new Response(JSON.stringify({ error: { code: 401, message: "UNAUTHENTICATED" } }), {
          status: 401,
        });
      }
      return new Response(JSON.stringify({ name: "ok" }), { status: 200 });
    },
  });

  assert.equal(res.status, 200);
  assert.equal(fsAttempt, 2);
  assert.deepEqual(fsTokensSeen, ["Bearer refreshed-token-1", "Bearer signin-token-2"]);
});

test("14. Firestore returns 403 Permission Denied -> 502 safe error, zero anonymous fallback", async () => {
  const fsCalls: Array<{ url: string; init?: RequestInit }> = [];
  const body = JSON.stringify(makeSampleTallyPayload());
  const sig = await signBodyBytes(body, TEST_SECRET);
  const req = makeRequest(body, { "tally-signature": sig });

  const res = await handleTallyWebhookPost(req, {
    env: makeValidEnv(),
    authFetchImpl: makeAuthOkFetch(),
    firestoreFetchImpl: makeFirestoreOkFetch(403, fsCalls),
  });

  assert.equal(res.status, 502);
  assert.equal(fsCalls.length, 1);
  assert.equal(new Headers(fsCalls[0].init?.headers).get("authorization"), "Bearer fresh-id-token-001");
});

test("15. Valid end-to-end signed Tally webhook -> Bearer ID Token write with exact 13 fields + 409 duplicate handling", async () => {
  const authCalls: Array<{ url: string; init?: RequestInit }> = [];
  const fsCalls: Array<{ url: string; init?: RequestInit }> = [];
  const body = JSON.stringify(makeSampleTallyPayload());
  const sig = await signBodyBytes(body, TEST_SECRET);

  const res = await handleTallyWebhookPost(makeRequest(body, { "tally-signature": sig }), {
    env: makeValidEnv(),
    authFetchImpl: makeAuthOkFetch({ calls: authCalls }),
    firestoreFetchImpl: makeFirestoreOkFetch(200, fsCalls),
  });

  assert.equal(res.status, 200);
  const json = (await res.json()) as Record<string, unknown>;
  assert.equal(json.ok, true);
  assert.equal(json.id, "resp_001_xyz");
  assert.equal(json.formId, "wL2aB9");
  assert.equal(json.duplicate, false);

  // Verify Firebase Auth used x-goog-api-key header (NOT query string key=) and Cloudflare-safe redirect: follow
  assert.equal(authCalls.length, 1);
  assert.equal(authCalls[0].url, "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword");
  assert.equal(authCalls[0].url.includes("key="), false);
  assert.equal(new Headers(authCalls[0].init?.headers).get("x-goog-api-key"), TEST_API_KEY);
  assert.equal(authCalls[0].init?.redirect, "follow");

  // Verify Firestore REST create used Bearer token, Cloudflare-safe redirect: follow, and exact 13 fields
  assert.equal(fsCalls.length, 1);
  assert.equal(
    fsCalls[0].url,
    `https://firestore.googleapis.com/v1/projects/${TEST_PROJECT_ID}/databases/(default)/documents/tally_submissions?documentId=resp_001_xyz`
  );
  assert.equal(new Headers(fsCalls[0].init?.headers).get("authorization"), "Bearer fresh-id-token-001");
  assert.equal(fsCalls[0].init?.redirect, "follow");

  const sentDoc = JSON.parse(String(fsCalls[0].init?.body)) as {
    fields: Record<string, { stringValue?: string; arrayValue?: { values: unknown[] } }>;
  };
  const keys = Object.keys(sentDoc.fields).sort();
  assert.deepEqual(keys, [
    "answers",
    "cfgSlug",
    "clientName",
    "clientPhone",
    "company",
    "eventId",
    "formId",
    "formName",
    "id",
    "source",
    "status",
    "submittedAt",
    "userEmail",
  ]);
  assert.equal(sentDoc.fields.status.stringValue, "new");
  assert.equal(sentDoc.fields.source.stringValue, "calcupdf-tally-webhook");
  assert.equal(sentDoc.fields.id.stringValue, "resp_001_xyz");

  // Duplicate submission (Firestore 409) returns idempotent 200 { duplicate: true }
  const dupRes = await handleTallyWebhookPost(makeRequest(body, { "tally-signature": sig }), {
    env: makeValidEnv(),
    authFetchImpl: makeAuthOkFetch(),
    firestoreFetchImpl: makeFirestoreOkFetch(409),
  });
  assert.equal(dupRes.status, 200);
  const dupJson = (await dupRes.json()) as Record<string, unknown>;
  assert.equal(dupJson.ok, true);
  assert.equal(dupJson.duplicate, true);
});

test("16. Rate limit keyed on cf-connecting-ip (ignores spoofed x-forwarded-for) -> 429", async () => {
  const body = JSON.stringify(makeSampleTallyPayload());
  const sig = await signBodyBytes(body, TEST_SECRET);
  const env = makeValidEnv();
  const authFetch = makeAuthOkFetch();
  const fsFetch = makeFirestoreOkFetch(200);

  let status429Seen = false;
  for (let i = 0; i < 31; i++) {
    const req = makeRequest(body, {
      "tally-signature": sig,
      "cf-connecting-ip": "203.0.113.77",
      "x-forwarded-for": `198.51.100.${i}`, // attacker spoofs X-Forwarded-For on every request
    });
    const res = await handleTallyWebhookPost(req, {
      env,
      nowMs: 1_700_000_000_000 + i,
      authFetchImpl: authFetch,
      firestoreFetchImpl: fsFetch,
    });
    if (i < 30) {
      assert.equal(res.status, 200);
    } else {
      assert.equal(res.status, 429);
      status429Seen = true;
    }
  }
  assert.equal(status429Seen, true);
});

test("17. Zero leakage of secrets, tokens, passwords, or customer PII in responses or logs", async () => {
  const capturedLogs: string[] = [];
  const origInfo = console.info;
  const origWarn = console.warn;
  const origError = console.error;
  console.info = (...args: unknown[]) => capturedLogs.push(args.map(String).join(" "));
  console.warn = (...args: unknown[]) => capturedLogs.push(args.map(String).join(" "));
  console.error = (...args: unknown[]) => capturedLogs.push(args.map(String).join(" "));

  try {
    const body = JSON.stringify(makeSampleTallyPayload());
    const sig = await signBodyBytes(body, TEST_SECRET);
    const resOk = await handleTallyWebhookPost(makeRequest(body, { "tally-signature": sig }), {
      env: makeValidEnv(),
      authFetchImpl: makeAuthOkFetch({ idToken: "SECRET_JWT_TOKEN_VALUE_XYZ" }),
      firestoreFetchImpl: makeFirestoreOkFetch(200),
    });
    const textOk = await resOk.text();

    const resFail = await handleTallyWebhookPost(makeRequest(body, { "tally-signature": sig }), {
      env: makeValidEnv(),
      authFetchImpl: makeAuthOkFetch({ idToken: "SECRET_JWT_TOKEN_VALUE_XYZ" }),
      firestoreFetchImpl: makeFirestoreOkFetch(403),
    });
    const textFail = await resFail.text();

    const allOutput = `${textOk}\n${textFail}\n${capturedLogs.join("\n")}`;
    const forbiddenSubstrings = [
      TEST_SECRET,
      TEST_API_KEY,
      TEST_TALLY_PASSWORD,
      TEST_TALLY_EMAIL,
      "SECRET_JWT_TOKEN_VALUE_XYZ",
      "refresh-token-001",
      "jan.kowalski@example.com",
      "Jan Kowalski",
      "+48 500 600 700",
      "Meble Jan",
      "420 cm",
    ];
    for (const secretOrPii of forbiddenSubstrings) {
      assert.equal(
        allOutput.includes(secretOrPii),
        false,
        `Detected forbidden secret or PII in output/logs: ${secretOrPii}`
      );
    }
  } finally {
    console.info = origInfo;
    console.warn = origWarn;
    console.error = origError;
  }
});

test("18. [STATIC CHECK — NOT EMULATOR] firestore.rules & adminConfig.ts structural security invariants", () => {
  const rulesPath = path.join(process.cwd(), "firestore.rules");
  const rules = fs.readFileSync(rulesPath, "utf8");

  // Must NEVER allow public/anonymous create
  assert.equal(/allow\s+create\s*:\s*if\s+true\b/i.test(rules), false);
  // Must use explicit FAIL-CLOSED placeholder until owner substitutes real UID
  assert.equal(rules.includes('return "REPLACE_WITH_TALLY_WEBHOOK_UID";'), true);
  assert.equal(rules.includes('tallyWebhookUid() != "REPLACE_WITH_TALLY_WEBHOOK_UID"'), true);
  // Tally submissions must require isTallyWebhook() && isValidTallySubmission(subId)
  assert.equal(
    rules.includes("allow create: if isTallyWebhook() && isValidTallySubmission(subId);"),
    true
  );
  // Technical account must be explicitly excluded from admin, signedIn, companies, private_configurators, app_settings
  assert.equal(rules.includes("allow read: if !isTallyWebhook();"), true);
  assert.equal(rules.includes("&& !isTallyWebhook()"), true);
  // Default deny catch-all must exist
  assert.equal(rules.includes("match /{document=**}"), true);
  assert.equal(rules.includes("allow read, write: if false;"), true);
  // Admin UI copy must stay synchronized (no old public create rule)
  assert.equal(
    FIRESTORE_SECURITY_RULES.includes("allow create: if isTallyWebhook() && isValidTallySubmission(subId);"),
    true
  );
  assert.equal(
    FIRESTORE_SECURITY_RULES.includes('tallyWebhookUid() != "REPLACE_WITH_TALLY_WEBHOOK_UID"'),
    true
  );
});
