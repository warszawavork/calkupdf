import { NextResponse } from "next/server";
import type { AdminAuthOptions } from "./adminAuth";
import { requireSignedInFirebaseUser } from "./assistantAuth";
import { isTrustedAdminOrigin } from "./aiProviderAdminHandler";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  logApiEvent,
  methodNotAllowedResponse,
  rateLimitHeaders,
  readStreamBoundedJson,
} from "./apiSecurity";
import {
  KNOWLEDGE_TILE_CATEGORY_OPTIONS,
  MAX_KNOWLEDGE_TILE_CONTENT_CHARS,
  sanitizePlainText,
  type AssistantKnowledgeTile,
  type KnowledgeTileCategory,
} from "./assistantStudioTypes";
import { containsRawSecretPattern } from "./aiProviderManagerTypes";
import { extractKnowledgeDocument } from "./knowledgeIngestion";
import type { SupportedKnowledgeFileType } from "./knowledgeBaseTypes";
import {
  buildEnvFallbackKeyRecords,
  getSharedQuotaStates,
  resolveModelForCandidateProvider,
} from "./aiRuntimeRouter";
import { selectProviderKeyRoute } from "./aiProviderRouting";
import { RUNTIME_PROVIDER_ADAPTERS } from "./aiRuntimeAdapters";
import { resolveAllowlistedSecretHandle, type RuntimeEnvSources } from "./aiProviderSecrets";

const MAX_TEXT_INPUT_CHARS = 45_000;
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_EXTRACTED_TILES = 15;
const EXTRACT_RATE_LIMIT = 20;
const EXTRACT_WINDOW_MS = 15 * 60_000;
const DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-flash-lite-latest";

const VALID_CATEGORIES = new Set<string>(KNOWLEDGE_TILE_CATEGORY_OPTIONS.map((c) => c.id));

const PL_MONTHS: Record<string, string> = {
  stycznia: "01",
  styczen: "01",
  lutego: "02",
  luty: "02",
  marca: "03",
  marzec: "03",
  kwietnia: "04",
  kwiecien: "04",
  maja: "05",
  maj: "05",
  czerwca: "06",
  czerwiec: "06",
  lipca: "07",
  lipiec: "07",
  sierpnia: "08",
  sierpien: "08",
  wrzesnia: "09",
  wrzesien: "09",
  pazdziernika: "10",
  pazdziernik: "10",
  listopada: "11",
  listopad: "11",
  grudnia: "12",
  grudzien: "12",
};

function stripDiacritics(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l");
}

/**
 * Extracts a YYYY-MM-DD date from Polish or ISO date mentions inside a text block.
 */
export function detectDateFromText(text: string, fallbackIso: string): string {
  const isoMatch = text.match(/\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) return isoMatch[0];

  const dotMatch = text.match(/\b(0?[1-9]|[12]\d|3[01])\.(0?[1-9]|1[0-2])\.(20\d{2})\b/);
  if (dotMatch) {
    const dd = dotMatch[1].padStart(2, "0");
    const mm = dotMatch[2].padStart(2, "0");
    return `${dotMatch[3]}-${mm}-${dd}`;
  }

  const norm = stripDiacritics(text);
  const plMatch = norm.match(
    /\b(0?[1-9]|[12]\d|3[01])\s+(stycznia|styczen|lutego|luty|marca|marzec|kwietnia|kwiecien|maja|maj|czerwca|czerwiec|lipca|lipiec|sierpnia|sierpien|wrzesnia|wrzesien|pazdziernika|pazdziernik|listopada|listopad|grudnia|grudzien)\s+(20\d{2})\b/
  );
  if (plMatch) {
    const dd = plMatch[1].padStart(2, "0");
    const mm = PL_MONTHS[plMatch[2]] ?? "01";
    return `${plMatch[3]}-${mm}-${dd}`;
  }

  return fallbackIso;
}

