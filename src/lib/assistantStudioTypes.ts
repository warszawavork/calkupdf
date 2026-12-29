/**
 * Phase 20 Assistant Studio - Core Schema, Presets, Sanitization & Strict Validation.
 *
 * Security invariants:
 * - Zero raw API keys, secret aliases, or custom endpoints in assistant profiles.
 * - Zero privilege escalation fields (`isAdmin`, `ownerUid`, `hasAssistantAccess`, `plan`, `role`, `entitlement`).
 * - Strict bounded lengths, enum allowlists, and FAQ caps enforced identically on client & server.
 * - Public model preference (for Phase 21) validated strictly against Phase 19 AI_MODEL_CATALOG.
 * - All visible text uses ASCII `-` (zero U+2013/U+2014).
 */

import {
  AI_MODEL_CATALOG,
  type ManagedAiProviderId,
} from "./aiProviderRegistry";
import {
  assertNoSecretFields,
  containsRawSecretPattern,
} from "./aiProviderManagerTypes";

export const ASSISTANT_SCHEMA_VERSION = 1;
export const MAX_ASSISTANT_PAYLOAD_BYTES = 256 * 1024;
export const MAX_FAQ_ITEMS = 20;
export const MAX_KNOWLEDGE_TILES = 200;
export const MAX_KNOWLEDGE_TILE_CONTENT_CHARS = 1600;
export const MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT = 30;
export const MAX_TEAM_BOTS = 3;
export const MAX_LOGIC_RULES = 30;

export type KnowledgeTilePriority = 1 | 2 | 3;

export type LogicRuleActionType =
  | "prioritize_category"
  | "ask_missing_details"
  | "escalate_to_human"
  | "append_note_or_link";

export interface AssistantLogicRule {
  id: string;
  name: string;
  /** Comma-separated keywords/phrases that trigger this rule (e.g. "cena, wycena, koszt") */
  triggerKeywords: string;
  actionType: LogicRuleActionType;
  /** Action payload (category name, questions to ask, escalation instruction, or note/link) */
  actionValue: string;
  scope: KnowledgeRuleScope;
  assignedBotIds?: string[];
  active: boolean;
  updatedAt: string;
}

export const LOGIC_RULE_ACTION_OPTIONS: readonly {
  id: LogicRuleActionType;
  label: string;
  placeholder: string;
}[] = [
  {
    id: "prioritize_category",
    label: "Użyj priorytetowo kategorii wiedzy",
    placeholder: "Np. Cennik i Dostawa (sprawdź najnowsze stawki przed odpowiedzią)",
  },
  {
    id: "ask_missing_details",
    label: "Zawsze dopytaj o brakujące dane",
    placeholder: "Np. Metraż, miejscowość realizacji i wybrany standard wykończenia",
  },
  {
    id: "escalate_to_human",
    label: "Przekaż do doradcy / kontaktu bezpośredniego",
    placeholder: "Np. Podaj numer telefonu do opiekuna i zaproponuj rozmowę telefoniczną",
  },
  {
    id: "append_note_or_link",
    label: "Dołącz stałą informację lub link",
    placeholder: "Np. Zawsze dołącz link do aktualnego katalogu modeli i informację o gwarancji",
  },
];

export const LOGIC_RULE_TEMPLATES: readonly {
  name: string;
  triggerKeywords: string;
  actionType: LogicRuleActionType;
  actionValue: string;
}[] = [
  {
    name: "Pytanie o cenę lub wycenę",
    triggerKeywords: "cena, wycena, koszt, ile kosztuje, cennik, oferta",
    actionType: "ask_missing_details",
    actionValue:
      "Najpierw sprawdź kafelki kategorii Cennik (priorytet P1). Jeśli brakuje danych, dopytaj o metraż/model, lokalizację i termin realizacji.",
  },
  {
    name: "Sprawa pilna lub reklamacja",
    triggerKeywords: "reklamacja, zwrot, pilne, błąd, usterka, uszkodzenie",
    actionType: "escalate_to_human",
    actionValue:
      "Przeproś za niedogodność, nie obiecuj samodzielnie zwrotów i poproś o numer zamówienia oraz kontakt telefoniczny dla opiekuna.",
  },
  {
    name: "Pytanie o katalog lub warianty",
    triggerKeywords: "katalog, modele, wymiary, rzut, warianty, porównanie",
    actionType: "append_note_or_link",
    actionValue:
      "Przedstaw krótko dopasowane modele z bazy wiedzy i zaproponuj przesłanie pełnej karty katalogowej na WhatsApp lub e-mail.",
  },
];

export type AssistantVoicePerspective = "company" | "advisor";
export type AssistantTeamBotRolePreset =
  | "first_contact"
  | "calculation_assistant"
  | "rules_specialist"
  | "full_expert"
  | "custom";
export type KnowledgeRuleScope = "all" | "specific";

export interface AssistantReplyScript {
  enabled: boolean;
  /** Template greeting with optional {imie} placeholder, e.g. "Dzien dobry Panie/Pani {imie}," */
  greetingTemplate: string;
  /** Instruction on how to present matching models/options from knowledge base */
  valuePitchHint: string;
  /** Ordered list of qualifying details the bot should ask for ONLY if missing in client's message */
  qualifyingQuestions: string[];
  /** Closing call-to-action inviting client to share details for an individual offer */
  offerCtaText: string;
  /** Ready-to-send company or advisor signature */
  signature: string;
}

export const DEFAULT_FIRST_REPLY_SCRIPT: Readonly<AssistantReplyScript> = {
  enabled: true,
  greetingTemplate: "Dzien dobry Panie/Pani {imie},",
  valuePitchHint:
    "Krotko odnies sie do pytania klienta i dopasuj najlepsze modele, pakiety lub rozwiazania z naszej bazy wiedzy.",
  qualifyingQuestions: [
    "Jaki model, metraz lub zakres uslugi Pana/Pania interesuje?",
    "W jakiej miejscowosci (lokalizacji) planowana jest realizacja lub dostawa?",
    "Jaki jest planowany termin realizacji?",
  ],
  offerCtaText:
    "Aby przygotowac dla Pana/Pani dokladna, indywidualna oferte, prosze o podanie powyzszych szczegolow.",
  signature: "Pozdrawiamy serdecznie,\nZespol obslugi klienta",
};

export interface AssistantTeamBot {
  id: string;
  name: string;
  rolePreset: AssistantTeamBotRolePreset;
  voicePerspective: AssistantVoicePerspective;
  roleSubtitle: string;
  instructions: string;
  greeting: string;
  avatarTone: AssistantAvatarTone;
  active: boolean;
  /** Optional step-by-step first-reply script for client correspondence */
  replyScript?: AssistantReplyScript;
  updatedAt: string;
}

