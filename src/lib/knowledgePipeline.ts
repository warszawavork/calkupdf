/**
 * Phase 22 Knowledge Base Pipeline & Repository.
 *
 * Orchestrates the full idempotent document lifecycle:
 *   UPLOAD -> QUARANTINE -> VALIDATE -> EXTRACT -> NORMALIZE -> CHUNK -> EMBED -> INDEX -> READY
 *
 * Guarantees:
 * - Atomic version swap (never mixes old and new vectors; old version removed only after new succeeds).
 * - Clean rollback on embedding/indexing failure (no orphan active chunks or mixed vectors).
 * - Idempotent deletion: deleting -> disable -> delete vectors -> delete chunks -> delete R2 -> deleted
 *   + audit event containing zero document contents.
 * - Strict tenantScope enforcement across all repository operations.
 * - Deduplication by SHA-256 contentHash.
 */

import type {
  KnowledgeAuditEvent,
  KnowledgeChunkRecord,
  KnowledgeDocumentRecord,
  KnowledgeLimitsConfig,
  KnowledgeOverviewStats,
  StructuredCompanyFact,
  StructuredFaqEntry,
} from "./knowledgeBaseTypes";
import {
  DEFAULT_KNOWLEDGE_LIMITS,
  KNOWLEDGE_PIPELINE_VERSION,
} from "./knowledgeBaseTypes";
import {
  buildPrivateKnowledgeStorageKey,
  sanitizeOriginalFileName,
  validateKnowledgeFileUpload,
} from "./knowledgeFileSecurity";
import {
  buildChunksFromStructuredData,
  chunkExtractedDocument,
  estimateTextTokens,
  extractKnowledgeDocument,
} from "./knowledgeIngestion";
import type { PrivateKnowledgeStorage } from "./knowledgeStorage";
import type {
  EmbeddingAdapter,
  KnowledgeVectorIndex,
  VectorRecord,
} from "./knowledgeVectors";
import {
  hybridRetrieveKnowledge,
  InMemoryKnowledgeVectorStore,
  type HybridRetrievalResult,
  type RerankerAdapter,
} from "./knowledgeVectors";

