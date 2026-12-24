/**
 * Phase 23.2 Unified AI Control Center API Handlers.
 *
 * Security invariants:
 * - Protected by Phase 23.1 `requireRoleAuth(["provider_manager"])` (allows OWNER_ADMIN,
 *   ADMIN, AI_MANAGER; blocks ASSISTANT_USER, USER, unverified, suspended, revoked).
 * - Zero raw API keys, tokens, secret values, or partial key masks returned or logged.
 * - Strict `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, CSRF `Origin`,
 *   `Content-Type: application/json`, stream-bounded JSON, and explicit HTTP 405.
 * - Honest statuses and usage metrics only (zero fake numbers or fabricated "Connected").
 */

import { NextResponse } from "next/server";
import { requireRoleAuth, type AdminAuthOptions } from "./adminAuth";
import {
  AI_FEATURE_PROFILE_IDS,
  getSharedAiControlCenterStore,
  getUnifiedModelCatalog,
  type AiControlCenterStore,
  type AiFeatureProfileId,
  type UsageRangeKey,
} from "./aiControlCenter";
import { isTrustedAdminOrigin } from "./aiProviderAdminHandler";
import { assertNoSecretFields } from "./aiProviderManagerTypes";
import {
  ALLOWLISTED_SECRET_BINDINGS,
  AI_PROVIDER_REGISTRY,
  type ManagedAiProviderId,
} from "./aiProviderRegistry";
import {
  inspectAllAllowlistedBindings,
  resolveAllowlistedSecretHandle,
  type RuntimeEnvSources,
} from "./aiProviderSecrets";
import { readAiRuntimeFlags } from "./aiRuntimeFlags";
import {
  apiSecurityHeaders,
  createRequestId,
  isJsonContentType,
  readStreamBoundedJson,
  readStreamBoundedResponseJson,
  sanitizeSingleLine,
} from "./apiSecurity";

export interface AiControlCenterDeps extends AdminAuthOptions {
  controlStore?: AiControlCenterStore;
  cfEnv?: Record<string, unknown> | null;
  providerFetchImpl?: typeof fetch;
}

function noIndexHeaders(requestId: string, extra?: Record<string, string>) {
  return apiSecurityHeaders(requestId, {
    "Cache-Control": "no-store, private, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
    ...(extra || {}),
  });
}

export function handleControlCenterMethodNotAllowed(allowed: string): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obslugiwana.", requestId },
    { status: 405, headers: noIndexHeaders(requestId, { Allow: allowed }) }
  );
}

function buildEnvSources(
  env: Record<string, string | undefined>,
  cfEnv?: Record<string, unknown> | null
): RuntimeEnvSources {
  return { processEnv: env, cfEnv: cfEnv ?? undefined };
}

function parseUsageRange(raw: string | null): UsageRangeKey {
  if (raw === "today" || raw === "7d" || raw === "30d" || raw === "month") return raw;
  return "7d";
}

function isFeatureProfileId(raw: unknown): raw is AiFeatureProfileId {
  return typeof raw === "string" && (AI_FEATURE_PROFILE_IDS as readonly string[]).includes(raw);
}

/**
 * GET /api/admin/ai-control-center?range=today|7d|30d|month
 */
