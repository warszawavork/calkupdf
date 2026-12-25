/**
 * Phase 18 AI Assistants Platform - Core TypeScript Contracts & Pure Helpers.
 *
 * Architectural boundaries:
 * - Zero live provider network calls in Phase 18.
 * - Zero API keys or secrets in client-accessible modules.
 * - Strict separation between real provider API limits vs local telemetry estimates.
 * - Single-free-assistant-per-UID enforcement contract for Firestore.
 */

export type AiProviderId =
  | "gemini"
  | "groq"
  | "openrouter"
  | "cloudflare-workers-ai";

export type AiProviderTier = "primary" | "fast_fallback" | "edge_fallback" | "router";

export interface AiProviderDescriptor {
  id: AiProviderId;
  displayName: string;
  tier: AiProviderTier;
  envSecretName: string;
  supportsStreaming: boolean;
  supportsSystemInstruction: boolean;
  supportsJsonMode: boolean;
  defaultTimeoutMs: number;
  maxRetries: number;
  notesPl: string;
}

export const AI_PROVIDER_CATALOG: readonly AiProviderDescriptor[] = [
  {
    id: "gemini",
    displayName: "Google Gemini API",
    tier: "primary",
    envSecretName: "GEMINI_API_KEY",
    supportsStreaming: true,
    supportsSystemInstruction: true,
    supportsJsonMode: true,
    defaultTimeoutMs: 25000,
    maxRetries: 1,
    notesPl:
      "Główny dostawca dla rozmów po polsku i instrukcji systemowych wysokiej jakości.",
  },
  {
    id: "groq",
    displayName: "Groq Cloud",
    tier: "fast_fallback",
    envSecretName: "GROQ_API_KEY",
    supportsStreaming: true,
    supportsSystemInstruction: true,
    supportsJsonMode: true,
    defaultTimeoutMs: 18000,
    maxRetries: 1,
    notesPl:
      "Bardzo niskie opóźnienie (fast inference) dla modeli otwartych jako zapasowy dostawca.",
  },
  {
    id: "cloudflare-workers-ai",
    displayName: "Cloudflare Workers AI",
    tier: "edge_fallback",
    envSecretName: "CLOUDFLARE_AI_API_TOKEN",
    supportsStreaming: true,
    supportsSystemInstruction: true,
    supportsJsonMode: false,
    defaultTimeoutMs: 20000,
    maxRetries: 1,
    notesPl:
      "Natywna integracja z infrastrukturą Cloudflare Workers i rozliczenie w Neurons.",
  },
  {
    id: "openrouter",
    displayName: "OpenRouter",
    tier: "router",
    envSecretName: "OPENROUTER_API_KEY",
    supportsStreaming: true,
    supportsSystemInstruction: true,
    supportsJsonMode: true,
    defaultTimeoutMs: 25000,
    maxRetries: 1,
    notesPl:
      "Jedna bramka wielomodelowa z możliwością przełączania modeli bez zmian w kodzie.",
  },
] as const;

export type AiNormalizedErrorCode =
  | "AUTH_REQUIRED"
  | "FORBIDDEN"
  | "PROVIDER_UNCONFIGURED"
  | "RATE_LIMITED"
  | "QUOTA_EXCEEDED"
  | "TIMEOUT"
  | "UPSTREAM_UNAVAILABLE"
  | "INVALID_REQUEST"
  | "CONTENT_BLOCKED"
  | "UNKNOWN";

export interface AiNormalizedError {
  code: AiNormalizedErrorCode;
  provider?: AiProviderId;
  retryable: boolean;
  httpStatus: number;
  message: string;
  retryAfterSeconds?: number;
}

export interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiGenerationRequest {
  assistantId: string;
  ownerUid: string;
  messages: AiChatMessage[];
  systemInstruction: string;
  preferredProvider: AiProviderId;
  fallbackChain?: AiProviderId[];
  model?: string;
  maxOutputTokens: number;
  temperature: number;
  timeoutMs: number;
  stream: boolean;
}

