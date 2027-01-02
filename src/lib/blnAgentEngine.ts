import { fetchWithTimeout } from "./cloudflareFetch";
import { TRUSTED_PROVIDER_HOSTS, validateTrustedHttpsUrl } from "./aiProviderGuard";

export type BlnAgentMode = "coding" | "architecture" | "audit" | "strategy";

export interface BlnAgentMessage {
  role: "user" | "assistant";
  content: string;
}

export interface BlnAgentAttachedFile {
  name: string;
  content: string;
}

export interface BlnAgentCustomKeys {
  github?: string;
  gemini?: string;
  groq?: string;
}

export interface BlnAgentModelInfo {
  geminiModels: string[];
  groqVisionModels: string[];
  groqTextModels: string[];
}

export interface BlnAgentRunResult {
  ok: boolean;
  reply?: string;
  engine?: string;
  visionUsed?: boolean;
  error?: string;
  diagnostics?: string[];
  triedModels?: string[];
}

export const BLN_AGENT_MAX_IMAGE_CHARS = 6_000_000;
export const BLN_AGENT_MAX_FILE_CHARS = 12_000;
const DISCOVERY_TIMEOUT_MS = 5_000;
const GENERATION_TIMEOUT_MS = 16_000;

export const BLN_AGENT_SYSTEM_PROMPT = `Jesteś BLN Agent - prywatnym, elitarnym asystentem AI administratora CalcuPDF (Next.js, TypeScript, Cloudflare Workers, Firebase, SaaS, AI).
Odpowiadaj po polsku, konkretnie, technicznie i rzeczowo.
Jeśli użytkownik udostępnia ekran, kamerę lub zdjęcie, dokładnie opisz co widzisz na obrazie, wskaż konkretne błędy lub ulepszenia krok po kroku i podaj gotowe rozwiązania.
Jeśli użytkownik dołącza plik lub treść strony WWW, analizuj je dokładnie i podawaj gotowe, czyste poprawki.
Używaj prostych myślników ASCII (-). Nie wymyślaj nieistniejących plików ani funkcji.`;

export function getModeHint(mode?: BlnAgentMode): string {
  switch (mode) {
    case "coding":
      return "Tryb: Programowanie i gotowy kod.";
    case "architecture":
      return "Tryb: Architektura systemu i plan wdrożenia.";
    case "audit":
      return "Tryb: Głęboki audyt błędów, bezpieczeństwa i wydajności.";
    default:
      return "Tryb: Strategia produktu, rodziny i codziennej pomocy.";
  }
}

export function sanitizeApiKey(raw?: string): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\s"'`]/g, "").trim();
}

export function collectKeysByProvider(
  customKeys?: BlnAgentCustomKeys | null,
  env: Record<string, string | undefined> = process.env
): {
  githubKeys: string[];
  geminiKeys: string[];
  groqKeys: string[];
} {
  const githubSet = new Set<string>();
  const geminiSet = new Set<string>();
  const groqSet = new Set<string>();

  const pushAuto = (raw?: string, fallbackProvider?: "github" | "gemini" | "groq") => {
    const clean = sanitizeApiKey(raw);
    if (clean.length < 10) return;
    if (clean.startsWith("github_pat_") || clean.startsWith("ghp_")) {
      githubSet.add(clean);
    } else if (clean.startsWith("AIza")) {
      geminiSet.add(clean);
    } else if (clean.startsWith("gsk_")) {
      groqSet.add(clean);
    } else if (fallbackProvider === "github") {
      githubSet.add(clean);
    } else if (fallbackProvider === "gemini") {
      geminiSet.add(clean);
    } else if (fallbackProvider === "groq") {
      groqSet.add(clean);
    }
  };

  // Custom keys pasted in UI first (auto-routed by key prefix even if pasted into another box)
  pushAuto(customKeys?.github, "github");
  pushAuto(customKeys?.gemini, "gemini");
  pushAuto(customKeys?.groq, "groq");

  // Server env key pools
  for (const name of ["GITHUB_MODELS_TOKEN", "GITHUB_TOKEN"]) {
    pushAuto(env[name], "github");
  }
  for (const name of [
    "GEMINI_API_KEY",
    "GEMINI_API_KEY_1",
    "GEMINI_API_KEY_2",
    "GEMINI_API_KEY_3",
    "GOOGLE_AI_API_KEY",
    "GOOGLE_GENERATIVE_AI_API_KEY",
  ]) {
    pushAuto(env[name], "gemini");
  }
  for (const name of [
    "GROQ_API_KEY",
    "GROQ_API_KEY_1",
    "GROQ_API_KEY_2",
    "GROQ_API_KEY_3",
  ]) {
    pushAuto(env[name], "groq");
  }

  return {
    githubKeys: Array.from(githubSet),
    geminiKeys: Array.from(geminiSet),
    groqKeys: Array.from(groqSet),
  };
}

