import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { AccessControlStore } from "./accessControl";
import { type FirebaseJwk, resetAdminAuthCacheForTest } from "./adminAuth";
import {
  AiControlCenterStore,
  DEFAULT_LISEK_MODEL_GEMINI,
  DEFAULT_LISEK_MODEL_GROQ,
  buildUnifiedUsageSnapshot,
  getUnifiedModelCatalog,
  resolveHonestStatus,
  validateModelCompatibility,
} from "./aiControlCenter";
import {
  handleControlCenterGet,
  handleControlCenterMethodNotAllowed,
  handleControlCenterPatch,
  handleTestLisekPost,
} from "./aiControlCenterHandlers";

const PROJECT_ID = "calcupdf-p232-test";
const BASE_URL = "https://calcupdf.com";
const NOW_MS = 1_760_000_000_000;
const NOW_SEC = Math.floor(NOW_MS / 1000);

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function generateKeypair(kid = "p232-kid-1"): Promise<{
  privateKey: CryptoKey;
  publicJwk: FirebaseJwk;
}> {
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
  return {
    privateKey: pair.privateKey,
    publicJwk: { ...exported, kid, kty: "RSA", alg: "RS256", use: "sig" },
  };
}

async function signJwt(
  privateKey: CryptoKey,
  payload: Record<string, unknown>,
  kid = "p232-kid-1"
): Promise<string> {
  const h = toBase64Url(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT", kid })));
  const p = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(`${h}.${p}`)
  );
  return `${h}.${p}.${toBase64Url(new Uint8Array(sig))}`;
}

function makeClaims(sub: string, email: string): Record<string, unknown> {
  return {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub,
    email,
    email_verified: true,
    iat: NOW_SEC - 60,
    auth_time: NOW_SEC - 60,
    exp: NOW_SEC + 3600,
  };
}

function baseEnv(overrides?: Record<string, string | undefined>) {
  return {
    NODE_ENV: "production",
    NEXT_PUBLIC_SITE_URL: BASE_URL,
    FIREBASE_PROJECT_ID: PROJECT_ID,
    OWNER_ADMIN_UIDS: "uid-owner-232",
    OWNER_ADMIN_EMAILS: "owner@example.test",
    ...overrides,
  };
}

function reqWithToken(
  url: string,
  token: string | null,
  init?: RequestInit & { origin?: string }
): Request {
  const headers = new Headers(init?.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init?.origin) headers.set("Origin", init.origin);
  return new Request(url, { ...init, headers });
}

test("Phase 23.2: honest status resolver never fakes connected or active", () => {
  assert.equal(
    resolveHonestStatus({
      enabled: false,
      bindingAvailable: true,
      integrationType: "api_key",
      lastTestStatus: "connected",
      hasRecentSuccessfulUsage: true,
    }),
    "disabled"
  );
  assert.equal(
    resolveHonestStatus({
      enabled: true,
      bindingAvailable: false,
      integrationType: "api_key",
    }),
    "missing_secret"
  );
  assert.equal(
    resolveHonestStatus({
      enabled: true,
      bindingAvailable: false,
      integrationType: "cloudflare_binding",
    }),
    "missing_binding"
  );
  assert.equal(
    resolveHonestStatus({
      enabled: true,
      bindingAvailable: true,
      integrationType: "api_key",
      lastTestStatus: "not_tested",
    }),
    "not_tested"
  );
  assert.equal(
    resolveHonestStatus({
      enabled: true,
      bindingAvailable: true,
      integrationType: "api_key",
      lastTestStatus: "connected",
    }),
    "connected"
  );
  assert.equal(
    resolveHonestStatus({
      enabled: true,
      bindingAvailable: true,
      integrationType: "api_key",
      lastTestStatus: "connected",
      hasRecentSuccessfulUsage: true,
    }),
    "active"
  );
  assert.equal(
    resolveHonestStatus({
      enabled: true,
      bindingAvailable: true,
      integrationType: "api_key",
      lastTestStatus: "rate_limited",
    }),
    "rate_limited"
  );
});

