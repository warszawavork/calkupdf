/**
 * Hardened server-side handlers for `/api/admin/ai-providers/*`.
 *
 * Security protections enforced on every request:
 * - Fail-closed Firebase RS256 ID Token + server-only `ADMIN_UIDS` / `ADMIN_EMAILS` (`requireAdminAuth`).
 * - Pre-auth Cloudflare IP rate limiting + post-auth per-admin UID rate limiting.
 * - Origin / CSRF validation on mutating requests (`POST`/`PUT`).
 * - Strict `Content-Type: application/json` check + stream-bounded JSON body cap (16 KB).
 * - Explicit rejection of secret fields (`apiKey`, `secretValue`, etc.) and arbitrary URLs (`baseUrl`, etc.).
 * - Strict allowlist for both secret binding names and upstream provider hostnames.
 * - Zero secret values, zero partial masks, zero Authorization headers, and zero raw upstream bodies in logs or responses.
 */

import { NextResponse } from "next/server";
import { fetchWithTimeout } from "./cloudflareFetch";
import { requireRoleAuth, type AdminAuthOptions } from "./adminAuth";

async function requireProviderManagerAuth(req: Request, options: AdminAuthOptions) {
  const res = await requireRoleAuth(req, ["provider_manager"], options);
  if (!res.ok) return res;
  return {
    ok: true as const,
    admin: {
      uid: res.principal.uid,
      matchedBy: res.principal.matchedBy,
      role: res.principal.role,
    },
  };
}
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  logApiEvent,
  rateLimitHeaders,
  readStreamBoundedJson,
  readStreamBoundedResponseJson,
  sanitizeSingleLine,
} from "./apiSecurity";
import { hasForbiddenUrlOverride, validateTrustedHttpsUrl } from "./aiProviderGuard";
import {
  AI_MODEL_CATALOG,
  AI_PROVIDER_LIST,
  AI_PROVIDER_PRICING_VERSION,
  AI_PROVIDER_REGISTRY,
  isAllowlistedBindingForProvider,
  isManagedAiProviderId,
  type ManagedAiProviderId,
} from "./aiProviderRegistry";
import {
  assertNoSecretFields,
  validateProviderKeyInput,
  type ConnectionTestResultPayload,
  type ConnectionTestStatus,
} from "./aiProviderManagerTypes";
import {
  DEFAULT_AI_SYSTEM_LIMITS,
  LIMIT_FIELD_DESCRIPTORS,
  validateAiSystemLimits,
} from "./aiProviderLimits";
import {
  inspectAllAllowlistedBindings,
  resolveAllowlistedSecretHandle,
  type RuntimeEnvSources,
} from "./aiProviderSecrets";

const GET_LIMIT_PER_10_MIN = 40;
const MUTATION_LIMIT_PER_10_MIN = 30;
const TEST_LIMIT_PER_10_MIN = 12;
const RATE_WINDOW_MS = 10 * 60_000;
const MAX_BODY_BYTES = 16 * 1024;
const PROVIDER_TEST_TIMEOUT_MS = 8_000;
const MAX_UPSTREAM_TEST_BYTES = 128 * 1024;

export interface AiProviderAdminDeps extends AdminAuthOptions {
  providerFetchImpl?: typeof fetch;
  cfEnv?: Record<string, unknown> | null;
}

function noIndexApiHeaders(
  requestId: string,
  extra?: Record<string, string>
): Record<string, string> {
  return apiSecurityHeaders(requestId, {
    "Cache-Control": "no-store, private, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
    ...(extra || {}),
  });
}

function safeUidTag(uid: string): string {
  return uid.slice(0, 8);
}

/**
 * Verifies same-origin for browser state-changing requests when an Origin header is sent.
 */