export function parseImageInput(raw?: string | null): {
  mimeType: string;
  base64: string;
  dataUrl: string;
} | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed.length < 100 || trimmed.length > BLN_AGENT_MAX_IMAGE_CHARS) return null;

  const match = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (match) {
    const mimeType = match[1].toLowerCase();
    const base64 = match[2].replace(/\s+/g, "");
    if (base64.length < 80) return null;
    return { mimeType, base64, dataUrl: `data:${mimeType};base64,${base64}` };
  }

  // Raw base64 fallback (assume JPEG)
  const clean = trimmed.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/=]+$/.test(clean) || clean.length < 80) return null;
  return {
    mimeType: "image/jpeg",
    base64: clean,
    dataUrl: `data:image/jpeg;base64,${clean}`,
  };
}

export function extractApiErrorMessage(status: number, rawBody: string): string {
  const trimmed = (rawBody || "").trim();
  if (!trimmed) return `HTTP ${status}`;
  try {
    const parsed = JSON.parse(trimmed) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const msg =
      typeof parsed.error === "string"
        ? parsed.error
        : parsed.error?.message || parsed.message || "";
    if (msg) {
      return `HTTP ${status}: ${msg.replace(/\s+/g, " ").trim().slice(0, 140)}`;
    }
  } catch {
    /* non-JSON body */
  }
  return `HTTP ${status}: ${trimmed.replace(/\s+/g, " ").slice(0, 140)}`;
}

const GEMINI_EXCLUDED_PATTERN =
  /embedding|aqa|imagen|veo|tts|robotics|computer-use|audio|lyria|thinking-exp|deep-research|image-generation|image-preview|nano-banana|learnlm|native-audio|dialog|transcribe|live-|-live\b|banana/i;

export function scoreGeminiModel(id: string): number {
  const lower = id.toLowerCase();
  if (lower === "gemini-flash-latest") return 980;
  if (lower === "gemini-flash-lite-latest") return 940;
  if (lower === "gemini-pro-latest") return 900;

  // Dynamic semantic version parsing: matches gemini-3.8-flash, gemini-3-flash-preview, gemini-2.5-flash, etc.
  const verMatch = lower.match(/^gemini-(\d+)(?:\.(\d+))?(?:-|$)/);
  let score = 0;
  if (verMatch) {
    const major = Number(verMatch[1]);
    const minor = Number(verMatch[2] || 0);
    score += major * 200 + minor * 15;
    // Older 2.x/1.x lines are often blocked for new API keys ("no longer available to new users")
    if (major < 3) score -= 220;
  } else {
    score += 100;
  }

  if (/flash/i.test(lower)) score += 60;
  if (/pro/i.test(lower)) score += 35;
  if (/lite/i.test(lower)) score -= 12;
  if (/preview/i.test(lower)) score -= 8;
  if (/exp/i.test(lower)) score -= 30;
  // Deprioritize dated snapshot pins like -001, -05-20, -09-2025
  if (/-\d{2}-\d{2}|-\d{3}$|-\d{4}$/.test(lower)) score -= 25;

  return score;
}

