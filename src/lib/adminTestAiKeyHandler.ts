/**
 * Hardened server-side handler for `/api/admin/test-ai-key`.
 *
 * Protections enforced:
 * - Mandatory Firebase ID Token cryptographic verification + server-only admin allowlist (FAIL CLOSED).
 * - Strict provider allowlist (`custom` provider and arbitrary `baseUrl` overrides completely disabled).
 * - Defense-in-depth SSRF URL guard + explicit AbortController timeouts on every outbound fetch.
 * - Strict Content-Type validation (`application/json`), 4 KB body cap, safe timeouts (8 s).
 * - Per-admin UID and Cloudflare `cf-connecting-ip` rate limiting (isolate-scoped; documented).
 * - Zero secret values, raw provider error bodies, or tokens returned in responses or written to logs.
 */

import { NextResponse } from "next/server";
import { fetchWithTimeout } from "./cloudflareFetch";
import {
  AdminAuthOptions,
  requireRoleAuth,
} from "./adminAuth";
import {
  AllowedAiProvider,
  DEFAULT_PROVIDER_MODELS,
  hasForbiddenUrlOverride,
  isValidTelegramBotToken,
  isValidTelegramChatId,
  mapProviderHttpError,
  parseAllowedProvider,
  resolveSafeTelegramWebhookUrl,
  TRUSTED_OPENAI_COMPAT_ENDPOINTS,
  TRUSTED_PROVIDER_HOSTS,
  validateModelName,
  validateTrustedHttpsUrl,
} from "./aiProviderGuard";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  logApiEvent,
  rateLimitHeaders,
  readStreamBoundedJson,
  sanitizeSingleLine,
} from "./apiSecurity";
import { isValidTelegramWebhookSecret } from "./telegramSecurity";

const ROUTE_NAME = "/api/admin/test-ai-key";
const GET_LIMIT_PER_10_MIN = 30;
const POST_LIMIT_PER_10_MIN = 10;
const RATE_WINDOW_MS = 10 * 60_000;
const MAX_POST_BODY_BYTES = 4 * 1024;
const PROVIDER_TIMEOUT_MS = 8_000;
const WEBHOOK_INFO_TIMEOUT_MS = 4_000;

export interface AdminTestAiKeyDeps extends AdminAuthOptions {
  providerFetchImpl?: typeof fetch;
}

function getEnvMap(deps?: AdminTestAiKeyDeps): Record<string, string | undefined> {
  return deps?.env ?? process.env;
}

function safeUidTag(uid: string): string {
  return uid.slice(0, 8);
}

export function handleAdminTestAiKeyMethodNotAllowed(): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obsługiwana.", requestId },
    {
      status: 405,
      headers: apiSecurityHeaders(requestId, { Allow: "GET, POST" }),
    }
  );
}

export async function handleAdminTestAiKeyGet(
  req: Request,
  deps?: AdminTestAiKeyDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const baseHeaders = apiSecurityHeaders(requestId);
  const env = getEnvMap(deps);
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(`admin-ai-status:ip:${cfIp}`, GET_LIMIT_PER_10_MIN, RATE_WINDOW_MS, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Zbyt wiele zapytań. Spróbuj ponownie za kilka minut.", requestId },
      { status: 429, headers: apiSecurityHeaders(requestId, rateLimitHeaders(ipRl, GET_LIMIT_PER_10_MIN, nowMs)) }
    );
  }

  const auth = await requireRoleAuth(req, ["provider_manager"], {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });

  if (!auth.ok) {
    logApiEvent("warn", ROUTE_NAME, requestId, "GET authorization denied", {
      status: auth.status,
      code: auth.code,
    });
    return NextResponse.json(
      { ok: false, error: auth.error, requestId },
      { status: auth.status, headers: baseHeaders }
    );
  }

  const uidRl = checkRateLimit(
    `admin-ai-status:uid:${auth.principal.uid}`,
    GET_LIMIT_PER_10_MIN,
    RATE_WINDOW_MS,
    nowMs
  );
  const headers = apiSecurityHeaders(
    requestId,
    rateLimitHeaders(uidRl, GET_LIMIT_PER_10_MIN, nowMs)
  );
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit odświeżeń statusu. Spróbuj ponownie później.", requestId },
      { status: 429, headers }
    );
  }

  const configured = {
    gemini: Boolean(env.GEMINI_API_KEY?.trim()),
    groq: Boolean(env.GROQ_API_KEY?.trim()),
    openai: Boolean(env.OPENAI_API_KEY?.trim()),
    openrouter: Boolean(env.OPENROUTER_API_KEY?.trim()),
    anthropic: Boolean(env.ANTHROPIC_API_KEY?.trim()),
    telegram: Boolean(env.TELEGRAM_BOT_TOKEN?.trim() && env.TELEGRAM_CHAT_ID?.trim()),
    telegramWebhookSecret: Boolean(
      env.TELEGRAM_WEBHOOK_SECRET?.trim() &&
        isValidTelegramWebhookSecret(env.TELEGRAM_WEBHOOK_SECRET.trim())
    ),
    resend: Boolean(env.RESEND_API_KEY?.trim()),
  };

  return NextResponse.json(
    {
      ok: true,
      requestId,
      configured,
    },
    { status: 200, headers }
  );
}