export async function handleControlCenterGet(
  req: Request,
  deps?: AiControlCenterDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const auth = await requireRoleAuth(req, ["provider_manager"], deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const env = deps?.env ?? process.env;
  const store = deps?.controlStore ?? getSharedAiControlCenterStore();
  const url = new URL(req.url);
  const range = parseUsageRange(url.searchParams.get("range"));

  const inspectedBindings = await inspectAllAllowlistedBindings(buildEnvSources(env, deps?.cfEnv));
  const bindingAvailability: Record<string, boolean> = {};
  const providerBindings: Record<ManagedAiProviderId, string[]> = {
    gemini: [],
    groq: [],
    cloudflare_workers_ai: [],
    openrouter: [],
  };
  for (const b of ALLOWLISTED_SECRET_BINDINGS) {
    providerBindings[b.provider].push(b.bindingName);
  }
  for (const info of inspectedBindings) {
    bindingAvailability[info.bindingName] = info.available;
  }

  const providers = store.buildProviderOverview({
    bindingAvailability,
    providerBindings,
  });

  const usage = store.getUsageSnapshot(range, deps?.nowMs);
  const usageAllRanges = {
    today: store.getUsageSnapshot("today", deps?.nowMs),
    "7d": store.getUsageSnapshot("7d", deps?.nowMs),
    "30d": store.getUsageSnapshot("30d", deps?.nowMs),
    month: store.getUsageSnapshot("month", deps?.nowMs),
  };

  return NextResponse.json(
    {
      ok: true,
      actorRole: auth.principal.role,
      globalKillSwitch: store.isGlobalKillSwitchActive(),
      runtimeFlags: readAiRuntimeFlags(env),
      providers,
      bindings: inspectedBindings.map((b) => ({
        bindingName: b.bindingName,
        provider: b.provider,
        mechanism: b.mechanism,
        available: b.available,
        runtimeSource: b.runtimeSource,
        legacyLisekManaged: Boolean(b.legacyLisekManaged),
      })),
      profiles: store.listProfiles(),
      lisekSettings: store.getLisekSettings(),
      lastLisekTest: store.getLastLisekTest(),
      models: getUnifiedModelCatalog(),
      usage,
      usageAllRanges,
      audit: store.listAudit(60),
      summary: {
        activeProviders: providers.filter((p) => p.status === "active" || p.status === "connected").length,
        availableBindings: inspectedBindings.filter((b) => b.available).length,
        missingBindings: inspectedBindings.filter((b) => !b.available).length,
        enabledProfiles: store.listProfiles().filter((p) => p.enabled).length,
        totalProfiles: AI_FEATURE_PROFILE_IDS.length,
        catalogModels: getUnifiedModelCatalog().length,
      },
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

/**
 * PATCH /api/admin/ai-control-center
 * Body shapes:
 * - { type: "kill_switch", active: boolean, reason: string }
 * - { type: "profile", profileId: AiFeatureProfileId, patch: {...}, reason: string }
 * - { type: "lisek_settings", patch: {...}, reason: string }
 */
export async function handleControlCenterPatch(
  req: Request,
  deps?: AiControlCenterDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, code: "UNTRUSTED_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }
  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONTENT_TYPE", error: "Wymagany Content-Type: application/json.", requestId },
      { status: 415, headers: noIndexHeaders(requestId) }
    );
  }

  const auth = await requireRoleAuth(req, ["provider_manager"], deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 16 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const secCheck = assertNoSecretFields(parsed.data);
  if (!secCheck.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: "SECRET_FIELD_FORBIDDEN",
        error: "Zabronione pole sekretu. Sekrety dodaje sie wylacznie w Cloudflare Secrets / Env.",
        requestId,
      },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const store = deps?.controlStore ?? getSharedAiControlCenterStore();
  const type = parsed.data.type;
  const reason = typeof parsed.data.reason === "string" ? parsed.data.reason : "";

  if (type === "kill_switch") {
    const res = store.setGlobalKillSwitch({
      active: parsed.data.active === true,
      actorUid: auth.principal.uid,
      actorRole: auth.principal.role,
      reason,
    });
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, code: res.code, error: res.error, requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json(
      { ok: true, globalKillSwitch: res.globalKillSwitch, requestId },
      { status: 200, headers: noIndexHeaders(requestId) }
    );
  }

  if (type === "profile") {
    if (!isFeatureProfileId(parsed.data.profileId)) {
      return NextResponse.json(
        { ok: false, code: "INVALID_PROFILE", error: "Nieprawidlowy identyfikator profilu AI.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    const patch =
      parsed.data.patch && typeof parsed.data.patch === "object"
        ? (parsed.data.patch as Record<string, unknown>)
        : {};
    const res = store.updateProfile({
      id: parsed.data.profileId,
      patch,
      actorUid: auth.principal.uid,
      actorRole: auth.principal.role,
      reason,
    });
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, code: res.code, error: res.error, requestId },
        { status: res.status, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json(
      { ok: true, profile: res.profile, requestId },
      { status: 200, headers: noIndexHeaders(requestId) }
    );
  }

  if (type === "lisek_settings") {
    const patch =
      parsed.data.patch && typeof parsed.data.patch === "object"
        ? (parsed.data.patch as Record<string, unknown>)
        : {};
    const res = store.updateLisekSettings({
      patch,
      actorUid: auth.principal.uid,
      actorRole: auth.principal.role,
      reason,
    });
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, code: res.code, error: res.error, requestId },
        { status: res.status, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json(
      { ok: true, lisekSettings: res.settings, requestId },
      { status: 200, headers: noIndexHeaders(requestId) }
    );
  }

  return NextResponse.json(
    { ok: false, code: "INVALID_ACTION", error: "Nieobslugiwany typ operacji.", requestId },
    { status: 400, headers: noIndexHeaders(requestId) }
  );
}

/**
 * POST /api/admin/ai-control-center/test-lisek
 * Runs a bounded live test of Lisek AI's configured provider & binding without exposing any key.
 */
export async function handleTestLisekPost(
  req: Request,
  deps?: AiControlCenterDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, code: "UNTRUSTED_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }
  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONTENT_TYPE", error: "Wymagany Content-Type: application/json.", requestId },
      { status: 415, headers: noIndexHeaders(requestId) }
    );
  }

  const auth = await requireRoleAuth(req, ["provider_manager"], deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<{ prompt?: unknown }>(req, 4 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const store = deps?.controlStore ?? getSharedAiControlCenterStore();
  const checkedAt = new Date(deps?.nowMs ?? Date.now()).toISOString();

  if (store.isGlobalKillSwitchActive()) {
    const result = {
      checkedAt,
      status: "disabled" as const,
      provider: null,
      modelId: null,
      keyDisplayName: null,
      latencyMs: null,
      message: "Globalny kill switch AI jest aktywny - test wstrzymany.",
    };
    store.recordLisekTestResult(result, auth.principal.uid, auth.principal.role);
    return NextResponse.json({ ok: false, ...result, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }

  const lisekProfile = store.getProfile("lisek");
  if (!lisekProfile.enabled) {
    const result = {
      checkedAt,
      status: "disabled" as const,
      provider: lisekProfile.provider,
      modelId: lisekProfile.modelId,
      keyDisplayName: null,
      latencyMs: null,
      message: "Profil Lisek AI jest wylaczony.",
    };
    store.recordLisekTestResult(result, auth.principal.uid, auth.principal.role);
    return NextResponse.json({ ok: false, ...result, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }

  const bindingName =
    lisekProfile.primaryBindingName ||
    (lisekProfile.provider === "gemini" ? "GEMINI_API_KEY" : "GROQ_API_KEY");
  const handle = await resolveAllowlistedSecretHandle(
    lisekProfile.provider,
    bindingName,
    buildEnvSources(env, deps?.cfEnv)
  );

  if (!handle.ok || handle.kind !== "api_key" || !handle.secretValue) {
    const result = {
      checkedAt,
      status: "missing_secret" as const,
      provider: lisekProfile.provider,
      modelId: lisekProfile.modelId,
      keyDisplayName: bindingName,
      latencyMs: null,
      message: `Brak skonfigurowanego sekretu/bindingu (${bindingName}) po stronie serwera.`,
    };
    store.recordLisekTestResult(result, auth.principal.uid, auth.principal.role);
    return NextResponse.json({ ok: false, ...result, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }
  const secretValue = handle.secretValue;

  const prompt = sanitizeSingleLine(
    typeof parsed.data.prompt === "string" && parsed.data.prompt.trim()
      ? parsed.data.prompt
      : "Odpowiedz jednym zdaniem: czy dzialasz poprawnie?",
    300
  );

  const fetchImpl = deps?.providerFetchImpl ?? fetch;
  const started = Date.now();
  const providerDef = AI_PROVIDER_REGISTRY[lisekProfile.provider];
  try {
    let inputTokens: number | null = null;
    let outputTokens: number | null = null;
    let totalTokens: number | null = null;
    let replyPreview = "";
    let ok = false;
    let httpStatus = 0;

    if (lisekProfile.provider === "gemini") {
      const res = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          lisekProfile.modelId
        )}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": secretValue,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: Math.min(200, Math.max(32, lisekProfile.maxOutputTokens)),
              ...(lisekProfile.temperature !== null ? { temperature: lisekProfile.temperature } : {}),
            },
          }),
          redirect: "error",
          signal: AbortSignal.timeout(Math.min(12_000, lisekProfile.timeoutMs)),
        }
      );
      httpStatus = res.status;
      if (res.ok) {
        const body = await readStreamBoundedResponseJson<{
          candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
          usageMetadata?: {
            promptTokenCount?: unknown;
            candidatesTokenCount?: unknown;
            totalTokenCount?: unknown;
          };
        }>(res, 64 * 1024);
        if (body.ok) {
          const text = body.data?.candidates?.[0]?.content?.parts?.[0]?.text;
          replyPreview = typeof text === "string" ? text.trim().slice(0, 300) : "";
          const um = body.data?.usageMetadata;
          if (typeof um?.promptTokenCount === "number") inputTokens = um.promptTokenCount;
          if (typeof um?.candidatesTokenCount === "number") outputTokens = um.candidatesTokenCount;
          if (typeof um?.totalTokenCount === "number") totalTokens = um.totalTokenCount;
          ok = true;
        }
      }
    } else if (lisekProfile.provider === "groq" || lisekProfile.provider === "openrouter") {
      const endpoint =
        lisekProfile.provider === "groq"
          ? "https://api.groq.com/openai/v1/chat/completions"
          : "https://openrouter.ai/api/v1/chat/completions";
      const res = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${secretValue}`,
        },
        body: JSON.stringify({
          model: lisekProfile.modelId,
          max_tokens: Math.min(200, Math.max(32, lisekProfile.maxOutputTokens)),
          ...(lisekProfile.temperature !== null ? { temperature: lisekProfile.temperature } : {}),
          messages: [{ role: "user", content: prompt }],
        }),
        redirect: "error",
        signal: AbortSignal.timeout(Math.min(12_000, lisekProfile.timeoutMs)),
      });
      httpStatus = res.status;
      if (res.ok) {
        const body = await readStreamBoundedResponseJson<{
          choices?: Array<{ message?: { content?: unknown } }>;
          usage?: {
            prompt_tokens?: unknown;
            completion_tokens?: unknown;
            total_tokens?: unknown;
          };
        }>(res, 64 * 1024);
        if (body.ok) {
          const text = body.data?.choices?.[0]?.message?.content;
          replyPreview = typeof text === "string" ? text.trim().slice(0, 300) : "";
          const u = body.data?.usage;
          if (typeof u?.prompt_tokens === "number") inputTokens = u.prompt_tokens;
          if (typeof u?.completion_tokens === "number") outputTokens = u.completion_tokens;
          if (typeof u?.total_tokens === "number") totalTokens = u.total_tokens;
          ok = true;
        }
      }
    } else {
      const result = {
        checkedAt,
        status: "degraded" as const,
        provider: lisekProfile.provider,
        modelId: lisekProfile.modelId,
        keyDisplayName: bindingName,
        latencyMs: null,
        message: "Test Liska dla tego providera wymaga natywnego bindingu Workera.",
      };
      store.recordLisekTestResult(result, auth.principal.uid, auth.principal.role);
      return NextResponse.json({ ok: false, ...result, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
    }

    const latencyMs = Date.now() - started;
    const status: "connected" | "rate_limited" | "degraded" = ok
      ? "connected"
      : httpStatus === 429
      ? "rate_limited"
      : "degraded";
    const dataSource =
      totalTokens !== null || inputTokens !== null || outputTokens !== null
        ? "provider_actual"
        : "local_usage";

    store.recordUsage({
      featureId: "lisek",
      provider: lisekProfile.provider,
      modelId: lisekProfile.modelId,
      keyDisplayName: bindingName,
      quotaGroupId: `${lisekProfile.provider}_${providerDef.defaultQuotaScope}`,
      inputTokens,
      outputTokens,
      totalTokens,
      latencyMs,
      status: ok ? "ok" : httpStatus === 429 ? "rate_limited" : "error",
      errorCode: ok ? null : `HTTP_${httpStatus || "ERR"}`,
      dataSource,
      costUsd: null,
      currency: null,
      pricingLabel: providerDef.id === "openrouter" ? "unavailable" : "free_documented",
    });

    const summary = {
      checkedAt,
      status,
      provider: lisekProfile.provider,
      modelId: lisekProfile.modelId,
      keyDisplayName: bindingName,
      latencyMs,
      message: ok
        ? "Polaczenie z modelem Liska AI potwierdzone."
        : `Test zakonczony niepowodzeniem (HTTP ${httpStatus || "brak"}).`,
    };
    store.recordLisekTestResult(summary, auth.principal.uid, auth.principal.role);

    return NextResponse.json(
      {
        ok,
        ...summary,
        replyPreview: ok ? replyPreview : null,
        tokens: { inputTokens, outputTokens, totalTokens },
        dataSource,
        requestId,
      },
      { status: 200, headers: noIndexHeaders(requestId) }
    );
  } catch {
    const latencyMs = Date.now() - started;
    const summary = {
      checkedAt,
      status: "degraded" as const,
      provider: lisekProfile.provider,
      modelId: lisekProfile.modelId,
      keyDisplayName: bindingName,
      latencyMs,
      message: "Przekroczono czas oczekiwania lub blad sieci podczas testu Liska.",
    };
    store.recordLisekTestResult(summary, auth.principal.uid, auth.principal.role);
    return NextResponse.json({ ok: false, ...summary, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }
}