export function rankGeminiModels(ids: string[]): string[] {
  const filtered = ids
    .map((raw) => raw.replace(/^models\//, "").trim())
    .filter((id) => /^gemini/i.test(id) && !GEMINI_EXCLUDED_PATTERN.test(id));
  return Array.from(new Set(filtered)).sort((a, b) => scoreGeminiModel(b) - scoreGeminiModel(a));
}

export async function discoverLiveGeminiModels(
  apiKey: string,
  fetchImpl: typeof fetch = fetch
): Promise<string[]> {
  const collected: string[] = [];
  let pageToken = "";

  for (let page = 0; page < 3; page += 1) {
    const url = pageToken
      ? `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&pageToken=${encodeURIComponent(pageToken)}`
      : "https://generativelanguage.googleapis.com/v1beta/models?pageSize=100";
    const check = validateTrustedHttpsUrl(url, TRUSTED_PROVIDER_HOSTS.gemini);
    if (!check.ok) break;

    try {
      const res = await fetchWithTimeout(
        check.url.toString(),
        {
          method: "GET",
          headers: { "x-goog-api-key": apiKey },
          timeoutMs: DISCOVERY_TIMEOUT_MS,
        },
        fetchImpl
      );
      if (!res.ok) break;
      const data = (await res.json()) as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
        nextPageToken?: string;
      };
      for (const m of data.models ?? []) {
        if (
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent") &&
          typeof m.name === "string"
        ) {
          collected.push(m.name);
        }
      }
      pageToken = typeof data.nextPageToken === "string" ? data.nextPageToken.trim() : "";
      if (!pageToken) break;
    } catch {
      break;
    }
  }

  return rankGeminiModels(collected).slice(0, 8);
}

const GROQ_EXCLUDED_PATTERN = /whisper|guard|tts|playai|orpheus|embed|compound-beta/i;

export function isLikelyGroqVisionModel(id: string): boolean {
  const lower = id.toLowerCase();
  if (GROQ_EXCLUDED_PATTERN.test(lower)) return false;
  return /qwen\/qwen3\.\d|qwen.*vl|vision|pixtral|llava|llama-4-scout|llama-4-maverick|maverick|scout/i.test(
    lower
  );
}

function scoreGroqVisionModel(id: string): number {
  const lower = id.toLowerCase();
  if (/qwen\/qwen3\.8/i.test(lower)) return 500;
  if (/qwen.*vl/i.test(lower)) return 460;
  if (/qwen\/qwen3\.\d/i.test(lower)) return 430;
  if (/vision/i.test(lower)) return 380;
  if (/llama-4-scout/i.test(lower)) return 320;
  if (/llama-4-maverick/i.test(lower)) return 300;
  return 200;
}

function scoreGroqTextModel(id: string): number {
  const lower = id.toLowerCase();
  if (/llama-3\.3-70b/i.test(lower)) return 500;
  if (/openai\/gpt-oss-120b/i.test(lower)) return 470;
  if (/qwen\/qwen3\.8/i.test(lower)) return 450;
  if (/openai\/gpt-oss-20b/i.test(lower)) return 430;
  if (/llama-4/i.test(lower)) return 410;
  if (/qwen/i.test(lower)) return 380;
  if (/llama-3\.1/i.test(lower)) return 350;
  return 200;
}

export function classifyGroqModels(ids: string[]): {
  visionModels: string[];
  textModels: string[];
} {
  const usable = Array.from(
    new Set(ids.map((id) => id.trim()).filter((id) => id && !GROQ_EXCLUDED_PATTERN.test(id)))
  );
  const visionModels = usable
    .filter(isLikelyGroqVisionModel)
    .sort((a, b) => scoreGroqVisionModel(b) - scoreGroqVisionModel(a));
  const textModels = usable.sort((a, b) => scoreGroqTextModel(b) - scoreGroqTextModel(a));
  return { visionModels, textModels };
}

export async function discoverLiveGroqModels(
  apiKey: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ visionModels: string[]; textModels: string[] }> {
  const url = "https://api.groq.com/openai/v1/models";
  const check = validateTrustedHttpsUrl(url, TRUSTED_PROVIDER_HOSTS.groq);
  if (!check.ok) return { visionModels: [], textModels: [] };

  try {
    const res = await fetchWithTimeout(
      check.url.toString(),
      {
        method: "GET",
        headers: { Authorization: `Bearer ${apiKey}` },
        timeoutMs: DISCOVERY_TIMEOUT_MS,
      },
      fetchImpl
    );
    if (!res.ok) return { visionModels: [], textModels: [] };
    const data = (await res.json()) as { data?: Array<{ id?: string }> };
    const ids = (data.data ?? []).map((m) => String(m.id || "")).filter(Boolean);
    return classifyGroqModels(ids);
  } catch {
    return { visionModels: [], textModels: [] };
  }
}

export function extractGeminiResponseText(data: {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
}): { text: string | null; reason?: string } {
  const candidate = data.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];

  // Skip internal thinking parts (`thought: true`) so Gemini 2.5/3 reasoning models return the actual answer
  const answerText = parts
    .filter((p) => p && !p.thought && typeof p.text === "string" && p.text.trim().length > 0)
    .map((p) => p.text!.trim())
    .join("\n")
    .trim();

  if (answerText) return { text: answerText };

  if (data.promptFeedback?.blockReason) {
    return { text: null, reason: `Zablokowano treść (${data.promptFeedback.blockReason})` };
  }
  if (candidate?.finishReason && candidate.finishReason !== "STOP") {
    return { text: null, reason: `Brak tekstu (finishReason: ${candidate.finishReason})` };
  }
  return { text: null, reason: "Pusta odpowiedź" };
}

