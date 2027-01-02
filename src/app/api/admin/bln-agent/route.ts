import { NextResponse } from "next/server";
import { extractBearerToken, requireAdminAuth, verifyFirebaseIdToken } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

async function isAuthorizedFamilyOrAdmin(req: Request): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const adminCheck = await requireAdminAuth(req);
  if (adminCheck.ok) return { ok: true };

  const familyRaw = (process.env.BLN_AGENT_FAMILY_EMAILS || "").trim();
  if (!familyRaw) {
    return { ok: false, status: adminCheck.status, error: adminCheck.error };
  }
  const allowedEmails = new Set(
    familyRaw
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
  const token = extractBearerToken(req);
  const projectId = process.env.FIREBASE_PROJECT_ID || "calcupdf-d0a22";
  if (!token) {
    return { ok: false, status: 401, error: "Wymagane logowanie." };
  }
  const verified = await verifyFirebaseIdToken(token, projectId);
  const email = verified.ok ? (verified.claims.email || "").toLowerCase() : "";
  if (email && allowedEmails.has(email)) {
    return { ok: true };
  }
  return { ok: false, status: 403, error: "Brak dostępu do BLN Agent dla tego konta." };
}

interface AgentMessage {
  role: "user" | "assistant";
  content: string;
}

interface BlnAgentRequestBody {
  messages?: AgentMessage[];
  mode?: "coding" | "architecture" | "audit" | "strategy";
  attachedFile?: { name: string; content: string } | null;
  screenImageBase64?: string | null;
  customKeys?: { gemini?: string; groq?: string } | null;
}

const SYSTEM_PROMPT = `Jesteś BLN Agent - prywatnym, elitarnym asystentem AI administratora CalcuPDF (Next.js, TypeScript, Cloudflare Workers, Firebase, SaaS, AI).
Odpowiadaj po polsku, konkretnie, technicznie i rzeczowo.
Jeśli użytkownik udostępnia ekran (zrzut ekranu), dokładnie opisz co widzisz, wskaż konkretne błędy lub ulepszenia krok po kroku i podaj gotowe rozwiązania.
Jeśli użytkownik dołącza kod pliku, analizuj go dokładnie i podawaj gotowe, czyste poprawki.
Używaj prostych myślników ASCII (-). Nie wymyślaj nieistniejących plików ani funkcji.`;

function collectKeysByProvider(customKeys?: { gemini?: string; groq?: string } | null): {
  geminiKeys: string[];
  groqKeys: string[];
} {
  const geminiSet = new Set<string>();
  const groqSet = new Set<string>();

  const pushAuto = (raw?: string, fallbackProvider?: "gemini" | "groq") => {
    const clean = (raw || "").trim();
    if (clean.length < 10) return;
    if (clean.startsWith("AIza")) {
      geminiSet.add(clean);
    } else if (clean.startsWith("gsk_")) {
      groqSet.add(clean);
    } else if (fallbackProvider === "gemini") {
      geminiSet.add(clean);
    } else if (fallbackProvider === "groq") {
      groqSet.add(clean);
    }
  };

  // Custom keys from UI (auto-routed by prefix even if pasted in the other box!)
  pushAuto(customKeys?.gemini, "gemini");
  pushAuto(customKeys?.groq, "groq");

  // Server env keys
  for (const name of [
    "GEMINI_API_KEY",
    "GEMINI_API_KEY_1",
    "GEMINI_API_KEY_2",
    "GEMINI_API_KEY_3",
    "GOOGLE_AI_API_KEY",
    "GOOGLE_GENERATIVE_AI_API_KEY",
  ]) {
    pushAuto(process.env[name], "gemini");
  }
  for (const name of ["GROQ_API_KEY", "GROQ_API_KEY_1", "GROQ_API_KEY_2", "GROQ_API_KEY_3"]) {
    pushAuto(process.env[name], "groq");
  }

  return {
    geminiKeys: Array.from(geminiSet),
    groqKeys: Array.from(groqSet),
  };
}

async function callGemini(
  apiKey: string,
  model: string,
  prompt: string,
  screenImageBase64?: string | null
): Promise<{ text: string | null; status: number; error?: string }> {
  try {
    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (screenImageBase64 && screenImageBase64.length > 100) {
      const cleanBase64 = screenImageBase64.replace(/^data:image\/[a-z]+;base64,/i, "");
      parts.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: cleanBase64,
        },
      });
    }
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 2048 },
        }),
      }
    );
    if (!res.ok) {
      const rawErr = (await res.text().catch(() => "")).slice(0, 120);
      return { text: null, status: res.status, error: `HTTP ${res.status} ${rawErr}`.trim() };
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    return { text, status: res.status, error: text ? undefined : "Pusta odpowiedź" };
  } catch (err) {
    return { text: null, status: 0, error: err instanceof Error ? err.message : "Network error" };
  }
}

async function discoverLiveGroqModel(apiKey: string): Promise<string | null> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: Array<{ id?: string }> };
    const ids = (data.data ?? []).map((m) => String(m.id || "")).filter(Boolean);
    const preferred =
      ids.find((id) => /llama-3\.3-70b/i.test(id)) ||
      ids.find((id) => /llama-4|llama-3\.1|qwen|mixtral/i.test(id) && !/whisper|guard|tts/i.test(id)) ||
      ids.find((id) => !/whisper|guard|tts/i.test(id));
    return preferred || null;
  } catch {
    return null;
  }
}

