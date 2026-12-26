/**
 * Phase 21 Multi-Layer Atomic Quota, Budget Reservation & Usage Accounting.
 *
 * Security & correctness guarantees:
 * - Enforces all 7 layers before any upstream AI provider call:
 *   A. Global provider budget
 *   B. Quota group budget
 *   C. Provider key usage
 *   D. Assistant daily limit
 *   E. Assistant monthly limit
 *   F. Visitor/session daily & per-minute limit
 *   G. Global & per-provider kill switch
 * - Uses reserve -> settle | release lifecycle with TTL expiration so crashed or
 *   timed-out requests never leave permanently leaked budget reservations.
 * - Strictly distinguishes `provider_reported`, `estimated`, and `missing` usage
 *   and never fabricates token counts or costs.
 *
 * Note on deployment scale:
 * - `InMemoryQuotaStore` provides deterministic atomic reservation semantics for
 *   single-instance Node/test runs. Multi-isolate Cloudflare Workers production
 *   MUST back this interface with Durable Objects SQLite or Firestore transactions
 *   (verified via Workerd / Firestore Emulator) before enabling public chat.
 */

import type { ManagedAiProviderId } from "./aiProviderRegistry";
import { AI_PROVIDER_PRICING_VERSION } from "./aiProviderRegistry";
import { getWarsawDayKey } from "./aiDailyQuota";

export type UsageSourceKind = "provider_reported" | "estimated" | "missing";

export interface RuntimeQuotaPolicy {
  globalKillSwitch: boolean;
  providerKillSwitches: Record<ManagedAiProviderId, boolean>;
  suspendedAssistantIds: string[];
  globalDailyMessages: number;
  globalMonthlyMessages: number;
  providerDailyMessages: Record<ManagedAiProviderId, number>;
  quotaGroupDailyMessages: Record<string, number>;
  keyDailyMessages: Record<string, number>;
  assistantDailyMessages: number;
  assistantMonthlyMessages: number;
  visitorDailyMessages: number;
  requestsPerMinute: number;
  maxInputChars: number;
  maxOutputTokens: number;
  reservationTtlMs: number;
  updatedAt: string;
  updatedBy: string | null;
}

export const DEFAULT_RUNTIME_QUOTA_POLICY: RuntimeQuotaPolicy = {
  globalKillSwitch: false,
  providerKillSwitches: {
    gemini: false,
    groq: false,
    cloudflare_workers_ai: false,
    openrouter: false,
  },
  suspendedAssistantIds: [],
  globalDailyMessages: 500,
  globalMonthlyMessages: 10_000,
  providerDailyMessages: {
    gemini: 300,
    groq: 200,
    cloudflare_workers_ai: 150,
    openrouter: 150,
  },
  quotaGroupDailyMessages: {},
  keyDailyMessages: {},
  assistantDailyMessages: 100,
  assistantMonthlyMessages: 2_000,
  visitorDailyMessages: 25,
  requestsPerMinute: 12,
  maxInputChars: 4_000,
  maxOutputTokens: 1_024,
  reservationTtlMs: 90_000,
  updatedAt: "",
  updatedBy: null,
};

export interface RuntimeUsageLedgerEvent {
  requestId: string;
  providerKeyId: string | null;
  provider: ManagedAiProviderId;
  quotaGroupId: string | null;
  model: string;
  assistantId: string;
  ownerUid: string;
  conversationId: string;
  visitorSessionHash: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  latencyMs: number;
  status: "ok" | "error" | "rate_limited" | "timeout" | "aborted";
  errorCode: string | null;
  createdAt: string;
  pricingVersion: string;
  estimatedCostUsd: number | null;
  usageSource: UsageSourceKind;
  usedFallback: boolean;
  isAdminTest: boolean;
}

export interface ReservationInput {
  reservationId: string;
  assistantId: string;
  visitorKey: string;
  provider?: ManagedAiProviderId;
  quotaGroupId?: string | null;
  providerKeyId?: string | null;
  policy: RuntimeQuotaPolicy;
  nowMs?: number;
}

