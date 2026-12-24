/**
 * Phase 22 Knowledge Base & RAG - Core Domain Types, Fail-Closed Feature Flags,
 * Server-Enforced Conservative Limits, Embedding Profiles & Structured FAQ Types.
 *
 * Security invariants:
 * - All 5 Knowledge Base / RAG flags default strictly to `false` (fail-closed).
 * - Flags are read strictly from server environment variables (never localStorage/cookies/query).
 * - Embedding profile compatibility strictly guards against mixing incompatible vector dimensions.
 * - Usage accounting strictly separates document processing, embeddings, search, and chat tokens.
 */

export const KNOWLEDGE_PIPELINE_VERSION = "2026-12-v1";
export const KNOWLEDGE_CHUNKING_VERSION = "2026-12-struct-v1";

export type SupportedKnowledgeFileType = "pdf" | "docx" | "txt" | "md" | "csv";

export type KnowledgeDocumentStatus =
  | "uploading"
  | "quarantined"
  | "validating"
  | "rejected"
  | "queued"
  | "processing"
  | "extracted"
  | "embedding"
  | "indexing"
  | "ready"
  | "failed"
  | "disabled"
  | "deleting"
  | "deleted";

export type KnowledgeUsageSource = "provider_actual" | "estimated" | "no_data";

export interface KnowledgeFeatureFlags {
  AI_KNOWLEDGE_BASE_ENABLED: boolean;
  AI_DOCUMENT_UPLOAD_ENABLED: boolean;
  AI_DOCUMENT_PROCESSING_ENABLED: boolean;
  AI_VECTOR_SEARCH_ENABLED: boolean;
  AI_RAG_RUNTIME_ENABLED: boolean;
}

export const DEFAULT_KNOWLEDGE_FLAGS: Readonly<KnowledgeFeatureFlags> = {
  AI_KNOWLEDGE_BASE_ENABLED: false,
  AI_DOCUMENT_UPLOAD_ENABLED: false,
  AI_DOCUMENT_PROCESSING_ENABLED: false,
  AI_VECTOR_SEARCH_ENABLED: false,
  AI_RAG_RUNTIME_ENABLED: false,
};

function parseStrictBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return fallback;
}

export function readKnowledgeFeatureFlags(
  env: Record<string, string | undefined> = process.env
): KnowledgeFeatureFlags {
  return {
    AI_KNOWLEDGE_BASE_ENABLED: parseStrictBool(
      env.AI_KNOWLEDGE_BASE_ENABLED,
      DEFAULT_KNOWLEDGE_FLAGS.AI_KNOWLEDGE_BASE_ENABLED
    ),
    AI_DOCUMENT_UPLOAD_ENABLED: parseStrictBool(
      env.AI_DOCUMENT_UPLOAD_ENABLED,
      DEFAULT_KNOWLEDGE_FLAGS.AI_DOCUMENT_UPLOAD_ENABLED
    ),
    AI_DOCUMENT_PROCESSING_ENABLED: parseStrictBool(
      env.AI_DOCUMENT_PROCESSING_ENABLED,
      DEFAULT_KNOWLEDGE_FLAGS.AI_DOCUMENT_PROCESSING_ENABLED
    ),
    AI_VECTOR_SEARCH_ENABLED: parseStrictBool(
      env.AI_VECTOR_SEARCH_ENABLED,
      DEFAULT_KNOWLEDGE_FLAGS.AI_VECTOR_SEARCH_ENABLED
    ),
    AI_RAG_RUNTIME_ENABLED: parseStrictBool(
      env.AI_RAG_RUNTIME_ENABLED,
      DEFAULT_KNOWLEDGE_FLAGS.AI_RAG_RUNTIME_ENABLED
    ),
  };
}

