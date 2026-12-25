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
import { fetchWithTimeout } from "./cloudflareFetch";
import { parseAdminAllowlist, requireRoleAuth, type AdminAuthOptions } from "./adminAuth";
import { getSharedAgentCaseStore } from "./agentCaseStore";
import { readAgentFeatureFlags } from "./agentTypes";
import {
  AI_FEATURE_PROFILE_IDS,
  getSharedAiControlCenterStore,
  getUnifiedModelCatalog,
  type AiControlCenterStore,
  type AiFeatureProfileId,
  type SystemDiagnosticArea,
  type SystemDiagnosticsReport,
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
import { getSharedAiRuntimeStore } from "./aiRuntimePublishing";
import {
  apiSecurityHeaders,
  createRequestId,
  isJsonContentType,
  readStreamBoundedJson,
  readStreamBoundedResponseJson,
  sanitizeSingleLine,
} from "./apiSecurity";
import { getSharedKnowledgeState } from "./knowledgeApiHandlers";
import { readKnowledgeFeatureFlags } from "./knowledgeBaseTypes";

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

function buildSystemDiagnostics(params: {
  env: Record<string, string | undefined>;
  cfEnv?: Record<string, unknown> | null;
  store: AiControlCenterStore;
  providers: ReturnType<AiControlCenterStore["buildProviderOverview"]>;
  availableBindingsCount: number;
  totalBindingsCount: number;
  nowIso: string;
}): SystemDiagnosticsReport {
  const { env, cfEnv, store, providers, availableBindingsCount, totalBindingsCount, nowIso } = params;
  const allowlist = parseAdminAllowlist(env);
  const rtFlags = readAiRuntimeFlags(env);
  const kbFlags = readKnowledgeFeatureFlags(env);
  const agentFlags = readAgentFeatureFlags(env);

  const lisekProfile = store.getProfile("lisek");
  const assistantProfile = store.getProfile("customer_assistants");
  const embeddingsProfile = store.getProfile("knowledge_embeddings");
  const lastLisekTest = store.getLastLisekTest();
  const lastDiagnosticRun = store.getLastDiagnosticRun();
  const killSwitch = store.isGlobalKillSwitchActive();

  const runtimeStore = getSharedAiRuntimeStore();
  const agentStore = getSharedAgentCaseStore();
  const kbState = getSharedKnowledgeState();

  const usageErrors = store
    .listUsageEvents()
    .filter((e) => e.status === "error" || e.status === "timeout" || e.status === "rate_limited")
    .slice(-10)
    .reverse()
    .map((e) => ({
      source: "usage_ledger" as const,
      code: e.errorCode ?? e.status.toUpperCase(),
      target: `${e.featureId}/${e.provider}`,
      timestamp: e.timestamp,
    }));

  const agentErrors = agentStore
    .listAudit({ limit: 40 })
    .filter((a) => a.executionStatus.startsWith("rejected_") || a.executionStatus === "error" || a.executionStatus === "timeout")
    .slice(0, 10)
    .map((a) => ({
      source: "agent_audit" as const,
      code: a.errorCode ?? a.executionStatus.toUpperCase(),
      target: a.toolId,
      timestamp: a.timestamp,
    }));

  const recentErrors = [...usageErrors, ...agentErrors]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 12);

  const hasVectorizeBinding = Boolean(cfEnv?.VECTORIZE || env.CLOUDFLARE_VECTORIZE_INDEX?.trim());
  const hasR2Binding = Boolean(cfEnv?.KNOWLEDGE_BUCKET || env.R2_BUCKET_NAME?.trim());
  const hasQueueBinding = Boolean(cfEnv?.KNOWLEDGE_QUEUE || cfEnv?.AGENT_QUEUE);

  const activePubs = runtimeStore.listPublications().filter((p) => p.status === "published").length;
  const activeProvidersCount = providers.filter((p) => p.status === "active" || p.status === "connected").length;
  const configuredProvidersCount = providers.filter((p) => p.availableBindingsCount > 0).length;
  const docsCount = kbState.repo.countDocuments();

  const areas: SystemDiagnosticArea[] = [
    {
      areaId: "auth_rbac",
      order: 1,
      title: "1. Auth / JWKS / Allowlist / RBAC",
      status: allowlist.projectId && allowlist.configured ? "active" : "missing_config",
      summary:
        allowlist.projectId && allowlist.configured
          ? "Weryfikacja RS256 JWKS oraz serwerowe role RBAC aktywne."
          : "Brak pelnej konfiguracji FIREBASE_PROJECT_ID lub allowlisty administratorow.",
      details: `Project ID: ${allowlist.projectId ? "skonfigurowane" : "brak"} | Wpisow UID/Email na allowliscie env: ${allowlist.uids.size + allowlist.emails.size}`,
      metrics: {
        projectConfigured: Boolean(allowlist.projectId),
        allowlistConfigured: allowlist.configured,
        envAllowlistCount: allowlist.uids.size + allowlist.emails.size,
      },
    },
    {
      areaId: "ai_runtime",
      order: 2,
      title: "2. AI Runtime & Public Chat Flags",
      status: killSwitch
        ? "disabled"
        : rtFlags.AI_RUNTIME_ENABLED
          ? "active"
          : "disabled",
      summary: killSwitch
        ? "Zablokowane przez Globalny Kill Switch AI."
        : rtFlags.AI_RUNTIME_ENABLED
          ? "Silnik runtime asystentow wlaczony po stronie serwera."
          : "Tryb fail-closed: AI_RUNTIME_ENABLED jest wylaczone.",
      details: `Public Chat: ${rtFlags.AI_PUBLIC_CHAT_ENABLED ? "ON" : "OFF"} | Streaming: ${rtFlags.AI_STREAMING_ENABLED ? "ON" : "OFF"} | Opublikowanych asystentow w sesji: ${activePubs}`,
      metrics: {
        runtimeEnabled: rtFlags.AI_RUNTIME_ENABLED,
        publicChatEnabled: rtFlags.AI_PUBLIC_CHAT_ENABLED,
        publishedCount: activePubs,
        controlToggleEnabled: assistantProfile.enabled,
      },
    },
    {
      areaId: "providers",
      order: 3,
      title: "3. Dostawcy AI (4 providerow)",
      status: killSwitch
        ? "disabled"
        : activeProvidersCount > 0
          ? "active"
          : configuredProvidersCount > 0
            ? "configured"
            : "missing_config",
      summary: `${configuredProvidersCount}/${providers.length} dostawcow ma wykryty binding lub klucz (${activeProvidersCount} zweryfikowanych testem/ruchem).`,
      details: providers.map((p) => `${p.shortName}: ${p.status}`).join(" | "),
      metrics: {
        totalProviders: providers.length,
        configuredProviders: configuredProvidersCount,
        verifiedProviders: activeProvidersCount,
      },
    },
    {
      areaId: "keys_secrets",
      order: 4,
      title: "4. Klucze i Sekrety Serwerowe",
      status: availableBindingsCount > 0 ? "configured" : "missing_config",
      summary: `Dostepne bindingi z allowlisty: ${availableBindingsCount} z ${totalBindingsCount}. Zero surowych wartosci w API.`,
      details: "Wszystkie klucze i tokeny sa czytane wylacznie z Cloud Secrets / Env po stronie serwera.",
      metrics: {
        availableBindings: availableBindingsCount,
        totalBindings: totalBindingsCount,
      },
    },
    {
      areaId: "models_lisek",
      order: 5,
      title: "5. Katalog Modeli & Lisek AI",
      status: killSwitch
        ? "disabled"
        : !lisekProfile.enabled
          ? "disabled"
          : lastLisekTest?.status === "connected"
            ? "active"
            : lastLisekTest?.status === "degraded" || lastLisekTest?.status === "rate_limited"
              ? "degraded"
              : "not_tested",
      summary: `Lisek AI: ${lisekProfile.provider}/${lisekProfile.modelId} (katalog: ${getUnifiedModelCatalog().length} modeli).`,
      details: lastLisekTest
        ? `Ostatni test (${lastLisekTest.checkedAt.slice(0, 16).replace("T", " ")}): ${lastLisekTest.status}`
        : "Lisek AI nie byl jeszcze recznie przetestowany w biezacej sesji serwera.",
      metrics: {
        lisekEnabled: lisekProfile.enabled,
        catalogModels: getUnifiedModelCatalog().length,
        lastTestStatus: lastLisekTest?.status ?? "not_tested",
      },
    },
    {
      areaId: "embeddings_rag",
      order: 6,
      title: "6. Embeddings & Scoped RAG",
      status: killSwitch
        ? "disabled"
        : kbFlags.AI_DOCUMENT_UPLOAD_ENABLED || kbFlags.AI_RAG_RUNTIME_ENABLED || embeddingsProfile.enabled
          ? "configured"
          : "disabled",
      summary: `Model embeddingow: ${embeddingsProfile.provider}/${embeddingsProfile.modelId}. Dokumenty w pamieci sesji: ${docsCount}.`,
      details: `KB Upload: ${kbFlags.AI_DOCUMENT_UPLOAD_ENABLED ? "ON" : "OFF"} | Vector Search: ${kbFlags.AI_VECTOR_SEARCH_ENABLED ? "ON" : "OFF"} | RAG Runtime: ${kbFlags.AI_RAG_RUNTIME_ENABLED ? "ON" : "OFF"}`,
      metrics: {
        kbUploadEnabled: kbFlags.AI_DOCUMENT_UPLOAD_ENABLED,
        ragRuntimeEnabled: kbFlags.AI_RAG_RUNTIME_ENABLED,
        documentsCount: docsCount,
      },
    },
    {
      areaId: "vectorize",
      order: 7,
      title: "7. Vectorize Binding & Indeks",
      status: hasVectorizeBinding ? "configured" : "in_memory_only",
      summary: hasVectorizeBinding
        ? "Wykryto konfiguracje Cloudflare Vectorize."
        : "Brak natywnego bindingu VECTORIZE - dziala izolowany indeks wektorowy w pamieci.",
      details: `Search flaga: ${kbFlags.AI_VECTOR_SEARCH_ENABLED ? "wlaczona" : "wylaczona"} | Izolacja po tenantScope.`,
      metrics: {
        hasVectorizeBinding,
        vectorSearchEnabled: kbFlags.AI_VECTOR_SEARCH_ENABLED,
      },
    },
    {
      areaId: "r2_storage",
      order: 8,
      title: "8. R2 Object Storage",
      status: hasR2Binding ? "configured" : "in_memory_only",
      summary: hasR2Binding
        ? "Wykryto konfiguracje R2 KNOWLEDGE_BUCKET."
        : "Brak natywnego bindingu R2 - zalaczniki dzialaja w prywatnym adapterze in-memory.",
      details: "Pelna trwałość plikow binarnych po stronie chmury wymaga podpiecia R2 w Cloudflare Workers.",
      metrics: { hasR2Binding },
    },
    {
      areaId: "firestore",
      order: 9,
      title: "9. Firestore Persistence & Rules",
      status: allowlist.projectId ? "configured" : "missing_config",
      summary: allowlist.projectId
        ? "Klient REST Firestore skonfigurowany dla projektu Firebase."
        : "Brak FIREBASE_PROJECT_ID - zapisy chmurowe nieaktywne.",
      details:
        "Nowe kolekcje RBAC / Assistant Studio wymagaja recznej weryfikacji i wdrozenia zaproponowanych regul Firestore przez wlasciciela.",
      metrics: {
        projectConfigured: Boolean(allowlist.projectId),
      },
    },
    {
      areaId: "queues_jobs",
      order: 10,
      title: "10. Kolejki i Zadania w Tle",
      status: hasQueueBinding ? "configured" : "in_memory_only",
      summary: hasQueueBinding
        ? "Wykryto binding kolejek Cloudflare."
        : "Brak kolejki asynchronicznej - przetwarzanie chunkow i spraw wykonywane synchronicznie w zadaniu HTTP.",
      details: `Flagi agenta: TOOLS=${agentFlags.AI_AGENT_TOOLS_ENABLED ? "ON" : "OFF"}, NOTIF=${agentFlags.AI_NOTIFICATIONS_ENABLED ? "ON" : "OFF"}`,
      metrics: {
        hasQueueBinding,
        agentToolsEnabled: agentFlags.AI_AGENT_TOOLS_ENABLED,
        notificationsEnabled: agentFlags.AI_NOTIFICATIONS_ENABLED,
      },
    },
    {
      areaId: "recent_errors",
      order: 11,
      title: "11. Ostatnie Zanonimizowane Bledy",
      status: recentErrors.length > 0 ? "degraded" : "active",
      summary:
        recentErrors.length > 0
          ? `Wykryto ${recentErrors.length} bledow / limitow 429 w biezacym rejestrze sesji.`
          : "Brak zarejestrowanych bledow AI lub odrzucen narzedzi agenta w biezacej sesji.",
      details: "Rejestr zawiera wylacznie kody bledow i moduly docelowe (zero promptow, zero e-maili, zero kluczy).",
      metrics: {
        recentErrorCount: recentErrors.length,
      },
    },
    {
      areaId: "manual_checks",
      order: 12,
      title: "12. Ostatnie Reczne Sprawdzenia (0 tokenow)",
      status: lastDiagnosticRun ? "active" : "not_tested",
      summary: lastDiagnosticRun
        ? `Ostatnia reczna diagnostyka: ${lastDiagnosticRun.checkedAt.slice(0, 16).replace("T", " ")} (${lastDiagnosticRun.healthyAreasCount}/${lastDiagnosticRun.totalAreasCount} ok/skonfig.).`
        : "Diagnostyka nie byla jeszcze uruchamiana recznie. Zadna automatyczna akcja nie zuzywa platnych tokenow AI.",
      details: lastDiagnosticRun?.note ?? "Kliknij przycisk diagnostyki, aby zweryfikowac spojnosc srodowiska bez wywolan AI.",
      metrics: {
        paidAiCallsExecuted: false,
        lastCheckedAt: lastDiagnosticRun?.checkedAt ?? null,
      },
    },
  ];

  return {
    generatedAt: nowIso,
    areas,
    recentErrors,
    lastDiagnosticRun,
  };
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

  const nowIso = new Date(deps?.nowMs ?? Date.now()).toISOString();
  const diagnostics = buildSystemDiagnostics({
    env,
    cfEnv: deps?.cfEnv,
    store,
    providers,
    availableBindingsCount: inspectedBindings.filter((b) => b.available).length,
    totalBindingsCount: inspectedBindings.length,
    nowIso,
  });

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
      diagnostics,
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

  if (type === "run_diagnostics") {
    const nowIso = new Date(deps?.nowMs ?? Date.now()).toISOString();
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
    const preDiagnostics = buildSystemDiagnostics({
      env,
      cfEnv: deps?.cfEnv,
      store,
      providers,
      availableBindingsCount: inspectedBindings.filter((b) => b.available).length,
      totalBindingsCount: inspectedBindings.length,
      nowIso,
    });
    const healthyAreasCount = preDiagnostics.areas.filter(
      (a) => a.status === "active" || a.status === "configured"
    ).length;
    const warningsCount = preDiagnostics.areas.filter(
      (a) => a.status === "missing_config" || a.status === "degraded"
    ).length;
    store.recordDiagnosticRun(
      {
        checkedAt: nowIso,
        actorUid: auth.principal.uid,
        paidAiCallsExecuted: false,
        healthyAreasCount,
        totalAreasCount: preDiagnostics.areas.length,
        warningsCount,
        note: "Reczna weryfikacja 12 obszarow zakonczona bez wykonywania platnych wywolan AI.",
      },
      auth.principal.role,
      reason || "Reczna weryfikacja diagnostyki 12 obszarow."
    );
    const updatedDiagnostics = buildSystemDiagnostics({
      env,
      cfEnv: deps?.cfEnv,
      store,
      providers,
      availableBindingsCount: inspectedBindings.filter((b) => b.available).length,
      totalBindingsCount: inspectedBindings.length,
      nowIso,
    });
    return NextResponse.json(
      { ok: true, diagnostics: updatedDiagnostics, requestId },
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
      const res = await fetchWithTimeout(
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
          timeoutMs: Math.min(12_000, lisekProfile.timeoutMs),
        },
        fetchImpl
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
      const res = await fetchWithTimeout(
        endpoint,
        {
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
          timeoutMs: Math.min(12_000, lisekProfile.timeoutMs),
        },
        fetchImpl
      );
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
