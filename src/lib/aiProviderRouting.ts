/**
 * Multi-key AI Provider Routing & Safe Fallback Engine (pure domain logic).
 *
 * Governance & safety guarantees:
 * - Selects keys strictly by provider, environment, enabled state, model allowlist,
 *   real binding availability, primary flag, and ascending numeric priority.
 * - Respects shared `quotaGroupId` boundaries: NEVER hops to another key inside the
 *   same quota group after a 429 rate-limit error (prevents rate-limit loops & ToS abuse).
 * - NEVER retries authentication/authorization/policy errors (401, 403, invalid_key, policy_violation).
 * - Cross-provider fallback executes ONLY when explicitly enabled by the administrator.
 */

import type { ManagedAiProviderId } from "./aiProviderRegistry";
import {
  deriveEffectiveKeyStatus,
  type KeyEnvironment,
  type ProviderKeyRecord,
} from "./aiProviderManagerTypes";

export interface QuotaGroupRuntimeState {
  exhausted: boolean;
  rateLimitedUntilMs?: number;
  usedRequestsToday?: number;
  dailyLimit?: number | null;
}

export interface ProviderRouteRequest {
  preferredProvider: ManagedAiProviderId;
  model: string;
  environment: KeyEnvironment;
  allowSameProviderFallback: boolean;
  allowCrossProviderFallback: boolean;
  fallbackProviders?: readonly ManagedAiProviderId[];
  maxAttempts?: number;
  nowMs?: number;
}

export interface RouteCandidate {
  key: ProviderKeyRecord;
  isFallback: boolean;
  reason: "primary" | "priority_order" | "independent_quota_fallback" | "cross_provider_fallback";
}

export interface RouteRejection {
  keyId: string;
  displayName: string;
  reason:
    | "archived"
    | "disabled"
    | "environment_mismatch"
    | "provider_not_allowed"
    | "missing_binding"
    | "auth_failed"
    | "model_not_allowed"
    | "quota_group_exhausted"
    | "quota_group_rate_limited";
}

export interface ProviderRoutePlan {
  ok: boolean;
  candidates: RouteCandidate[];
  rejected: RouteRejection[];
  maxAttempts: number;
  error: string | null;
}

export type UpstreamErrorKind =
  | "http_401"
  | "http_403"
  | "invalid_key"
  | "policy_violation"
  | "http_429"
  | "http_5xx"
  | "timeout"
  | "network";

export interface FallbackDecision {
  shouldRetrySameKey: boolean;
  shouldFallbackToNextKey: boolean;
  nextCandidate: RouteCandidate | null;
  backoffMs: number;
  reason: string;
}

const NON_RETRYABLE_ERRORS: ReadonlySet<UpstreamErrorKind> = new Set([
  "http_401",
  "http_403",
  "invalid_key",
  "policy_violation",
]);

function compareCandidates(a: ProviderKeyRecord, b: ProviderKeyRecord): number {
  if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
  if (a.priority !== b.priority) return a.priority - b.priority;
  return a.displayName.localeCompare(b.displayName);
}

/**
 * Builds an ordered execution plan of eligible keys for a given provider + model + environment.
 */