export const TEAM_BOT_ROLE_PRESETS: readonly {
  id: AssistantTeamBotRolePreset;
  label: string;
  shortLabel: string;
  defaultName: string;
  defaultSubtitle: string;
  defaultPerspective: AssistantVoicePerspective;
  defaultInstructions: string;
  defaultGreeting: string;
  avatarTone: AssistantAvatarTone;
}[] = [
  {
    id: "first_contact",
    label: "Asystent Odpowiedzi (1. kontakt i skrypt)",
    shortLabel: "Odpowiedzi",
    defaultName: "Asystent Odpowiedzi",
    defaultSubtitle: "Szybka 1. odpowiedz klientowi wg skryptu, WhatsApp i e-mail",
    defaultPerspective: "company",
    defaultInstructions:
      "Odpowiadasz na zapytania klientow wg skryptu firmy. Uprzejmie witasz po imieniu, dopasowujesz modele z bazy wiedzy, zbierasz brakujace dane i zapraszasz do indywidualnej oferty.",
    defaultGreeting:
      "Dzien dobry! Dziekujemy za kontakt z nasza firma. Prosze napisac, w czym mozemy pomoc - chetnie przygotujemy dopasowana odpowiedz.",
    avatarTone: "amber",
  },
  {
    id: "calculation_assistant",
    label: "Asystent Kalkulacji i Wycen (cenniki + dokumenty)",
    shortLabel: "Kalkulacje",
    defaultName: "Asystent Kalkulacji",
    defaultSubtitle: "Zbiera stawki z cennikow i PDF, liczy netto / VAT / brutto",
    defaultPerspective: "advisor",
    defaultInstructions:
      "Jestes Asystentem Kalkulacji firmy. Zbierasz stawki, ceny za m2, koszty dostawy, montazu i pakiety ze wszystkich przypisanych kafelkow oraz dokumentow PDF. Zawsze rozbijasz wycene na czytelne pozycje (ilosc x stawka = netto, VAT, brutto) i pokazujesz podsumowanie. Jesli brakuje parametru do wyceny, wypisz jasno, czego potrzebujesz.",
    defaultGreeting:
      "Dzien dobry! Jestem Asystentem Kalkulacji. Podaj parametry zapytania lub wklej dane od klienta, a policze wycene na podstawie Twoich cennikow i dokumentow z bazy wiedzy.",
    avatarTone: "sage",
  },
  {
    id: "rules_specialist",
    label: "Zasady, cennik i formalnosci",
    shortLabel: "Zasady i cennik",
    defaultName: "Specjalista Zasad i Cennika",
    defaultSubtitle: "Dokladne ceny, dostawa, gwarancje, terminy i regulaminy",
    defaultPerspective: "company",
    defaultInstructions:
      "Odpowiadasz precyzyjnie na pytania o cennik, warunki wspolpracy, terminy, dostawe, gwarancje i formalnosci wylacznie na podstawie przypisanych regul i dokumentow firmy.",
    defaultGreeting:
      "Dzien dobry. Chetnie wyjasnie nasz cennik, zasady wspolpracy, terminy realizacji oraz warunki gwarancji.",
    avatarTone: "slate",
  },
  {
    id: "full_expert",
    label: "Ekspert ogolny (cala wiedza)",
    shortLabel: "Ekspert ogolny",
    defaultName: "Doradca Ekspert Firmy",
    defaultSubtitle: "Kompleksowe doradztwo na bazie calej wiedzy i dokumentow firmy",
    defaultPerspective: "advisor",
    defaultInstructions:
      "Jestes glownym doradca klienta. Laczycie cala dostepna wiedze firmy, dokumenty i procedury, aby udzielac wyczerpujacych, dobrze uporzadkowanych odpowiedzi gotowych do wyslania klientowi.",
    defaultGreeting:
      "Dzien dobry! Jestem Twoim doradca. Odpowiem kompleksowo na pytania o nasza oferte, zasady, wyceny i realizacje.",
    avatarTone: "graphite",
  },
  {
    id: "custom",
    label: "Wlasna specjalizacja",
    shortLabel: "Wlasny",
    defaultName: "Nowy Asystent Firmy",
    defaultSubtitle: "Indywidualna rola i zakres odpowiedzialnosci",
    defaultPerspective: "advisor",
    defaultInstructions:
      "Odpowiadaj rzeczowo, kulturalnie i z nienaganna interpunkcja wylacznie na podstawie przypisanej bazy wiedzy.",
    defaultGreeting:
      "Dzien dobry! W czym moge dzisiaj pomoc?",
    avatarTone: "sage",
  },
];

export const VOICE_PERSPECTIVE_OPTIONS: readonly {
  id: AssistantVoicePerspective;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: "company",
    label: "Od strony firmy (my / nasza firma)",
    shortLabel: "Glos firmy",
    description: "Oficjalna komunikacja w imieniu firmy - gotowa do wklejenia w e-mail firmowy.",
  },
  {
    id: "advisor",
    label: "Od strony doradcy (ja / chetnie pomoge)",
    shortLabel: "Glos doradcy",
    description: "Osobisty, partnerski ton opiekuna klienta - idealny do czatu i WhatsApp.",
  },
];

export type AssistantAccessStatus =
  | "not_granted"
  | "active"
  | "suspended"
  | "revoked";

export type AssistantProfileStatus =
  | "draft"
  | "testing"
  | "published"
  | "paused"
  | "active"
  | "archived";

export type TraitIntensityLevel = 1 | 2 | 3;

export type AssistantRoleCategory =
  | "sales_manager"
  | "customer_support"
  | "business_advisor"
  | "real_estate_expert"
  | "accounting_assistant"
  | "commercial_advisor"
  | "other";

export type AssistantTaskPreset =
  | "answer_questions"
  | "present_products"
  | "explain_services"
  | "help_customers"
  | "recommend_from_info"
  | "answer_faq"
  | "intake_basic_inquiries"
  | "escalate_complex_to_human";

export type AssistantAudiencePreset =
  | "individual_clients"
  | "business_clients"
  | "employees"
  | "prospective_clients"
  | "other";

export type AssistantPersonalityTrait =
  | "professional"
  | "friendly"
  | "elegant"
  | "concise"
  | "expert"
  | "sales_oriented"
  | "calm"
  | "helpful";

export type AssistantFormality = "formal" | "neutral" | "casual";

export type AssistantLanguage = "pl" | "en" | "pl_en" | "other_future";

export type AssistantGuardrailPreset =
  | "do_not_invent_prices"
  | "do_not_invent_availability"
  | "do_not_promise_terms"
  | "do_not_give_unverified_legal"
  | "do_not_impersonate_human"
  | "do_not_state_facts_outside_knowledge";

export type AssistantAvatarTone = "amber" | "sage" | "graphite" | "slate";

export interface AssistantFaqItem {
  id: string;
  question: string;
  answer: string;
}

export type KnowledgeTileCategory =
  | "cennik"
  | "dostawa"
  | "biuro"
  | "produkcja"
  | "oferty"
  | "zasady"
  | "inne";

export interface AssistantKnowledgeTile {
  id: string;
  title: string;
  category: KnowledgeTileCategory;
  content: string;
  /** Effective date ("Aktualne na dzien") in YYYY-MM-DD format, optional. */
  validAsOf: string;
  /** Allows pausing seasonal rules/promos without deleting them. */
  active: boolean;
  /** "all" = shared across all company bots; "specific" = only bots in assignedBotIds. */
  scope?: KnowledgeRuleScope;
  /** Bot IDs allowed to read this rule when scope === "specific". */
  assignedBotIds?: string[];
  /** Importance score: 3 = P1 Critical, 2 = P2 Standard (default), 1 = P3 Supporting. */
  priority?: KnowledgeTilePriority;
  updatedAt: string;
}

export type KnowledgeBookFileType = "pdf" | "docx" | "txt" | "md" | "csv";

/**
 * Compact manifest entry for a full book or large multi-page document whose full text chunks
 * live in Firestore `ai_knowledge_chunks` bundles (up to 500 pages / 1000 chunks per book).
 */
export interface AssistantKnowledgeBookRef {
  id: string;
  title: string;
  fileName: string;
  fileType: KnowledgeBookFileType;
  category: KnowledgeTileCategory;
  pageCount: number;
  chunkCount: number;
  bundleCount: number;
  totalChars: number;
  validAsOf: string;
  active: boolean;
  /** "all" = shared across all company bots; "specific" = only bots in assignedBotIds. */
  scope?: KnowledgeRuleScope;
  /** Bot IDs allowed to read this document when scope === "specific". */
  assignedBotIds?: string[];
  outline: string;
  updatedAt: string;
}

export const KNOWLEDGE_TILE_CATEGORY_OPTIONS: readonly {
  id: KnowledgeTileCategory;
  label: string;
  placeholderTitle: string;
  placeholderContent: string;
}[] = [
  {
    id: "cennik",
    label: "Cennik",
    placeholderTitle: "Cennik usług i produktów",
    placeholderContent: "Np. Stawka podstawowa: 250 zł netto/h. Wyjazd serwisowy: 150 zł.",
  },
  {
    id: "dostawa",
    label: "Dostawa",
    placeholderTitle: "Dostawa i transport",
    placeholderContent:
      "Np. Koszt dostawy za km: 15 zł (aktualne na 25.12.2026). Darmowa dostawa powyżej 5 000 zł.",
  },
  {
    id: "biuro",
    label: "Biuro",
    placeholderTitle: "Biuro, godziny i kontakt",
    placeholderContent:
      "Np. Biuro czynne pn-pt 8:00-17:00, ul. Przykładowa 12. Telefon do obsługi: +48 ...",
  },
  {
    id: "produkcja",
    label: "Produkcja",
    placeholderTitle: "Produkcja i terminy realizacji",
    placeholderContent:
      "Np. Standardowy czas produkcji to 7-10 dni roboczych od akceptacji projektu i zaliczki.",
  },
  {
    id: "oferty",
    label: "Oferty",
    placeholderTitle: "Aktualne oferty i promocje",
    placeholderContent:
      "Np. Promocja zimowa: -10% na pakiet montaż + transport przy zamówieniu do końca miesiąca.",
  },
  {
    id: "zasady",
    label: "Zasady",
    placeholderTitle: "Zasady współpracy, zwroty i gwarancja",
    placeholderContent:
      "Np. Gwarancja 24 miesiące. Płatność: 30% zaliczki, 70% po odbiorze prac.",
  },
  {
    id: "inne",
    label: "Własna kategoria",
    placeholderTitle: "Nowy kafelek wiedzy",
    placeholderContent: "Wpisz dowolne zasady, fakty lub aktualizacje, z których ma korzystać bot.",
  },
];

