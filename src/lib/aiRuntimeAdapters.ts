/**
 * Phase 21 Real Server-Side AI Provider Adapters.
 *
 * Implements the 4 official provider contracts compatible with Phase 19's
 * AI Provider Manager and Cloudflare Workers (Web Fetch / Web Crypto / Streams only):
 * 1. Google Gemini API (`v1beta/models/{model}:generateContent` + `:streamGenerateContent?alt=sse`)
 * 2. Groq API (`openai/v1/chat/completions`, streaming SSE + Retry-After)
 * 3. Cloudflare Workers AI (native `env.AI.run(model, input)` binding)
 * 4. OpenRouter API (`api/v1/chat/completions`, streaming SSE + app headers)
 *
 * Security invariants:
 * - Zero API keys leave the server.
 * - Every outbound HTTPS URL is verified with `validateTrustedHttpsUrl` (anti-SSRF).
 * - Zero raw upstream error payloads are returned to clients (zero secret/internal leakage).
 * - Strict timeouts via AbortController; caller abort cancels upstream immediately.
 * - Usage metadata is strictly labeled `provider_reported`, `estimated`, or `missing`.
 */

import { validateModelName, validateTrustedHttpsUrl } from "./aiProviderGuard";
import { AI_PROVIDER_REGISTRY, type ManagedAiProviderId } from "./aiProviderRegistry";
import type { CloudflareAiBindingLike } from "./aiProviderSecrets";
import type { UpstreamErrorKind } from "./aiProviderRouting";
import { estimateTokensFromText, type UsageSourceKind } from "./aiRuntimeQuotas";
import { readStreamBoundedResponseJson } from "./apiSecurity";

const MAX_UPSTREAM_JSON_BYTES = 256 * 1024;

export interface RuntimeChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface RuntimeGenerateParams {
  provider: ManagedAiProviderId;
  model: string;
  systemInstruction: string;
  messages: RuntimeChatMessage[];
  maxOutputTokens: number;
  temperature: number;
  timeoutMs: number;
  stream: boolean;
  apiKey?: string;
  aiBinding?: CloudflareAiBindingLike;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  siteUrl?: string;
  maxResponseBytes?: number;
}

export interface RuntimeTokenUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  usageSource: UsageSourceKind;
}

export interface RuntimeGenerateSuccess {
  ok: true;
  provider: ManagedAiProviderId;
  model: string;
  text: string;
  finishReason: "stop" | "length" | "safety" | "unknown";
  latencyMs: number;
  usage: RuntimeTokenUsage;
  streamed: boolean;
}

export interface RuntimeGenerateFailure {
  ok: false;
  provider: ManagedAiProviderId;
  model: string;
  errorKind: UpstreamErrorKind;
  httpStatus: number;
  errorCode: string;
  message: string;
  retryAfterSeconds?: number;
  latencyMs: number;
}

export type RuntimeGenerateResult = RuntimeGenerateSuccess | RuntimeGenerateFailure;

export type RuntimeStreamEvent =
  | { type: "delta"; text: string }
  | {
      type: "done";
      text: string;
      usage: RuntimeTokenUsage;
      finishReason: "stop" | "length" | "safety" | "unknown";
      latencyMs: number;
    }
  | { type: "error"; failure: RuntimeGenerateFailure };

export interface RuntimeProviderAdapter {
  readonly providerId: ManagedAiProviderId;
  readonly supportsStreaming: boolean;
  generate(params: RuntimeGenerateParams): Promise<RuntimeGenerateResult>;
  stream(params: RuntimeGenerateParams): AsyncIterable<RuntimeStreamEvent>;
}

function classifyHttpError(status: number): UpstreamErrorKind {
  if (status === 401) return "http_401";
  if (status === 403) return "http_403";
  if (status === 429) return "http_429";
  if (status >= 500) return "http_5xx";
  return "policy_violation";
}

function parseRetryAfterSeconds(header: string | null): number | undefined {
  if (!header) return undefined;
  const trimmed = header.trim();
  if (/^\d+$/.test(trimmed)) {
    return Math.min(3600, Math.max(1, Number(trimmed)));
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const diffSec = Math.ceil((dateMs - Date.now()) / 1000);
    if (diffSec > 0) return Math.min(3600, diffSec);
  }
  return undefined;
}

