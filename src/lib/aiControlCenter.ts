/**
 * Phase 23.2 Unified AI Control Center - Single Source of Truth.
 *
 * Security & honesty invariants:
 * - Zero raw API keys, secret values, tokens, or partial key masks stored or returned.
 * - Zero fake statistics, fake percentages, fake costs, or fabricated "Connected" badges.
 * - Model compatibility guards strictly block invalid pairings (e.g. embedding model for chat,
 *   non-vision model for vision, or temperature override on unsupported models).
 * - Feature profiles (`lisek`, `customer_assistants`, `knowledge_embeddings`, `agent_tools`,
 *   `admin_testing`) remain isolated so disabling one never breaks the others.
 * - Global kill switch overrides every feature profile immediately on the server.
 * - Default values for `lisek` preserve existing `/api/ai/route.ts` behavior verbatim.
 */

import {
  AI_MODEL_CATALOG,
  AI_PROVIDER_REGISTRY,
  isManagedAiProviderId,
  type ManagedAiProviderId,
} from "./aiProviderRegistry";
import { assertNoSecretFields } from "./aiProviderManagerTypes";
import { sanitizeSingleLine } from "./apiSecurity";

export type UnifiedAiStatus =
  | "configured"
  | "connected"
  | "active"
  | "degraded"
  | "rate_limited"
  | "missing_secret"
  | "missing_binding"
  | "disabled"
  | "not_tested";

export type AiFeatureProfileId =
  | "lisek"
  | "customer_assistants"
  | "knowledge_embeddings"
  | "agent_tools"
  | "admin_testing";

export const AI_FEATURE_PROFILE_IDS: readonly AiFeatureProfileId[] = [
  "lisek",
  "customer_assistants",
  "knowledge_embeddings",
  "agent_tools",
  "admin_testing",
];

export type AiTaskKind = "chat" | "vision" | "embeddings" | "structured_json" | "tool_calling";

export interface ModelCapabilityProfile {
  modelId: string;
  provider: ManagedAiProviderId;
  displayName: string;
  supportsChat: boolean;
  supportsTemperature: boolean;
  supportsStreaming: boolean;
  supportsVision: boolean;
  supportsEmbeddings: boolean;
  supportsReasoning: boolean;
  supportsToolCalling: boolean;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  isFreeTierDocumented: boolean;
  status: "active" | "preview" | "deprecated";
  source: "official_docs_catalog";
  lastVerifiedAt: string;
  notes: string;
}

export interface AiFeatureProfileConfig {
  id: AiFeatureProfileId;
  label: string;
  description: string;
  enabled: boolean;
  taskKind: AiTaskKind;
  provider: ManagedAiProviderId;
  modelId: string;
  primaryKeyId: string | null;
  primaryBindingName: string | null;
  fallbackEnabled: boolean;
  fallbackProvider: ManagedAiProviderId | null;
  fallbackModelId: string | null;
  fallbackKeyId: string | null;
  fallbackBindingName: string | null;
  maxAttempts: number;
  timeoutMs: number;
  maxOutputTokens: number;
  maxMessageChars: number;
  maxHistoryMessages: number;
  requestsPerMinute: number;
  dailyLimit: number;
  monthlyLimit: number;
  temperature: number | null;
  updatedAt: string;
  updatedByUid: string | null;
}

export interface LisekAiBehaviorSettings {
  widgetVisible: boolean;
  mode: "guide" | "support" | "maintenance";
  language: "auto" | "pl" | "en";
  tone: "friendly_concise" | "formal_concise" | "technical_concise";
  maxReplySentences: number;
  systemPromptOverride: string | null;
  allowedFeatures: {
    streaming: boolean;
    toolNavigation: boolean;
    blogGuides: boolean;
    injectionGuard: boolean;
  };
}

export type UnifiedUsageSource =
  | "provider_actual"
  | "local_usage"
  | "estimated"
  | "unavailable";

export type UsageRangeKey = "today" | "7d" | "30d" | "month";

export interface UnifiedUsageEvent {
  eventId: string;
  featureId: AiFeatureProfileId;
  provider: ManagedAiProviderId;
  modelId: string;
  keyDisplayName: string | null;
  quotaGroupId: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  latencyMs: number;
  status: "ok" | "error" | "rate_limited" | "timeout";
  errorCode: string | null;
  dataSource: UnifiedUsageSource;
  costUsd: number | null;
  currency: "USD" | null;
  pricingLabel: "free_documented" | "estimated" | "unavailable";
  timestamp: string;
}

export interface UnifiedUsageAggregate {
  range: UsageRangeKey;
  hasData: boolean;
  requests: number;
  errors: number;
  rateLimits: number;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  avgLatencyMs: number | null;
  dataSources: UnifiedUsageSource[];
  byProvider: Record<
    string,
    { requests: number; errors: number; totalTokens: number | null; avgLatencyMs: number | null }
  >;
  byFeature: Record<
    string,
    { requests: number; errors: number; totalTokens: number | null }
  >;
  estimatedCostUsd: number | null;
  costNote: string;
}

