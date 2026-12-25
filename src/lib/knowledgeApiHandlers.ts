/**
 * Phase 22 Hardened Knowledge Base & RAG API Handlers.
 *
 * Security invariants:
 * - Zero secrets, API keys, raw email, or document bodies in technical logs or admin responses.
 * - All responses carry `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store`.
 * - Strict RS256 Firebase Auth + CSRF Origin check + method allowlist (405).
 * - Tenant scope (`tenantScope`) derived strictly server-side from verified UID + assistantId.
 * - Rejects client attempts to override `ownerUid`, `tenantScope`, or `assistantId`.
 * - Fail-closed when KB/Upload/Processing/Vectorize flags or bindings are absent.
 */

import { NextResponse } from "next/server";
import { requireRoleAuth, type AdminAuthOptions } from "./adminAuth";
import { getSharedAiControlCenterStore } from "./aiControlCenter";
import { isTrustedAdminOrigin } from "./aiProviderAdminHandler";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  readStreamBoundedJson,
  sanitizeSingleLine,
} from "./apiSecurity";
import { resolveAssistantStudioActor } from "./assistantAuth";
import {
  buildDefaultNotGrantedAccess,
  buildImplicitAdminAccess,
  type AssistantDataStore,
} from "./assistantEntitlement";
import { FirestoreRestAssistantStore } from "./assistantFirestoreRest";
import {
  DEFAULT_KNOWLEDGE_LIMITS,
  evaluateKnowledgeReleaseGates,
  OFFICIAL_EMBEDDING_PROFILES,
  readKnowledgeFeatureFlags,
  type KnowledgeLimitsConfig,
  type StructuredCompanyFact,
  type StructuredFaqEntry,
} from "./knowledgeBaseTypes";
import { deriveTenantScopeId } from "./knowledgeFileSecurity";
import {
  deleteKnowledgeDocument,
  ingestKnowledgeDocument,
  KnowledgeRepository,
  syncStructuredKnowledgeVectors,
} from "./knowledgePipeline";
import {
  InMemoryPrivateStorageAdapter,
  type PrivateKnowledgeStorage,
} from "./knowledgeStorage";
import {
  createCloudflareBgeM3EmbeddingAdapter,
  createGeminiEmbeddingAdapter,
  InMemoryKnowledgeVectorStore,
  type EmbeddingAdapter,
  type KnowledgeVectorIndex,
  type WorkersAiBindingLike,
} from "./knowledgeVectors";

export interface KnowledgeAdminAuditEntry {
  id: string;
  actorUid: string;
  action: "limits_updated";
  reason: string;
  detail: string;
  createdAt: string;
}

class SharedKnowledgeRuntimeState {
  readonly repo = new KnowledgeRepository();
  readonly storage: PrivateKnowledgeStorage = new InMemoryPrivateStorageAdapter();
  readonly vectorIndex: KnowledgeVectorIndex = new InMemoryKnowledgeVectorStore({
    ...OFFICIAL_EMBEDDING_PROFILES.bge_m3_v1,
    createdAt: "2026-12-24T00:00:00.000Z",
  });
  limits: KnowledgeLimitsConfig = { ...DEFAULT_KNOWLEDGE_LIMITS };
  readonly adminAudit: KnowledgeAdminAuditEntry[] = [];
}

let sharedKnowledgeState: SharedKnowledgeRuntimeState | null = null;

export function getSharedKnowledgeState(): SharedKnowledgeRuntimeState {
  if (!sharedKnowledgeState) {
    sharedKnowledgeState = new SharedKnowledgeRuntimeState();
  }
  return sharedKnowledgeState;
}

export interface KnowledgeHandlerDeps extends AdminAuthOptions {
  assistantStore?: AssistantDataStore;
  repo?: KnowledgeRepository;
  storage?: PrivateKnowledgeStorage;
  vectorIndex?: KnowledgeVectorIndex;
  embeddingAdapter?: EmbeddingAdapter;
  hasR2Binding?: boolean;
  hasVectorizeBinding?: boolean;
  publicChatAllowed?: boolean;
  limits?: KnowledgeLimitsConfig;
  aiBinding?: WorkersAiBindingLike | null;
}