export function selectProviderKeyRoute(
  keys: readonly ProviderKeyRecord[],
  bindingAvailability: Readonly<Record<string, boolean>>,
  quotaStates: Readonly<Record<string, QuotaGroupRuntimeState>>,
  req: ProviderRouteRequest
): ProviderRoutePlan {
  const nowMs = req.nowMs ?? Date.now();
  const maxAttempts = Math.max(1, Math.min(4, Math.floor(req.maxAttempts ?? 2)));
  const rejected: RouteRejection[] = [];

  const allowedProviders: ManagedAiProviderId[] = [req.preferredProvider];
  if (req.allowCrossProviderFallback && Array.isArray(req.fallbackProviders)) {
    for (const p of req.fallbackProviders) {
      if (!allowedProviders.includes(p)) {
        allowedProviders.push(p);
      }
    }
  }

  const eligibleByProvider = new Map<ManagedAiProviderId, ProviderKeyRecord[]>();
  for (const p of allowedProviders) {
    eligibleByProvider.set(p, []);
  }

  for (const key of keys) {
    if (key.status === "archived") {
      rejected.push({ keyId: key.id, displayName: key.displayName, reason: "archived" });
      continue;
    }
    if (!key.enabled || key.status === "disabled") {
      rejected.push({ keyId: key.id, displayName: key.displayName, reason: "disabled" });
      continue;
    }
    if (key.environment !== req.environment) {
      rejected.push({ keyId: key.id, displayName: key.displayName, reason: "environment_mismatch" });
      continue;
    }
    if (!allowedProviders.includes(key.provider)) {
      rejected.push({ keyId: key.id, displayName: key.displayName, reason: "provider_not_allowed" });
      continue;
    }

    const available = bindingAvailability[key.secretBindingName] === true;
    const effectiveStatus = deriveEffectiveKeyStatus(key, available);
    if (!available || effectiveStatus === "missing_secret") {
      rejected.push({ keyId: key.id, displayName: key.displayName, reason: "missing_binding" });
      continue;
    }
    if (effectiveStatus === "authentication_failed") {
      rejected.push({ keyId: key.id, displayName: key.displayName, reason: "auth_failed" });
      continue;
    }

    if (key.allowedModels.length > 0 && !key.allowedModels.includes(req.model)) {
      rejected.push({ keyId: key.id, displayName: key.displayName, reason: "model_not_allowed" });
      continue;
    }

    const qKey = `${key.provider}:${key.quotaGroupId}`;
    const qState = quotaStates[qKey] ?? quotaStates[key.quotaGroupId];
    if (qState) {
      if (
        qState.exhausted ||
        (typeof qState.dailyLimit === "number" &&
          qState.dailyLimit >= 0 &&
          typeof qState.usedRequestsToday === "number" &&
          qState.usedRequestsToday >= qState.dailyLimit)
      ) {
        rejected.push({
          keyId: key.id,
          displayName: key.displayName,
          reason: "quota_group_exhausted",
        });
        continue;
      }
      if (typeof qState.rateLimitedUntilMs === "number" && qState.rateLimitedUntilMs > nowMs) {
        rejected.push({
          keyId: key.id,
          displayName: key.displayName,
          reason: "quota_group_rate_limited",
        });
        continue;
      }
    }

    eligibleByProvider.get(key.provider)?.push(key);
  }

  const candidates: RouteCandidate[] = [];

  // 1. Preferred provider keys
  const preferredKeys = (eligibleByProvider.get(req.preferredProvider) ?? []).sort(compareCandidates);
  if (preferredKeys.length > 0) {
    const first = preferredKeys[0];
    candidates.push({
      key: first,
      isFallback: false,
      reason: first.isPrimary ? "primary" : "priority_order",
    });

    if (req.allowSameProviderFallback) {
      for (const backup of preferredKeys.slice(1)) {
        candidates.push({
          key: backup,
          isFallback: true,
          reason: "independent_quota_fallback",
        });
      }
    }
  }

  // 2. Cross-provider fallback (strictly opt-in by admin)
  if (req.allowCrossProviderFallback) {
    for (const fbProvider of allowedProviders.slice(1)) {
      const fbKeys = (eligibleByProvider.get(fbProvider) ?? []).sort(compareCandidates);
      if (fbKeys.length > 0) {
        candidates.push({
          key: fbKeys[0],
          isFallback: true,
          reason: "cross_provider_fallback",
        });
      }
    }
  }

  const bounded = candidates.slice(0, maxAttempts);

  if (bounded.length === 0) {
    return {
      ok: false,
      candidates: [],
      rejected,
      maxAttempts,
      error: "Brak aktywnego klucza spelniajacego kryteria providera, modelu, bindingu i limitow quota group.",
    };
  }

  return {
    ok: true,
    candidates: bounded,
    rejected,
    maxAttempts,
    error: null,
  };
}

/**
 * Evaluates whether a failed attempt may retry or fall back to the next candidate.
 * Enforces:
 * - Zero retries on 401/403/invalid_key/policy_violation.
 * - Zero hopping across keys sharing the same (provider, quotaGroupId) on 429.
 * - Bounded exponential backoff for transient 5xx/timeout/network failures.
 */
export function evaluateFallbackTransition(params: {
  current: RouteCandidate;
  remainingCandidates: readonly RouteCandidate[];
  errorKind: UpstreamErrorKind;
  attemptIndex: number;
  maxAttempts: number;
}): FallbackDecision {
  const { current, remainingCandidates, errorKind, attemptIndex, maxAttempts } = params;

  if (NON_RETRYABLE_ERRORS.has(errorKind)) {
    return {
      shouldRetrySameKey: false,
      shouldFallbackToNextKey: false,
      nextCandidate: null,
      backoffMs: 0,
      reason: `Blad ${errorKind} nie podlega ponawianiu ani automatycznemu przelaczeniu.`,
    };
  }

  if (attemptIndex + 1 >= maxAttempts) {
    return {
      shouldRetrySameKey: false,
      shouldFallbackToNextKey: false,
      nextCandidate: null,
      backoffMs: 0,
      reason: "Osiagnieto maksymalna liczbe prob routingu.",
    };
  }

  const backoffMs = Math.min(4_000, 400 * Math.pow(2, attemptIndex));

  if (errorKind === "http_429") {
    // Only allow fallback to a candidate with a genuinely DIFFERENT quota group or different provider
    const independentNext =
      remainingCandidates.find(
        (c) =>
          c.key.provider !== current.key.provider ||
          c.key.quotaGroupId !== current.key.quotaGroupId
      ) ?? null;

    if (!independentNext) {
      return {
        shouldRetrySameKey: false,
        shouldFallbackToNextKey: false,
        nextCandidate: null,
        backoffMs: 0,
        reason:
          "Blad 429 w tej samej grupie limitow (quotaGroupId) - zablokowano przeskakiwanie miedzy kluczami wspoldzielacymi ten sam limit.",
      };
    }

    return {
      shouldRetrySameKey: false,
      shouldFallbackToNextKey: true,
      nextCandidate: independentNext,
      backoffMs,
      reason: "Przelaczenie na klucz z niezalezna grupa limitow lub zapasowego dostawce.",
    };
  }

  // Transient 5xx / timeout / network
  const next = remainingCandidates[0] ?? null;
  if (next) {
    return {
      shouldRetrySameKey: false,
      shouldFallbackToNextKey: true,
      nextCandidate: next,
      backoffMs,
      reason: `Blad przejsciowy (${errorKind}) - zaplanowano fallback z ograniczonym backoff (${backoffMs} ms).`,
    };
  }

  return {
    shouldRetrySameKey: true,
    shouldFallbackToNextKey: false,
    nextCandidate: current,
    backoffMs,
    reason: `Blad przejsciowy (${errorKind}) - pojedyncza ponowna proba z backoff (${backoffMs} ms).`,
  };
}
