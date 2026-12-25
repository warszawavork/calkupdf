/**
 * Phase 21+ AI Runtime Feature Flags, Env-Configurable Release Gates & Honest Status Evaluator.
 *
 * Security invariants:
 * - Safe-by-default (fail-closed): AI_RUNTIME_ENABLED, AI_PUBLIC_CHAT_ENABLED, and all
 *   4 release verification gates default to `false` until explicitly set in server env.
 * - Flags are read strictly from server environment variables (never from
 *   localStorage, cookies, request headers, or query parameters).
 * - Kill switches override every other flag immediately.
 */

export interface AiRuntimeFeatureFlags {
  /** Master switch for any live assistant inference (default: false). */
  AI_RUNTIME_ENABLED: boolean;
  /** Master switch for unauthenticated public customer links /a/[publicId] (default: false). */
  AI_PUBLIC_CHAT_ENABLED: boolean;
  /** Enables SSE streaming when supported by the selected provider (default: true). */
  AI_STREAMING_ENABLED: boolean;
  /** Enables server-side conversation persistence subject to retention policy (default: false). */
  AI_CONVERSATION_PERSISTENCE_ENABLED: boolean;
  /** Hard enforcement of multi-layer rate limits and daily/monthly budgets (default: true). */
  AI_USAGE_LIMITS_ENABLED: boolean;
}

export interface ReleaseGateEnvOverrides {
  firestoreEmulatorPassed: boolean;
  workerdTestsPassed: boolean;
  wafRateLimitConfigured: boolean;
  privacyDisclosureApproved: boolean;
}

export type HonestRuntimeState = "READY" | "BLOCKED" | "DISABLED" | "ERROR";

export const DEFAULT_AI_RUNTIME_FLAGS: Readonly<AiRuntimeFeatureFlags> = {
  AI_RUNTIME_ENABLED: false,
  AI_PUBLIC_CHAT_ENABLED: false,
  AI_STREAMING_ENABLED: true,
  AI_CONVERSATION_PERSISTENCE_ENABLED: false,
  AI_USAGE_LIMITS_ENABLED: true,
};

function parseStrictBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return fallback;
}

/**
 * Reads runtime flags strictly from server env (defaults fail-closed).
 */
export function readAiRuntimeFlags(
  env: Record<string, string | undefined> = process.env
): AiRuntimeFeatureFlags {
  return {
    AI_RUNTIME_ENABLED: parseStrictBool(
      env.AI_RUNTIME_ENABLED,
      DEFAULT_AI_RUNTIME_FLAGS.AI_RUNTIME_ENABLED
    ),
    AI_PUBLIC_CHAT_ENABLED: parseStrictBool(
      env.AI_PUBLIC_CHAT_ENABLED,
      DEFAULT_AI_RUNTIME_FLAGS.AI_PUBLIC_CHAT_ENABLED
    ),
    AI_STREAMING_ENABLED: parseStrictBool(
      env.AI_STREAMING_ENABLED,
      DEFAULT_AI_RUNTIME_FLAGS.AI_STREAMING_ENABLED
    ),
    AI_CONVERSATION_PERSISTENCE_ENABLED: parseStrictBool(
      env.AI_CONVERSATION_PERSISTENCE_ENABLED,
      DEFAULT_AI_RUNTIME_FLAGS.AI_CONVERSATION_PERSISTENCE_ENABLED
    ),
    AI_USAGE_LIMITS_ENABLED: parseStrictBool(
      env.AI_USAGE_LIMITS_ENABLED,
      DEFAULT_AI_RUNTIME_FLAGS.AI_USAGE_LIMITS_ENABLED
    ),
  };
}

/**
 * Reads explicit server-side release verification confirmations.
 * Remains strictly fail-closed (`false`) unless explicitly confirmed via server env.
 */
export function readReleaseGateOverrides(
  env: Record<string, string | undefined> = process.env
): ReleaseGateEnvOverrides {
  return {
    firestoreEmulatorPassed: parseStrictBool(env.AI_RELEASE_FIRESTORE_VERIFIED, false),
    workerdTestsPassed: parseStrictBool(env.AI_RELEASE_WORKERD_VERIFIED, false),
    wafRateLimitConfigured: parseStrictBool(env.AI_RELEASE_WAF_CONFIGURED, false),
    privacyDisclosureApproved: parseStrictBool(env.AI_RELEASE_PRIVACY_APPROVED, false),
  };
}

