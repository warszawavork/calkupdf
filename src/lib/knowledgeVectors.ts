/**
 * Phase 22 Knowledge Base - Multilingual Embeddings, Vectorize-Compatible Index,
 * Multi-Tenant Vector Isolation, Hybrid Search (Semantic + Lexical/SKU/Code) & Reranking Interface.
 *
 * Security & Cost invariants:
 * - Strictly checks `areEmbeddingProfilesCompatible` before upsert or query so incompatible
 *   dimensions/models are NEVER mixed in the same index.
 * - Every vector query requires a server-derived `tenantScope` + `assistantId` filter.
 * - Zero raw email or UID ever stored in vector metadata.
 * - Zero automated live/paid embedding calls without explicit server binding/key configuration.
 * - Usage accounting separates `provider_actual` vs `estimated` vs `no_data`.
 */

import type {
  EmbeddingProviderId,
  KnowledgeChunkRecord,
  KnowledgeEmbeddingProfile,
  KnowledgeSourceCitation,
  KnowledgeUsageSource,
} from "./knowledgeBaseTypes";
import {
  areEmbeddingProfilesCompatible,
  OFFICIAL_EMBEDDING_PROFILES,
} from "./knowledgeBaseTypes";
import { readStreamBoundedResponseJson } from "./apiSecurity";
import { fetchWithTimeout } from "./cloudflareFetch";

const MAX_EMBEDDING_RESPONSE_BYTES = 512 * 1024;

export interface EmbeddingBatchResult {
  vectors: number[][];
  provider: EmbeddingProviderId;
  model: string;
  dimensions: number;
  profileVersion: string;
  inputTokens: number | null;
  costUsd: number | null;
  usageSource: KnowledgeUsageSource;
}

export interface EmbeddingAdapter {
  readonly profile: KnowledgeEmbeddingProfile;
  readonly isConfigured: boolean;
  readonly isMock: boolean;
  embedTexts(texts: string[]): Promise<EmbeddingBatchResult>;
}

export interface VectorRecord {
  id: string;
  values: number[];
  namespace?: string;
  metadata: {
    tenantScope: string;
    assistantId: string;
    documentId: string;
    chunkId: string;
    version: number;
    status: "active" | "staging" | "deleted";
    language: "pl" | "en" | "mixed" | "unknown";
    kind: "document_chunk" | "structured_faq" | "company_fact";
    embeddingProfileVersion: string;
    sourcePage: number | null;
    sectionTitle: string | null;
    documentTitle: string;
  };
}

export interface VectorMatch {
  id: string;
  score: number;
  metadata?: Record<string, unknown>;
}

export interface VectorizeIndexLike {
  upsert(vectors: Array<{ id: string; values: number[]; namespace?: string; metadata?: Record<string, unknown> }>): Promise<unknown>;
  query(
    vector: number[],
    options: {
      topK: number;
      namespace?: string;
      returnMetadata?: "all" | "indexed" | "none";
      filter?: Record<string, unknown>;
    }
  ): Promise<{ matches: VectorMatch[] }>;
  deleteByIds(ids: string[]): Promise<unknown>;
}

export interface KnowledgeVectorIndex {
  readonly kind: "cloudflare_vectorize" | "in_memory_test";
  readonly profile: KnowledgeEmbeddingProfile;
  upsertVectors(vectors: VectorRecord[]): Promise<void>;
  queryVectors(params: {
    vector: number[];
    tenantScope: string;
    assistantId: string;
    topK: number;
    namespace?: string;
    includeStatuses?: Array<"active" | "staging">;
    profile: KnowledgeEmbeddingProfile;
  }): Promise<VectorMatch[]>;
  deleteVectorsByIds(ids: string[]): Promise<void>;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom === 0) return 0;
  return dot / denom;
}

function normalizeVector(vec: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) sumSq += vec[i] * vec[i];
  const norm = Math.sqrt(sumSq);
  if (norm === 0) return vec;
  return vec.map((v) => v / norm);
}

// ---------- Cloudflare Workers AI BGE-M3 Adapter ----------

export interface WorkersAiBindingLike {
  run(model: string, input: { text: string[] }): Promise<{ data?: number[][] }>;
}