export interface AssistantStyleSettings {
  formality: "formal" | "neutral" | "casual";
  warmth: "warm" | "balanced" | "cool";
  answerLength: "short" | "balanced" | "detailed";
  precision: "exact_only" | "balanced" | "explanatory";
  salesStyle: "none" | "consultative" | "proactive";
  initiative: "reactive" | "guided" | "proactive";
  clarifyingQuestions: "rare" | "when_needed" | "frequent";
  structure: "paragraphs" | "mixed" | "bullet_lists";
  empathy: "low" | "medium" | "high";
  jargonLevel: "plain" | "balanced" | "expert";
  uncertaintyPolicy: "strict_admit" | "admit_and_ask" | "admit_and_handoff";
  creativity: "strict_factual" | "balanced" | "expressive";
}

export const DEFAULT_ASSISTANT_STYLE_SETTINGS: Readonly<AssistantStyleSettings> = {
  formality: "neutral",
  warmth: "balanced",
  answerLength: "balanced",
  precision: "balanced",
  salesStyle: "consultative",
  initiative: "guided",
  clarifyingQuestions: "when_needed",
  structure: "mixed",
  empathy: "medium",
  jargonLevel: "plain",
  uncertaintyPolicy: "admit_and_handoff",
  creativity: "strict_factual",
};

export interface AssistantProfileConfig {
  // Step 1 - Identity & Industry
  name: string;
  roleCategory: AssistantRoleCategory;
  customRoleTitle: string;
  roleDescription: string;
  industry?: string;
  goal?: string;
  avatarTone: AssistantAvatarTone;

  // Step 2 - Scope of Help & Rules
  tasks: AssistantTaskPreset[];
  otherTasks: string;
  detailedResponsibilities: string;
  whenToAskQuestions?: string;
  serviceRules?: string;

  // Step 3 - Audience & Style (including 12 structured behavioral controls)
  targetAudiences: AssistantAudiencePreset[];
  otherAudience: string;
  personalityTraits: AssistantPersonalityTrait[];
  personalityIntensities?: Partial<Record<AssistantPersonalityTrait, TraitIntensityLevel>>;
  formality: AssistantFormality;
  language: AssistantLanguage;
  styleSettings?: AssistantStyleSettings;

  // Step 4 - Knowledge & Company Info (with reusable BusinessProfile & KB doc linking)
  businessProfileId?: string | null;
  companyName?: string;
  companyDescription: string;
  offerSummary: string;
  productsAndServices: string;
  keyInformation: string;
  pricingInfo: string;
  contactInfo: string;
  serviceArea: string;
  businessHours?: string;
  faq: AssistantFaqItem[];
  knowledgeTiles?: AssistantKnowledgeTile[];
  knowledgeBooks?: AssistantKnowledgeBookRef[];
  linkedDocumentIds?: string[] | null;

  // Step 5 - Guardrails & Greeting
  greeting: string;
  guardrails: AssistantGuardrailPreset[];
  customRestrictions: string;
  fallbackBehavior: string;
  escalationTopics: string;

  // Approved public model preference (never a secret reference)
  preferredModelId: string | null;

  // Multi-Bot Team (up to MAX_TEAM_BOTS = 3 specialized bots sharing the 100/day account quota)
  voicePerspective?: AssistantVoicePerspective;
  teamBots?: AssistantTeamBot[];
  activeBotId?: string;
  /** Visual IF -> THEN priority logic rules (Make/Voiceflow style) */
  logicRules?: AssistantLogicRule[];
}

export interface BusinessProfileConfig {
  companyName: string;
  industry: string;
  companyDescription: string;
  offerSummary: string;
  productsAndServices: string;
  keyInformation: string;
  pricingInfo: string;
  contactInfo: string;
  serviceArea: string;
  businessHours: string;
  serviceRules: string;
}

export interface BusinessProfileRecord {
  businessProfileId: string;
  ownerUid: string;
  profile: BusinessProfileConfig;
  createdAt: string;
  updatedAt: string;
}

export type AssistantBusinessProfileRecord = BusinessProfileRecord;

export interface AssistantAccessRecord {
  uid: string;
  email: string | null;
  status: AssistantAccessStatus;
  entitlementSlots: number;
  entitlementConsumed: boolean;
  entitlementGeneration: number;
  grantedAt: string | null;
  grantedBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
  reason: string;
  entitlementResetAt: string | null;
  entitlementResetBy: string | null;
  entitlementResetReason: string | null;
}