export type ReservationResult =
  | {
      ok: true;
      reservationId: string;
      expiresAtMs: number;
      assistantUsedToday: number;
      assistantLimitToday: number;
      visitorUsedToday: number;
      visitorLimitToday: number;
    }
  | {
      ok: false;
      status: 429 | 503;
      code:
        | "GLOBAL_KILL_SWITCH"
        | "PROVIDER_KILL_SWITCH"
        | "ASSISTANT_SUSPENDED"
        | "RPM_LIMIT_EXCEEDED"
        | "VISITOR_DAILY_LIMIT"
        | "ASSISTANT_DAILY_LIMIT"
        | "ASSISTANT_MONTHLY_LIMIT"
        | "GLOBAL_DAILY_LIMIT"
        | "GLOBAL_MONTHLY_LIMIT"
        | "PROVIDER_DAILY_LIMIT"
        | "QUOTA_GROUP_DAILY_LIMIT"
        | "KEY_DAILY_LIMIT";
      error: string;
      retryAfterSeconds?: number;
    };

interface ActiveReservation {
  id: string;
  buckets: string[];
  minuteKey: string;
  minuteMs: number;
  expiresAtMs: number;
  settled: boolean;
}

export interface QuotaSnapshotForAssistant {
  dayKey: string;
  monthKey: string;
  dailyUsed: number;
  dailyLimit: number;
  monthlyUsed: number;
  monthlyLimit: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  hasEstimatedTokens: boolean;
  hasMissingTokens: boolean;
  estimatedCostUsd: number | null;
  lastActivityAt: string | null;
}

export function utcDayKey(nowMs: number): string {
  return getWarsawDayKey(nowMs);
}

export function utcMonthKey(nowMs: number): string {
  return getWarsawDayKey(nowMs).slice(0, 7);
}