export function createCloudflareBgeM3EmbeddingAdapter(
  aiBinding: WorkersAiBindingLike | null | undefined,
  createdAt = new Date().toISOString()
): EmbeddingAdapter {
  const profile: KnowledgeEmbeddingProfile = {
    ...OFFICIAL_EMBEDDING_PROFILES.bge_m3_v1,
    createdAt,
  };

  return {
    profile,
    isConfigured: Boolean(aiBinding && typeof aiBinding.run === "function"),
    isMock: false,
    async embedTexts(texts: string[]): Promise<EmbeddingBatchResult> {
      if (!aiBinding) {
        throw new Error("Brak bindingu Cloudflare Workers AI (env.AI) dla modelu @cf/baai/bge-m3.");
      }
      if (texts.length === 0) {
        return {
          vectors: [],
          provider: profile.embeddingProvider,
          model: profile.embeddingModel,
          dimensions: profile.vectorDimensions,
          profileVersion: profile.embeddingProfileVersion,
          inputTokens: 0,
          costUsd: null,
          usageSource: "no_data",
        };
      }
      const response = await aiBinding.run(profile.embeddingModel, { text: texts });
      const vectors = response?.data;
      if (!Array.isArray(vectors) || vectors.length !== texts.length) {
        throw new Error("Workers AI zwrocilo nieprawidlowa liczbe embeddingow.");
      }
      for (const v of vectors) {
        if (!Array.isArray(v) || v.length !== profile.vectorDimensions) {
          throw new Error(
            `Niezgodny wymiar embeddingu BGE-M3 (oczekiwano ${profile.vectorDimensions}).`
          );
        }
      }
      const estTokens = texts.reduce((acc, t) => acc + Math.max(1, Math.ceil(t.length / 4)), 0);
      return {
        vectors,
        provider: profile.embeddingProvider,
        model: profile.embeddingModel,
        dimensions: profile.vectorDimensions,
        profileVersion: profile.embeddingProfileVersion,
        inputTokens: estTokens,
        costUsd: null,
        usageSource: "estimated",
      };
    },
  };
}

// ---------- Google Gemini Embedding Adapter ----------

export function createGeminiEmbeddingAdapter(
  apiKey: string | undefined,
  options?: {
    endpointBase?: string;
    fetchImpl?: typeof fetch;
    createdAt?: string;
  }
): EmbeddingAdapter {
  const profile: KnowledgeEmbeddingProfile = {
    ...OFFICIAL_EMBEDDING_PROFILES.gemini_embedding_001_v1,
    createdAt: options?.createdAt ?? new Date().toISOString(),
  };
  const key = (apiKey ?? "").trim();
  const base = (options?.endpointBase ?? "https://generativelanguage.googleapis.com").replace(/\/+$/, "");

  if (!/^https:\/\/generativelanguage\.googleapis\.com$/i.test(base)) {
    throw new Error("Niedozwolony endpoint embeddingow Gemini.");
  }

  return {
    profile,
    isConfigured: key.length >= 10,
    isMock: false,
    async embedTexts(texts: string[]): Promise<EmbeddingBatchResult> {
      if (!key) {
        throw new Error("Brak klucza GEMINI_API_KEY po stronie serwera.");
      }
      if (texts.length === 0) {
        return {
          vectors: [],
          provider: profile.embeddingProvider,
          model: profile.embeddingModel,
          dimensions: profile.vectorDimensions,
          profileVersion: profile.embeddingProfileVersion,
          inputTokens: 0,
          costUsd: null,
          usageSource: "no_data",
        };
      }
      const fetchFn = options?.fetchImpl ?? fetch;
      const url = `${base}/v1beta/models/${encodeURIComponent(profile.embeddingModel)}:batchEmbedContents`;
      const res = await fetchWithTimeout(
        url,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            requests: texts.map((text) => ({
              model: `models/${profile.embeddingModel}`,
              content: { parts: [{ text }] },
              outputDimensionality: profile.vectorDimensions,
            })),
          }),
          timeoutMs: 15_000,
        },
        fetchFn
      );
      if (!res.ok) {
        throw new Error(`Blad embeddingow Gemini (HTTP ${res.status}).`);
      }
      const parsed = await readStreamBoundedResponseJson<{
        embeddings?: Array<{ values?: number[] }>;
      }>(res, MAX_EMBEDDING_RESPONSE_BYTES);
      if (!parsed.ok) {
        throw new Error(
          parsed.error === "TOO_LARGE"
            ? "Odpowiedz embeddingow Gemini przekroczyla dopuszczalny rozmiar."
            : "Nieprawidlowy format odpowiedzi embeddingow Gemini."
        );
      }
      const payload = parsed.data;
      const embeddings = payload.embeddings;
      if (!Array.isArray(embeddings) || embeddings.length !== texts.length) {
        throw new Error("Gemini zwrocilo nieprawidlowa liczbe embeddingow.");
      }
      const vectors = embeddings.map((e) => {
        const vals = e.values;
        if (!Array.isArray(vals) || vals.length !== profile.vectorDimensions) {
          throw new Error(
            `Niezgodny wymiar embeddingu Gemini (oczekiwano ${profile.vectorDimensions}).`
          );
        }
        return vals;
      });
      const estTokens = texts.reduce((acc, t) => acc + Math.max(1, Math.ceil(t.length / 4)), 0);
      return {
        vectors,
        provider: profile.embeddingProvider,
        model: profile.embeddingModel,
        dimensions: profile.vectorDimensions,
        profileVersion: profile.embeddingProfileVersion,
        inputTokens: estTokens,
        costUsd: null,
        usageSource: "estimated",
      };
    },
  };
}