export type DiagnosticAreaStatus =
  | "active"
  | "configured"
  | "in_memory_only"
  | "disabled"
  | "missing_config"
  | "degraded"
  | "not_tested";

export interface SystemDiagnosticArea {
  areaId:
    | "auth_rbac"
    | "ai_runtime"
    | "providers"
    | "keys_secrets"
    | "models_lisek"
    | "embeddings_rag"
    | "vectorize"
    | "r2_storage"
    | "firestore"
    | "queues_jobs"
    | "recent_errors"
    | "manual_checks";
  order: number;
  title: string;
  status: DiagnosticAreaStatus;
  summary: string;
  details: string;
  metrics?: Record<string, string | number | boolean | null>;
}

export interface DiagnosticRunRecord {
  checkedAt: string;
  actorUid: string;
  paidAiCallsExecuted: false;
  healthyAreasCount: number;
  totalAreasCount: number;
  warningsCount: number;
  note: string;
}

export interface SystemDiagnosticsReport {
  generatedAt: string;
  areas: SystemDiagnosticArea[];
  recentErrors: Array<{
    source: "usage_ledger" | "agent_audit";
    code: string;
    target: string;
    timestamp: string;
  }>;
  lastDiagnosticRun: DiagnosticRunRecord | null;
}

export interface AiControlAuditEntry {
  auditId: string;
  actorUid: string;
  actorRole: string;
  action:
    | "global_kill_switch_updated"
    | "profile_updated"
    | "lisek_settings_updated"
    | "lisek_connection_tested"
    | "diagnostics_checked";
  targetId: string;
  reason: string;
  timestamp: string;
}

export const DEFAULT_LISEK_MODEL_GEMINI = "gemini-flash-lite-latest";
export const DEFAULT_LISEK_MODEL_GROQ = "openai/gpt-oss-20b";

export const LISEK_DEFAULT_SYSTEM_PROMPT =
  "Jestes Liskiem - przyjaznym pomocnikiem serwisu CalcuPDF (calcupdf.com). Odpowiadaj krotko (max 5 zdan), konkretnie, w jezyku uzytkownika (PL lub EN). Kieruj uzytkownika do wlasciwego narzedzia i podawaj sciezke. Nie udzielaj wiazacych porad prawnych ani podatkowych i nie pros o dane osobowe.";

let cachedUnifiedCatalog: ModelCapabilityProfile[] | null = null;
let cachedUnifiedModelMap: Map<string, ModelCapabilityProfile> | null = null;

function ensureUnifiedCatalogCache(): {
  list: ModelCapabilityProfile[];
  byKey: Map<string, ModelCapabilityProfile>;
} {
  if (cachedUnifiedCatalog && cachedUnifiedModelMap) {
    return { list: cachedUnifiedCatalog, byKey: cachedUnifiedModelMap };
  }

  const catalogModels: ModelCapabilityProfile[] = AI_MODEL_CATALOG.map((m) => ({
    modelId: m.modelId,
    provider: m.provider,
    displayName: m.displayName,
    supportsChat: m.capabilities.includes("chat"),
    supportsTemperature: m.capabilities.includes("chat"),
    supportsStreaming: m.provider !== "cloudflare_workers_ai",
    supportsVision: m.supportedInput.includes("image"),
    supportsEmbeddings: false,
    supportsReasoning: m.capabilities.includes("reasoning"),
    supportsToolCalling: m.capabilities.includes("tool_calling"),
    contextWindow: m.contextWindow,
    maxOutputTokens: m.maxOutputTokens,
    isFreeTierDocumented: m.provider !== "openrouter" || m.modelId.includes(":free"),
    status: m.status,
    source: m.source,
    lastVerifiedAt: m.lastVerifiedAt,
    notes: m.notes,
  }));

  // Dedicated embedding models (must NOT be assigned to chat tasks)
  const embeddingModels: ModelCapabilityProfile[] = [
    {
      modelId: "text-embedding-004",
      provider: "gemini",
      displayName: "Google Text Embedding 004",
      supportsChat: false,
      supportsTemperature: false,
      supportsStreaming: false,
      supportsVision: false,
      supportsEmbeddings: true,
      supportsReasoning: false,
      supportsToolCalling: false,
      contextWindow: 2_048,
      maxOutputTokens: null,
      isFreeTierDocumented: true,
      status: "active",
      source: "official_docs_catalog",
      lastVerifiedAt: "2026-12-24",
      notes: "Wylacznie do embeddingow RAG (Knowledge Base). Niedozwolony jako model czatu.",
    },
    {
      modelId: "@cf/baai/bge-base-en-v1.5",
      provider: "cloudflare_workers_ai",
      displayName: "BGE Base EN v1.5 (Workers AI Embeddings)",
      supportsChat: false,
      supportsTemperature: false,
      supportsStreaming: false,
      supportsVision: false,
      supportsEmbeddings: true,
      supportsReasoning: false,
      supportsToolCalling: false,
      contextWindow: 512,
      maxOutputTokens: null,
      isFreeTierDocumented: true,
      status: "active",
      source: "official_docs_catalog",
      lastVerifiedAt: "2026-12-24",
      notes: "Wylacznie do embeddingow wektorowych w Workers AI (pula 10 000 Neuronow/dzien).",
    },
  ];

  cachedUnifiedCatalog = [...catalogModels, ...embeddingModels];
  cachedUnifiedModelMap = new Map(
    cachedUnifiedCatalog.map((m) => [`${m.provider}:${m.modelId}`, m])
  );
  return { list: cachedUnifiedCatalog, byKey: cachedUnifiedModelMap };
}