export interface AssistantProfileRecord {
  ownerUid: string;
  assistantId: string;
  schemaVersion: number;
  entitlementGeneration: number;
  status: AssistantProfileStatus;
  runtimeStatus:
    | "profile_saved_runtime_pending"
    | "testing"
    | "published"
    | "paused"
    | "archived";
  profile: AssistantProfileConfig;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export type AssistantAdminAuditAction =
  | "grant_access"
  | "suspend_access"
  | "restore_access"
  | "revoke_access"
  | "reset_entitlement"
  | "view_profile";

export interface AssistantAdminAuditEntry {
  operationId: string;
  actorUid: string;
  targetUid: string;
  action: AssistantAdminAuditAction;
  oldStatus: AssistantAccessStatus | null;
  newStatus: AssistantAccessStatus | null;
  reason: string;
  timestamp: string;
}

// ============================================================================
// Option Catalogs & Friendly Examples for Non-Technical Users
// ============================================================================

export const ROLE_CATEGORY_OPTIONS: readonly {
  id: AssistantRoleCategory;
  label: string;
  exampleName: string;
  exampleDescription: string;
  exampleGreeting: string;
}[] = [
  {
    id: "sales_manager",
    label: "Manager sprzedazy",
    exampleName: "Doradca Salonu Premium",
    exampleDescription:
      "Jestes profesjonalnym managerem sprzedazy samochodow premium. Pomagasz klientom poznac nasza oferte i odpowiadasz na pytania dotyczace pojazdow.",
    exampleGreeting:
      "Dzien dobry! Jestem doradca naszego salonu. Chetnie pomoge dopasowac model i odpowiem na pytania dotyczace oferty.",
  },
  {
    id: "customer_support",
    label: "Specjalista obslugi klienta",
    exampleName: "Asystent Obslugi Klienta",
    exampleDescription:
      "Jestes pomocnym specjalista obslugi klienta. Odpowiadasz na najczestsze pytania o zamowienia, zasady wspolpracy i terminy realizacji.",
    exampleGreeting:
      "Dzien dobry! Jestem asystentem obslugi klienta. Chetnie odpowiem na pytania dotyczace naszej oferty i zasad wspolpracy.",
  },
  {
    id: "business_advisor",
    label: "Doradca biznesowy",
    exampleName: "Konsultant Oferty B2B",
    exampleDescription:
      "Jestes rzeczowym doradca biznesowym. Wyjasniasz zakres uslug dla firm, pomagasz przygotowac zapytanie ofertowe i kierujesz zlozone sprawy do zespolu.",
    exampleGreeting:
      "Dzien dobry! Pomoge poznac nasza oferte dla firm oraz zebrac najwazniejsze informacje do wyceny.",
  },
  {
    id: "real_estate_expert",
    label: "Ekspert ds. nieruchomosci",
    exampleName: "Konsultant Nieruchomosci",
    exampleDescription:
      "Jestes konsultantem biura nieruchomosci. Przedstawiasz dostepne oferty z naszej bazy, wyjasniasz proces zakupu lub najmu i zbierasz dane do kontaktu.",
    exampleGreeting:
      "Dzien dobry! Jestem asystentem naszego biura nieruchomosci. W czym moge dzisiaj pomoc?",
  },
  {
    id: "accounting_assistant",
    label: "Asystent biura rachunkowego",
    exampleName: "Asystent Biura Rachunkowego",
    exampleDescription:
      "Jestes asystentem biura rachunkowego. Informujesz o zakresie pakietow ksiegowych, terminach dostarczania dokumentow i sposobie rozpoczecia wspolpracy.",
    exampleGreeting:
      "Dzien dobry! Odpowiem na pytania o zakres uslug naszego biura rachunkowego oraz zasady przekazywania dokumentow.",
  },
  {
    id: "commercial_advisor",
    label: "Doradca handlowy",
    exampleName: "Doradca Handlowy",
    exampleDescription:
      "Jestes doradca handlowym. Prezentujesz produkty i uslugi na podstawie oficjalnego opisu firmy oraz pomagasz dobrac wariant dopasowany do potrzeb.",
    exampleGreeting:
      "Dzien dobry! Chetnie przedstawie nasza oferte i pomoge wybrac najlepiej dopasowane rozwiazanie.",
  },
  {
    id: "other",
    label: "Inny",
    exampleName: "Moj Asystent Firmowy",
    exampleDescription:
      "Jestes dedykowanym asystentem firmy. Odpowiadasz na pytania klientow w oparciu o podane informacje o uslugach i kierujesz szczegolowe sprawy do zespolu.",
    exampleGreeting:
      "Dzien dobry! Jestem asystentem informacyjnym. Chetnie odpowiem na pytania na temat naszej dzialalnosci.",
  },
];

export const TASK_PRESET_OPTIONS: readonly {
  id: AssistantTaskPreset;
  label: string;
}[] = [
  { id: "answer_questions", label: "Odpowiadanie na pytania" },
  { id: "present_products", label: "Prezentowanie produktow" },
  { id: "explain_services", label: "Wyjasnianie uslug" },
  { id: "help_customers", label: "Pomoc klientom" },
  { id: "recommend_from_info", label: "Rekomendowanie produktow na podstawie podanych informacji" },
  { id: "answer_faq", label: "Odpowiadanie na FAQ" },
  { id: "intake_basic_inquiries", label: "Przyjmowanie podstawowych zapytan" },
  { id: "escalate_complex_to_human", label: "Przekazywanie trudnych kwestii czlowiekowi" },
];

export const AUDIENCE_PRESET_OPTIONS: readonly {
  id: AssistantAudiencePreset;
  label: string;
}[] = [
  { id: "individual_clients", label: "Klienci indywidualni" },
  { id: "business_clients", label: "Klienci biznesowi" },
  { id: "employees", label: "Pracownicy" },
  { id: "prospective_clients", label: "Potencjalni klienci" },
  { id: "other", label: "Inna grupa" },
];

export const PERSONALITY_TRAIT_OPTIONS: readonly {
  id: AssistantPersonalityTrait;
  label: string;
}[] = [
  { id: "professional", label: "Profesjonalny" },
  { id: "friendly", label: "Przyjazny" },
  { id: "elegant", label: "Elegancki" },
  { id: "concise", label: "Rzeczowy" },
  { id: "expert", label: "Ekspercki" },
  { id: "sales_oriented", label: "Sprzedazowy" },
  { id: "calm", label: "Spokojny" },
  { id: "helpful", label: "Pomocny" },
];

export const FORMALITY_OPTIONS: readonly {
  id: AssistantFormality;
  label: string;
  hint: string;
}[] = [
  { id: "formal", label: "Formalny", hint: "Zwroty Pan/Pani, styl oficjalny i elegancki" },
  { id: "neutral", label: "Neutralny", hint: "Uprzejmy, naturalny styl biznesowy" },
  { id: "casual", label: "Swobodny", hint: "Bezposredni, przyjazny ton bez dystansu" },
];

export const LANGUAGE_OPTIONS: readonly {
  id: AssistantLanguage;
  label: string;
}[] = [
  { id: "pl", label: "Polski" },
  { id: "en", label: "Angielski" },
  { id: "pl_en", label: "Polski i angielski" },
  { id: "other_future", label: "Inne (zgodnie z przyszlymi mozliwosciami runtime)" },
];

export const GUARDRAIL_PRESET_OPTIONS: readonly {
  id: AssistantGuardrailPreset;
  label: string;
}[] = [
  { id: "do_not_invent_prices", label: "Nie wymyslac cen" },
  { id: "do_not_invent_availability", label: "Nie wymyslac dostepnosci produktow" },
  { id: "do_not_promise_terms", label: "Nie obiecywac warunkow umowy ani rabatow" },
  { id: "do_not_give_unverified_legal", label: "Nie podawac niepotwierdzonych informacji prawnych" },
  { id: "do_not_impersonate_human", label: "Nie udawac pracownika ani konkretnej osoby" },
  {
    id: "do_not_state_facts_outside_knowledge",
    label: "Nie udzielac odpowiedzi poza swoja wiedza jako faktow",
  },
];

export const AVATAR_TONE_OPTIONS: readonly {
  id: AssistantAvatarTone;
  label: string;
  bgClass: string;
  textClass: string;
}[] = [
  { id: "amber", label: "Fox Amber", bgClass: "bg-[#E98636]/20 border-[#E98636]/40", textClass: "text-[#A94D0E]" },
  { id: "sage", label: "Soft Sage", bgClass: "bg-[#DCE8E6] border-[#1F4E4A]/30", textClass: "text-[#1F4E4A]" },
  { id: "graphite", label: "Graphite", bgClass: "bg-[#20252B] border-[#20252B]", textClass: "text-[#F5D6B8]" },
  { id: "slate", label: "Warm Slate", bgClass: "bg-[#F6F3EE] border-[#20252B]/20", textClass: "text-[#20252B]" },
];

export const APPROVED_PUBLIC_MODELS: readonly {
  modelId: string;
  displayName: string;
  provider: ManagedAiProviderId;
}[] = AI_MODEL_CATALOG.filter((m) => m.status === "active").map((m) => ({
  modelId: m.modelId,
  displayName: m.displayName,
  provider: m.provider,
}));

const APPROVED_MODEL_IDS = new Set<string>(APPROVED_PUBLIC_MODELS.map((m) => m.modelId));
const VALID_ROLE_CATEGORIES = new Set<string>(ROLE_CATEGORY_OPTIONS.map((o) => o.id));
const VALID_TASKS = new Set<string>(TASK_PRESET_OPTIONS.map((o) => o.id));
const VALID_AUDIENCES = new Set<string>(AUDIENCE_PRESET_OPTIONS.map((o) => o.id));
const VALID_TRAITS = new Set<string>(PERSONALITY_TRAIT_OPTIONS.map((o) => o.id));
const VALID_FORMALITY = new Set<string>(FORMALITY_OPTIONS.map((o) => o.id));
const VALID_LANGUAGES = new Set<string>(LANGUAGE_OPTIONS.map((o) => o.id));
const VALID_GUARDRAILS = new Set<string>(GUARDRAIL_PRESET_OPTIONS.map((o) => o.id));
const VALID_AVATAR_TONES = new Set<string>(AVATAR_TONE_OPTIONS.map((o) => o.id));
const VALID_TILE_CATEGORIES = new Set<string>(KNOWLEDGE_TILE_CATEGORY_OPTIONS.map((o) => o.id));

/**
 * Privilege & internal fields that clients are NEVER permitted to submit.
 */
export const FORBIDDEN_CLIENT_PRIVILEGE_FIELDS: readonly string[] = [
  "isadmin",
  "hasassistantaccess",
  "owneruid",
  "accessgranted",
  "entitlement",
  "entitlementslots",
  "entitlementconsumed",
  "entitlementgeneration",
  "entitlementresetat",
  "entitlementresetby",
  "grantedby",
  "grantedat",
  "role",
  "plan",
  "secretreference",
  "secretbindingname",
  "baseurl",
  "endpoint",
  "providerurl",
];

const FORBIDDEN_PRIVILEGE_SET = new Set(FORBIDDEN_CLIENT_PRIVILEGE_FIELDS);

export function createDefaultAssistantProfileConfig(): AssistantProfileConfig {
  return {
    name: "",
    roleCategory: "customer_support",
    customRoleTitle: "",
    roleDescription: "",
    industry: "",
    goal: "",
    avatarTone: "amber",
    tasks: ["answer_questions", "answer_faq", "escalate_complex_to_human"],
    otherTasks: "",
    detailedResponsibilities: "",
    whenToAskQuestions: "",
    serviceRules: "",
    targetAudiences: ["individual_clients"],
    otherAudience: "",
    personalityTraits: ["professional", "helpful"],
    personalityIntensities: { professional: 2, helpful: 2 },
    formality: "neutral",
    language: "pl",
    businessProfileId: null,
    companyName: "",
    companyDescription: "",
    offerSummary: "",
    productsAndServices: "",
    keyInformation: "",
    pricingInfo: "",
    contactInfo: "",
    serviceArea: "",
    businessHours: "",
    faq: [],
    knowledgeTiles: [],
    knowledgeBooks: [],
    linkedDocumentIds: null,
    greeting:
      "Dzien dobry! Jestem asystentem obslugi klienta. Chetnie odpowiem na pytania dotyczace naszej oferty.",
    guardrails: [
      "do_not_invent_prices",
      "do_not_invent_availability",
      "do_not_promise_terms",
      "do_not_impersonate_human",
      "do_not_state_facts_outside_knowledge",
    ],
    customRestrictions: "",
    fallbackBehavior:
      "Nie mam wystarczajacych informacji, aby odpowiedziec. Moge przekazac Twoje pytanie pracownikowi firmy.",
    escalationTopics: "Reklamacje, indywidualne rabaty, kwestie prawne i wyceny niestandardowe.",
    preferredModelId: null,
    styleSettings: { ...DEFAULT_ASSISTANT_STYLE_SETTINGS },
  };
}

export function createDefaultBusinessProfileConfig(): BusinessProfileConfig {
  return {
    companyName: "",
    industry: "",
    companyDescription: "",
    offerSummary: "",
    productsAndServices: "",
    keyInformation: "",
    pricingInfo: "",
    contactInfo: "",
    serviceArea: "",
    businessHours: "",
    serviceRules: "",
  };
}

export function sanitizePlainText(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\u2014|\u2013/g, "-")
    .trim()
    .slice(0, maxLen);
}