// ---------- Deterministic Local Test Embedding Adapter (Unit Tests ONLY) ----------

const MULTILINGUAL_SYNONYMS: Record<string, string[]> = {
  price: ["cena", "ceny", "cennik", "koszt", "kosztuje", "netto", "brutto", "pln", "eur", "usd", "stawka"],
  hours: ["godziny", "otwarcia", "otwarte", "czynne", "harmonogram", "weekend", "poniedzialek", "sobota", "opening", "open"],
  delivery: ["dostawa", "wysylka", "kurier", "termin", "shipping", "transport", "realizacja"],
  warranty: ["gwarancja", "reklamacja", "zwrot", "returns", "refund", "rekojmia"],
  contact: ["kontakt", "telefon", "email", "adres", "biuro", "support", "helpdesk"],
  company: ["firma", "o nas", "about", "historia", "misja", "nip", "regon"],
  sku: ["model", "kod", "indeks", "numer", "part", "serial"],
  area: ["obszar", "region", "wojewodztwo", "miasto", "warszawa", "krakow", "polska", "europe"],
  payment: ["platnosc", "przelew", "faktura", "vat", "invoice", "karta", "termin"],
};

function expandConceptTokens(text: string): string[] {
  const clean = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l");
  const rawTokens = clean.match(/[a-z0-9][a-z0-9._/-]*/g) ?? [];
  const expanded: string[] = [];
  const emittedConcepts = new Set<string>();
  const stop = new Set([
    "what", "are", "your", "the", "how", "does", "can", "for", "and", "with", "that", "this",
    "czy", "jak", "jaka", "jaki", "jakie", "ile", "jest", "kiedy", "gdzie", "oraz", "dla",
  ]);
  for (const tok of rawTokens) {
    if (tok.length < 2 || stop.has(tok)) continue;
    expanded.push(tok);
    for (const [concept, aliases] of Object.entries(MULTILINGUAL_SYNONYMS)) {
      if (tok === concept || aliases.some((a) => tok.includes(a) || a.includes(tok))) {
        const key = `__concept_${concept}`;
        if (!emittedConcepts.has(key)) {
          emittedConcepts.add(key);
          expanded.push(key);
        }
      }
    }
  }
  return expanded;
}

function hashTokenToBucket(token: string, dims: number): { idx: number; sign: number } {
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const idx = Math.abs(h) % dims;
  const sign = (h & 1) === 0 ? 1 : -1;
  return { idx, sign };
}

/**
 * Deterministic hashed multilingual vector generator STRICTLY for local unit tests.
 * Never used as a silent fallback in production when external bindings are missing.
 */