export interface KnowledgeLimitsConfig {
  maxFileBytes: number;
  maxFilesPerAssistant: number;
  maxTotalBytesPerAssistant: number;
  maxTotalBytesPerUser: number;
  maxExtractedCharsPerDocument: number;
  maxPdfPages: number;
  maxChunksPerDocument: number;
  maxTotalChunksPerAssistant: number;
  maxProcessingTimeMs: number;
  maxZipEntries: number;
  maxZipUncompressedBytes: number;
  maxZipCompressionRatio: number;
  dailyEmbeddingRequestsPerAssistant: number;
  topKDefault: number;
  maxContextTokens: number;
  minRelevanceScore: number;
}

/**
 * Conservative initial limits enforced strictly on the server (configurable by admin).
 */
export const DEFAULT_KNOWLEDGE_LIMITS: Readonly<KnowledgeLimitsConfig> = {
  maxFileBytes: 5 * 1024 * 1024, // 5 MB per file
  maxFilesPerAssistant: 20,
  maxTotalBytesPerAssistant: 25 * 1024 * 1024, // 25 MB per assistant
  maxTotalBytesPerUser: 25 * 1024 * 1024, // 25 MB per free account
  maxExtractedCharsPerDocument: 150_000,
  maxPdfPages: 50,
  maxChunksPerDocument: 250,
  maxTotalChunksPerAssistant: 1_500,
  maxProcessingTimeMs: 25_000,
  maxZipEntries: 200,
  maxZipUncompressedBytes: 25 * 1024 * 1024,
  maxZipCompressionRatio: 40,
  dailyEmbeddingRequestsPerAssistant: 100,
  topKDefault: 5,
  maxContextTokens: 2_200,
  minRelevanceScore: 0.25,
};

export type EmbeddingProviderId = "cloudflare_workers_ai" | "gemini" | "openrouter";

export interface KnowledgeEmbeddingProfile {
  embeddingProvider: EmbeddingProviderId;
  embeddingModel: string;
  vectorDimensions: number;
  vectorMetric: "cosine";
  embeddingProfileVersion: string;
  languages: readonly string[];
  maxInputTokens: number;
  createdAt: string;
}

export const OFFICIAL_EMBEDDING_PROFILES: Readonly<
  Record<string, Omit<KnowledgeEmbeddingProfile, "createdAt">>
> = {
  bge_m3_v1: {
    embeddingProvider: "cloudflare_workers_ai",
    embeddingModel: "@cf/baai/bge-m3",
    vectorDimensions: 1024,
    vectorMetric: "cosine",
    embeddingProfileVersion: "bge-m3-1024-v1",
    languages: ["pl", "en", "multilingual-100+"],
    maxInputTokens: 8192,
  },
  gemini_embedding_001_v1: {
    embeddingProvider: "gemini",
    embeddingModel: "gemini-embedding-001",
    vectorDimensions: 768,
    vectorMetric: "cosine",
    embeddingProfileVersion: "gemini-emb-001-768-v1",
    languages: ["pl", "en", "multilingual"],
    maxInputTokens: 2048,
  },
};

export function areEmbeddingProfilesCompatible(
  a: Pick<KnowledgeEmbeddingProfile, "embeddingModel" | "vectorDimensions" | "vectorMetric" | "embeddingProfileVersion">,
  b: Pick<KnowledgeEmbeddingProfile, "embeddingModel" | "vectorDimensions" | "vectorMetric" | "embeddingProfileVersion">
): { compatible: boolean; reason?: string } {
  if (a.vectorDimensions !== b.vectorDimensions) {
    return {
      compatible: false,
      reason: `Niezgodna liczba wymiarow wektora (${a.vectorDimensions} vs ${b.vectorDimensions}). Wymagana reindeksacja do nowego indeksu.`,
    };
  }
  if (a.vectorMetric !== b.vectorMetric) {
    return {
      compatible: false,
      reason: `Niezgodna metryka wektora (${a.vectorMetric} vs ${b.vectorMetric}).`,
    };
  }
  if (a.embeddingModel !== b.embeddingModel || a.embeddingProfileVersion !== b.embeddingProfileVersion) {
    return {
      compatible: false,
      reason: `Zmiana modelu embeddingow (${a.embeddingModel} -> ${b.embeddingModel}). Nie wolno mieszac wektorow bez reindeksacji.`,
    };
  }
  return { compatible: true };
}