test("Phase 23.2: model compatibility guards block invalid pairings", () => {
  const catalog = getUnifiedModelCatalog();
  assert.ok(catalog.some((m) => m.supportsEmbeddings));
  assert.ok(catalog.some((m) => m.supportsChat && m.supportsVision));

  // Embedding model CANNOT be assigned to chat
  const embForChat = validateModelCompatibility({
    provider: "gemini",
    modelId: "text-embedding-004",
    taskKind: "chat",
  });
  assert.equal(embForChat.ok, false);
  if (!embForChat.ok) assert.equal(embForChat.code, "EMBEDDING_MODEL_FOR_CHAT");

  // Chat model CANNOT be assigned to embeddings
  const chatForEmb = validateModelCompatibility({
    provider: "gemini",
    modelId: "gemini-2.5-flash",
    taskKind: "embeddings",
  });
  assert.equal(chatForEmb.ok, false);
  if (!chatForEmb.ok) assert.equal(chatForEmb.code, "MODEL_NOT_EMBEDDING");

  // Non-vision model CANNOT be assigned to vision
  const noVision = validateModelCompatibility({
    provider: "groq",
    modelId: "llama-3.1-8b-instant",
    taskKind: "vision",
  });
  assert.equal(noVision.ok, false);
  if (!noVision.ok) assert.equal(noVision.code, "MODEL_NO_VISION");

  // Out-of-range temperature rejected
  const badTemp = validateModelCompatibility({
    provider: "gemini",
    modelId: "gemini-2.5-flash",
    taskKind: "chat",
    temperature: 3.5,
  });
  assert.equal(badTemp.ok, false);
  if (!badTemp.ok) assert.equal(badTemp.code, "INVALID_TEMPERATURE");

  // Valid Lisek pairing passes
  const validLisek = validateModelCompatibility({
    provider: "gemini",
    modelId: DEFAULT_LISEK_MODEL_GEMINI,
    taskKind: "chat",
    temperature: 0.4,
  });
  assert.equal(validLisek.ok, true);
});

test("Phase 23.2: Lisek defaults match legacy production config and features stay isolated", () => {
  const store = new AiControlCenterStore();
  const lisek = store.getProfile("lisek");
  assert.equal(lisek.provider, "gemini");
  assert.equal(lisek.modelId, DEFAULT_LISEK_MODEL_GEMINI);
  assert.equal(lisek.fallbackProvider, "groq");
  assert.equal(lisek.fallbackModelId, DEFAULT_LISEK_MODEL_GROQ);
  assert.equal(lisek.maxOutputTokens, 400);
  assert.equal(lisek.temperature, 0.4);
  assert.equal(lisek.dailyLimit, 20);
  assert.equal(lisek.requestsPerMinute, 10);
  assert.equal(lisek.maxHistoryMessages, 8);
  assert.equal(lisek.maxMessageChars, 800);
  assert.equal(lisek.timeoutMs, 12_000);

  // Disabling Lisek does NOT disable admin_testing
  const upd = store.updateProfile({
    id: "lisek",
    patch: { enabled: false },
    actorUid: "uid-owner-232",
    actorRole: "OWNER_ADMIN",
    reason: "Wylaczenie Liska testowo",
  });
  assert.equal(upd.ok, true);
  assert.equal(store.getProfile("lisek").enabled, false);
  assert.equal(store.getProfile("admin_testing").enabled, true);

  // Secret fields strictly forbidden
  const sec = store.updateProfile({
    id: "lisek",
    patch: { apiKey: "AIzaFakeSecret12345" },
    actorUid: "uid-owner-232",
    actorRole: "OWNER_ADMIN",
    reason: "Proba sekretu",
  });
  assert.equal(sec.ok, false);
  if (!sec.ok) assert.equal(sec.code, "SECRET_FIELD_FORBIDDEN");
});