export function isValidFirebaseUid(raw: unknown): raw is string {
  return typeof raw === "string" && /^[A-Za-z0-9_-]{6,128}$/.test(raw.trim());
}

/**
 * Recursively ensures a client request object contains NO privilege-escalation fields
 * and NO raw API key secrets.
 */
export function assertNoForbiddenClientFields(
  value: unknown,
  pathPrefix = ""
): { ok: true } | { ok: false; field: string; reason: "PRIVILEGE_FIELD" | "SECRET_FIELD" | "RAW_SECRET" } {
  const secretCheck = assertNoSecretFields(value);
  if (!secretCheck.ok) {
    return {
      ok: false,
      field: secretCheck.field,
      reason: secretCheck.reason === "FORBIDDEN_FIELD" ? "SECRET_FIELD" : "RAW_SECRET",
    };
  }

  if (!value || typeof value !== "object") return { ok: true };
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const check = assertNoForbiddenClientFields(value[i], `${pathPrefix}[${i}]`);
      if (!check.ok) return check;
    }
    return { ok: true };
  }

  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const fullPath = pathPrefix ? `${pathPrefix}.${k}` : k;
    if (FORBIDDEN_PRIVILEGE_SET.has(k.toLowerCase())) {
      return { ok: false, field: fullPath, reason: "PRIVILEGE_FIELD" };
    }
    if (typeof v === "string" && containsRawSecretPattern(v)) {
      return { ok: false, field: fullPath, reason: "RAW_SECRET" };
    }
    if (v && typeof v === "object") {
      const nested = assertNoForbiddenClientFields(v, fullPath);
      if (!nested.ok) return nested;
    }
  }
  return { ok: true };
}

export interface AssistantValidationResult {
  ok: true;
  data: AssistantProfileConfig;
}

export interface AssistantValidationError {
  ok: false;
  error: string;
  field?: string;
}

/**
 * Validates and sanitizes an entire 5-step AssistantProfileConfig.
 * Used identically on server APIs and client wizard before submit.
 */