export interface PublicReleaseGateInput {
  flags: AiRuntimeFeatureFlags;
  globalKillSwitchActive: boolean;
  firestoreEmulatorPassed: boolean;
  workerdTestsPassed: boolean;
  hasConfiguredProvider: boolean;
  wafRateLimitConfigured: boolean;
  privacyDisclosureApproved: boolean;
}

export interface PublicReleaseGateResult {
  allowed: boolean;
  status: HonestRuntimeState;
  blockers: Array<{
    code: string;
    label: string;
  }>;
}

/**
 * Evaluates whether public customer chat (/a/[publicId]) may be opened/published.
 * Every gate must pass - no bypass via query param or localStorage is ever allowed.
 */
export function evaluatePublicReleaseGates(
  input: PublicReleaseGateInput
): PublicReleaseGateResult {
  const blockers: Array<{ code: string; label: string }> = [];

  if (input.globalKillSwitchActive) {
    blockers.push({
      code: "GLOBAL_KILL_SWITCH",
      label: "Globalny wylacznik bezpieczenstwa AI (kill switch) jest aktywny.",
    });
  }
  if (!input.flags.AI_RUNTIME_ENABLED) {
    blockers.push({
      code: "AI_RUNTIME_DISABLED",
      label: "Flaga AI_RUNTIME_ENABLED jest wylaczona.",
    });
  }
  if (!input.flags.AI_PUBLIC_CHAT_ENABLED) {
    blockers.push({
      code: "AI_PUBLIC_CHAT_DISABLED",
      label: "Flaga AI_PUBLIC_CHAT_ENABLED jest wylaczona (wymagane przejscie bramek wydania).",
    });
  }
  if (!input.flags.AI_USAGE_LIMITS_ENABLED) {
    blockers.push({
      code: "USAGE_LIMITS_DISABLED",
      label: "Ochrona limitow i budzetu (AI_USAGE_LIMITS_ENABLED) musi byc wlaczona przed publikacja.",
    });
  }
  if (!input.hasConfiguredProvider) {
    blockers.push({
      code: "NO_PROVIDER_CONFIGURED",
      label: "Brak aktywnego i skonfigurowanego providera AI po stronie serwera.",
    });
  }
  if (!input.firestoreEmulatorPassed) {
    blockers.push({
      code: "FIRESTORE_EMULATOR_PENDING",
      label: "Testy Firestore Emulator dla regul bezpieczenstwa pozostaja BLOCKED / niezaliczone (AI_RELEASE_FIRESTORE_VERIFIED).",
    });
  }
  if (!input.workerdTestsPassed) {
    blockers.push({
      code: "WORKERD_TESTS_PENDING",
      label: "Testy runtime Cloudflare Workerd pozostaja niezaliczone (AI_RELEASE_WORKERD_VERIFIED).",
    });
  }
  if (!input.wafRateLimitConfigured) {
    blockers.push({
      code: "WAF_NOT_CONFIGURED",
      label: "Ochrona Cloudflare WAF Rate Limiting dla /api/a/* nie zostala potwierdzona (AI_RELEASE_WAF_CONFIGURED).",
    });
  }
  if (!input.privacyDisclosureApproved) {
    blockers.push({
      code: "PRIVACY_APPROVAL_PENDING",
      label: "Brak zatwierdzenia zmian prawnych / polityki prywatnosci dla czatu AI (AI_RELEASE_PRIVACY_APPROVED).",
    });
  }

  let status: HonestRuntimeState = "READY";
  if (input.globalKillSwitchActive || !input.flags.AI_RUNTIME_ENABLED || !input.flags.AI_PUBLIC_CHAT_ENABLED) {
    status = "DISABLED";
  } else if (blockers.length > 0) {
    status = "BLOCKED";
  }

  return {
    allowed: blockers.length === 0,
    status,
    blockers,
  };
}