export interface AiTokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  measuredBy: "provider_response" | "estimated_fallback";
}

export interface AiGenerationResponse {
  provider: AiProviderId;
  model: string;
  text: string;
  finishReason: "stop" | "length" | "safety" | "error";
  latencyMs: number;
  usage: AiTokenUsage;
  usedFallback: boolean;
}

export interface AiStreamChunk {
  type: "delta" | "done" | "error";
  textDelta?: string;
  usage?: AiTokenUsage;
  error?: AiNormalizedError;
}

export interface AiProviderAdapter {
  readonly id: AiProviderId;
  isConfigured(): boolean;
  generate(req: AiGenerationRequest, signal?: AbortSignal): Promise<AiGenerationResponse>;
  stream(req: AiGenerationRequest, signal?: AbortSignal): AsyncIterable<AiStreamChunk>;
}

/**
 * Explicit separation of 4 limit layers so the Admin UI NEVER conflates
 * real provider API quotas with local application telemetry estimates.
 */
export type AiLimitScope =
  | "provider_api_limit"
  | "app_limit"
  | "user_limit"
  | "assistant_limit";

export type AiLimitMeasurementSource =
  | "provider_api"
  | "local_ledger_estimate"
  | "configured_policy";

export interface AiQuotaSnapshot {
  scope: AiLimitScope;
  source: AiLimitMeasurementSource;
  window: "minute" | "day" | "month";
  usedRequests: number;
  limitRequests: number | null;
  usedTokens: number;
  limitTokens: number | null;
  estimatedPercentUsed: number | null;
  isEstimate: boolean;
  asOfIso: string;
}

/**
 * Pure helper computing honest daily utilization percentage.
 * Returns null if no limit is defined or if limit <= 0, and always flags
 * whether the ratio is a local estimate rather than a live provider balance.
 */
export function computeQuotaUtilizationPercent(
  used: number,
  limit: number | null
): number | null {
  if (limit === null || !Number.isFinite(limit) || limit <= 0) return null;
  if (!Number.isFinite(used) || used < 0) return 0;
  return Math.min(100, Math.round((used / limit) * 1000) / 10);
}

export interface AiUsageLedgerRecord {
  id: string;
  dayUtc: string; // YYYY-MM-DD
  ownerUid: string;
  assistantId: string;
  provider: AiProviderId;
  model: string;
  status: "ok" | "error" | "rate_limited" | "timeout";
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  estimatedCostUsd: number | null;
  createdAtIso: string;
}

export type AssistantTone = "ekspercki" | "uprzejmy" | "konkretny" | "doradczy";
export type AssistantFormality = "formalny_pan_pani" | "polformalny" | "bezposredni_ty";
export type AssistantFallbackMode =
  | "uczciwe_przyznanie_i_kontakt"
  | "dopytanie_o_szczegoly"
  | "odeslanie_do_dokumentow";

export interface AssistantWizardDraft {
  // Step 1: Identity
  name: string;
  role: string;
  specialization: string;
  industry: string;
  // Step 2: Scope
  helpScope: string;
  typicalSituations: string[];
  frequentQuestions: string[];
  // Step 3: Audience & Voice
  targetAudience: string;
  language: "pl" | "en" | "pl_en";
  tone: AssistantTone;
  formality: AssistantFormality;
  // Step 4: Knowledge & Guardrails
  companySummary: string;
  productsAndServices: string;
  faqNotes: string;
  boundariesAndRestrictions: string[];
  // Step 5: Conversation Behavior
  welcomeMessage: string;
  starterQuestions: string[];
  fallbackMode: AssistantFallbackMode;
  fallbackContactHint: string;
}

/**
 * Firestore document contract (planned for future production rollout;
 * NOT written or deployed in Phase 18).
 */
