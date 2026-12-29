/**
 * Phase 21 Hardened API Handlers:
 * - Publishing & Owner Stats (`/api/ai-assistants/publish`)
 * - Chat Runtime & SSE Streaming (`/api/ai-assistants/chat`)
 * - Public Sanitized Metadata (`/api/a/[publicId]`)
 * - Admin Runtime Control & Kill Switches (`/api/admin/ai-runtime`)
 * - Admin Manual-Click Test Mode (`/api/admin/ai-runtime/test`)
 *
 * Security invariants:
 * - Zero secrets, API keys, `ownerUid`, or raw prompts in responses or technical logs.
 * - All responses include `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store`.
 * - Public chat strictly gated by `evaluatePublicReleaseGates`.
 * - Safe Origin CSRF check + strict JSON Content-Type + stream-bounded request size.
 * - No mock responses returned as real AI calls.
 */

import { NextResponse } from "next/server";
import { requireRoleAuth, type AdminAuthOptions } from "./adminAuth";
import { getSharedAiControlCenterStore } from "./aiControlCenter";
import { isTrustedAdminOrigin } from "./aiProviderAdminHandler";
import { isKnowledgeItemVisibleForBot } from "./assistantStudioTypes";
import type { ManagedAiProviderId } from "./aiProviderRegistry";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  logApiEvent,
  rateLimitHeaders,
  readStreamBoundedJson,
  sanitizeSingleLine,
} from "./apiSecurity";
import {
  AiRuntimeStateStore,
  computeConversationExpiryIso,
  generateConversationId,
  generateOpaquePublicToken,
  generateOpaqueSessionId,
  getSharedAiRuntimeStore,
  isValidOpaquePublicToken,
  isValidOpaqueSessionId,
  sha256Hex,
  toPublicAssistantDto,
  type AssistantPublicationRecord,
  type ConversationRetentionMode,
} from "./aiRuntimePublishing";
import type {
  RuntimeChatMessage,
  RuntimeProviderAdapter,
} from "./aiRuntimeAdapters";
import {
  buildEnvFallbackKeyRecords,
  executeAssistantTurn,
  resolveModelAndProviderForProfile,
  streamAssistantTurn,
} from "./aiRuntimeRouter";
import {
  evaluatePublicReleaseGates,
  readAiRuntimeFlags,
  readReleaseGateOverrides,
} from "./aiRuntimeFlags";
import { resolveAssistantStudioActor } from "./assistantAuth";
import { FREE_USER_DAILY_MESSAGE_LIMIT } from "./aiAssistantsContracts";
import {
  buildDefaultNotGrantedAccess,
  buildFreeStandardAccess,
  buildImplicitAdminAccess,
  type AssistantDataStore,
} from "./assistantEntitlement";
import { FirestoreRestAssistantStore } from "./assistantFirestoreRest";
import {
  createDefaultAssistantProfileConfig,
  type AssistantProfileRecord,
} from "./assistantStudioTypes";
import { detectPromptInjectionSignal, type RagPromptBlock } from "./assistantPromptBuilder";
import { sanitizePlainText } from "./assistantStudioTypes";
import { getSharedKnowledgeState } from "./knowledgeApiHandlers";
import { readKnowledgeFeatureFlags, type KnowledgeLimitsConfig } from "./knowledgeBaseTypes";
import { deriveTenantScopeId } from "./knowledgeFileSecurity";
import {
  retrieveAssistantKnowledgeContext,
  type KnowledgeRepository,
} from "./knowledgePipeline";
import {
  createCloudflareBgeM3EmbeddingAdapter,
  createGeminiEmbeddingAdapter,
  type EmbeddingAdapter,
  type KnowledgeVectorIndex,
  type WorkersAiBindingLike,
} from "./knowledgeVectors";
import { retrieveFromKnowledgeBooks } from "./knowledgeBookChunker";
import {
  FirestoreRestKnowledgeBookStore,
  type KnowledgeBookStore,
} from "./knowledgeBookStore";

const MAX_CHAT_HISTORY_MESSAGES = 12;
const MAX_CHAT_BODY_BYTES = 24 * 1024;
const SESSION_COOKIE_NAME = "calcupdf_ai_sess";

export interface AiRuntimeHandlerDeps extends AdminAuthOptions {
  runtimeStore?: AiRuntimeStateStore;
  assistantStore?: AssistantDataStore;
  adapters?: Partial<Record<ManagedAiProviderId, RuntimeProviderAdapter>>;
  firestoreEmulatorPassed?: boolean;
  workerdTestsPassed?: boolean;
  wafRateLimitConfigured?: boolean;
  privacyDisclosureApproved?: boolean;
  knowledgeRepo?: KnowledgeRepository;
  knowledgeVectorIndex?: KnowledgeVectorIndex;
  embeddingAdapter?: EmbeddingAdapter;
  knowledgeLimits?: KnowledgeLimitsConfig;
  aiBinding?: WorkersAiBindingLike | null;
  bookStore?: KnowledgeBookStore;
}

function noIndexHeaders(
  requestId: string,
  extra?: Record<string, string>
): Record<string, string> {
  return apiSecurityHeaders(requestId, {
    "Cache-Control": "no-store, private, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
    ...(extra || {}),
  });
}

function resolveAssistantStore(
  deps: AiRuntimeHandlerDeps | undefined,
  projectId: string,
  idToken: string
): AssistantDataStore {
  if (deps?.assistantStore) return deps.assistantStore;
  return new FirestoreRestAssistantStore({
    projectId,
    idToken,
    fetchImpl: deps?.fetchImpl,
  });
}

function resolveRuntimeStore(deps?: AiRuntimeHandlerDeps): AiRuntimeStateStore {
  return deps?.runtimeStore ?? getSharedAiRuntimeStore();
}

function isCentralControlBlocked(
  profileId: "customer_assistants" | "admin_testing"
): { blocked: boolean; reason: string } {
  const cc = getSharedAiControlCenterStore();
  if (cc.isGlobalKillSwitchActive()) {
    return { blocked: true, reason: "Globalny wylacznik awaryjny AI jest aktywny." };
  }
  const profile = cc.getProfile(profileId);
  if (profile.updatedAt !== "" && !profile.enabled) {
    return {
      blocked: true,
      reason: "Ten modul AI zostal wylaczony w centralnych ustawieniach systemowych.",
    };
  }
  return { blocked: false, reason: "" };
}