export function createDeterministicTestEmbeddingAdapter(
  profileOverride?: Partial<KnowledgeEmbeddingProfile>
): EmbeddingAdapter {
  const profile: KnowledgeEmbeddingProfile = {
    ...OFFICIAL_EMBEDDING_PROFILES.bge_m3_v1,
    createdAt: "2026-12-24T00:00:00.000Z",
    ...profileOverride,
  };
  const dims = profile.vectorDimensions;

  return {
    profile,
    isConfigured: true,
    isMock: true,
    async embedTexts(texts: string[]): Promise<EmbeddingBatchResult> {
      const vectors = texts.map((text) => {
        const vec = new Array<number>(dims).fill(0);
        const tokens = expandConceptTokens(text);
        for (const tok of tokens) {
          const weight = tok.startsWith("__concept_") ? 2.0 : /\d/.test(tok) ? 1.8 : 1.0;
          const { idx, sign } = hashTokenToBucket(tok, dims);
          vec[idx] += sign * weight;
        }
        return normalizeVector(vec);
      });
      const estTokens = texts.reduce((acc, t) => acc + Math.max(1, Math.ceil(t.length / 4)), 0);
      return {
        vectors,
        provider: profile.embeddingProvider,
        model: profile.embeddingModel,
        dimensions: dims,
        profileVersion: profile.embeddingProfileVersion,
        inputTokens: estTokens,
        costUsd: 0,
        usageSource: "no_data",
      };
    },
  };
}

// ---------- Vectorize Adapter & In-Memory Store ----------

export class CloudflareVectorizeAdapter implements KnowledgeVectorIndex {
  readonly kind = "cloudflare_vectorize" as const;

  constructor(
    private readonly index: VectorizeIndexLike,
    public readonly profile: KnowledgeEmbeddingProfile
  ) {}

  async upsertVectors(vectors: VectorRecord[]): Promise<void> {
    if (vectors.length === 0) return;
    for (const v of vectors) {
      if (v.values.length !== this.profile.vectorDimensions) {
        throw new Error(
          `Niezgodny wymiar wektora przy zapisie do Vectorize (${v.values.length} vs ${this.profile.vectorDimensions}).`
        );
      }
      if (v.metadata.embeddingProfileVersion !== this.profile.embeddingProfileVersion) {
        throw new Error("Niezgodna wersja profilu embeddingow przy zapisie do Vectorize.");
      }
      if (!v.metadata.tenantScope || !v.metadata.assistantId) {
        throw new Error("Brak obowiazkowego tenantScope/assistantId w metadanych wektora.");
      }
    }
    const batchSize = 50;
    for (let i = 0; i < vectors.length; i += batchSize) {
      const batch = vectors.slice(i, i + batchSize).map((v) => ({
        id: v.id,
        values: v.values,
        namespace: v.namespace,
        metadata: v.metadata as unknown as Record<string, unknown>,
      }));
      await this.index.upsert(batch);
    }
  }

  async queryVectors(params: {
    vector: number[];
    tenantScope: string;
    assistantId: string;
    topK: number;
    namespace?: string;
    includeStatuses?: Array<"active" | "staging">;
    profile: KnowledgeEmbeddingProfile;
  }): Promise<VectorMatch[]> {
    const compat = areEmbeddingProfilesCompatible(this.profile, params.profile);
    if (!compat.compatible) {
      throw new Error(compat.reason ?? "Niezgodny profil embeddingow.");
    }
    if (!params.tenantScope || !params.assistantId) {
      throw new Error("Zapytanie wektorowe wymaga server-side tenantScope i assistantId.");
    }
    const filter: Record<string, unknown> = {
      tenantScope: params.tenantScope,
      assistantId: params.assistantId,
    };
    const allowedStatuses = params.includeStatuses ?? ["active"];
    if (allowedStatuses.length === 1) {
      filter.status = allowedStatuses[0];
    }
    const res = await this.index.query(params.vector, {
      topK: Math.max(1, Math.min(25, params.topK)),
      namespace: params.namespace,
      returnMetadata: "all",
      filter,
    });
    return (res.matches ?? []).filter((m) => {
      const meta = m.metadata ?? {};
      const status = String(meta.status ?? "");
      return (
        meta.tenantScope === params.tenantScope &&
        meta.assistantId === params.assistantId &&
        allowedStatuses.includes(status as "active" | "staging")
      );
    });
  }

