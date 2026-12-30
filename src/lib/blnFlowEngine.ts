import type { PreferredMailClient } from "./clientContactExtractor";
import type { OfferItem } from "@/types/offer";

/**
 * BLN FLOW - Lightweight Human-in-the-Loop AI Workflow Engine (Local-First)
 *
 * Pure deterministic helpers for:
 * - Starter workflow presets (1-click switching)
 * - Natural-language command parser (0 AI token cost)
 * - Cached data variables ({x} pills passed between steps)
 * - Execution trace timeline builder (plain-language audit trail)
 * - Local-First run history management (capped & sanitized)
 */

export type BlnFlowPresetId =
  | "quick_reply"
  | "quote_pdf"
  | "lead_qualify"
  | "custom";

export type BlnFlowBranchMode = "without_calculation" | "auto_conditional" | "with_calculation";

export type BlnFlowTone = "concise" | "friendly" | "formal";

export const BLN_FLOW_TONE_OPTIONS: readonly {
  id: BlnFlowTone;
  label: string;
  promptHint: string;
}[] = [
  {
    id: "concise",
    label: "Konkretnie",
    promptHint: "Odpowiedz krótko, rzeczowo i przejrzyście (bez zbędnych ozdobników).",
  },
  {
    id: "friendly",
    label: "Uprzejmie",
    promptHint: "Zachowaj ciepły, pomocny i naturalny ton doradcy klienta.",
  },
  {
    id: "formal",
    label: "Formalnie B2B",
    promptHint: "Zastosuj oficjalny, elegancki ton biznesowy B2B z pełną kulturą korespondencji.",
  },
];

export const BLN_FLOW_REFINE_ACTIONS: readonly {
  id: string;
  label: string;
  instruction: string;
}[] = [
  {
    id: "shorter",
    label: "Skróć o połowę",
    instruction: "Skróć powyższą odpowiedź o około połowę, zachowując wszystkie kluczowe liczby i konkrety.",
  },
  {
    id: "ask_date",
    label: "Dodaj pytanie o termin",
    instruction: "Dopisz na końcu uprzejme pytanie o preferowany termin realizacji lub rozmowy telefonicznej.",
  },
  {
    id: "more_formal",
    label: "Bardziej formalnie",
    instruction: "Przeredaguj powyższą odpowiedź na bardziej oficjalny i elegancki ton biznesowy.",
  },
];

export interface BlnFlowRouteResolution {
  useCalculation: boolean;
  reason: string;
  matchedTriggers: string[];
}

const CALC_TRIGGER_PATTERNS: readonly { label: string; rx: RegExp }[] = [
  { label: "wycena", rx: /\bwycen/i },
  { label: "koszt / cena", rx: /\b(koszt|cen[ayie]|cennik|ile\s+koszt)/i },
  { label: "metraż (m2)", rx: /\b\d+\s*(m2|m²|mkw|metr)/i },
  { label: "netto / brutto / VAT", rx: /\b(netto|brutto|vat|stawk)/i },
  { label: "kalkulacja / oferta", rx: /\b(kalkul|ofert|kosztorys|policz)/i },
];

/**
 * Deterministic conditional router for BLN FLOW (0 AI cost).
 * Lets the user run WITHOUT calculation, WITH calculation, or AUTO-branch based on client message.
 */
export function resolveBlnFlowRoute(
  incomingText: string,
  branchMode: BlnFlowBranchMode
): BlnFlowRouteResolution {
  if (branchMode === "without_calculation") {
    return {
      useCalculation: false,
      reason: "Tryb ręczny: pominięto Asystenta Kalkulacji (szybka odpowiedź).",
      matchedTriggers: [],
    };
  }
  if (branchMode === "with_calculation") {
    return {
      useCalculation: true,
      reason: "Tryb ręczny: podłączono Asystenta Kalkulacji do przepływu.",
      matchedTriggers: [],
    };
  }
  const normalized = normalizeAscii(incomingText);
  const matchedTriggers = CALC_TRIGGER_PATTERNS.filter((p) => p.rx.test(normalized)).map(
    (p) => p.label
  );
  if (matchedTriggers.length > 0) {
    return {
      useCalculation: true,
      reason: `Warunek JEŚLI spełniony (${matchedTriggers.slice(0, 2).join(", ")}) -> ścieżka Z Kalkulacją.`,
      matchedTriggers,
    };
  }
  return {
    useCalculation: false,
    reason: "Brak słów wycenowych -> ścieżka Bez kalkulacji (Szybka odpowiedź).",
    matchedTriggers: [],
  };
}