async function resolveScopedRagBlocks(params: {
  targetProfile: AssistantProfileRecord;
  query: string;
  deps?: AiRuntimeHandlerDeps;
  env: Record<string, string | undefined>;
  ownerProjectId?: string;
  ownerIdToken?: string;
  activeBotId?: string | null;
}): Promise<RagPromptBlock[]> {
  const combinedBlocks: RagPromptBlock[] = [];

  // 1. Durable Full-Book & Large-Document Library (Firestore ai_knowledge_chunks bundles)
  try {
    const activeBooks = (params.targetProfile.profile.knowledgeBooks ?? []).filter(
      (b) => b && b.active !== false && b.bundleCount > 0 && isKnowledgeItemVisibleForBot(b, params.activeBotId)
    );
    if (activeBooks.length > 0) {
      const bookStore: KnowledgeBookStore | null =
        params.deps?.bookStore ??
        (params.ownerProjectId && params.ownerIdToken
          ? new FirestoreRestKnowledgeBookStore({
              projectId: params.ownerProjectId,
              idToken: params.ownerIdToken,
              fetchImpl: params.deps?.fetchImpl,
            })
          : null);

      if (bookStore) {
        const loadedBooks = await Promise.all(
          activeBooks.map(async (ref) => ({
            ref,
            chunks: await bookStore
              .loadBookChunks(params.targetProfile.ownerUid, ref.id, ref.bundleCount)
              .catch(() => []),
          }))
        );
        const bookBlocks = retrieveFromKnowledgeBooks({
          query: params.query,
          books: loadedBooks,
          topK: 10,
        });
        combinedBlocks.push(...bookBlocks);
      }
    }
  } catch {
    /* keep chat resilient if book bundles fail to load */
  }

  // 2. Optional Vectorize / R2 Knowledge Base RAG (when enabled)
  try {
    const kbControl = getSharedAiControlCenterStore().getProfile("knowledge_embeddings");
    if (kbControl.updatedAt !== "" && !kbControl.enabled) {
      return combinedBlocks;
    }

    const kbFlags = readKnowledgeFeatureFlags(params.env);
    const hasExplicitAdapter = Boolean(params.deps?.embeddingAdapter);
    if (!hasExplicitAdapter && (!kbFlags.AI_RAG_RUNTIME_ENABLED || !kbFlags.AI_VECTOR_SEARCH_ENABLED)) {
      return combinedBlocks;
    }

    const kbState = getSharedKnowledgeState();
    const repo = params.deps?.knowledgeRepo ?? kbState.repo;
    const vectorIndex = params.deps?.knowledgeVectorIndex ?? kbState.vectorIndex;
    const limits = params.deps?.knowledgeLimits ?? kbState.limits;

    const tenantScope = await deriveTenantScopeId({
      ownerUid: params.targetProfile.ownerUid,
      assistantId: params.targetProfile.assistantId,
    });
    const activeChunks = repo.getActiveChunksMap(
      tenantScope,
      params.targetProfile.assistantId
    );
    if (activeChunks.size === 0) {
      return combinedBlocks;
    }

    let embeddingAdapter: EmbeddingAdapter | null = params.deps?.embeddingAdapter ?? null;
    if (!embeddingAdapter && params.deps?.aiBinding) {
      embeddingAdapter = createCloudflareBgeM3EmbeddingAdapter(params.deps.aiBinding);
    }
    if (!embeddingAdapter) {
      const geminiKey = (
        params.env.GEMINI_API_KEY_PRIMARY ||
        params.env.GEMINI_API_KEY ||
        ""
      ).trim();
      if (geminiKey.length >= 10) {
        embeddingAdapter = createGeminiEmbeddingAdapter(geminiKey, {
          fetchImpl: params.deps?.fetchImpl,
        });
      }
    }
    if (!embeddingAdapter) {
      return combinedBlocks;
    }

    const retrieved = await retrieveAssistantKnowledgeContext({
      repo,
      vectorIndex,
      embeddingAdapter,
      tenantScope,
      assistantId: params.targetProfile.assistantId,
      query: params.query,
      limits,
      linkedDocumentIds: params.targetProfile.profile.linkedDocumentIds,
    });

    if (!retrieved.insufficientEvidence && retrieved.chunks.length > 0) {
      const baseOffset = combinedBlocks.length;
      for (let idx = 0; idx < retrieved.chunks.length; idx++) {
        combinedBlocks.push({
          citation: {
            ...retrieved.citations[idx],
            citationIndex: baseOffset + idx + 1,
          },
          text: retrieved.chunks[idx].text,
        });
      }
    }
    return combinedBlocks;
  } catch {
    return combinedBlocks;
  }
}

function parseSessionIdFromCookie(req: Request): string | null {
  const cookieHeader = req.headers.get("cookie") || "";
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === SESSION_COOKIE_NAME) {
      const val = rest.join("=").trim();
      if (isValidOpaqueSessionId(val)) return val;
    }
  }
  return null;
}

function sanitizeChatMessages(
  raw: unknown,
  maxInputChars: number
): { ok: true; messages: RuntimeChatMessage[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: "Wiadomosc nie moze byc pusta." };
  }
  if (raw.length > MAX_CHAT_HISTORY_MESSAGES) {
    return {
      ok: false,
      error: `Historia rozmowy przekracza dozwolony limit (${MAX_CHAT_HISTORY_MESSAGES} wiadomosci w oknie kontekstu).`,
    };
  }
  const out: RuntimeChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, error: "Nieprawidlowy format wiadomosci." };
    }
    const obj = item as Record<string, unknown>;
    if (obj.role !== "user" && obj.role !== "assistant") {
      return { ok: false, error: "Niedozwolona rola wiadomosci." };
    }
    const content = sanitizePlainText(obj.content, maxInputChars);
    if (!content) {
      return { ok: false, error: "Tresc wiadomosci nie moze byc pusta." };
    }
    out.push({ role: obj.role, content });
  }
  if (out[out.length - 1].role !== "user") {
    return { ok: false, error: "Ostatnia wiadomosc w zapytaniu musi pochodzic od uzytkownika." };
  }
  return { ok: true, messages: out };
}

export function handleAiRuntimeMethodNotAllowed(allowed: string): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obslugiwana.", requestId },
    { status: 405, headers: noIndexHeaders(requestId, { Allow: allowed }) }
  );
}

// ============================================================================
// 1. PUBLIC ASSISTANT METADATA: GET /api/a/[publicId]
// ============================================================================