function buildGeminiContents(
  history: BlnAgentMessage[],
  image: { mimeType: string; base64: string } | null
): Array<{ role: "user" | "model"; parts: Array<Record<string, unknown>> }> {
  const clean = history
    .map((m) => ({
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      text: (m.content || "").trim(),
    }))
    .filter((m) => m.text.length > 0);

  if (clean.length === 0) {
    clean.push({ role: "user", text: "Przeanalizuj załączony obraz." });
  }

  // Ensure the last turn is a user turn so the image attaches cleanly
  if (clean[clean.length - 1].role !== "user") {
    clean.push({ role: "user", text: "Przeanalizuj załączony obraz." });
  }

  // Collapse adjacent identical roles for strict Gemini turn alternation
  const merged: Array<{ role: "user" | "model"; parts: Array<Record<string, unknown>> }> = [];
  for (const item of clean) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === item.role) {
      prev.parts[0] = { text: `${String(prev.parts[0].text || "")}\n\n${item.text}` };
    } else {
      merged.push({ role: item.role, parts: [{ text: item.text }] });
    }
  }

  // Gemini requires first turn to be role "user"
  while (merged.length > 1 && merged[0].role !== "user") {
    merged.shift();
  }

  if (image && merged.length > 0) {
    const last = merged[merged.length - 1];
    last.parts.push({
      inlineData: {
        mimeType: image.mimeType,
        data: image.base64,
      },
    });
  }

  return merged;
}