export interface FirestoreAiAssistantDoc {
  id: string;
  ownerUid: string;
  status: "draft" | "active" | "paused" | "archived";
  plan: "free_single" | "pro";
  providerOverride: AiProviderId | null;
  maxOutputTokens: number;
  draft: AssistantWizardDraft;
  compiledSystemPromptVersion: number;
  createdAtIso: string;
  updatedAtIso: string;
}

/**
 * Enforces the atomic 1-free-assistant-per-UID rule using UID as document ID
 * in collection `ai_user_quotas/{uid}`.
 */
export interface FirestoreUserAssistantQuotaDoc {
  uid: string;
  plan: "free" | "admin" | "custom";
  maxAssistants: number; // 1 for free tier
  activeAssistantIds: string[];
  dailyMessageLimit: number;
  dailyTokenLimit: number;
  accessGrantedByAdminUid: string | null;
  updatedAtIso: string;
}

export interface AssistantPresetTemplate {
  id: string;
  labelPl: string;
  categoryPl: string;
  draft: AssistantWizardDraft;
}

export const AI_ASSISTANT_PREVIEW_PRESETS: readonly AssistantPresetTemplate[] = [
  {
    id: "luxury-auto-sales",
    labelPl: "Manager sprzedaży samochodów premium",
    categoryPl: "Motoryzacja i doradztwo B2C/B2B",
    draft: {
      name: "Doradca Salonu Premium",
      role: "Manager sprzedaży samochodów klasy premium",
      specialization:
        "Kwalifikacja potrzeb klienta, porównanie konfiguracji, finansowanie (leasing/najem) i umawianie jazd próbnych",
      industry: "Motoryzacja / Dealership Premium",
      helpScope:
        "Pomaga klientowi dobrać model, wersję napędu, wyposażenie oraz wstępny wariant finansowania, a następnie przekazuje kompletny brief do doradcy w salonie.",
      typicalSituations: [
        "Klient porównuje dwa modele lub wersje silnikowe (hybryda plug-in vs benzyna vs EV).",
        "Przedsiębiorca pyta o różnicę między leasingiem operacyjnym a najmem długoterminowym.",
        "Klient chce umówić jazdę próbną i poznać orientacyjny czas odbioru.",
      ],
      frequentQuestions: [
        "Jaka jest różnica w kosztach eksploatacji między wersją hybrydową a elektryczną?",
        "Jakie dokumenty są potrzebne do wstępnej decyzji leasingowej dla JDG lub spółki?",
        "Jak mogę umówić jazdę próbną wybranym modelem w tym tygodniu?",
      ],
      targetAudience: "Klienci indywidualni premium, właściciele firm JDG i fleet managerowie",
      language: "pl",
      tone: "doradczy",
      formality: "formalny_pan_pani",
      companySummary:
        "Autoryzowany salon samochodowy obsługujący klientów prywatnych i firmowych. Priorytetem jest rzetelne doradztwo bez nachalnej sprzedaży.",
      productsAndServices:
        "Samochody nowe i demonstracyjne, pakiety serwisowe, finansowanie leasingowe i najem, wycena auta w rozliczeniu.",
      faqNotes:
        "Jazdy próbne wymagają ważnego prawa jazdy kat. B. Ostateczną ofertę cenową i rabat potwierdza wyłącznie doradca handlowy na piśmie.",
      boundariesAndRestrictions: [
        "Nie obiecuj gwarantowanych rabatów ani dostępności konkretnego numeru VIN bez potwierdzenia w systemie salonu.",
        "Nie udzielaj wiążących porad podatkowych ani prawnych - kieruj klienta do doradcy finansowego lub księgowego.",
        "Nie zbieraj numerów PESEL ani danych kart płatniczych w oknie rozmowy.",
      ],
      welcomeMessage:
        "Dzień dobry. Pomogę Państwu porównać modele, wersje napędu i opcje finansowania oraz przygotować wizytę lub jazdę próbną w salonie. Od jakiego modelu lub budżetu zaczniemy?",
      starterQuestions: [
        "Pomóż mi porównać napęd hybrydowy i elektryczny przy przebiegu 25 tys. km rocznie",
        "Jak przygotować się do rozmowy o leasingu dla spółki z o.o.?",
        "Chcę umówić jazdę próbną - jakie informacje podać doradcy?",
      ],
      fallbackMode: "uczciwe_przyznanie_i_kontakt",
      fallbackContactHint:
        "W przypadku pytań o bieżący stan magazynowy lub indywidualny rabat poproś o telefon/e-mail w celu kontaktu doradcy.",
    },
  },
  {
    id: "accounting-office",
    labelPl: "Asystent biura rachunkowego B2B",
    categoryPl: "Księgowość, KSeF i obsługa klienta",
    draft: {
      name: "Asystent Obiegu Dokumentów",
      role: "Specjalista ds. obsługi klienta biura rachunkowego",
      specialization:
        "Checklista dokumentów miesięcznych, podstawowe pytania o KSeF, terminy przekazywania faktur i onboarding nowych firm",
      industry: "Księgowość i obsługa JDG / Sp. z o.o.",
      helpScope:
        "Prowadzi klientów biura przez poprawne przygotowanie paczki dokumentów, wyjaśnia różnice między typami faktur i zbiera pytania wymagające konsultacji z księgową.",
      typicalSituations: [
        "Klient nie wie, czy wysłaną proformę trzeba przekazać do księgowania.",
        "Nowy przedsiębiorca pyta, jakie dane umieścić na fakturze w walucie obcej lub przy zwolnieniu z VAT.",
        "Klient chce sprawdzić listę dokumentów wymaganych do zamknięcia miesiąca.",
      ],
      frequentQuestions: [
        "Do którego dnia miesiąca należy dostarczyć faktury kosztowe i wyciągi bankowe?",
        "Czym różni się faktura zaliczkowa od proformy w rozliczeniu VAT?",
        "Jakie dokumenty przekazać po zakupie samochodu w leasingu?",
      ],
      targetAudience: "Właściciele mikrofirm JDG, freelancerzy B2B oraz zarządy małych spółek",
      language: "pl",
      tone: "konkretny",
      formality: "formalny_pan_pani",
      companySummary:
        "Nowoczesne biuro rachunkowe obsługujące JDG (ryczałt, KPiR) oraz spółki z o.o. w pełnym obiegu elektronicznym.",
      productsAndServices:
        "Księgowość uproszczona i pełna, kadry i płace, wdrożenie obiegu faktur pod KSeF, wsparcie przy zakładaniu JDG.",
      faqNotes:
        "Dokumenty za poprzedni miesiąc przyjmujemy standardowo do 5. dnia roboczego kolejnego miesiąca. Proformy nie stanowią podstawy księgowania.",
      boundariesAndRestrictions: [
        "Nie wydawaj wiążących interpretacji podatkowych ani gwarancji wysokości podatku - każdą indywidualną sprawę przekaż opiekunowi księgowemu.",
        "Nie przyjmuj haseł do bankowości ani profili zaufanych w treści czatu.",
        "Zawsze wyraźnie rozróżniaj ogólne zasady porządkowe od indywidualnej porady doradcy podatkowego.",
      ],
      welcomeMessage:
        "Dzień dobry. Pomogę uporządkować dokumenty do księgowości, przypomnieć wymagane pola na fakturze lub przygotować pytania dla Państwa opiekuna księgowego. W czym mogę pomóc?",
      starterQuestions: [
        "Jakie dokumenty muszę przygotować do zamknięcia miesiąca?",
        "Czy fakturę proforma wysyłam do biura rachunkowego?",
        "Jak opisać fakturę korygującą przed przekazaniem do księgowej?",
      ],
      fallbackMode: "uczciwe_przyznanie_i_kontakt",
      fallbackContactHint:
        "Jeśli pytanie dotyczy indywidualnej stawki ryczałtu lub interpretacji skarbowej, poinformuj klienta o przekazaniu tematu do opiekuna księgowego.",
    },
  },
] as const;

