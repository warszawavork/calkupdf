import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getClientIp,
  readBoundedJson,
  rateLimitHeaders,
  sanitizeSingleLine,
} from "@/lib/apiSecurity";

type AiProvider = "gemini" | "groq" | "openai" | "openrouter" | "anthropic" | "custom" | "telegram" | "telegram_webhook";

const TEST_LIMIT = 20;

export async function GET(req: Request) {
  const requestId = createRequestId();
  const headers = apiSecurityHeaders(requestId);
  const ip = getClientIp(req);
  const rl = checkRateLimit(`admin-ai-status:${ip}`, 60, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests", requestId }, { status: 429, headers });
  }

  return NextResponse.json(
    {
      ok: true,
      requestId,
      envStatus: {
        gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
        groq: Boolean(process.env.GROQ_API_KEY?.trim()),
        openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
        openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
        anthropic: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
        telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim()),
        resend: Boolean(process.env.RESEND_API_KEY?.trim()),
      },
    },
    { status: 200, headers }
  );
}

export async function POST(req: Request) {
  const requestId = createRequestId();
  const ip = getClientIp(req);
  const rl = checkRateLimit(`admin-ai-test:${ip}`, TEST_LIMIT, 10 * 60_000);
  const headers = apiSecurityHeaders(requestId, rateLimitHeaders(rl, TEST_LIMIT));

  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Limit testów kluczy API (20 / 10 min). Spróbuj za chwilę.", requestId },
      { status: 429, headers }
    );
  }

  const parsed = await readBoundedJson<{
    provider?: unknown;
    apiKey?: unknown;
    chatId?: unknown;
    model?: unknown;
    baseUrl?: unknown;
    useServerEnv?: unknown;
  }>(req, 8 * 1024);

  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error, requestId }, { status: parsed.status, headers });
  }

  const providerRaw = sanitizeSingleLine(parsed.data.provider, 24).toLowerCase() as AiProvider;
  const allowed: AiProvider[] = ["gemini", "groq", "openai", "openrouter", "anthropic", "custom", "telegram", "telegram_webhook"];
  const provider: AiProvider = allowed.includes(providerRaw) ? providerRaw : "gemini";
  const useServerEnv = parsed.data.useServerEnv === true;
  const customKey = sanitizeSingleLine(parsed.data.apiKey, 256);
  const customChatId = sanitizeSingleLine(parsed.data.chatId, 64);
  const modelInput = sanitizeSingleLine(parsed.data.model, 80);
  const baseUrlInput = sanitizeSingleLine(parsed.data.baseUrl, 200);

  if (provider === "telegram_webhook") {
    const tgToken = (!useServerEnv && customKey) ? customKey : (process.env.TELEGRAM_BOT_TOKEN?.trim() || "");
    if (!tgToken) {
      return NextResponse.json(
        { ok: false, provider, error: "Brak TELEGRAM_BOT_TOKEN w Cloudflare Env.", requestId },
        { status: 400, headers }
      );
    }
    const webhookUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "https://calcupdf.com"}/api/telegram-webhook`;
    const started = Date.now();
    try {
      const setRes = await fetch(`https://api.telegram.org/bot${tgToken}/setWebhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: webhookUrl, allowed_updates: ["message"] }),
        signal: AbortSignal.timeout(10_000),
      });
      const setJson = (await setRes.json()) as { ok?: boolean; description?: string };
      let infoNote = "";
      try {
        const infoRes = await fetch(`https://api.telegram.org/bot${tgToken}/getWebhookInfo`, {
          signal: AbortSignal.timeout(5000),
        });
        const infoJson = (await infoRes.json()) as {
          result?: { pending_update_count?: number; last_error_message?: string };
        };
        const pending = infoJson.result?.pending_update_count ?? 0;
        const lastErr = infoJson.result?.last_error_message;
        infoNote = lastErr
          ? ` | pending: ${pending}, błąd: ${lastErr}`
          : ` | pending: ${pending}`;
      } catch {
        /* ignore */
      }
      const latencyMs = Date.now() - started;
      return NextResponse.json(
        {
          ok: Boolean(setJson.ok),
          provider,
          latencyMs,
          reply: setJson.ok ? `Webhook podpięty: ${webhookUrl}${infoNote}` : undefined,
          error: setJson.ok ? undefined : (setJson.description || "Błąd setWebhook"),
          requestId,
        },
        { status: 200, headers }
      );
    } catch (err) {
      return NextResponse.json(
        { ok: false, provider, latencyMs: Date.now() - started, error: err instanceof Error ? err.message : "Timeout", requestId },
        { status: 200, headers }
      );
    }
  }

  if (provider === "telegram") {
    const tgToken = (!useServerEnv && customKey) ? customKey : (process.env.TELEGRAM_BOT_TOKEN?.trim() || "");
    const tgChatId = (!useServerEnv && customChatId) ? customChatId : (process.env.TELEGRAM_CHAT_ID?.trim() || "");
    const tgSource: "env" | "custom" = (!useServerEnv && customKey) ? "custom" : "env";
    if (!tgToken || !tgChatId) {
      return NextResponse.json(
        {
          ok: false,
          provider: "telegram",
          source: tgSource,
          error: "Brak TELEGRAM_BOT_TOKEN lub TELEGRAM_CHAT_ID (wpisz w formularzu lub dodaj w Cloudflare Env).",
          requestId,
        },
        { status: 400, headers }
      );
    }
    const tgStart = Date.now();
    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: tgChatId,
          text: `✅ Test z Panelu Admina CalcuPDF (${new Date().toLocaleTimeString("pl-PL")})\nPołączenie z botem Telegram działa poprawnie!`,
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const latencyMs = Date.now() - tgStart;
      if (!tgRes.ok) {
        const errText = (await tgRes.text().catch(() => "")).slice(0, 220);
        return NextResponse.json(
          { ok: false, provider: "telegram", source: tgSource, status: tgRes.status, latencyMs, error: `HTTP ${tgRes.status}: ${errText || "Błąd Telegram API"}`, requestId },
          { status: 200, headers }
        );
      }
      return NextResponse.json(
        { ok: true, provider: "telegram", source: tgSource, latencyMs, reply: "Wiadomość testowa wysłana na Telegram", requestId },
        { status: 200, headers }
      );
    } catch (err) {
      return NextResponse.json(
        { ok: false, provider: "telegram", source: tgSource, latencyMs: Date.now() - tgStart, error: err instanceof Error ? err.message : "Timeout Telegram API", requestId },
        { status: 200, headers }
      );
    }
  }

  let key = customKey;
  let source: "env" | "custom" = "custom";

  if (useServerEnv || !key) {
    const envMap: Record<Exclude<AiProvider, "telegram" | "telegram_webhook">, string | undefined> = {
      gemini: process.env.GEMINI_API_KEY,
      groq: process.env.GROQ_API_KEY,
      openai: process.env.OPENAI_API_KEY,
      openrouter: process.env.OPENROUTER_API_KEY,
      anthropic: process.env.ANTHROPIC_API_KEY,
      custom: undefined,
    };
    const envKey = envMap[provider]?.trim();
    if (envKey) {
      key = envKey;
      source = "env";
    }
  }

  if (!key) {
    return NextResponse.json(
      {
        ok: false,
        provider,
        source,
        error: "Brak klucza API (nie podano w formularzu ani w zmiennych środowiskowych Cloudflare Workers).",
        requestId,
      },
      { status: 400, headers }
    );
  }

  const startedAt = Date.now();

  try {
    if (provider === "gemini") {
      const model = modelInput || "gemini-flash-lite-latest";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: "Odpowiedz jednym słowem: OK" }] }],
            generationConfig: { maxOutputTokens: 16, temperature: 0 },
          }),
          signal: AbortSignal.timeout(10_000),
        }
      );
      const latencyMs = Date.now() - startedAt;
      if (!res.ok) {
        const errText = (await res.text().catch(() => "")).slice(0, 220);
        return NextResponse.json(
          { ok: false, provider, model, source, status: res.status, latencyMs, error: `HTTP ${res.status}: ${errText || "Błąd klucza Gemini"}`, requestId },
          { status: 200, headers }
        );
      }
      const json = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      const reply = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "OK";
      return NextResponse.json({ ok: true, provider, model, source, latencyMs, reply, requestId }, { status: 200, headers });
    }

    if (provider === "anthropic") {
      const model = modelInput || "claude-3-5-haiku-latest";
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 16,
          messages: [{ role: "user", content: "Reply with one word: OK" }],
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const latencyMs = Date.now() - startedAt;
      if (!res.ok) {
        const errText = (await res.text().catch(() => "")).slice(0, 220);
        return NextResponse.json(
          { ok: false, provider, model, source, status: res.status, latencyMs, error: `HTTP ${res.status}: ${errText || "Błąd klucza Anthropic"}`, requestId },
          { status: 200, headers }
        );
      }
      const json = (await res.json()) as { content?: Array<{ text?: string }> };
      const reply = json?.content?.[0]?.text?.trim() || "OK";
      return NextResponse.json({ ok: true, provider, model, source, latencyMs, reply, requestId }, { status: 200, headers });
    }

    // OpenAI-compatible: groq, openai, openrouter, custom
    const defaultUrls: Record<string, string> = {
      groq: "https://api.groq.com/openai/v1/chat/completions",
      openai: "https://api.openai.com/v1/chat/completions",
      openrouter: "https://openrouter.ai/api/v1/chat/completions",
      custom: baseUrlInput,
    };
    const defaultModels: Record<string, string> = {
      groq: "openai/gpt-oss-20b",
      openai: "gpt-4o-mini",
      openrouter: "google/gemini-2.0-flash-001",
      custom: "gpt-4o-mini",
    };

    const targetUrl = provider === "custom" ? baseUrlInput : defaultUrls[provider];
    const model = modelInput || defaultModels[provider];

    if (!targetUrl || !targetUrl.startsWith("https://")) {
      return NextResponse.json(
        { ok: false, provider, model, source, error: "Podaj poprawny adres endpointu https://...", requestId },
        { status: 400, headers }
      );
    }

    const res = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: 16,
        temperature: 0,
        messages: [{ role: "user", content: "Reply with one word: OK" }],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const latencyMs = Date.now() - startedAt;
    if (!res.ok) {
      const errText = (await res.text().catch(() => "")).slice(0, 220);
      return NextResponse.json(
        { ok: false, provider, model, source, status: res.status, latencyMs, error: `HTTP ${res.status}: ${errText || "Błąd połączenia z API"}`, requestId },
        { status: 200, headers }
      );
    }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const reply = json?.choices?.[0]?.message?.content?.trim() || "OK";
    return NextResponse.json({ ok: true, provider, model, source, latencyMs, reply, requestId }, { status: 200, headers });
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    return NextResponse.json(
      {
        ok: false,
        provider,
        source,
        latencyMs,
        error: err instanceof Error ? err.message : "Przekroczono czas połączenia (timeout).",
        requestId,
      },
      { status: 200, headers }
    );
  }
}