/**
 * Classifies a Polish or English business text block into the best CalcuPDF tile category.
 */
export function classifyTileCategory(text: string): KnowledgeTileCategory {
  const norm = stripDiacritics(text);
  if (/(dostaw|transport|kurier|wysylk|za km|\/km|palet|hds|lawet|dojazd|shipping|delivery)/.test(norm)) {
    return "dostawa";
  }
  if (/(promocj|pakiet|gratis|znizk|bestseller|ofert|promo|offer)/.test(norm)) {
    return "oferty";
  }
  if (/(cennik|cena|koszt|stawk|netto|brutto|oplata|prowizj|zl|pln|eur|pricing|price)/.test(norm)) {
    return "cennik";
  }
  if (/(produkcj|czas realizacji|dni roboczych|magazyn|montaz|wykonani|termin realiz|warsztat|production)/.test(norm)) {
    return "produkcja";
  }
  if (/(biuro|godziny otwarcia|godziny pracy|adres|telefon|kontakt|e-mail|email|salon|oddzi|office|hours)/.test(norm)) {
    return "biuro";
  }
  if (/(zwrot|reklamacj|gwarancj|regulamin|zasad|umow|zalicz|platnosc|ksef|faktur|policy|terms)/.test(norm)) {
    return "zasady";
  }
  return "inne";
}

function sanitizeExtractedTile(
  raw: { title?: unknown; category?: unknown; content?: unknown; validAsOf?: unknown },
  index: number,
  todayIso: string,
  nowIso: string
): AssistantKnowledgeTile | null {
  const title = sanitizePlainText(raw.title, 100);
  const content = sanitizePlainText(raw.content, MAX_KNOWLEDGE_TILE_CONTENT_CHARS);
  if (title.length < 2 || content.length < 8) return null;
  if (containsRawSecretPattern(title) || containsRawSecretPattern(content)) {
    return null;
  }
  const catRaw = sanitizePlainText(raw.category, 24).toLowerCase();
  const category: KnowledgeTileCategory = VALID_CATEGORIES.has(catRaw)
    ? (catRaw as KnowledgeTileCategory)
    : classifyTileCategory(`${title} ${content}`);
  const validRaw = sanitizePlainText(raw.validAsOf, 20);
  const validAsOf = /^\d{4}-\d{2}-\d{2}$/.test(validRaw)
    ? validRaw
    : detectDateFromText(`${title} ${content}`, todayIso);

  return {
    id: `tile_ai_${Date.now().toString(36)}_${index}`,
    title,
    category,
    content,
    validAsOf,
    active: true,
    updatedAt: nowIso,
  };
}

/**
 * Deterministic local parser that splits pasted notes, pricing tables, or extracted PDF text
 * into clean Knowledge Tiles whenever AI providers are unavailable or in offline unit tests.
 */