export const FREE_USER_ASSISTANT_LIMIT = 1;
export const FREE_USER_DAILY_MESSAGE_LIMIT = 100;

export type AssistantPlanTier = "admin" | "invited_unlimited" | "free_25_daily";

export interface AiAccessStatusResponse {
  ok: boolean;
  access: "admin_preview" | "user_active" | "locked" | "unconfigured";
  accessStatus?: "not_granted" | "active" | "suspended" | "revoked";
  mode?: "preview" | "studio";
  planTier?: AssistantPlanTier;
  dailyMessageLimit?: number | null;
  uid?: string;
  isAdmin?: boolean;
  matchedBy?: "uid" | "email";
  entitlementConsumed?: boolean;
  hasAssistant?: boolean;
  firestoreRulesPending?: boolean;
  providersConfigured?: {
    gemini: boolean;
    groq: boolean;
    openrouter: boolean;
    cloudflareAi: boolean;
  };
  error?: string;
}

/**
 * Deterministically compiles a structured preview system instruction from
 * the 5-step wizard draft (pure client/server helper, zero network calls).
 */
export function buildPreviewSystemInstruction(draft: AssistantWizardDraft): string {
  const formalityMap: Record<AssistantFormality, string> = {
    formalny_pan_pani: "Zwracaj się uprzejmie w formie Pan/Pani.",
    polformalny: "Stosuj profesjonalny, przystępny ton półformalny.",
    bezposredni_ty: "Zwracaj się bezpośrednio w formie na Ty.",
  };

  const fallbackMap: Record<AssistantFallbackMode, string> = {
    uczciwe_przyznanie_i_kontakt:
      "Gdy brakuje danych w bazie wiedzy, przyznaj to wprost i zaproponuj kontakt z człowiekiem.",
    dopytanie_o_szczegoly:
      "Gdy pytanie jest niepełne, zadaj maksymalnie 2 konkretne pytania doprecyzowujące.",
    odeslanie_do_dokumentow:
      "Gdy sprawa wymaga weryfikacji formalnej, odeślij do dokumentacji lub właściwego specjalisty.",
  };

  const lines: string[] = [
    `ROLA: ${draft.name || "Asystent AI"} - ${draft.role || "Specjalista obsługi"}.`,
    `BRANŻA I SPECJALIZACJA: ${draft.industry || "Ogólna"} | ${draft.specialization || "Wsparcie informacyjne"}.`,
    `ZAKRES POMOCY: ${draft.helpScope || "Udzielanie rzetelnych odpowiedzi w zakresie działalności firmy."}`,
    `ODBIORCY I STYL: Odbiorcy: ${draft.targetAudience || "Klienci firmy"}. Język: ${draft.language.toUpperCase()}. Ton: ${draft.tone}. ${formalityMap[draft.formality]}`,
  ];

  if (draft.companySummary.trim()) {
    lines.push(`KONTEKST FIRMY: ${draft.companySummary.trim()}`);
  }
  if (draft.productsAndServices.trim()) {
    lines.push(`OFERTA / USŁUGI: ${draft.productsAndServices.trim()}`);
  }
  if (draft.faqNotes.trim()) {
    lines.push(`ZASADY I FAQ: ${draft.faqNotes.trim()}`);
  }

  const restrictions = draft.boundariesAndRestrictions
    .map((r) => r.trim())
    .filter(Boolean);
  if (restrictions.length > 0) {
    lines.push(
      `OGRANICZENIA BEZPIECZEŃSTWA:\n${restrictions.map((r) => `- ${r}`).join("\n")}`
    );
  }

  lines.push(
    `ZACHOWANIE FALLBACK: ${fallbackMap[draft.fallbackMode]}${
      draft.fallbackContactHint.trim() ? ` ${draft.fallbackContactHint.trim()}` : ""
    }`
  );

  return lines.join("\n\n");
}