test("Phase 23.2: honest usage analytics returns No data when empty and aggregates real events", () => {
  const empty = buildUnifiedUsageSnapshot([], "7d", NOW_MS);
  assert.equal(empty.hasData, false);
  assert.equal(empty.requests, 0);
  assert.equal(empty.totalTokens, null);
  assert.equal(empty.avgLatencyMs, null);
  assert.equal(empty.estimatedCostUsd, null);
  assert.ok(empty.costNote.includes("No data"));

  const agg = buildUnifiedUsageSnapshot(
    [
      {
        eventId: "e1",
        featureId: "lisek",
        provider: "gemini",
        modelId: "gemini-flash-lite-latest",
        keyDisplayName: "GEMINI_API_KEY",
        quotaGroupId: "gemini_project",
        inputTokens: 120,
        outputTokens: 80,
        totalTokens: 200,
        latencyMs: 300,
        status: "ok",
        errorCode: null,
        dataSource: "provider_actual",
        costUsd: null,
        currency: null,
        pricingLabel: "free_documented",
        timestamp: new Date(NOW_MS - 1_000).toISOString(),
      },
      {
        eventId: "e2",
        featureId: "lisek",
        provider: "groq",
        modelId: "openai/gpt-oss-20b",
        keyDisplayName: "GROQ_API_KEY",
        quotaGroupId: "groq_org",
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
        latencyMs: 500,
        status: "rate_limited",
        errorCode: "HTTP_429",
        dataSource: "local_usage",
        costUsd: null,
        currency: null,
        pricingLabel: "free_documented",
        timestamp: new Date(NOW_MS - 2_000).toISOString(),
      },
    ],
    "today",
    NOW_MS
  );
  assert.equal(agg.hasData, true);
  assert.equal(agg.requests, 2);
  assert.equal(agg.rateLimits, 1);
  assert.equal(agg.inputTokens, 120);
  assert.equal(agg.outputTokens, 80);
  assert.equal(agg.totalTokens, 200);
  assert.equal(agg.avgLatencyMs, 400);
  assert.equal(agg.estimatedCostUsd, null);
  assert.equal(agg.byProvider.gemini.requests, 1);
  assert.equal(agg.byProvider.groq.requests, 1);
});

