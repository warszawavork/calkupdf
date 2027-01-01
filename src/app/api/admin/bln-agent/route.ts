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

async function callGemini(
  apiKey: string,
  prompt: string,
  screenImageBase64?: string | null
): Promise<string | null> {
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
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 2048 },
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch {
    return null;
  }
}

async function callGroq(apiKey: string, messages: Array<{ role: string; content: string }>): Promise<string | null> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages,
        temperature: 0.35,
        max_tokens: 2048,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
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

  const geminiKey =
    body.customKeys?.gemini?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_AI_API_KEY?.trim() ||
    "";
  const groqKey =
    body.customKeys?.groq?.trim() ||
    process.env.GROQ_API_KEY?.trim() ||
    "";

  let reply: string | null = null;
  let engine = "none";

  // 1. Try Gemini primary (with Vision if screen is shared)
  if (geminiKey) {
    const transcript = history
      .map((m) => `${m.role === "user" ? "Admin" : "BLN Agent"}: ${m.content}`)
      .join("\n\n");
    const screenNote = body.screenImageBase64
      ? "\n[UŻYTKOWNIK UDOSTĘPNIA EKRAN NA ŻYWO - PRZEANALIZUJ ZAŁĄCZONY ZRZUT EKRANU]"
      : "";
    const fullPrompt = `${SYSTEM_PROMPT}\n${modeHint}${screenNote}${fileContext}\n\n${transcript}\n\nBLN Agent:`;
    reply = await callGemini(geminiKey, fullPrompt, body.screenImageBase64);
    if (reply) engine = body.screenImageBase64 ? "gemini-vision" : "gemini";
  }

  // 2. Automatic failover to Groq
  if (!reply && groqKey) {
    const groqMessages = [
      { role: "system", content: `${SYSTEM_PROMPT}\n${modeHint}${fileContext}` },
      ...history.map((m) => ({ role: m.role, content: m.content })),
    ];
    reply = await callGroq(groqKey, groqMessages);
    if (reply) engine = "groq";
  }

  if (!reply) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Brak odpowiedzi z kluczy API (sprawdź GEMINI_API_KEY lub GROQ_API_KEY w Cloudflare Workers).",
      },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true, reply, engine });
}