export function isTrustedAdminOrigin(req: Request, env: Record<string, string | undefined>): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // Non-browser / server-to-server Bearer calls do not send Origin

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  const hostHeader = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").trim().toLowerCase();
  if (hostHeader && parsedOrigin.host.toLowerCase() === hostHeader) {
    return true;
  }

  const siteUrl = (env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (siteUrl) {
    try {
      const parsedSite = new URL(siteUrl);
      if (parsedSite.origin.toLowerCase() === parsedOrigin.origin.toLowerCase()) {
        return true;
      }
    } catch {
      /* ignore invalid site url */
    }
  }

  return false;
}

export function handleAdminProvidersMethodNotAllowed(allowed: string): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obslugiwana.", requestId },
    {
      status: 405,
      headers: noIndexApiHeaders(requestId, { Allow: allowed }),
    }
  );
}

/**
 * GET /api/admin/ai-providers
 * Returns provider registry, verified catalog, real allowlisted binding availability,
 * default limits, and Cloudflare Secrets Store integration metadata (ZERO secret values).
 */
export async function handleAdminProvidersGet(
  req: Request,
  deps?: AiProviderAdminDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(`ai-pm-get:ip:${cfIp}`, GET_LIMIT_PER_10_MIN, RATE_WINDOW_MS, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Zbyt wiele zapytan. Sprobuj ponownie za chwile.", requestId },
      {
        status: 429,
        headers: noIndexApiHeaders(requestId, rateLimitHeaders(ipRl, GET_LIMIT_PER_10_MIN, nowMs)),
      }
    );
  }

  const auth = await requireProviderManagerAuth(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
  });

  if (!auth.ok) {
    logApiEvent("warn", "/api/admin/ai-providers", requestId, "GET authorization denied", {
      status: auth.status,
      code: auth.code,
    });
    return NextResponse.json(
      { ok: false, error: auth.error, code: auth.code, requestId },
      { status: auth.status, headers: noIndexApiHeaders(requestId) }
    );
  }

  const uidRl = checkRateLimit(
    `ai-pm-get:uid:${auth.admin.uid}`,
    GET_LIMIT_PER_10_MIN,
    RATE_WINDOW_MS,
    nowMs
  );
  const headers = noIndexApiHeaders(requestId, rateLimitHeaders(uidRl, GET_LIMIT_PER_10_MIN, nowMs));
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit odswiezen panelu. Sprobuj pozniej.", requestId },
      { status: 429, headers }
    );
  }

  const runtimeSources: RuntimeEnvSources = {
    processEnv: env,
    cfEnv: deps?.cfEnv,
  };
  const bindings = await inspectAllAllowlistedBindings(runtimeSources);

  const runtimeInfo = {
    secretsStoreSupportedByCode: true,
    cloudflareContextDetected: bindings.some(
      (b) =>
        b.runtimeSource === "cloudflare_secrets_store" ||
        b.runtimeSource === "cloudflare_ai_binding"
    ),
    pricingVersion: AI_PROVIDER_PRICING_VERSION,
    checkedAt: new Date(nowMs).toISOString(),
  };

  return NextResponse.json(
    {
      ok: true,
      requestId,
      admin: {
        uid: auth.admin.uid,
        matchedBy: auth.admin.matchedBy,
      },
      providers: AI_PROVIDER_LIST,
      models: AI_MODEL_CATALOG,
      bindings,
      defaultLimits: DEFAULT_AI_SYSTEM_LIMITS,
      limitDescriptors: LIMIT_FIELD_DESCRIPTORS,
      runtimeInfo,
    },
    { status: 200, headers }
  );
}

/**
 * POST /api/admin/ai-providers/test
 * Explicit admin-only connection test using allowlisted server bindings ONLY.
 * Uses zero-token endpoints (`GET /v1beta/models?pageSize=1`, `GET /openai/v1/models`,
 * `GET /api/v1/key`, or Workers AI binding check).
 */