export const BLN_FLOW_CUSTOM_TEMPLATES_STORAGE_KEY = "calcupdf_bln_flow_custom_templates_v1";
export const BLN_FLOW_MAX_CUSTOM_TEMPLATES = 8;

export interface BlnFlowCustomTemplate {
  id: string;
  name: string;
  branchMode: BlnFlowBranchMode;
  includeOfferPdf: boolean;
  includeWhatsApp: boolean;
  requireHitlReview: boolean;
  mailClient: PreferredMailClient;
  subjectPrefix: string;
  createdAt: string;
}

export function sanitizeBlnFlowCustomTemplates(raw: unknown): BlnFlowCustomTemplate[] {
  if (!Array.isArray(raw)) return [];
  const out: BlnFlowCustomTemplate[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Partial<BlnFlowCustomTemplate>;
    if (typeof rec.id !== "string" || typeof rec.name !== "string" || !rec.name.trim()) continue;
    const mode: BlnFlowBranchMode =
      rec.branchMode === "with_calculation" ||
      rec.branchMode === "without_calculation" ||
      rec.branchMode === "auto_conditional"
        ? rec.branchMode
        : "auto_conditional";
    const mail: PreferredMailClient =
      rec.mailClient === "gmail" ||
      rec.mailClient === "outlook_live" ||
      rec.mailClient === "outlook_office" ||
      rec.mailClient === "mailto"
        ? rec.mailClient
        : "gmail";
    out.push({
      id: rec.id.slice(0, 64),
      name: rec.name.trim().slice(0, 48),
      branchMode: mode,
      includeOfferPdf: Boolean(rec.includeOfferPdf),
      includeWhatsApp: Boolean(rec.includeWhatsApp),
      requireHitlReview: rec.requireHitlReview !== false,
      mailClient: mail,
      subjectPrefix: typeof rec.subjectPrefix === "string" ? rec.subjectPrefix.slice(0, 80) : "",
      createdAt: typeof rec.createdAt === "string" ? rec.createdAt : new Date().toISOString(),
    });
    if (out.length >= BLN_FLOW_MAX_CUSTOM_TEMPLATES) break;
  }
  return out;
}

export type BlnFlowStepStatus = "idle" | "running" | "waiting_review" | "done" | "error";

export type BlnFlowInspectorTab = "output" | "trace" | "variables";

export interface BlnFlowPreset {
  id: Exclude<BlnFlowPresetId, "custom">;
  name: string;
  badge: string;
  description: string;
  commandExample: string;
  preferCalcBot: boolean;
  includeOfferPdf: boolean;
  includeWhatsApp: boolean;
  requireHitlReview: boolean;
  defaultSubjectPrefix: string;
  sampleMessage: string;
}

export const BLN_FLOW_PRESETS: readonly BlnFlowPreset[] = [
  {
    id: "quote_pdf",
    name: "Wycena i Oferta PDF",
    badge: "Bestseller",
    description: "Wyciąga dane klienta, liczy pozycje z bazy wiedzy i szykuje maila z przypomnieniem o PDF.",
    commandExample: "Policz wycenę z cennika, włącz ofertę PDF i otwórz Gmail",
    preferCalcBot: true,
    includeOfferPdf: true,
    includeWhatsApp: true,
    requireHitlReview: true,
    defaultSubjectPrefix: "Wycena i oferta",
    sampleMessage:
      "Dzień dobry, jestem Marek Nowak. Interesuje mnie wycena domu 70m2 w Piasecznie. Proszę o odpowiedź i ofertę PDF. Mój tel: 533 950 185, e-mail: marek.nowak@firma.pl",
  },
  {
    id: "quick_reply",
    name: "Szybka Odpowiedź",
    badge: "1 klik",
    description: "Ekspresowa odpowiedź po imieniu według Twojego skryptu prosto na WhatsApp i e-mail.",
    commandExample: "Przygotuj szybką odpowiedź klienta i wyślij przez WhatsApp",
    preferCalcBot: false,
    includeOfferPdf: false,
    includeWhatsApp: true,
    requireHitlReview: true,
    defaultSubjectPrefix: "Odpowiedź na zapytanie",
    sampleMessage:
      "Witam, tu Anna Kowalska. Czy macie wolne terminy na montaż w przyszłym miesiącu? Oddzwonić można pod 601 222 333, anna@kowalska.pl",
  },
  {
    id: "lead_qualify",
    name: "Kwalifikacja z OLX / Mail",
    badge: "Nowy lead",
    description: "Analizuje krótkie zapytanie i dopytuje o brakujące parametry przed przygotowaniem oferty.",
    commandExample: "Sprawdź brakujące dane klienta, włącz ofertę PDF i otwórz Outlook",
    preferCalcBot: false,
    includeOfferPdf: true,
    includeWhatsApp: true,
    requireHitlReview: true,
    defaultSubjectPrefix: "Doprecyzowanie szczegółów zapytania",
    sampleMessage:
      "Hej, ile kosztuje realizacja? Potrzebuję czegoś pod klucz w okolicach Warszawy. Pozdrawiam, Tomek 505 404 303",
  },
];