export async function handlePublicAssistantMetaGet(
  req: Request,
  publicId: string,
  deps?: AiRuntimeHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const ip = getTrustedCloudflareIp(req);

  const rl = checkRateLimit(`pub-asst-meta:${ip}`, 60, 10 * 60_000, nowMs);
  const headers = noIndexHeaders(requestId, rateLimitHeaders(rl, 60, nowMs));
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Zbyt wiele zapytan.", requestId },
      { status: 429, headers }
    );
  }

  if (!isValidOpaquePublicToken(publicId)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_PUBLIC_ID", error: "Nieprawidlowy link asystenta.", requestId },
      { status: 404, headers }
    );
  }

  const runtimeStore = resolveRuntimeStore(deps);
  const tokenHash = await sha256Hex(publicId);
  const found = runtimeStore.getPublicationByTokenHash(tokenHash);

  if (!found) {
    return NextResponse.json(
      {
        ok: false,
        code: "ASSISTANT_UNAVAILABLE",
        error: "Ten asystent jest niedostepny, nieopublikowany lub link zostal uniewazniony.",
        requestId,
      },
      { status: 404, headers }
    );
  }

  if (found.publication.status === "paused" || found.profile.status === "paused") {
    return NextResponse.json(
      {
        ok: false,
        code: "ASSISTANT_PAUSED",
        error: "Ten asystent zostal tymczasowo wstrzymany przez wlasciciela.",
        requestId,
      },
      { status: 403, headers }
    );
  }

  if (found.publication.status !== "published") {
    return NextResponse.json(
      {
        ok: false,
        code: "ASSISTANT_UNAVAILABLE",
        error: "Ten asystent jest niedostepny, nieopublikowany lub link zostal uniewazniony.",
        requestId,
      },
      { status: 404, headers }
    );
  }

  const flags = readAiRuntimeFlags(env);
  const policy = runtimeStore.getPolicy();
  const centralBlock = isCentralControlBlocked("customer_assistants");
  const { keys } = await buildEnvFallbackKeyRecords({ processEnv: env });
  const envGates = readReleaseGateOverrides(env);
  const gate = evaluatePublicReleaseGates({
    flags,
    globalKillSwitchActive:
      policy.globalKillSwitch || getSharedAiControlCenterStore().isGlobalKillSwitchActive(),
    firestoreEmulatorPassed: deps?.firestoreEmulatorPassed ?? envGates.firestoreEmulatorPassed,
    workerdTestsPassed: deps?.workerdTestsPassed ?? envGates.workerdTestsPassed,
    hasConfiguredProvider: keys.length > 0 || Boolean(deps?.adapters),
    wafRateLimitConfigured: deps?.wafRateLimitConfigured ?? envGates.wafRateLimitConfigured,
    privacyDisclosureApproved: deps?.privacyDisclosureApproved ?? envGates.privacyDisclosureApproved,
  });

  if (
    centralBlock.blocked ||
    !gate.allowed ||
    policy.suspendedAssistantIds.includes(found.profile.assistantId)
  ) {
    return NextResponse.json(
      {
        ok: false,
        code: "PUBLIC_CHAT_DISABLED",
        error: centralBlock.blocked
          ? centralBlock.reason
          : "Publiczny czat AI jest obecnie wylaczony przez administratora platformy.",
        requestId,
      },
      { status: 503, headers }
    );
  }

  const dto = toPublicAssistantDto(
    found.profile,
    found.publication.retentionMode,
    flags.AI_STREAMING_ENABLED
  );
  return NextResponse.json({ ok: true, assistant: dto, requestId }, { status: 200, headers });
}

// ============================================================================
// 2. OWNER PUBLISH & USAGE SUMMARY: GET / POST /api/ai-assistants/publish
// ============================================================================