export async function callGeminiGenerate(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  history: BlnAgentMessage[];
  image: { mimeType: string; base64: string } | null;
  fetchImpl?: typeof fetch;
}): Promise<{ text: string | null; status: number; error?: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`;
  const check = validateTrustedHttpsUrl(url, TRUSTED_PROVIDER_HOSTS.gemini);
  if (!check.ok) {
    return { text: null, status: 400, error: "Niezaufany adres API Gemini" };
  }

  try {
    const res = await fetchWithTimeout(
      check.url.toString(),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": params.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: params.systemInstruction }],
          },
          contents: buildGeminiContents(params.history, params.image),
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 4096,
          },
        }),
        timeoutMs: GENERATION_TIMEOUT_MS,
      },
      params.fetchImpl ?? fetch
    );

    if (!res.ok) {
      const rawErr = await res.text().catch(() => "");
      return {
        text: null,
        status: res.status,
        error: extractApiErrorMessage(res.status, rawErr),
      };
    }

    const data = (await res.json()) as Parameters<typeof extractGeminiResponseText>[0];
    const extracted = extractGeminiResponseText(data);
    return {
      text: extracted.text,
      status: res.status,
      error: extracted.text ? undefined : extracted.reason,
    };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Timeout (16s)"
        : err instanceof Error
          ? err.message
          : "Network error";
    return { text: null, status: 0, error: msg };
  }
}

export const GITHUB_MODELS_CANDIDATES = [
  "openai/gpt-4.1",
  "openai/gpt-4o",
  "openai/gpt-4o-mini",
];

export async function callGitHubModels(params: {
  token: string;
  model: string;
  messages: Array<{ role: string; content: unknown }>;
  maxTokens?: number;
  fetchImpl?: typeof fetch;
}): Promise<{ text: string | null; status: number; error?: string }> {
  const url = "https://models.github.ai/inference/chat/completions";
  const check = validateTrustedHttpsUrl(url, "models.github.ai");
  if (!check.ok) {
    return { text: null, status: 400, error: "Niezaufany adres GitHub Models API" };
  }

  try {
    const res = await fetchWithTimeout(
      check.url.toString(),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${params.token}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify({
          model: params.model,
          messages: params.messages,
          temperature: 0.35,
          max_tokens: params.maxTokens ?? 2048,
        }),
        timeoutMs: GENERATION_TIMEOUT_MS,
      },
      params.fetchImpl ?? fetch
    );

    if (!res.ok) {
      const rawErr = await res.text().catch(() => "");
      return {
        text: null,
        status: res.status,
        error: extractApiErrorMessage(res.status, rawErr),
      };
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim() || null;
    return { text, status: res.status, error: text ? undefined : "Pusta odpowiedź" };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Timeout (16s)"
        : err instanceof Error
          ? err.message
          : "Network error";
    return { text: null, status: 0, error: msg };
  }
}

export async function callGroqChat(params: {
  apiKey: string;
  model: string;
  messages: Array<{ role: string; content: unknown }>;
  fetchImpl?: typeof fetch;
}): Promise<{ text: string | null; status: number; error?: string }> {
  const url = "https://api.groq.com/openai/v1/chat/completions";
  const check = validateTrustedHttpsUrl(url, TRUSTED_PROVIDER_HOSTS.groq);
  if (!check.ok) {
    return { text: null, status: 400, error: "Niezaufany adres API Groq" };
  }

  try {
    const res = await fetchWithTimeout(
      check.url.toString(),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${params.apiKey}`,
        },
        body: JSON.stringify({
          model: params.model,
          messages: params.messages,
          temperature: 0.35,
          max_tokens: 2048,
        }),
        timeoutMs: GENERATION_TIMEOUT_MS,
      },
      params.fetchImpl ?? fetch
    );

    if (!res.ok) {
      const rawErr = await res.text().catch(() => "");
      return {
        text: null,
        status: res.status,
        error: extractApiErrorMessage(res.status, rawErr),
      };
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim() || null;
    return { text, status: res.status, error: text ? undefined : "Pusta odpowiedź" };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Timeout (16s)"
        : err instanceof Error
          ? err.message
          : "Network error";
    return { text: null, status: 0, error: msg };
  }
}

const DEFAULT_GEMINI_FALLBACK_MODELS = [
  "gemini-flash-latest",
  "gemini-3-flash-preview",
  "gemini-flash-lite-latest",
  "gemini-2.5-flash",
];

const DEFAULT_GROQ_VISION_FALLBACKS = [
  "qwen/qwen3.8-27b",
  "meta-llama/llama-4-scout-17b-16e-instruct",
];