export const BLN_FLOW_QUICK_COMMANDS: readonly { label: string; command: string }[] = [
  { label: "Wycena + Oferta PDF", command: "Policz wycenę z cennika, włącz ofertę PDF i otwórz Gmail" },
  { label: "Szybka odp. WhatsApp", command: "Odpowiedz klientowi na WhatsApp bez PDF" },
  { label: "Kwalifikacja + Outlook", command: "Odpowiedź kwalifikująca, oferta PDF i Outlook" },
  { label: "Wycena + Outlook 365", command: "Kalkulacja kosztów, oferta PDF i Outlook 365" },
];

export interface BlnFlowConfigSnapshot {
  preferCalcBot: boolean;
  includeOfferPdf: boolean;
  includeWhatsApp: boolean;
  requireHitlReview: boolean;
  mailClient: PreferredMailClient;
}

export interface BlnFlowCommandResult {
  next: Partial<BlnFlowConfigSnapshot>;
  summaryChanges: string[];
  matchedPresetId: BlnFlowPresetId | null;
}

function normalizeAscii(input: string): string {
  return (input ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Deterministic 1-sentence intent parser for BLN FLOW.
 * Zero API tokens consumed - runs instantly in the browser.
 */
export function parseBlnFlowNaturalCommand(
  rawCommand: string,
  current: BlnFlowConfigSnapshot
): BlnFlowCommandResult {
  const raw = (rawCommand ?? "").trim();
  if (!raw) {
    return { next: {}, summaryChanges: [], matchedPresetId: null };
  }
  const low = normalizeAscii(raw);
  const next: Partial<BlnFlowConfigSnapshot> = {};
  const changes: string[] = [];
  let matchedPresetId: BlnFlowPresetId | null = null;

  if (/kalkul|wycen|policz|cennik|koszt|netto|brutto/.test(low)) {
    next.preferCalcBot = true;
    changes.push("Tryb: Asystent Kalkulacji");
    matchedPresetId = "quote_pdf";
  } else if (/kwalifik|brakujac|dopyt|olx|lead/.test(low)) {
    next.preferCalcBot = false;
    changes.push("Tryb: Kwalifikacja klienta");
    matchedPresetId = "lead_qualify";
  } else if (/odpowiedz|kontakt|skrypt|klient/.test(low)) {
    next.preferCalcBot = false;
    changes.push("Tryb: Asystent Odpowiedzi");
    matchedPresetId = "quick_reply";
  }

  if (/outlook\s*365|firmow/.test(low)) {
    next.mailClient = "outlook_office";
    changes.push("Poczta: Outlook 365");
  } else if (/outlook/.test(low)) {
    next.mailClient = "outlook_live";
    changes.push("Poczta: Outlook.com");
  } else if (/gmail/.test(low)) {
    next.mailClient = "gmail";
    changes.push("Poczta: Gmail");
  } else if (/mailto|systemow/.test(low)) {
    next.mailClient = "mailto";
    changes.push("Poczta: Domyślna");
  }

  if (/bez\s+pdf|pomin\s+pdf|bez\s+ofert/.test(low)) {
    next.includeOfferPdf = false;
    changes.push("Oferta PDF: Wyłączona");
  } else if (/pdf|ofert/.test(low)) {
    next.includeOfferPdf = true;
    changes.push("Oferta PDF: Włączona");
  }

  if (/bez\s+wa\b|bez\s+whatsapp|pomin\s+whatsapp/.test(low)) {
    next.includeWhatsApp = false;
    changes.push("WhatsApp: Wyłączony");
  } else if (/whatsapp|\bwa\b/.test(low)) {
    next.includeWhatsApp = true;
    changes.push("WhatsApp: Włączony");
  }

  if (/bez\s+akcept|automat/.test(low)) {
    next.requireHitlReview = false;
    changes.push("Przystanek HITL: Podgląd bezpośredni");
  } else if (/akcept|sprawdz|zatwierdz|reczn|hitl/.test(low)) {
    next.requireHitlReview = true;
    changes.push("Przystanek HITL: Aktywny");
  }

  // Avoid claiming redundant toggle if nothing changed
  const meaningful =
    changes.length > 0 ||
    Object.keys(next).some((k) => {
      const key = k as keyof BlnFlowConfigSnapshot;
      return next[key] !== current[key];
    });

  return {
    next,
    summaryChanges: meaningful ? changes : [],
    matchedPresetId,
  };
}

export interface BlnFlowVariablePill {
  token: string;
  label: string;
  value: string;
  sourceStep: string;
  filled: boolean;
}

export function buildBlnFlowVariables(params: {
  name: string;
  phone: string;
  email: string;
  subject: string;
  botName: string;
  mailClientLabel: string;
  knowledgeCountLabel: string;
  includeOfferPdf: boolean;
  includeWhatsApp: boolean;
}): BlnFlowVariablePill[] {
  const clean = (v: string) => (v ?? "").trim();
  return [
    {
      token: "{{imie}}",
      label: "Imię klienta",
      value: clean(params.name) || "Brak (uzupełnij)",
      sourceStep: "Krok 2",
      filled: clean(params.name).length > 0,
    },
    {
      token: "{{telefon}}",
      label: "Telefon / WA",
      value: clean(params.phone) || "Brak (opcjonalne)",
      sourceStep: "Krok 2",
      filled: clean(params.phone).length > 0,
    },
    {
      token: "{{email}}",
      label: "E-mail klienta",
      value: clean(params.email) || "Brak (opcjonalne)",
      sourceStep: "Krok 2",
      filled: clean(params.email).length > 0,
    },
    {
      token: "{{wiedza}}",
      label: "Aktywne źródła",
      value: clean(params.knowledgeCountLabel) || "0 reguł",
      sourceStep: "Krok 3",
      filled: true,
    },
    {
      token: "{{bot}}",
      label: "Wybrany bot AI",
      value: clean(params.botName) || "Asystent AI",
      sourceStep: "Krok 4",
      filled: clean(params.botName).length > 0,
    },
    {
      token: "{{temat}}",
      label: "Temat e-mail",
      value: clean(params.subject) || "Odpowiedź na zapytanie",
      sourceStep: "Krok 6",
      filled: clean(params.subject).length > 0,
    },
    {
      token: "{{kanaly}}",
      label: "Kanały wyjścia",
      value: [
        params.mailClientLabel,
        params.includeWhatsApp ? "WhatsApp" : "",
        params.includeOfferPdf ? "Oferta PDF" : "",
      ]
        .filter(Boolean)
        .join(" · "),
      sourceStep: "Krok 6",
      filled: true,
    },
  ];
}

export interface BlnFlowTraceItem {
  step: number;
  title: string;
  detail: string;
  status: BlnFlowStepStatus;
  costTag: string;
  durationLabel?: string;
}

export function buildBlnFlowTrace(params: {
  stepStatuses: Record<number, BlnFlowStepStatus>;
  detectedFieldsCount: number;
  knowledgeSummary: string;
  botName: string;
  requireHitlReview: boolean;
  hitlApproved: boolean;
  generationMs: number | null;
  mailClientLabel: string;
  includeWhatsApp: boolean;
  includeOfferPdf: boolean;
}): BlnFlowTraceItem[] {
  const genDuration =
    params.generationMs !== null && params.generationMs > 0
      ? `${(params.generationMs / 1000).toFixed(1)} s`
      : undefined;

  return [
    {
      step: 1,
      title: "Wczytano wiadomość klienta",
      detail: "Treść gotowa do analizy lokalnej na tym urządzeniu.",
      status: params.stepStatuses[1] ?? "idle",
      costTag: "0 AI",
    },
    {
      step: 2,
      title: "Lokalny ekstraktor danych",
      detail:
        params.detectedFieldsCount > 0
          ? `Rozpoznano ${params.detectedFieldsCount}/3 pól kontaktu (imię / telefon / e-mail).`
          : "Nie znaleziono danych kontaktowych w treści - możesz wpisać je ręcznie.",
      status: params.stepStatuses[2] ?? "idle",
      costTag: "0 AI",
    },
    {
      step: 3,
      title: "Dopasowanie Bazy Wiedzy P1-P3",
      detail: params.knowledgeSummary,
      status: params.stepStatuses[3] ?? "idle",
      costTag: "RAG",
    },
    {
      step: 4,
      title: `Wygenerowanie szkicu (${params.botName})`,
      detail:
        params.stepStatuses[4] === "done"
          ? "Szkic sformatowany i oczyszczony z artefaktów technicznych."
          : params.stepStatuses[4] === "running"
            ? "Trwa przygotowanie odpowiedzi na podstawie Twoich reguł..."
            : params.stepStatuses[4] === "error"
              ? "Nie udało się utworzyć szkicu. Sprawdź połączenie i spróbuj ponownie."
              : "Czeka na kliknięcie przycisku Uruchom BLN FLOW.",
      status: params.stepStatuses[4] ?? "idle",
      costTag: "1 zapytanie AI",
      durationLabel: genDuration,
    },
    {
      step: 5,
      title: "Przystanek kontroli człowieka (HITL)",
      detail: !params.requireHitlReview
        ? "Tryb szybki - szkic od razu dostępny do wysyłki."
        : params.hitlApproved
          ? "Zatwierdziłeś treść szkicu - kanały wysyłki odblokowane."
          : params.stepStatuses[5] === "waiting_review"
            ? "Sprawdź lub edytuj odpowiedź, a następnie kliknij Zatwierdź i odblokuj wysyłkę."
            : "Ochrona przed pomyłką: zawsze możesz poprawić tekst przed wysyłką.",
      status: params.stepStatuses[5] ?? "idle",
      costTag: "Twoja decyzja",
    },
    {
      step: 6,
      title: "Wysyłka jednym kliknięciem",
      detail: [
        params.mailClientLabel,
        params.includeWhatsApp ? "WhatsApp" : "",
        params.includeOfferPdf ? "Skrót do Oferty PDF" : "",
      ]
        .filter(Boolean)
        .join(" · "),
      status: params.stepStatuses[6] ?? "idle",
      costTag: "0 AI",
    },
  ];
}

export const BLN_FLOW_HISTORY_STORAGE_KEY = "calcupdf_bln_flow_history_v1";
export const BLN_FLOW_MAX_HISTORY = 8;

export interface BlnFlowHistoryEntry {
  id: string;
  createdAt: string;
  presetName: string;
  clientName: string;
  botName: string;
  incomingText: string;
  draftReply: string;
  phone: string;
  email: string;
  subject: string;
  durationMs: number | null;
}

export function sanitizeBlnFlowHistory(raw: unknown): BlnFlowHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: BlnFlowHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Partial<BlnFlowHistoryEntry>;
    if (typeof rec.id !== "string" || typeof rec.draftReply !== "string") continue;
    out.push({
      id: rec.id.slice(0, 64),
      createdAt: typeof rec.createdAt === "string" ? rec.createdAt : new Date().toISOString(),
      presetName: typeof rec.presetName === "string" ? rec.presetName.slice(0, 60) : "BLN FLOW",
      clientName: typeof rec.clientName === "string" ? rec.clientName.slice(0, 48) : "",
      botName: typeof rec.botName === "string" ? rec.botName.slice(0, 48) : "Asystent AI",
      incomingText: typeof rec.incomingText === "string" ? rec.incomingText.slice(0, 2000) : "",
      draftReply: rec.draftReply.slice(0, 4000),
      phone: typeof rec.phone === "string" ? rec.phone.slice(0, 32) : "",
      email: typeof rec.email === "string" ? rec.email.slice(0, 120) : "",
      subject: typeof rec.subject === "string" ? rec.subject.slice(0, 160) : "",
      durationMs: typeof rec.durationMs === "number" && Number.isFinite(rec.durationMs) ? rec.durationMs : null,
    });
    if (out.length >= BLN_FLOW_MAX_HISTORY) break;
  }
  return out;
}