/**
 * Extended model capability catalog derived from the single Phase 19 AI_MODEL_CATALOG
 * plus documented embedding models for RAG compatibility checks.
 */
export function getUnifiedModelCatalog(): ModelCapabilityProfile[] {
  return [...ensureUnifiedCatalogCache().list];
}

export function findUnifiedModel(
  provider: ManagedAiProviderId,
  modelId: string
): ModelCapabilityProfile | null {
  return ensureUnifiedCatalogCache().byKey.get(`${provider}:${modelId}`) ?? null;
}

/**
 * Strict compatibility guard: prevents assigning embedding models to chat,
 * non-vision models to vision tasks, or temperature overrides to non-temperature models.
 */
export function validateModelCompatibility(params: {
  provider: ManagedAiProviderId;
  modelId: string;
  taskKind: AiTaskKind;
  temperature?: number | null;
}): { ok: true; model: ModelCapabilityProfile } | { ok: false; code: string; error: string } {
  const model = findUnifiedModel(params.provider, params.modelId);
  if (!model) {
    return {
      ok: false,
      code: "UNKNOWN_MODEL",
      error: "Wybrany model nie znajduje sie w centralnym katalogu dla tego dostawcy.",
    };
  }
  if (params.taskKind === "embeddings" && !model.supportsEmbeddings) {
    return {
      ok: false,
      code: "MODEL_NOT_EMBEDDING",
      error: `Model ${model.displayName} nie obsluguje generowania embeddingow.`,
    };
  }
  if (params.taskKind !== "embeddings" && !model.supportsChat) {
    return {
      ok: false,
      code: "EMBEDDING_MODEL_FOR_CHAT",
      error: `Model ${model.displayName} jest modelem embeddingowym i nie moze byc uzyty do rozmow.`,
    };
  }
  if (params.taskKind === "vision" && !model.supportsVision) {
    return {
      ok: false,
      code: "MODEL_NO_VISION",
      error: `Model ${model.displayName} nie obsluguje przetwarzania obrazow (vision).`,
    };
  }
  if (params.taskKind === "tool_calling" && !model.supportsToolCalling) {
    return {
      ok: false,
      code: "MODEL_NO_TOOLS",
      error: `Model ${model.displayName} nie obsluguje wywolywania narzedzi (tool calling).`,
    };
  }
  if (
    params.temperature !== undefined &&
    params.temperature !== null &&
    (!Number.isFinite(params.temperature) || params.temperature < 0 || params.temperature > 2)
  ) {
    return {
      ok: false,
      code: "INVALID_TEMPERATURE",
      error: "Temperatura musi miescic sie w przedziale 0.0 - 2.0.",
    };
  }
  if (
    params.temperature !== undefined &&
    params.temperature !== null &&
    !model.supportsTemperature
  ) {
    return {
      ok: false,
      code: "TEMPERATURE_UNSUPPORTED",
      error: `Model ${model.displayName} nie obsluguje ustawienia temperatury.`,
    };
  }
  return { ok: true, model };
}

/**
 * Honest unified status resolver: NEVER returns `connected` without a real passing test,
 * NEVER returns `active` without real usage on an enabled profile.
 */
export function resolveHonestStatus(params: {
  enabled: boolean;
  bindingAvailable: boolean;
  integrationType: "api_key" | "cloudflare_binding";
  lastTestStatus?: string | null;
  hasRecentSuccessfulUsage?: boolean;
}): UnifiedAiStatus {
  if (!params.enabled) return "disabled";
  if (!params.bindingAvailable) {
    return params.integrationType === "cloudflare_binding"
      ? "missing_binding"
      : "missing_secret";
  }
  if (params.lastTestStatus === "rate_limited") return "rate_limited";
  if (
    params.lastTestStatus === "authentication_failed" ||
    params.lastTestStatus === "provider_unavailable" ||
    params.lastTestStatus === "timeout"
  ) {
    return "degraded";
  }
  if (params.hasRecentSuccessfulUsage) return "active";
  if (params.lastTestStatus === "connected") return "connected";
  if (params.lastTestStatus === "not_tested" || !params.lastTestStatus) {
    return "not_tested";
  }
  return "configured";
}

