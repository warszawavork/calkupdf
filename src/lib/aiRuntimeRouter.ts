/**
 * Unified AI Assistant Runtime Orchestrator (Multi-Provider, Streaming Fallback, Circuit Breaker).
 *
 * Connects:
 * - Phase 19 AI Provider Registry, Multi-Key Routing & Secret Binding Resolver
 * - Phase 20 Assistant Profile Schema + Prompt Builder v2 dynamic parameters
 * - Phase 21 Atomic Quota Manager and Provider Adapters
 *
 * Strict guarantees:
 * - NEVER accepts raw API keys, provider URLs, or arbitrary secret names from callers.
 * - Enforces quota reserve -> invoke -> settle | release on every request.
 * - NEVER hops between keys in the same `quotaGroupId` on HTTP 429.
 * - NEVER retries 401/403/invalid_key/policy_violation errors.
 * - Streaming fallback ONLY switches provider/key BEFORE the first text delta is emitted,
 *   guaranteeing zero duplicated or stitched output.
 */

import {
  AI_MODEL_CATALOG,
  AI_PROVIDER_PRICING_VERSION,
  type ManagedAiProviderId,
} from "./aiProviderRegistry";
import {
  resolveAllowlistedSecretHandle,
  type RuntimeEnvSources,
} from "./aiProviderSecrets";
import type { KeyEnvironment, ProviderKeyRecord } from "./aiProviderManagerTypes";
import {
  evaluateFallbackTransition,
  selectProviderKeyRoute,
  type QuotaGroupRuntimeState,
} from "./aiProviderRouting";
import {
  RUNTIME_PROVIDER_ADAPTERS,
  type RuntimeChatMessage,
  type RuntimeGenerateFailure,
  type RuntimeGenerateResult,
  type RuntimeProviderAdapter,
  type RuntimeStreamEvent,
} from "./aiRuntimeAdapters";
import {
  DEFAULT_RUNTIME_QUOTA_POLICY,
  estimateCostUsdHonest,
  InMemoryQuotaStore,
  type RuntimeQuotaPolicy,
} from "./aiRuntimeQuotas";
import {
  buildAssistantSystemPrompt,
  resolveAssistantGenerationParams,
  type RagPromptBlock,
} from "./assistantPromptBuilder";
import type { AssistantProfileRecord } from "./assistantStudioTypes";
import type { KnowledgeSourceCitation } from "./knowledgeBaseTypes";
import { validateAndCleanRagReply } from "./ragQualityGuard";

export interface RuntimeExecutionContext {
  requestId: string;
  assistant: AssistantProfileRecord;
  messages: RuntimeChatMessage[];
  conversationId: string;
  visitorKey: string;
  visitorSessionHash: string | null;
  environment?: KeyEnvironment;
  isAdminTest?: boolean;
  maxOutputTokensOverride?: number;
  temperatureOverride?: number;
  allowCrossProviderFallback?: boolean;
  quotaPolicy?: RuntimeQuotaPolicy;
  quotaStore?: InMemoryQuotaStore;
  providerKeys?: readonly ProviderKeyRecord[];
  bindingAvailability?: Readonly<Record<string, boolean>>;
  quotaStates?: Readonly<Record<string, QuotaGroupRuntimeState>>;
  adapters?: Partial<Record<ManagedAiProviderId, RuntimeProviderAdapter>>;
  envSources?: RuntimeEnvSources;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  nowMs?: number;
  ragBlocks?: readonly RagPromptBlock[];
  activeBotId?: string | null;
  useSharedCircuitBreaker?: boolean;
}

export interface RuntimeExecutionOutcome {
  ok: boolean;
  result?: Extract<RuntimeGenerateResult, { ok: true }> & {
    usedFallback: boolean;
    attemptCount: number;
    providerKeyId: string | null;
    estimatedCostUsd: number | null;
    sources?: KnowledgeSourceCitation[];
  };
  failure?: RuntimeGenerateFailure & { attemptCount: number };
  quotaError?: {
    status: 429 | 503;
    code: string;
    error: string;
    retryAfterSeconds?: number;
  };
}

const ACTIVE_MODELS_BY_ID = new Map(
  AI_MODEL_CATALOG.filter((m) => m.status === "active").map((m) => [m.modelId, m])
);