export async function handleAssistantPublishGet(
  req: Request,
  deps?: AiRuntimeHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();

  const auth = await resolveAssistantStudioActor(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const headers = noIndexHeaders(requestId);
  const store = resolveAssistantStore(deps, auth.projectId, auth.token);
  const runtimeStore = resolveRuntimeStore(deps);

  try {
    const rawAccess = await store.getAccess(auth.user.uid);
    const isInvitedUnlimited =
      rawAccess?.status === "active" || auth.rbacStudioAuthorized;
    const isBlockedExplicitly =
      rawAccess?.status === "suspended" || rawAccess?.status === "revoked";
    const effective = auth.isAdmin
      ? buildImplicitAdminAccess(auth.user.uid, auth.user.email, rawAccess)
      : isBlockedExplicitly
        ? rawAccess!
        : isInvitedUnlimited
          ? {
              ...(rawAccess ?? buildDefaultNotGrantedAccess(auth.user.uid, auth.user.email)),
              status: "active" as const,
            }
          : buildFreeStandardAccess(auth.user.uid, auth.user.email, rawAccess);

    if (!auth.isAdmin && effective.status !== "active") {
      return NextResponse.json(
        { ok: false, code: "ACCESS_DENIED", error: "Brak aktywnego dostępu.", requestId },
        { status: 403, headers }
      );
    }

    const profile = await store.getProfile(auth.user.uid);
    const flags = readAiRuntimeFlags(env);
    const basePolicy = runtimeStore.getPolicy();
    const isFreeTier = !auth.isAdmin && !isInvitedUnlimited;
    const policy = isFreeTier
      ? {
          ...basePolicy,
          assistantDailyMessages: Math.min(basePolicy.assistantDailyMessages, FREE_USER_DAILY_MESSAGE_LIMIT),
          visitorDailyMessages: Math.min(basePolicy.visitorDailyMessages, FREE_USER_DAILY_MESSAGE_LIMIT),
        }
      : basePolicy;
    const { keys } = await buildEnvFallbackKeyRecords({ processEnv: env });
    const hasConfiguredProvider = keys.length > 0 || Boolean(deps?.adapters);

    const envGates = readReleaseGateOverrides(env);
    const releaseGate = evaluatePublicReleaseGates({
      flags,
      globalKillSwitchActive:
        policy.globalKillSwitch || getSharedAiControlCenterStore().isGlobalKillSwitchActive(),
      firestoreEmulatorPassed: deps?.firestoreEmulatorPassed ?? envGates.firestoreEmulatorPassed,
      workerdTestsPassed: deps?.workerdTestsPassed ?? envGates.workerdTestsPassed,
      hasConfiguredProvider,
      wafRateLimitConfigured: deps?.wafRateLimitConfigured ?? envGates.wafRateLimitConfigured,
      privacyDisclosureApproved: deps?.privacyDisclosureApproved ?? envGates.privacyDisclosureApproved,
    });

    if (!profile) {
      return NextResponse.json(
        {
          ok: true,
          publication: null,
          usage: null,
          flags,
          hasConfiguredProvider,
          releaseGate,
          requestId,
        },
        { status: 200, headers }
      );
    }

    runtimeStore.upsertProfileSnapshot(profile);
    const pub = runtimeStore.getPublication(profile.assistantId);
    const usage = runtimeStore.quotaStore.getAssistantSummary(
      profile.assistantId,
      policy,
      nowMs
    );

    return NextResponse.json(
      {
        ok: true,
        publication: pub
          ? {
              status: pub.status,
              tokenPrefix: pub.tokenPrefix,
              retentionMode: pub.retentionMode,
              termsAcceptedAt: pub.termsAcceptedAt,
              publishedAt: pub.publishedAt,
              updatedAt: pub.updatedAt,
            }
          : {
              status: "unpublished",
              tokenPrefix: null,
              retentionMode: "ephemeral",
              termsAcceptedAt: null,
              publishedAt: null,
              updatedAt: profile.updatedAt,
            },
        usage,
        flags,
        hasConfiguredProvider,
        releaseGate,
        requestId,
      },
      { status: 200, headers }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Nie udalo sie pobrac statusu publikacji.", requestId },
      { status: 503, headers }
    );
  }
}

export async function handleAssistantPublishPost(
  req: Request,
  deps?: AiRuntimeHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();

  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, error: "Niezaufane zrodlo zadania (Origin).", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }

  const auth = await resolveAssistantStudioActor(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const headers = noIndexHeaders(requestId);
  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany naglowek Content-Type: application/json.", requestId },
      { status: 415, headers }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 4 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers }
    );
  }

  const action = sanitizeSingleLine(parsed.data.action, 24);
  const termsAccepted = parsed.data.termsAccepted === true;
  const retentionRaw = sanitizeSingleLine(parsed.data.retentionMode, 20);
  const retentionMode: ConversationRetentionMode =
    retentionRaw === "none" || retentionRaw === "limited_24h"
      ? retentionRaw
      : "ephemeral";

  const store = resolveAssistantStore(deps, auth.projectId, auth.token);
  const runtimeStore = resolveRuntimeStore(deps);

  try {
    const rawAccess = await store.getAccess(auth.user.uid);
    const isInvitedUnlimited =
      rawAccess?.status === "active" || auth.rbacStudioAuthorized;
    const isBlockedExplicitly =
      rawAccess?.status === "suspended" || rawAccess?.status === "revoked";
    const effective = auth.isAdmin
      ? buildImplicitAdminAccess(auth.user.uid, auth.user.email, rawAccess)
      : isBlockedExplicitly
        ? rawAccess!
        : isInvitedUnlimited
          ? {
              ...(rawAccess ?? buildDefaultNotGrantedAccess(auth.user.uid, auth.user.email)),
              status: "active" as const,
            }
          : buildFreeStandardAccess(auth.user.uid, auth.user.email, rawAccess);

    if (!auth.isAdmin) {
      return NextResponse.json(
        {
          ok: false,
          code: "PUBLIC_LINK_ADMIN_ONLY",
          error:
            "Publikacja i udostępnianie zewnętrznego linku publicznego (/a/[publicId]) jest trwale zablokowane i dostępne wyłącznie dla administratora.",
          requestId,
        },
        { status: 403, headers }
      );
    }

    if (!auth.isAdmin && effective.status !== "active") {
      return NextResponse.json(
        { ok: false, code: "ACCESS_DENIED", error: "Brak aktywnego dostępu.", requestId },
        { status: 403, headers }
      );
    }

    const profile = await store.getProfile(auth.user.uid);
    if (!profile) {
      return NextResponse.json(
        { ok: false, error: "Najpierw utworz profil asystenta.", requestId },
        { status: 404, headers }
      );
    }
    if (profile.status === "archived") {
      return NextResponse.json(
        { ok: false, error: "Zarchiwizowanego asystenta nie mozna opublikowac.", requestId },
        { status: 409, headers }
      );
    }

    runtimeStore.upsertProfileSnapshot(profile);
    const existing = runtimeStore.getPublication(profile.assistantId);
    const nowIso = new Date(nowMs).toISOString();

    if (action === "pause" || action === "resume") {
      if (!existing || !existing.publicTokenHash) {
        return NextResponse.json(
          {
            ok: false,
            error: "Najpierw wygeneruj i opublikuj link publiczny.",
            requestId,
          },
          { status: 409, headers }
        );
      }
      const nextStatus = action === "pause" ? "paused" : "published";
      const next: AssistantPublicationRecord = {
        ...existing,
        status: nextStatus,
        updatedAt: nowIso,
      };
      runtimeStore.savePublication(next, existing.publicTokenHash);
      return NextResponse.json(
        {
          ok: true,
          publication: {
            status: next.status,
            tokenPrefix: next.tokenPrefix,
            retentionMode: next.retentionMode,
            updatedAt: next.updatedAt,
          },
          requestId,
        },
        { status: 200, headers }
      );
    }

    if (action === "unpublish" || action === "revoke") {
      const next: AssistantPublicationRecord = {
        assistantId: profile.assistantId,
        ownerUid: profile.ownerUid,
        status: action === "revoke" ? "revoked" : "unpublished",
        publicTokenHash: null,
        tokenPrefix: null,
        termsAcceptedAt: existing?.termsAcceptedAt ?? null,
        retentionMode: existing?.retentionMode ?? retentionMode,
        publishedAt: existing?.publishedAt ?? null,
        updatedAt: nowIso,
        revokedReason: action === "revoke" ? "Uniewazniono przez wlasciciela" : null,
      };
      runtimeStore.savePublication(next, existing?.publicTokenHash);
      return NextResponse.json(
        {
          ok: true,
          publication: {
            status: next.status,
            tokenPrefix: null,
            retentionMode: next.retentionMode,
            updatedAt: next.updatedAt,
          },
          requestId,
        },
        { status: 200, headers }
      );
    }

    if (action === "update_retention") {
      const next: AssistantPublicationRecord = {
        assistantId: profile.assistantId,
        ownerUid: profile.ownerUid,
        status: existing?.status ?? "unpublished",
        publicTokenHash: existing?.publicTokenHash ?? null,
        tokenPrefix: existing?.tokenPrefix ?? null,
        termsAcceptedAt: existing?.termsAcceptedAt ?? null,
        retentionMode,
        publishedAt: existing?.publishedAt ?? null,
        updatedAt: nowIso,
        revokedReason: null,
      };
      runtimeStore.savePublication(next, existing?.publicTokenHash);
      return NextResponse.json(
        {
          ok: true,
          publication: {
            status: next.status,
            tokenPrefix: next.tokenPrefix,
            retentionMode: next.retentionMode,
            updatedAt: next.updatedAt,
          },
          requestId,
        },
        { status: 200, headers }
      );
    }

    if (action === "publish" || action === "rotate_link") {
      if (action === "publish" && !termsAccepted && !existing?.termsAcceptedAt) {
        return NextResponse.json(
          {
            ok: false,
            code: "TERMS_REQUIRED",
            error: "Potwierdz warunki korzystania oraz informacje AI przed publikacja.",
            requestId,
          },
          { status: 400, headers }
        );
      }

      const flags = readAiRuntimeFlags(env);
      const policy = runtimeStore.getPolicy();
      const centralBlock = isCentralControlBlocked("customer_assistants");
      if (centralBlock.blocked) {
        return NextResponse.json(
          {
            ok: false,
            code: "RELEASE_GATE_BLOCKED",
            error: centralBlock.reason,
            blockers: ["CENTRAL_AI_CONTROL_BLOCKED"],
            requestId,
          },
          { status: 503, headers }
        );
      }
      const { keys } = await buildEnvFallbackKeyRecords({ processEnv: env });
      const envGates = readReleaseGateOverrides(env);
      const gate = evaluatePublicReleaseGates({
        flags,
        globalKillSwitchActive:
          policy.globalKillSwitch || getSharedAiControlCenterStore().isGlobalKillSwitchActive(),
        firestoreEmulatorPassed: deps?.firestoreEmulatorPassed ?? envGates.firestoreEmulatorPassed,
        workerdTestsPassed: deps?.workerdTestsPassed ?? envGates.workerdTestsPassed,
        hasConfiguredProvider: keys.length > 0 || Boolean(deps?.adapters),
        wafRateLimitConfigured: deps?.wafRateLimitConfigured ?? envGates.wafRateLimitConfigured,
        privacyDisclosureApproved: deps?.privacyDisclosureApproved ?? envGates.privacyDisclosureApproved,
      });

      if (!gate.allowed) {
        return NextResponse.json(
          {
            ok: false,
            code: "RELEASE_GATE_BLOCKED",
            error: "Publikacja publicznego linku jest zablokowana do czasu spelnienia bramek bezpieczenstwa.",
            blockers: gate.blockers,
            requestId,
          },
          { status: 403, headers }
        );
      }

      const rawToken = generateOpaquePublicToken();
      const tokenHash = await sha256Hex(rawToken);
      const next: AssistantPublicationRecord = {
        assistantId: profile.assistantId,
        ownerUid: profile.ownerUid,
        status: "published",
        publicTokenHash: tokenHash,
        tokenPrefix: rawToken.slice(0, 6),
        termsAcceptedAt: existing?.termsAcceptedAt ?? nowIso,
        retentionMode,
        publishedAt: existing?.publishedAt ?? nowIso,
        updatedAt: nowIso,
        revokedReason: null,
      };
      runtimeStore.savePublication(next, existing?.publicTokenHash);

      logApiEvent("info", "/api/ai-assistants/publish", requestId, "Assistant public link issued", {
        assistantId: profile.assistantId,
        action,
      });

      // Return rawToken ONCE on creation/rotation (only hash is persisted server-side)
      return NextResponse.json(
        {
          ok: true,
          publicId: rawToken,
          publicPath: `/a/${rawToken}`,
          publication: {
            status: next.status,
            tokenPrefix: next.tokenPrefix,
            retentionMode: next.retentionMode,
            publishedAt: next.publishedAt,
            updatedAt: next.updatedAt,
          },
          requestId,
        },
        { status: 200, headers }
      );
    }

    return NextResponse.json(
      { ok: false, error: "Nieznana akcja publikacji.", requestId },
      { status: 400, headers }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Blad zapisu statusu publikacji.", requestId },
      { status: 503, headers }
    );
  }
}

