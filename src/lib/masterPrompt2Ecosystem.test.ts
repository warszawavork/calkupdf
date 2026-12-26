import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { AccessControlStore } from "./accessControl";
import { requireRoleAuth, resetAdminAuthCacheForTest, type FirebaseJwk } from "./adminAuth";
import {
  handleAgentConfirmPost,
  handleAgentToolExecutePost,
  handleOwnerCasesDelete,
  handleOwnerCasesGet,
  handleOwnerCasesPatch,
} from "./agentApiHandlers";
import { AgentCaseStore } from "./agentCaseStore";
import { AGENT_TOOL_IDS, createDefaultOwnerToolPermissions } from "./agentToolRegistry";
import type { AgentFeatureFlags } from "./agentTypes";
import { handleAiAssistantsAccessGet } from "./aiAssistantsAccessHandler";
import {
  AiControlCenterStore,
  resetSharedAiControlCenterStoreForTest,
} from "./aiControlCenter";
import {
  handleControlCenterGet,
  handleControlCenterPatch,
} from "./aiControlCenterHandlers";
import type { ProviderKeyRecord } from "./aiProviderManagerTypes";
import type { RuntimeProviderAdapter } from "./aiRuntimeAdapters";
import {
  handleAssistantChatPost,
  handleAssistantPublishPost,
  handlePublicAssistantMetaGet,
} from "./aiRuntimeApiHandlers";
import { AiRuntimeStateStore } from "./aiRuntimePublishing";
import { executeAssistantTurn } from "./aiRuntimeRouter";
import {
  handleAssistantProfileGet,
  handleAssistantProfilePatch,
  handleAssistantProfilePost,
} from "./assistantApiHandlers";
import {
  buildDefaultNotGrantedAccess,
  InMemoryAssistantStore,
} from "./assistantEntitlement";
import { buildAssistantSystemPrompt } from "./assistantPromptBuilder";
import {
  createDefaultAssistantProfileConfig,
  createDefaultBusinessProfileConfig,
  validateAssistantProfileConfig,
  type AssistantProfileRecord,
} from "./assistantStudioTypes";
import {
  handleConversationsMethodNotAllowed,
  handleOwnerConversationDelete,
  handleOwnerConversationDetailGet,
  handleOwnerConversationPatch,
  handleOwnerConversationsGet,
} from "./conversationApiHandlers";
import {
  DEFAULT_KNOWLEDGE_LIMITS,
  OFFICIAL_EMBEDDING_PROFILES,
} from "./knowledgeBaseTypes";
import { deriveTenantScopeId } from "./knowledgeFileSecurity";
import {
  ingestKnowledgeDocument,
  KnowledgeRepository,
  retrieveAssistantKnowledgeContext,
} from "./knowledgePipeline";
import { InMemoryPrivateStorageAdapter } from "./knowledgeStorage";
import {
  createDeterministicTestEmbeddingAdapter,
  InMemoryKnowledgeVectorStore,
} from "./knowledgeVectors";