const FIRST_ACTIVE_MODEL_BY_PROVIDER = new Map<ManagedAiProviderId, string>();
for (const entry of AI_MODEL_CATALOG) {
  if (entry.status === "active" && !FIRST_ACTIVE_MODEL_BY_PROVIDER.has(entry.provider)) {
    FIRST_ACTIVE_MODEL_BY_PROVIDER.set(entry.provider, entry.modelId);
  }
}

// Lightweight in-process circuit breaker per quotaGroupId (respects shared 429 limits)
const sharedQuotaStates = new Map<string, QuotaGroupRuntimeState>();
const consecutiveServerFailures = new Map<string, number>();
const DEFAULT_429_COOLDOWN_MS = 60_000;
const DEFAULT_5XX_COOLDOWN_MS = 15_000;

export function recordQuotaGroupOutcome(params: {
  quotaGroupId: string;
  ok: boolean;
  errorKind?: RuntimeGenerateFailure["errorKind"];
  retryAfterSeconds?: number;
  nowMs?: number;
}): void {
  const now = params.nowMs ?? Date.now();
  if (params.ok) {
    sharedQuotaStates.delete(params.quotaGroupId);
    consecutiveServerFailures.delete(params.quotaGroupId);
    return;
  }
  if (params.errorKind === "http_429") {
    consecutiveServerFailures.delete(params.quotaGroupId);
    const cooldownMs = Math.max(
      10_000,
      Math.min(300_000, (params.retryAfterSeconds ?? 60) * 1000 || DEFAULT_429_COOLDOWN_MS)
    );
    sharedQuotaStates.set(params.quotaGroupId, {
      exhausted: false,
      rateLimitedUntilMs: now + cooldownMs,
    });
  } else if (params.errorKind === "http_5xx" || params.errorKind === "timeout") {
    const failures = (consecutiveServerFailures.get(params.quotaGroupId) ?? 0) + 1;
    consecutiveServerFailures.set(params.quotaGroupId, failures);
    if (failures >= 2) {
      sharedQuotaStates.set(params.quotaGroupId, {
        exhausted: false,
        rateLimitedUntilMs: now + DEFAULT_5XX_COOLDOWN_MS,
      });
    }
  }
}

export function getSharedQuotaStates(nowMs = Date.now()): Record<string, QuotaGroupRuntimeState> {
  const out: Record<string, QuotaGroupRuntimeState> = {};
  for (const [id, st] of sharedQuotaStates.entries()) {
    if (st.rateLimitedUntilMs && st.rateLimitedUntilMs > nowMs) {
      out[id] = st;
    } else {
      sharedQuotaStates.delete(id);
    }
  }
  return out;
}

export function resetSharedQuotaStatesForTest(): void {
  sharedQuotaStates.clear();
  consecutiveServerFailures.clear();
}

export function resolveModelAndProviderForProfile(
  preferredModelId: string | null
): { provider: ManagedAiProviderId; model: string } {
  if (preferredModelId) {
    const match = ACTIVE_MODELS_BY_ID.get(preferredModelId);
    if (match) {
      return { provider: match.provider, model: match.modelId };
    }
  }
  return { provider: "gemini", model: "gemini-2.5-flash" };
}

export function resolveModelForCandidateProvider(
  candidateProvider: ManagedAiProviderId,
  preferredProvider: ManagedAiProviderId,
  preferredModel: string
): string {
  if (candidateProvider === preferredProvider) return preferredModel;
  return FIRST_ACTIVE_MODEL_BY_PROVIDER.get(candidateProvider) ?? preferredModel;
}

/**
 * Discovers which allowlisted bindings are currently present in worker env / process.env
 * strictly using Phase 19's allowlist (zero arbitrary env reads).
 */