function safeUpstreamErrorMessage(provider: ManagedAiProviderId, status: number): string {
  const name = AI_PROVIDER_REGISTRY[provider].shortName;
  if (status === 401 || status === 403) {
    return `Dostawca (${name}) odrzucil autoryzacje zadania (HTTP ${status}).`;
  }
  if (status === 404) {
    return `Wybrany model nie jest dostepny u dostawcy (${name}, HTTP 404).`;
  }
  if (status === 429) {
    return `Przekroczono limit zapytan u dostawcy (${name}, HTTP 429).`;
  }
  if (status >= 500) {
    return `Usluga dostawcy (${name}) jest chwilowo niedostepna (HTTP ${status}).`;
  }
  return `Zapytanie do dostawcy (${name}) zakonczylo sie bledem (HTTP ${status}).`;
}

function createCombinedAbortSignal(
  timeoutMs: number,
  callerSignal?: AbortSignal
): { signal: AbortSignal; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error("timeout"));
  }, Math.max(1_000, Math.min(60_000, timeoutMs)));

  const onCallerAbort = () => {
    controller.abort(callerSignal?.reason ?? new Error("aborted"));
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      onCallerAbort();
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      if (callerSignal) callerSignal.removeEventListener("abort", onCallerAbort);
    },
  };
}

function buildUsageOrEstimate(params: {
  inputTokens: unknown;
  outputTokens: unknown;
  totalTokens: unknown;
  promptText: string;
  responseText: string;
}): RuntimeTokenUsage {
  const inTok =
    typeof params.inputTokens === "number" && Number.isFinite(params.inputTokens)
      ? Math.max(0, Math.round(params.inputTokens))
      : null;
  const outTok =
    typeof params.outputTokens === "number" && Number.isFinite(params.outputTokens)
      ? Math.max(0, Math.round(params.outputTokens))
      : null;
  const totTok =
    typeof params.totalTokens === "number" && Number.isFinite(params.totalTokens)
      ? Math.max(0, Math.round(params.totalTokens))
      : inTok !== null && outTok !== null
        ? inTok + outTok
        : null;

  if (inTok !== null || outTok !== null || totTok !== null) {
    return {
      inputTokens: inTok,
      outputTokens: outTok,
      totalTokens: totTok,
      usageSource: "provider_reported",
    };
  }

  if (params.responseText.length > 0 || params.promptText.length > 0) {
    const estIn = estimateTokensFromText(params.promptText);
    const estOut = estimateTokensFromText(params.responseText);
    return {
      inputTokens: estIn,
      outputTokens: estOut,
      totalTokens: estIn + estOut,
      usageSource: "estimated",
    };
  }

  return {
    inputTokens: null,
    outputTokens: null,
    totalTokens: null,
    usageSource: "missing",
  };
}

async function* parseSseDataLines(
  body: ReadableStream<Uint8Array>
): AsyncIterable<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(":")) continue;
        if (trimmed.startsWith("data:")) {
          const payload = trimmed.slice(5).trim();
          if (payload) yield payload;
        }
      }
    }
    const tail = buffer.trim();
    if (tail.startsWith("data:")) {
      const payload = tail.slice(5).trim();
      if (payload) yield payload;
    }
  } finally {
    reader.releaseLock();
  }
}

function combinedPromptText(systemInstruction: string, messages: RuntimeChatMessage[]): string {
  return `${systemInstruction}\n${messages.map((m) => m.content).join("\n")}`;
}

function mapFailureFromException(
  provider: ManagedAiProviderId,
  model: string,
  didTimeout: boolean,
  startMs: number
): RuntimeGenerateFailure {
  const latencyMs = Math.max(0, Date.now() - startMs);
  if (didTimeout) {
    return {
      ok: false,
      provider,
      model,
      errorKind: "timeout",
      httpStatus: 504,
      errorCode: "UPSTREAM_TIMEOUT",
      message: "Dostawca AI nie odpowiedzial w wyznaczonym czasie.",
      latencyMs,
    };
  }
  return {
    ok: false,
    provider,
    model,
    errorKind: "network",
    httpStatus: 502,
    errorCode: "UPSTREAM_NETWORK_ERROR",
    message: "Nie udalo sie polaczyc z dostawca AI.",
    latencyMs,
  };
}