  async deleteVectorsByIds(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const batchSize = 50;
    for (let i = 0; i < ids.length; i += batchSize) {
      await this.index.deleteByIds(ids.slice(i, i + batchSize));
    }
  }
}

export class InMemoryKnowledgeVectorStore implements KnowledgeVectorIndex {
  readonly kind = "in_memory_test" as const;
  private readonly records = new Map<string, VectorRecord>();

  constructor(public readonly profile: KnowledgeEmbeddingProfile) {}

  async upsertVectors(vectors: VectorRecord[]): Promise<void> {
    for (const v of vectors) {
      if (v.values.length !== this.profile.vectorDimensions) {
        throw new Error(
          `Niezgodny wymiar wektora (${v.values.length} vs ${this.profile.vectorDimensions}).`
        );
      }
      if (v.metadata.embeddingProfileVersion !== this.profile.embeddingProfileVersion) {
        throw new Error("Niezgodna wersja profilu embeddingow.");
      }
      if (!v.metadata.tenantScope || !v.metadata.assistantId) {
        throw new Error("Brak tenantScope/assistantId.");
      }
      this.records.set(v.id, {
        ...v,
        values: [...v.values],
        metadata: { ...v.metadata },
      });
    }
  }

  async queryVectors(params: {
    vector: number[];
    tenantScope: string;
    assistantId: string;
    topK: number;
    namespace?: string;
    includeStatuses?: Array<"active" | "staging">;
    profile: KnowledgeEmbeddingProfile;
  }): Promise<VectorMatch[]> {
    const compat = areEmbeddingProfilesCompatible(this.profile, params.profile);
    if (!compat.compatible) {
      throw new Error(compat.reason ?? "Niezgodny profil embeddingow.");
    }
    if (!params.tenantScope || !params.assistantId) {
      throw new Error("Zapytanie wektorowe wymaga server-side tenantScope i assistantId.");
    }
    const allowedStatuses = new Set(params.includeStatuses ?? ["active"]);
    const scored: VectorMatch[] = [];

    for (const rec of this.records.values()) {
      if (rec.metadata.tenantScope !== params.tenantScope) continue;
      if (rec.metadata.assistantId !== params.assistantId) continue;
      if (params.namespace && rec.namespace !== params.namespace) continue;
      if (!allowedStatuses.has(rec.metadata.status as "active" | "staging")) continue;

      const score = cosineSimilarity(params.vector, rec.values);
      scored.push({
        id: rec.id,
        score,
        metadata: rec.metadata as unknown as Record<string, unknown>,
      });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.max(1, Math.min(25, params.topK)));
  }

  async deleteVectorsByIds(ids: string[]): Promise<void> {
    for (const id of ids) {
      this.records.delete(id);
    }
  }

  updateDocumentStatus(params: {
    tenantScope: string;
    assistantId: string;
    documentId: string;
    version: number;
    status: "active" | "staging" | "deleted";
  }): number {
    let changed = 0;
    for (const rec of this.records.values()) {
      if (
        rec.metadata.tenantScope === params.tenantScope &&
        rec.metadata.assistantId === params.assistantId &&
        rec.metadata.documentId === params.documentId &&
        rec.metadata.version === params.version
      ) {
        rec.metadata.status = params.status;
        changed++;
      }
    }
    return changed;
  }

  listIdsForDocument(params: {
    tenantScope: string;
    assistantId: string;
    documentId: string;
    version?: number;
  }): string[] {
    const ids: string[] = [];
    for (const rec of this.records.values()) {
      if (
        rec.metadata.tenantScope === params.tenantScope &&
        rec.metadata.assistantId === params.assistantId &&
        rec.metadata.documentId === params.documentId &&
        (params.version === undefined || rec.metadata.version === params.version)
      ) {
        ids.push(rec.id);
      }
    }
    return ids;
  }

  size(): number {
    return this.records.size;
  }
}