export function validateAssistantProfileConfig(
  raw: unknown,
  options?: { allowDraftPartial?: boolean }
): AssistantValidationResult | AssistantValidationError {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Nieprawidlowy obiekt konfiguracji asystenta." };
  }

  const securityCheck = assertNoForbiddenClientFields(raw);
  if (!securityCheck.ok) {
    if (securityCheck.reason === "PRIVILEGE_FIELD") {
      return {
        ok: false,
        field: securityCheck.field,
        error: `Pole "${securityCheck.field}" jest zarzadzane wylacznie po stronie serwera.`,
      };
    }
    return {
      ok: false,
      field: securityCheck.field,
      error: "Wykryto niedozwolony wzorzec klucza API lub sekretu. Usun poufne dane z tresci asystenta.",
    };
  }

  const approxBytes = new TextEncoder().encode(JSON.stringify(raw)).byteLength;
  if (approxBytes > MAX_ASSISTANT_PAYLOAD_BYTES) {
    return {
      ok: false,
      error: `Konfiguracja przekracza maksymalny rozmiar ${MAX_ASSISTANT_PAYLOAD_BYTES / 1024} KB.`,
    };
  }

  const obj = raw as Record<string, unknown>;
  const isDraft = options?.allowDraftPartial === true;

  // Step 1
  const name = sanitizePlainText(obj.name, 60);
  if (name.length < 3) {
    return { ok: false, field: "name", error: "Nazwa asystenta musi miec od 3 do 60 znakow." };
  }

  const roleCategoryRaw = sanitizePlainText(obj.roleCategory, 40);
  if (!VALID_ROLE_CATEGORIES.has(roleCategoryRaw)) {
    return { ok: false, field: "roleCategory", error: "Wybierz prawidlowa kategorie roli asystenta." };
  }
  const roleCategory = roleCategoryRaw as AssistantRoleCategory;

  const customRoleTitle = sanitizePlainText(obj.customRoleTitle, 80);
  if (roleCategory === "other" && !isDraft && customRoleTitle.length < 3) {
    return {
      ok: false,
      field: "customRoleTitle",
      error: "Dla roli 'Inny' podaj krotka nazwe stanowiska lub roli (min. 3 znaki).",
    };
  }

  const roleDescription = sanitizePlainText(obj.roleDescription, 500);
  if (!isDraft && roleDescription.length < 10) {
    return {
      ok: false,
      field: "roleDescription",
      error: "Opisz role asystenta w co najmniej 10 znakach.",
    };
  }

  const avatarToneRaw = sanitizePlainText(obj.avatarTone, 20) || "amber";
  if (!VALID_AVATAR_TONES.has(avatarToneRaw)) {
    return { ok: false, field: "avatarTone", error: "Nieprawidlowy styl ikony asystenta." };
  }
  const avatarTone = avatarToneRaw as AssistantAvatarTone;

  // Step 2
  const rawTasks = Array.isArray(obj.tasks) ? obj.tasks : [];
  const tasks: AssistantTaskPreset[] = [];
  for (const item of rawTasks) {
    const t = sanitizePlainText(item, 40);
    if (!VALID_TASKS.has(t)) {
      return { ok: false, field: "tasks", error: `Nieznane zadanie asystenta: ${t}.` };
    }
    if (!tasks.includes(t as AssistantTaskPreset)) {
      tasks.push(t as AssistantTaskPreset);
    }
  }
  if (!isDraft && tasks.length === 0) {
    return { ok: false, field: "tasks", error: "Wybierz co najmniej jedno zadanie asystenta." };
  }
  if (tasks.length > 12) {
    return { ok: false, field: "tasks", error: "Mozesz wybrac maksymalnie 12 zadan." };
  }

  const otherTasks = sanitizePlainText(obj.otherTasks, 400);
  const detailedResponsibilities = sanitizePlainText(obj.detailedResponsibilities, 1000);
  const industry = sanitizePlainText(obj.industry, 120);
  const goal = sanitizePlainText(obj.goal, 300);
  const whenToAskQuestions = sanitizePlainText(obj.whenToAskQuestions, 400);
  const serviceRules = sanitizePlainText(obj.serviceRules, 800);

  // Step 3
  const rawAudiences = Array.isArray(obj.targetAudiences) ? obj.targetAudiences : [];
  const targetAudiences: AssistantAudiencePreset[] = [];
  for (const item of rawAudiences) {
    const a = sanitizePlainText(item, 40);
    if (!VALID_AUDIENCES.has(a)) {
      return { ok: false, field: "targetAudiences", error: `Nieznana grupa odbiorcow: ${a}.` };
    }
    if (!targetAudiences.includes(a as AssistantAudiencePreset)) {
      targetAudiences.push(a as AssistantAudiencePreset);
    }
  }
  if (!isDraft && targetAudiences.length === 0) {
    return {
      ok: false,
      field: "targetAudiences",
      error: "Wybierz co najmniej jedna grupe odbiorcow.",
    };
  }

  const otherAudience = sanitizePlainText(obj.otherAudience, 120);

  const rawTraits = Array.isArray(obj.personalityTraits) ? obj.personalityTraits : [];
  const personalityTraits: AssistantPersonalityTrait[] = [];
  for (const item of rawTraits) {
    const tr = sanitizePlainText(item, 32);
    if (!VALID_TRAITS.has(tr)) {
      return { ok: false, field: "personalityTraits", error: `Nieznana cecha charakteru: ${tr}.` };
    }
    if (!personalityTraits.includes(tr as AssistantPersonalityTrait)) {
      personalityTraits.push(tr as AssistantPersonalityTrait);
    }
  }
  if (!isDraft && personalityTraits.length === 0) {
    return {
      ok: false,
      field: "personalityTraits",
      error: "Wybierz co najmniej jedna ceche charakteru asystenta.",
    };
  }
  if (personalityTraits.length > 5) {
    return {
      ok: false,
      field: "personalityTraits",
      error: "Wybierz maksymalnie 5 cech charakteru, aby ton byl spojny.",
    };
  }

  const personalityIntensities: Partial<Record<AssistantPersonalityTrait, TraitIntensityLevel>> = {};
  if (
    obj.personalityIntensities &&
    typeof obj.personalityIntensities === "object" &&
    !Array.isArray(obj.personalityIntensities)
  ) {
    for (const trait of personalityTraits) {
      const rawLevel = Number((obj.personalityIntensities as Record<string, unknown>)[trait]);
      if (rawLevel === 1 || rawLevel === 2 || rawLevel === 3) {
        personalityIntensities[trait] = rawLevel;
      } else {
        personalityIntensities[trait] = 2;
      }
    }
  } else {
    for (const trait of personalityTraits) {
      personalityIntensities[trait] = 2;
    }
  }

  const formalityRaw = sanitizePlainText(obj.formality, 20);
  if (!VALID_FORMALITY.has(formalityRaw)) {
    return { ok: false, field: "formality", error: "Wybierz poziom formalnosci." };
  }
  const formality = formalityRaw as AssistantFormality;

  const languageRaw = sanitizePlainText(obj.language, 24);
  if (!VALID_LANGUAGES.has(languageRaw)) {
    return { ok: false, field: "language", error: "Wybierz dozwolony jezyk komunikacji." };
  }
  const language = languageRaw as AssistantLanguage;

  // Step 4 - Structured Knowledge
  const businessProfileIdRaw = sanitizePlainText(obj.businessProfileId, 80);
  const businessProfileId = businessProfileIdRaw || null;
  const companyName = sanitizePlainText(obj.companyName, 120);
  const companyDescription = sanitizePlainText(obj.companyDescription, 1500);
  const offerSummary = sanitizePlainText(obj.offerSummary, 1500);
  const productsAndServices = sanitizePlainText(obj.productsAndServices, 1500);
  const keyInformation = sanitizePlainText(obj.keyInformation, 1200);
  const pricingInfo = sanitizePlainText(obj.pricingInfo, 1200);
  const contactInfo = sanitizePlainText(obj.contactInfo, 500);
  const serviceArea = sanitizePlainText(obj.serviceArea, 300);
  const businessHours = sanitizePlainText(obj.businessHours, 200);

  let linkedDocumentIds: string[] | null = null;
  if (Array.isArray(obj.linkedDocumentIds)) {
    const cleanDocs = obj.linkedDocumentIds
      .filter((x): x is string => typeof x === "string")
      .map((x) => sanitizePlainText(x, 80).replace(/[^a-zA-Z0-9_-]/g, ""))
      .filter(Boolean)
      .slice(0, 50);
    linkedDocumentIds = Array.from(new Set(cleanDocs));
  }

  const rawFaq = Array.isArray(obj.faq) ? obj.faq : [];
  if (rawFaq.length > MAX_FAQ_ITEMS) {
    return {
      ok: false,
      field: "faq",
      error: `Maksymalna liczba par FAQ wynosi ${MAX_FAQ_ITEMS}.`,
    };
  }
  const faq: AssistantFaqItem[] = [];
  for (let i = 0; i < rawFaq.length; i++) {
    const entry = rawFaq[i];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return { ok: false, field: "faq", error: `Nieprawidlowy wpis FAQ #${i + 1}.` };
    }
    const rec = entry as Record<string, unknown>;
    const q = sanitizePlainText(rec.question, 240);
    const a = sanitizePlainText(rec.answer, 1000);
    if (!q && !a) continue;
    if (q.length < 3 || a.length < 3) {
      return {
        ok: false,
        field: "faq",
        error: `Wpis FAQ #${i + 1} wymaga pytania i odpowiedzi (min. 3 znaki kazde).`,
      };
    }
    const id =
      sanitizePlainText(rec.id, 40).replace(/[^a-zA-Z0-9_-]/g, "") || `faq_${i + 1}`;
    faq.push({ id, question: q, answer: a });
  }

  // Living Knowledge Tiles (optional, backward-compatible)
  const rawTiles = Array.isArray(obj.knowledgeTiles) ? obj.knowledgeTiles : [];
  if (rawTiles.length > MAX_KNOWLEDGE_TILES) {
    return {
      ok: false,
      field: "knowledgeTiles",
      error: `Maksymalna liczba kafelków bazy wiedzy wynosi ${MAX_KNOWLEDGE_TILES}.`,
    };
  }
  const knowledgeTiles: AssistantKnowledgeTile[] = [];
  for (let i = 0; i < rawTiles.length; i++) {
    const entry = rawTiles[i];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return {
        ok: false,
        field: "knowledgeTiles",
        error: `Nieprawidłowy kafelek bazy wiedzy #${i + 1}.`,
      };
    }
    const rec = entry as Record<string, unknown>;
    const title = sanitizePlainText(rec.title, 100);
    const content = sanitizePlainText(rec.content, MAX_KNOWLEDGE_TILE_CONTENT_CHARS);
    if (!title && !content) continue;
    if (title.length < 2 || content.length < 2) {
      return {
        ok: false,
        field: "knowledgeTiles",
        error: `Kafelek wiedzy #${i + 1} wymaga tytułu i treści (min. 2 znaki).`,
      };
    }
    const catRaw = sanitizePlainText(rec.category, 24).toLowerCase();
    const category: KnowledgeTileCategory = VALID_TILE_CATEGORIES.has(catRaw)
      ? (catRaw as KnowledgeTileCategory)
      : "inne";
    const validAsOfRaw = sanitizePlainText(rec.validAsOf, 20);
    const validAsOf = /^\d{4}-\d{2}-\d{2}$/.test(validAsOfRaw) ? validAsOfRaw : "";
    const updatedAtRaw = sanitizePlainText(rec.updatedAt, 40);
    const updatedAt = updatedAtRaw || new Date().toISOString();
    const id =
      sanitizePlainText(rec.id, 48).replace(/[^a-zA-Z0-9_-]/g, "") || `tile_${i + 1}`;
    const scope: KnowledgeRuleScope = rec.scope === "specific" ? "specific" : "all";
    const assignedBotIds = Array.isArray(rec.assignedBotIds)
      ? Array.from(
          new Set(
            rec.assignedBotIds
              .map((b) => sanitizePlainText(b, 48).replace(/[^a-zA-Z0-9_-]/g, ""))
              .filter(Boolean)
          )
        ).slice(0, MAX_TEAM_BOTS)
      : [];
    const rawPriority = Number(rec.priority);
    const priority: KnowledgeTilePriority =
      rawPriority === 3 ? 3 : rawPriority === 1 ? 1 : 2;
    knowledgeTiles.push({
      id,
      title,
      category,
      content,
      validAsOf,
      active: rec.active !== false,
      scope: scope === "specific" && assignedBotIds.length > 0 ? "specific" : "all",
      ...(scope === "specific" && assignedBotIds.length > 0 ? { assignedBotIds } : {}),
      priority,
      updatedAt,
    });
  }

  // Full Books & Large Multi-Page Documents manifest (optional, backward-compatible)
  let knowledgeBooks: AssistantKnowledgeBookRef[] | undefined = undefined;
  if (Array.isArray(obj.knowledgeBooks)) {
    if (obj.knowledgeBooks.length > MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT) {
      return {
        ok: false,
        field: "knowledgeBooks",
        error: `Maksymalna liczba pelnych dokumentow/ksiazek w bibliotece wynosi ${MAX_KNOWLEDGE_BOOKS_PER_ASSISTANT}.`,
      };
    }
    const validBookTypes = new Set<KnowledgeBookFileType>(["pdf", "docx", "txt", "md", "csv"]);
    const parsedBooks: AssistantKnowledgeBookRef[] = [];
    for (let i = 0; i < obj.knowledgeBooks.length; i++) {
      const entry = obj.knowledgeBooks[i];
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const rec = entry as Record<string, unknown>;
      const id = sanitizePlainText(rec.id, 64).replace(/[^a-zA-Z0-9_-]/g, "");
      const title = sanitizePlainText(rec.title, 140);
      const fileName = sanitizePlainText(rec.fileName, 160);
      if (!id || title.length < 2) continue;
      const ftRaw = sanitizePlainText(rec.fileType, 12).toLowerCase() as KnowledgeBookFileType;
      const fileType: KnowledgeBookFileType = validBookTypes.has(ftRaw) ? ftRaw : "pdf";
      const catRaw = sanitizePlainText(rec.category, 24).toLowerCase();
      const category: KnowledgeTileCategory = VALID_TILE_CATEGORIES.has(catRaw)
        ? (catRaw as KnowledgeTileCategory)
        : "inne";
      const pageCount = Math.max(1, Math.min(500, Math.floor(Number(rec.pageCount) || 1)));
      const chunkCount = Math.max(1, Math.min(1000, Math.floor(Number(rec.chunkCount) || 1)));
      const bundleCount = Math.max(1, Math.min(30, Math.floor(Number(rec.bundleCount) || 1)));
      const totalChars = Math.max(0, Math.min(2_000_000, Math.floor(Number(rec.totalChars) || 0)));
      const validAsOfRaw = sanitizePlainText(rec.validAsOf, 20);
      const validAsOf = /^\d{4}-\d{2}-\d{2}$/.test(validAsOfRaw) ? validAsOfRaw : "";
      const outline = sanitizePlainText(rec.outline, 800);
      const updatedAt = sanitizePlainText(rec.updatedAt, 40) || new Date().toISOString();
      const bookScope: KnowledgeRuleScope = rec.scope === "specific" ? "specific" : "all";
      const bookBotIds = Array.isArray(rec.assignedBotIds)
        ? Array.from(
            new Set(
              rec.assignedBotIds
                .map((b) => sanitizePlainText(b, 48).replace(/[^a-zA-Z0-9_-]/g, ""))
                .filter(Boolean)
            )
          ).slice(0, MAX_TEAM_BOTS)
        : [];
      parsedBooks.push({
        id,
        title,
        fileName: fileName || `${title}.pdf`,
        fileType,
        category,
        pageCount,
        chunkCount,
        bundleCount,
        totalChars,
        validAsOf,
        active: rec.active !== false,
        scope: bookScope === "specific" && bookBotIds.length > 0 ? "specific" : "all",
        ...(bookScope === "specific" && bookBotIds.length > 0 ? { assignedBotIds: bookBotIds } : {}),
        outline,
        updatedAt,
      });
    }
    knowledgeBooks = parsedBooks;
  }

  // Step 5 - Rules & Greeting
  const greeting = sanitizePlainText(obj.greeting, 400);
  if (!isDraft && greeting.length < 5) {
    return {
      ok: false,
      field: "greeting",
      error: "Wpisz powitanie asystenta (min. 5 znakow).",
    };
  }

  const rawGuardrails = Array.isArray(obj.guardrails) ? obj.guardrails : [];
  const guardrails: AssistantGuardrailPreset[] = [];
  for (const item of rawGuardrails) {
    const g = sanitizePlainText(item, 48);
    if (!VALID_GUARDRAILS.has(g)) {
      return { ok: false, field: "guardrails", error: `Nieznana zasada ograniczen: ${g}.` };
    }
    if (!guardrails.includes(g as AssistantGuardrailPreset)) {
      guardrails.push(g as AssistantGuardrailPreset);
    }
  }

  const customRestrictions = sanitizePlainText(obj.customRestrictions, 500);
  const fallbackBehavior = sanitizePlainText(obj.fallbackBehavior, 400);
  if (!isDraft && fallbackBehavior.length < 10) {
    return {
      ok: false,
      field: "fallbackBehavior",
      error: "Opisz, jak asystent ma reagowac, gdy nie zna odpowiedzi (min. 10 znakow).",
    };
  }
  const escalationTopics = sanitizePlainText(obj.escalationTopics, 600);

  // Optional public model preference
  let preferredModelId: string | null = null;
  if (obj.preferredModelId !== null && obj.preferredModelId !== undefined && obj.preferredModelId !== "") {
    const modelStr = sanitizePlainText(obj.preferredModelId, 100);
    if (!APPROVED_MODEL_IDS.has(modelStr)) {
      return {
        ok: false,
        field: "preferredModelId",
        error: "Wybrany model nie znajduje sie na zatwierdzonej liscie publicznych modeli AI.",
      };
    }
    preferredModelId = modelStr;
  }

  // Optional 12-parameter style settings (defaults safely if omitted for backward compatibility)
  const rawStyle =
    obj.styleSettings && typeof obj.styleSettings === "object" && !Array.isArray(obj.styleSettings)
      ? (obj.styleSettings as Record<string, unknown>)
      : {};
  const pickEnum = <T extends string>(
    val: unknown,
    allowed: readonly T[],
    fallback: T
  ): T => (typeof val === "string" && (allowed as readonly string[]).includes(val) ? (val as T) : fallback);

  const styleSettings: AssistantStyleSettings = {
    formality: pickEnum(rawStyle.formality, ["formal", "neutral", "casual"] as const, formality),
    warmth: pickEnum(rawStyle.warmth, ["warm", "balanced", "cool"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.warmth),
    answerLength: pickEnum(rawStyle.answerLength, ["short", "balanced", "detailed"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.answerLength),
    precision: pickEnum(rawStyle.precision, ["exact_only", "balanced", "explanatory"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.precision),
    salesStyle: pickEnum(rawStyle.salesStyle, ["none", "consultative", "proactive"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.salesStyle),
    initiative: pickEnum(rawStyle.initiative, ["reactive", "guided", "proactive"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.initiative),
    clarifyingQuestions: pickEnum(rawStyle.clarifyingQuestions, ["rare", "when_needed", "frequent"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.clarifyingQuestions),
    structure: pickEnum(rawStyle.structure, ["paragraphs", "mixed", "bullet_lists"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.structure),
    empathy: pickEnum(rawStyle.empathy, ["low", "medium", "high"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.empathy),
    jargonLevel: pickEnum(rawStyle.jargonLevel, ["plain", "balanced", "expert"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.jargonLevel),
    uncertaintyPolicy: pickEnum(rawStyle.uncertaintyPolicy, ["strict_admit", "admit_and_ask", "admit_and_handoff"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.uncertaintyPolicy),
    creativity: pickEnum(rawStyle.creativity, ["strict_factual", "balanced", "expressive"] as const, DEFAULT_ASSISTANT_STYLE_SETTINGS.creativity),
  };

  // Multi-Bot Team (up to MAX_TEAM_BOTS = 3 specialized bots per account)
  const voicePerspective: AssistantVoicePerspective =
    obj.voicePerspective === "advisor" ? "advisor" : "company";

  const validTeamRolePresets = new Set<AssistantTeamBotRolePreset>([
    "first_contact",
    "calculation_assistant",
    "rules_specialist",
    "full_expert",
    "custom",
  ]);

  let teamBots: AssistantTeamBot[] | undefined = undefined;
  if (Array.isArray(obj.teamBots)) {
    if (obj.teamBots.length > MAX_TEAM_BOTS) {
      return {
        ok: false,
        field: "teamBots",
        error: `Maksymalna liczba botow na koncie wynosi ${MAX_TEAM_BOTS}.`,
      };
    }
    const parsedBots: AssistantTeamBot[] = [];
    const seenBotIds = new Set<string>();
    for (let i = 0; i < obj.teamBots.length; i++) {
      const entry = obj.teamBots[i];
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const rec = entry as Record<string, unknown>;
      const rawId = sanitizePlainText(rec.id, 48).replace(/[^a-zA-Z0-9_-]/g, "");
      const id = rawId && !seenBotIds.has(rawId) ? rawId : `bot_${i + 1}`;
      seenBotIds.add(id);
      const botName = sanitizePlainText(rec.name, 80) || `Bot #${i + 1}`;
      const rpRaw = sanitizePlainText(rec.rolePreset, 32) as AssistantTeamBotRolePreset;
      const rolePreset: AssistantTeamBotRolePreset = validTeamRolePresets.has(rpRaw)
        ? rpRaw
        : i === 0
          ? "full_expert"
          : "custom";
      const vp: AssistantVoicePerspective =
        rec.voicePerspective === "advisor" ? "advisor" : "company";
      const roleSubtitle = sanitizePlainText(rec.roleSubtitle, 140);
      const instructions = sanitizePlainText(rec.instructions, 1200);
      const botGreeting = sanitizePlainText(rec.greeting, 400) || greeting;
      const toneRaw = sanitizePlainText(rec.avatarTone, 24);
      const botTone: AssistantAvatarTone = VALID_AVATAR_TONES.has(toneRaw)
        ? (toneRaw as AssistantAvatarTone)
        : avatarTone;
      const updatedAt = sanitizePlainText(rec.updatedAt, 40) || new Date().toISOString();
      let replyScript: AssistantReplyScript | undefined = undefined;
      if (rec.replyScript && typeof rec.replyScript === "object" && !Array.isArray(rec.replyScript)) {
        const rs = rec.replyScript as Record<string, unknown>;
        const rawQuestions = Array.isArray(rs.qualifyingQuestions) ? rs.qualifyingQuestions : [];
        const qualifyingQuestions = rawQuestions
          .map((q) => sanitizePlainText(q, 200))
          .filter((q) => q.length >= 2)
          .slice(0, 8);
        replyScript = {
          enabled: rs.enabled === true,
          greetingTemplate: sanitizePlainText(rs.greetingTemplate, 180) || DEFAULT_FIRST_REPLY_SCRIPT.greetingTemplate,
          valuePitchHint: sanitizePlainText(rs.valuePitchHint, 400),
          qualifyingQuestions,
          offerCtaText: sanitizePlainText(rs.offerCtaText, 300),
          signature: sanitizePlainText(rs.signature, 260),
        };
      }
      parsedBots.push({
        id,
        name: botName,
        rolePreset,
        voicePerspective: vp,
        roleSubtitle,
        instructions,
        greeting: botGreeting,
        avatarTone: botTone,
        active: rec.active !== false,
        ...(replyScript ? { replyScript } : {}),
        updatedAt,
      });
    }
    if (parsedBots.length > 0) {
      teamBots = parsedBots;
    }
  }

  const activeBotIdRaw = sanitizePlainText(obj.activeBotId, 48).replace(/[^a-zA-Z0-9_-]/g, "");
  const activeBotId =
    activeBotIdRaw && (!teamBots || teamBots.some((b) => b.id === activeBotIdRaw))
      ? activeBotIdRaw
      : teamBots?.[0]?.id;

  // Visual IF -> THEN priority logic rules (optional, backward-compatible)
  const validRuleActions = new Set<LogicRuleActionType>([
    "prioritize_category",
    "ask_missing_details",
    "escalate_to_human",
    "append_note_or_link",
  ]);
  let logicRules: AssistantLogicRule[] | undefined = undefined;
  if (Array.isArray(obj.logicRules)) {
    const parsedRules: AssistantLogicRule[] = [];
    for (let i = 0; i < Math.min(obj.logicRules.length, MAX_LOGIC_RULES); i++) {
      const entry = obj.logicRules[i];
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const rec = entry as Record<string, unknown>;
      const ruleId =
        sanitizePlainText(rec.id, 48).replace(/[^a-zA-Z0-9_-]/g, "") || `rule_${i + 1}`;
      const ruleName = sanitizePlainText(rec.name, 100);
      const triggerKeywords = sanitizePlainText(rec.triggerKeywords, 240);
      const actionValue = sanitizePlainText(rec.actionValue, 400);
      if (ruleName.length < 2 || triggerKeywords.length < 2 || actionValue.length < 2) continue;
      const actRaw = sanitizePlainText(rec.actionType, 36) as LogicRuleActionType;
      const actionType: LogicRuleActionType = validRuleActions.has(actRaw)
        ? actRaw
        : "prioritize_category";
      const rScope: KnowledgeRuleScope = rec.scope === "specific" ? "specific" : "all";
      const rBotIds = Array.isArray(rec.assignedBotIds)
        ? Array.from(
            new Set(
              rec.assignedBotIds
                .map((b) => sanitizePlainText(b, 48).replace(/[^a-zA-Z0-9_-]/g, ""))
                .filter(Boolean)
            )
          ).slice(0, MAX_TEAM_BOTS)
        : [];
      parsedRules.push({
        id: ruleId,
        name: ruleName,
        triggerKeywords,
        actionType,
        actionValue,
        scope: rScope === "specific" && rBotIds.length > 0 ? "specific" : "all",
        ...(rScope === "specific" && rBotIds.length > 0 ? { assignedBotIds: rBotIds } : {}),
        active: rec.active !== false,
        updatedAt: sanitizePlainText(rec.updatedAt, 40) || new Date().toISOString(),
      });
    }
    logicRules = parsedRules;
  }

  return {
    ok: true,
    data: {
      name,
      roleCategory,
      customRoleTitle,
      roleDescription,
      industry,
      goal,
      avatarTone,
      tasks,
      otherTasks,
      detailedResponsibilities,
      whenToAskQuestions,
      serviceRules,
      targetAudiences,
      otherAudience,
      personalityTraits,
      personalityIntensities,
      formality,
      language,
      styleSettings,
      businessProfileId,
      companyName,
      companyDescription,
      offerSummary,
      productsAndServices,
      keyInformation,
      pricingInfo,
      contactInfo,
      serviceArea,
      businessHours,
      faq,
      knowledgeTiles,
      ...(knowledgeBooks !== undefined ? { knowledgeBooks } : {}),
      linkedDocumentIds,
      greeting,
      guardrails,
      customRestrictions,
      fallbackBehavior,
      escalationTopics,
      preferredModelId,
      voicePerspective,
      ...(teamBots !== undefined ? { teamBots } : {}),
      ...(activeBotId ? { activeBotId } : {}),
      ...(logicRules !== undefined ? { logicRules } : {}),
    },
  };
}

export function validateBusinessProfileConfig(
  raw: unknown
): { ok: true; data: BusinessProfileConfig } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Nieprawidlowy obiekt profilu firmy." };
  }
  const securityCheck = assertNoForbiddenClientFields(raw);
  if (!securityCheck.ok) {
    return { ok: false, error: "Wykryto niedozwolone pole lub wzorzec klucza API w profilu firmy." };
  }
  const obj = raw as Record<string, unknown>;
  const companyName = sanitizePlainText(obj.companyName, 120);
  if (companyName.length < 2) {
    return { ok: false, error: "Podaj nazwe firmy (minimum 2 znaki)." };
  }
  return {
    ok: true,
    data: {
      companyName,
      industry: sanitizePlainText(obj.industry, 120),
      companyDescription: sanitizePlainText(obj.companyDescription, 1500),
      offerSummary: sanitizePlainText(obj.offerSummary, 1500),
      productsAndServices: sanitizePlainText(obj.productsAndServices, 1500),
      keyInformation: sanitizePlainText(obj.keyInformation, 1200),
      pricingInfo: sanitizePlainText(obj.pricingInfo, 1200),
      contactInfo: sanitizePlainText(obj.contactInfo, 500),
      serviceArea: sanitizePlainText(obj.serviceArea, 300),
      businessHours: sanitizePlainText(obj.businessHours, 200),
      serviceRules: sanitizePlainText(obj.serviceRules, 800),
    },
  };
}

export function getRoleLabel(role: AssistantRoleCategory, customRoleTitle?: string): string {
  if (role === "other" && customRoleTitle?.trim()) return customRoleTitle.trim();
  return ROLE_CATEGORY_OPTIONS.find((r) => r.id === role)?.label ?? "Asystent AI";
}

export function buildDeterministicAssistantId(uid: string, generation: number): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  const gen = Math.max(1, Math.floor(generation));
  return `asst_${safeUid}_g${gen}`;
}

/**
 * Always returns 1..MAX_TEAM_BOTS (3) bots for an account profile.
 * If the profile predates Multi-Bot Team, synthesizes the primary bot cleanly from base profile fields.
 */
export function resolveEffectiveTeamBots(profile: AssistantProfileConfig): AssistantTeamBot[] {
  if (Array.isArray(profile.teamBots) && profile.teamBots.length > 0) {
    return profile.teamBots.slice(0, MAX_TEAM_BOTS);
  }
  return [
    {
      id: "bot_main",
      name: profile.name || "Glowny Asystent Firmy",
      rolePreset: "full_expert",
      voicePerspective: profile.voicePerspective ?? "company",
      roleSubtitle: getRoleLabel(profile.roleCategory, profile.customRoleTitle),
      instructions: profile.roleDescription || profile.goal || "",
      greeting: profile.greeting || "Dzien dobry! W czym mozemy pomoc?",
      avatarTone: profile.avatarTone || "amber",
      active: true,
      updatedAt: new Date(0).toISOString(),
    },
  ];
}

export function resolveActiveTeamBot(
  profile: AssistantProfileConfig,
  requestedBotId?: string | null
): AssistantTeamBot {
  const bots = resolveEffectiveTeamBots(profile);
  const targetId = requestedBotId || profile.activeBotId;
  if (targetId) {
    const found = bots.find((b) => b.id === targetId);
    if (found) return found;
  }
  return bots[0];
}

/**
 * Determines whether a knowledge tile or book is visible to a given bot.
 * Rules with scope !== "specific" (default "all") are shared across the entire company team.
 */
export function isKnowledgeItemVisibleForBot(
  item: { scope?: KnowledgeRuleScope; assignedBotIds?: string[] },
  botId?: string | null
): boolean {
  if (!botId) return true;
  if (item.scope !== "specific") return true;
  if (!Array.isArray(item.assignedBotIds) || item.assignedBotIds.length === 0) return true;
  return item.assignedBotIds.includes(botId);
}