// ============================================================================
// 1. GOOGLE GEMINI ADAPTER
// ============================================================================

export const geminiRuntimeAdapter: RuntimeProviderAdapter = {
  providerId: "gemini",
  supportsStreaming: true,

  async generate(params): Promise<RuntimeGenerateResult> {
    const startMs = Date.now();
    const safeModel = validateModelName(params.model);
    if (!safeModel) {
      return {
        ok: false,
        provider: "gemini",
        model: params.model,
        errorKind: "policy_violation",
        httpStatus: 400,
        errorCode: "INVALID_MODEL_NAME",
        message: "Nieprawidlowa nazwa modelu Gemini.",
        latencyMs: 0,
      };
    }
    if (!params.apiKey) {
      return {
        ok: false,
        provider: "gemini",
        model: safeModel,
        errorKind: "invalid_key",
        httpStatus: 503,
        errorCode: "MISSING_SECRET",
        message: "Brak skonfigurowanego klucza API dla Google Gemini.",
        latencyMs: 0,
      };
    }

    const rawUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent`;
    const urlCheck = validateTrustedHttpsUrl(rawUrl, "generativelanguage.googleapis.com");
    if (!urlCheck.ok) {
      return {
        ok: false,
        provider: "gemini",
        model: safeModel,
        errorKind: "policy_violation",
        httpStatus: 400,
        errorCode: urlCheck.reason,
        message: "Zablokowano niezaufany adres URL dostawcy.",
        latencyMs: 0,
      };
    }

    const fetchFn = params.fetchImpl ?? fetch;
    const abort = createCombinedAbortSignal(params.timeoutMs, params.signal);

    try {
      const res = await fetchFn(urlCheck.url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": params.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: params.systemInstruction }],
          },
          contents: params.messages.map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          })),
          generationConfig: {
            maxOutputTokens: Math.max(16, Math.min(8_192, params.maxOutputTokens)),
            temperature: Math.max(0, Math.min(1.2, params.temperature)),
          },
        }),
        redirect: "follow",
        signal: abort.signal,
      });

      if (!res.ok) {
        return {
          ok: false,
          provider: "gemini",
          model: safeModel,
          errorKind: classifyHttpError(res.status),
          httpStatus: res.status,
          errorCode: `GEMINI_HTTP_${res.status}`,
          message: safeUpstreamErrorMessage("gemini", res.status),
          retryAfterSeconds: parseRetryAfterSeconds(res.headers.get("retry-after")),
          latencyMs: Math.max(0, Date.now() - startMs),
        };
      }

      const parsedJson = await readStreamBoundedResponseJson<{
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
          finishReason?: string;
        }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      }>(res, params.maxResponseBytes ?? MAX_UPSTREAM_JSON_BYTES);
      if (!parsedJson.ok) {
        return {
          ok: false,
          provider: "gemini",
          model: safeModel,
          errorKind: "policy_violation",
          httpStatus: 502,
          errorCode:
            parsedJson.error === "TOO_LARGE"
              ? "UPSTREAM_PAYLOAD_TOO_LARGE"
              : "UPSTREAM_INVALID_PAYLOAD",
          message: "Odpowiedz dostawcy AI przekroczyla dopuszczalny rozmiar lub ma nieprawidlowy format.",
          latencyMs: Math.max(0, Date.now() - startMs),
        };
      }
      const data = parsedJson.data;

      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const text = parts
        .map((p) => (typeof p.text === "string" ? p.text : ""))
        .join("")
        .trim();
      const rawFinish = (data.candidates?.[0]?.finishReason ?? "").toUpperCase();
      const finishReason: RuntimeGenerateSuccess["finishReason"] =
        rawFinish === "MAX_TOKENS"
          ? "length"
          : rawFinish === "SAFETY"
            ? "safety"
            : rawFinish === "STOP"
              ? "stop"
              : "unknown";

      if (!text) {
        return {
          ok: false,
          provider: "gemini",
          model: safeModel,
          errorKind: finishReason === "safety" ? "policy_violation" : "http_5xx",
          httpStatus: 502,
          errorCode: "EMPTY_MODEL_RESPONSE",
          message: "Dostawca AI zwrocil pusta odpowiedz.",
          latencyMs: Math.max(0, Date.now() - startMs),
        };
      }

      return {
        ok: true,
        provider: "gemini",
        model: safeModel,
        text,
        finishReason,
        latencyMs: Math.max(0, Date.now() - startMs),
        usage: buildUsageOrEstimate({
          inputTokens: data.usageMetadata?.promptTokenCount,
          outputTokens: data.usageMetadata?.candidatesTokenCount,
          totalTokens: data.usageMetadata?.totalTokenCount,
          promptText: combinedPromptText(params.systemInstruction, params.messages),
          responseText: text,
        }),
        streamed: false,
      };
    } catch {
      return mapFailureFromException("gemini", safeModel, abort.didTimeout(), startMs);
    } finally {
      abort.cleanup();
    }
  },

  async *stream(params): AsyncIterable<RuntimeStreamEvent> {
    const startMs = Date.now();
    const safeModel = validateModelName(params.model);
    if (!safeModel || !params.apiKey) {
      yield {
        type: "error",
        failure: {
          ok: false,
          provider: "gemini",
          model: params.model,
          errorKind: !safeModel ? "policy_violation" : "invalid_key",
          httpStatus: !safeModel ? 400 : 503,
          errorCode: !safeModel ? "INVALID_MODEL_NAME" : "MISSING_SECRET",
          message: !safeModel
            ? "Nieprawidlowa nazwa modelu Gemini."
            : "Brak skonfigurowanego klucza API dla Google Gemini.",
          latencyMs: 0,
        },
      };
      return;
    }

    const rawUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:streamGenerateContent?alt=sse`;
    const urlCheck = validateTrustedHttpsUrl(rawUrl, "generativelanguage.googleapis.com");
    if (!urlCheck.ok) {
      yield {
        type: "error",
        failure: {
          ok: false,
          provider: "gemini",
          model: safeModel,
          errorKind: "policy_violation",
          httpStatus: 400,
          errorCode: urlCheck.reason,
          message: "Zablokowano niezaufany adres URL dostawcy.",
          latencyMs: 0,
        },
      };
      return;
    }

    const fetchFn = params.fetchImpl ?? fetch;
    const abort = createCombinedAbortSignal(params.timeoutMs, params.signal);

    try {
      const res = await fetchFn(urlCheck.url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": params.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: params.systemInstruction }] },
          contents: params.messages.map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          })),
          generationConfig: {
            maxOutputTokens: Math.max(16, Math.min(8_192, params.maxOutputTokens)),
            temperature: Math.max(0, Math.min(1.2, params.temperature)),
          },
        }),
        redirect: "follow",
        signal: abort.signal,
      });

      if (!res.ok || !res.body) {
        yield {
          type: "error",
          failure: {
            ok: false,
            provider: "gemini",
            model: safeModel,
            errorKind: classifyHttpError(res.status),
            httpStatus: res.status,
            errorCode: `GEMINI_HTTP_${res.status}`,
            message: safeUpstreamErrorMessage("gemini", res.status),
            retryAfterSeconds: parseRetryAfterSeconds(res.headers.get("retry-after")),
            latencyMs: Math.max(0, Date.now() - startMs),
          },
        };
        return;
      }

      let fullText = "";
      let inputTokens: unknown = null;
      let outputTokens: unknown = null;
      let totalTokens: unknown = null;
      let finishReason: RuntimeGenerateSuccess["finishReason"] = "stop";

      for await (const dataLine of parseSseDataLines(res.body)) {
        if (dataLine === "[DONE]") break;
        try {
          const parsed = JSON.parse(dataLine) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
              finishReason?: string;
            }>;
            usageMetadata?: {
              promptTokenCount?: number;
              candidatesTokenCount?: number;
              totalTokenCount?: number;
            };
          };
          const chunkText = (parsed.candidates?.[0]?.content?.parts ?? [])
            .map((p) => (typeof p.text === "string" ? p.text : ""))
            .join("");
          if (chunkText) {
            fullText += chunkText;
            yield { type: "delta", text: chunkText };
          }
          if (parsed.candidates?.[0]?.finishReason === "MAX_TOKENS") finishReason = "length";
          if (parsed.candidates?.[0]?.finishReason === "SAFETY") finishReason = "safety";
          if (parsed.usageMetadata) {
            inputTokens = parsed.usageMetadata.promptTokenCount;
            outputTokens = parsed.usageMetadata.candidatesTokenCount;
            totalTokens = parsed.usageMetadata.totalTokenCount;
          }
        } catch {
          /* ignore malformed single SSE chunk */
        }
      }

      if (!fullText.trim()) {
        yield {
          type: "error",
          failure: {
            ok: false,
            provider: "gemini",
            model: safeModel,
            errorKind: finishReason === "safety" ? "policy_violation" : "http_5xx",
            httpStatus: 502,
            errorCode: "EMPTY_MODEL_RESPONSE",
            message: "Dostawca AI zwrocil pusta odpowiedz.",
            latencyMs: Math.max(0, Date.now() - startMs),
          },
        };
        return;
      }

      yield {
        type: "done",
        text: fullText,
        finishReason,
        latencyMs: Math.max(0, Date.now() - startMs),
        usage: buildUsageOrEstimate({
          inputTokens,
          outputTokens,
          totalTokens,
          promptText: combinedPromptText(params.systemInstruction, params.messages),
          responseText: fullText,
        }),
      };
    } catch {
      yield {
        type: "error",
        failure: mapFailureFromException("gemini", safeModel, abort.didTimeout(), startMs),
      };
    } finally {
      abort.cleanup();
    }
  },
};