function newId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${prefix}_${hex}`;
}

export class KnowledgeRepository {
  private readonly documents = new Map<string, KnowledgeDocumentRecord>();
  private readonly chunks = new Map<string, KnowledgeChunkRecord>();
  private readonly faqs = new Map<string, StructuredFaqEntry[]>();
  private readonly facts = new Map<string, StructuredCompanyFact[]>();
  private readonly auditLog: KnowledgeAuditEvent[] = [];

  private scopeKey(tenantScope: string, assistantId: string): string {
    return `${tenantScope}::${assistantId}`;
  }

  private recordAudit(event: Omit<KnowledgeAuditEvent, "eventId" | "createdAt">): void {
    this.auditLog.push({
      ...event,
      eventId: newId("kaud"),
      createdAt: new Date().toISOString(),
    });
    if (this.auditLog.length > 500) {
      this.auditLog.shift();
    }
  }

  listDocuments(tenantScope: string, assistantId: string): KnowledgeDocumentRecord[] {
    return Array.from(this.documents.values())
      .filter(
        (d) =>
          d.tenantScope === tenantScope &&
          d.assistantId === assistantId &&
          d.status !== "deleted"
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  countDocuments(): number {
    let total = 0;
    for (const doc of this.documents.values()) {
      if (doc.status !== "deleted") total += 1;
    }
    return total;
  }

  getDocument(tenantScope: string, assistantId: string, documentId: string): KnowledgeDocumentRecord | null {
    const doc = this.documents.get(documentId);
    if (!doc) return null;
    if (doc.tenantScope !== tenantScope || doc.assistantId !== assistantId) return null;
    return doc;
  }

  findDocumentByHash(
    tenantScope: string,
    assistantId: string,
    contentHash: string
  ): KnowledgeDocumentRecord | null {
    for (const doc of this.documents.values()) {
      if (
        doc.tenantScope === tenantScope &&
        doc.assistantId === assistantId &&
        doc.status !== "deleted" &&
        doc.status !== "rejected" &&
        doc.contentHash === contentHash
      ) {
        return doc;
      }
    }
    return null;
  }

  saveDocument(doc: KnowledgeDocumentRecord): void {
    this.documents.set(doc.documentId, { ...doc, usage: { ...doc.usage } });
  }

  getActiveChunksMap(tenantScope: string, assistantId: string): Map<string, KnowledgeChunkRecord> {
    const map = new Map<string, KnowledgeChunkRecord>();
    for (const [id, chunk] of this.chunks.entries()) {
      if (
        chunk.tenantScope === tenantScope &&
        chunk.assistantId === assistantId &&
        chunk.status === "active"
      ) {
        map.set(id, chunk);
      }
    }
    return map;
  }

  getChunksForDocument(
    tenantScope: string,
    assistantId: string,
    documentId: string,
    version?: number
  ): KnowledgeChunkRecord[] {
    return Array.from(this.chunks.values()).filter(
      (c) =>
        c.tenantScope === tenantScope &&
        c.assistantId === assistantId &&
        c.documentId === documentId &&
        (version === undefined || c.version === version)
    );
  }

  saveChunks(chunks: KnowledgeChunkRecord[]): void {
    for (const c of chunks) {
      this.chunks.set(c.chunkId, { ...c });
    }
  }

  deleteChunksForDocument(
    tenantScope: string,
    assistantId: string,
    documentId: string,
    version?: number
  ): string[] {
    const removed: string[] = [];
    for (const [id, c] of this.chunks.entries()) {
      if (
        c.tenantScope === tenantScope &&
        c.assistantId === assistantId &&
        c.documentId === documentId &&
        (version === undefined || c.version === version)
      ) {
        this.chunks.delete(id);
        removed.push(id);
      }
    }
    return removed;
  }

  activateDocumentVersionChunks(
    tenantScope: string,
    assistantId: string,
    documentId: string,
    newVersion: number
  ): void {
    for (const [id, c] of this.chunks.entries()) {
      if (
        c.tenantScope !== tenantScope ||
        c.assistantId !== assistantId ||
        c.documentId !== documentId
      ) {
        continue;
      }
      if (c.version === newVersion) {
        this.chunks.set(id, { ...c, status: "active" });
      } else {
        this.chunks.delete(id);
      }
    }
  }

  getStructuredFaq(tenantScope: string, assistantId: string): StructuredFaqEntry[] {
    return [...(this.faqs.get(this.scopeKey(tenantScope, assistantId)) ?? [])];
  }

  getStructuredFacts(tenantScope: string, assistantId: string): StructuredCompanyFact[] {
    return [...(this.facts.get(this.scopeKey(tenantScope, assistantId)) ?? [])];
  }

  setStructuredData(
    tenantScope: string,
    assistantId: string,
    actorUid: string,
    faqs: StructuredFaqEntry[],
    facts: StructuredCompanyFact[]
  ): void {
    const k = this.scopeKey(tenantScope, assistantId);
    this.faqs.set(k, faqs.map((f) => ({ ...f, tags: [...f.tags] })));
    this.facts.set(k, facts.map((f) => ({ ...f })));
    this.recordAudit({
      actorUid,
      assistantId,
      tenantScope,
      documentId: null,
      action: "faq_updated",
      status: "ok",
      detail: `Zaktualizowano FAQ (${faqs.length}) i fakty firmowe (${facts.length}).`,
    });
  }

  getOverviewStats(
    tenantScope: string,
    assistantId: string,
    limits: KnowledgeLimitsConfig = DEFAULT_KNOWLEDGE_LIMITS
  ): KnowledgeOverviewStats {
    const docs = this.listDocuments(tenantScope, assistantId);
    let readyDocuments = 0;
    let pendingDocuments = 0;
    let failedDocuments = 0;
    let disabledDocuments = 0;
    let usedBytes = 0;
    let lastUpdatedAt: string | null = null;

    for (const d of docs) {
      usedBytes += d.sizeBytes;
      if (!lastUpdatedAt || d.updatedAt > lastUpdatedAt) {
        lastUpdatedAt = d.updatedAt;
      }
      if (!d.enabled || d.status === "disabled") {
        disabledDocuments++;
      } else if (d.status === "ready") {
        readyDocuments++;
      } else if (d.status === "failed" || d.status === "rejected") {
        failedDocuments++;
      } else {
        pendingDocuments++;
      }
    }

    const totalChunks = this.getActiveChunksMap(tenantScope, assistantId).size;

    return {
      totalDocuments: docs.length,
      readyDocuments,
      pendingDocuments,
      failedDocuments,
      disabledDocuments,
      totalChunks,
      usedBytes,
      maxTotalBytes: limits.maxTotalBytesPerAssistant,
      maxFiles: limits.maxFilesPerAssistant,
      lastUpdatedAt,
      malwareScanAvailable: false,
    };
  }

  listAuditEvents(tenantScope?: string, assistantId?: string, limit = 50): KnowledgeAuditEvent[] {
    return this.auditLog
      .filter((e) => {
        if (tenantScope && e.tenantScope !== tenantScope) return false;
        if (assistantId && e.assistantId !== assistantId) return false;
        return true;
      })
      .slice(-limit)
      .reverse();
  }

  logEvent(event: Omit<KnowledgeAuditEvent, "eventId" | "createdAt">): void {
    this.recordAudit(event);
  }
}

export interface IngestDocumentOutcome {
  ok: boolean;
  deduplicated?: boolean;
  document: KnowledgeDocumentRecord | null;
  errorCode?: string;
  errorMessage?: string;
}

/**
 * Full idempotent ingestion & atomic version-swap pipeline.
 * Supports creating a brand-new document OR replacing an existing documentId with version + 1.
 */
export async function ingestKnowledgeDocument(params: {
  repo: KnowledgeRepository;
  storage: PrivateKnowledgeStorage;
  vectorIndex: KnowledgeVectorIndex;
  embeddingAdapter: EmbeddingAdapter;
  ownerUid: string;
  assistantId: string;
  tenantScope: string;
  fileName: string;
  declaredMimeType?: string;
  title?: string;
  bytes: Uint8Array;
  existingDocumentId?: string;
  limits?: KnowledgeLimitsConfig;
}): Promise<IngestDocumentOutcome> {
  const limits = params.limits ?? DEFAULT_KNOWLEDGE_LIMITS;
  const now = new Date().toISOString();
  const safeName = sanitizeOriginalFileName(params.fileName);
  const scopePrefix = `knowledge/${params.tenantScope}/${params.assistantId}/`;

  // Quota enforcement before storing anything
  const currentDocs = params.repo.listDocuments(params.tenantScope, params.assistantId);
  const existingDoc = params.existingDocumentId
    ? params.repo.getDocument(params.tenantScope, params.assistantId, params.existingDocumentId)
    : null;

  if (!existingDoc && currentDocs.length >= limits.maxFilesPerAssistant) {
    return {
      ok: false,
      document: null,
      errorCode: "MAX_FILES_EXCEEDED",
      errorMessage: `Osiagnieto limit plikow dla tego asystenta (${limits.maxFilesPerAssistant}).`,
    };
  }

  const usedBytes = currentDocs
    .filter((d) => !existingDoc || d.documentId !== existingDoc.documentId)
    .reduce((sum, d) => sum + d.sizeBytes, 0);
  if (usedBytes + params.bytes.byteLength > limits.maxTotalBytesPerAssistant) {
    return {
      ok: false,
      document: null,
      errorCode: "MAX_STORAGE_EXCEEDED",
      errorMessage: "Przekroczono limit pojemnosci bazy wiedzy dla tego asystenta.",
    };
  }

  // 1. Validate file security, magic bytes, zip bombs, encryption, UTF-8
  const validation = await validateKnowledgeFileUpload({
    fileName: safeName,
    declaredMimeType: params.declaredMimeType,
    bytes: params.bytes,
    limits,
  });

  if (!validation.ok || !validation.fileType || !validation.contentHash || !validation.canonicalMime) {
    params.repo.logEvent({
      actorUid: params.ownerUid,
      assistantId: params.assistantId,
      tenantScope: params.tenantScope,
      documentId: existingDoc?.documentId ?? null,
      action: "document_rejected",
      status: "error",
      detail: `Odrzucono plik (${validation.errorCode ?? "VALIDATION_FAILED"}).`,
    });
    return {
      ok: false,
      document: null,
      errorCode: validation.errorCode ?? "VALIDATION_FAILED",
      errorMessage: validation.errorMessage ?? "Plik nie przeszedl walidacji bezpieczenstwa.",
    };
  }

  // 2. Deduplication by SHA-256 contentHash (when uploading a new doc)
  if (!existingDoc) {
    const duplicate = params.repo.findDocumentByHash(
      params.tenantScope,
      params.assistantId,
      validation.contentHash
    );
    if (duplicate) {
      return {
        ok: true,
        deduplicated: true,
        document: duplicate,
      };
    }
  }

  const documentId = existingDoc?.documentId ?? newId("kdoc");
  const nextVersion = existingDoc ? existingDoc.version + 1 : 1;
  const previousVersion = existingDoc?.activeVersion ?? null;
  const title = (params.title ?? existingDoc?.title ?? safeName.replace(/\.[^.]+$/, "")).trim().slice(0, 140) || safeName;
  const storageKey = buildPrivateKnowledgeStorageKey({
    tenantScope: params.tenantScope,
    assistantId: params.assistantId,
    documentId,
    version: nextVersion,
  });

  const docRecord: KnowledgeDocumentRecord = {
    documentId,
    assistantId: params.assistantId,
    tenantScope: params.tenantScope,
    ownerUid: params.ownerUid,
    title,
    originalFileName: validation.sanitizedFileName ?? safeName,
    fileType: validation.fileType,
    mimeType: validation.canonicalMime,
    sizeBytes: params.bytes.byteLength,
    contentHash: validation.contentHash,
    storageKey,
    status: "quarantined",
    enabled: existingDoc ? existingDoc.enabled : true,
    version: nextVersion,
    activeVersion: previousVersion,
    pipelineVersion: KNOWLEDGE_PIPELINE_VERSION,
    embeddingProfileVersion: params.embeddingAdapter.profile.embeddingProfileVersion,
    pageCount: null,
    chunkCount: existingDoc?.chunkCount ?? 0,
    extractedCharCount: existingDoc?.extractedCharCount ?? 0,
    requiresOcr: false,
    malwareScanStatus: validation.malwareScanStatus,
    errorCode: null,
    errorMessage: null,
    languageHint: existingDoc?.languageHint ?? "unknown",
    usage: {
      processedChars: 0,
      estimatedTokens: 0,
      chunkCount: 0,
      embeddingRequests: 0,
      embeddingProvider: params.embeddingAdapter.profile.embeddingProvider,
      embeddingModel: params.embeddingAdapter.profile.embeddingModel,
      embeddingTokens: null,
      embeddingCostUsd: null,
      searchRequests: existingDoc?.usage.searchRequests ?? 0,
      usageSource: "no_data",
    },
    createdAt: existingDoc?.createdAt ?? now,
    updatedAt: now,
    indexedAt: existingDoc?.indexedAt ?? null,
    deletedAt: null,
  };

  // Preserve previous active record state in case of rollback on version update
  const prevSnapshot = existingDoc ? { ...existingDoc, usage: { ...existingDoc.usage } } : null;

  // 3. Upload original into private tenant-scoped storage
  await params.storage.putObject({
    key: storageKey,
    expectedPrefix: scopePrefix,
    bytes: params.bytes,
    contentType: validation.canonicalMime,
    customMetadata: {
      tenantScope: params.tenantScope,
      assistantId: params.assistantId,
      documentId,
      version: String(nextVersion),
    },
  });

  if (!prevSnapshot) {
    params.repo.saveDocument(docRecord);
  }

  params.repo.logEvent({
    actorUid: params.ownerUid,
    assistantId: params.assistantId,
    tenantScope: params.tenantScope,
    documentId,
    action: "document_uploaded",
    status: "ok",
    detail: `Przeslano dokument v${nextVersion} (${validation.fileType}, ${params.bytes.byteLength} B).`,
  });

  // 4. Extract text & normalize
  const extraction = await extractKnowledgeDocument({
    fileType: validation.fileType,
    bytes: params.bytes,
    limits,
  });

  if (!extraction.ok) {
    // Cleanup newly uploaded staged object on failed extraction if rolling back
    await params.storage.deleteObject({ key: storageKey, expectedPrefix: scopePrefix });

    if (prevSnapshot) {
      // Keep previous ready version intact!
      params.repo.saveDocument({
        ...prevSnapshot,
        errorCode: extraction.errorCode,
        errorMessage: `Nowa wersja v${nextVersion} nie powiodla sie (${extraction.errorMessage ?? "blad"}). Poprzednia wersja v${prevSnapshot.activeVersion} pozostala aktywna.`,
        updatedAt: new Date().toISOString(),
      });
    } else {
      params.repo.saveDocument({
        ...docRecord,
        storageKey: null,
        status: "failed",
        pageCount: extraction.pageCount,
        requiresOcr: extraction.requiresOcr,
        errorCode: extraction.errorCode,
        errorMessage: extraction.errorMessage,
        updatedAt: new Date().toISOString(),
      });
    }
    return {
      ok: false,
      document: params.repo.getDocument(params.tenantScope, params.assistantId, documentId),
      errorCode: extraction.errorCode ?? "EXTRACTION_FAILED",
      errorMessage: extraction.errorMessage ?? "Nie udalo sie wyodrebnic tekstu z dokumentu.",
    };
  }

  // 5. Structure-aware chunking (initially written as "staging")
  const existingTotalChunks = params.repo.getActiveChunksMap(
    params.tenantScope,
    params.assistantId
  ).size;
  const oldDocChunksCount = prevSnapshot
    ? params.repo.getChunksForDocument(
        params.tenantScope,
        params.assistantId,
        documentId,
        prevSnapshot.activeVersion ?? undefined
      ).length
    : 0;
  const remainingChunkBudget = Math.max(
    1,
    Math.min(
      limits.maxChunksPerDocument,
      limits.maxTotalChunksPerAssistant - (existingTotalChunks - oldDocChunksCount)
    )
  );

  const stagingChunks = await chunkExtractedDocument({
    documentId,
    assistantId: params.assistantId,
    tenantScope: params.tenantScope,
    version: nextVersion,
    documentTitle: title,
    sections: extraction.sections,
    languageHint: extraction.languageHint,
    status: "staging",
    options: { maxChunks: remainingChunkBudget },
  });

  if (stagingChunks.length === 0) {
    await params.storage.deleteObject({ key: storageKey, expectedPrefix: scopePrefix });
    const errDoc: KnowledgeDocumentRecord = prevSnapshot
      ? {
          ...prevSnapshot,
          errorCode: "NO_CHUNKS_PRODUCED",
          errorMessage: "Nowa wersja nie wygenerowala fragmentow tekstu.",
          updatedAt: new Date().toISOString(),
        }
      : {
          ...docRecord,
          storageKey: null,
          status: "failed",
          errorCode: "NO_CHUNKS_PRODUCED",
          errorMessage: "Dokument nie zawiera wystarczajacej tresci do podzialu na fragmenty.",
          updatedAt: new Date().toISOString(),
        };
    params.repo.saveDocument(errDoc);
    return {
      ok: false,
      document: errDoc,
      errorCode: "NO_CHUNKS_PRODUCED",
      errorMessage: errDoc.errorMessage ?? undefined,
    };
  }

  // 6. Embed & write staging vectors (rollback cleanly if anything fails)
  const stagedVectorIds: string[] = [];
  try {
    const embBatch = await params.embeddingAdapter.embedTexts(stagingChunks.map((c) => c.text));
    const stagingVectors: VectorRecord[] = stagingChunks.map((c, idx) => {
      stagedVectorIds.push(c.chunkId);
      return {
        id: c.chunkId,
        values: embBatch.vectors[idx],
        metadata: {
          tenantScope: params.tenantScope,
          assistantId: params.assistantId,
          documentId,
          chunkId: c.chunkId,
          version: nextVersion,
          status: "staging",
          language: c.language,
          kind: c.kind,
          embeddingProfileVersion: embBatch.profileVersion,
          sourcePage: c.sourcePage,
          sectionTitle: c.sectionTitle,
          documentTitle: title,
        },
      };
    });

    await params.vectorIndex.upsertVectors(stagingVectors);

    // 7. Atomic swap: promote new staging chunks + vectors to "active", remove previous version
    const oldVectorIds =
      previousVersion !== null
        ? params.repo
            .getChunksForDocument(params.tenantScope, params.assistantId, documentId, previousVersion)
            .map((c) => c.chunkId)
        : [];

    const activeVectors = stagingVectors.map((v) => ({
      ...v,
      metadata: { ...v.metadata, status: "active" as const },
    }));
    await params.vectorIndex.upsertVectors(activeVectors);

    params.repo.saveChunks(stagingChunks.map((c) => ({ ...c, status: "active" })));
    params.repo.activateDocumentVersionChunks(
      params.tenantScope,
      params.assistantId,
      documentId,
      nextVersion
    );

    if (oldVectorIds.length > 0) {
      await params.vectorIndex.deleteVectorsByIds(oldVectorIds);
    }

    // Delete old R2 object version if replaced
    if (prevSnapshot?.storageKey && prevSnapshot.storageKey !== storageKey) {
      await params.storage.deleteObject({
        key: prevSnapshot.storageKey,
        expectedPrefix: scopePrefix,
      });
    }

    const doneAt = new Date().toISOString();
    const readyDoc: KnowledgeDocumentRecord = {
      ...docRecord,
      status: docRecord.enabled ? "ready" : "disabled",
      activeVersion: nextVersion,
      pageCount: extraction.pageCount,
      chunkCount: stagingChunks.length,
      extractedCharCount: extraction.fullText.length,
      languageHint: extraction.languageHint,
      requiresOcr: false,
      errorCode: null,
      errorMessage: extraction.warning,
      usage: {
        processedChars: extraction.fullText.length,
        estimatedTokens: estimateTextTokens(extraction.fullText),
        chunkCount: stagingChunks.length,
        embeddingRequests: 1,
        embeddingProvider: embBatch.provider,
        embeddingModel: embBatch.model,
        embeddingTokens: embBatch.inputTokens,
        embeddingCostUsd: embBatch.costUsd,
        searchRequests: existingDoc?.usage.searchRequests ?? 0,
        usageSource: embBatch.usageSource,
      },
      updatedAt: doneAt,
      indexedAt: doneAt,
    };

    params.repo.saveDocument(readyDoc);
    params.repo.logEvent({
      actorUid: params.ownerUid,
      assistantId: params.assistantId,
      tenantScope: params.tenantScope,
      documentId,
      action: prevSnapshot ? "document_version_swapped" : "document_indexed",
      status: "ok",
      detail: prevSnapshot
        ? `Podmieniono wersje v${previousVersion} -> v${nextVersion} (${stagingChunks.length} fragmentow).`
        : `Zaindeksowano dokument (${stagingChunks.length} fragmentow, ${embBatch.model}).`,
    });

    return { ok: true, document: readyDoc };
  } catch (err) {
    // Full rollback of staging vectors & newly uploaded file without touching active version
    if (stagedVectorIds.length > 0) {
      try {
        await params.vectorIndex.deleteVectorsByIds(stagedVectorIds);
      } catch {
        // Best-effort cleanup
      }
    }
    try {
      await params.storage.deleteObject({ key: storageKey, expectedPrefix: scopePrefix });
    } catch {
      // Best-effort cleanup
    }

    const msg = err instanceof Error ? err.message : "Nieznany blad podczas indeksowania.";
    if (prevSnapshot) {
      params.repo.saveDocument({
        ...prevSnapshot,
        errorCode: "INDEXING_ROLLBACK",
        errorMessage: `Blad aktualizacji v${nextVersion}: ${msg}. Poprzednia wersja v${prevSnapshot.activeVersion} pozostala aktywna.`,
        updatedAt: new Date().toISOString(),
      });
    } else {
      params.repo.saveDocument({
        ...docRecord,
        storageKey: null,
        status: "failed",
        errorCode: "INDEXING_FAILED",
        errorMessage: msg,
        updatedAt: new Date().toISOString(),
      });
    }

    params.repo.logEvent({
      actorUid: params.ownerUid,
      assistantId: params.assistantId,
      tenantScope: params.tenantScope,
      documentId,
      action: "document_indexed",
      status: "error",
      detail: `Blad indeksowania v${nextVersion} (rollback wykonany).`,
    });

    return {
      ok: false,
      document: params.repo.getDocument(params.tenantScope, params.assistantId, documentId),
      errorCode: "INDEXING_FAILED",
      errorMessage: msg,
    };
  }
}

/**
 * Idempotent document deletion pipeline:
 * 1. Mark deleting & disable immediately
 * 2. Delete vectors from Vectorize
 * 3. Delete extracted chunks
 * 4. Delete original file from private storage (R2)
 * 5. Mark deleted + record audit event (zero document contents stored)
 */
export async function deleteKnowledgeDocument(params: {
  repo: KnowledgeRepository;
  storage: PrivateKnowledgeStorage;
  vectorIndex: KnowledgeVectorIndex;
  ownerUid: string;
  assistantId: string;
  tenantScope: string;
  documentId: string;
}): Promise<{ ok: boolean; alreadyDeleted?: boolean; error?: string }> {
  const doc = params.repo.getDocument(params.tenantScope, params.assistantId, params.documentId);
  if (!doc) {
    return { ok: true, alreadyDeleted: true };
  }
  if (doc.status === "deleted") {
    return { ok: true, alreadyDeleted: true };
  }

  const scopePrefix = `knowledge/${params.tenantScope}/${params.assistantId}/`;

  // 1. Mark deleting & immediately exclude from retrieval
  params.repo.saveDocument({
    ...doc,
    enabled: false,
    status: "deleting",
    updatedAt: new Date().toISOString(),
  });

  // 2. Purge vectors
  const docChunks = params.repo.getChunksForDocument(
    params.tenantScope,
    params.assistantId,
    params.documentId
  );
  const vectorIds = docChunks.map((c) => c.chunkId);
  if (params.vectorIndex instanceof InMemoryKnowledgeVectorStore) {
    const extraIds = params.vectorIndex.listIdsForDocument({
      tenantScope: params.tenantScope,
      assistantId: params.assistantId,
      documentId: params.documentId,
    });
    for (const id of extraIds) {
      if (!vectorIds.includes(id)) vectorIds.push(id);
    }
  }
  if (vectorIds.length > 0) {
    await params.vectorIndex.deleteVectorsByIds(vectorIds);
  }

  // 3. Purge extracted chunks
  params.repo.deleteChunksForDocument(params.tenantScope, params.assistantId, params.documentId);

  // 4. Purge private storage object
  if (doc.storageKey) {
    await params.storage.deleteObject({
      key: doc.storageKey,
      expectedPrefix: scopePrefix,
    });
  }

  // 5. Mark deleted + audit without document body
  const deletedAt = new Date().toISOString();
  params.repo.saveDocument({
    ...doc,
    enabled: false,
    status: "deleted",
    storageKey: null,
    chunkCount: 0,
    deletedAt,
    updatedAt: deletedAt,
  });

  params.repo.logEvent({
    actorUid: params.ownerUid,
    assistantId: params.assistantId,
    tenantScope: params.tenantScope,
    documentId: params.documentId,
    action: "document_deleted",
    status: "ok",
    detail: `Usunieto dokument oraz powiazane fragmenty (${vectorIds.length}) i plik zrodlowy.`,
  });

  return { ok: true };
}

/**
 * Syncs structured FAQ entries and company facts into discrete high-precision vectors
 * shared across web chat, preview, and future channels.
 */
export async function syncStructuredKnowledgeVectors(params: {
  repo: KnowledgeRepository;
  vectorIndex: KnowledgeVectorIndex;
  embeddingAdapter: EmbeddingAdapter;
  ownerUid: string;
  assistantId: string;
  tenantScope: string;
  faqs: StructuredFaqEntry[];
  facts: StructuredCompanyFact[];
}): Promise<{ chunkCount: number }> {
  // Remove previous structured faq/fact chunks & vectors for this assistant
  const existingStructured = Array.from(
    params.repo.getActiveChunksMap(params.tenantScope, params.assistantId).values()
  ).filter((c) => c.kind === "structured_faq" || c.kind === "company_fact");

  const oldIds = existingStructured.map((c) => c.chunkId);
  const oldDocIds = Array.from(new Set(existingStructured.map((c) => c.documentId)));

  const newChunks = await buildChunksFromStructuredData({
    assistantId: params.assistantId,
    tenantScope: params.tenantScope,
    faqs: params.faqs,
    facts: params.facts,
  });

  if (newChunks.length > 0) {
    const emb = await params.embeddingAdapter.embedTexts(newChunks.map((c) => c.text));
    const vectors: VectorRecord[] = newChunks.map((c, idx) => ({
      id: c.chunkId,
      values: emb.vectors[idx],
      metadata: {
        tenantScope: params.tenantScope,
        assistantId: params.assistantId,
        documentId: c.documentId,
        chunkId: c.chunkId,
        version: 1,
        status: "active",
        language: c.language,
        kind: c.kind,
        embeddingProfileVersion: emb.profileVersion,
        sourcePage: null,
        sectionTitle: c.sectionTitle,
        documentTitle: c.documentTitle,
      },
    }));
    await params.vectorIndex.upsertVectors(vectors);
  }

  for (const oldDocId of oldDocIds) {
    params.repo.deleteChunksForDocument(params.tenantScope, params.assistantId, oldDocId);
  }
  if (oldIds.length > 0) {
    await params.vectorIndex.deleteVectorsByIds(oldIds);
  }

  params.repo.saveChunks(newChunks);
  params.repo.setStructuredData(
    params.tenantScope,
    params.assistantId,
    params.ownerUid,
    params.faqs,
    params.facts
  );

  return { chunkCount: newChunks.length };
}

/**
 * Retrieves grounded knowledge context for any channel (owner preview, public web chat, Telegram, etc.).
 */
export async function retrieveAssistantKnowledgeContext(params: {
  repo: KnowledgeRepository;
  vectorIndex: KnowledgeVectorIndex;
  embeddingAdapter: EmbeddingAdapter;
  tenantScope: string;
  assistantId: string;
  query: string;
  limits?: KnowledgeLimitsConfig;
  reranker?: RerankerAdapter;
  linkedDocumentIds?: readonly string[] | null;
}): Promise<HybridRetrievalResult> {
  const limits = params.limits ?? DEFAULT_KNOWLEDGE_LIMITS;
  const docs = params.repo.listDocuments(params.tenantScope, params.assistantId);
  const allowedDocSet = Array.isArray(params.linkedDocumentIds)
    ? new Set(params.linkedDocumentIds)
    : null;
  const disabledDocIds = new Set(
    docs
      .filter(
        (d) =>
          !d.enabled ||
          d.status !== "ready" ||
          (allowedDocSet !== null && !allowedDocSet.has(d.documentId))
      )
      .map((d) => d.documentId)
  );

  return hybridRetrieveKnowledge({
    query: params.query,
    tenantScope: params.tenantScope,
    assistantId: params.assistantId,
    embeddingAdapter: params.embeddingAdapter,
    vectorIndex: params.vectorIndex,
    activeChunksById: params.repo.getActiveChunksMap(params.tenantScope, params.assistantId),
    topK: limits.topKDefault,
    maxContextTokens: limits.maxContextTokens,
    minRelevanceScore: limits.minRelevanceScore,
    reranker: params.reranker,
    disabledDocumentIds: disabledDocIds,
  });
}