export function estimateTokensFromText(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

/**
 * Computes conservative USD cost estimate ONLY when we have an explicit verified
 * pricing table entry for the model; otherwise returns `null` (never invents cost).
 */
const VERIFIED_MODEL_PRICING_PER_1M_USD: Readonly<
  Record<string, { input: number; output: number }>
> = {
  "gemini-2.5-flash": { input: 0.3, output: 2.5 },
  "gemini-2.5-flash-lite": { input: 0.1, output: 0.4 },
  "gemini-2.5-pro": { input: 1.25, output: 10.0 },
  "openai/gpt-4o-mini": { input: 0.15, output: 0.6 },
  "anthropic/claude-3.5-haiku": { input: 0.8, output: 4.0 },
};

export function estimateCostUsdHonest(
  model: string,
  inputTokens: number | null,
  outputTokens: number | null
): number | null {
  const rate = VERIFIED_MODEL_PRICING_PER_1M_USD[model];
  if (!rate) return null;
  if (inputTokens === null || outputTokens === null) return null;
  if (!Number.isFinite(inputTokens) || !Number.isFinite(outputTokens)) return null;
  const cost = (inputTokens / 1_000_000) * rate.input + (outputTokens / 1_000_000) * rate.output;
  return Number(cost.toFixed(6));
}

/**
 * Atomic in-memory quota & usage store for single-process runtime and unit tests.
 */
export class InMemoryQuotaStore {
  private readonly settledCounts = new Map<string, number>();
  private readonly activeReservations = new Map<string, ActiveReservation>();
  private readonly minuteHits = new Map<string, number[]>();
  private readonly ledger: RuntimeUsageLedgerEvent[] = [];

  private pruneExpired(nowMs: number): void {
    for (const [id, res] of this.activeReservations.entries()) {
      if (res.expiresAtMs <= nowMs) {
        this.activeReservations.delete(id);
      }
    }
    const cutoff = nowMs - 60_000;
    for (const [key, list] of this.minuteHits.entries()) {
      const fresh = list.filter((t) => t > cutoff);
      if (fresh.length === 0) this.minuteHits.delete(key);
      else this.minuteHits.set(key, fresh);
    }
  }

  private countBucket(bucket: string): number {
    let total = this.settledCounts.get(bucket) ?? 0;
    for (const res of this.activeReservations.values()) {
      if (!res.settled && res.buckets.includes(bucket)) {
        total += 1;
      }
    }
    return total;
  }

  reserve(input: ReservationInput): ReservationResult {
    const nowMs = input.nowMs ?? Date.now();
    this.pruneExpired(nowMs);

    const { policy, assistantId, visitorKey, provider, quotaGroupId, providerKeyId } = input;

    if (policy.globalKillSwitch) {
      return {
        ok: false,
        status: 503,
        code: "GLOBAL_KILL_SWITCH",
        error: "Silnik rozmow AI jest tymczasowo wstrzymany przez administratora.",
      };
    }

    if (policy.suspendedAssistantIds.includes(assistantId)) {
      return {
        ok: false,
        status: 503,
        code: "ASSISTANT_SUSPENDED",
        error: "Ten asystent AI zostal tymczasowo zawieszony przez administratora.",
      };
    }

    if (provider && policy.providerKillSwitches[provider]) {
      return {
        ok: false,
        status: 503,
        code: "PROVIDER_KILL_SWITCH",
        error: "Wybrany dostawca AI jest tymczasowo wylaczony przez administratora.",
      };
    }

    const day = utcDayKey(nowMs);
    const month = utcMonthKey(nowMs);

    // RPM sliding window (60s)
    const minuteKey = `rpm:${assistantId}:${visitorKey}`;
    const hits = this.minuteHits.get(minuteKey) ?? [];
    if (policy.requestsPerMinute <= 0 || hits.length >= policy.requestsPerMinute) {
      return {
        ok: false,
        status: 429,
        code: "RPM_LIMIT_EXCEEDED",
        error: "Zbyt wiele wiadomosci w krotkim czasie. Odczekaj chwile i sprobuj ponownie.",
        retryAfterSeconds: 60,
      };
    }

    const globalDayBucket = `g:d:${day}`;
    const globalMonthBucket = `g:m:${month}`;
    const asstDayBucket = `a:${assistantId}:d:${day}`;
    const asstMonthBucket = `a:${assistantId}:m:${month}`;
    const visitorDayBucket = `v:${assistantId}:${visitorKey}:d:${day}`;

    const buckets = [
      globalDayBucket,
      globalMonthBucket,
      asstDayBucket,
      asstMonthBucket,
      visitorDayBucket,
    ];

    if (this.countBucket(globalDayBucket) >= policy.globalDailyMessages) {
      return {
        ok: false,
        status: 429,
        code: "GLOBAL_DAILY_LIMIT",
        error: "Osiagnieto dzienny limit zapytan platformy AI.",
        retryAfterSeconds: 3600,
      };
    }
    if (this.countBucket(globalMonthBucket) >= policy.globalMonthlyMessages) {
      return {
        ok: false,
        status: 429,
        code: "GLOBAL_MONTHLY_LIMIT",
        error: "Osiagnieto miesieczny limit zapytan platformy AI.",
      };
    }
    if (this.countBucket(asstDayBucket) >= policy.assistantDailyMessages) {
      return {
        ok: false,
        status: 429,
        code: "ASSISTANT_DAILY_LIMIT",
        error: "Ten asystent osiagnal swoj dzienny limit wiadomosci. Sprobuj ponownie jutro.",
        retryAfterSeconds: 3600,
      };
    }
    if (this.countBucket(asstMonthBucket) >= policy.assistantMonthlyMessages) {
      return {
        ok: false,
        status: 429,
        code: "ASSISTANT_MONTHLY_LIMIT",
        error: "Ten asystent osiagnal miesieczny limit wiadomosci.",
      };
    }
    if (this.countBucket(visitorDayBucket) >= policy.visitorDailyMessages) {
      return {
        ok: false,
        status: 429,
        code: "VISITOR_DAILY_LIMIT",
        error: "Osiagnieto dzienny limit wiadomosci dla Twojej sesji.",
        retryAfterSeconds: 3600,
      };
    }

    if (provider) {
      const pBucket = `p:${provider}:d:${day}`;
      const pLimit = policy.providerDailyMessages[provider];
      if (typeof pLimit === "number" && this.countBucket(pBucket) >= pLimit) {
        return {
          ok: false,
          status: 429,
          code: "PROVIDER_DAILY_LIMIT",
          error: "Dzienny limit wybranego dostawcy AI zostal wyczerpany.",
          retryAfterSeconds: 3600,
        };
      }
      buckets.push(pBucket);
    }

    if (quotaGroupId) {
      const qgBucket = `qg:${quotaGroupId}:d:${day}`;
      const qgLimit = policy.quotaGroupDailyMessages[quotaGroupId];
      if (typeof qgLimit === "number" && this.countBucket(qgBucket) >= qgLimit) {
        return {
          ok: false,
          status: 429,
          code: "QUOTA_GROUP_DAILY_LIMIT",
          error: "Grupa limitow dostawcy AI zostala wyczerpana na dzis.",
          retryAfterSeconds: 3600,
        };
      }
      buckets.push(qgBucket);
    }

    if (providerKeyId) {
      const kBucket = `k:${providerKeyId}:d:${day}`;
      const kLimit = policy.keyDailyMessages[providerKeyId];
      if (typeof kLimit === "number" && this.countBucket(kBucket) >= kLimit) {
        return {
          ok: false,
          status: 429,
          code: "KEY_DAILY_LIMIT",
          error: "Dzienny limit wybranego klucza dostawcy AI zostal wyczerpany.",
          retryAfterSeconds: 3600,
        };
      }
      buckets.push(kBucket);
    }

    const expiresAtMs = nowMs + Math.max(5_000, policy.reservationTtlMs);
    this.activeReservations.set(input.reservationId, {
      id: input.reservationId,
      buckets,
      minuteKey,
      minuteMs: nowMs,
      expiresAtMs,
      settled: false,
    });
    this.minuteHits.set(minuteKey, [...hits, nowMs]);

    return {
      ok: true,
      reservationId: input.reservationId,
      expiresAtMs,
      assistantUsedToday: this.countBucket(asstDayBucket),
      assistantLimitToday: policy.assistantDailyMessages,
      visitorUsedToday: this.countBucket(visitorDayBucket),
      visitorLimitToday: policy.visitorDailyMessages,
    };
  }

  /**
   * Commits a reserved slot as consumed and appends the honest ledger event.
   */
  settle(reservationId: string, event: RuntimeUsageLedgerEvent): void {
    const res = this.activeReservations.get(reservationId);
    if (res && !res.settled) {
      res.settled = true;
      for (const bucket of res.buckets) {
        this.settledCounts.set(bucket, (this.settledCounts.get(bucket) ?? 0) + 1);
      }
      this.activeReservations.delete(reservationId);
    }
    this.ledger.unshift({
      ...event,
      pricingVersion: event.pricingVersion || AI_PROVIDER_PRICING_VERSION,
    });
    if (this.ledger.length > 500) {
      this.ledger.length = 500;
    }
  }

  /**
   * Releases an unused reservation on pre-provider failure / abort so budget is not leaked.
   */
  release(reservationId: string): void {
    const res = this.activeReservations.get(reservationId);
    if (!res) return;
    this.activeReservations.delete(reservationId);
    const hits = this.minuteHits.get(res.minuteKey);
    if (hits) {
      const idx = hits.indexOf(res.minuteMs);
      if (idx >= 0) {
        const next = [...hits.slice(0, idx), ...hits.slice(idx + 1)];
        if (next.length === 0) this.minuteHits.delete(res.minuteKey);
        else this.minuteHits.set(res.minuteKey, next);
      }
    }
  }

  getActiveReservationCount(nowMs = Date.now()): number {
    this.pruneExpired(nowMs);
    return this.activeReservations.size;
  }

  listLedger(limit = 100): RuntimeUsageLedgerEvent[] {
    return this.ledger.slice(0, limit);
  }

  getAssistantSummary(
    assistantId: string,
    policy: RuntimeQuotaPolicy,
    nowMs = Date.now()
  ): QuotaSnapshotForAssistant {
    this.pruneExpired(nowMs);
    const dayKey = utcDayKey(nowMs);
    const monthKey = utcMonthKey(nowMs);
    const events = this.ledger.filter((e) => e.assistantId === assistantId);

    let inputTokens = 0;
    let outputTokens = 0;
    let totalTokens = 0;
    let costSum = 0;
    let hasCost = false;
    let hasEstimatedTokens = false;
    let hasMissingTokens = false;

    for (const ev of events) {
      if (typeof ev.inputTokens === "number") inputTokens += ev.inputTokens;
      if (typeof ev.outputTokens === "number") outputTokens += ev.outputTokens;
      if (typeof ev.totalTokens === "number") totalTokens += ev.totalTokens;
      if (typeof ev.estimatedCostUsd === "number") {
        costSum += ev.estimatedCostUsd;
        hasCost = true;
      }
      if (ev.usageSource === "estimated") hasEstimatedTokens = true;
      if (ev.usageSource === "missing") hasMissingTokens = true;
    }

    return {
      dayKey,
      monthKey,
      dailyUsed: this.countBucket(`a:${assistantId}:d:${dayKey}`),
      dailyLimit: policy.assistantDailyMessages,
      monthlyUsed: this.countBucket(`a:${assistantId}:m:${monthKey}`),
      monthlyLimit: policy.assistantMonthlyMessages,
      inputTokens,
      outputTokens,
      totalTokens,
      hasEstimatedTokens,
      hasMissingTokens,
      estimatedCostUsd: hasCost ? Number(costSum.toFixed(6)) : null,
      lastActivityAt: events[0]?.createdAt ?? null,
    };
  }
}
