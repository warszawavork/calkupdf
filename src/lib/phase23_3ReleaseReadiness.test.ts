import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { type FirebaseJwk, resetAdminAuthCacheForTest } from "./adminAuth";
import {
  getSharedAiControlCenterStore,
  getUnifiedModelCatalog,
  resetSharedAiControlCenterStoreForTest,
} from "./aiControlCenter";
import { geminiRuntimeAdapter, groqRuntimeAdapter } from "./aiRuntimeAdapters";
import {
  handleAdminRuntimeTestPost,
  handleAssistantChatPost,
  handleAssistantPublishPost,
  handlePublicAssistantMetaGet,
} from "./aiRuntimeApiHandlers";
import {
  AiRuntimeStateStore,
  generateOpaquePublicToken,
  sha256Hex,
} from "./aiRuntimePublishing";
import {
  handleAgentConfirmPost,
  handleAgentToolExecutePost,
} from "./agentApiHandlers";
import { resetRateLimitBucketsForTest } from "./apiSecurity";
import { InMemoryAssistantStore } from "./assistantEntitlement";
import { createDefaultAssistantProfileConfig } from "./assistantStudioTypes";
import {
  handleKnowledgeDocumentPatch,
  handleKnowledgeStructuredPost,
  handleKnowledgeUploadPost,
} from "./knowledgeApiHandlers";
import { KnowledgeRepository } from "./knowledgePipeline";
import { deriveTenantScopeId } from "./knowledgeFileSecurity";
import { createGeminiEmbeddingAdapter } from "./knowledgeVectors";
import { POST as lisekPost } from "../app/api/ai/route";