function createDefaultProfiles(): Record<AiFeatureProfileId, AiFeatureProfileConfig> {
  const now = "";
  return {
    lisek: {
      id: "lisek",
      label: "Lisek AI (Pomocnik CalcuPDF)",
      description:
        "Publiczny pomocnik przewodnik po narzedziach, kalkulatorach i poradnikach CalcuPDF (/api/ai).",
      enabled: true,
      taskKind: "chat",
      provider: "gemini",
      modelId: DEFAULT_LISEK_MODEL_GEMINI,
      primaryKeyId: null,
      primaryBindingName: "GEMINI_API_KEY",
      fallbackEnabled: true,
      fallbackProvider: "groq",
      fallbackModelId: DEFAULT_LISEK_MODEL_GROQ,
      fallbackKeyId: null,
      fallbackBindingName: "GROQ_API_KEY",
      maxAttempts: 2,
      timeoutMs: 12_000,
      maxOutputTokens: 400,
      maxMessageChars: 800,
      maxHistoryMessages: 8,
      requestsPerMinute: 10,
      dailyLimit: 20,
      monthlyLimit: 600,
      temperature: 0.4,
      updatedAt: now,
      updatedByUid: null,
    },
    customer_assistants: {
      id: "customer_assistants",
      label: "Asystenci AI (Klienci / Runtime)",
      description:
        "Silnik rozmow dla publicznych i firmowych asystentow utworzonych w Assistant Studio (PHASE 21).",
      enabled: false,
      taskKind: "chat",
      provider: "gemini",
      modelId: "gemini-2.5-flash",
      primaryKeyId: null,
      primaryBindingName: "GEMINI_API_KEY_PRIMARY",
      fallbackEnabled: false,
      fallbackProvider: "groq",
      fallbackModelId: "llama-3.3-70b-versatile",
      fallbackKeyId: null,
      fallbackBindingName: "GROQ_API_KEY_PRIMARY",
      maxAttempts: 2,
      timeoutMs: 15_000,
      maxOutputTokens: 800,
      maxMessageChars: 2_000,
      maxHistoryMessages: 10,
      requestsPerMinute: 20,
      dailyLimit: 100,
      monthlyLimit: 2_000,
      temperature: 0.3,
      updatedAt: now,
      updatedByUid: null,
    },
    knowledge_embeddings: {
      id: "knowledge_embeddings",
      label: "Knowledge Base & Embeddings (RAG)",
      description:
        "Indeksowanie dokumentow firmowych dla wyszukiwania semantycznego (PHASE 22).",
      enabled: false,
      taskKind: "embeddings",
      provider: "gemini",
      modelId: "text-embedding-004",
      primaryKeyId: null,
      primaryBindingName: "GEMINI_API_KEY_PRIMARY",
      fallbackEnabled: false,
      fallbackProvider: "cloudflare_workers_ai",
      fallbackModelId: "@cf/baai/bge-base-en-v1.5",
      fallbackKeyId: null,
      fallbackBindingName: "AI",
      maxAttempts: 1,
      timeoutMs: 10_000,
      maxOutputTokens: 0,
      maxMessageChars: 8_000,
      maxHistoryMessages: 1,
      requestsPerMinute: 30,
      dailyLimit: 200,
      monthlyLimit: 5_000,
      temperature: null,
      updatedAt: now,
      updatedByUid: null,
    },
    agent_tools: {
      id: "agent_tools",
      label: "Narzedzia Agentow AI (Handoff & Lead)",
      description:
        "Kontrolowane wywolania narzedzi z walidacja schematu i przekazaniem sprawy czlowiekowi (PHASE 23).",
      enabled: false,
      taskKind: "tool_calling",
      provider: "gemini",
      modelId: "gemini-2.5-flash",
      primaryKeyId: null,
      primaryBindingName: "GEMINI_API_KEY_PRIMARY",
      fallbackEnabled: false,
      fallbackProvider: null,
      fallbackModelId: null,
      fallbackKeyId: null,
      fallbackBindingName: null,
      maxAttempts: 1,
      timeoutMs: 12_000,
      maxOutputTokens: 600,
      maxMessageChars: 2_000,
      maxHistoryMessages: 8,
      requestsPerMinute: 10,
      dailyLimit: 50,
      monthlyLimit: 1_000,
      temperature: 0.2,
      updatedAt: now,
      updatedByUid: null,
    },
    admin_testing: {
      id: "admin_testing",
      label: "Testy Administratora (Diagnostyka)",
      description:
        "Beztokenowe testy polaczenia i kontrolowane testy jakosci wykonywane w panelu administratora.",
      enabled: true,
      taskKind: "chat",
      provider: "gemini",
      modelId: "gemini-2.5-flash-lite",
      primaryKeyId: null,
      primaryBindingName: "GEMINI_API_KEY",
      fallbackEnabled: false,
      fallbackProvider: null,
      fallbackModelId: null,
      fallbackKeyId: null,
      fallbackBindingName: null,
      maxAttempts: 1,
      timeoutMs: 10_000,
      maxOutputTokens: 256,
      maxMessageChars: 1_000,
      maxHistoryMessages: 4,
      requestsPerMinute: 12,
      dailyLimit: 50,
      monthlyLimit: 500,
      temperature: 0.2,
      updatedAt: now,
      updatedByUid: null,
    },
  };
}

function createDefaultLisekSettings(): LisekAiBehaviorSettings {
  return {
    widgetVisible: true,
    mode: "guide",
    language: "auto",
    tone: "friendly_concise",
    maxReplySentences: 5,
    systemPromptOverride: null,
    allowedFeatures: {
      streaming: true,
      toolNavigation: true,
      blogGuides: true,
      injectionGuard: true,
    },
  };
}