// ---------- Hybrid Search & Reranking Interface ----------

export interface RerankerCandidate {
  chunk: KnowledgeChunkRecord;
  baseScore: number;
  matchType: "semantic" | "lexical" | "hybrid";
}

export interface RerankerAdapter {
  readonly isActive: boolean;
  readonly modelName: string;
  rerank(query: string, candidates: RerankerCandidate[]): Promise<RerankerCandidate[]>;
}

export const NOOP_RERANKER: RerankerAdapter = {
  isActive: false,
  modelName: "none (reranking not configured)",
  async rerank(_query, candidates) {
    return candidates;
  },
};

const LEXICAL_STOP_WORDS = new Set([
  "czy",
  "jak",
  "jaka",
  "jaki",
  "jakie",
  "ile",
  "jest",
  "macie",
  "mozna",
  "kiedy",
  "gdzie",
  "na",
  "do",
  "od",
  "po",
  "ze",
  "za",
  "the",
  "what",
  "how",
  "are",
  "your",
  "does",
  "can",
  "for",
  "and",
  "in",
  "on",
  "of",
  "to",
  "is",
  "it",
  "at",
]);

function normalizeLexicalText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l");
}

function createQueryLexicalScorer(
  query: string
): (text: string) => { score: number; exactCodeHit: boolean } {
  const normQuery = normalizeLexicalText(query);
  const rawTokens = Array.from(new Set(normQuery.match(/[a-z0-9][a-z0-9._/-]{1,}/g) ?? []));
  const prepared: Array<{ tok: string; isCodeLike: boolean; weight: number }> = [];
  let maxPossible = 0;

  for (const tok of rawTokens) {
    if (LEXICAL_STOP_WORDS.has(tok)) continue;
    const isCodeLike = /\d/.test(tok) || /[-_/]/.test(tok);
    const weight = isCodeLike ? 1.8 : 1.0;
    prepared.push({ tok, isCodeLike, weight });
    maxPossible += weight;
  }

  if (prepared.length === 0) {
    return () => ({ score: 0, exactCodeHit: false });
  }

  const denom = Math.max(1, maxPossible);
  return (text: string) => {
    const normText = normalizeLexicalText(text);
    let matched = 0;
    let exactCodeHit = false;
    for (const item of prepared) {
      if (normText.includes(item.tok)) {
        matched += item.weight;
        if (item.isCodeLike && item.tok.length >= 3) exactCodeHit = true;
      }
    }
    return {
      score: Math.min(1, matched / denom),
      exactCodeHit,
    };
  };
}

function buildSafeExcerpt(text: string, maxLen = 280): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  if (singleLine.length <= maxLen) return singleLine;
  const cut = singleLine.lastIndexOf(" ", maxLen - 3);
  return `${singleLine.slice(0, cut > 120 ? cut : maxLen - 3).trim()}...`;
}

export interface HybridRetrievalResult {
  citations: KnowledgeSourceCitation[];
  chunks: KnowledgeChunkRecord[];
  estimatedTokens: number;
  rerankerActive: boolean;
  insufficientEvidence: boolean;
}

/**
 * Runs tenant-isolated hybrid retrieval combining semantic cosine scores from Vectorize
 * with exact lexical / SKU / price / code matching, threshold filtering, deduplication,
 * optional reranking, and strict context token budgeting.
 */