export async function handleAdminProviderTestPost(
  req: Request,
  deps?: AiProviderAdminDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);
  const providerFetch = deps?.providerFetchImpl ?? fetch;

  const ipRl = checkRateLimit(`ai-pm-test:ip:${cfIp}`, TEST_LIMIT_PER_10_MIN * 2, RATE_WINDOW_MS, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit testow polaczen.", requestId },
      {
        status: 429,
        headers: noIndexApiHeaders(requestId, rateLimitHeaders(ipRl, TEST_LIMIT_PER_10_MIN * 2, nowMs)),
      }
    );
  }

  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, error: "Niezaufane zrodlo zadania (Origin).", requestId },
      { status: 403, headers: noIndexApiHeaders(requestId) }
    );
  }

  const auth = await requireProviderManagerAuth(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
  });

  if (!auth.ok) {
    logApiEvent("warn", "/api/admin/ai-providers/test", requestId, "POST authorization denied", {
      status: auth.status,
      code: auth.code,
    });
    return NextResponse.json(
      { ok: false, error: auth.error, code: auth.code, requestId },
      { status: auth.status, headers: noIndexApiHeaders(requestId) }
    );
  }

  const uidRl = checkRateLimit(
    `ai-pm-test:uid:${auth.admin.uid}`,
    TEST_LIMIT_PER_10_MIN,
    RATE_WINDOW_MS,
    nowMs
  );
  const headers = noIndexApiHeaders(requestId, rateLimitHeaders(uidRl, TEST_LIMIT_PER_10_MIN, nowMs));
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Limit testow polaczen (12 / 10 min). Sprobuj pozniej.", requestId },
      { status: 429, headers }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany naglowek Content-Type: application/json.", requestId },
      { status: 415, headers }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers }
    );
  }

  const body = parsed.data;

  // Explicitly forbid custom URL overrides and raw API key injection
  if (hasForbiddenUrlOverride(body)) {
    logApiEvent("warn", "/api/admin/ai-providers/test", requestId, "Blocked arbitrary URL override", {
      admin: safeUidTag(auth.admin.uid),
    });
    return NextResponse.json(
      {
        ok: false,
        error: "Wlasne adresy URL testowe sa zablokowane. Endpointy pochodza wylacznie z allowlisty.",
        requestId,
      },
      { status: 400, headers }
    );
  }

  const secretGuard = assertNoSecretFields(body);
  if (!secretGuard.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Test polaczenia korzysta wylacznie z allowlistowanych bindingow po stronie serwera. Nie wysylaj surowych kluczy API.",
        requestId,
      },
      { status: 400, headers }
    );
  }

  if (!isManagedAiProviderId(body.provider)) {
    return NextResponse.json(
      { ok: false, error: "Nieprawidlowy dostawca AI.", requestId },
      { status: 400, headers }
    );
  }
  const provider: ManagedAiProviderId = body.provider;
  const bindingName = sanitizeSingleLine(body.bindingName, 64);
  const keyId = sanitizeSingleLine(body.keyId, 64) || null;

  if (!bindingName || !isAllowlistedBindingForProvider(bindingName, provider)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Wskazany binding nie znajduje sie na bezpiecznej allowliscie dla wybranego dostawcy.",
        requestId,
      },
      { status: 400, headers }
    );
  }

  const providerSpec = AI_PROVIDER_REGISTRY[provider];
  const startedAt = Date.now();
  const checkedAt = new Date(nowMs).toISOString();

  const resolved = await resolveAllowlistedSecretHandle(provider, bindingName, {
    processEnv: env,
    cfEnv: deps?.cfEnv,
  });

  if (!resolved.ok) {
    const status: ConnectionTestStatus =
      resolved.reason === "MISSING_BINDING" ? "missing_binding" : "missing_secret";
    const result: ConnectionTestResultPayload = {
      ok: false,
      provider,
      bindingName,
      keyId,
      status,
      strategy: providerSpec.connectionTestStrategy,
      consumesTokens: false,
      latencyMs: Date.now() - startedAt,
      checkedAt,
      message:
        status === "missing_binding"
          ? `Brak przypisanego bindingu "${bindingName}" w aktualnym srodowisku Workera.`
          : `Brak ustawionej wartosci sekretu dla bindingu "${bindingName}" po stronie serwera.`,
      errorCode: resolved.reason,
    };
    logApiEvent("info", "/api/admin/ai-providers/test", requestId, "Binding or secret absent", {
      provider,
      bindingName,
      status,
      admin: safeUidTag(auth.admin.uid),
    });
    return NextResponse.json({ ok: true, result, requestId }, { status: 200, headers });
  }

  // Case 1: Cloudflare Workers AI native binding (no HTTP secret call needed)
  if (resolved.kind === "cloudflare_ai_binding") {
    const result: ConnectionTestResultPayload = {
      ok: true,
      provider,
      bindingName,
      keyId,
      status: "connected",
      strategy: "binding_presence_check",
      consumesTokens: false,
      latencyMs: Date.now() - startedAt,
      checkedAt,
      message: `Natywny binding Cloudflare Workers AI (${bindingName}) jest dostepny w srodowisku uruchomieniowym (0 zuzytych Neuronow).`,
      errorCode: null,
    };
    logApiEvent("info", "/api/admin/ai-providers/test", requestId, "Cloudflare AI binding verified", {
      provider,
      bindingName,
      admin: safeUidTag(auth.admin.uid),
    });
    return NextResponse.json({ ok: true, result, requestId }, { status: 200, headers });
  }

  // Case 2: API-key providers (Gemini, Groq, OpenRouter) - zero-token auth endpoints only
  const endpointUrl = providerSpec.testEndpointUrl;
  const trustedHost = providerSpec.trustedHostname;
  if (!endpointUrl || !trustedHost) {
    return NextResponse.json(
      { ok: false, error: "Brak zdefiniowanego endpointu testowego dla dostawcy.", requestId },
      { status: 500, headers }
    );
  }

  const urlCheck = validateTrustedHttpsUrl(endpointUrl, trustedHost);
  if (!urlCheck.ok) {
    return NextResponse.json(
      { ok: false, error: "Zablokowano niedozwolony cel polaczenia.", requestId },
      { status: 400, headers }
    );
  }

  const outboundHeaders: Record<string, string> = {
    Accept: "application/json",
  };
  if (provider === "gemini") {
    outboundHeaders["x-goog-api-key"] = resolved.secretValue;
  } else {
    outboundHeaders.Authorization = `Bearer ${resolved.secretValue}`;
  }

  try {
    const upstreamRes = await fetchWithTimeout(
      urlCheck.url.toString(),
      {
        method: "GET",
        headers: outboundHeaders,
        timeoutMs: PROVIDER_TEST_TIMEOUT_MS,
      },
      providerFetch
    );
    const latencyMs = Date.now() - startedAt;

    if (!upstreamRes.ok) {
      let status: ConnectionTestStatus = "provider_unavailable";
      let message = `Dostawca ${providerSpec.shortName} zwrocil blad polaczenia (HTTP ${upstreamRes.status}).`;
      if (upstreamRes.status === 401 || upstreamRes.status === 403) {
        status = "authentication_failed";
        message = `Dostawca ${providerSpec.shortName} odrzucil klucz API lub uprawnienia (HTTP ${upstreamRes.status}).`;
      } else if (upstreamRes.status === 429) {
        status = "rate_limited";
        message = `Przekroczono limit zapytan u dostawcy ${providerSpec.shortName} (HTTP 429).`;
      }

      const result: ConnectionTestResultPayload = {
        ok: false,
        provider,
        bindingName,
        keyId,
        status,
        strategy: providerSpec.connectionTestStrategy,
        consumesTokens: false,
        latencyMs,
        checkedAt,
        message,
        errorCode: `HTTP_${upstreamRes.status}`,
      };
      logApiEvent("warn", "/api/admin/ai-providers/test", requestId, "Provider test non-OK", {
        provider,
        bindingName,
        httpStatus: upstreamRes.status,
        admin: safeUidTag(auth.admin.uid),
      });
      return NextResponse.json({ ok: true, result, requestId }, { status: 200, headers });
    }

    // Parse ONLY safe non-secret diagnostic counters from upstream response
    const parsedUpstream = await readStreamBoundedResponseJson<Record<string, unknown>>(
      upstreamRes,
      MAX_UPSTREAM_TEST_BYTES
    );

    const providerMetadata: ConnectionTestResultPayload["providerMetadata"] = {};
    if (parsedUpstream.ok && parsedUpstream.data && typeof parsedUpstream.data === "object") {
      if (provider === "gemini" && Array.isArray(parsedUpstream.data.models)) {
        providerMetadata.modelsCount = parsedUpstream.data.models.length;
      } else if (provider === "groq" && Array.isArray(parsedUpstream.data.data)) {
        providerMetadata.modelsCount = parsedUpstream.data.data.length;
      } else if (
        provider === "openrouter" &&
        parsedUpstream.data.data &&
        typeof parsedUpstream.data.data === "object"
      ) {
        const d = parsedUpstream.data.data as Record<string, unknown>;
        providerMetadata.keyUsageUsd = typeof d.usage === "number" ? d.usage : null;
        providerMetadata.keyLimitUsd = typeof d.limit === "number" ? d.limit : null;
        providerMetadata.keyLimitRemainingUsd =
          typeof d.limit_remaining === "number" ? d.limit_remaining : null;
        providerMetadata.isFreeTier = typeof d.is_free_tier === "boolean" ? d.is_free_tier : null;
      }
    }

    const result: ConnectionTestResultPayload = {
      ok: true,
      provider,
      bindingName,
      keyId,
      status: "connected",
      strategy: providerSpec.connectionTestStrategy,
      consumesTokens: false,
      latencyMs,
      checkedAt,
      message: `Polaczenie z ${providerSpec.displayName} zostalo potwierdzone (0 zuzytych tokenow generacji).`,
      errorCode: null,
      ...(Object.keys(providerMetadata).length > 0 ? { providerMetadata } : {}),
    };

    logApiEvent("info", "/api/admin/ai-providers/test", requestId, "Provider connection verified", {
      provider,
      bindingName,
      latencyMs,
      admin: safeUidTag(auth.admin.uid),
    });

    return NextResponse.json({ ok: true, result, requestId }, { status: 200, headers });
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isTimeout =
      err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    const status: ConnectionTestStatus = isTimeout ? "timeout" : "provider_unavailable";
    const result: ConnectionTestResultPayload = {
      ok: false,
      provider,
      bindingName,
      keyId,
      status,
      strategy: providerSpec.connectionTestStrategy,
      consumesTokens: false,
      latencyMs,
      checkedAt,
      message: isTimeout
        ? `Przekroczono limit czasu (${PROVIDER_TEST_TIMEOUT_MS / 1000} s) polaczenia z ${providerSpec.shortName}.`
        : `Nie udalo sie nawiazac polaczenia sieciowego z ${providerSpec.shortName}.`,
      errorCode: isTimeout ? "TIMEOUT" : "NETWORK_ERROR",
    };

    logApiEvent("warn", "/api/admin/ai-providers/test", requestId, "Provider test failed", {
      provider,
      bindingName,
      status,
      admin: safeUidTag(auth.admin.uid),
    });

    return NextResponse.json({ ok: true, result, requestId }, { status: 200, headers });
  }
}