export interface KnowledgeDocumentRecord {
  documentId: string;
  assistantId: string;
  tenantScope: string;
  ownerUid: string;
  title: string;
  originalFileName: string;
  fileType: SupportedKnowledgeFileType;
  mimeType: string;
  sizeBytes: number;
  contentHash: string;
  storageKey: string | null;
  status: KnowledgeDocumentStatus;
  enabled: boolean;
  version: number;
  activeVersion: number | null;
  pipelineVersion: string;
  embeddingProfileVersion: string;
  pageCount: number | null;
  chunkCount: number;
  extractedCharCount: number;
  requiresOcr: boolean;
  malwareScanStatus: "not_available_in_environment" | "clean" | "blocked";
  errorCode: string | null;
  errorMessage: string | null;
  languageHint: "pl" | "en" | "mixed" | "unknown";
  usage: KnowledgeDocumentUsage;
  createdAt: string;
  updatedAt: string;
  indexedAt: string | null;
  deletedAt: string | null;
}

export interface KnowledgeDocumentUsage {
  processedChars: number;
  estimatedTokens: number;
  chunkCount: number;
  embeddingRequests: number;
  embeddingProvider: EmbeddingProviderId | null;
  embeddingModel: string | null;
  embeddingTokens: number | null;
  embeddingCostUsd: number | null;
  searchRequests: number;
  usageSource: KnowledgeUsageSource;
}

export interface KnowledgeChunkRecord {
  chunkId: string;
  documentId: string;
  assistantId: string;
  tenantScope: string;
  version: number;
  documentTitle: string;
  sourcePage: number | null;
  sectionTitle: string | null;
  sequence: number;
  text: string;
  tokenCount: number;
  contentHash: string;
  chunkingVersion: string;
  language: "pl" | "en" | "mixed" | "unknown";
  status: "active" | "staging" | "deleted";
  kind: "document_chunk" | "structured_faq" | "company_fact";
}

export interface StructuredFaqEntry {
  id: string;
  category: string;
  tags: string[];
  question: string;
  answer: string;
  order: number;
  status: "active" | "disabled";
  updatedAt: string;
}

export interface StructuredCompanyFact {
  id: string;
  category: "company" | "hours" | "products" | "services" | "terms" | "service_area" | "pricing";
  label: string;
  content: string;
  updatedAt: string;
}

export interface KnowledgeSourceCitation {
  citationIndex: number;
  documentId: string;
  documentTitle: string;
  chunkId: string;
  sourcePage: number | null;
  sectionTitle: string | null;
  excerpt: string;
  score: number;
  matchType: "semantic" | "lexical" | "hybrid";
}

export interface KnowledgeAuditEvent {
  eventId: string;
  actorUid: string;
  assistantId: string;
  tenantScope: string;
  documentId: string | null;
  action:
    | "document_uploaded"
    | "document_rejected"
    | "document_indexed"
    | "document_renamed"
    | "document_toggled"
    | "document_reprocessed"
    | "document_version_swapped"
    | "document_deleted"
    | "faq_updated";
  status: "ok" | "error";
  detail: string;
  createdAt: string;
}

export interface KnowledgeOverviewStats {
  totalDocuments: number;
  readyDocuments: number;
  pendingDocuments: number;
  failedDocuments: number;
  disabledDocuments: number;
  totalChunks: number;
  usedBytes: number;
  maxTotalBytes: number;
  maxFiles: number;
  lastUpdatedAt: string | null;
  malwareScanAvailable: false;
}