async function callGroq(
  apiKey: string,
  model: string,
  messages: Array<{ role: string; content: unknown }>
): Promise<{ text: string | null; status: number; error?: string }> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.35,
        max_tokens: 2048,
      }),
    });
    if (!res.ok) {
      const rawErr = (await res.text().catch(() => "")).slice(0, 120);
      return { text: null, status: res.status, error: `HTTP ${res.status} ${rawErr}`.trim() };
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim() || null;
    return { text, status: res.status, error: text ? undefined : "Pusta odpowiedź" };
  } catch (err) {
    return { text: null, status: 0, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function POST(req: Request) {
  const auth = await isAuthorizedFamilyOrAdmin(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  let body: BlnAgentRequestBody = {};
  try {
    body = (await req.json()) as BlnAgentRequestBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const history = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  if (history.length === 0) {
    return NextResponse.json({ ok: false, error: "Wpisz polecenie dla BLN Agent." }, { status: 400 });
  }

  const modeHint =
    body.mode === "coding"
      ? "Tryb: Programowanie i gotowy kod."
      : body.mode === "architecture"
        ? "Tryb: Architektura systemu i plan wdrożenia."
        : body.mode === "audit"
          ? "Tryb: Głęboki audyt błędów, bezpieczeństwa i wydajności."
          : "Tryb: Strategia produktu i biznesu.";

  const fileContext =
    body.attachedFile?.name && body.attachedFile?.content
      ? `\n\n[ZAŁĄCZONY PLIK LOKALNY: ${body.attachedFile.name}]\n\`\`\`\n${body.attachedFile.content.slice(0, 12000)}\n\`\`\``
      : "";

  const { geminiKeys, groqKeys } = collectKeysByProvider(body.customKeys);
  const diagnostics: string[] = [];
  let reply: string | null = null;
  let engine = "none";

  // 1. Try all Gemini keys (with Vision if screen is shared)
  const transcript = history
    .map((m) => `${m.role === "user" ? "Admin" : "BLN Agent"}: ${m.content}`)
    .join("\n\n");
  const screenNote = body.screenImageBase64
    ? "\n[UŻYTKOWNIK UDOSTĘPNIA EKRAN NA ŻYWO - PRZEANALIZUJ ZAŁĄCZONY ZRZUT EKRANU]"
    : "";
  const fullPrompt = `${SYSTEM_PROMPT}\n${modeHint}${screenNote}${fileContext}\n\n${transcript}\n\nBLN Agent:`;

  for (let i = 0; i < geminiKeys.length && !reply; i += 1) {
    const key = geminiKeys[i];
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite"]) {
      const res = await callGemini(key, model, fullPrompt, body.screenImageBase64);
      if (res.text) {
        reply = res.text;
        engine = body.screenImageBase64 ? `${model}-vision` : model;
        break;
      }
      diagnostics.push(`Gemini#${i + 1}(${model}): ${res.error}`);
      if (res.status === 401 || res.status === 403) break;
    }
  }

  // 2. Try all Groq keys (Vision first if screen shared, then Llama 3.3 70B, then dynamic live model discovery)
  const hasScreen = Boolean(body.screenImageBase64 && body.screenImageBase64.length > 100);
  const dataUrl =
    hasScreen && body.screenImageBase64
      ? body.screenImageBase64.startsWith("data:")
        ? body.screenImageBase64
        : `data:image/jpeg;base64,${body.screenImageBase64}`
      : null;

  for (let i = 0; i < groqKeys.length && !reply; i += 1) {
    const key = groqKeys[i];
    if (dataUrl) {
      const lastUser = history[history.length - 1]?.content || "Przeanalizuj mój ekran.";
      const visionRes = await callGroq(key, "meta-llama/llama-4-scout-17b-16e-instruct", [
        { role: "system", content: `${SYSTEM_PROMPT}\n${modeHint}${fileContext}` },
        {
          role: "user",
          content: [
            { type: "text", text: lastUser },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ]);
      if (visionRes.text) {
        reply = visionRes.text;
        engine = "groq-vision";
        break;
      }
      diagnostics.push(`Groq#${i + 1}(vision): ${visionRes.error}`);
    }

    if (dataUrl) {
      // Strict Vision mode: never silently fall back to text-only model when screen/camera is shared
      continue;
    }

    const textRes = await callGroq(key, "llama-3.3-70b-versatile", [
      { role: "system", content: `${SYSTEM_PROMPT}\n${modeHint}${fileContext}` },
      ...history.map((m) => ({ role: m.role, content: m.content })),
    ]);
    if (textRes.text) {
      reply = textRes.text;
      engine = "groq-llama-3.3";
      break;
    }
    diagnostics.push(`Groq#${i + 1}(llama-3.3): ${textRes.error}`);

    // Dynamic fallback: query Groq /v1/models and use the first live chat model
    if (textRes.status === 404 || textRes.status === 400) {
      const liveModel = await discoverLiveGroqModel(key);
      if (liveModel) {
        const dynRes = await callGroq(key, liveModel, [
          { role: "system", content: `${SYSTEM_PROMPT}\n${modeHint}${fileContext}` },
          ...history.map((m) => ({ role: m.role, content: m.content })),
        ]);
        if (dynRes.text) {
          reply = dynRes.text;
          engine = `groq-${liveModel}`;
          break;
        }
        diagnostics.push(`Groq#${i + 1}(${liveModel}): ${dynRes.error}`);
      }
    }
  }

  if (!reply) {
    const summary =
      geminiKeys.length === 0 && groqKeys.length === 0
        ? "Nie wykryto żadnych kluczy API (wklej klucz Gemini AIza... lub Groq gsk_... w przycisku „Klucze API” u góry)."
        : `Wszystkie klucze zawiodły (${diagnostics.slice(0, 3).join(" | ")}).`;
    return NextResponse.json({ ok: false, error: summary }, { status: 503 });
  }

  return NextResponse.json({ ok: true, reply, engine });
}
