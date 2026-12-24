/**
 * Limits Manager configuration, boundary validation, quota checks,
 * and Usage Ledger aggregation (strictly honest - zero fake data).
 */

import type { ManagedAiProviderId } from "./aiProviderRegistry";
import type { UsageDataSource, UsageLedgerEntry } from "./aiProviderManagerTypes";

export type LimitActivationState = "active_guard" | "configured_for_future_runtime" | "not_active";

export interface AiSystemLimitsConfig {
  version: number;
  updatedAt: string;
  updatedBy: string | null;

  // Global limits (configured for future AI runtime)
  globalDailyRequests: number;
  globalMonthlyRequests: number;
  requestsPerMinute: number;
  maxMessageChars: number;
  maxOutputTokens: number;

  // Per-provider daily request limits
  providerDailyLimits: Record<ManagedAiProviderId, number>;

  // Per-quota-group daily request overrides (quotaGroupId -> limit)
  quotaGroupDailyLimits: Record<string, number>;

  // Per-key daily request overrides (keyId -> limit)
  keyDailyLimits: Record<string, number>;

  // Future user & assistant runtime limits (clearly flagged as future runtime)
  futureUserDailyRequests: number;
  futureAssistantDailyRequests: number;

  // Routing safety flags
  allowSameProviderFallback: boolean;
  allowCrossProviderFallback: boolean;
  maxRoutingAttempts: number;
}

export const DEFAULT_AI_SYSTEM_LIMITS: AiSystemLimitsConfig = {
  version: 1,
  updatedAt: "",
  updatedBy: null,
  globalDailyRequests: 500,
  globalMonthlyRequests: 10_000,
  requestsPerMinute: 20,
  maxMessageChars: 4_000,
  maxOutputTokens: 1_024,
  providerDailyLimits: {
    gemini: 300,
    groq: 200,
    cloudflare_workers_ai: 150,
    openrouter: 150,
  },
  quotaGroupDailyLimits: {},
  keyDailyLimits: {},
  futureUserDailyRequests: 25,
  futureAssistantDailyRequests: 100,
  allowSameProviderFallback: true,
  allowCrossProviderFallback: false,
  maxRoutingAttempts: 2,
};

export interface LimitFieldDescriptor {
  field: keyof AiSystemLimitsConfig | string;
  label: string;
  scope: "global" | "provider" | "quota_group" | "key" | "user_future" | "assistant_future" | "payload";
  activationState: LimitActivationState;
  min: number;
  max: number;
  note: string;
}

export const LIMIT_FIELD_DESCRIPTORS: readonly LimitFieldDescriptor[] = [
  {
    field: "globalDailyRequests",
    label: "Globalny limit dzienny zapytan",
    scope: "global",
    activationState: "configured_for_future_runtime",
    min: 0,
    max: 1_000_000,
    note: "0 oznacza calkowite wstrzymanie przyszlego ruchu AI. Aktywowany w PHASE 20 wraz z silnikiem rozmow.",
  },
  {
    field: "globalMonthlyRequests",
    label: "Globalny limit miesieczny zapytan",
    scope: "global",
    activationState: "configured_for_future_runtime",
    min: 0,
    max: 30_000_000,
    note: "Musi byc wiekszy lub rowny limitowi dziennemu (chyba ze oba wynosza 0).",
  },
  {
    field: "requestsPerMinute",
    label: "Limit zapytan na minute (RPM)",
    scope: "global",
    activationState: "configured_for_future_runtime",
    min: 0,
    max: 10_000,
    note: "Ochrona przed naglymi skokami ruchu i bledami 429.",
  },
  {
    field: "maxMessageChars",
    label: "Maksymalna dlugosc wiadomosci (znaki)",
    scope: "payload",
    activationState: "configured_for_future_runtime",
    min: 100,
    max: 32_000,
    note: "Chroni koszty tokenow wejsciowych oraz pamiec Workera.",
  },
  {
    field: "maxOutputTokens",
    label: "Maksymalny limit output tokens",
    scope: "payload",
    activationState: "configured_for_future_runtime",
    min: 16,
    max: 16_384,
    note: "Twardy sufit dlugosci pojedynczej odpowiedzi modelu.",
  },
  {
    field: "futureUserDailyRequests",
    label: "Przyszly limit dzienny uzytkownika",
    scope: "user_future",
    activationState: "configured_for_future_runtime",
    min: 0,
    max: 10_000,
    note: "Nieaktywny w PHASE 19 - przygotowany dla przyszlego runtime Asystentow AI.",
  },
  {
    field: "futureAssistantDailyRequests",
    label: "Przyszly limit dzienny asystenta",
    scope: "assistant_future",
    activationState: "configured_for_future_runtime",
    min: 0,
    max: 100_000,
    note: "Nieaktywny w PHASE 19 - przygotowany dla przyszlego runtime Asystentow AI.",
  },
];