function isKnowledgeControlBlocked(): { blocked: boolean; reason: string } {
  const cc = getSharedAiControlCenterStore();
  if (cc.isGlobalKillSwitchActive()) {
    return { blocked: true, reason: "Globalny wylacznik awaryjny AI jest aktywny." };
  }
  const profile = cc.getProfile("knowledge_embeddings");
  if (profile.updatedAt !== "" && !profile.enabled) {
    return {
      blocked: true,
      reason: "Modul Bazy wiedzy i embeddingow zostal wylaczony w centralnych ustawieniach systemowych.",
    };
  }
  return { blocked: false, reason: "" };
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

export function handleKnowledgeMethodNotAllowed(allowed: string): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obslugiwana.", requestId },
    { status: 405, headers: noIndexHeaders(requestId, { Allow: allowed }) }
  );
}

function resolveAssistantStore(
  deps: KnowledgeHandlerDeps | undefined,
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

function resolveEmbeddingAdapter(
  deps: KnowledgeHandlerDeps | undefined,
  env: Record<string, string | undefined>
): EmbeddingAdapter | null {
  if (deps?.embeddingAdapter) return deps.embeddingAdapter;
  if (deps?.aiBinding) {
    return createCloudflareBgeM3EmbeddingAdapter(deps.aiBinding);
  }
  const geminiKey = (env.GEMINI_API_KEY_PRIMARY || env.GEMINI_API_KEY || "").trim();
  if (geminiKey.length >= 10) {
    return createGeminiEmbeddingAdapter(geminiKey, { fetchImpl: deps?.fetchImpl });
  }
  return null;
}

function sanitizeFaqArray(raw: unknown): StructuredFaqEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: StructuredFaqEntry[] = [];
  const now = new Date().toISOString();
  for (let i = 0; i < Math.min(raw.length, 50); i++) {
    const item = raw[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const question = sanitizeSingleLine(obj.question, 300);
    const answer = typeof obj.answer === "string" ? obj.answer.replace(/\u0000/g, "").trim().slice(0, 1200) : "";
    if (!question || !answer) continue;
    const tags = Array.isArray(obj.tags)
      ? obj.tags
          .map((t) => sanitizeSingleLine(t, 32))
          .filter(Boolean)
          .slice(0, 8)
      : [];
    out.push({
      id: sanitizeSingleLine(obj.id, 48).replace(/[^a-zA-Z0-9_-]/g, "") || `faq_${i + 1}`,
      category: sanitizeSingleLine(obj.category, 60) || "Ogolne",
      tags,
      question,
      answer,
      order: Number.isInteger(obj.order) ? Number(obj.order) : i,
      status: obj.status === "disabled" ? "disabled" : "active",
      updatedAt: now,
    });
  }
  return out;
}

function sanitizeFactsArray(raw: unknown): StructuredCompanyFact[] {
  if (!Array.isArray(raw)) return [];
  const validCategories = new Set<StructuredCompanyFact["category"]>([
    "company",
    "hours",
    "products",
    "services",
    "terms",
    "service_area",
    "pricing",
  ]);
  const out: StructuredCompanyFact[] = [];
  const now = new Date().toISOString();
  for (let i = 0; i < Math.min(raw.length, 40); i++) {
    const item = raw[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const label = sanitizeSingleLine(obj.label, 120);
    const content = typeof obj.content === "string" ? obj.content.replace(/\u0000/g, "").trim().slice(0, 1500) : "";
    if (!label || !content) continue;
    const catRaw = sanitizeSingleLine(obj.category, 32) as StructuredCompanyFact["category"];
    out.push({
      id: sanitizeSingleLine(obj.id, 48).replace(/[^a-zA-Z0-9_-]/g, "") || `fact_${i + 1}`,
      category: validCategories.has(catRaw) ? catRaw : "company",
      label,
      content,
      updatedAt: now,
    });
  }
  return out;
}

async function resolveOwnerScope(
  req: Request,
  deps: KnowledgeHandlerDeps | undefined,
  env: Record<string, string | undefined>,
  nowMs: number
) {
  const auth = await resolveAssistantStudioActor(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return { ok: false as const, status: auth.status, code: auth.code, error: auth.error };
  }

  const store = resolveAssistantStore(deps, auth.projectId, auth.token);
  const rawAccess = await store.getAccess(auth.user.uid);
  const rbacEffective =
    auth.rbacStudioAuthorized && (!rawAccess || rawAccess.status === "not_granted")
      ? {
          ...(rawAccess ?? buildDefaultNotGrantedAccess(auth.user.uid, auth.user.email)),
          status: "active" as const,
        }
      : rawAccess && (rawAccess.status === "suspended" || rawAccess.status === "revoked")
        ? rawAccess
        : rawAccess?.status === "active"
          ? rawAccess
          : {
              ...(rawAccess ?? buildDefaultNotGrantedAccess(auth.user.uid, auth.user.email)),
              status: "active" as const,
            };
  const effective = auth.isAdmin
    ? buildImplicitAdminAccess(auth.user.uid, auth.user.email, rawAccess)
    : rbacEffective;

  if (!auth.isAdmin && effective.status !== "active") {
    return {
      ok: false as const,
      status: 403,
      code: effective.status === "suspended" ? "ACCESS_SUSPENDED" : effective.status === "revoked" ? "ACCESS_REVOKED" : "ACCESS_DENIED",
      error: "Brak aktywnego dostępu do modułu Asystenci AI.",
    };
  }

  const profile = await store.getProfile(auth.user.uid);
  if (!profile) {
    return {
      ok: false as const,
      status: 404,
      code: "ASSISTANT_NOT_FOUND",
      error: "Najpierw utworz profil asystenta w Studio Kreatora.",
    };
  }

  const tenantScope = await deriveTenantScopeId({
    ownerUid: auth.user.uid,
    assistantId: profile.assistantId,
    hmacSecret: env.KNOWLEDGE_TENANT_HMAC_SECRET,
  });

  return {
    ok: true as const,
    uid: auth.user.uid,
    isAdmin: auth.isAdmin,
    assistantId: profile.assistantId,
    tenantScope,
  };
}

// ============================================================================
// 1. GET / POST /api/ai-assistants/knowledge
// ============================================================================

export async function handleKnowledgeGet(
  req: Request,
  deps?: KnowledgeHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const ip = getTrustedCloudflareIp(req);

  const rl = checkRateLimit(`kb-get:${ip}`, 60, 10 * 60_000, nowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Zbyt wiele zapytan.", requestId },
      { status: 429, headers: noIndexHeaders(requestId) }
    );
  }

  let scope: Awaited<ReturnType<typeof resolveOwnerScope>>;
  try {
    scope = await resolveOwnerScope(req, deps, env, nowMs);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Nie udalo sie zweryfikowac dostepu do bazy wiedzy.", requestId },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }
  if (!scope.ok) {
    return NextResponse.json(
      { ok: false, code: scope.code, error: scope.error, requestId },
      { status: scope.status, headers: noIndexHeaders(requestId) }
    );
  }

  const shared = getSharedKnowledgeState();
  const repo = deps?.repo ?? shared.repo;
  const limits = deps?.limits ?? shared.limits;
  const flags = readKnowledgeFeatureFlags(env);
  const embeddingAdapter = resolveEmbeddingAdapter(deps, env);

  const gates = evaluateKnowledgeReleaseGates({
    flags,
    hasR2Binding: deps?.hasR2Binding ?? Boolean(env.R2_KNOWLEDGE_BOUND === "true"),
    hasVectorizeBinding:
      deps?.hasVectorizeBinding ?? Boolean(env.VECTORIZE_KNOWLEDGE_BOUND === "true"),
    hasEmbeddingProvider: Boolean(embeddingAdapter?.isConfigured),
    publicChatAllowed: deps?.publicChatAllowed ?? false,
  });

  const documents = repo.listDocuments(scope.tenantScope, scope.assistantId).map((d) => ({
    documentId: d.documentId,
    title: d.title,
    originalFileName: d.originalFileName,
    fileType: d.fileType,
    sizeBytes: d.sizeBytes,
    status: d.status,
    enabled: d.enabled,
    version: d.version,
    activeVersion: d.activeVersion,
    pageCount: d.pageCount,
    chunkCount: d.chunkCount,
    requiresOcr: d.requiresOcr,
    malwareScanStatus: d.malwareScanStatus,
    languageHint: d.languageHint,
    errorCode: d.errorCode,
    errorMessage: d.errorMessage,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    indexedAt: d.indexedAt,
    usage: d.usage,
  }));

  const stats = repo.getOverviewStats(scope.tenantScope, scope.assistantId, limits);
  const faqs = repo.getStructuredFaq(scope.tenantScope, scope.assistantId);
  const facts = repo.getStructuredFacts(scope.tenantScope, scope.assistantId);

  return NextResponse.json(
    {
      ok: true,
      flags,
      limits,
      gates,
      stats,
      documents,
      faqs,
      facts,
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

export async function handleKnowledgeStructuredPost(
  req: Request,
  deps?: KnowledgeHandlerDeps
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

  let scope: Awaited<ReturnType<typeof resolveOwnerScope>>;
  try {
    scope = await resolveOwnerScope(req, deps, env, nowMs);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Blad autoryzacji.", requestId },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }
  if (!scope.ok) {
    return NextResponse.json(
      { ok: false, code: scope.code, error: scope.error, requestId },
      { status: scope.status, headers: noIndexHeaders(requestId) }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany naglowek Content-Type: application/json.", requestId },
      { status: 415, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 64 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  for (const forbidden of ["ownerUid", "tenantScope", "assistantId"]) {
    if (parsed.data[forbidden] !== undefined && parsed.data[forbidden] !== null) {
      return NextResponse.json(
        {
          ok: false,
          code: "FORBIDDEN_OVERRIDE",
          error: `Pole "${forbidden}" jest ustalane wylacznie po stronie serwera.`,
          requestId,
        },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
  }

  const flags = readKnowledgeFeatureFlags(env);
  if (!flags.AI_KNOWLEDGE_BASE_ENABLED) {
    return NextResponse.json(
      {
        ok: false,
        code: "KB_DISABLED",
        error: "Modul Bazy wiedzy (AI_KNOWLEDGE_BASE_ENABLED) jest obecnie wylaczony.",
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }
  const kbControlBlock = isKnowledgeControlBlocked();
  if (kbControlBlock.blocked) {
    return NextResponse.json(
      {
        ok: false,
        code: "AI_CONTROL_BLOCKED",
        error: kbControlBlock.reason,
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }

  const faqs = sanitizeFaqArray(parsed.data.faqs);
  const facts = sanitizeFactsArray(parsed.data.facts);
  const shared = getSharedKnowledgeState();
  const repo = deps?.repo ?? shared.repo;
  const vectorIndex = deps?.vectorIndex ?? shared.vectorIndex;
  const embeddingAdapter = resolveEmbeddingAdapter(deps, env);

  if (flags.AI_DOCUMENT_PROCESSING_ENABLED && embeddingAdapter?.isConfigured) {
    const synced = await syncStructuredKnowledgeVectors({
      repo,
      vectorIndex,
      embeddingAdapter,
      ownerUid: scope.uid,
      assistantId: scope.assistantId,
      tenantScope: scope.tenantScope,
      faqs,
      facts,
    });
    return NextResponse.json(
      { ok: true, faqs, facts, indexedChunks: synced.chunkCount, requestId },
      { status: 200, headers: noIndexHeaders(requestId) }
    );
  }

  repo.setStructuredData(scope.tenantScope, scope.assistantId, scope.uid, faqs, facts);
  return NextResponse.json(
    { ok: true, faqs, facts, indexedChunks: 0, requestId },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

// ============================================================================
// 2. POST /api/ai-assistants/knowledge/upload
// ============================================================================

export async function handleKnowledgeUploadPost(
  req: Request,
  deps?: KnowledgeHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const ip = getTrustedCloudflareIp(req);

  const rl = checkRateLimit(`kb-upload:${ip}`, 15, 10 * 60_000, nowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Zbyt wiele prob przeslania plikow. Odczekaj chwile.", requestId },
      { status: 429, headers: noIndexHeaders(requestId) }
    );
  }

  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, error: "Niezaufane zrodlo zadania (Origin).", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }

  let scope: Awaited<ReturnType<typeof resolveOwnerScope>>;
  try {
    scope = await resolveOwnerScope(req, deps, env, nowMs);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Blad autoryzacji.", requestId },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }
  if (!scope.ok) {
    return NextResponse.json(
      { ok: false, code: scope.code, error: scope.error, requestId },
      { status: scope.status, headers: noIndexHeaders(requestId) }
    );
  }

  const flags = readKnowledgeFeatureFlags(env);
  if (!flags.AI_KNOWLEDGE_BASE_ENABLED || !flags.AI_DOCUMENT_UPLOAD_ENABLED) {
    return NextResponse.json(
      {
        ok: false,
        code: "UPLOAD_DISABLED",
        error:
          "Przesylanie dokumentow jest zablokowane (flagi AI_KNOWLEDGE_BASE_ENABLED / AI_DOCUMENT_UPLOAD_ENABLED sa wylaczone).",
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }
  const kbControlBlock = isKnowledgeControlBlocked();
  if (kbControlBlock.blocked) {
    return NextResponse.json(
      {
        ok: false,
        code: "AI_CONTROL_BLOCKED",
        error: kbControlBlock.reason,
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }

  const shared = getSharedKnowledgeState();
  const limits = deps?.limits ?? shared.limits;
  const repo = deps?.repo ?? shared.repo;
  const storage = deps?.storage ?? shared.storage;
  const vectorIndex = deps?.vectorIndex ?? shared.vectorIndex;
  const embeddingAdapter = resolveEmbeddingAdapter(deps, env);

  if (!embeddingAdapter || !embeddingAdapter.isConfigured) {
    return NextResponse.json(
      {
        ok: false,
        code: "EMBEDDING_PROVIDER_MISSING",
        error: "Brak aktywnego providera embeddingow po stronie serwera.",
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }

  const contentType = req.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return NextResponse.json(
      { ok: false, error: "Wymagane przeslanie pliku jako multipart/form-data.", requestId },
      { status: 415, headers: noIndexHeaders(requestId) }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Nie udalo sie odczytac formularza pliku.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  for (const forbidden of ["ownerUid", "tenantScope", "assistantId"]) {
    if (formData.has(forbidden)) {
      return NextResponse.json(
        {
          ok: false,
          code: "FORBIDDEN_OVERRIDE",
          error: `Pole "${forbidden}" nie moze byc przekazywane przez klienta.`,
          requestId,
        },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
  }

  const fileEntry = formData.get("file");
  if (!fileEntry || typeof fileEntry === "string") {
    return NextResponse.json(
      { ok: false, error: "Brak pliku w polu 'file'.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  if (fileEntry.size > limits.maxFileBytes) {
    return NextResponse.json(
      {
        ok: false,
        code: "FILE_TOO_LARGE",
        error: `Plik przekracza maksymalny dozwolony rozmiar (${Math.round(limits.maxFileBytes / (1024 * 1024))} MB).`,
        requestId,
      },
      { status: 413, headers: noIndexHeaders(requestId) }
    );
  }

  const bytes = new Uint8Array(await fileEntry.arrayBuffer());
  const titleRaw = formData.get("title");
  const title = typeof titleRaw === "string" ? sanitizeSingleLine(titleRaw, 140) : undefined;
  const replaceIdRaw = formData.get("existingDocumentId");
  const existingDocumentId =
    typeof replaceIdRaw === "string" ? sanitizeSingleLine(replaceIdRaw, 64) || undefined : undefined;

  const outcome = await ingestKnowledgeDocument({
    repo,
    storage,
    vectorIndex,
    embeddingAdapter,
    ownerUid: scope.uid,
    assistantId: scope.assistantId,
    tenantScope: scope.tenantScope,
    fileName: fileEntry.name || "dokument.txt",
    declaredMimeType: fileEntry.type,
    title,
    bytes,
    existingDocumentId,
    limits,
  });

  if (!outcome.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: outcome.errorCode ?? "INGEST_FAILED",
        error: outcome.errorMessage ?? "Nie udalo sie przetworzyc dokumentu.",
        document: outcome.document,
        requestId,
      },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      deduplicated: Boolean(outcome.deduplicated),
      document: outcome.document,
      requestId,
    },
    { status: outcome.deduplicated ? 200 : 201, headers: noIndexHeaders(requestId) }
  );
}

// ============================================================================
// 3. PATCH / DELETE /api/ai-assistants/knowledge/[documentId]
// ============================================================================

export async function handleKnowledgeDocumentPatch(
  req: Request,
  documentId: string,
  deps?: KnowledgeHandlerDeps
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

  let scope: Awaited<ReturnType<typeof resolveOwnerScope>>;
  try {
    scope = await resolveOwnerScope(req, deps, env, nowMs);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Blad autoryzacji.", requestId },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }
  if (!scope.ok) {
    return NextResponse.json(
      { ok: false, code: scope.code, error: scope.error, requestId },
      { status: scope.status, headers: noIndexHeaders(requestId) }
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

  const cleanDocId = sanitizeSingleLine(documentId, 64);
  const shared = getSharedKnowledgeState();
  const repo = deps?.repo ?? shared.repo;
  const doc = repo.getDocument(scope.tenantScope, scope.assistantId, cleanDocId);
  if (!doc || doc.status === "deleted") {
    return NextResponse.json(
      { ok: false, code: "DOCUMENT_NOT_FOUND", error: "Dokument nie istnieje.", requestId },
      { status: 404, headers: noIndexHeaders(requestId) }
    );
  }

  const nowIso = new Date(nowMs).toISOString();
  const nextDoc = { ...doc, updatedAt: nowIso };
  const action = sanitizeSingleLine(parsed.data.action, 24);

  if (action === "rename") {
    const title = sanitizeSingleLine(parsed.data.title, 140);
    if (!title) {
      return NextResponse.json(
        { ok: false, error: "Nazwa dokumentu nie moze byc pusta.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    nextDoc.title = title;
    repo.saveDocument(nextDoc);
    repo.logEvent({
      actorUid: scope.uid,
      assistantId: scope.assistantId,
      tenantScope: scope.tenantScope,
      documentId: cleanDocId,
      action: "document_renamed",
      status: "ok",
      detail: "Zmieniono nazwe wyswietlana dokumentu.",
    });
  } else if (action === "toggle") {
    const enabled = parsed.data.enabled === true;
    nextDoc.enabled = enabled;
    if (doc.activeVersion !== null) {
      nextDoc.status = enabled ? "ready" : "disabled";
    }
    repo.saveDocument(nextDoc);
    repo.logEvent({
      actorUid: scope.uid,
      assistantId: scope.assistantId,
      tenantScope: scope.tenantScope,
      documentId: cleanDocId,
      action: "document_toggled",
      status: "ok",
      detail: enabled ? "Wlaczono dokument w bazie wiedzy." : "Wylaczono dokument w bazie wiedzy.",
    });
  } else if (action === "reprocess") {
    const kbControlBlock = isKnowledgeControlBlocked();
    if (kbControlBlock.blocked) {
      return NextResponse.json(
        {
          ok: false,
          code: "AI_CONTROL_BLOCKED",
          error: kbControlBlock.reason,
          requestId,
        },
        { status: 503, headers: noIndexHeaders(requestId) }
      );
    }
    const storage = deps?.storage ?? shared.storage;
    const vectorIndex = deps?.vectorIndex ?? shared.vectorIndex;
    const embeddingAdapter = resolveEmbeddingAdapter(deps, env);
    if (!doc.storageKey || !embeddingAdapter?.isConfigured) {
      return NextResponse.json(
        {
          ok: false,
          code: "REPROCESS_UNAVAILABLE",
          error: "Brak pliku zrodlowego lub aktywnego providera embeddingow do ponownego przetworzenia.",
          requestId,
        },
        { status: 503, headers: noIndexHeaders(requestId) }
      );
    }
    const stored = await storage.getObject({
      key: doc.storageKey,
      expectedPrefix: `knowledge/${scope.tenantScope}/${scope.assistantId}/`,
    });
    if (!stored) {
      return NextResponse.json(
        { ok: false, error: "Plik zrodlowy nie zostal odnaleziony w prywatnym storage.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }
    const out = await ingestKnowledgeDocument({
      repo,
      storage,
      vectorIndex,
      embeddingAdapter,
      ownerUid: scope.uid,
      assistantId: scope.assistantId,
      tenantScope: scope.tenantScope,
      fileName: doc.originalFileName,
      title: doc.title,
      bytes: stored.bytes,
      existingDocumentId: doc.documentId,
      limits: deps?.limits ?? shared.limits,
    });
    if (!out.ok) {
      return NextResponse.json(
        { ok: false, code: out.errorCode, error: out.errorMessage, document: out.document, requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json({ ok: true, document: out.document, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  } else {
    return NextResponse.json(
      { ok: false, error: "Nieznana akcja dokumentu.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  return NextResponse.json({ ok: true, document: nextDoc, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
}

export async function handleKnowledgeDocumentDelete(
  req: Request,
  documentId: string,
  deps?: KnowledgeHandlerDeps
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

  let scope: Awaited<ReturnType<typeof resolveOwnerScope>>;
  try {
    scope = await resolveOwnerScope(req, deps, env, nowMs);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Blad autoryzacji.", requestId },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }
  if (!scope.ok) {
    return NextResponse.json(
      { ok: false, code: scope.code, error: scope.error, requestId },
      { status: scope.status, headers: noIndexHeaders(requestId) }
    );
  }

  const shared = getSharedKnowledgeState();
  const repo = deps?.repo ?? shared.repo;
  const storage = deps?.storage ?? shared.storage;
  const vectorIndex = deps?.vectorIndex ?? shared.vectorIndex;

  const result = await deleteKnowledgeDocument({
    repo,
    storage,
    vectorIndex,
    ownerUid: scope.uid,
    assistantId: scope.assistantId,
    tenantScope: scope.tenantScope,
    documentId: sanitizeSingleLine(documentId, 64),
  });

  return NextResponse.json(
    { ok: result.ok, alreadyDeleted: Boolean(result.alreadyDeleted), requestId },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

// ============================================================================
// 4. GET / POST /api/admin/knowledge-config
// ============================================================================

export async function handleAdminKnowledgeConfigGet(
  req: Request,
  deps?: KnowledgeHandlerDeps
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

  const shared = getSharedKnowledgeState();
  const flags = readKnowledgeFeatureFlags(env);
  const embeddingAdapter = resolveEmbeddingAdapter(deps, env);
  const hasR2Binding = deps?.hasR2Binding ?? Boolean(env.R2_KNOWLEDGE_BOUND === "true");
  const hasVectorizeBinding =
    deps?.hasVectorizeBinding ?? Boolean(env.VECTORIZE_KNOWLEDGE_BOUND === "true");

  const gates = evaluateKnowledgeReleaseGates({
    flags,
    hasR2Binding,
    hasVectorizeBinding,
    hasEmbeddingProvider: Boolean(embeddingAdapter?.isConfigured),
    publicChatAllowed: deps?.publicChatAllowed ?? false,
  });

  return NextResponse.json(
    {
      ok: true,
      flags,
      limits: deps?.limits ?? shared.limits,
      bindings: {
        r2Bound: hasR2Binding,
        vectorizeBound: hasVectorizeBinding,
        workersAiBound: Boolean(deps?.aiBinding),
        geminiKeyConfigured: Boolean(env.GEMINI_API_KEY_PRIMARY || env.GEMINI_API_KEY),
        malwareScannerAvailable: false,
        ocrAvailable: false,
      },
      embeddingProfiles: OFFICIAL_EMBEDDING_PROFILES,
      gates,
      audit: shared.adminAudit.slice(-30).reverse(),
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

export async function handleAdminKnowledgeConfigPost(
  req: Request,
  deps?: KnowledgeHandlerDeps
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

  const reason = sanitizeSingleLine(parsed.data.reason, 200);
  if (reason.length < 3) {
    return NextResponse.json(
      { ok: false, error: "Podaj powod zmiany konfiguracji (min. 3 znaki).", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const maxFileBytes = Number(parsed.data.maxFileBytes);
  const maxFilesPerAssistant = Number(parsed.data.maxFilesPerAssistant);
  const maxTotalBytesPerAssistant = Number(parsed.data.maxTotalBytesPerAssistant);
  const topKDefault = Number(parsed.data.topKDefault);

  if (
    !Number.isInteger(maxFileBytes) ||
    maxFileBytes < 100 * 1024 ||
    maxFileBytes > 25 * 1024 * 1024 ||
    !Number.isInteger(maxFilesPerAssistant) ||
    maxFilesPerAssistant < 1 ||
    maxFilesPerAssistant > 200 ||
    !Number.isInteger(maxTotalBytesPerAssistant) ||
    maxTotalBytesPerAssistant < 1024 * 1024 ||
    maxTotalBytesPerAssistant > 250 * 1024 * 1024 ||
    !Number.isInteger(topKDefault) ||
    topKDefault < 1 ||
    topKDefault > 12
  ) {
    return NextResponse.json(
      { ok: false, error: "Nieprawidlowe wartosci limitow bazy wiedzy.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const shared = getSharedKnowledgeState();
  shared.limits = {
    ...shared.limits,
    maxFileBytes,
    maxFilesPerAssistant,
    maxTotalBytesPerAssistant,
    maxTotalBytesPerUser: maxTotalBytesPerAssistant,
    topKDefault,
  };
  shared.adminAudit.push({
    id: `kbadm_${nowMs.toString(36)}_${requestId.slice(0, 6)}`,
    actorUid: auth.principal.uid,
    action: "limits_updated",
    reason,
    detail: `maxFile=${maxFileBytes},maxFiles=${maxFilesPerAssistant},maxTotal=${maxTotalBytesPerAssistant},topK=${topKDefault}`,
    createdAt: new Date(nowMs).toISOString(),
  });

  return NextResponse.json(
    { ok: true, limits: shared.limits, requestId },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}
