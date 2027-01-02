import { NextResponse } from "next/server";
import { authorizeBlnAgentRequest } from "@/lib/blnAgentAuth";
import {
  type BlnAgentAttachedFile,
  type BlnAgentCustomKeys,
  type BlnAgentMessage,
  type BlnAgentMode,
  callGitHubModels,
  discoverLiveGeminiModels,
  discoverLiveGroqModels,
  GITHUB_MODELS_CANDIDATES,
  runBlnAgentCompletion,
  sanitizeApiKey,
} from "@/lib/blnAgentEngine";

export const dynamic = "force-dynamic";

interface BlnAgentRequestBody {
  action?: "chat" | "test_key";
  provider?: "github" | "gemini" | "groq";
  apiKey?: string;
  messages?: BlnAgentMessage[];
  mode?: BlnAgentMode;
  attachedFile?: BlnAgentAttachedFile | null;
  screenImageBase64?: string | null;
  customKeys?: BlnAgentCustomKeys | null;
}

export async function POST(req: Request) {
  const auth = await authorizeBlnAgentRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  let body: BlnAgentRequestBody = {};
  try {
    body = (await req.json()) as BlnAgentRequestBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Nieprawidłowy format JSON." }, { status: 400 });
  }

  // Dedicated live key + active-model check (available for both Admin and Family allowlist)
  if (body.action === "test_key") {
    const provider = body.provider;
    const key = sanitizeApiKey(body.apiKey);
    if (!provider || (provider !== "github" && provider !== "gemini" && provider !== "groq")) {
      return NextResponse.json({ ok: false, error: "Nieprawidłowy dostawca API." }, { status: 400 });
    }
    if (key.length < 10) {
      return NextResponse.json(
        { ok: false, error: `Wklej poprawny klucz ${provider.toUpperCase()}.` },
        { status: 400 }
      );
    }
    if (provider === "github") {
      const testRes = await callGitHubModels({
        token: key,
        model: "openai/gpt-4o-mini",
        messages: [{ role: "user", content: "Reply with one word: OK" }],
        maxTokens: 10,
      });
      if (!testRes.text) {
        return NextResponse.json(
          {
            ok: false,
            error: `Token GitHub Models nie zadziałał (${testRes.error || "sprawdź uprawnienie Models: Read-only"}).`,
          },
          { status: 200 }
        );
      }
      return NextResponse.json({
        ok: true,
        models: GITHUB_MODELS_CANDIDATES,
        message: `Token GitHub Models działa! Aktywne modele Vision + Czat: ${GITHUB_MODELS_CANDIDATES.join(", ")}.`,
      });
    }
    if (provider === "gemini") {
      const models = await discoverLiveGeminiModels(key);
      if (models.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            error: "Klucz Gemini odrzucony lub brak dostępnych modeli czat/vision na tym kluczu.",
          },
          { status: 200 }
        );
      }
      return NextResponse.json({
        ok: true,
        models,
        message: `Klucz Gemini działa! Wykryte aktywne modele (${models.length}): ${models.slice(0, 4).join(", ")}.`,
      });
    }

    const groq = await discoverLiveGroqModels(key);
    const allGroq = [...groq.visionModels, ...groq.textModels];
    if (allGroq.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "Klucz Groq odrzucony lub brak dostępnych modeli na tym koncie.",
        },
        { status: 200 }
      );
    }
    return NextResponse.json({
      ok: true,
      models: Array.from(new Set(allGroq)).slice(0, 6),
      message: `Klucz Groq działa! Vision: ${groq.visionModels.slice(0, 2).join(", ") || "brak"} | Tekst: ${groq.textModels.slice(0, 2).join(", ") || "brak"}.`,
    });
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const validMessages = rawMessages.filter(
    (m): m is BlnAgentMessage =>
      Boolean(m) &&
      (m.role === "user" || m.role === "assistant") &&
      typeof m.content === "string"
  );

  if (validMessages.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Wpisz polecenie dla BLN Agent." },
      { status: 400 }
    );
  }

  const result = await runBlnAgentCompletion({
    messages: validMessages,
    mode: body.mode,
    attachedFile: body.attachedFile,
    screenImageBase64: body.screenImageBase64,
    customKeys: body.customKeys,
  });

  if (!result.ok || !result.reply) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error || "BLN Agent nie uzyskał odpowiedzi od żadnego modelu AI.",
        triedModels: result.triedModels,
      },
      { status: 503 }
    );
  }

  return NextResponse.json({
    ok: true,
    reply: result.reply,
    engine: result.engine,
    visionUsed: result.visionUsed,
  });
}