function validateBoundedInt(
  raw: unknown,
  min: number,
  max: number,
  fieldLabel: string
): { ok: true; value: number } | { ok: false; error: string } {
  if (typeof raw !== "number" || !Number.isFinite(raw) || Number.isNaN(raw)) {
    return { ok: false, error: `Pole "${fieldLabel}" musi byc poprawna liczba skonczona.` };
  }
  if (!Number.isInteger(raw)) {
    return { ok: false, error: `Pole "${fieldLabel}" musi byc liczba calkowita.` };
  }
  if (raw < min || raw > max) {
    return { ok: false, error: `Pole "${fieldLabel}" musi miescic sie w przedziale ${min}-${max}.` };
  }
  return { ok: true, value: raw };
}

function validateRecordMapLimits(
  raw: unknown,
  fieldLabel: string,
  maxEntries: number
): { ok: true; value: Record<string, number> } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, value: {} };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: `Pole "${fieldLabel}" musi byc mapa identyfikator -> limit.` };
  }
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > maxEntries) {
    return { ok: false, error: `Pole "${fieldLabel}" przekracza limit ${maxEntries} wpisow.` };
  }
  const out: Record<string, number> = {};
  for (const [k, v] of entries) {
    const cleanKey = k.trim();
    if (!/^[a-zA-Z0-9_:-]{2,80}$/.test(cleanKey)) {
      return { ok: false, error: `Nieprawidlowy klucz "${cleanKey.slice(0, 32)}" w ${fieldLabel}.` };
    }
    const check = validateBoundedInt(v, 0, 1_000_000, `${fieldLabel}.${cleanKey}`);
    if (!check.ok) return check;
    out[cleanKey] = check.value;
  }
  return { ok: true, value: out };
}

/**
 * Validates limits payload against all boundary conditions:
 * rejects NaN, Infinity, negative numbers, floats, inconsistent daily > monthly caps, and oversized values.
 */
export function validateAiSystemLimits(
  raw: unknown,
  actorUid: string | null = null,
  nowIso = new Date().toISOString()
): { ok: true; data: AiSystemLimitsConfig } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Nieprawidlowy obiekt konfiguracji limitow." };
  }

  const obj = raw as Record<string, unknown>;

  const globalDaily = validateBoundedInt(obj.globalDailyRequests, 0, 1_000_000, "globalDailyRequests");
  if (!globalDaily.ok) return globalDaily;

  const globalMonthly = validateBoundedInt(obj.globalMonthlyRequests, 0, 30_000_000, "globalMonthlyRequests");
  if (!globalMonthly.ok) return globalMonthly;

  if (globalMonthly.value > 0 && globalDaily.value > globalMonthly.value) {
    return {
      ok: false,
      error: "Globalny limit dzienny nie moze byc wiekszy od globalnego limitu miesiecznego.",
    };
  }

  const rpm = validateBoundedInt(obj.requestsPerMinute, 0, 10_000, "requestsPerMinute");
  if (!rpm.ok) return rpm;

  const maxChars = validateBoundedInt(obj.maxMessageChars, 100, 32_000, "maxMessageChars");
  if (!maxChars.ok) return maxChars;

  const maxOut = validateBoundedInt(obj.maxOutputTokens, 16, 16_384, "maxOutputTokens");
  if (!maxOut.ok) return maxOut;

  const userDaily = validateBoundedInt(obj.futureUserDailyRequests, 0, 10_000, "futureUserDailyRequests");
  if (!userDaily.ok) return userDaily;

  const assistantDaily = validateBoundedInt(
    obj.futureAssistantDailyRequests,
    0,
    100_000,
    "futureAssistantDailyRequests"
  );
  if (!assistantDaily.ok) return assistantDaily;

  const maxAttempts = validateBoundedInt(
    obj.maxRoutingAttempts ?? 2,
    1,
    4,
    "maxRoutingAttempts"
  );
  if (!maxAttempts.ok) return maxAttempts;

  const rawProv = (obj.providerDailyLimits ?? {}) as Record<string, unknown>;
  const providerDailyLimits: Record<ManagedAiProviderId, number> = {
    gemini: DEFAULT_AI_SYSTEM_LIMITS.providerDailyLimits.gemini,
    groq: DEFAULT_AI_SYSTEM_LIMITS.providerDailyLimits.groq,
    cloudflare_workers_ai: DEFAULT_AI_SYSTEM_LIMITS.providerDailyLimits.cloudflare_workers_ai,
    openrouter: DEFAULT_AI_SYSTEM_LIMITS.providerDailyLimits.openrouter,
  };
  for (const pid of ["gemini", "groq", "cloudflare_workers_ai", "openrouter"] as const) {
    const val = rawProv[pid];
    const check = validateBoundedInt(val, 0, 1_000_000, `providerDailyLimits.${pid}`);
    if (!check.ok) return check;
    providerDailyLimits[pid] = check.value;
  }

  const qgCheck = validateRecordMapLimits(obj.quotaGroupDailyLimits, "quotaGroupDailyLimits", 100);
  if (!qgCheck.ok) return qgCheck;

  const keyCheck = validateRecordMapLimits(obj.keyDailyLimits, "keyDailyLimits", 200);
  if (!keyCheck.ok) return keyCheck;

  return {
    ok: true,
    data: {
      version: typeof obj.version === "number" && Number.isInteger(obj.version) && obj.version >= 1 ? obj.version : 1,
      updatedAt: nowIso,
      updatedBy: actorUid,
      globalDailyRequests: globalDaily.value,
      globalMonthlyRequests: globalMonthly.value,
      requestsPerMinute: rpm.value,
      maxMessageChars: maxChars.value,
      maxOutputTokens: maxOut.value,
      providerDailyLimits,
      quotaGroupDailyLimits: qgCheck.value,
      keyDailyLimits: keyCheck.value,
      futureUserDailyRequests: userDaily.value,
      futureAssistantDailyRequests: assistantDaily.value,
      allowSameProviderFallback: obj.allowSameProviderFallback !== false,
      allowCrossProviderFallback: obj.allowCrossProviderFallback === true,
      maxRoutingAttempts: maxAttempts.value,
    },
  };
}