export function extractKnowledgeTilesDeterministically(
  rawText: string,
  options?: { sourceName?: string; todayIso?: string; maxTiles?: number }
): AssistantKnowledgeTile[] {
  const todayIso = options?.todayIso ?? new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();
  const maxTiles = Math.max(1, Math.min(options?.maxTiles ?? MAX_EXTRACTED_TILES, MAX_EXTRACTED_TILES));
  const cleaned = rawText.replace(/\r\n/g, "\n").trim().slice(0, MAX_TEXT_INPUT_CHARS);
  if (cleaned.length < 8) return [];

  // Split by double newlines or clear heading/section markers
  const blocks = cleaned
    .split(/\n{2,}|(?=^#{1,3}\s+)|(?=^(?:[A-ZŁŚĆŻŹÓŃ][A-ZŁŚĆŻŹÓŃ\s/&-]{3,40}):\s*$)/m)
    .map((b) => b.trim())
    .filter((b) => b.length >= 12);

  const finalBlocks = blocks.length > 0 ? blocks : [cleaned];
  const out: AssistantKnowledgeTile[] = [];
  const seenFingerprints = new Set<string>();

  for (let i = 0; i < finalBlocks.length && out.length < maxTiles; i++) {
    const block = finalBlocks[i];
    const lines = block
      .split("\n")
      .map((l) => l.replace(/^#+\s*/, "").trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    let title = "";
    let body = "";
    const firstLine = lines[0];
    if (lines.length > 1 && firstLine.length <= 75) {
      title = firstLine.replace(/:$/, "");
      body = lines.slice(1).join("\n");
    } else {
      const colonIdx = firstLine.indexOf(":");
      if (colonIdx >= 3 && colonIdx <= 55) {
        title = firstLine.slice(0, colonIdx).trim();
        body = block;
      } else {
        const cat = classifyTileCategory(block);
        const catLabel =
          KNOWLEDGE_TILE_CATEGORY_OPTIONS.find((c) => c.id === cat)?.label ?? "Wiedza firmowa";
        const basePrefix = options?.sourceName
          ? `${catLabel} - ${options.sourceName.replace(/\.[^.]+$/, "")}`
          : `${catLabel} #${out.length + 1}`;
        title = basePrefix.slice(0, 80);
        body = block;
      }
    }

    const tile = sanitizeExtractedTile(
      {
        title,
        category: classifyTileCategory(`${title} ${body}`),
        content: body,
        validAsOf: detectDateFromText(block, todayIso),
      },
      out.length,
      todayIso,
      nowIso
    );
    if (!tile) continue;
    const fp = `${tile.title.toLowerCase()}|${tile.content.slice(0, 60).toLowerCase()}`;
    if (seenFingerprints.has(fp)) continue;
    seenFingerprints.add(fp);
    out.push(tile);
  }

  return out;
}

function parseJsonTilesFromModelText(
  modelText: string,
  todayIso: string
): AssistantKnowledgeTile[] {
  const nowIso = new Date().toISOString();
  const stripped = modelText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const startBracket = stripped.indexOf("[");
  const endBracket = stripped.lastIndexOf("]");
  const startBrace = stripped.indexOf("{");
  const endBrace = stripped.lastIndexOf("}");

  let jsonCandidate = stripped;
  if (startBracket !== -1 && endBracket > startBracket && (startBrace === -1 || startBracket < startBrace)) {
    jsonCandidate = stripped.slice(startBracket, endBracket + 1);
  } else if (startBrace !== -1 && endBrace > startBrace) {
    jsonCandidate = stripped.slice(startBrace, endBrace + 1);
  }

  try {
    const parsed = JSON.parse(jsonCandidate) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { tiles?: unknown }).tiles)
        ? (parsed as { tiles: unknown[] }).tiles
        : [];

    const out: AssistantKnowledgeTile[] = [];
    for (let i = 0; i < list.length && out.length < MAX_EXTRACTED_TILES; i++) {
      const item = list[i];
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const tile = sanitizeExtractedTile(
        item as { title?: unknown; category?: unknown; content?: unknown; validAsOf?: unknown },
        out.length,
        todayIso,
        nowIso
      );
      if (tile) out.push(tile);
    }
    return out;
  } catch {
    return [];
  }
}

export interface ExtractKnowledgeTilesResult {
  tiles: AssistantKnowledgeTile[];
  source: "ai" | "local_parser";
  warning: string | null;
}

export async function extractKnowledgeTilesWithAi(params: {
  rawText: string;
  sourceName?: string;
  lang?: "pl" | "en";
  todayIso?: string;
  maxTiles?: number;
  envSources?: RuntimeEnvSources;
  fetchImpl?: typeof fetch;
}): Promise<ExtractKnowledgeTilesResult> {
  const todayIso = params.todayIso ?? new Date().toISOString().slice(0, 10);
  const maxTiles = Math.max(1, Math.min(params.maxTiles ?? 12, MAX_EXTRACTED_TILES));
  const boundedText = params.rawText.replace(/\r\n/g, "\n").trim().slice(0, MAX_TEXT_INPUT_CHARS);

  if (boundedText.length < 10) {
    return { tiles: [], source: "local_parser", warning: "Tekst jest zbyt krótki do analizy." };
  }

  const envSources: RuntimeEnvSources = params.envSources ?? {
    processEnv: process.env as Record<string, string | undefined>,
    cfEnv: null,
  };

  try {
    const { keys, bindingAvailability } = await buildEnvFallbackKeyRecords(envSources);
    if (keys.length > 0) {
      const plan = selectProviderKeyRoute(
        keys,
        bindingAvailability,
        getSharedQuotaStates(Date.now()),
        {
          preferredProvider: "gemini",
          model: "gemini-2.5-flash",
          environment: "production",
          allowSameProviderFallback: true,
          allowCrossProviderFallback: true,
          fallbackProviders: ["gemini", "groq", "openrouter"],
          maxAttempts: 3,
          nowMs: Date.now(),
        }
      );

      const systemInstruction = [
        "Jestes ekspertem porzadkujacym wiedze firmowa dla biznesowego Asystenta AI CalcuPDF.",
        "Zadanie: zamien ponizszy tekst uzytkownika (np. cennik, oferta, regulamin, opis firmy, PDF, e-mail) na uporzadkowana liste najwazniejszych kafelkow wiedzy (JSON).",
        "Zasady krytyczne:",
        `1. Zwroc WYLACZNIE poprawny JSON w formacie: {"tiles":[{"category":"cennik|dostawa|biuro|produkcja|oferty|zasady|inne","title":"Krotki konkretny tytul","content":"Konkretna tresc z dokladnymi cenami, stawkami, datami, terminami i warunkami","validAsOf":"YYYY-MM-DD"}]}`,
        `2. Utworz od 1 do maksymalnie ${maxTiles} kafelkow. Kazdy kafelek powinien obejmowac jeden logiczny temat (np. Cennik, Dostawa, Godziny biura, Warunki zwrotu).`,
        "3. ZACHOWAJ dokladne liczby, stawki, jednostki (np. 15 zl/km, 23% VAT, 7-10 dni) oraz daty. NIGDY nie wymyslaj faktow ani cen spoza tekstu.",
        `4. Jesli tekst nie podaje daty obowiazywania, wpisz validAsOf: "${todayIso}".`,
        "5. Uzywaj krotkiego lacznika ASCII '-' zamiast dlugich myslnikow.",
        "6. Pomin wszelkie tajne hasla, klucze API, numery PESEL i dane kart platniczych.",
        params.lang === "en"
          ? "7. Write titles and content in English."
          : "7. Pisz tytuly i tresci po polsku z poprawnymi polskimi znakami.",
      ].join("\n");

      const userPrompt = [
        params.sourceName ? `Zrodlo: ${params.sourceName}` : null,
        "TEKST DO WYCIAGNIECIA KAFELKOW WIEDZY:",
        boundedText.slice(0, 18_000),
      ]
        .filter(Boolean)
        .join("\n\n");

      for (const candidate of plan.candidates) {
        const secret = await resolveAllowlistedSecretHandle(
          candidate.key.provider,
          candidate.key.secretReference,
          envSources
        );
        if (!secret.ok || secret.kind !== "api_key") continue;
        const adapter = RUNTIME_PROVIDER_ADAPTERS[candidate.key.provider];
        if (!adapter) continue;

        let modelId =
          candidate.key.provider === "gemini"
            ? DEFAULT_GEMINI_FALLBACK_MODEL
            : resolveModelForCandidateProvider(candidate.key.provider, "gemini", "gemini-2.5-flash");

        let result = await adapter.generate({
          provider: candidate.key.provider,
          apiKey: secret.secretValue,
          model: modelId,
          systemInstruction,
          messages: [{ role: "user", content: userPrompt }],
          temperature: 0.15,
          maxOutputTokens: 2048,
          stream: false,
          timeoutMs: 20_000,
          fetchImpl: params.fetchImpl,
        });

        if (!result.ok && candidate.key.provider === "gemini" && result.httpStatus === 404) {
          modelId = "gemini-2.5-flash";
          result = await adapter.generate({
            provider: candidate.key.provider,
            apiKey: secret.secretValue,
            model: modelId,
            systemInstruction,
            messages: [{ role: "user", content: userPrompt }],
            temperature: 0.15,
            maxOutputTokens: 2048,
            stream: false,
            timeoutMs: 20_000,
            fetchImpl: params.fetchImpl,
          });
        }

        if (result.ok && result.text) {
          const parsedTiles = parseJsonTilesFromModelText(result.text, todayIso);
          if (parsedTiles.length > 0) {
            return {
              tiles: parsedTiles.slice(0, maxTiles),
              source: "ai",
              warning: null,
            };
          }
        }
      }
    }
  } catch {
    /* Fall through cleanly to deterministic local parser */
  }

  const fallbackTiles = extractKnowledgeTilesDeterministically(boundedText, {
    sourceName: params.sourceName,
    todayIso,
    maxTiles,
  });

  return {
    tiles: fallbackTiles,
    source: "local_parser",
    warning:
      fallbackTiles.length > 0
        ? "Użyto szybkiego podziału lokalnego (silnik AI chwilowo zajęty) - sprawdź wygenerowane kafelki przed zapisem."
        : "Nie udało się wydobyć czytelnych reguł z przesłanego materiału.",
  };
}

function detectFileTypeFromName(filename: string): SupportedKnowledgeFileType | null {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf" || ext === "docx" || ext === "txt" || ext === "md" || ext === "csv") {
    return ext;
  }
  return null;
}

function noIndexHeaders(requestId: string, extra?: Record<string, string>): Record<string, string> {
  return {
    ...apiSecurityHeaders(requestId),
    "X-Robots-Tag": "noindex, nofollow",
    "Cache-Control": "no-store, private, max-age=0",
    ...extra,
  };
}

export interface ExtractTilesHandlerDeps extends AdminAuthOptions {
  envSources?: RuntimeEnvSources;
  fetchImpl?: typeof fetch;
}

export async function handleExtractKnowledgeTilesPost(
  req: Request,
  deps?: ExtractTilesHandlerDeps
): Promise<Response> {
  const requestId = createRequestId();
  const nowMs = Date.now();

  const auth = await requireSignedInFirebaseUser(req, deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  if (!isTrustedAdminOrigin(req, deps?.env ?? (process.env as Record<string, string | undefined>))) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_ORIGIN", error: "Niedozwolone źródło żądania.", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }

  const ip = getTrustedCloudflareIp(req) ?? "unknown";
  const rl = checkRateLimit(
    `asst-extract-tiles:${auth.user.uid}:${ip}`,
    EXTRACT_RATE_LIMIT,
    EXTRACT_WINDOW_MS,
    nowMs
  );
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        error: "Zbyt wiele analiz bazy wiedzy w krótkim czasie. Odczekaj kilka minut.",
        requestId,
      },
      { status: 429, headers: noIndexHeaders(requestId, rateLimitHeaders(rl, EXTRACT_RATE_LIMIT, nowMs)) }
    );
  }

  let rawText = "";
  let sourceName = "";
  let lang: "pl" | "en" = "pl";
  let fileWarning: string | null = null;

  const contentType = (req.headers.get("content-type") || "").toLowerCase();

  if (contentType.includes("multipart/form-data")) {
    try {
      const formData = await req.formData();
      const fileEntry = formData.get("file");
      const langEntry = formData.get("lang");
      if (langEntry === "en") lang = "en";

      if (!(fileEntry instanceof File)) {
        return NextResponse.json(
          { ok: false, code: "MISSING_FILE", error: "Nie przesłano pliku do analizy.", requestId },
          { status: 400, headers: noIndexHeaders(requestId) }
        );
      }
      if (fileEntry.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          {
            ok: false,
            code: "FILE_TOO_LARGE",
            error: "Plik może mieć maksymalnie 4 MB.",
            requestId,
          },
          { status: 413, headers: noIndexHeaders(requestId) }
        );
      }

      const fileType = detectFileTypeFromName(fileEntry.name);
      if (!fileType) {
        return NextResponse.json(
          {
            ok: false,
            code: "UNSUPPORTED_FILE_TYPE",
            error: "Obsługiwane formaty to: PDF, DOCX, TXT, MD oraz CSV.",
            requestId,
          },
          { status: 400, headers: noIndexHeaders(requestId) }
        );
      }

      sourceName = sanitizePlainText(fileEntry.name, 120);
      const bytes = new Uint8Array(await fileEntry.arrayBuffer());
      const extracted = await extractKnowledgeDocument({ fileType, bytes });

      if (!extracted.ok || extracted.requiresOcr || extracted.fullText.trim().length < 10) {
        const ocrMsg = extracted.requiresOcr
          ? "Ten plik PDF jest skanem obrazu bez warstwy tekstowej. Wklej tekst ręcznie albo wgraj PDF z tekstem, DOCX, TXT lub CSV."
          : extracted.errorMessage || "Nie udało się odczytać tekstu z tego pliku.";
        return NextResponse.json(
          { ok: false, code: "EXTRACTION_FAILED", error: ocrMsg, requestId },
          { status: 422, headers: noIndexHeaders(requestId) }
        );
      }
      rawText = extracted.fullText;
      fileWarning = extracted.warning;
    } catch {
      return NextResponse.json(
        { ok: false, code: "UPLOAD_PARSE_ERROR", error: "Nie udało się odczytać przesłanego pliku.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
  } else if (isJsonContentType(req)) {
    const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 64 * 1024);
    if (!parsed.ok || !parsed.data || typeof parsed.data !== "object") {
      return NextResponse.json(
        { ok: false, code: "INVALID_BODY", error: "Nieprawidłowe dane wejściowe.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    rawText = typeof parsed.data.text === "string" ? parsed.data.text.trim() : "";
    sourceName = typeof parsed.data.sourceName === "string" ? sanitizePlainText(parsed.data.sourceName, 120) : "";
    if (parsed.data.lang === "en") lang = "en";
  } else {
    return NextResponse.json(
      { ok: false, code: "UNSUPPORTED_CONTENT_TYPE", error: "Obsługiwany jest JSON lub formularz z plikiem.", requestId },
      { status: 415, headers: noIndexHeaders(requestId) }
    );
  }

  if (rawText.length < 15) {
    return NextResponse.json(
      {
        ok: false,
        code: "TEXT_TOO_SHORT",
        error: "Wklej co najmniej 15 znaków tekstu (np. cennik, ofertę, zasady dostawy lub opis firmy).",
        requestId,
      },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const extraction = await extractKnowledgeTilesWithAi({
    rawText,
    sourceName: sourceName || undefined,
    lang,
    envSources: deps?.envSources,
    fetchImpl: deps?.fetchImpl,
  });

  logApiEvent("info", "/api/ai-assistants/knowledge/extract-tiles", requestId, "Knowledge tiles extracted", {
    uid: auth.user.uid.slice(0, 8),
    source: extraction.source,
    count: extraction.tiles.length,
  });

  return NextResponse.json(
    {
      ok: true,
      tiles: extraction.tiles,
      source: extraction.source,
      warning: extraction.warning || fileWarning || null,
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId, rateLimitHeaders(rl, EXTRACT_RATE_LIMIT, nowMs)) }
  );
}

export function handleExtractKnowledgeTilesMethodNotAllowed(): Response {
  return methodNotAllowedResponse(["POST"]);
}