test("Phase 23.2: API RBAC, CSRF, 405, secret blocking, and live Lisek test", async () => {
  resetAdminAuthCacheForTest();
  const { privateKey, publicJwk } = await generateKeypair();
  const accessStore = new AccessControlStore();
  accessStore.createInvite({
    actorUid: "uid-owner-232",
    actorRole: "OWNER_ADMIN",
    email: "mgr@example.test",
    role: "AI_MANAGER",
    reason: "Operator AI",
    nowMs: NOW_MS,
  });
  accessStore.reconcileIdentity({
    uid: "uid-mgr-232",
    email: "mgr@example.test",
    emailVerified: true,
    nowMs: NOW_MS,
  });

  const controlStore = new AiControlCenterStore();
  const fakeSecret = "AIzaSyFakeUnitTestSecret999999999999";
  const env = baseEnv({ GEMINI_API_KEY: fakeSecret });
  const deps = {
    env,
    nowMs: NOW_MS,
    jwksOverride: [publicJwk],
    accessStore,
    controlStore,
    providerFetchImpl: async () =>
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "Lisek dziala poprawnie." }] } }],
          usageMetadata: { promptTokenCount: 15, candidatesTokenCount: 6, totalTokenCount: 21 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      ),
  };

  const ownerJwt = await signJwt(privateKey, makeClaims("uid-owner-232", "owner@example.test"));
  const mgrJwt = await signJwt(privateKey, makeClaims("uid-mgr-232", "mgr@example.test"));
  const userJwt = await signJwt(privateKey, makeClaims("uid-user-232", "plain@example.test"));

  // 401 without token
  assert.equal(
    (await handleControlCenterGet(reqWithToken(`${BASE_URL}/api/admin/ai-control-center`, null), deps)).status,
    401
  );
  // 403 for plain USER
  assert.equal(
    (await handleControlCenterGet(reqWithToken(`${BASE_URL}/api/admin/ai-control-center`, userJwt), deps)).status,
    403
  );
  // 200 for AI_MANAGER & OWNER_ADMIN with noindex + no-store + zero secret leaks
  const mgrGet = await handleControlCenterGet(
    reqWithToken(`${BASE_URL}/api/admin/ai-control-center`, mgrJwt),
    deps
  );
  assert.equal(mgrGet.status, 200);
  assert.equal(mgrGet.headers.get("X-Robots-Tag"), "noindex, nofollow");
  assert.match(mgrGet.headers.get("Cache-Control") || "", /no-store/);
  const mgrText = await mgrGet.text();
  assert.equal(mgrText.includes(fakeSecret), false, "Secret value must never leak!");

  // 405 Method Not Allowed
  assert.equal(handleControlCenterMethodNotAllowed("GET, PATCH").status, 405);

  // 403 CSRF Origin mismatch
  assert.equal(
    (
      await handleControlCenterPatch(
        reqWithToken(`${BASE_URL}/api/admin/ai-control-center`, ownerJwt, {
          method: "PATCH",
          origin: "https://evil.example",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "kill_switch", active: true, reason: "Test" }),
        }),
        deps
      )
    ).status,
    403
  );

  // 415 invalid Content-Type
  assert.equal(
    (
      await handleControlCenterPatch(
        reqWithToken(`${BASE_URL}/api/admin/ai-control-center`, ownerJwt, {
          method: "PATCH",
          origin: BASE_URL,
          headers: { "Content-Type": "text/plain" },
          body: "{}",
        }),
        deps
      )
    ).status,
    415
  );

  // 400 secret field rejected in PATCH
  assert.equal(
    (
      await handleControlCenterPatch(
        reqWithToken(`${BASE_URL}/api/admin/ai-control-center`, mgrJwt, {
          method: "PATCH",
          origin: BASE_URL,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "profile",
            profileId: "lisek",
            patch: { apiKey: "secret-should-be-blocked" },
            reason: "Secret field test",
          }),
        }),
        deps
      )
    ).status,
    400
  );

  // 400 invalid embedding model assigned to Lisek chat profile
  assert.equal(
    (
      await handleControlCenterPatch(
        reqWithToken(`${BASE_URL}/api/admin/ai-control-center`, mgrJwt, {
          method: "PATCH",
          origin: BASE_URL,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "profile",
            profileId: "lisek",
            patch: { modelId: "text-embedding-004" },
            reason: "Invalid model test",
          }),
        }),
        deps
      )
    ).status,
    400
  );

  // Live Lisek test with mocked upstream returns connected + actual tokens + ZERO secret leaks
  const testRes = await handleTestLisekPost(
    reqWithToken(`${BASE_URL}/api/admin/ai-control-center/test-lisek`, mgrJwt, {
      method: "POST",
      origin: BASE_URL,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Ping" }),
    }),
    deps
  );
  assert.equal(testRes.status, 200);
  const testText = await testRes.text();
  assert.equal(testText.includes(fakeSecret), false);
  const testJson = JSON.parse(testText) as {
    ok: boolean;
    status: string;
    dataSource: string;
    tokens: { totalTokens: number };
  };
  assert.equal(testJson.ok, true);
  assert.equal(testJson.status, "connected");
  assert.equal(testJson.dataSource, "provider_actual");
  assert.equal(testJson.tokens.totalTokens, 21);

  // Test Lisek when kill switch is active -> disabled (never calls upstream)
  await handleControlCenterPatch(
    reqWithToken(`${BASE_URL}/api/admin/ai-control-center`, ownerJwt, {
      method: "PATCH",
      origin: BASE_URL,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "kill_switch", active: true, reason: "Test kill switch" }),
    }),
    deps
  );
  const killedTest = await handleTestLisekPost(
    reqWithToken(`${BASE_URL}/api/admin/ai-control-center/test-lisek`, ownerJwt, {
      method: "POST",
      origin: BASE_URL,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }),
    deps
  );
  const killedJson = (await killedTest.json()) as { ok: boolean; status: string };
  assert.equal(killedJson.ok, false);
  assert.equal(killedJson.status, "disabled");
});

test("Phase 23.2 hygiene: zero long dashes (U+2013/U+2014) and zero private gmail literals in new files", () => {
  const files = [
    "src/lib/aiControlCenter.ts",
    "src/lib/aiControlCenterHandlers.ts",
    "src/app/api/admin/ai-control-center/route.ts",
    "src/app/api/admin/ai-control-center/test-lisek/route.ts",
    "src/components/AdminAiControlCenter.tsx",
  ];
  for (const rel of files) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.equal(/[\u2013\u2014]/.test(content), false, `Long dash found in ${rel}`);
    assert.equal(/@gmail\.com/i.test(content), false, `Private gmail found in ${rel}`);
  }
});