/**
 * Snapshot-consistent limit check (safe when limit changes concurrently with an in-flight request:
 * caller passes the immutable snapshot captured at request admission).
 */
export function evaluateQuotaSnapshot(params: {
  used: number;
  limit: number;
}): { allowed: boolean; remaining: number; reason: string | null } {
  const { used, limit } = params;
  if (!Number.isFinite(used) || !Number.isFinite(limit) || used < 0 || limit < 0) {
    return { allowed: false, remaining: 0, reason: "INVALID_LIMIT_STATE" };
  }
  if (limit === 0) {
    return { allowed: false, remaining: 0, reason: "LIMIT_SET_TO_ZERO" };
  }
  if (used >= limit) {
    return { allowed: false, remaining: 0, reason: "LIMIT_EXCEEDED" };
  }
  return { allowed: true, remaining: limit - used, reason: null };
}

export type UsageWindow = "today" | "7d" | "30d";

export interface UsageBreakdownRow {
  id: string;
  requests: number;
  errors: number;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  avgLatencyMs: number | null;
  dataSource: UsageDataSource;
}

export interface UsageLedgerSummary {
  window: UsageWindow;
  hasData: boolean;
  dataSourceLabel: "Actual" | "Estimated" | "No data";
  totalRequests: number;
  testRequests: number;
  runtimeRequests: number;
  errorCount: number;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  avgLatencyMs: number | null;
  estimatedCostUsd: number | null;
  byProvider: UsageBreakdownRow[];
  byKey: UsageBreakdownRow[];
  byQuotaGroup: UsageBreakdownRow[];
}

function windowStartMs(window: UsageWindow, nowMs: number): number {
  if (window === "today") {
    const d = new Date(nowMs);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0);
  }
  if (window === "7d") return nowMs - 7 * 24 * 60 * 60_000;
  return nowMs - 30 * 24 * 60 * 60_000;
}