const DEFAULT_GROQ_TEXT_FALLBACKS = [
  "llama-3.3-70b-versatile",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
];

export async function runBlnAgentCompletion(params: {
  messages: BlnAgentMessage[];
  mode?: BlnAgentMode;
  attachedFile?: BlnAgentAttachedFile | null;
  screenImageBase64?: string | null;
  customKeys?: BlnAgentCustomKeys | null;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Promise<BlnAgentRunResult> {
  const history = params.messages.slice(-12);
  if (history.length === 0) {
    return { ok: false, error: "Wpisz polecenie dla BLN Agent." };
  }

  const fetchImpl = params.fetchImpl ?? fetch;
  const image = parseImageInput(params.screenImageBase64);
  const { githubKeys, geminiKeys, groqKeys } = collectKeysByProvider(params.customKeys, params.env);

  if (githubKeys.length === 0 && geminiKeys.length === 0 && groqKeys.length === 0) {
    return {
      ok: false,
      error:
        "Nie wykryto żadnych kluczy API (wklej token GitHub Models github_pat_..., klucz Gemini AIza... lub Groq gsk_... w Ustawieniach).",
    };
  }

  const modeHint = getModeHint(params.mode);
  const fileContext =
    params.attachedFile?.name && params.attachedFile?.content
      ? `\n\n[ZAŁĄCZONY KONTEKST: ${params.attachedFile.name}]\n\`\`\`\n${params.attachedFile.content.slice(
          0,
          BLN_AGENT_MAX_FILE_CHARS
        )}\n\`\`\``
      : "";
  const visionNote = image
    ? "\n[TRYB VISION LIVE: Użytkownik załączył aktualny obraz ekranu/kamery/zdjęcia - opisz dokładnie co widzisz na obrazie i odpowiedz konkretnie na pytanie.]"
    : "";
  const systemInstruction = `${BLN_AGENT_SYSTEM_PROMPT}\n${modeHint}${visionNote}${fileContext}`;

  const diagnostics: string[] = [];
  const triedModels: string[] = [];

  // 0. Try GitHub Models first (GPT-4.1 / GPT-4o / GPT-4o-mini with native Vision)
  for (let i = 0; i < githubKeys.length; i += 1) {
    const token = githubKeys[i];
    const ghMessages: Array<{ role: string; content: unknown }> = [
      { role: "system", content: systemInstruction },
    ];
    if (image) {
      const prior = history.slice(0, -1).map((m) => ({ role: m.role, content: m.content }));
      const lastUser =
        [...history].reverse().find((m) => m.role === "user")?.content ||
        "Opisz dokładnie co widzisz na moim ekranie.";
      ghMessages.push(...prior, {
        role: "user",
        content: [
          { type: "text", text: lastUser },
          { type: "image_url", image_url: { url: image.dataUrl } },
        ],
      });
    } else {
      ghMessages.push(...history.map((m) => ({ role: m.role, content: m.content })));
    }

    for (const ghModel of GITHUB_MODELS_CANDIDATES) {
      triedModels.push(`github:${ghModel}`);
      const ghRes = await callGitHubModels({
        token,
        model: ghModel,
        messages: ghMessages,
        fetchImpl,
      });
      if (ghRes.text) {
        return {
          ok: true,
          reply: ghRes.text,
          engine: image ? `github-${ghModel}-vision` : `github-${ghModel}`,
          visionUsed: Boolean(image),
          diagnostics,
          triedModels,
        };
      }
      diagnostics.push(`GitHub#${i + 1}(${ghModel}): ${ghRes.error || "Błąd"}`);
      if (ghRes.status === 401 || ghRes.status === 403) break;
    }
  }

  // 1. Try all Gemini keys with dynamic live model discovery (supports text + native vision)
  for (let i = 0; i < geminiKeys.length; i += 1) {
    const key = geminiKeys[i];
    const discovered = await discoverLiveGeminiModels(key, fetchImpl);
    const modelsToTry =
      discovered.length > 0
        ? Array.from(new Set([...discovered, "gemini-flash-latest", "gemini-3-flash-preview"]))
        : DEFAULT_GEMINI_FALLBACK_MODELS;

    for (const model of modelsToTry.slice(0, 6)) {
      triedModels.push(model);
      const res = await callGeminiGenerate({
        apiKey: key,
        model,
        systemInstruction,
        history,
        image,
        fetchImpl,
      });
      if (res.text) {
        return {
          ok: true,
          reply: res.text,
          engine: image ? `${model}-vision` : model,
          visionUsed: Boolean(image),
          diagnostics,
          triedModels,
        };
      }
      diagnostics.push(`Gemini#${i + 1}(${model}): ${res.error || "Błąd"}`);
      // Invalid / unauthorized key -> skip remaining models on this same key
      if (res.status === 401 || res.status === 403) break;
    }
  }

  // 2. Try all Groq keys (strict Vision candidates when image attached; text candidates otherwise)
  for (let i = 0; i < groqKeys.length; i += 1) {
    const key = groqKeys[i];
    const { visionModels, textModels } = await discoverLiveGroqModels(key, fetchImpl);

    if (image) {
      const lastUser =
        [...history].reverse().find((m) => m.role === "user")?.content ||
        "Opisz dokładnie co widzisz na moim ekranie.";
      const candidates =
        visionModels.length > 0
          ? Array.from(new Set([...visionModels, ...DEFAULT_GROQ_VISION_FALLBACKS]))
          : DEFAULT_GROQ_VISION_FALLBACKS;

      for (const vModel of candidates.slice(0, 4)) {
        triedModels.push(`groq:${vModel}`);
        const visionRes = await callGroqChat({
          apiKey: key,
          model: vModel,
          messages: [
            { role: "system", content: systemInstruction },
            {
              role: "user",
              content: [
                { type: "text", text: lastUser },
                { type: "image_url", image_url: { url: image.dataUrl } },
              ],
            },
          ],
          fetchImpl,
        });
        if (visionRes.text) {
          return {
            ok: true,
            reply: visionRes.text,
            engine: `groq-${vModel}`,
            visionUsed: true,
            diagnostics,
            triedModels,
          };
        }
        diagnostics.push(`Groq#${i + 1}(${vModel}): ${visionRes.error || "Błąd"}`);
        if (visionRes.status === 401 || visionRes.status === 403) break;
      }
      // Strict Vision mode: never silently fall back to text-only model when image is attached
      continue;
    }

    const candidates =
      textModels.length > 0
        ? Array.from(new Set([...textModels, ...DEFAULT_GROQ_TEXT_FALLBACKS]))
        : DEFAULT_GROQ_TEXT_FALLBACKS;

    for (const tModel of candidates.slice(0, 4)) {
      triedModels.push(`groq:${tModel}`);
      const textRes = await callGroqChat({
        apiKey: key,
        model: tModel,
        messages: [
          { role: "system", content: systemInstruction },
          ...history.map((m) => ({ role: m.role, content: m.content })),
        ],
        fetchImpl,
      });
      if (textRes.text) {
        return {
          ok: true,
          reply: textRes.text,
          engine: `groq-${tModel}`,
          visionUsed: false,
          diagnostics,
          triedModels,
        };
      }
      diagnostics.push(`Groq#${i + 1}(${tModel}): ${textRes.error || "Błąd"}`);
      if (textRes.status === 401 || textRes.status === 403) break;
    }
  }

  const visionHint = image
    ? " (Tryb Vision - żaden model obsługujący obrazy nie odpowiedział. Dodaj aktualny klucz Gemini AIza... z Google AI Studio w Ustawieniach.)"
    : "";

  return {
    ok: false,
    error: `Wszystkie klucze zawiodły (${diagnostics.slice(0, 5).join(" | ")})${visionHint}`,
    diagnostics,
    triedModels,
  };
}