// ============================================================================
// 2 & 4. OPENAI-COMPATIBLE ADAPTER FACTORY (GROQ & OPENROUTER)
// ============================================================================

function createOpenAiCompatAdapter(config: {
  providerId: "groq" | "openrouter";
  endpointUrl: string;
  hostname: string;
  extraHeaders?: (siteUrl?: string) => Record<string, string>;
}): RuntimeProviderAdapter {
  const { providerId, endpointUrl, hostname, extraHeaders } = config;
  const codePrefix = providerId.toUpperCase();

  return {
    providerId,
    supportsStreaming: true,

    async generate(params): Promise<RuntimeGenerateResult> {
      const startMs = Date.now();
      const safeModel = validateModelName(params.model);
      if (!safeModel) {
        return {
          ok: false,
          provider: providerId,
          model: params.model,
          errorKind: "policy_violation",
          httpStatus: 400,
          errorCode: "INVALID_MODEL_NAME",
          message: "Nieprawidlowa nazwa modelu.",
          latencyMs: 0,
        };
      }
      if (!params.apiKey) {
        return {
          ok: false,
          provider: providerId,
          model: safeModel,
          errorKind: "invalid_key",
          httpStatus: 503,
          errorCode: "MISSING_SECRET",
          message: `Brak skonfigurowanego klucza API dla ${AI_PROVIDER_REGISTRY[providerId].shortName}.`,
          latencyMs: 0,
        };
      }

      const urlCheck = validateTrustedHttpsUrl(endpointUrl, hostname);
      if (!urlCheck.ok) {
        return {
          ok: false,
          provider: providerId,
          model: safeModel,
          errorKind: "policy_violation",
          httpStatus: 400,
          errorCode: urlCheck.reason,
          message: "Zablokowano niezaufany adres URL dostawcy.",
          latencyMs: 0,
        };
      }

      const fetchFn = params.fetchImpl ?? fetch;
      const abort = createCombinedAbortSignal(params.timeoutMs, params.signal);

      try {
        const res = await fetchFn(urlCheck.url.toString(), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${params.apiKey}`,
            ...(extraHeaders ? extraHeaders(params.siteUrl) : {}),
          },
          body: JSON.stringify({
            model: safeModel,
            stream: false,
            max_tokens: Math.max(16, Math.min(8_192, params.maxOutputTokens)),
            temperature: Math.max(0, Math.min(1.2, params.temperature)),
            messages: [
              { role: "system", content: params.systemInstruction },
              ...params.messages.map((m) => ({ role: m.role, content: m.content })),
            ],
          }),
          redirect: "follow",
          signal: abort.signal,
        });

        if (!res.ok) {
          return {
            ok: false,
            provider: providerId,
            model: safeModel,
            errorKind: classifyHttpError(res.status),
            httpStatus: res.status,
            errorCode: `${codePrefix}_HTTP_${res.status}`,
            message: safeUpstreamErrorMessage(providerId, res.status),
            retryAfterSeconds: parseRetryAfterSeconds(res.headers.get("retry-after")),
            latencyMs: Math.max(0, Date.now() - startMs),
          };
        }

        const parsedJson = await readStreamBoundedResponseJson<{
          choices?: Array<{
            message?: { content?: string };
            finish_reason?: string;
          }>;
          usage?: {
            prompt_tokens?: number;
            completion_tokens?: number;
            total_tokens?: number;
          };
        }>(res, params.maxResponseBytes ?? MAX_UPSTREAM_JSON_BYTES);
        if (!parsedJson.ok) {
          return {
            ok: false,
            provider: providerId,
            model: safeModel,
            errorKind: "policy_violation",
            httpStatus: 502,
            errorCode:
              parsedJson.error === "TOO_LARGE"
                ? "UPSTREAM_PAYLOAD_TOO_LARGE"
                : "UPSTREAM_INVALID_PAYLOAD",
            message: "Odpowiedz dostawcy AI przekroczyla dopuszczalny rozmiar lub ma nieprawidlowy format.",
            latencyMs: Math.max(0, Date.now() - startMs),
          };
        }
        const data = parsedJson.data;

        const text = (data.choices?.[0]?.message?.content ?? "").trim();
        const rawFinish = (data.choices?.[0]?.finish_reason ?? "").toLowerCase();
        const finishReason: RuntimeGenerateSuccess["finishReason"] =
          rawFinish === "length"
            ? "length"
            : rawFinish === "content_filter"
              ? "safety"
              : rawFinish === "stop"
                ? "stop"
                : "unknown";

        if (!text) {
          return {
            ok: false,
            provider: providerId,
            model: safeModel,
            errorKind: finishReason === "safety" ? "policy_violation" : "http_5xx",
            httpStatus: 502,
            errorCode: "EMPTY_MODEL_RESPONSE",
            message: "Dostawca AI zwrocil pusta odpowiedz.",
            latencyMs: Math.max(0, Date.now() - startMs),
          };
        }

        return {
          ok: true,
          provider: providerId,
          model: safeModel,
          text,
          finishReason,
          latencyMs: Math.max(0, Date.now() - startMs),
          usage: buildUsageOrEstimate({
            inputTokens: data.usage?.prompt_tokens,
            outputTokens: data.usage?.completion_tokens,
            totalTokens: data.usage?.total_tokens,
            promptText: combinedPromptText(params.systemInstruction, params.messages),
            responseText: text,
          }),
          streamed: false,
        };
      } catch {
        return mapFailureFromException(providerId, safeModel, abort.didTimeout(), startMs);
      } finally {
        abort.cleanup();
      }
    },

    async *stream(params): AsyncIterable<RuntimeStreamEvent> {
      const startMs = Date.now();
      const safeModel = validateModelName(params.model);
      if (!safeModel || !params.apiKey) {
        yield {
          type: "error",
          failure: {
            ok: false,
            provider: providerId,
            model: params.model,
            errorKind: !safeModel ? "policy_violation" : "invalid_key",
            httpStatus: !safeModel ? 400 : 503,
            errorCode: !safeModel ? "INVALID_MODEL_NAME" : "MISSING_SECRET",
            message: !safeModel
              ? "Nieprawidlowa nazwa modelu."
              : `Brak skonfigurowanego klucza API dla ${AI_PROVIDER_REGISTRY[providerId].shortName}.`,
            latencyMs: 0,
          },
        };
        return;
      }

      const urlCheck = validateTrustedHttpsUrl(endpointUrl, hostname);
      if (!urlCheck.ok) {
        yield {
          type: "error",
          failure: {
            ok: false,
            provider: providerId,
            model: safeModel,
            errorKind: "policy_violation",
            httpStatus: 400,
            errorCode: urlCheck.reason,
            message: "Zablokowano niezaufany adres URL dostawcy.",
            latencyMs: 0,
          },
        };
        return;
      }

      const fetchFn = params.fetchImpl ?? fetch;
      const abort = createCombinedAbortSignal(params.timeoutMs, params.signal);

      try {
        const res = await fetchFn(urlCheck.url.toString(), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${params.apiKey}`,
            ...(extraHeaders ? extraHeaders(params.siteUrl) : {}),
          },
          body: JSON.stringify({
            model: safeModel,
            stream: true,
            stream_options: { include_usage: true },
            max_tokens: Math.max(16, Math.min(8_192, params.maxOutputTokens)),
            temperature: Math.max(0, Math.min(1.2, params.temperature)),
            messages: [
              { role: "system", content: params.systemInstruction },
              ...params.messages.map((m) => ({ role: m.role, content: m.content })),
            ],
          }),
          redirect: "follow",
          signal: abort.signal,
        });

        if (!res.ok || !res.body) {
          yield {
            type: "error",
            failure: {
              ok: false,
              provider: providerId,
              model: safeModel,
              errorKind: classifyHttpError(res.status),
              httpStatus: res.status,
              errorCode: `${codePrefix}_HTTP_${res.status}`,
              message: safeUpstreamErrorMessage(providerId, res.status),
              retryAfterSeconds: parseRetryAfterSeconds(res.headers.get("retry-after")),
              latencyMs: Math.max(0, Date.now() - startMs),
            },
          };
          return;
        }

        let fullText = "";
        let inputTokens: unknown = null;
        let outputTokens: unknown = null;
        let totalTokens: unknown = null;
        let finishReason: RuntimeGenerateSuccess["finishReason"] = "stop";

        for await (const dataLine of parseSseDataLines(res.body)) {
          if (dataLine === "[DONE]") break;
          try {
            const parsed = JSON.parse(dataLine) as {
              choices?: Array<{
                delta?: { content?: string };
                finish_reason?: string | null;
              }>;
              usage?: {
                prompt_tokens?: number;
                completion_tokens?: number;
                total_tokens?: number;
              };
            };
            const delta = parsed.choices?.[0]?.delta?.content ?? "";
            if (delta) {
              fullText += delta;
              yield { type: "delta", text: delta };
            }
            const rf = parsed.choices?.[0]?.finish_reason;
            if (rf === "length") finishReason = "length";
            else if (rf === "content_filter") finishReason = "safety";
            if (parsed.usage) {
              inputTokens = parsed.usage.prompt_tokens;
              outputTokens = parsed.usage.completion_tokens;
              totalTokens = parsed.usage.total_tokens;
            }
          } catch {
            /* ignore malformed chunk */
          }
        }

        if (!fullText.trim()) {
          yield {
            type: "error",
            failure: {
              ok: false,
              provider: providerId,
              model: safeModel,
              errorKind: finishReason === "safety" ? "policy_violation" : "http_5xx",
              httpStatus: 502,
              errorCode: "EMPTY_MODEL_RESPONSE",
              message: "Dostawca AI zwrocil pusta odpowiedz.",
              latencyMs: Math.max(0, Date.now() - startMs),
            },
          };
          return;
        }

        yield {
          type: "done",
          text: fullText,
          finishReason,
          latencyMs: Math.max(0, Date.now() - startMs),
          usage: buildUsageOrEstimate({
            inputTokens,
            outputTokens,
            totalTokens,
            promptText: combinedPromptText(params.systemInstruction, params.messages),
            responseText: fullText,
          }),
        };
      } catch {
        yield {
          type: "error",
          failure: mapFailureFromException(providerId, safeModel, abort.didTimeout(), startMs),
        };
      } finally {
        abort.cleanup();
      }
    },
  };
}

