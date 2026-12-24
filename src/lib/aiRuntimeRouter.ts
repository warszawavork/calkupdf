/**
 * Phase 21 Assistant Runtime Orchestrator.
 *
 * Connects:
 * - Phase 19 AI Provider Registry, Multi-Key Routing & Secret Binding Resolver
 * - Phase 20 Assistant Profile Schema
 * - Phase 21 System Prompt Builder, Atomic Quota Manager, and Provider Adapters
 *
 * Strict guarantees:
 * - NEVER accepts raw API keys, provider URLs, or arbitrary secret names from callers.
 * - Enforces quota reserve -> invoke -> settle | release on every request.
 * - NEVER hops between keys in the same `quotaGroupId` on HTTP 429.
 * - NEVER retries 401/403/invalid_key/policy_violation errors.
 * - Supports injectable mock adapters strictly for automated unit/integration testing.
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
import { buildAssistantSystemPrompt, type RagPromptBlock } from "./assistantPromptBuilder";
import type { AssistantProfileRecord } from "./assistantStudioTypes";
import type { KnowledgeSourceCitation } from "./knowledgeBaseTypes";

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

export function resolveModelAndProviderForProfile(
  preferredModelId: string | null
): { provider: ManagedAiProviderId; model: string } {
  if (preferredModelId) {
    const match = AI_MODEL_CATALOG.find(
      (m) => m.modelId === preferredModelId && m.status === "active"
    );
    if (match) {
      return { provider: match.provider, model: match.modelId };
    }
  }
  return { provider: "gemini", model: "gemini-2.5-flash" };
}

function resolveModelForCandidateProvider(
  candidateProvider: ManagedAiProviderId,
  preferredProvider: ManagedAiProviderId,
  preferredModel: string
): string {
  if (candidateProvider === preferredProvider) return preferredModel;
  const fallback = AI_MODEL_CATALOG.find(
    (m) => m.provider === candidateProvider && m.status === "active"
  );
  return fallback?.modelId ?? preferredModel;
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

  for (const c of candidates) {
    const resolved = await resolveAllowlistedSecretHandle(
      c.provider,
      c.bindingName,
      envSources
    );
    const available = resolved.ok;
    bindingAvailability[c.bindingName] = available;
    if (available) {
      keys.push({
        id: c.id,
        displayName: `${c.provider} (${c.bindingName})`,
        provider: c.provider,
        accountLabel: "server-env",
        projectLabel: "default",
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
 * Executes a full non-streaming assistant generation turn with atomic quota reservation,
 * Phase 19 multi-key routing, safe fallback, and honest ledger settlement.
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

  const routePlan = selectProviderKeyRoute(
    keys,
    availability,
    ctx.quotaStates ?? {},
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

  const builtPrompt = buildAssistantSystemPrompt(ctx.assistant.profile, {
    ragBlocks: ctx.ragBlocks,
  });
  const maxOutputTokens = Math.max(
    16,
    Math.min(
      policy.maxOutputTokens,
      ctx.maxOutputTokensOverride ?? policy.maxOutputTokens
    )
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

    // Resolve secret handle only when using a real network adapter (not mock)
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

    const candidateModel = resolveModelForCandidateProvider(
      current.key.provider,
      preferredProvider,
      model
    );
    const genRes = await adapter.generate({
      provider: current.key.provider,
      model: candidateModel,
      systemInstruction: builtPrompt.systemInstruction,
      messages: ctx.messages,
      maxOutputTokens,
      temperature: 0.4,
      timeoutMs: 25_000,
      stream: false,
      apiKey,
      aiBinding,
      fetchImpl: ctx.fetchImpl,
      signal: ctx.signal,
    });

    if (genRes.ok) {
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

      return {
        ok: true,
        result: {
          ...genRes,
          usedFallback: attempts > 1 || current.isFallback,
          attemptCount: attempts,
          providerKeyId: current.key.id,
          estimatedCostUsd,
          sources: ctx.ragBlocks?.map((b) => b.citation),
        },
      };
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

    // Reorder remaining to execute the approved independent candidate next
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
      status: lastFailure.errorKind === "http_429" ? "rate_limited" : lastFailure.errorKind === "timeout" ? "timeout" : "error",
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
 * Executes a streaming assistant turn using the highest-priority eligible key.
 * Falls back to non-streaming honest output if the provider does not support streaming.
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

  const routePlan = selectProviderKeyRoute(keys, availability, ctx.quotaStates ?? {}, {
    preferredProvider,
    model,
    environment: ctx.environment ?? "production",
    allowSameProviderFallback: false,
    allowCrossProviderFallback: false,
    maxAttempts: 1,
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

  const candidate = routePlan.candidates[0];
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
      quotaStore?.release(ctx.requestId);
      yield {
        type: "error",
        failure: {
          ok: false,
          provider: candidate.key.provider,
          model,
          errorKind: "invalid_key",
          httpStatus: 503,
          errorCode: secretRes.reason,
          message: "Sekret dostawcy AI nie jest dostepny.",
          latencyMs: 0,
        },
      };
      return;
    }
    if (secretRes.kind === "api_key") apiKey = secretRes.secretValue;
    else aiBinding = secretRes.aiBinding;
  }

  const builtPrompt = buildAssistantSystemPrompt(ctx.assistant.profile, {
    ragBlocks: ctx.ragBlocks,
  });
  const maxOutputTokens = Math.max(
    16,
    Math.min(policy.maxOutputTokens, ctx.maxOutputTokensOverride ?? policy.maxOutputTokens)
  );

  yield {
    type: "meta",
    provider: candidate.key.provider,
    model,
    streamed: adapter.supportsStreaming,
    sources: ctx.ragBlocks?.map((b) => b.citation),
  };

  let settled = false;
  for await (const ev of adapter.stream({
    provider: candidate.key.provider,
    model,
    systemInstruction: builtPrompt.systemInstruction,
    messages: ctx.messages,
    maxOutputTokens,
    temperature: 0.4,
    timeoutMs: 30_000,
    stream: true,
    apiKey,
    aiBinding,
    fetchImpl: ctx.fetchImpl,
    signal: ctx.signal,
  })) {
    if (ev.type === "done") {
      settled = true;
      quotaStore?.settle(ctx.requestId, {
        requestId: ctx.requestId,
        providerKeyId: candidate.key.id,
        provider: candidate.key.provider,
        quotaGroupId: candidate.key.quotaGroupId,
        model,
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
          model,
          ev.usage.inputTokens,
          ev.usage.outputTokens
        ),
        usageSource: ev.usage.usageSource,
        usedFallback: false,
        isAdminTest: Boolean(ctx.isAdminTest),
      });
    } else if (ev.type === "error") {
      settled = true;
      quotaStore?.release(ctx.requestId);
    }
    yield ev;
  }

  if (!settled) {
    quotaStore?.release(ctx.requestId);
  }
}