export async function hybridRetrieveKnowledge(params: {
  query: string;
  tenantScope: string;
  assistantId: string;
  embeddingAdapter: EmbeddingAdapter;
  vectorIndex: KnowledgeVectorIndex;
  activeChunksById: Map<string, KnowledgeChunkRecord>;
  topK?: number;
  maxContextTokens?: number;
  minRelevanceScore?: number;
  reranker?: RerankerAdapter;
  disabledDocumentIds?: Set<string>;
}): Promise<HybridRetrievalResult> {
  const trimmedQuery = params.query.trim();
  if (!trimmedQuery) {
    return {
      citations: [],
      chunks: [],
      estimatedTokens: 0,
      rerankerActive: false,
      insufficientEvidence: true,
    };
  }

  const compat = areEmbeddingProfilesCompatible(
    params.embeddingAdapter.profile,
    params.vectorIndex.profile
  );
  if (!compat.compatible) {
    throw new Error(compat.reason ?? "Niezgodny profil embeddingow w wyszukiwaniu.");
  }

  const topK = Math.max(1, Math.min(12, params.topK ?? 5));
  const maxContextTokens = Math.max(200, Math.min(6_000, params.maxContextTokens ?? 2_200));
  const minScore = params.minRelevanceScore ?? 0.25;
  const disabled = params.disabledDocumentIds ?? new Set<string>();

  const emb = await params.embeddingAdapter.embedTexts([trimmedQuery]);
  const queryVec = emb.vectors[0];
  const vectorMatches = await params.vectorIndex.queryVectors({
    vector: queryVec,
    tenantScope: params.tenantScope,
    assistantId: params.assistantId,
    topK: Math.min(20, topK * 3),
    includeStatuses: ["active"],
    profile: params.embeddingAdapter.profile,
  });

  const semanticMap = new Map<string, number>();
  for (const m of vectorMatches) {
    const chunkId = String(m.metadata?.chunkId ?? m.id);
    semanticMap.set(chunkId, Math.max(0, m.score));
  }

  const candidates: RerankerCandidate[] = [];
  const seenContentHashes = new Set<string>();
  const scoreLexical = createQueryLexicalScorer(trimmedQuery);

  for (const [chunkId, chunk] of params.activeChunksById.entries()) {
    if (chunk.tenantScope !== params.tenantScope) continue;
    if (chunk.assistantId !== params.assistantId) continue;
    if (chunk.status !== "active") continue;
    if (disabled.has(chunk.documentId)) continue;
    if (seenContentHashes.has(chunk.contentHash)) continue;

    const semScore = semanticMap.get(chunkId) ?? 0;
    const lex = scoreLexical(`${chunk.documentTitle} ${chunk.sectionTitle ?? ""} ${chunk.text}`);

    const combined =
      lex.exactCodeHit
        ? Math.min(1, semScore * 0.45 + lex.score * 0.55 + 0.12)
        : semScore * 0.65 + lex.score * 0.35;

    // Guard against weak synonym-only false positives (e.g. "ile kosztuje bilet na Marsa?")
    if (lex.score === 0 && semScore < 0.35) continue;
    if (combined < minScore) continue;
    seenContentHashes.add(chunk.contentHash);

    const matchType: "semantic" | "lexical" | "hybrid" =
      semScore >= 0.18 && lex.score >= 0.2
        ? "hybrid"
        : lex.score >= semScore
          ? "lexical"
          : "semantic";

    candidates.push({
      chunk,
      baseScore: Number(combined.toFixed(4)),
      matchType,
    });
  }

  candidates.sort((a, b) => b.baseScore - a.baseScore);

  const reranker = params.reranker ?? NOOP_RERANKER;
  const ranked = reranker.isActive
    ? await reranker.rerank(trimmedQuery, candidates.slice(0, topK * 2))
    : candidates;

  const selectedChunks: KnowledgeChunkRecord[] = [];
  const citations: KnowledgeSourceCitation[] = [];
  let tokenTotal = 0;

  for (const cand of ranked) {
    if (selectedChunks.length >= topK) break;
    if (tokenTotal + cand.chunk.tokenCount > maxContextTokens && selectedChunks.length > 0) {
      continue;
    }
    tokenTotal += cand.chunk.tokenCount;
    selectedChunks.push(cand.chunk);
    citations.push({
      citationIndex: citations.length + 1,
      documentId: cand.chunk.documentId,
      documentTitle: cand.chunk.documentTitle,
      chunkId: cand.chunk.chunkId,
      sourcePage: cand.chunk.sourcePage,
      sectionTitle: cand.chunk.sectionTitle,
      excerpt: buildSafeExcerpt(cand.chunk.text),
      score: cand.baseScore,
      matchType: cand.matchType,
    });
  }

  return {
    citations,
    chunks: selectedChunks,
    estimatedTokens: tokenTotal,
    rerankerActive: reranker.isActive,
    insufficientEvidence: citations.length === 0,
  };
}