// ============================================================================
// 3. CHAT RUNTIME ENDPOINT: POST /api/ai-assistants/chat
//    Supports owner test chat (Bearer token) AND public customer chat (publicId)
// ============================================================================

export async function handleAssistantChatPost(
  req: Request,
  deps?: AiRuntimeHandlerDeps
): Promise<NextResponse | Response> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const ip = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(`asst-chat:ip:${ip}`, 40, 10 * 60_000, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Zbyt wiele zapytan czatu.", requestId },
      { status: 429, headers: noIndexHeaders(requestId, rateLimitHeaders(ipRl, 40, nowMs)) }
    );
  }

  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, error: "Niezaufane zrodlo zadania (Origin).", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany naglowek Content-Type: application/json.", requestId },
      { status: 415, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, MAX_CHAT_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const body = parsed.data;
  // Block any attempt to inject provider/secret/model/owner overrides from client
  for (const forbidden of [
    "provider",
    "secretReference",
    "apiKey",
    "baseUrl",
    "ownerUid",
    "model",
    "bindingName",
  ]) {
    if (body[forbidden] !== undefined && body[forbidden] !== null) {
      return NextResponse.json(
        {
          ok: false,
          code: "FORBIDDEN_OVERRIDE",
          error: `Pole "${forbidden}" jest kontrolowane wylacznie po stronie serwera.`,
          requestId,
        },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
  }

  const runtimeStore = resolveRuntimeStore(deps);
  const policy = runtimeStore.getPolicy();
  const flags = readAiRuntimeFlags(env);
  const centralBlock = isCentralControlBlocked("customer_assistants");
  if (centralBlock.blocked) {
    return NextResponse.json(
      {
        ok: false,
        code: "AI_CONTROL_BLOCKED",
        error: centralBlock.reason,
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }

  const msgCheck = sanitizeChatMessages(body.messages, policy.maxInputChars);
  if (!msgCheck.ok) {
    return NextResponse.json(
      { ok: false, error: msgCheck.error, requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const lastUserText = msgCheck.messages[msgCheck.messages.length - 1].content;
  if (detectPromptInjectionSignal(lastUserText)) {
    logApiEvent("warn", "/api/ai-assistants/chat", requestId, "Prompt injection signal detected");
  }

  const wantsStream = body.stream === true && flags.AI_STREAMING_ENABLED;
  const publicId = sanitizeSingleLine(body.publicId, 80);
  let effectiveChatPolicy = policy;
  let targetProfile: AssistantProfileRecord | null = null;
  let retentionMode: ConversationRetentionMode = "ephemeral";
  let isOwnerMode = false;
  let ownerProjectId: string | undefined = undefined;
  let ownerIdToken: string | undefined = undefined;
  let sessionId = parseSessionIdFromCookie(req);
  let issuedNewSession = false;

  if (publicId) {
    // Public customer chat path
    if (!isValidOpaquePublicToken(publicId)) {
      return NextResponse.json(
        { ok: false, code: "INVALID_PUBLIC_ID", error: "Nieprawidlowy link asystenta.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }

    const { keys } = await buildEnvFallbackKeyRecords({ processEnv: env });
    const envGates = readReleaseGateOverrides(env);
    const gate = evaluatePublicReleaseGates({
      flags,
      globalKillSwitchActive:
        policy.globalKillSwitch || getSharedAiControlCenterStore().isGlobalKillSwitchActive(),
      firestoreEmulatorPassed: deps?.firestoreEmulatorPassed ?? envGates.firestoreEmulatorPassed,
      workerdTestsPassed: deps?.workerdTestsPassed ?? envGates.workerdTestsPassed,
      hasConfiguredProvider: keys.length > 0 || Boolean(deps?.adapters),
      wafRateLimitConfigured: deps?.wafRateLimitConfigured ?? envGates.wafRateLimitConfigured,
      privacyDisclosureApproved: deps?.privacyDisclosureApproved ?? envGates.privacyDisclosureApproved,
    });
    if (!gate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          code: "PUBLIC_CHAT_DISABLED",
          error: "Publiczny czat AI jest wylaczony do czasu spelnienia bramek bezpieczenstwa.",
          requestId,
        },
        { status: 503, headers: noIndexHeaders(requestId) }
      );
    }

    const tokenHash = await sha256Hex(publicId);
    const found = runtimeStore.getPublicationByTokenHash(tokenHash);
    if (!found) {
      return NextResponse.json(
        {
          ok: false,
          code: "ASSISTANT_UNAVAILABLE",
          error: "Asystent jest niedostepny lub link zostal cofniety.",
          requestId,
        },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }

    if (found.publication.status === "paused" || found.profile.status === "paused") {
      return NextResponse.json(
        {
          ok: false,
          code: "ASSISTANT_PAUSED",
          error: "Asystent zostal tymczasowo wstrzymany przez wlasciciela.",
          requestId,
        },
        { status: 403, headers: noIndexHeaders(requestId) }
      );
    }

    if (found.publication.status !== "published") {
      return NextResponse.json(
        {
          ok: false,
          code: "ASSISTANT_UNAVAILABLE",
          error: "Asystent jest niedostepny lub link zostal cofniety.",
          requestId,
        },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }

    targetProfile = found.profile;
    retentionMode = found.publication.retentionMode;
  } else {
    // Authenticated owner test chat path
    if (!flags.AI_RUNTIME_ENABLED) {
      return NextResponse.json(
        {
          ok: false,
          code: "AI_RUNTIME_DISABLED",
          error:
            "Silnik rozmow AI (AI_RUNTIME_ENABLED) jest wylaczony w tym srodowisku.",
          requestId,
        },
        { status: 503, headers: noIndexHeaders(requestId) }
      );
    }

    const auth = await resolveAssistantStudioActor(req, {
      env,
      nowMs,
      fetchImpl: deps?.fetchImpl,
      jwksOverride: deps?.jwksOverride,
      accessStore: deps?.accessStore,
    });
    if (!auth.ok) {
      return NextResponse.json(
        { ok: false, code: auth.code, error: auth.error, requestId },
        { status: auth.status, headers: noIndexHeaders(requestId) }
      );
    }

    const store = resolveAssistantStore(deps, auth.projectId, auth.token);
    ownerProjectId = auth.projectId;
    ownerIdToken = auth.token;
    const rawAccess = await store.getAccess(auth.user.uid);
    const isInvitedUnlimited =
      rawAccess?.status === "active" || auth.rbacStudioAuthorized;
    const isBlockedExplicitly =
      rawAccess?.status === "suspended" || rawAccess?.status === "revoked";
    const effective = auth.isAdmin
      ? buildImplicitAdminAccess(auth.user.uid, auth.user.email, rawAccess)
      : isBlockedExplicitly
        ? rawAccess!
        : isInvitedUnlimited
          ? {
              ...(rawAccess ?? buildDefaultNotGrantedAccess(auth.user.uid, auth.user.email)),
              status: "active" as const,
            }
          : buildFreeStandardAccess(auth.user.uid, auth.user.email, rawAccess);

    if (!auth.isAdmin && effective.status !== "active") {
      return NextResponse.json(
        { ok: false, code: "ACCESS_DENIED", error: "Brak aktywnego dostępu.", requestId },
        { status: 403, headers: noIndexHeaders(requestId) }
      );
    }

    if (!auth.isAdmin && !isInvitedUnlimited) {
      effectiveChatPolicy = {
        ...policy,
        assistantDailyMessages: Math.min(policy.assistantDailyMessages, FREE_USER_DAILY_MESSAGE_LIMIT),
        visitorDailyMessages: Math.min(policy.visitorDailyMessages, FREE_USER_DAILY_MESSAGE_LIMIT),
      };
    }

    targetProfile = await store.getProfile(auth.user.uid);
    if (!targetProfile) {
      return NextResponse.json(
        { ok: false, error: "Najpierw utwórz profil asystenta.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }
    runtimeStore.upsertProfileSnapshot(targetProfile);
    isOwnerMode = true;
  }

  if (!sessionId) {
    sessionId = generateOpaqueSessionId();
    issuedNewSession = true;
  }
  const sessionHash = await sha256Hex(sessionId);
  const incomingConvId = sanitizeSingleLine(body.conversationId, 64);
  const hasValidIncomingConvId =
    incomingConvId && /^conv_[A-Za-z0-9_-]{12,40}$/.test(incomingConvId);
  const conversationId =
    hasValidIncomingConvId &&
    !runtimeStore.isConversationOwnedByOtherSession(
      incomingConvId,
      targetProfile.assistantId,
      sessionHash,
      nowMs
    )
      ? incomingConvId
      : generateConversationId();

  const extraHeaders: Record<string, string> = {};
  if (issuedNewSession) {
    extraHeaders["Set-Cookie"] =
      `${SESSION_COOKIE_NAME}=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=86400`;
  }

  const conversationChannel: "customer" | "owner_test" = isOwnerMode
    ? "owner_test"
    : "customer";

  const activeBotId = sanitizeSingleLine(body.activeBotId, 48) || null;

  const ragBlocks = await resolveScopedRagBlocks({
    targetProfile,
    query: lastUserText,
    deps,
    env,
    ownerProjectId,
    ownerIdToken,
    activeBotId,
  });

  if (wantsStream) {
    const encoder = new TextEncoder();
    let streamClosed = false;
    const safeEnqueue = (controller: ReadableStreamDefaultController<Uint8Array>, payload: string) => {
      if (streamClosed) return;
      try {
        controller.enqueue(encoder.encode(payload));
      } catch {
        streamClosed = true;
      }
    };
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let assistantText = "";
        try {
          for await (const ev of streamAssistantTurn({
            requestId,
            assistant: targetProfile!,
            messages: msgCheck.messages,
            conversationId,
            visitorKey: isOwnerMode ? `owner:${targetProfile!.ownerUid}` : `sess:${sessionHash.slice(0, 16)}`,
            visitorSessionHash: sessionHash.slice(0, 16),
            quotaPolicy: effectiveChatPolicy,
            quotaStore: runtimeStore.quotaStore,
            adapters: deps?.adapters,
            envSources: { processEnv: env },
            fetchImpl: deps?.fetchImpl,
            signal: req.signal,
            nowMs,
            ragBlocks,
            activeBotId,
          })) {
            if (streamClosed) break;
            if (ev.type === "delta") {
              assistantText += ev.text;
            }
            safeEnqueue(controller, `data: ${JSON.stringify({ ...ev, conversationId })}\n\n`);
            if (ev.type === "done" && flags.AI_CONVERSATION_PERSISTENCE_ENABLED) {
              runtimeStore.saveConversation(
                {
                  conversationId,
                  assistantId: targetProfile!.assistantId,
                  ownerUid: targetProfile!.ownerUid,
                  sessionHash,
                  channel: conversationChannel,
                  messages: [
                    ...msgCheck.messages.map((m, idx) => ({
                      id: `m_${idx}_${requestId.slice(0, 6)}`,
                      role: m.role,
                      content: m.content,
                      createdAt: new Date(nowMs).toISOString(),
                    })),
                    {
                      id: `a_${requestId.slice(0, 8)}`,
                      role: "assistant",
                      content: assistantText,
                      createdAt: new Date(nowMs).toISOString(),
                      inputTokens: ev.usage.inputTokens,
                      outputTokens: ev.usage.outputTokens,
                      usageSource: ev.usage.usageSource,
                    },
                  ],
                  createdAt: new Date(nowMs).toISOString(),
                  updatedAt: new Date(nowMs).toISOString(),
                  expiresAt: computeConversationExpiryIso(retentionMode, nowMs),
                  status: "active",
                },
                retentionMode,
                nowMs
              );
            }
          }
        } catch {
          safeEnqueue(
            controller,
            `data: ${JSON.stringify({
              type: "error",
              failure: {
                errorCode: "STREAM_INTERRUPTED",
                message: "Polaczenie streamingu zostalo przerwane.",
              },
            })}\n\n`
          );
        } finally {
          if (!streamClosed) {
            streamClosed = true;
            try {
              controller.close();
            } catch {
              /* stream already closed by client abort */
            }
          }
        }
      },
      cancel() {
        streamClosed = true;
      },
    });

    return new Response(stream, {
      status: 200,
      headers: noIndexHeaders(requestId, {
        ...extraHeaders,
        "Content-Type": "text/event-stream; charset=utf-8",
        "X-Accel-Buffering": "no",
      }),
    });
  }

  // Non-streaming JSON execution
  const outcome = await executeAssistantTurn({
    requestId,
    assistant: targetProfile,
    messages: msgCheck.messages,
    conversationId,
    visitorKey: isOwnerMode ? `owner:${targetProfile.ownerUid}` : `sess:${sessionHash.slice(0, 16)}`,
    visitorSessionHash: sessionHash.slice(0, 16),
    quotaPolicy: effectiveChatPolicy,
    quotaStore: runtimeStore.quotaStore,
    adapters: deps?.adapters,
    envSources: { processEnv: env },
    fetchImpl: deps?.fetchImpl,
    signal: req.signal,
    nowMs,
    ragBlocks,
    activeBotId,
  });

  if (outcome.quotaError) {
    return NextResponse.json(
      {
        ok: false,
        code: outcome.quotaError.code,
        error: outcome.quotaError.error,
        requestId,
      },
      {
        status: outcome.quotaError.status,
        headers: noIndexHeaders(requestId, {
          ...extraHeaders,
          ...(outcome.quotaError.retryAfterSeconds
            ? { "Retry-After": String(outcome.quotaError.retryAfterSeconds) }
            : {}),
        }),
      }
    );
  }

  if (!outcome.ok || !outcome.result) {
    return NextResponse.json(
      {
        ok: false,
        code: outcome.failure?.errorCode ?? "PROVIDER_ERROR",
        error: outcome.failure?.message ?? "Nie udalo sie wygenerowac odpowiedzi AI.",
        requestId,
      },
      {
        status: outcome.failure?.httpStatus ?? 503,
        headers: noIndexHeaders(requestId, extraHeaders),
      }
    );
  }

  if (flags.AI_CONVERSATION_PERSISTENCE_ENABLED) {
    runtimeStore.saveConversation(
      {
        conversationId,
        assistantId: targetProfile.assistantId,
        ownerUid: targetProfile.ownerUid,
        sessionHash,
        channel: conversationChannel,
        messages: [
          ...msgCheck.messages.map((m, idx) => ({
            id: `m_${idx}_${requestId.slice(0, 6)}`,
            role: m.role,
            content: m.content,
            createdAt: new Date(nowMs).toISOString(),
          })),
          {
            id: `a_${requestId.slice(0, 8)}`,
            role: "assistant",
            content: outcome.result.text,
            createdAt: new Date(nowMs).toISOString(),
            provider: outcome.result.provider,
            model: outcome.result.model,
            inputTokens: outcome.result.usage.inputTokens,
            outputTokens: outcome.result.usage.outputTokens,
            usageSource: outcome.result.usage.usageSource,
          },
        ],
        createdAt: new Date(nowMs).toISOString(),
        updatedAt: new Date(nowMs).toISOString(),
        expiresAt: computeConversationExpiryIso(retentionMode, nowMs),
        status: "active",
      },
      retentionMode,
      nowMs
    );
  }

  return NextResponse.json(
    {
      ok: true,
      conversationId,
      channel: conversationChannel,
      message: {
        role: "assistant",
        content: outcome.result.text,
      },
      ...(outcome.result.sources && outcome.result.sources.length > 0
        ? { sources: outcome.result.sources }
        : {}),
      meta: {
        provider: outcome.result.provider,
        model: outcome.result.model,
        latencyMs: outcome.result.latencyMs,
        usage: outcome.result.usage,
        usedFallback: outcome.result.usedFallback,
      },
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId, extraHeaders) }
  );
}

// ============================================================================
// 4. ADMIN RUNTIME CONTROL: GET / POST /api/admin/ai-runtime
// ============================================================================

export async function handleAdminRuntimeGet(
  req: Request,
  deps?: AiRuntimeHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();

  const auth = await requireRoleAuth(req, ["ai_runtime"], {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const runtimeStore = resolveRuntimeStore(deps);
  const policy = runtimeStore.getPolicy();
  const flags = readAiRuntimeFlags(env);
  const { keys } = await buildEnvFallbackKeyRecords({ processEnv: env });
  const pubs = runtimeStore.listPublications();
  const ledger = runtimeStore.quotaStore.listLedger(50);

  return NextResponse.json(
    {
      ok: true,
      flags,
      policy,
      configuredProviders: keys.map((k) => ({
        provider: k.provider,
        bindingName: k.secretBindingName,
        quotaGroupId: k.quotaGroupId,
      })),
      releaseGate: (() => {
        const envGates = readReleaseGateOverrides(env);
        return evaluatePublicReleaseGates({
          flags,
          globalKillSwitchActive:
            policy.globalKillSwitch || getSharedAiControlCenterStore().isGlobalKillSwitchActive(),
          firestoreEmulatorPassed: deps?.firestoreEmulatorPassed ?? envGates.firestoreEmulatorPassed,
          workerdTestsPassed: deps?.workerdTestsPassed ?? envGates.workerdTestsPassed,
          hasConfiguredProvider: keys.length > 0,
          wafRateLimitConfigured: deps?.wafRateLimitConfigured ?? envGates.wafRateLimitConfigured,
          privacyDisclosureApproved: deps?.privacyDisclosureApproved ?? envGates.privacyDisclosureApproved,
        });
      })(),
      stats: {
        publishedAssistants: pubs.filter((p) => p.status === "published").length,
        totalPublications: pubs.length,
        ledgerEventsCount: ledger.length,
        activeReservations: runtimeStore.quotaStore.getActiveReservationCount(nowMs),
      },
      ledger,
      audit: runtimeStore.listAdminAudit(50),
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

export async function handleAdminRuntimePost(
  req: Request,
  deps?: AiRuntimeHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();

  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, error: "Niezaufane zrodlo zadania (Origin).", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }

  const auth = await requireRoleAuth(req, ["ai_runtime"], {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany naglowek Content-Type: application/json.", requestId },
      { status: 415, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 8 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const body = parsed.data;
  const action = sanitizeSingleLine(body.action, 40);
  const reason = sanitizeSingleLine(body.reason, 200);
  if (reason.length < 3) {
    return NextResponse.json(
      { ok: false, error: "Podaj powod zmiany administracyjnej (min. 3 znaki).", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const runtimeStore = resolveRuntimeStore(deps);
  const policy = runtimeStore.getPolicy();
  const nowIso = new Date(nowMs).toISOString();

  if (action === "set_global_kill_switch") {
    policy.globalKillSwitch = body.enabled === true;
    policy.updatedAt = nowIso;
    policy.updatedBy = auth.principal.uid;
    runtimeStore.updatePolicy(policy);
    runtimeStore.appendAdminAudit({
      id: `rt_${nowMs.toString(36)}_${requestId.slice(0, 6)}`,
      actorUid: auth.principal.uid,
      action: "kill_switch_updated",
      target: policy.globalKillSwitch ? "enabled" : "disabled",
      reason,
      createdAt: nowIso,
    });
  } else if (action === "set_provider_kill_switch") {
    const provider = sanitizeSingleLine(body.provider, 32) as ManagedAiProviderId;
    if (!["gemini", "groq", "cloudflare_workers_ai", "openrouter"].includes(provider)) {
      return NextResponse.json(
        { ok: false, error: "Nieznany provider.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    policy.providerKillSwitches[provider] = body.enabled === true;
    policy.updatedAt = nowIso;
    policy.updatedBy = auth.principal.uid;
    runtimeStore.updatePolicy(policy);
    runtimeStore.appendAdminAudit({
      id: `rt_${nowMs.toString(36)}_${requestId.slice(0, 6)}`,
      actorUid: auth.principal.uid,
      action: "provider_kill_switch_updated",
      target: `${provider}:${body.enabled === true ? "off" : "on"}`,
      reason,
      createdAt: nowIso,
    });
  } else if (action === "update_limits") {
    const asstDaily = Number(body.assistantDailyMessages);
    const visitorDaily = Number(body.visitorDailyMessages);
    const globalDaily = Number(body.globalDailyMessages);
    const rpm = Number(body.requestsPerMinute);
    if (
      !Number.isInteger(asstDaily) ||
      asstDaily < 0 ||
      asstDaily > 100_000 ||
      !Number.isInteger(visitorDaily) ||
      visitorDaily < 0 ||
      visitorDaily > 10_000 ||
      !Number.isInteger(globalDaily) ||
      globalDaily < 0 ||
      globalDaily > 1_000_000 ||
      !Number.isInteger(rpm) ||
      rpm < 0 ||
      rpm > 1_000
    ) {
      return NextResponse.json(
        { ok: false, error: "Nieprawidlowe wartosci limitow.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    policy.assistantDailyMessages = asstDaily;
    policy.visitorDailyMessages = visitorDaily;
    policy.globalDailyMessages = globalDaily;
    policy.requestsPerMinute = rpm;
    policy.updatedAt = nowIso;
    policy.updatedBy = auth.principal.uid;
    runtimeStore.updatePolicy(policy);
    runtimeStore.appendAdminAudit({
      id: `rt_${nowMs.toString(36)}_${requestId.slice(0, 6)}`,
      actorUid: auth.principal.uid,
      action: "limits_updated",
      target: `g=${globalDaily},a=${asstDaily},v=${visitorDaily},rpm=${rpm}`,
      reason,
      createdAt: nowIso,
    });
  } else if (action === "suspend_assistant" || action === "restore_assistant") {
    const assistantId = sanitizeSingleLine(body.assistantId, 100);
    if (!assistantId) {
      return NextResponse.json(
        { ok: false, error: "Podaj identyfikator asystenta.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    if (action === "suspend_assistant") {
      if (!policy.suspendedAssistantIds.includes(assistantId)) {
        policy.suspendedAssistantIds.push(assistantId);
      }
    } else {
      policy.suspendedAssistantIds = policy.suspendedAssistantIds.filter((x) => x !== assistantId);
    }
    policy.updatedAt = nowIso;
    policy.updatedBy = auth.principal.uid;
    runtimeStore.updatePolicy(policy);
    runtimeStore.appendAdminAudit({
      id: `rt_${nowMs.toString(36)}_${requestId.slice(0, 6)}`,
      actorUid: auth.principal.uid,
      action: action === "suspend_assistant" ? "assistant_suspended" : "assistant_restored",
      target: assistantId,
      reason,
      createdAt: nowIso,
    });
  } else {
    return NextResponse.json(
      { ok: false, error: "Nieznana akcja administracyjna.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  return NextResponse.json({ ok: true, policy, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
}

// ============================================================================
// 5. ADMIN MANUAL TEST MODE: POST /api/admin/ai-runtime/test
// ============================================================================

export async function handleAdminRuntimeTestPost(
  req: Request,
  deps?: AiRuntimeHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();

  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, error: "Niezaufane zrodlo zadania (Origin).", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }

  const auth = await requireRoleAuth(req, ["ai_runtime"], {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany naglowek Content-Type: application/json.", requestId },
      { status: 415, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 4 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const message = sanitizePlainText(parsed.data.message, 800);
  if (!message) {
    return NextResponse.json(
      { ok: false, error: "Wpisz testowe pytanie dla asystenta.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const centralBlock = isCentralControlBlocked("admin_testing");
  if (centralBlock.blocked) {
    return NextResponse.json(
      {
        ok: false,
        code: "AI_CONTROL_BLOCKED",
        error: centralBlock.reason,
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }

  const runtimeStore = resolveRuntimeStore(deps);
  const { keys, bindingAvailability } = await buildEnvFallbackKeyRecords({
    processEnv: env,
  });

  if (keys.length === 0 && !deps?.adapters) {
    return NextResponse.json(
      {
        ok: false,
        status: "NOT_CONFIGURED",
        error:
          "Brak skonfigurowanego sekretu dostawcy AI w tym srodowisku (NOT CONFIGURED). Test nie uruchomil zadnego prawdziwego API.",
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }

  const preferredModelRaw = sanitizeSingleLine(parsed.data.preferredModelId, 100);
  const { model } = resolveModelAndProviderForProfile(preferredModelRaw || null);
  const baseCfg = createDefaultAssistantProfileConfig();
  const testAssistant: AssistantProfileRecord = {
    ownerUid: auth.principal.uid,
    assistantId: "admin_test_sandbox",
    schemaVersion: 1,
    entitlementGeneration: 1,
    status: "active",
    runtimeStatus: "profile_saved_runtime_pending",
    profile: {
      ...baseCfg,
      name: "Test Runtime CalcuPDF",
      roleDescription: "Kontrolowany test polaczenia administratora.",
      greeting: "Dzien dobry, to jest test administratora.",
      fallbackBehavior: "Odpowiedz krotko i uczciwie.",
      preferredModelId: model,
    },
    createdAt: new Date(nowMs).toISOString(),
    updatedAt: new Date(nowMs).toISOString(),
    archivedAt: null,
  };

  const outcome = await executeAssistantTurn({
    requestId,
    assistant: testAssistant,
    messages: [{ role: "user", content: message }],
    conversationId: `adm_test_${requestId.slice(0, 8)}`,
    visitorKey: `admin:${auth.principal.uid}`,
    visitorSessionHash: null,
    isAdminTest: true,
    maxOutputTokensOverride: 256,
    allowCrossProviderFallback: false,
    quotaPolicy: runtimeStore.getPolicy(),
    quotaStore: runtimeStore.quotaStore,
    providerKeys: deps?.adapters ? undefined : keys,
    bindingAvailability: deps?.adapters ? undefined : bindingAvailability,
    adapters: deps?.adapters,
    envSources: { processEnv: env },
    fetchImpl: deps?.fetchImpl,
    nowMs,
  });

  runtimeStore.appendAdminAudit({
    id: `test_${nowMs.toString(36)}_${requestId.slice(0, 6)}`,
    actorUid: auth.principal.uid,
    action: "admin_test_executed",
    target: model,
    reason: outcome.ok ? "Test zakonczony pomyslnie" : outcome.failure?.errorCode ?? "Blad testu",
    createdAt: new Date(nowMs).toISOString(),
  });

  if (!outcome.ok || !outcome.result) {
    return NextResponse.json(
      {
        ok: false,
        status: outcome.failure?.errorCode ?? "ERROR",
        error: outcome.failure?.message ?? outcome.quotaError?.error ?? "Test nie powiodl sie.",
        requestId,
      },
      { status: outcome.failure?.httpStatus ?? outcome.quotaError?.status ?? 503, headers: noIndexHeaders(requestId) }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      text: outcome.result.text,
      provider: outcome.result.provider,
      model: outcome.result.model,
      latencyMs: outcome.result.latencyMs,
      usage: outcome.result.usage,
      usedFallback: outcome.result.usedFallback,
      estimatedCostUsd: outcome.result.estimatedCostUsd,
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}