export function rangeStartMs(range: UsageRangeKey, nowMs = Date.now()): number {
  const d = new Date(nowMs);
  if (range === "today") {
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  if (range === "7d") return nowMs - 7 * 24 * 60 * 60_000;
  if (range === "30d") return nowMs - 30 * 24 * 60 * 60_000;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

/**
 * Strictly honest usage aggregator. Returns `hasData: false` and nulls when no real
 * events exist - NEVER fabricates charts, percentages, or provider billing figures.
 */
export function buildUnifiedUsageSnapshot(
  events: readonly UnifiedUsageEvent[],
  range: UsageRangeKey,
  nowMs = Date.now()
): UnifiedUsageAggregate {
  const cutoff = rangeStartMs(range, nowMs);

  let matchedCount = 0;
  let errors = 0;
  let rateLimits = 0;
  let inputSum = 0;
  let hasInput = false;
  let outputSum = 0;
  let hasOutput = false;
  let totalSum = 0;
  let hasTotal = false;
  let latencySum = 0;
  let costSum = 0;
  let hasCost = false;
  const sourceSet = new Set<UnifiedUsageSource>();
  const byProvider: UnifiedUsageAggregate["byProvider"] = {};
  const byFeature: UnifiedUsageAggregate["byFeature"] = {};

  for (const e of events) {
    if (Date.parse(e.timestamp) < cutoff) continue;
    matchedCount++;
    sourceSet.add(e.dataSource);
    latencySum += e.latencyMs;
    if (e.status === "error" || e.status === "timeout") errors++;
    if (e.status === "rate_limited") rateLimits++;
    if (typeof e.inputTokens === "number") {
      inputSum += e.inputTokens;
      hasInput = true;
    }
    if (typeof e.outputTokens === "number") {
      outputSum += e.outputTokens;
      hasOutput = true;
    }
    if (typeof e.totalTokens === "number") {
      totalSum += e.totalTokens;
      hasTotal = true;
    }
    if (typeof e.costUsd === "number" && e.currency === "USD") {
      costSum += e.costUsd;
      hasCost = true;
    }

    const pEntry = byProvider[e.provider] ?? {
      requests: 0,
      errors: 0,
      totalTokens: null,
      avgLatencyMs: 0,
    };
    pEntry.requests += 1;
    if (e.status === "error" || e.status === "timeout") pEntry.errors += 1;
    if (typeof e.totalTokens === "number") {
      pEntry.totalTokens = (pEntry.totalTokens ?? 0) + e.totalTokens;
    }
    pEntry.avgLatencyMs = (pEntry.avgLatencyMs ?? 0) + e.latencyMs;
    byProvider[e.provider] = pEntry;

    const fEntry = byFeature[e.featureId] ?? {
      requests: 0,
      errors: 0,
      totalTokens: null,
    };
    fEntry.requests += 1;
    if (e.status === "error" || e.status === "timeout") fEntry.errors += 1;
    if (typeof e.totalTokens === "number") {
      fEntry.totalTokens = (fEntry.totalTokens ?? 0) + e.totalTokens;
    }
    byFeature[e.featureId] = fEntry;
  }

  if (matchedCount === 0) {
    return {
      range,
      hasData: false,
      requests: 0,
      errors: 0,
      rateLimits: 0,
      inputTokens: null,
      outputTokens: null,
      totalTokens: null,
      avgLatencyMs: null,
      dataSources: [],
      byProvider: {},
      byFeature: {},
      estimatedCostUsd: null,
      costNote: "No data - brak zarejestrowanych zapytan w tym okresie.",
    };
  }

  for (const k of Object.keys(byProvider)) {
    const p = byProvider[k];
    p.avgLatencyMs = Math.round((p.avgLatencyMs ?? 0) / p.requests);
  }

  return {
    range,
    hasData: true,
    requests: matchedCount,
    errors,
    rateLimits,
    inputTokens: hasInput ? inputSum : null,
    outputTokens: hasOutput ? outputSum : null,
    totalTokens: hasTotal ? totalSum : null,
    avgLatencyMs: Math.round(latencySum / matchedCount),
    dataSources: Array.from(sourceSet),
    byProvider,
    byFeature,
    estimatedCostUsd: hasCost ? Number(costSum.toFixed(6)) : null,
    costNote: hasCost
      ? "Estimated - wartosc orientacyjna obliczona wg udokumentowanego cennika USD."
      : "No cost data - brak zweryfikowanego kosztu lub modele w warstwie darmowej.",
  };
}

function makeId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `${prefix}_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}`;
}

export class AiControlCenterStore {
  private globalKillSwitch = false;
  private readonly profiles: Record<AiFeatureProfileId, AiFeatureProfileConfig> =
    createDefaultProfiles();
  private lisekSettings: LisekAiBehaviorSettings = createDefaultLisekSettings();
  private readonly usageEvents: UnifiedUsageEvent[] = [];
  private readonly auditLog: AiControlAuditEntry[] = [];
  private lastLisekTest: {
    checkedAt: string;
    status: "connected" | "degraded" | "missing_secret" | "rate_limited" | "disabled";
    provider: ManagedAiProviderId | null;
    modelId: string | null;
    keyDisplayName: string | null;
    latencyMs: number | null;
    message: string;
  } | null = null;
  private lastDiagnosticRun: DiagnosticRunRecord | null = null;

  private pushAudit(entry: Omit<AiControlAuditEntry, "auditId" | "timestamp">): void {
    this.auditLog.push({
      ...entry,
      auditId: makeId("ccaud"),
      timestamp: new Date().toISOString(),
    });
    if (this.auditLog.length > 550) {
      this.auditLog.splice(0, this.auditLog.length - 500);
    }
  }

  isGlobalKillSwitchActive(): boolean {
    return this.globalKillSwitch;
  }

  setGlobalKillSwitch(params: {
    active: boolean;
    actorUid: string;
    actorRole: string;
    reason: string;
  }): { ok: true; globalKillSwitch: boolean } | { ok: false; code: string; error: string } {
    const reason = sanitizeSingleLine(params.reason, 200);
    if (reason.length < 3) {
      return { ok: false, code: "REASON_REQUIRED", error: "Podaj powod zmiany (min. 3 znaki)." };
    }
    this.globalKillSwitch = Boolean(params.active);
    this.pushAudit({
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: "global_kill_switch_updated",
      targetId: "global_ai",
      reason: `${this.globalKillSwitch ? "AKTYWOWANO" : "WYŁĄCZONO"} kill switch: ${reason}`,
    });
    return { ok: true, globalKillSwitch: this.globalKillSwitch };
  }

  getProfile(id: AiFeatureProfileId): AiFeatureProfileConfig {
    return { ...this.profiles[id] };
  }

  listProfiles(): AiFeatureProfileConfig[] {
    return AI_FEATURE_PROFILE_IDS.map((id) => ({ ...this.profiles[id] }));
  }

  getLisekSettings(): LisekAiBehaviorSettings {
    return {
      ...this.lisekSettings,
      allowedFeatures: { ...this.lisekSettings.allowedFeatures },
    };
  }

  getLastLisekTest() {
    return this.lastLisekTest ? { ...this.lastLisekTest } : null;
  }

  getLastDiagnosticRun(): DiagnosticRunRecord | null {
    return this.lastDiagnosticRun ? { ...this.lastDiagnosticRun } : null;
  }

  recordDiagnosticRun(
    run: DiagnosticRunRecord,
    actorRole: string,
    reason: string
  ): void {
    this.lastDiagnosticRun = { ...run };
    this.pushAudit({
      actorUid: run.actorUid,
      actorRole,
      action: "diagnostics_checked",
      targetId: "system_12_areas",
      reason: sanitizeSingleLine(reason, 200) || "Reczny przeglad diagnostyki 12 obszarow.",
    });
  }

  recordLisekTestResult(
    res: NonNullable<AiControlCenterStore["lastLisekTest"]>,
    actorUid: string,
    actorRole: string
  ): void {
    this.lastLisekTest = { ...res };
    this.pushAudit({
      actorUid,
      actorRole,
      action: "lisek_connection_tested",
      targetId: "lisek",
      reason: `Wynik testu Liska: ${res.status}`,
    });
  }

  updateProfile(params: {
    id: AiFeatureProfileId;
    patch: Record<string, unknown>;
    actorUid: string;
    actorRole: string;
    reason: string;
  }):
    | { ok: true; profile: AiFeatureProfileConfig }
    | { ok: false; status: 400; code: string; error: string } {
    const reason = sanitizeSingleLine(params.reason, 200);
    if (reason.length < 3) {
      return { ok: false, status: 400, code: "REASON_REQUIRED", error: "Podaj powod zmiany (min. 3 znaki)." };
    }
    const secCheck = assertNoSecretFields(params.patch);
    if (!secCheck.ok) {
      return {
        ok: false,
        status: 400,
        code: "SECRET_FIELD_FORBIDDEN",
        error: "Zabronione pole sekretu w konfiguracji profilu AI.",
      };
    }

    const current = this.profiles[params.id];
    const nextProvider =
      params.patch.provider !== undefined
        ? params.patch.provider
        : current.provider;
    if (!isManagedAiProviderId(nextProvider)) {
      return { ok: false, status: 400, code: "INVALID_PROVIDER", error: "Nieprawidlowy dostawca AI." };
    }

    const nextModelId =
      typeof params.patch.modelId === "string" && params.patch.modelId.trim()
        ? params.patch.modelId.trim()
        : current.modelId;

    const nextTemp =
      params.patch.temperature === null
        ? null
        : typeof params.patch.temperature === "number"
        ? params.patch.temperature
        : current.temperature;

    const compat = validateModelCompatibility({
      provider: nextProvider,
      modelId: nextModelId,
      taskKind: current.taskKind,
      temperature: nextTemp,
    });
    if (!compat.ok) {
      return { ok: false, status: 400, code: compat.code, error: compat.error };
    }

    // Validate fallback model compatibility if fallback is enabled & specified
    const nextFallbackEnabled =
      typeof params.patch.fallbackEnabled === "boolean"
        ? params.patch.fallbackEnabled
        : current.fallbackEnabled;
    const nextFallbackProvider =
      params.patch.fallbackProvider === null
        ? null
        : params.patch.fallbackProvider !== undefined
        ? isManagedAiProviderId(params.patch.fallbackProvider)
          ? params.patch.fallbackProvider
          : null
        : current.fallbackProvider;
    const nextFallbackModelId =
      params.patch.fallbackModelId === null
        ? null
        : typeof params.patch.fallbackModelId === "string" && params.patch.fallbackModelId.trim()
        ? params.patch.fallbackModelId.trim()
        : current.fallbackModelId;

    if (nextFallbackEnabled && nextFallbackProvider && nextFallbackModelId) {
      const fbCompat = validateModelCompatibility({
        provider: nextFallbackProvider,
        modelId: nextFallbackModelId,
        taskKind: current.taskKind,
      });
      if (!fbCompat.ok) {
        return {
          ok: false,
          status: 400,
          code: `FALLBACK_${fbCompat.code}`,
          error: `Model zapasowy: ${fbCompat.error}`,
        };
      }
    }

    const clampInt = (v: unknown, min: number, max: number, fallback: number) =>
      typeof v === "number" && Number.isFinite(v)
        ? Math.max(min, Math.min(max, Math.round(v)))
        : fallback;

    const updated: AiFeatureProfileConfig = {
      ...current,
      enabled: typeof params.patch.enabled === "boolean" ? params.patch.enabled : current.enabled,
      provider: nextProvider,
      modelId: nextModelId,
      primaryBindingName:
        params.patch.primaryBindingName === null
          ? null
          : typeof params.patch.primaryBindingName === "string"
          ? sanitizeSingleLine(params.patch.primaryBindingName, 64)
          : current.primaryBindingName,
      fallbackEnabled: nextFallbackEnabled,
      fallbackProvider: nextFallbackProvider,
      fallbackModelId: nextFallbackModelId,
      fallbackBindingName:
        params.patch.fallbackBindingName === null
          ? null
          : typeof params.patch.fallbackBindingName === "string"
          ? sanitizeSingleLine(params.patch.fallbackBindingName, 64)
          : current.fallbackBindingName,
      maxAttempts: clampInt(params.patch.maxAttempts, 1, 4, current.maxAttempts),
      timeoutMs: clampInt(params.patch.timeoutMs, 2_000, 45_000, current.timeoutMs),
      maxOutputTokens: clampInt(params.patch.maxOutputTokens, 0, 16_384, current.maxOutputTokens),
      maxMessageChars: clampInt(params.patch.maxMessageChars, 100, 32_000, current.maxMessageChars),
      maxHistoryMessages: clampInt(params.patch.maxHistoryMessages, 1, 30, current.maxHistoryMessages),
      requestsPerMinute: clampInt(params.patch.requestsPerMinute, 0, 10_000, current.requestsPerMinute),
      dailyLimit: clampInt(params.patch.dailyLimit, 0, 1_000_000, current.dailyLimit),
      monthlyLimit: clampInt(params.patch.monthlyLimit, 0, 30_000_000, current.monthlyLimit),
      temperature: nextTemp,
      updatedAt: new Date().toISOString(),
      updatedByUid: params.actorUid,
    };

    if (updated.monthlyLimit > 0 && updated.dailyLimit > updated.monthlyLimit) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_LIMIT_RANGE",
        error: "Limit miesieczny musi byc wiekszy lub rowny limitowi dziennemu.",
      };
    }

    this.profiles[params.id] = updated;
    this.pushAudit({
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: "profile_updated",
      targetId: params.id,
      reason,
    });
    return { ok: true, profile: { ...updated } };
  }

  updateLisekSettings(params: {
    patch: Record<string, unknown>;
    actorUid: string;
    actorRole: string;
    reason: string;
  }):
    | { ok: true; settings: LisekAiBehaviorSettings }
    | { ok: false; status: 400; code: string; error: string } {
    const reason = sanitizeSingleLine(params.reason, 200);
    if (reason.length < 3) {
      return { ok: false, status: 400, code: "REASON_REQUIRED", error: "Podaj powod zmiany (min. 3 znaki)." };
    }
    const secCheck = assertNoSecretFields(params.patch);
    if (!secCheck.ok) {
      return {
        ok: false,
        status: 400,
        code: "SECRET_FIELD_FORBIDDEN",
        error: "Zabronione pole sekretu w ustawieniach Liska AI.",
      };
    }

    const cur = this.lisekSettings;
    const rawPrompt = params.patch.systemPromptOverride;
    const systemPromptOverride =
      rawPrompt === null
        ? null
        : typeof rawPrompt === "string"
        ? rawPrompt.replace(/\0/g, "").trim().slice(0, 4_000) || null
        : cur.systemPromptOverride;

    const allowedMode =
      params.patch.mode === "guide" ||
      params.patch.mode === "support" ||
      params.patch.mode === "maintenance"
        ? params.patch.mode
        : cur.mode;

    const allowedLang =
      params.patch.language === "auto" ||
      params.patch.language === "pl" ||
      params.patch.language === "en"
        ? params.patch.language
        : cur.language;

    const allowedTone =
      params.patch.tone === "friendly_concise" ||
      params.patch.tone === "formal_concise" ||
      params.patch.tone === "technical_concise"
        ? params.patch.tone
        : cur.tone;

    const featPatch =
      params.patch.allowedFeatures && typeof params.patch.allowedFeatures === "object"
        ? (params.patch.allowedFeatures as Record<string, unknown>)
        : {};

    this.lisekSettings = {
      widgetVisible:
        typeof params.patch.widgetVisible === "boolean"
          ? params.patch.widgetVisible
          : cur.widgetVisible,
      mode: allowedMode,
      language: allowedLang,
      tone: allowedTone,
      maxReplySentences:
        typeof params.patch.maxReplySentences === "number" &&
        Number.isFinite(params.patch.maxReplySentences)
          ? Math.max(1, Math.min(12, Math.round(params.patch.maxReplySentences)))
          : cur.maxReplySentences,
      systemPromptOverride,
      allowedFeatures: {
        streaming:
          typeof featPatch.streaming === "boolean"
            ? featPatch.streaming
            : cur.allowedFeatures.streaming,
        toolNavigation:
          typeof featPatch.toolNavigation === "boolean"
            ? featPatch.toolNavigation
            : cur.allowedFeatures.toolNavigation,
        blogGuides:
          typeof featPatch.blogGuides === "boolean"
            ? featPatch.blogGuides
            : cur.allowedFeatures.blogGuides,
        injectionGuard:
          typeof featPatch.injectionGuard === "boolean"
            ? featPatch.injectionGuard
            : cur.allowedFeatures.injectionGuard,
      },
    };

    this.pushAudit({
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: "lisek_settings_updated",
      targetId: "lisek_behavior",
      reason,
    });
    return { ok: true, settings: this.getLisekSettings() };
  }

  recordUsage(event: Omit<UnifiedUsageEvent, "eventId" | "timestamp"> & { timestamp?: string }): void {
    this.usageEvents.push({
      ...event,
      eventId: makeId("use"),
      timestamp: event.timestamp ?? new Date().toISOString(),
    });
    if (this.usageEvents.length > 5_200) {
      this.usageEvents.splice(0, this.usageEvents.length - 5_000);
    }
  }

  listUsageEvents(): UnifiedUsageEvent[] {
    return this.usageEvents.map((e) => ({ ...e }));
  }

  getUsageSnapshot(range: UsageRangeKey, nowMs?: number): UnifiedUsageAggregate {
    return buildUnifiedUsageSnapshot(this.usageEvents, range, nowMs);
  }

  listAudit(limit = 60): AiControlAuditEntry[] {
    return this.auditLog
      .slice(-Math.max(1, Math.min(200, limit)))
      .reverse()
      .map((a) => ({ ...a }));
  }

  /**
   * Lists providers with honest status derived strictly from real binding presence,
   * real test outcomes, and real usage ledger events.
   */
  buildProviderOverview(params: {
    bindingAvailability: Readonly<Record<string, boolean>>;
    providerBindings: Readonly<Record<ManagedAiProviderId, readonly string[]>>;
  }) {
    const nowMs = Date.now();
    const todayCutoff = rangeStartMs("today", nowMs);
    return (Object.keys(AI_PROVIDER_REGISTRY) as ManagedAiProviderId[]).map((providerId) => {
      const def = AI_PROVIDER_REGISTRY[providerId];
      const names = params.providerBindings[providerId] ?? [];
      const availableCount = names.filter((b) => Boolean(params.bindingAvailability[b])).length;
      const hasAnyBinding = availableCount > 0;
      const hasRecentUsage = this.usageEvents.some(
        (e) =>
          e.provider === providerId &&
          e.status === "ok" &&
          Date.parse(e.timestamp) >= todayCutoff
      );
      const status = resolveHonestStatus({
        enabled: !this.globalKillSwitch,
        bindingAvailable: hasAnyBinding,
        integrationType: def.integrationType,
        lastTestStatus:
          this.lastLisekTest?.provider === providerId
            ? this.lastLisekTest.status
            : "not_tested",
        hasRecentSuccessfulUsage: hasRecentUsage,
      });
      return {
        id: def.id,
        displayName: def.displayName,
        shortName: def.shortName,
        integrationType: def.integrationType,
        defaultQuotaScope: def.defaultQuotaScope,
        availableBindingsCount: availableCount,
        totalAllowlistedBindings: names.length,
        status,
        pricingVersion: def.pricingVersion,
      };
    });
  }
}

let sharedControlCenterStore: AiControlCenterStore | null = null;

export function getSharedAiControlCenterStore(): AiControlCenterStore {
  if (!sharedControlCenterStore) {
    sharedControlCenterStore = new AiControlCenterStore();
  }
  return sharedControlCenterStore;
}

export function resetSharedAiControlCenterStoreForTest(): void {
  sharedControlCenterStore = new AiControlCenterStore();
}