const PROJECT_ID = "calcupdf-p233-test";
const BASE_URL = "https://calcupdf.com";
const OWNER_UID = "uid-owner-233";
const OWNER_EMAIL = "owner@example.test";
const NOW_MS = 1_760_000_000_000;
const NOW_SEC = Math.floor(NOW_MS / 1000);

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function generateKeypair(kid = "p233-kid-1"): Promise<{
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
  kid = "p233-kid-1"
): Promise<string> {
  const h = toBase64Url(
    new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT", kid }))
  );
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

function makeBaseEnv(overrides?: Record<string, string | undefined>) {
  return {
    NODE_ENV: "production",
    NEXT_PUBLIC_SITE_URL: BASE_URL,
    FIREBASE_PROJECT_ID: PROJECT_ID,
    OWNER_ADMIN_UIDS: OWNER_UID,
    OWNER_ADMIN_EMAILS: OWNER_EMAIL,
    AI_RUNTIME_ENABLED: "true",
    AI_PUBLIC_CHAT_ENABLED: "true",
    AI_KNOWLEDGE_BASE_ENABLED: "true",
    AI_DOCUMENT_UPLOAD_ENABLED: "true",
    AI_AGENT_TOOLS_ENABLED: "true",
    ...overrides,
  };
}

async function makeAssistantStore() {
  const store = new InMemoryAssistantStore();
  const baseCfg = createDefaultAssistantProfileConfig();
  await store.updateProfile({
    ownerUid: OWNER_UID,
    assistantId: "asst_p233_1",
    schemaVersion: 1,
    entitlementGeneration: 1,
    status: "active",
    runtimeStatus: "profile_saved_runtime_pending",
    profile: {
      ...baseCfg,
      name: "Asystent P233",
      roleDescription: "Pomocnik testowy Phase 23.3",
      greeting: "Dzien dobry!",
      fallbackBehavior: "Odpowiedz krotko.",
    },
    createdAt: new Date(NOW_MS).toISOString(),
    updatedAt: new Date(NOW_MS).toISOString(),
    archivedAt: null,
  });
  return store;
}

function jsonReq(url: string, body: unknown, token?: string, method = "POST"): Request {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Origin: BASE_URL,
    "cf-connecting-ip": "198.51.100.42",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return new Request(url, {
    method,
    headers,
    body: JSON.stringify(body),
  });
}

test.beforeEach(() => {
  resetSharedAiControlCenterStoreForTest();
  resetRateLimitBucketsForTest();
  resetAdminAuthCacheForTest();
});

test.afterEach(() => {
  resetSharedAiControlCenterStoreForTest();
  resetRateLimitBucketsForTest();
  resetAdminAuthCacheForTest();
});

test("central global kill switch blocks runtime, public meta, publish, knowledge, and agent endpoints", async () => {
  const { privateKey, publicJwk } = await generateKeypair();
  const token = await signJwt(privateKey, makeClaims(OWNER_UID, OWNER_EMAIL));
  const env = makeBaseEnv();
  const assistantStore = await makeAssistantStore();
  const runtimeStore = new AiRuntimeStateStore();
  const profile = await assistantStore.getProfile(OWNER_UID);
  assert.ok(profile);
  const rawToken = generateOpaquePublicToken();
  const tokenHash = await sha256Hex(rawToken);
  runtimeStore.upsertProfileSnapshot(profile);
  runtimeStore.savePublication({
    assistantId: profile.assistantId,
    ownerUid: OWNER_UID,
    status: "published",
    publicTokenHash: tokenHash,
    tokenPrefix: rawToken.slice(0, 6),
    termsAcceptedAt: new Date(NOW_MS).toISOString(),
    retentionMode: "ephemeral",
    publishedAt: new Date(NOW_MS).toISOString(),
    updatedAt: new Date(NOW_MS).toISOString(),
    revokedReason: null,
  });

  // Activate central global kill switch
  const cc = getSharedAiControlCenterStore();
  const ks = cc.setGlobalKillSwitch({
    active: true,
    actorUid: OWNER_UID,
    actorRole: "owner_admin",
    reason: "Test awaryjnego zatrzymania",
  });
  assert.equal(ks.ok, true);

  // 1. Public assistant metadata
  const metaRes = await handlePublicAssistantMetaGet(
    new Request(`${BASE_URL}/api/a/${rawToken}`, {
      headers: { "cf-connecting-ip": "198.51.100.10" },
    }),
    rawToken,
    { env, nowMs: NOW_MS, runtimeStore, assistantStore, jwksOverride: [publicJwk] }
  );
  assert.equal(metaRes.status, 503);
  const metaJson = (await metaRes.json()) as { code?: string };
  assert.equal(metaJson.code, "PUBLIC_CHAT_DISABLED");

  // 2. Owner publish
  const pubRes = await handleAssistantPublishPost(
    jsonReq(`${BASE_URL}/api/ai-assistants/publish`, { action: "publish", termsAccepted: true }, token),
    { env, nowMs: NOW_MS, runtimeStore, assistantStore, jwksOverride: [publicJwk] }
  );
  assert.equal(pubRes.status, 503);

  // 3. Assistant chat
  const chatRes = await handleAssistantChatPost(
    jsonReq(
      `${BASE_URL}/api/ai-assistants/chat`,
      { messages: [{ role: "user", content: "Hej" }] },
      token
    ),
    { env, nowMs: NOW_MS, runtimeStore, assistantStore, jwksOverride: [publicJwk] }
  );
  assert.equal(chatRes.status, 503);
  const chatJson = (await chatRes.json()) as { code?: string };
  assert.equal(chatJson.code, "AI_CONTROL_BLOCKED");

  // 4. Admin runtime test
  const testRes = await handleAdminRuntimeTestPost(
    jsonReq(`${BASE_URL}/api/admin/ai-runtime/test`, { message: "Ping" }, token),
    { env, nowMs: NOW_MS, runtimeStore, assistantStore, jwksOverride: [publicJwk] }
  );
  assert.equal(testRes.status, 503);

  // 5. Knowledge structured & upload
  const kbStructRes = await handleKnowledgeStructuredPost(
    jsonReq(`${BASE_URL}/api/ai-assistants/knowledge`, { faqs: [], facts: [] }, token),
    { env, nowMs: NOW_MS, assistantStore, jwksOverride: [publicJwk] }
  );
  assert.equal(kbStructRes.status, 503);

  const fd = new FormData();
  fd.append("file", new File(["hello"], "test.txt", { type: "text/plain" }));
  const kbUploadRes = await handleKnowledgeUploadPost(
    new Request(`${BASE_URL}/api/ai-assistants/knowledge/upload`, {
      method: "POST",
      headers: {
        Origin: BASE_URL,
        Authorization: `Bearer ${token}`,
        "cf-connecting-ip": "198.51.100.11",
      },
      body: fd,
    }),
    { env, nowMs: NOW_MS, assistantStore, jwksOverride: [publicJwk] }
  );
  assert.equal(kbUploadRes.status, 503);

  // 6. Knowledge reprocess patch
  const repo = new KnowledgeRepository();
  const tenantScope = await deriveTenantScopeId({
    ownerUid: OWNER_UID,
    assistantId: profile.assistantId,
  });
  repo.saveDocument({
    documentId: "doc_p233_1",
    ownerUid: OWNER_UID,
    assistantId: profile.assistantId,
    tenantScope,
    title: "Test Doc",
    originalFileName: "test.txt",
    fileType: "txt",
    mimeType: "text/plain",
    sizeBytes: 5,
    contentHash: "abc123",
    storageKey: `knowledge/${tenantScope}/${profile.assistantId}/doc_p233_1.txt`,
    status: "ready",
    enabled: true,
    version: 1,
    activeVersion: 1,
    pipelineVersion: "p22_v1",
    embeddingProfileVersion: "bge_m3_v1",
    pageCount: 1,
    chunkCount: 1,
    extractedCharCount: 5,
    requiresOcr: false,
    malwareScanStatus: "clean",
    languageHint: "pl",
    errorCode: null,
    errorMessage: null,
    createdAt: new Date(NOW_MS).toISOString(),
    updatedAt: new Date(NOW_MS).toISOString(),
    indexedAt: new Date(NOW_MS).toISOString(),
    deletedAt: null,
    usage: {
      processedChars: 5,
      estimatedTokens: 2,
      chunkCount: 1,
      embeddingRequests: 0,
      embeddingProvider: null,
      embeddingModel: null,
      embeddingTokens: null,
      embeddingCostUsd: null,
      searchRequests: 0,
      usageSource: "no_data",
    },
  });
  const kbReprocessRes = await handleKnowledgeDocumentPatch(
    jsonReq(`${BASE_URL}/api/ai-assistants/knowledge/doc_p233_1`, { action: "reprocess" }, token, "PATCH"),
    "doc_p233_1",
    { env, nowMs: NOW_MS, assistantStore, repo, jwksOverride: [publicJwk] }
  );
  assert.equal(kbReprocessRes.status, 503);

  // 7. Agent tool execute & confirm
  const agentExecRes = await handleAgentToolExecutePost(
    jsonReq(`${BASE_URL}/api/ai-assistants/agent/tools`, { toolId: "search_knowledge_base", args: {} }, token),
    { env, nowMs: NOW_MS, assistantStore, jwksOverride: [publicJwk] }
  );
  assert.equal(agentExecRes.status, 503);

  const agentConfirmRes = await handleAgentConfirmPost(
    jsonReq(
      `${BASE_URL}/api/ai-assistants/agent/confirm`,
      { actionId: "act_1", confirmationToken: "tok_1", toolId: "create_lead", args: {} },
      token
    ),
    { env, nowMs: NOW_MS, assistantStore, jwksOverride: [publicJwk] }
  );
  assert.equal(agentConfirmRes.status, 503);
});

test("explicit admin profile disable blocks only that module", async () => {
  const { privateKey, publicJwk } = await generateKeypair();
  const token = await signJwt(privateKey, makeClaims(OWNER_UID, OWNER_EMAIL));
  const env = makeBaseEnv();
  const assistantStore = await makeAssistantStore();

  const cc = getSharedAiControlCenterStore();
  const upd = cc.updateProfile({
    id: "agent_tools",
    patch: { enabled: false },
    actorUid: OWNER_UID,
    actorRole: "owner_admin",
    reason: "Tymczasowe wylaczenie narzedzi agenta",
  });
  assert.equal(upd.ok, true);

  const agentRes = await handleAgentToolExecutePost(
    jsonReq(`${BASE_URL}/api/ai-assistants/agent/tools`, { toolId: "search_knowledge_base", args: {} }, token),
    { env, nowMs: NOW_MS, assistantStore, jwksOverride: [publicJwk] }
  );
  assert.equal(agentRes.status, 503);
  const agentJson = (await agentRes.json()) as { code?: string };
  assert.equal(agentJson.code, "AI_CONTROL_BLOCKED");

  // Knowledge profile was NOT disabled, so structured save still passes control check
  const kbRes = await handleKnowledgeStructuredPost(
    jsonReq(`${BASE_URL}/api/ai-assistants/knowledge`, { faqs: [], facts: [] }, token),
    { env, nowMs: NOW_MS, assistantStore, jwksOverride: [publicJwk] }
  );
  assert.equal(kbRes.status, 200);
});

test("saveConversation refuses cross-session conversationId overwrite (IDOR guard)", () => {
  const store = new AiRuntimeStateStore();
  const futureIso = new Date(Date.now() + 3600_000).toISOString();
  const nowIso = new Date().toISOString();

  const firstSaved = store.saveConversation(
    {
      conversationId: "conv_shared_target_1234",
      assistantId: "asst_A",
      ownerUid: "owner_A",
      sessionHash: "session_hash_victim",
      messages: [{ id: "m1", role: "user", content: "Tajna wiadomosc", createdAt: nowIso }],
      createdAt: nowIso,
      updatedAt: nowIso,
      expiresAt: futureIso,
      status: "active",
    },
    "ephemeral"
  );
  assert.equal(firstSaved, true);

  // Attacker with different sessionHash tries to overwrite same conversationId
  const attackerSaved = store.saveConversation(
    {
      conversationId: "conv_shared_target_1234",
      assistantId: "asst_A",
      ownerUid: "owner_A",
      sessionHash: "session_hash_attacker",
      messages: [{ id: "m2", role: "user", content: "Nadpisane", createdAt: nowIso }],
      createdAt: nowIso,
      updatedAt: nowIso,
      expiresAt: futureIso,
      status: "active",
    },
    "ephemeral"
  );
  assert.equal(attackerSaved, false);

  // Victim data remains intact
  const victim = store.getConversationForSession(
    "conv_shared_target_1234",
    "asst_A",
    "session_hash_victim"
  );
  assert.ok(victim);
  assert.equal(victim.messages[0].content, "Tajna wiadomosc");

  // Legitimate owner session can update normally
  const ownerUpdate = store.saveConversation(
    {
      ...victim,
      messages: [...victim.messages, { id: "m3", role: "assistant", content: "OK", createdAt: nowIso }],
    },
    "ephemeral"
  );
  assert.equal(ownerUpdate, true);
});

test("runtime adapters and gemini embedding adapter enforce Cloudflare-safe redirect: follow and bounded JSON", async () => {
  let seenGeminiRedirect: string | undefined;
  const gemBigRes = await geminiRuntimeAdapter.generate({
    provider: "gemini",
    model: "gemini-2.5-flash",
    systemInstruction: "Sys",
    messages: [{ role: "user", content: "Hi" }],
    maxOutputTokens: 100,
    temperature: 0.2,
    timeoutMs: 5_000,
    stream: false,
    apiKey: "test-key-123456",
    fetchImpl: async (_url, init) => {
      seenGeminiRedirect = init?.redirect;
      return new Response("x".repeat(300 * 1024), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  assert.equal(seenGeminiRedirect, "follow");
  assert.equal(gemBigRes.ok, false);
  if (!gemBigRes.ok) {
    assert.equal(gemBigRes.errorCode, "UPSTREAM_PAYLOAD_TOO_LARGE");
  }

  let seenGroqRedirect: string | undefined;
  const groqBigRes = await groqRuntimeAdapter.generate({
    provider: "groq",
    model: "llama-3.3-70b-versatile",
    systemInstruction: "Sys",
    messages: [{ role: "user", content: "Hi" }],
    maxOutputTokens: 100,
    temperature: 0.2,
    timeoutMs: 5_000,
    stream: false,
    apiKey: "test-key-123456",
    fetchImpl: async (_url, init) => {
      seenGroqRedirect = init?.redirect;
      return new Response("x".repeat(300 * 1024), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  assert.equal(seenGroqRedirect, "follow");
  assert.equal(groqBigRes.ok, false);
  if (!groqBigRes.ok) {
    assert.equal(groqBigRes.errorCode, "UPSTREAM_PAYLOAD_TOO_LARGE");
  }

  let seenEmbRedirect: string | undefined;
  let hasEmbSignal = false;
  const embAdapter = createGeminiEmbeddingAdapter("test-key-1234567890", {
    fetchImpl: async (_url, init) => {
      seenEmbRedirect = init?.redirect;
      hasEmbSignal = Boolean(init?.signal);
      return new Response("x".repeat(600 * 1024), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  await assert.rejects(() => embAdapter.embedTexts(["hello"]), /rozmiar/);
  assert.equal(seenEmbRedirect, "follow");
  assert.equal(hasEmbSignal, true);
});

test("/api/ai honors language override, groq primary ordering, and logs upstream failures", async () => {
  const prevFetch = globalThis.fetch;
  const prevGem = process.env.GEMINI_API_KEY;
  const prevGroq = process.env.GROQ_API_KEY;
  const calls: Array<{ url: string; body: string }> = [];

  process.env.GEMINI_API_KEY = "mock-gemini-key-p233";
  process.env.GROQ_API_KEY = "mock-groq-key-p233";

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url, body });

    if (url.includes("api.groq.com")) {
      return new Response("rate limited", { status: 429 });
    }
    if (url.includes("generativelanguage.googleapis.com")) {
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "Hello from Gemini fallback." }] } }],
          usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response("unexpected", { status: 500 });
  }) as typeof fetch;

  try {
    const cc = getSharedAiControlCenterStore();
    const profRes = cc.updateProfile({
      id: "lisek",
      patch: {
        provider: "groq",
        modelId: "openai/gpt-oss-20b",
        fallbackEnabled: true,
        fallbackProvider: "gemini",
        fallbackModelId: "gemini-flash-lite-latest",
      },
      actorUid: OWNER_UID,
      actorRole: "owner_admin",
      reason: "Test priorytetu Groq",
    });
    assert.equal(profRes.ok, true);

    const langRes = cc.updateLisekSettings({
      patch: { language: "en" },
      actorUid: OWNER_UID,
      actorRole: "owner_admin",
      reason: "Test wymuszenia jezyka EN",
    });
    assert.equal(langRes.ok, true);

    const resp = await lisekPost(
      jsonReq(`${BASE_URL}/api/ai`, {
        lang: "pl",
        messages: [{ role: "user", content: "Jak zrobic fakture?" }],
      })
    );
    assert.equal(resp.status, 200);
    const data = (await resp.json()) as { provider?: string; source?: string; reply?: string };
    assert.equal(data.provider, undefined);
    assert.equal(data.source, "ai");
    assert.equal(data.reply, "Hello from Gemini fallback.");

    // Groq must be tried first because profile.provider === "groq"
    assert.equal(calls.length, 2);
    assert.ok(calls[0].url.includes("api.groq.com"));
    assert.ok(calls[1].url.includes("generativelanguage.googleapis.com"));
    // Language override "en" must be injected into system prompt
    assert.ok(calls[0].body.includes("Always respond in English."));
    assert.ok(calls[1].body.includes("Always respond in English."));

    // Usage ledger must record BOTH the Groq rate_limited failure AND Gemini ok
    const events = cc.listUsageEvents();
    assert.equal(events.length, 2);
    assert.equal(events[0].provider, "groq");
    assert.equal(events[0].status, "rate_limited");
    assert.equal(events[0].errorCode, "GROQ_HTTP_429");
    assert.equal(events[1].provider, "gemini");
    assert.equal(events[1].status, "ok");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevGem === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGem;
    if (prevGroq === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = prevGroq;
  }
});

test("model catalog supportsTemperature cleanly reflects chat capability and edited files stay ASCII-dash clean", () => {
  const catalog = getUnifiedModelCatalog();
  assert.ok(catalog.length > 0);
  for (const m of catalog) {
    assert.equal(m.supportsTemperature, m.supportsChat);
  }

  const checkedFiles = [
    "src/lib/aiRuntimePublishing.ts",
    "src/lib/aiRuntimeApiHandlers.ts",
    "src/lib/knowledgeApiHandlers.ts",
    "src/lib/agentApiHandlers.ts",
    "src/lib/aiRuntimeAdapters.ts",
    "src/lib/knowledgeVectors.ts",
    "src/lib/aiControlCenter.ts",
    "src/app/api/ai/route.ts",
  ];
  for (const rel of checkedFiles) {
    const abs = path.resolve(process.cwd(), rel);
    const content = fs.readFileSync(abs, "utf8");
    assert.equal(
      /[\u2013\u2014]/.test(content),
      false,
      `Found prohibited en/em dash in ${rel}`
    );
  }
});