export interface KnowledgeReleaseGateResult {
  allowedForUpload: boolean;
  allowedForProcessing: boolean;
  allowedForVectorSearch: boolean;
  allowedForPublicRag: boolean;
  blockers: Array<{ code: string; label: string }>;
}

export function evaluateKnowledgeReleaseGates(input: {
  flags: KnowledgeFeatureFlags;
  hasR2Binding: boolean;
  hasVectorizeBinding: boolean;
  hasEmbeddingProvider: boolean;
  publicChatAllowed: boolean;
}): KnowledgeReleaseGateResult {
  const blockers: Array<{ code: string; label: string }> = [];

  if (!input.flags.AI_KNOWLEDGE_BASE_ENABLED) {
    blockers.push({
      code: "KB_FLAG_DISABLED",
      label: "Flaga AI_KNOWLEDGE_BASE_ENABLED jest wylaczona.",
    });
  }
  if (!input.hasR2Binding) {
    blockers.push({
      code: "R2_BINDING_MISSING",
      label: "Brak skonfigurowanego prywatnego bindingu Cloudflare R2 (KNOWLEDGE_BUCKET).",
    });
  }
  if (!input.flags.AI_DOCUMENT_UPLOAD_ENABLED) {
    blockers.push({
      code: "UPLOAD_FLAG_DISABLED",
      label: "Flaga AI_DOCUMENT_UPLOAD_ENABLED jest wylaczona.",
    });
  }
  if (!input.flags.AI_DOCUMENT_PROCESSING_ENABLED) {
    blockers.push({
      code: "PROCESSING_FLAG_DISABLED",
      label: "Flaga AI_DOCUMENT_PROCESSING_ENABLED jest wylaczona.",
    });
  }
  if (!input.hasEmbeddingProvider) {
    blockers.push({
      code: "EMBEDDING_PROVIDER_MISSING",
      label: "Brak aktywnego providera embeddingow (Workers AI @cf/baai/bge-m3 lub Gemini).",
    });
  }
  if (!input.hasVectorizeBinding) {
    blockers.push({
      code: "VECTORIZE_BINDING_MISSING",
      label: "Brak skonfigurowanego indeksu Cloudflare Vectorize (KNOWLEDGE_INDEX).",
    });
  }
  if (!input.flags.AI_VECTOR_SEARCH_ENABLED) {
    blockers.push({
      code: "VECTOR_SEARCH_FLAG_DISABLED",
      label: "Flaga AI_VECTOR_SEARCH_ENABLED jest wylaczona.",
    });
  }
  if (!input.flags.AI_RAG_RUNTIME_ENABLED) {
    blockers.push({
      code: "RAG_RUNTIME_FLAG_DISABLED",
      label: "Flaga AI_RAG_RUNTIME_ENABLED jest wylaczona.",
    });
  }
  if (!input.publicChatAllowed) {
    blockers.push({
      code: "PUBLIC_CHAT_BLOCKED",
      label: "Publiczny czat AI (PHASE 21) pozostaje zablokowany do czasu zamkniecia bramek.",
    });
  }

  return {
    allowedForUpload:
      input.flags.AI_KNOWLEDGE_BASE_ENABLED &&
      input.flags.AI_DOCUMENT_UPLOAD_ENABLED &&
      input.hasR2Binding,
    allowedForProcessing:
      input.flags.AI_KNOWLEDGE_BASE_ENABLED &&
      input.flags.AI_DOCUMENT_PROCESSING_ENABLED &&
      input.hasEmbeddingProvider,
    allowedForVectorSearch:
      input.flags.AI_KNOWLEDGE_BASE_ENABLED &&
      input.flags.AI_VECTOR_SEARCH_ENABLED &&
      input.hasVectorizeBinding &&
      input.hasEmbeddingProvider,
    allowedForPublicRag: blockers.length === 0,
    blockers,
  };
}
