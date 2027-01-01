import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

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

function collectKeys(custom: string | undefined, envNames: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (v?: string) => {
    const clean = (v || "").trim();
    if (clean.length > 8 && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  };
  add(custom);
  for (const name of envNames) {
    add(process.env[name]);
  }
  return out;
}

async function callGemini(
  apiKey: string,
  model: string,
  prompt: string,
  screenImageBase64?: string | null
): Promise<{ text: string | null; error?: string }> {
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
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 2048 },
        }),
      }
    );
    if (!res.ok) {
      return { text: null, error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    return { text, error: text ? undefined : "Pusta odpowiedź" };
  } catch (err) {
    return { text: null, error: err instanceof Error ? err.message : "Network error" };
  }
}

async function callGroq(
  apiKey: string,
  model: string,
  messages: Array<{ role: string; content: unknown }>
): Promise<{ text: string | null; error?: string }> {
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
      return { text: null, error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim() || null;
    return { text, error: text ? undefined : "Pusta odpowiedź" };
  } catch (err) {
    return { text: null, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminAuth(req);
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

  const geminiKeys = collectKeys(body.customKeys?.gemini, [
    "GEMINI_API_KEY",
    "GEMINI_API_KEY_1",
    "GEMINI_API_KEY_2",
    "GEMINI_API_KEY_3",
    "GOOGLE_AI_API_KEY",
    "GOOGLE_GENERATIVE_AI_API_KEY",
  ]);
  const groqKeys = collectKeys(body.customKeys?.groq, [
    "GROQ_API_KEY",
    "GROQ_API_KEY_1",
    "GROQ_API_KEY_2",
    "GROQ_API_KEY_3",
  ]);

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
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      const res = await callGemini(key, model, fullPrompt, body.screenImageBase64);
      if (res.text) {
        reply = res.text;
        engine = body.screenImageBase64 ? `${model}-vision` : model;
        break;
      }
      diagnostics.push(`Gemini#${i + 1}(${model}): ${res.error}`);
    }
  }

  // 2. Try all Groq keys (Vision model first if screen shared, then Llama 3.3 70B text)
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
  }

  if (!reply) {
    const summary =
      geminiKeys.length === 0 && groqKeys.length === 0
        ? "Nie wykryto żadnych kluczy API (wklej klucz Gemini lub Groq w przycisku „Klucze API” u góry albo w Cloudflare Workers)."
        : `Wszystkie klucze zawiodły (${diagnostics.slice(0, 4).join(" | ")}). Sprawdź klucz w przycisku „Klucze API” -> Test.`;
    return NextResponse.json({ ok: false, error: summary }, { status: 503 });
  }

  return NextResponse.json({ ok: true, reply, engine });
}