export function appendBlnFlowHistory(
  existing: BlnFlowHistoryEntry[],
  entry: Omit<BlnFlowHistoryEntry, "id" | "createdAt">
): BlnFlowHistoryEntry[] {
  const nextItem: BlnFlowHistoryEntry = {
    ...entry,
    id: `bln_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  return sanitizeBlnFlowHistory([nextItem, ...existing]);
}

export function formatFlowRunTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

const SUMMARY_LINE_RX =
  /^(razem|lacznie|łącznie|suma|podsumowanie|do zaplaty|do zapłaty|razem netto|razem brutto|kwota vat|podatek vat|vat\s+\d+%)/i;

function parsePolishMoney(raw: string): number {
  const cleaned = (raw ?? "")
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, "")
    .replace(",", ".");
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 0;
}

/**
 * Deterministic Offer Item Extractor for BLN FLOW (Agent Ofertowy):
 * Extracts structured OfferItem[] from AI pricing replies (bulleted lists,
 * numbered lists, or Markdown tables) with 0 extra AI cost, skipping summary/total rows.
 */
export function extractOfferItemsFromAiReply(replyText: string): OfferItem[] {
  const lines = (replyText ?? "").replace(/\r\n/g, "\n").split("\n");
  const items: OfferItem[] = [];
  const seenTitles = new Set<string>();

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line || line.length < 5) continue;
    // Skip markdown table separator rows
    if (/^\|?[\s:-]+\|[\s|:-]+$/.test(line)) continue;

    // Strip leading bullets / numbering / bold markers
    line = line
      .replace(/^[-*•]\s+/, "")
      .replace(/^\d+[.)]\s+/, "")
      .replace(/\*\*/g, "")
      .replace(/__/g, "")
      .trim();

    if (!line || SUMMARY_LINE_RX.test(line)) continue;

    // Case A: Markdown table row `| Nazwa | Ilość | Cena netto | VAT |`
    if (line.startsWith("|") && line.endsWith("|")) {
      const cols = line
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim())
        .filter(Boolean);
      if (cols.length >= 2) {
        const title = cols[0];
        if (!title || /^(lp\.?|pozycja|nazwa|usługa|produkt)$/i.test(title) || SUMMARY_LINE_RX.test(title)) {
          continue;
        }
        const priceCol = cols.find((c, idx) => idx > 0 && /\d[\d\s.,]*\s*(zł|zl|pln)/i.test(c));
        const priceMatch = priceCol?.match(/(\d[\d\s]*(?:[.,]\d{1,2})?)\s*(?:zł|zl|pln)/i);
        const amount = priceMatch ? parsePolishMoney(priceMatch[1]) : 0;
        if (amount > 0) {
          const vatCol = cols.find((c) => /\b(23|8|5|0)\s*%/.test(c));
          const vatMatch = vatCol?.match(/\b(23|8|5|0)\s*%/);
          const vatRate = vatMatch ? Number(vatMatch[1]) : 23;
          const key = title.toLowerCase();
          if (!seenTitles.has(key)) {
            seenTitles.add(key);
            items.push({
              id: `bln_item_${items.length + 1}`,
              title: title.slice(0, 120),
              description: "Pozycja przeniesiona z BLN FLOW",
              quantity: 1,
              unit: "szt.",
              netPrice: amount,
              vatRate,
            });
          }
        }
      }
      continue;
    }

    // Case B: Line with currency amount (e.g. "Montaż podstawowy: 2 000 zł netto (VAT 23%)")
    const moneyMatches = [
      ...line.matchAll(
        /(\d[\d\s\u00A0]*(?:[.,]\d{1,2})?)\s*(?:zł|zl|pln)(?![A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż])/gi
      ),
    ];
    if (moneyMatches.length === 0) continue;

    // Prefer the first amount labeled "netto", otherwise the first amount on the line
    const nettoMatch = line.match(
      /(\d[\d\s\u00A0]*(?:[.,]\d{1,2})?)\s*(?:zł|zl|pln)\s*netto/i
    );
    const chosenAmount = nettoMatch
      ? parsePolishMoney(nettoMatch[1])
      : parsePolishMoney(moneyMatches[0][1]);
    if (chosenAmount <= 0) continue;

    // Extract title before the first separator or before the price
    const priceIdx = line.indexOf(moneyMatches[0][0]);
    let title = (priceIdx > 0 ? line.slice(0, priceIdx) : line)
      .replace(/[:\-=\u2013\u2014\s]+$/, "")
      .replace(/\(\s*$/, "")
      .trim();

    if (title.length < 3 || SUMMARY_LINE_RX.test(title)) continue;

    const vatMatch = line.match(/\b(?:vat\s*)?(23|8|5|0)\s*%/i);
    const vatRate = vatMatch ? Number(vatMatch[1]) : 23;

    const key = title.toLowerCase();
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);

    items.push({
      id: `bln_item_${items.length + 1}`,
      title: title.slice(0, 120),
      description: "Pozycja wygenerowana przez Agenta Ofertowego (BLN FLOW)",
      quantity: 1,
      unit: "szt.",
      netPrice: chosenAmount,
      vatRate,
    });

    if (items.length >= 20) break;
  }

  return items;
}