export async function handleAdminTestAiKeyPost(
  req: Request,
  deps?: AdminTestAiKeyDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const baseHeaders = apiSecurityHeaders(requestId);
  const env = getEnvMap(deps);
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);
  const providerFetch = deps?.providerFetchImpl ?? fetch;

  // 1. Pre-auth IP rate limit (Cloudflare cf-connecting-ip only; isolate-scoped)
  const ipRl = checkRateLimit(
    `admin-ai-test:ip:${cfIp}`,
    POST_LIMIT_PER_10_MIN * 2,
    RATE_WINDOW_MS,
    nowMs
  );
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Limit zapytań testowych został przekroczony. Spróbuj za chwilę.", requestId },
      {
        status: 429,
        headers: apiSecurityHeaders(requestId, rateLimitHeaders(ipRl, POST_LIMIT_PER_10_MIN * 2, nowMs)),
      }
    );
  }

  // 2. Mandatory cryptographic Firebase ID Token + server-only admin check (FAIL CLOSED)
  const auth = await requireRoleAuth(req, ["provider_manager"], {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });

  if (!auth.ok) {
    logApiEvent("warn", ROUTE_NAME, requestId, "POST authorization denied", {
      status: auth.status,
      code: auth.code,
    });
    return NextResponse.json(
      { ok: false, error: auth.error, requestId },
      { status: auth.status, headers: baseHeaders }
    );
  }

  // 3. Per-admin rate limit (10 tests / 10 min per isolate)
  const uidRl = checkRateLimit(
    `admin-ai-test:uid:${auth.principal.uid}`,
    POST_LIMIT_PER_10_MIN,
    RATE_WINDOW_MS,
    nowMs
  );
  const headers = apiSecurityHeaders(
    requestId,
    rateLimitHeaders(uidRl, POST_LIMIT_PER_10_MIN, nowMs)
  );
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Limit testów kluczy API (10 / 10 min). Spróbuj ponownie za chwilę.", requestId },
      { status: 429, headers }
    );
  }

  // 4. Strict Content-Type check
  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany nagłówek Content-Type: application/json.", requestId },
      { status: 415, headers }
    );
  }

  // 5. Stream-bounded JSON body parsing (4 KB limit)
  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, MAX_POST_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers }
    );
  }

  const body = parsed.data;

  // 6. Explicit SSRF / arbitrary URL override rejection
  if (hasForbiddenUrlOverride(body)) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Blocked custom baseUrl/URL override attempt", {
      admin: safeUidTag(auth.principal.uid),
    });
    return NextResponse.json(
      {
        ok: false,
        error: "Niestandardowe adresy URL (baseUrl) są zablokowane ze względów bezpieczeństwa.",
        requestId,
      },
      { status: 400, headers }
    );
  }

  // 7. Strict provider allowlist (no silent fallback, `custom` explicitly blocked)
  const provider = parseAllowedProvider(body.provider);
  if (!provider) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Niedozwolony dostawca. Obsługiwane: gemini, groq, openai, openrouter, anthropic, telegram, telegram_webhook.",
        requestId,
      },
      { status: 400, headers }
    );
  }

  const useServerEnv = body.useServerEnv === true;
  const customKey = sanitizeSingleLine(body.apiKey, 256);
  const customChatId = sanitizeSingleLine(body.chatId, 64);

  // 8. Telegram Webhook binding
  if (provider === "telegram_webhook") {
    const tgToken = !useServerEnv && customKey ? customKey : env.TELEGRAM_BOT_TOKEN?.trim() || "";
    const source: "env" | "custom" = !useServerEnv && customKey ? "custom" : "env";
    if (!tgToken) {
      return NextResponse.json(
        { ok: false, provider, source, error: "Brak skonfigurowanego tokenu bota Telegram.", requestId },
        { status: 400, headers }
      );
    }
    if (!isValidTelegramBotToken(tgToken)) {
      return NextResponse.json(
        { ok: false, provider, source, error: "Nieprawidłowy format tokenu bota Telegram.", requestId },
        { status: 400, headers }
      );
    }

    const webhookSecret = env.TELEGRAM_WEBHOOK_SECRET?.trim() || "";
    if (!webhookSecret || !isValidTelegramWebhookSecret(webhookSecret)) {
      logApiEvent("warn", ROUTE_NAME, requestId, "Blocked setWebhook: TELEGRAM_WEBHOOK_SECRET missing or invalid", {
        provider,
        admin: safeUidTag(auth.principal.uid),
      });
      return NextResponse.json(
        {
          ok: false,
          provider,
          source,
          error:
            "Brak poprawnego sekretu TELEGRAM_WEBHOOK_SECRET w zmiennych środowiskowych serwera (dozwolone: 1-256 znaków A-Z, a-z, 0-9, _ oraz -). Rejestracja webhooka bez secret_token jest zablokowana.",
          requestId,
        },
        { status: 503, headers }
      );
    }

    const webhookUrl = resolveSafeTelegramWebhookUrl(env.NEXT_PUBLIC_SITE_URL);
    if (!webhookUrl) {
      return NextResponse.json(
        { ok: false, provider, source, error: "Nieprawidłowy docelowy adres webhooka.", requestId },
        { status: 500, headers }
      );
    }

    const setUrlCheck = validateTrustedHttpsUrl(
      `https://api.telegram.org/bot${tgToken}/setWebhook`,
      TRUSTED_PROVIDER_HOSTS.telegram_webhook
    );
    const infoUrlCheck = validateTrustedHttpsUrl(
      `https://api.telegram.org/bot${tgToken}/getWebhookInfo`,
      TRUSTED_PROVIDER_HOSTS.telegram_webhook
    );
    if (!setUrlCheck.ok || !infoUrlCheck.ok) {
      return NextResponse.json(
        { ok: false, provider, source, error: "Nieprawidłowy cel połączenia Telegram API.", requestId },
        { status: 400, headers }
      );
    }

    const started = Date.now();
    try {
      const setRes = await fetchWithTimeout(
        setUrlCheck.url.toString(),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: webhookUrl,
            secret_token: webhookSecret,
            allowed_updates: ["message"],
          }),
          timeoutMs: PROVIDER_TIMEOUT_MS,
        },
        providerFetch
      );
      const latencyMs = Date.now() - started;

      if (!setRes.ok) {
        logApiEvent("warn", ROUTE_NAME, requestId, "Telegram setWebhook failed", {
          provider,
          source,
          status: setRes.status,
          admin: safeUidTag(auth.principal.uid),
        });
        return NextResponse.json(
          {
            ok: false,
            provider,
            source,
            status: setRes.status,
            latencyMs,
            error: mapProviderHttpError(provider, setRes.status),
            requestId,
          },
          { status: 200, headers }
        );
      }

      const setJson = (await setRes.json().catch(() => ({}))) as { ok?: boolean };
      let pendingCount: number | null = null;
      try {
        const infoRes = await fetchWithTimeout(
          infoUrlCheck.url.toString(),
          {
            method: "GET",
            timeoutMs: WEBHOOK_INFO_TIMEOUT_MS,
          },
          providerFetch
        );
        if (infoRes.ok) {
          const infoJson = (await infoRes.json().catch(() => ({}))) as {
            result?: { pending_update_count?: unknown };
          };
          if (typeof infoJson.result?.pending_update_count === "number") {
            pendingCount = infoJson.result.pending_update_count;
          }
        }
      } catch {
        /* non-fatal diagnostic read */
      }

      const ok = Boolean(setJson.ok);
      logApiEvent("info", ROUTE_NAME, requestId, "Telegram setWebhook checked", {
        provider,
        source,
        ok,
        admin: safeUidTag(auth.principal.uid),
      });

      return NextResponse.json(
        {
          ok,
          provider,
          source,
          latencyMs,
          message: ok
            ? `Webhook Telegram został podpięty z weryfikacją secret_token (${webhookUrl}${pendingCount !== null ? ` · oczekujące: ${pendingCount}` : ""}).`
            : "Telegram API odrzucił rejestrację webhooka.",
          ...(ok ? {} : { error: "Telegram API odrzucił rejestrację webhooka." }),
          requestId,
        },
        { status: 200, headers }
      );
    } catch {
      return NextResponse.json(
        {
          ok: false,
          provider,
          source,
          latencyMs: Date.now() - started,
          error: "Przekroczono czas połączenia z Telegram API.",
          requestId,
        },
        { status: 200, headers }
      );
    }
  }

  // 9. Telegram test message
  if (provider === "telegram") {
    const tgToken = !useServerEnv && customKey ? customKey : env.TELEGRAM_BOT_TOKEN?.trim() || "";
    const tgChatId = !useServerEnv && customChatId ? customChatId : env.TELEGRAM_CHAT_ID?.trim() || "";
    const source: "env" | "custom" = !useServerEnv && customKey ? "custom" : "env";

    if (!tgToken || !tgChatId) {
      return NextResponse.json(
        {
          ok: false,
          provider,
          source,
          error: "Brak skonfigurowanego tokenu bota lub identyfikatora czatu Telegram.",
          requestId,
        },
        { status: 400, headers }
      );
    }

    if (!isValidTelegramBotToken(tgToken) || !isValidTelegramChatId(tgChatId)) {
      return NextResponse.json(
        {
          ok: false,
          provider,
          source,
          error: "Nieprawidłowy format tokenu Telegram lub Chat ID.",
          requestId,
        },
        { status: 400, headers }
      );
    }

    const sendUrlCheck = validateTrustedHttpsUrl(
      `https://api.telegram.org/bot${tgToken}/sendMessage`,
      TRUSTED_PROVIDER_HOSTS.telegram
    );
    if (!sendUrlCheck.ok) {
      return NextResponse.json(
        { ok: false, provider, source, error: "Nieprawidłowy cel połączenia Telegram API.", requestId },
        { status: 400, headers }
      );
    }

    const started = Date.now();
    try {
      const tgRes = await fetchWithTimeout(
        sendUrlCheck.url.toString(),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: tgChatId,
            text: `✅ Test z Panelu Admina CalcuPDF (${new Date(nowMs).toLocaleTimeString("pl-PL")})\nPołączenie z botem Telegram działa poprawnie!`,
            disable_web_page_preview: true,
          }),
          timeoutMs: PROVIDER_TIMEOUT_MS,
        },
        providerFetch
      );
      const latencyMs = Date.now() - started;

      if (!tgRes.ok) {
        logApiEvent("warn", ROUTE_NAME, requestId, "Telegram test failed", {
          provider,
          source,
          status: tgRes.status,
          admin: safeUidTag(auth.principal.uid),
        });
        return NextResponse.json(
          {
            ok: false,
            provider,
            source,
            status: tgRes.status,
            latencyMs,
            error: mapProviderHttpError(provider, tgRes.status),
            requestId,
          },
          { status: 200, headers }
        );
      }

      logApiEvent("info", ROUTE_NAME, requestId, "Telegram test succeeded", {
        provider,
        source,
        admin: safeUidTag(auth.principal.uid),
      });
      return NextResponse.json(
        {
          ok: true,
          provider,
          source,
          latencyMs,
          message: "Wiadomość testowa wysłana na Telegram.",
          requestId,
        },
        { status: 200, headers }
      );
    } catch {
      return NextResponse.json(
        {
          ok: false,
          provider,
          source,
          latencyMs: Date.now() - started,
          error: "Przekroczono czas połączenia z Telegram API.",
          requestId,
        },
        { status: 200, headers }
      );
    }
  }

  // 10. AI Providers (gemini, groq, openai, openrouter, anthropic)
  const aiProvider: AllowedAiProvider = provider;
  const validatedModel = validateModelName(body.model);
  if (validatedModel === null) {
    return NextResponse.json(
      { ok: false, provider: aiProvider, error: "Nieprawidłowa nazwa modelu AI.", requestId },
      { status: 400, headers }
    );
  }
  const model = validatedModel || DEFAULT_PROVIDER_MODELS[aiProvider];

  let key = customKey;
  let source: "env" | "custom" = "custom";
  if (useServerEnv || !key) {
    const envMap: Record<AllowedAiProvider, string | undefined> = {
      gemini: env.GEMINI_API_KEY,
      groq: env.GROQ_API_KEY,
      openai: env.OPENAI_API_KEY,
      openrouter: env.OPENROUTER_API_KEY,
      anthropic: env.ANTHROPIC_API_KEY,
    };
    const envKey = envMap[aiProvider]?.trim();
    if (envKey) {
      key = envKey;
      source = "env";
    }
  }

  if (!key) {
    return NextResponse.json(
      {
        ok: false,
        provider: aiProvider,
        source,
        error: "Brak klucza API dla wybranego dostawcy.",
        requestId,
      },
      { status: 400, headers }
    );
  }

  const startedAt = Date.now();

  try {
    let targetUrl: string;
    let fetchHeaders: Record<string, string>;
    let fetchBody: Record<string, unknown>;

    if (aiProvider === "gemini") {
      // Pass Gemini key in `x-goog-api-key` header (never in URL query string)
      targetUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      fetchHeaders = {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      };
      fetchBody = {
        contents: [{ role: "user", parts: [{ text: "Reply with one word: OK" }] }],
        generationConfig: { maxOutputTokens: 16, temperature: 0 },
      };
    } else if (aiProvider === "anthropic") {
      targetUrl = "https://api.anthropic.com/v1/messages";
      fetchHeaders = {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      };
      fetchBody = {
        model,
        max_tokens: 16,
        messages: [{ role: "user", content: "Reply with one word: OK" }],
      };
    } else {
      targetUrl = TRUSTED_OPENAI_COMPAT_ENDPOINTS[aiProvider];
      fetchHeaders = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      };
      fetchBody = {
        model,
        max_tokens: 16,
        temperature: 0,
        messages: [{ role: "user", content: "Reply with one word: OK" }],
      };
    }

    const urlCheck = validateTrustedHttpsUrl(targetUrl, TRUSTED_PROVIDER_HOSTS[aiProvider]);
    if (!urlCheck.ok) {
      return NextResponse.json(
        {
          ok: false,
          provider: aiProvider,
          source,
          error: "Zablokowano niedozwolony adres docelowy.",
          requestId,
        },
        { status: 400, headers }
      );
    }

    const res = await fetchWithTimeout(
      urlCheck.url.toString(),
      {
        method: "POST",
        headers: fetchHeaders,
        body: JSON.stringify(fetchBody),
        timeoutMs: PROVIDER_TIMEOUT_MS,
      },
      providerFetch
    );

    const latencyMs = Date.now() - startedAt;

    if (!res.ok) {
      logApiEvent("warn", ROUTE_NAME, requestId, "AI provider test returned non-OK", {
        provider: aiProvider,
        source,
        status: res.status,
        admin: safeUidTag(auth.principal.uid),
      });
      return NextResponse.json(
        {
          ok: false,
          provider: aiProvider,
          model,
          source,
          status: res.status,
          latencyMs,
          error: mapProviderHttpError(aiProvider, res.status),
          requestId,
        },
        { status: 200, headers }
      );
    }

    logApiEvent("info", ROUTE_NAME, requestId, "AI provider test succeeded", {
      provider: aiProvider,
      source,
      admin: safeUidTag(auth.principal.uid),
    });

    return NextResponse.json(
      {
        ok: true,
        provider: aiProvider,
        model,
        source,
        latencyMs,
        message: "Połączenie z dostawcą AI działa poprawnie.",
        requestId,
      },
      { status: 200, headers }
    );
  } catch {
    const latencyMs = Date.now() - startedAt;
    logApiEvent("warn", ROUTE_NAME, requestId, "AI provider test failed/timed out", {
      provider: aiProvider,
      source,
      admin: safeUidTag(auth.principal.uid),
    });
    return NextResponse.json(
      {
        ok: false,
        provider: aiProvider,
        model,
        source,
        latencyMs,
        error: "Przekroczono czas połączenia z dostawcą AI lub błąd sieci.",
        requestId,
      },
      { status: 200, headers }
    );
  }
}