export const groqRuntimeAdapter = createOpenAiCompatAdapter({
  providerId: "groq",
  endpointUrl: "https://api.groq.com/openai/v1/chat/completions",
  hostname: "api.groq.com",
});

export const openrouterRuntimeAdapter = createOpenAiCompatAdapter({
  providerId: "openrouter",
  endpointUrl: "https://openrouter.ai/api/v1/chat/completions",
  hostname: "openrouter.ai",
  extraHeaders: (siteUrl) => ({
    "HTTP-Referer": siteUrl || "https://calcupdf.com",
    "X-Title": "CalcuPDF Studio",
  }),
});

// ============================================================================
// 3. CLOUDFLARE WORKERS AI ADAPTER (NATIVE BINDING env.AI.run)
// ============================================================================

export const cloudflareWorkersAiRuntimeAdapter: RuntimeProviderAdapter = {
  providerId: "cloudflare_workers_ai",
  supportsStreaming: false,

  async generate(params): Promise<RuntimeGenerateResult> {
    const startMs = Date.now();
    const rawModel = typeof params.model === "string" ? params.model.trim() : "";
    const safeModel = /^@cf\/[a-z0-9._-]+\/[a-z0-9._-]+$/i.test(rawModel) && rawModel.length <= 100
      ? rawModel
      : null;
    if (!safeModel) {
      return {
        ok: false,
        provider: "cloudflare_workers_ai",
        model: params.model,
        errorKind: "policy_violation",
        httpStatus: 400,
        errorCode: "INVALID_MODEL_NAME",
        message: "Nieprawidlowa nazwa modelu Cloudflare Workers AI.",
        latencyMs: 0,
      };
    }
    if (!params.aiBinding) {
      return {
        ok: false,
        provider: "cloudflare_workers_ai",
        model: safeModel,
        errorKind: "invalid_key",
        httpStatus: 503,
        errorCode: "MISSING_AI_BINDING",
        message:
          "Binding env.AI nie jest podpiety w wrangler.jsonc (Cloudflare Workers AI niedostepne).",
        latencyMs: 0,
      };
    }

    try {
      const raw = (await params.aiBinding.run(safeModel, {
        messages: [
          { role: "system", content: params.systemInstruction },
          ...params.messages.map((m) => ({ role: m.role, content: m.content })),
        ],
        max_tokens: Math.max(16, Math.min(4_096, params.maxOutputTokens)),
        temperature: Math.max(0, Math.min(1.2, params.temperature)),
        stream: false,
      })) as {
        response?: string;
        usage?: {
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
        };
      };

      const text = typeof raw?.response === "string" ? raw.response.trim() : "";
      if (!text) {
        return {
          ok: false,
          provider: "cloudflare_workers_ai",
          model: safeModel,
          errorKind: "http_5xx",
          httpStatus: 502,
          errorCode: "EMPTY_MODEL_RESPONSE",
          message: "Cloudflare Workers AI zwrocil pusta odpowiedz.",
          latencyMs: Math.max(0, Date.now() - startMs),
        };
      }
      return {
        ok: true,
        provider: "cloudflare_workers_ai",
        model: safeModel,
        text,
        finishReason: "stop",
        latencyMs: Math.max(0, Date.now() - startMs),
        usage: buildUsageOrEstimate({
          inputTokens: raw?.usage?.prompt_tokens,
          outputTokens: raw?.usage?.completion_tokens,
          totalTokens: raw?.usage?.total_tokens,
          promptText: combinedPromptText(params.systemInstruction, params.messages),
          responseText: text,
        }),
        streamed: false,
      };
    } catch {
      return {
        ok: false,
        provider: "cloudflare_workers_ai",
        model: safeModel,
        errorKind: "http_5xx",
        httpStatus: 502,
        errorCode: "WORKERS_AI_ERROR",
        message: "Wywolanie Cloudflare Workers AI zakonczylo sie bledem.",
        latencyMs: Math.max(0, Date.now() - startMs),
      };
    }
  },

  async *stream(params): AsyncIterable<RuntimeStreamEvent> {
    // Non-streaming honest execution (never simulates fake streaming effect)
    const result = await this.generate(params);
    if (!result.ok) {
      yield { type: "error", failure: result };
      return;
    }
    yield { type: "delta", text: result.text };
    yield {
      type: "done",
      text: result.text,
      finishReason: result.finishReason,
      latencyMs: result.latencyMs,
      usage: result.usage,
    };
  },
};

export const RUNTIME_PROVIDER_ADAPTERS: Readonly<
  Record<ManagedAiProviderId, RuntimeProviderAdapter>
> = {
  gemini: geminiRuntimeAdapter,
  groq: groqRuntimeAdapter,
  cloudflare_workers_ai: cloudflareWorkersAiRuntimeAdapter,
  openrouter: openrouterRuntimeAdapter,
};