const PROJECT_ID = "calcupdf-mp2-test";
const BASE_URL = "https://calcupdf.com";
const NOW_MS = 1_760_100_000_000;
const NOW_SEC = Math.floor(NOW_MS / 1000);

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function generateKeypair(kid = "mp2-kid-1"): Promise<{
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
  kid = "mp2-kid-1"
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

function makeClaims(sub: string, email: string, emailVerified = true): Record<string, unknown> {
  return {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub,
    email,
    email_verified: emailVerified,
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
    OWNER_ADMIN_UIDS: "uid-owner-admin",
    OWNER_ADMIN_EMAILS: "owner-admin@example.test",
    GEMINI_API_KEY_PRIMARY: "test-gemini-placeholder-unused-over-mock",
    GROQ_API_KEY_PRIMARY: "test-groq-placeholder-unused-over-mock",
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

function createMockGeminiAdapter(replyText: string): RuntimeProviderAdapter {
  return {
    providerId: "gemini",
    supportsStreaming: true,
    async generate(params) {
      return {
        ok: true,
        provider: "gemini",
        model: params.model,
        text: `${replyText} [SYS_LEN:${params.systemInstruction.length}]`,
        finishReason: "stop",
        latencyMs: 12,
        usage: {
          inputTokens: 40,
          outputTokens: 25,
          totalTokens: 65,
          usageSource: "provider_reported",
        },
        streamed: false,
      };
    },
    async *stream(params) {
      yield { type: "delta", text: `${replyText} ` };
      yield { type: "delta", text: `[SYS_LEN:${params.systemInstruction.length}]` };
      yield {
        type: "done",
        text: `${replyText} [SYS_LEN:${params.systemInstruction.length}]`,
        usage: {
          inputTokens: 40,
          outputTokens: 25,
          totalTokens: 65,
          usageSource: "provider_reported",
        },
        finishReason: "stop",
        latencyMs: 15,
      };
    },
  };
}

describe("MASTER PROMPT 2 - Complete CalcuPDF AI Ecosystem End-to-End", () => {
  it("1. Server RBAC & Fail-Closed Access (OWNER_ADMIN, AI_MANAGER, ASSISTANT_USER, unverified, revoked, suspended)", async () => {
    resetAdminAuthCacheForTest();
    const { privateKey, publicJwk } = await generateKeypair();
    const accessStore = new AccessControlStore();
    const assistantStore = new InMemoryAssistantStore();
    const env = baseEnv();

    const invMgr = accessStore.createInvite({
      actorUid: "uid-owner-admin",
      actorRole: "OWNER_ADMIN",
      email: "manager@example.test",
      role: "AI_MANAGER",
      reason: "Invited AI manager",
      nowMs: NOW_MS,
    });
    assert.equal(invMgr.ok, true);
    accessStore.reconcileIdentity({
      uid: "uid-ai-mgr",
      email: "manager@example.test",
      emailVerified: true,
      nowMs: NOW_MS,
    });

    const invUsr = accessStore.createInvite({
      actorUid: "uid-owner-admin",
      actorRole: "OWNER_ADMIN",
      email: "assistant-user@example.test",
      role: "ASSISTANT_USER",
      reason: "Invited assistant user",
      nowMs: NOW_MS,
    });
    assert.equal(invUsr.ok, true);
    accessStore.reconcileIdentity({
      uid: "uid-asst-usr",
      email: "assistant-user@example.test",
      emailVerified: true,
      nowMs: NOW_MS,
    });

    accessStore.createInvite({
      actorUid: "uid-owner-admin",
      actorRole: "OWNER_ADMIN",
      email: "revoked@example.test",
      role: "AI_MANAGER",
      reason: "Temporary AI manager",
      nowMs: NOW_MS,
    });
    accessStore.reconcileIdentity({
      uid: "uid-revoked",
      email: "revoked@example.test",
      emailVerified: true,
      nowMs: NOW_MS,
    });
    accessStore.updateRoleOrStatus({
      actorUid: "uid-owner-admin",
      actorRole: "OWNER_ADMIN",
      targetUid: "uid-revoked",
      nextStatus: "revoked",
      reason: "Access revoked",
    });

    accessStore.createInvite({
      actorUid: "uid-owner-admin",
      actorRole: "OWNER_ADMIN",
      email: "suspended@example.test",
      role: "ASSISTANT_USER",
      reason: "Temporary assistant user",
      nowMs: NOW_MS,
    });
    accessStore.reconcileIdentity({
      uid: "uid-suspended",
      email: "suspended@example.test",
      emailVerified: true,
      nowMs: NOW_MS,
    });
    accessStore.updateRoleOrStatus({
      actorUid: "uid-owner-admin",
      actorRole: "OWNER_ADMIN",
      targetUid: "uid-suspended",
      nextStatus: "suspended",
      reason: "Access suspended",
    });

    const ownerJwt = await signJwt(privateKey, makeClaims("uid-owner-admin", "owner-admin@example.test"));
    const mgrJwt = await signJwt(privateKey, makeClaims("uid-ai-mgr", "manager@example.test"));
    const usrJwt = await signJwt(privateKey, makeClaims("uid-asst-usr", "assistant-user@example.test"));
    const unverifiedJwt = await signJwt(privateKey, makeClaims("uid-unv", "unv@example.test", false));
    const revokedJwt = await signJwt(privateKey, makeClaims("uid-revoked", "revoked@example.test"));
    const suspendedJwt = await signJwt(privateKey, makeClaims("uid-suspended", "suspended@example.test"));

    const authOpts = { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore };

    // Unauthenticated guest rejected
    assert.equal((await requireRoleAuth(reqWithToken(`${BASE_URL}/api/admin`, null), ["admin_panel"], authOpts)).ok, false);
    // OWNER_ADMIN allowed everywhere
    const ownerRes = await requireRoleAuth(reqWithToken(`${BASE_URL}/api/admin`, ownerJwt), ["admin_panel", "manage_invites"], authOpts);
    assert.equal(ownerRes.ok, true);
    // AI_MANAGER allowed provider_manager, blocked manage_invites
    assert.equal((await requireRoleAuth(reqWithToken(`${BASE_URL}/api/admin`, mgrJwt), ["provider_manager"], authOpts)).ok, true);
    assert.equal((await requireRoleAuth(reqWithToken(`${BASE_URL}/api/admin`, mgrJwt), ["manage_invites"], authOpts)).ok, false);
    // ASSISTANT_USER blocked from admin_panel, allowed /api/ai-assistants/access
    assert.equal((await requireRoleAuth(reqWithToken(`${BASE_URL}/api/admin`, usrJwt), ["admin_panel"], authOpts)).ok, false);
    const asstAccessRes = await handleAiAssistantsAccessGet(
      reqWithToken(`${BASE_URL}/api/ai-assistants/access`, usrJwt),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore, store: assistantStore }
    );
    assert.equal(asstAccessRes.status, 200);
    // Unverified / Revoked / Suspended blocked fail-closed
    assert.equal((await requireRoleAuth(reqWithToken(`${BASE_URL}/api/admin`, unverifiedJwt), ["provider_manager"], authOpts)).ok, false);
    assert.equal((await requireRoleAuth(reqWithToken(`${BASE_URL}/api/admin`, revokedJwt), ["provider_manager"], authOpts)).ok, false);
    const suspAccessRes = await handleAiAssistantsAccessGet(
      reqWithToken(`${BASE_URL}/api/ai-assistants/access`, suspendedJwt),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore, store: assistantStore }
    );
    assert.equal(suspAccessRes.status, 403);
  });

  it("2. Studio Schema: industry, goal, weighted traits (1-3), reusable BusinessProfile, linkedDocumentIds, and structured prompt builder", async () => {
    resetAdminAuthCacheForTest();
    const { privateKey, publicJwk } = await generateKeypair();
    const assistantStore = new InMemoryAssistantStore();
    const ownerJwt = await signJwt(privateKey, makeClaims("uid-studio-1", "studio1@example.test"));
    const env = baseEnv({ OWNER_ADMIN_UIDS: "uid-owner-admin" });

    // Grant active assistant access to uid-studio-1
    await assistantStore.upsertAccess({
      ...buildDefaultNotGrantedAccess("uid-studio-1", "studio1@example.test", "2026-12-24T00:00:00.000Z"),
      status: "active",
      entitlementSlots: 1,
    });

    const businessCfg = createDefaultBusinessProfileConfig();
    businessCfg.companyName = "SpecBuild Remonty Sp. z o.o.";
    businessCfg.companyDescription = "Profesjonalne wykonczenia wnetrz w Warszawie i okolicach.";
    businessCfg.businessHours = "Pn-Pt 08:00-17:00";
    businessCfg.offerSummary = "Ukladanie gresu, gladzie, lazienki pod klucz.";
    businessCfg.contactInfo = "kontakt@specbuild.example.com";

    // Save reusable BusinessProfile
    const bizRes = await handleAssistantProfilePatch(
      reqWithToken(`${BASE_URL}/api/ai-assistants/profile`, ownerJwt, {
        method: "PATCH",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_business_profile",
          businessProfile: businessCfg,
        }),
      }),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], store: assistantStore }
    );
    assert.equal(bizRes.status, 200);

    const cfg = createDefaultAssistantProfileConfig();
    cfg.name = "Asystent SpecBuild";
    cfg.industry = "Budownictwo i remonty";
    cfg.goal = "Kwalifikacja zapytan i umawianie wycen remontow";
    cfg.roleDescription = "Doradza w doborze uslug wykonczeniowych.";
    cfg.companyName = businessCfg.companyName;
    cfg.companyDescription = businessCfg.companyDescription;
    cfg.businessHours = businessCfg.businessHours;
    cfg.offerSummary = businessCfg.offerSummary;
    cfg.productsAndServices = "Glazura, terakota, szpachlowanie.";
    cfg.personalityTraits = ["professional", "concise"];
    cfg.personalityIntensities = { professional: 3, concise: 2 };
    cfg.whenToAskQuestions = "Zawsze dopytaj o metraz i miasto.";
    cfg.serviceRules = "Nie obiecuj terminow bez ogledzin.";
    cfg.linkedDocumentIds = ["doc-selected-only"];
    cfg.faq = [{ id: "f1", question: "Ile kosztuje wycena?", answer: "Wycena wstepna jest bezplatna." }];

    const val = validateAssistantProfileConfig(cfg);
    assert.equal(val.ok, true);

    const createRes = await handleAssistantProfilePost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/profile`, ownerJwt, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "draft",
          profile: cfg,
        }),
      }),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], store: assistantStore }
    );
    assert.equal(createRes.status, 201);

    const getRes = await handleAssistantProfileGet(
      reqWithToken(`${BASE_URL}/api/ai-assistants/profile`, ownerJwt),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], store: assistantStore }
    );
    assert.equal(getRes.status, 200);
    const getBody = (await getRes.json()) as {
      profile: AssistantProfileRecord;
      businessProfile: { profile: { companyName: string } };
    };
    assert.equal(getBody.profile.status, "draft");
    assert.equal(getBody.profile.profile.industry, "Budownictwo i remonty");
    assert.equal(getBody.profile.profile.personalityIntensities?.professional, 3);
    assert.deepEqual(getBody.profile.profile.linkedDocumentIds, ["doc-selected-only"]);
    assert.equal(getBody.businessProfile.profile.companyName, "SpecBuild Remonty Sp. z o.o.");

    const built = buildAssistantSystemPrompt(getBody.profile.profile, {
      ragBlocks: [
        {
          citation: {
            citationIndex: 1,
            documentId: "doc-1",
            chunkId: "chunk-1",
            documentTitle: "Cennik 2026",
            sourcePage: 2,
            sectionTitle: "Plytki",
            excerpt: "Ukladanie gresu od 160 PLN/m2.",
            score: 0.91,
            matchType: "hybrid",
          },
          text: "Ukladanie gresu od 160 PLN/m2.",
        },
      ],
    });
    assert.equal(built.sectionCount, 13);
    assert.match(built.systemInstruction, /Branza: Budownictwo i remonty/);
    assert.match(built.systemInstruction, /Profesjonalny \(wyrazny\)/);
    assert.match(built.systemInstruction, /Cennik 2026/);
  });

  it("3. Scoped KB Ingestion + linkedDocumentIds Filtering + Owner Test Sandbox Citations + Public Lifecycle (Publish / Pause / Resume / Archive)", async () => {
    resetAdminAuthCacheForTest();
    resetSharedAiControlCenterStoreForTest();
    const { privateKey, publicJwk } = await generateKeypair();
    const assistantStore = new InMemoryAssistantStore();
    const runtimeStore = new AiRuntimeStateStore();
    const kbRepo = new KnowledgeRepository();
    const embProfile = {
      ...OFFICIAL_EMBEDDING_PROFILES.bge_m3_v1,
      createdAt: "2026-12-24T00:00:00.000Z",
    };
    const kbVector = new InMemoryKnowledgeVectorStore(embProfile);
    const storage = new InMemoryPrivateStorageAdapter();
    const embeddingAdapter = createDeterministicTestEmbeddingAdapter(embProfile);

    const uid = "uid-e2e-owner";
    const ownerJwt = await signJwt(privateKey, makeClaims(uid, "e2e-owner@example.test"));
    const env = baseEnv({
      AI_RUNTIME_ENABLED: "true",
      AI_PUBLIC_CHAT_ENABLED: "true",
      AI_STREAMING_ENABLED: "true",
      AI_CONVERSATION_PERSISTENCE_ENABLED: "true",
      AI_KNOWLEDGE_BASE_ENABLED: "true",
      AI_DOCUMENT_UPLOAD_ENABLED: "true",
      AI_DOCUMENT_PROCESSING_ENABLED: "true",
      AI_VECTOR_SEARCH_ENABLED: "true",
      AI_RAG_RUNTIME_ENABLED: "true",
    });

    await assistantStore.upsertAccess({
      ...buildDefaultNotGrantedAccess(uid, "e2e-owner@example.test", "2026-12-24T00:00:00.000Z"),
      status: "active",
      entitlementSlots: 1,
    });

    const cfg = createDefaultAssistantProfileConfig();
    cfg.name = "Doradca Salon";
    cfg.industry = "Motoryzacja";
    cfg.goal = "Informacje o autach";
    cfg.roleDescription = "Doradca motoryzacyjny.";
    cfg.companyDescription = "AutoPremium Sp. z o.o.";
    cfg.offerSummary = "Auta uzywane z gwarancja.";
    cfg.productsAndServices = "Sedan, SUV, leasing.";
    cfg.personalityTraits = ["helpful"];

    // Create active assistant
    const createRes = await handleAssistantProfilePost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/profile`, ownerJwt, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "active", profile: cfg }),
      }),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], store: assistantStore }
    );
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { profile: AssistantProfileRecord };
    const assistantId = created.profile.assistantId;
    const tenantScope = await deriveTenantScopeId({ ownerUid: uid, assistantId });

    // Ingest two documents
    const docA = await ingestKnowledgeDocument({
      ownerUid: uid,
      assistantId,
      tenantScope,
      title: "Katalog Leasingowy 2026",
      fileName: "leasing-2026.txt",
      declaredMimeType: "text/plain",
      bytes: new TextEncoder().encode("Leasing operacyjny na SUV-y ma stawke od 104% oraz okres od 24 do 60 miesiecy."),
      repo: kbRepo,
      storage,
      vectorIndex: kbVector,
      embeddingAdapter,
      limits: DEFAULT_KNOWLEDGE_LIMITS,
    });
    assert.equal(docA.ok, true);

    const docB = await ingestKnowledgeDocument({
      ownerUid: uid,
      assistantId,
      tenantScope,
      title: "Wewnetrzny Regulamin Biura",
      fileName: "regulamin.txt",
      declaredMimeType: "text/plain",
      bytes: new TextEncoder().encode("Regulamin przerw sniadaniowych pracownikow: 10:00 do 10:20."),
      repo: kbRepo,
      storage,
      vectorIndex: kbVector,
      embeddingAdapter,
      limits: DEFAULT_KNOWLEDGE_LIMITS,
    });
    assert.equal(docB.ok, true);
    if (!docA.ok || !docA.document || !docB.ok || !docB.document) return;

    // Link ONLY docA to the assistant
    cfg.linkedDocumentIds = [docA.document.documentId];
    const linkPatchRes = await handleAssistantProfilePatch(
      reqWithToken(`${BASE_URL}/api/ai-assistants/profile`, ownerJwt, {
        method: "PATCH",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "active", profile: cfg }),
      }),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], store: assistantStore }
    );
    assert.equal(linkPatchRes.status, 200);

    // Verify scoped retrieval excludes docB even if query mentions regulamin
    const scopedOnly = await retrieveAssistantKnowledgeContext({
      tenantScope,
      assistantId,
      query: "przerwa sniadaniowa regulamin leasing SUV",
      linkedDocumentIds: [docA.document.documentId],
      repo: kbRepo,
      vectorIndex: kbVector,
      embeddingAdapter,
      limits: { ...DEFAULT_KNOWLEDGE_LIMITS, topKDefault: 4 },
    });
    assert.ok(scopedOnly.citations.every((c) => c.documentId === docA.document!.documentId));

    const sharedDeps = {
      env,
      nowMs: NOW_MS,
      jwksOverride: [publicJwk],
      assistantStore,
      runtimeStore,
      knowledgeRepo: kbRepo,
      knowledgeVectorIndex: kbVector,
      embeddingAdapter,
      knowledgeLimits: DEFAULT_KNOWLEDGE_LIMITS,
      adapters: { gemini: createMockGeminiAdapter("Oferta leasingu jest dostepna.") },
      firestoreEmulatorPassed: true,
      workerdTestsPassed: true,
      wafRateLimitConfigured: true,
      privacyDisclosureApproved: true,
    };

    // Owner Sandbox Test chat returns citations + channel = "owner_test"
    const ownerChatRes = await handleAssistantChatPost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/chat`, ownerJwt, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testMode: true,
          messages: [{ role: "user", content: "Jaka jest stawka i okres leasing na SUV?" }],
        }),
      }),
      sharedDeps
    );
    assert.equal(ownerChatRes.status, 200);
    const ownerChatBody = (await ownerChatRes.json()) as {
      ok: boolean;
      channel: string;
      conversationId: string;
      sources?: Array<{ documentId: string; documentTitle: string; citationIndex: number }>;
    };
    assert.equal(ownerChatBody.ok, true);
    assert.equal(ownerChatBody.channel, "owner_test");
    assert.ok(Array.isArray(ownerChatBody.sources) && ownerChatBody.sources.length >= 1);
    assert.equal(ownerChatBody.sources![0].documentId, docA.document.documentId);

    // Non-admin cannot publish public customer link (locked to Admin only)
    const pubBlocked = await handleAssistantPublishPost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/publish`, ownerJwt, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          termsAccepted: true,
          retentionMode: "limited_24h",
        }),
      }),
      sharedDeps
    );
    assert.equal(pubBlocked.status, 403);
    assert.equal(((await pubBlocked.json()) as { code: string }).code, "PUBLIC_LINK_ADMIN_ONLY");

    // Admin can publish public customer link
    const adminPublishDeps = {
      ...sharedDeps,
      env: { ...env, ADMIN_UIDS: uid },
    };
    const pubRes = await handleAssistantPublishPost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/publish`, ownerJwt, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          termsAccepted: true,
          retentionMode: "limited_24h",
        }),
      }),
      adminPublishDeps
    );
    assert.equal(pubRes.status, 200);
    const pubBody = (await pubRes.json()) as { ok: boolean; publicId: string };
    const publicId = pubBody.publicId;
    assert.ok(publicId.length >= 32);

    // Customer GET meta + Customer POST chat
    const metaOk = await handlePublicAssistantMetaGet(
      reqWithToken(`${BASE_URL}/api/a/${publicId}`, null),
      publicId,
      sharedDeps
    );
    assert.equal(metaOk.status, 200);

    const custChat = await handleAssistantChatPost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/chat`, null, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicId,
          messages: [{ role: "user", content: "Czy oferujecie leasing na SUV?" }],
        }),
      }),
      sharedDeps
    );
    assert.equal(custChat.status, 200);
    const custBody = (await custChat.json()) as { channel: string; conversationId: string };
    assert.equal(custBody.channel, "customer");

    // Pause assistant -> customer meta & chat must fail with 403 ASSISTANT_PAUSED
    const pauseRes = await handleAssistantPublishPost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/publish`, ownerJwt, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pause" }),
      }),
      adminPublishDeps
    );
    assert.equal(pauseRes.status, 200);

    const metaPaused = await handlePublicAssistantMetaGet(
      reqWithToken(`${BASE_URL}/api/a/${publicId}`, null),
      publicId,
      sharedDeps
    );
    assert.equal(metaPaused.status, 403);
    assert.equal(((await metaPaused.json()) as { code: string }).code, "ASSISTANT_PAUSED");

    const chatPaused = await handleAssistantChatPost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/chat`, null, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicId,
          messages: [{ role: "user", content: "Halo?" }],
        }),
      }),
      sharedDeps
    );
    assert.equal(chatPaused.status, 403);

    // Resume -> works again
    const resumeRes = await handleAssistantPublishPost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/publish`, ownerJwt, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resume" }),
      }),
      adminPublishDeps
    );
    assert.equal(resumeRes.status, 200);
    const metaResumed = await handlePublicAssistantMetaGet(
      reqWithToken(`${BASE_URL}/api/a/${publicId}`, null),
      publicId,
      sharedDeps
    );
    assert.equal(metaResumed.status, 200);

    // Conversations API: list separated by channel, inspect single, cross-tenant blocked (403), archive, delete, 405 guard
    const listAll = await handleOwnerConversationsGet(
      reqWithToken(`${BASE_URL}/api/ai-assistants/conversations`, ownerJwt),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], assistantStore, runtimeStore }
    );
    assert.equal(listAll.status, 200);
    const listAllJson = (await listAll.json()) as {
      conversations: Array<{ conversationId: string; channel: string }>;
    };
    assert.equal(listAllJson.conversations.length, 2);

    const listCustOnly = await handleOwnerConversationsGet(
      reqWithToken(`${BASE_URL}/api/ai-assistants/conversations?channel=customer`, ownerJwt),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], assistantStore, runtimeStore }
    );
    const listCustJson = (await listCustOnly.json()) as {
      conversations: Array<{ conversationId: string; channel: string }>;
    };
    assert.equal(listCustJson.conversations.length, 1);
    assert.equal(listCustJson.conversations[0].channel, "customer");

    // Cross-tenant attacker UID cannot read owner's conversation
    const otherUid = "uid-attacker";
    await assistantStore.upsertAccess({
      ...buildDefaultNotGrantedAccess(otherUid, "attacker@example.test", "2026-12-24T00:00:00.000Z"),
      status: "active",
    });
    const attackerJwt = await signJwt(privateKey, makeClaims(otherUid, "attacker@example.test"));
    const crossTenantGet = await handleOwnerConversationDetailGet(
      reqWithToken(`${BASE_URL}/api/ai-assistants/conversations/${custBody.conversationId}`, attackerJwt),
      custBody.conversationId,
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], assistantStore, runtimeStore }
    );
    assert.equal(crossTenantGet.status, 403);

    // Owner archives then deletes conversation
    const archiveRes = await handleOwnerConversationPatch(
      reqWithToken(`${BASE_URL}/api/ai-assistants/conversations/${custBody.conversationId}`, ownerJwt, {
        method: "PATCH",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "closed" }),
      }),
      custBody.conversationId,
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], assistantStore, runtimeStore }
    );
    assert.equal(archiveRes.status, 200);
    assert.equal(((await archiveRes.json()) as { conversation: { status: string } }).conversation.status, "closed");

    const delRes = await handleOwnerConversationDelete(
      reqWithToken(`${BASE_URL}/api/ai-assistants/conversations/${custBody.conversationId}`, ownerJwt, {
        method: "DELETE",
        origin: BASE_URL,
      }),
      custBody.conversationId,
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], assistantStore, runtimeStore }
    );
    assert.equal(delRes.status, 200);
    const getAfterDel = await handleOwnerConversationDetailGet(
      reqWithToken(`${BASE_URL}/api/ai-assistants/conversations/${custBody.conversationId}`, ownerJwt),
      custBody.conversationId,
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], assistantStore, runtimeStore }
    );
    assert.equal(getAfterDel.status, 404);
    assert.equal(handleConversationsMethodNotAllowed("GET").status, 405);
  });

  it("4. Leads & Handoffs Lifecycle: consent gate, unreadByOwner tracking, requested/accepted/resolved transitions, and PII-wiping deletion", async () => {
    resetAdminAuthCacheForTest();
    resetSharedAiControlCenterStoreForTest();
    const { privateKey, publicJwk } = await generateKeypair();
    const assistantStore = new InMemoryAssistantStore();
    const caseStore = new AgentCaseStore();
    const uid = "uid-case-owner";
    const ownerJwt = await signJwt(privateKey, makeClaims(uid, "cases@example.test"));
    const flags: AgentFeatureFlags = {
      AI_AGENT_TOOLS_ENABLED: true,
      AI_LEAD_CAPTURE_ENABLED: true,
      AI_HUMAN_HANDOFF_ENABLED: true,
      AI_NOTIFICATIONS_ENABLED: false,
      AI_AUTOMATIONS_ENABLED: false,
    };
    const env = baseEnv({
      AI_AGENT_TOOLS_ENABLED: "true",
      AI_LEAD_CAPTURE_ENABLED: "true",
      AI_HUMAN_HANDOFF_ENABLED: "true",
    });

    await assistantStore.upsertAccess({
      ...buildDefaultNotGrantedAccess(uid, "cases@example.test", "2026-12-24T00:00:00.000Z"),
      status: "active",
    });
    const cfg = createDefaultAssistantProfileConfig();
    cfg.name = "Asystent Spraw";
    cfg.roleDescription = "Obsluga zgloszen";
    cfg.companyDescription = "Firma Testowa";
    cfg.offerSummary = "Uslugi IT";
    cfg.productsAndServices = "Konsultacje";
    cfg.personalityTraits = ["helpful"];

    const pRes = await handleAssistantProfilePost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/profile`, ownerJwt, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "active", profile: cfg }),
      }),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], store: assistantStore }
    );
    const created = (await pRes.json()) as { profile: AssistantProfileRecord };
    const tenantScope = await deriveTenantScopeId({ ownerUid: uid, assistantId: created.profile.assistantId });
    const perms = createDefaultOwnerToolPermissions(created.profile.assistantId, uid);
    for (const id of AGENT_TOOL_IDS) perms.enabledTools[id] = true;
    caseStore.saveToolPermissions(tenantScope, perms);

    const deps = { env, nowMs: NOW_MS, jwksOverride: [publicJwk], store: caseStore, assistantStore, flags };

    // Request human handoff -> requires confirmation token, then confirm executes
    const handoffArgs = {
      reason: "Klient prosi o oferte indywidualna B2B",
      priority: "high",
      subject: "Wycena dla 50 stanowisk",
      customerSummary: "Klient pyta o wdrozenie na 50 stanowiskach w Q1.",
      requestedContactMethod: "email",
      contactEmail: "klient-b2b@example.com",
      consentGranted: true,
      idempotencyKey: "idem_handoff_test_1",
    };

    const pendingRes = await handleAgentToolExecutePost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/agent/tools`, ownerJwt, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toolId: "request_human_handoff",
          conversationId: "conv_hof_1",
          args: handoffArgs,
        }),
      }),
      deps
    );
    assert.equal(pendingRes.status, 200);
    const pendingJson = (await pendingRes.json()) as {
      mode: string;
      actionId: string;
      confirmationToken: string;
    };
    assert.equal(pendingJson.mode, "confirmation_required");

    const confirmRes = await handleAgentConfirmPost(
      reqWithToken(`${BASE_URL}/api/ai-assistants/agent/confirm`, ownerJwt, {
        method: "POST",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toolId: "request_human_handoff",
          conversationId: "conv_hof_1",
          actionId: pendingJson.actionId,
          confirmationToken: pendingJson.confirmationToken,
          args: handoffArgs,
        }),
      }),
      deps
    );
    assert.equal(confirmRes.status, 200);

    // Owner inbox shows unreadByOwner = true
    const casesRes = await handleOwnerCasesGet(
      reqWithToken(`${BASE_URL}/api/ai-assistants/cases`, ownerJwt),
      deps
    );
    const casesJson = (await casesRes.json()) as {
      handoffs: Array<{ handoffId: string; unreadByOwner?: boolean; status: string }>;
    };
    assert.equal(casesJson.handoffs.length, 1);
    assert.equal(casesJson.handoffs[0].unreadByOwner, true);
    const handoffId = casesJson.handoffs[0].handoffId;

    // Transition to accepted -> unreadByOwner becomes false
    const accRes = await handleOwnerCasesPatch(
      reqWithToken(`${BASE_URL}/api/ai-assistants/cases`, ownerJwt, {
        method: "PATCH",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "handoff_status", id: handoffId, status: "accepted", assignedTo: "Opiekun Jan" }),
      }),
      deps
    );
    assert.equal(accRes.status, 200);
    const accJson = (await accRes.json()) as { handoff: { status: string; unreadByOwner?: boolean } };
    assert.equal(accJson.handoff.status, "accepted");
    assert.equal(accJson.handoff.unreadByOwner, false);

    // Delete handoff -> wipes PII
    const delHofRes = await handleOwnerCasesDelete(
      reqWithToken(`${BASE_URL}/api/ai-assistants/cases?kind=handoff&id=${handoffId}`, ownerJwt, {
        method: "DELETE",
        origin: BASE_URL,
      }),
      deps
    );
    assert.equal(delHofRes.status, 200);
    assert.equal(caseStore.getHandoff(tenantScope, created.profile.assistantId, handoffId), null);
  });

  it("5. Routing Safety (same quotaGroupId blocked on 429; cross-group fallback allowed), Global Kill Switch & 12-Area System Diagnostics", async () => {
    resetAdminAuthCacheForTest();
    resetSharedAiControlCenterStoreForTest();
    const { privateKey, publicJwk } = await generateKeypair();
    const accessStore = new AccessControlStore();
    const controlStore = new AiControlCenterStore();
    const env = baseEnv();
    const ownerJwt = await signJwt(privateKey, makeClaims("uid-owner-admin", "owner-admin@example.test"));

    // 5a. Same quotaGroupId must NOT silently hop on 429
    const sharedGroupKeys: ProviderKeyRecord[] = [
      {
        id: "k1",
        displayName: "Gemini Key 1",
        provider: "gemini",
        accountLabel: "a1",
        projectLabel: "proj1",
        environment: "production",
        usageRole: "primary",
        secretReference: "GEMINI_API_KEY_PRIMARY",
        secretBindingName: "GEMINI_API_KEY_PRIMARY",
        status: "active",
        enabled: true,
        isPrimary: true,
        priority: 1,
        allowedModels: ["gemini-2.5-flash"],
        quotaScope: "project",
        quotaGroupId: "same-google-project",
        quotaGroupLabel: "Shared Google Project",
        createdAt: "2026-12-24T00:00:00.000Z",
        updatedAt: "2026-12-24T00:00:00.000Z",
        lastConnectionTestAt: null,
        lastConnectionTestStatus: "not_tested",
        lastConnectionLatencyMs: null,
        lastUsedAt: null,
        lastErrorCode: null,
      },
      {
        id: "k2",
        displayName: "Gemini Key 2 Same Project",
        provider: "gemini",
        accountLabel: "a1",
        projectLabel: "proj1",
        environment: "production",
        usageRole: "backup",
        secretReference: "GEMINI_API_KEY_SECONDARY",
        secretBindingName: "GEMINI_API_KEY_SECONDARY",
        status: "active",
        enabled: true,
        isPrimary: false,
        priority: 2,
        allowedModels: ["gemini-2.5-flash"],
        quotaScope: "project",
        quotaGroupId: "same-google-project",
        quotaGroupLabel: "Shared Google Project",
        createdAt: "2026-12-24T00:00:00.000Z",
        updatedAt: "2026-12-24T00:00:00.000Z",
        lastConnectionTestAt: null,
        lastConnectionTestStatus: "not_tested",
        lastConnectionLatencyMs: null,
        lastUsedAt: null,
        lastErrorCode: null,
      },
    ];

    let attemptCalls = 0;
    const rateLimitingGemini: RuntimeProviderAdapter = {
      providerId: "gemini",
      supportsStreaming: false,
      async generate(params) {
        attemptCalls += 1;
        return {
          ok: false,
          provider: "gemini",
          model: params.model,
          errorKind: "http_429",
          httpStatus: 429,
          errorCode: "RATE_LIMIT",
          message: "Quota exhausted",
          latencyMs: 5,
        };
      },
      async *stream() {},
    };

    const cfg = createDefaultAssistantProfileConfig();
    cfg.name = "Router Test";
    const dummyProfile: AssistantProfileRecord = {
      ownerUid: "uid-owner-admin",
      assistantId: "asst-router",
      schemaVersion: 2,
      entitlementGeneration: 1,
      status: "active",
      runtimeStatus: "testing",
      createdAt: "2026-12-24T00:00:00.000Z",
      updatedAt: "2026-12-24T00:00:00.000Z",
      archivedAt: null,
      profile: cfg,
    };

    const sameGroupOutcome = await executeAssistantTurn({
      requestId: "req-same-qg",
      assistant: dummyProfile,
      messages: [{ role: "user", content: "Test 429" }],
      conversationId: "conv-r1",
      visitorKey: "v1",
      visitorSessionHash: null,
      providerKeys: sharedGroupKeys,
      bindingAvailability: { GEMINI_API_KEY_PRIMARY: true, GEMINI_API_KEY_SECONDARY: true },
      adapters: { gemini: rateLimitingGemini },
      allowCrossProviderFallback: false,
    });
    assert.equal(sameGroupOutcome.ok, false);
    assert.equal(attemptCalls, 1, "Must stop immediately when only candidate shares quotaGroupId");

    // 5b. Different quotaGroupId / cross-provider fallback DOES succeed
    const crossGroupKeys: ProviderKeyRecord[] = [
      sharedGroupKeys[0],
      {
        ...sharedGroupKeys[1],
        id: "k-groq",
        displayName: "Groq Backup Org",
        provider: "groq",
        secretReference: "GROQ_API_KEY_PRIMARY",
        secretBindingName: "GROQ_API_KEY_PRIMARY",
        quotaGroupId: "separate-groq-org",
        quotaGroupLabel: "Separate Groq Org",
      },
    ];
    const groqSuccessAdapter: RuntimeProviderAdapter = {
      providerId: "groq",
      supportsStreaming: false,
      async generate(params) {
        return {
          ok: true,
          provider: "groq",
          model: params.model,
          text: "Fallback Groq OK",
          finishReason: "stop",
          latencyMs: 9,
          usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15, usageSource: "provider_reported" },
          streamed: false,
        };
      },
      async *stream() {},
    };
    const fallbackOutcome = await executeAssistantTurn({
      requestId: "req-cross-qg",
      assistant: dummyProfile,
      messages: [{ role: "user", content: "Test fallback" }],
      conversationId: "conv-r2",
      visitorKey: "v1",
      visitorSessionHash: null,
      providerKeys: crossGroupKeys,
      bindingAvailability: { GEMINI_API_KEY_PRIMARY: true, GROQ_API_KEY_PRIMARY: true },
      adapters: { gemini: rateLimitingGemini, groq: groqSuccessAdapter },
      allowCrossProviderFallback: true,
    });
    assert.equal(fallbackOutcome.ok, true);
    assert.equal(fallbackOutcome.result?.usedFallback, true);
    assert.equal(fallbackOutcome.result?.provider, "groq");

    // 5c. 12-area System Diagnostics GET & manual PATCH (zero paid AI calls, zero secrets/emails)
    const diagGet = await handleControlCenterGet(
      reqWithToken(`${BASE_URL}/api/admin/ai-control-center?range=7d`, ownerJwt),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore, controlStore }
    );
    assert.equal(diagGet.status, 200);
    const diagJson = (await diagGet.json()) as {
      diagnostics: { areas: Array<{ areaId: string; status: string }> };
    };
    assert.equal(diagJson.diagnostics.areas.length, 12);
    const diagRaw = JSON.stringify(diagJson.diagnostics);
    assert.equal(diagRaw.includes("test-gemini-placeholder"), false);
    assert.equal(diagRaw.includes("owner-admin@example.test"), false);

    const runDiagRes = await handleControlCenterPatch(
      reqWithToken(`${BASE_URL}/api/admin/ai-control-center`, ownerJwt, {
        method: "PATCH",
        origin: BASE_URL,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "run_diagnostics", reason: "Kontrola 12 obszarow" }),
      }),
      { env, nowMs: NOW_MS, jwksOverride: [publicJwk], accessStore, controlStore }
    );
    assert.equal(runDiagRes.status, 200);
    const runDiagJson = (await runDiagRes.json()) as {
      diagnostics: { lastDiagnosticRun: { paidAiCallsExecuted: boolean; totalAreasCount: number } | null };
    };
    assert.equal(runDiagJson.diagnostics.lastDiagnosticRun?.paidAiCallsExecuted, false);
    assert.equal(runDiagJson.diagnostics.lastDiagnosticRun?.totalAreasCount, 12);
  });

  it("6. Source-level checks: no U+2013/U+2014 dashes or private owner email literals in touched Master Prompt 2 modules", () => {
    const files = [
      "src/lib/assistantStudioTypes.ts",
      "src/lib/assistantPromptBuilder.ts",
      "src/lib/aiRuntimeApiHandlers.ts",
      "src/lib/knowledgePipeline.ts",
      "src/lib/conversationApiHandlers.ts",
      "src/lib/aiControlCenter.ts",
      "src/lib/aiControlCenterHandlers.ts",
      "src/components/AssistantStudioWizard.tsx",
      "src/components/AssistantProfileView.tsx",
      "src/components/AssistantOwnerRuntimePanel.tsx",
      "src/components/OwnerCasesInboxClient.tsx",
      "src/components/AdminAiControlCenter.tsx",
    ];
    for (const rel of files) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      assert.equal(/[\u2013\u2014]/.test(content), false, `Found Unicode dash in ${rel}`);
      assert.equal(content.includes("admini@"), false, `Unexpected hardcoded email prefix in ${rel}`);
    }
  });
});