export async function buildEnvFallbackKeyRecords(
  envSources?: RuntimeEnvSources
): Promise<{
  keys: ProviderKeyRecord[];
  bindingAvailability: Record<string, boolean>;
}> {
  const candidates: Array<{
    id: string;
    provider: ManagedAiProviderId;
    bindingName: string;
    quotaGroupId: string;
    priority: number;
    isPrimary: boolean;
  }> = [
    {
      id: "env_gemini_primary",
      provider: "gemini",
      bindingName: "GEMINI_API_KEY_PRIMARY",
      quotaGroupId: "gemini-default-project",
      priority: 1,
      isPrimary: true,
    },
    {
      id: "env_gemini_shared",
      provider: "gemini",
      bindingName: "GEMINI_API_KEY",
      quotaGroupId: "gemini-default-project",
      priority: 2,
      isPrimary: false,
    },
    {
      id: "env_gemini_backup",
      provider: "gemini",
      bindingName: "GEMINI_API_KEY_BACKUP",
      quotaGroupId: "gemini-backup-project",
      priority: 3,
      isPrimary: false,
    },
    {
      id: "env_groq_primary",
      provider: "groq",
      bindingName: "GROQ_API_KEY_PRIMARY",
      quotaGroupId: "groq-default-org",
      priority: 1,
      isPrimary: true,
    },
    {
      id: "env_groq_shared",
      provider: "groq",
      bindingName: "GROQ_API_KEY",
      quotaGroupId: "groq-default-org",
      priority: 2,
      isPrimary: false,
    },
    {
      id: "env_groq_backup",
      provider: "groq",
      bindingName: "GROQ_API_KEY_BACKUP",
      quotaGroupId: "groq-backup-org",
      priority: 3,
      isPrimary: false,
    },
    {
      id: "env_openrouter_primary",
      provider: "openrouter",
      bindingName: "OPENROUTER_API_KEY",
      quotaGroupId: "openrouter-default",
      priority: 1,
      isPrimary: true,
    },
    {
      id: "env_cf_ai",
      provider: "cloudflare_workers_ai",
      bindingName: "AI",
      quotaGroupId: "cf-workers-ai-account",
      priority: 1,
      isPrimary: true,
    },
  ];

  const bindingAvailability: Record<string, boolean> = {};
  const keys: ProviderKeyRecord[] = [];
  const nowIso = new Date().toISOString();

  const resolvedEntries = await Promise.all(
    candidates.map(async (c) => ({
      c,
      resolved: await resolveAllowlistedSecretHandle(c.provider, c.bindingName, envSources),
    }))
  );

  for (const { c, resolved } of resolvedEntries) {
    const available = resolved.ok;
    bindingAvailability[c.bindingName] = available;
    if (available) {
      keys.push({
        id: c.id,
        displayName: `${c.provider} (${c.bindingName})`,
        provider: c.provider,
        accountLabel: "server-env",
        projectLabel: c.quotaGroupId,
        environment: "production",
        usageRole: c.isPrimary ? "primary" : "backup",
        secretReference: c.bindingName,
        secretBindingName: c.bindingName,
        status: "active",
        enabled: true,
        isPrimary: c.isPrimary,
        priority: c.priority,
        allowedModels: [],
        quotaScope: "project",
        quotaGroupId: c.quotaGroupId,
        quotaGroupLabel: c.quotaGroupId,
        createdAt: nowIso,
        updatedAt: nowIso,
        lastConnectionTestAt: null,
        lastConnectionTestStatus: "not_tested",
        lastConnectionLatencyMs: null,
        lastUsedAt: null,
        lastErrorCode: null,
      });
    }
  }

  return { keys, bindingAvailability };
}

/**
 * Computes responsive temperature & token budget from Prompt Builder v2 + question complexity.
 */
function resolveEffectiveGenerationControls(
  ctx: RuntimeExecutionContext,
  policyMaxTokens: number
): { temperature: number; maxOutputTokens: number } {
  const latestUserText =
    [...ctx.messages].reverse().find((m) => m.role === "user")?.content.trim() ?? "";
  const dynamic = resolveAssistantGenerationParams(
    ctx.assistant.profile,
    latestUserText,
    policyMaxTokens
  );

  const temperature =
    typeof ctx.temperatureOverride === "number" && Number.isFinite(ctx.temperatureOverride)
      ? Number(Math.max(0.1, Math.min(0.85, ctx.temperatureOverride)).toFixed(2))
      : dynamic.temperature;

  const maxOutputTokens = Math.max(
    16,
    Math.min(
      policyMaxTokens,
      ctx.maxOutputTokensOverride !== undefined
        ? ctx.maxOutputTokensOverride
        : dynamic.maxOutputTokens
    )
  );
  return { temperature, maxOutputTokens };
}