/**
 * POST /api/admin/ai-providers/validate
 * Server-side admin validation gate for key profile mutations and limits updates.
 * Guarantees that every write is authorized by RS256 admin JWT, verified free of secret values,
 * and checked against strict allowlists and boundary constraints before client/Firestore commit.
 */
export async function handleAdminProviderValidatePost(
  req: Request,
  deps?: AiProviderAdminDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(
    `ai-pm-val:ip:${cfIp}`,
    MUTATION_LIMIT_PER_10_MIN * 2,
    RATE_WINDOW_MS,
    nowMs
  );
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit operacji administracyjnych.", requestId },
      {
        status: 429,
        headers: noIndexApiHeaders(requestId, rateLimitHeaders(ipRl, MUTATION_LIMIT_PER_10_MIN * 2, nowMs)),
      }
    );
  }

  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, error: "Niezaufane zrodlo zadania (Origin).", requestId },
      { status: 403, headers: noIndexApiHeaders(requestId) }
    );
  }

  const auth = await requireProviderManagerAuth(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
  });

  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error, code: auth.code, requestId },
      { status: auth.status, headers: noIndexApiHeaders(requestId) }
    );
  }

  const uidRl = checkRateLimit(
    `ai-pm-val:uid:${auth.admin.uid}`,
    MUTATION_LIMIT_PER_10_MIN,
    RATE_WINDOW_MS,
    nowMs
  );
  const headers = noIndexApiHeaders(requestId, rateLimitHeaders(uidRl, MUTATION_LIMIT_PER_10_MIN, nowMs));
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Limit zapisow konfiguracyjnych przekroczony.", requestId },
      { status: 429, headers }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany naglowek Content-Type: application/json.", requestId },
      { status: 415, headers }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers }
    );
  }

  const body = parsed.data;
  if (hasForbiddenUrlOverride(body)) {
    return NextResponse.json(
      { ok: false, error: "Niestandardowe adresy URL sa zabronione.", requestId },
      { status: 400, headers }
    );
  }

  const secretCheck = assertNoSecretFields(body);
  if (!secretCheck.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "Wykryto niedozwolone pole lub wzorzec sekretu API. Operacja zostala zablokowana.",
        requestId,
      },
      { status: 400, headers }
    );
  }

  const operation = sanitizeSingleLine(body.operation, 32);

  if (operation === "validate_key") {
    const validated = validateProviderKeyInput(body.payload);
    if (!validated.ok) {
      return NextResponse.json(
        { ok: false, error: validated.error, requestId },
        { status: 400, headers }
      );
    }

    const bindings = await inspectAllAllowlistedBindings({
      processEnv: env,
      cfEnv: deps?.cfEnv,
    });
    const bindingInfo = bindings.find((b) => b.bindingName === validated.data.secretBindingName) ?? null;

    logApiEvent("info", "/api/admin/ai-providers/validate", requestId, "Validated key profile", {
      provider: validated.data.provider,
      bindingName: validated.data.secretBindingName,
      admin: safeUidTag(auth.admin.uid),
    });

    return NextResponse.json(
      {
        ok: true,
        operation,
        validated: validated.data,
        bindingAvailable: bindingInfo?.available ?? false,
        runtimeSource: bindingInfo?.runtimeSource ?? "missing",
        requestId,
      },
      { status: 200, headers }
    );
  }

  if (operation === "validate_limits") {
    const validated = validateAiSystemLimits(
      body.payload,
      auth.admin.uid,
      new Date(nowMs).toISOString()
    );
    if (!validated.ok) {
      return NextResponse.json(
        { ok: false, error: validated.error, requestId },
        { status: 400, headers }
      );
    }

    logApiEvent("info", "/api/admin/ai-providers/validate", requestId, "Validated AI limits config", {
      globalDaily: validated.data.globalDailyRequests,
      admin: safeUidTag(auth.admin.uid),
    });

    return NextResponse.json(
      {
        ok: true,
        operation,
        validated: validated.data,
        requestId,
      },
      { status: 200, headers }
    );
  }

  return NextResponse.json(
    { ok: false, error: "Nieznana operacja walidacji (dozwolone: validate_key, validate_limits).", requestId },
    { status: 400, headers }
  );
}