function accumulateGroup(
  entries: readonly UsageLedgerEntry[],
  getId: (e: UsageLedgerEntry) => string
): UsageBreakdownRow[] {
  const groups = new Map<
    string,
    {
      requests: number;
      errors: number;
      inputTokens: number;
      hasInput: boolean;
      outputTokens: number;
      hasOutput: boolean;
      totalTokens: number;
      hasTotal: boolean;
      latencySum: number;
      sources: Set<UsageDataSource>;
    }
  >();

  for (const entry of entries) {
    const id = getId(entry);
    const cur = groups.get(id) ?? {
      requests: 0,
      errors: 0,
      inputTokens: 0,
      hasInput: false,
      outputTokens: 0,
      hasOutput: false,
      totalTokens: 0,
      hasTotal: false,
      latencySum: 0,
      sources: new Set<UsageDataSource>(),
    };
    cur.requests += 1;
    if (entry.status !== "ok") cur.errors += 1;
    if (typeof entry.inputTokens === "number" && Number.isFinite(entry.inputTokens)) {
      cur.inputTokens += entry.inputTokens;
      cur.hasInput = true;
    }
    if (typeof entry.outputTokens === "number" && Number.isFinite(entry.outputTokens)) {
      cur.outputTokens += entry.outputTokens;
      cur.hasOutput = true;
    }
    if (typeof entry.totalTokens === "number" && Number.isFinite(entry.totalTokens)) {
      cur.totalTokens += entry.totalTokens;
      cur.hasTotal = true;
    }
    cur.latencySum += Math.max(0, entry.latencyMs);
    cur.sources.add(entry.dataSource);
    groups.set(id, cur);
  }

  return Array.from(groups.entries())
    .map(([id, g]) => {
      let dataSource: UsageDataSource = "no_data";
      if (g.sources.has("provider_actual")) dataSource = "provider_actual";
      else if (g.sources.has("calcupdf_local_counter")) dataSource = "calcupdf_local_counter";
      else if (g.sources.has("estimated")) dataSource = "estimated";

      return {
        id,
        requests: g.requests,
        errors: g.errors,
        inputTokens: g.hasInput ? g.inputTokens : null,
        outputTokens: g.hasOutput ? g.outputTokens : null,
        totalTokens: g.hasTotal ? g.totalTokens : null,
        avgLatencyMs: g.requests > 0 ? Math.round(g.latencySum / g.requests) : null,
        dataSource,
      };
    })
    .sort((a, b) => b.requests - a.requests);
}

/**
 * Aggregates usage ledger entries honestly.
 * Never fabricates token counts or costs when entries lack provider token telemetry.
 */
export function aggregateUsageLedger(
  entries: readonly UsageLedgerEntry[],
  window: UsageWindow,
  nowMs = Date.now()
): UsageLedgerSummary {
  const start = windowStartMs(window, nowMs);
  const filtered = entries.filter((e) => {
    const t = Date.parse(e.createdAt);
    return Number.isFinite(t) && t >= start && t <= nowMs + 60_000;
  });

  if (filtered.length === 0) {
    return {
      window,
      hasData: false,
      dataSourceLabel: "No data",
      totalRequests: 0,
      testRequests: 0,
      runtimeRequests: 0,
      errorCount: 0,
      inputTokens: null,
      outputTokens: null,
      totalTokens: null,
      avgLatencyMs: null,
      estimatedCostUsd: null,
      byProvider: [],
      byKey: [],
      byQuotaGroup: [],
    };
  }

  let inputSum = 0;
  let hasInput = false;
  let outputSum = 0;
  let hasOutput = false;
  let totalSum = 0;
  let hasTotal = false;
  let costSum = 0;
  let hasCost = false;
  let latencySum = 0;
  let errorCount = 0;
  let testRequests = 0;
  let runtimeRequests = 0;
  let hasActual = false;
  let hasEstimated = false;

  for (const e of filtered) {
    if (e.requestType === "connection_test") testRequests += 1;
    else runtimeRequests += 1;
    if (e.status !== "ok") errorCount += 1;
    latencySum += Math.max(0, e.latencyMs);
    if (typeof e.inputTokens === "number" && Number.isFinite(e.inputTokens)) {
      inputSum += e.inputTokens;
      hasInput = true;
    }
    if (typeof e.outputTokens === "number" && Number.isFinite(e.outputTokens)) {
      outputSum += e.outputTokens;
      hasOutput = true;
    }
    if (typeof e.totalTokens === "number" && Number.isFinite(e.totalTokens)) {
      totalSum += e.totalTokens;
      hasTotal = true;
    }
    if (typeof e.estimatedCostUsd === "number" && Number.isFinite(e.estimatedCostUsd)) {
      costSum += e.estimatedCostUsd;
      hasCost = true;
    }
    if (e.dataSource === "provider_actual" || e.dataSource === "calcupdf_local_counter") {
      hasActual = true;
    } else if (e.dataSource === "estimated") {
      hasEstimated = true;
    }
  }

  const dataSourceLabel: "Actual" | "Estimated" | "No data" = hasActual
    ? "Actual"
    : hasEstimated
      ? "Estimated"
      : "No data";

  return {
    window,
    hasData: true,
    dataSourceLabel,
    totalRequests: filtered.length,
    testRequests,
    runtimeRequests,
    errorCount,
    inputTokens: hasInput ? inputSum : null,
    outputTokens: hasOutput ? outputSum : null,
    totalTokens: hasTotal ? totalSum : null,
    avgLatencyMs: Math.round(latencySum / filtered.length),
    estimatedCostUsd: hasCost ? Number(costSum.toFixed(6)) : null,
    byProvider: accumulateGroup(filtered, (e) => e.provider),
    byKey: accumulateGroup(filtered, (e) => e.providerKeyId),
    byQuotaGroup: accumulateGroup(filtered, (e) => e.quotaGroupId),
  };
}