/**
 * Executes a full non-streaming assistant generation turn with atomic quota reservation,
 * Phase 19 multi-key routing, safe fallback, circuit breaker, and honest ledger settlement.
 */
export async function executeAssistantTurn(
  ctx: RuntimeExecutionContext
): Promise<RuntimeExecutionOutcome> {
  const nowMs = ctx.nowMs ?? Date.now();
  const policy = ctx.quotaPolicy ?? DEFAULT_RUNTIME_QUOTA_POLICY;
  const quotaStore = ctx.quotaStore;
  const { provider: preferredProvider, model } = resolveModelAndProviderForProfile(
    ctx.assistant.profile.preferredModelId
  );

  // 1. Atomic pre-flight quota reservation
  if (quotaStore) {
    const reserved = quotaStore.reserve({
      reservationId: ctx.requestId,
      assistantId: ctx.assistant.assistantId,
      visitorKey: ctx.visitorKey,
      provider: preferredProvider,
      policy,
      nowMs,
    });
    if (!reserved.ok) {
      return {
        ok: false,
        quotaError: {
          status: reserved.status,
          code: reserved.code,
          error: reserved.error,
          retryAfterSeconds: reserved.retryAfterSeconds,
        },
      };
    }
  }

  // 2. Discover routing candidates from Phase 19 registry or injected keys
  let keys = ctx.providerKeys;
  let availability = ctx.bindingAvailability;
  if (!keys || !availability) {
    const discovered = await buildEnvFallbackKeyRecords(ctx.envSources);
    keys = keys ?? discovered.keys;
    availability = availability ?? discovered.bindingAvailability;
  }

  const useSharedBreaker =
    !ctx.quotaStates && (!ctx.adapters || Boolean(ctx.useSharedCircuitBreaker));
  const effectiveQuotaStates =
    ctx.quotaStates ?? (useSharedBreaker ? getSharedQuotaStates(nowMs) : {});

  const routePlan = selectProviderKeyRoute(
    keys,
    availability,
    effectiveQuotaStates,
    {
      preferredProvider,
      model,
      environment: ctx.environment ?? "production",
      allowSameProviderFallback: true,
      allowCrossProviderFallback: ctx.allowCrossProviderFallback ?? false,
      fallbackProviders: ["gemini", "groq", "openrouter", "cloudflare_workers_ai"],
      maxAttempts: 3,
      nowMs,
    }
  );

  if (!routePlan.ok || routePlan.candidates.length === 0) {
    quotaStore?.release(ctx.requestId);
    return {
      ok: false,
      failure: {
        ok: false,
        provider: preferredProvider,
        model,
        errorKind: "invalid_key",
        httpStatus: 503,
        errorCode: "NOT_CONFIGURED",
        message:
          "Brak skonfigurowanego i aktywnego klucza API dostawcy AI po stronie serwera (NOT CONFIGURED).",
        latencyMs: 0,
        attemptCount: 0,
      },
    };
  }

  const latestUserMsg = [...ctx.messages].reverse().find((m) => m.role === "user")?.content;
  const builtPrompt = buildAssistantSystemPrompt(ctx.assistant.profile, {
    ragBlocks: ctx.ragBlocks,
    userQuery: latestUserMsg,
    activeBotId: ctx.activeBotId,
  });
  const { temperature, maxOutputTokens } = resolveEffectiveGenerationControls(
    ctx,
    policy.maxOutputTokens
  );

  // 3. Execute candidates sequentially respecting non-retryable and quotaGroup rules
  let attempts = 0;
  let lastFailure: RuntimeGenerateFailure | null = null;
  let remaining = [...routePlan.candidates];

  while (remaining.length > 0 && attempts < routePlan.maxAttempts) {
    const current = remaining.shift()!;
    attempts += 1;

    const adapter =
      ctx.adapters?.[current.key.provider] ??
      RUNTIME_PROVIDER_ADAPTERS[current.key.provider];

    let apiKey: string | undefined;
    let aiBinding: Extract<
      Awaited<ReturnType<typeof resolveAllowlistedSecretHandle>>,
      { ok: true; kind: "cloudflare_ai_binding" }
    >["aiBinding"] | undefined;

    if (!ctx.adapters?.[current.key.provider]) {
      const secretRes = await resolveAllowlistedSecretHandle(
        current.key.provider,
        current.key.secretBindingName,
        ctx.envSources
      );
      if (!secretRes.ok) {
        lastFailure = {
          ok: false,
          provider: current.key.provider,
          model,
          errorKind: "invalid_key",
          httpStatus: 503,
          errorCode: secretRes.reason,
          message: "Sekret dostawcy AI nie jest dostepny w biezacym srodowisku.",
          latencyMs: 0,
        };
        break;
      }
      if (secretRes.kind === "api_key") apiKey = secretRes.secretValue;
      else aiBinding = secretRes.aiBinding;
    }

    let candidateModel = resolveModelForCandidateProvider(
      current.key.provider,
      preferredProvider,
      model
    );
    let genRes = await adapter.generate({
      provider: current.key.provider,
      model: candidateModel,
      systemInstruction: builtPrompt.systemInstruction,
      messages: ctx.messages,
      maxOutputTokens,
      temperature,
      timeoutMs: 25_000,
      stream: false,
      apiKey,
      aiBinding,
      fetchImpl: ctx.fetchImpl,
      signal: ctx.signal,
    });

    if (
      !genRes.ok &&
      genRes.httpStatus === 404 &&
      current.key.provider === "gemini" &&
      candidateModel !== "gemini-flash-lite-latest"
    ) {
      candidateModel = "gemini-flash-lite-latest";
      genRes = await adapter.generate({
        provider: current.key.provider,
        model: candidateModel,
        systemInstruction: builtPrompt.systemInstruction,
        messages: ctx.messages,
        maxOutputTokens,
        temperature,
        timeoutMs: 25_000,
        stream: false,
        apiKey,
        aiBinding,
        fetchImpl: ctx.fetchImpl,
        signal: ctx.signal,
      });
    }

    if (genRes.ok) {
      if (useSharedBreaker) {
        recordQuotaGroupOutcome({
          quotaGroupId: current.key.quotaGroupId,
          ok: true,
          nowMs,
        });
      }
      const estimatedCostUsd = estimateCostUsdHonest(
        genRes.model,
        genRes.usage.inputTokens,
        genRes.usage.outputTokens
      );
      quotaStore?.settle(ctx.requestId, {
        requestId: ctx.requestId,
        providerKeyId: current.key.id,
        provider: genRes.provider,
        quotaGroupId: current.key.quotaGroupId,
        model: genRes.model,
        assistantId: ctx.assistant.assistantId,
        ownerUid: ctx.assistant.ownerUid,
        conversationId: ctx.conversationId,
        visitorSessionHash: ctx.visitorSessionHash,
        inputTokens: genRes.usage.inputTokens,
        outputTokens: genRes.usage.outputTokens,
        totalTokens: genRes.usage.totalTokens,
        latencyMs: genRes.latencyMs,
        status: "ok",
        errorCode: null,
        createdAt: new Date(nowMs).toISOString(),
        pricingVersion: AI_PROVIDER_PRICING_VERSION,
        estimatedCostUsd,
        usageSource: genRes.usage.usageSource,
        usedFallback: attempts > 1 || current.isFallback,
        isAdminTest: Boolean(ctx.isAdminTest),
      });

      const hasRagSources = (ctx.ragBlocks?.length ?? 0) > 0;
      const ragCleaned =
        hasRagSources || /^\s*(?:\[\d{1,3}\]\s*[.,;:]?\s*)+$/.test(genRes.text)
          ? validateAndCleanRagReply(genRes.text, ctx.ragBlocks?.length ?? 0)
          : null;

      return {
        ok: true,
        result: {
          ...genRes,
          text: ragCleaned ? ragCleaned.cleanedReply : genRes.text,
          usedFallback: attempts > 1 || current.isFallback,
          attemptCount: attempts,
          providerKeyId: current.key.id,
          estimatedCostUsd,
          sources: ctx.ragBlocks?.map((b) => b.citation),
        },
      };
    }

    if (useSharedBreaker) {
      recordQuotaGroupOutcome({
        quotaGroupId: current.key.quotaGroupId,
        ok: false,
        errorKind: genRes.errorKind,
        retryAfterSeconds: genRes.retryAfterSeconds,
        nowMs,
      });
    }

    lastFailure = genRes;
    const decision = evaluateFallbackTransition({
      current,
      remainingCandidates: remaining,
      errorKind: genRes.errorKind,
      attemptIndex: attempts - 1,
      maxAttempts: routePlan.maxAttempts,
    });

    if (!decision.shouldFallbackToNextKey || !decision.nextCandidate) {
      break;
    }

    remaining = [
      decision.nextCandidate,
      ...remaining.filter((r) => r.key.id !== decision.nextCandidate!.key.id),
    ];
  }

  // All attempts failed - record honest error event and release or settle
  if (lastFailure) {
    quotaStore?.settle(ctx.requestId, {
      requestId: ctx.requestId,
      providerKeyId: null,
      provider: lastFailure.provider,
      quotaGroupId: null,
      model: lastFailure.model,
      assistantId: ctx.assistant.assistantId,
      ownerUid: ctx.assistant.ownerUid,
      conversationId: ctx.conversationId,
      visitorSessionHash: ctx.visitorSessionHash,
      inputTokens: null,
      outputTokens: null,
      totalTokens: null,
      latencyMs: lastFailure.latencyMs,
      status:
        lastFailure.errorKind === "http_429"
          ? "rate_limited"
          : lastFailure.errorKind === "timeout"
            ? "timeout"
            : "error",
      errorCode: lastFailure.errorCode,
      createdAt: new Date(nowMs).toISOString(),
      pricingVersion: AI_PROVIDER_PRICING_VERSION,
      estimatedCostUsd: null,
      usageSource: "missing",
      usedFallback: attempts > 1,
      isAdminTest: Boolean(ctx.isAdminTest),
    });
  } else {
    quotaStore?.release(ctx.requestId);
  }

  return {
    ok: false,
    failure: lastFailure
      ? { ...lastFailure, attemptCount: attempts }
      : {
          ok: false,
          provider: preferredProvider,
          model,
          errorKind: "network",
          httpStatus: 503,
          errorCode: "NO_CANDIDATE",
          message: "Nie udalo sie wykonac zapytania do dostawcy AI.",
          latencyMs: 0,
          attemptCount: attempts,
        },
  };
}

/**
 * Executes a streaming assistant turn with safe PRE-FIRST-CHUNK fallback.
 *
 * Guarantee:
 * - If candidate 1 fails BEFORE emitting any text delta, transparently switches to the
 *   next eligible independent candidate via `evaluateFallbackTransition` (respecting quotaGroupId).
 * - Once the first text delta has been emitted to the client, fallback is NEVER triggered
 *   (preventing duplicate or stitched responses).
 */
export async function* streamAssistantTurn(
  ctx: RuntimeExecutionContext
): AsyncIterable<
  | RuntimeStreamEvent
  | {
      type: "meta";
      provider: ManagedAiProviderId;
      model: string;
      streamed: boolean;
      usedFallback?: boolean;
      sources?: KnowledgeSourceCitation[];
    }
> {
  const nowMs = ctx.nowMs ?? Date.now();
  const policy = ctx.quotaPolicy ?? DEFAULT_RUNTIME_QUOTA_POLICY;
  const quotaStore = ctx.quotaStore;
  const { provider: preferredProvider, model } = resolveModelAndProviderForProfile(
    ctx.assistant.profile.preferredModelId
  );

  if (quotaStore) {
    const reserved = quotaStore.reserve({
      reservationId: ctx.requestId,
      assistantId: ctx.assistant.assistantId,
      visitorKey: ctx.visitorKey,
      provider: preferredProvider,
      policy,
      nowMs,
    });
    if (!reserved.ok) {
      yield {
        type: "error",
        failure: {
          ok: false,
          provider: preferredProvider,
          model,
          errorKind: reserved.status === 429 ? "http_429" : "http_5xx",
          httpStatus: reserved.status,
          errorCode: reserved.code,
          message: reserved.error,
          retryAfterSeconds: reserved.retryAfterSeconds,
          latencyMs: 0,
        },
      };
      return;
    }
  }

  let keys = ctx.providerKeys;
  let availability = ctx.bindingAvailability;
  if (!keys || !availability) {
    const discovered = await buildEnvFallbackKeyRecords(ctx.envSources);
    keys = keys ?? discovered.keys;
    availability = availability ?? discovered.bindingAvailability;
  }

  const useSharedBreaker =
    !ctx.quotaStates && (!ctx.adapters || Boolean(ctx.useSharedCircuitBreaker));
  const effectiveQuotaStates =
    ctx.quotaStates ?? (useSharedBreaker ? getSharedQuotaStates(nowMs) : {});
  const routePlan = selectProviderKeyRoute(keys, availability, effectiveQuotaStates, {
    preferredProvider,
    model,
    environment: ctx.environment ?? "production",
    allowSameProviderFallback: true,
    allowCrossProviderFallback: ctx.allowCrossProviderFallback ?? true,
    fallbackProviders: ["gemini", "groq", "openrouter", "cloudflare_workers_ai"],
    maxAttempts: 3,
    nowMs,
  });

  if (!routePlan.ok || routePlan.candidates.length === 0) {
    quotaStore?.release(ctx.requestId);
    yield {
      type: "error",
      failure: {
        ok: false,
        provider: preferredProvider,
        model,
        errorKind: "invalid_key",
        httpStatus: 503,
        errorCode: "NOT_CONFIGURED",
        message: "Brak skonfigurowanego klucza API dostawcy AI (NOT CONFIGURED).",
        latencyMs: 0,
      },
    };
    return;
  }

  const latestUserMsg = [...ctx.messages].reverse().find((m) => m.role === "user")?.content;
  const builtPrompt = buildAssistantSystemPrompt(ctx.assistant.profile, {
    ragBlocks: ctx.ragBlocks,
    userQuery: latestUserMsg,
    activeBotId: ctx.activeBotId,
  });
  const { temperature, maxOutputTokens } = resolveEffectiveGenerationControls(
    ctx,
    policy.maxOutputTokens
  );

  let attempts = 0;
  let settled = false;
  let remaining = [...routePlan.candidates];
  let lastFailure: RuntimeGenerateFailure | null = null;

  while (remaining.length > 0 && attempts < routePlan.maxAttempts) {
    const candidate = remaining.shift()!;
    attempts += 1;

    const adapter =
      ctx.adapters?.[candidate.key.provider] ??
      RUNTIME_PROVIDER_ADAPTERS[candidate.key.provider];

    let apiKey: string | undefined;
    let aiBinding: Extract<
      Awaited<ReturnType<typeof resolveAllowlistedSecretHandle>>,
      { ok: true; kind: "cloudflare_ai_binding" }
    >["aiBinding"] | undefined;

    if (!ctx.adapters?.[candidate.key.provider]) {
      const secretRes = await resolveAllowlistedSecretHandle(
        candidate.key.provider,
        candidate.key.secretBindingName,
        ctx.envSources
      );
      if (!secretRes.ok) {
        lastFailure = {
          ok: false,
          provider: candidate.key.provider,
          model,
          errorKind: "invalid_key",
          httpStatus: 503,
          errorCode: secretRes.reason,
          message: "Sekret dostawcy AI nie jest dostepny.",
          latencyMs: 0,
        };
        break;
      }
      if (secretRes.kind === "api_key") apiKey = secretRes.secretValue;
      else aiBinding = secretRes.aiBinding;
    }

    let candidateModel = resolveModelForCandidateProvider(
      candidate.key.provider,
      preferredProvider,
      model
    );

    const streamModelsToTry =
      candidate.key.provider === "gemini" && candidateModel !== "gemini-flash-lite-latest"
        ? [candidateModel, "gemini-flash-lite-latest"]
        : [candidateModel];

    let emittedAnyDelta = false;
    let emittedMeta = false;
    let attemptError: RuntimeGenerateFailure | null = null;

    for (let mIdx = 0; mIdx < streamModelsToTry.length; mIdx += 1) {
      candidateModel = streamModelsToTry[mIdx];
      attemptError = null;
      for await (const ev of adapter.stream({
        provider: candidate.key.provider,
        model: candidateModel,
        systemInstruction: builtPrompt.systemInstruction,
        messages: ctx.messages,
        maxOutputTokens,
        temperature,
        timeoutMs: 30_000,
        stream: true,
        apiKey,
        aiBinding,
        fetchImpl: ctx.fetchImpl,
        signal: ctx.signal,
      })) {
        if (ev.type === "delta") {
          if (!emittedMeta) {
            emittedMeta = true;
            yield {
              type: "meta",
              provider: candidate.key.provider,
              model: candidateModel,
              streamed: adapter.supportsStreaming,
              usedFallback: attempts > 1 || candidate.isFallback || mIdx > 0,
              sources: ctx.ragBlocks?.map((b) => b.citation),
            };
          }
          emittedAnyDelta = true;
          yield ev;
        } else if (ev.type === "done") {
          if (!emittedMeta) {
            emittedMeta = true;
            yield {
              type: "meta",
              provider: candidate.key.provider,
              model: candidateModel,
              streamed: adapter.supportsStreaming,
              usedFallback: attempts > 1 || candidate.isFallback || mIdx > 0,
              sources: ctx.ragBlocks?.map((b) => b.citation),
            };
          }
          settled = true;
          if (useSharedBreaker) {
            recordQuotaGroupOutcome({
              quotaGroupId: candidate.key.quotaGroupId,
              ok: true,
              nowMs,
            });
          }
          quotaStore?.settle(ctx.requestId, {
            requestId: ctx.requestId,
            providerKeyId: candidate.key.id,
            provider: candidate.key.provider,
            quotaGroupId: candidate.key.quotaGroupId,
            model: candidateModel,
            assistantId: ctx.assistant.assistantId,
            ownerUid: ctx.assistant.ownerUid,
            conversationId: ctx.conversationId,
            visitorSessionHash: ctx.visitorSessionHash,
            inputTokens: ev.usage.inputTokens,
            outputTokens: ev.usage.outputTokens,
            totalTokens: ev.usage.totalTokens,
            latencyMs: ev.latencyMs,
            status: "ok",
            errorCode: null,
            createdAt: new Date(nowMs).toISOString(),
            pricingVersion: AI_PROVIDER_PRICING_VERSION,
            estimatedCostUsd: estimateCostUsdHonest(
              candidateModel,
              ev.usage.inputTokens,
              ev.usage.outputTokens
            ),
            usageSource: ev.usage.usageSource,
            usedFallback: attempts > 1 || candidate.isFallback || mIdx > 0,
            isAdminTest: Boolean(ctx.isAdminTest),
          });
          yield ev;
          return;
        } else if (ev.type === "error") {
          attemptError = ev.failure;
          if (
            !emittedAnyDelta &&
            ev.failure.httpStatus === 404 &&
            mIdx + 1 < streamModelsToTry.length
          ) {
            break;
          }
          if (useSharedBreaker) {
            recordQuotaGroupOutcome({
              quotaGroupId: candidate.key.quotaGroupId,
              ok: false,
              errorKind: ev.failure.errorKind,
              retryAfterSeconds: ev.failure.retryAfterSeconds,
              nowMs,
            });
          }
          if (emittedAnyDelta) {
            // Never switch providers mid-stream after text was already sent
            settled = true;
            quotaStore?.release(ctx.requestId);
            yield ev;
            return;
          }
          break;
        }
      }
      if (
        !emittedAnyDelta &&
        attemptError &&
        attemptError.httpStatus === 404 &&
        mIdx + 1 < streamModelsToTry.length
      ) {
        continue;
      }
      break;
    }

    if (attemptError) {
      lastFailure = attemptError;
      const decision = evaluateFallbackTransition({
        current: candidate,
        remainingCandidates: remaining,
        errorKind: attemptError.errorKind,
        attemptIndex: attempts - 1,
        maxAttempts: routePlan.maxAttempts,
      });
      if (decision.shouldFallbackToNextKey && decision.nextCandidate) {
        remaining = [
          decision.nextCandidate,
          ...remaining.filter((r) => r.key.id !== decision.nextCandidate!.key.id),
        ];
        continue;
      }
      break;
    }
  }

  if (!settled) {
    quotaStore?.release(ctx.requestId);
    yield {
      type: "error",
      failure: lastFailure ?? {
        ok: false,
        provider: preferredProvider,
        model,
        errorKind: "network",
        httpStatus: 503,
        errorCode: "STREAM_FAILED",
        message: "Nie udalo sie uruchomic odpowiedzi strumieniowej AI.",
        latencyMs: 0,
      },
    };
  }
}
