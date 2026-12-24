/**
 * Phase 23 Central AI Agent Tool Registry.
 *
 * Security invariants:
 * - Strict server-side allowlist of exactly 7 approved tools (no arbitrary URLs/functions/eval).
 * - Prototype pollution keys (`__proto__`, `constructor`, `prototype`) are unconditionally rejected.
 * - Effective availability is strictly the intersection of:
 *   env feature flags & admin kill switches & owner toggle & assistant active status.
 * - Zero unbuilt external integrations (payments, CRM mutations, contract sending, arbitrary email)
 *   are exposed in the registry.
 */

import type { ManagedAiProviderId } from "./aiProviderRegistry";
import type {
  AgentAdminPolicy,
  AgentFeatureFlags,
  AgentToolDefinition,
  AgentToolId,
  AgentToolPermissionSettings,
  JsonSchemaFieldSpec,
} from "./agentTypes";

const ALL_MANAGED_PROVIDERS: readonly ManagedAiProviderId[] = [
  "gemini",
  "groq",
  "cloudflare_workers_ai",
  "openrouter",
];

export const AGENT_TOOL_REGISTRY: Readonly<Record<AgentToolId, AgentToolDefinition>> = {
  search_knowledge_base: {
    toolId: "search_knowledge_base",
    displayName: "Wyszukiwanie w Bazie wiedzy",
    description:
      "Przeszukuje zweryfikowane dokumenty i fragmenty Bazy wiedzy wylacznie biezacego asystenta.",
    category: "knowledge",
    inputSchema: {
      query: { type: "string", required: true, minLength: 2, maxLength: 400, description: "Pytanie do bazy wiedzy" },
      language: { type: "string", enumValues: ["pl", "en", "auto"], description: "Jezyk zapytania" },
      category: { type: "string", maxLength: 60, description: "Opcjonalna kategoria" },
    },
    outputSchema: {
      citations: "array<KnowledgeSourceCitation>",
      insufficientEvidence: "boolean",
    },
    permissionScope: "public_session",
    executionMode: "sync_read",
    sideEffectLevel: "READ_ONLY",
    confirmationRequired: false,
    enabled: true,
    allowedProviders: ALL_MANAGED_PROVIDERS,
    timeoutMs: 8_000,
    maxRetries: 1,
    rateLimitPerMinute: 20,
    auditPolicy: "metadata_only",
    requiredFlag: "AI_AGENT_TOOLS_ENABLED",
  },

  get_business_information: {
    toolId: "get_business_information",
    displayName: "Informacje o firmie",
    description:
      "Pobiera zatwierdzony opis firmy, oferte, godziny pracy, obszar dzialania i dane kontaktowe.",
    category: "business_info",
    inputSchema: {
      section: {
        type: "string",
        enumValues: ["all", "company", "offer", "hours", "contact", "service_area", "pricing"],
        description: "Zakres informacji firmowych",
      },
    },
    outputSchema: {
      fields: "Record<string, string>",
      missingFields: "string[]",
    },
    permissionScope: "public_session",
    executionMode: "sync_read",
    sideEffectLevel: "READ_ONLY",
    confirmationRequired: false,
    enabled: true,
    allowedProviders: ALL_MANAGED_PROVIDERS,
    timeoutMs: 4_000,
    maxRetries: 0,
    rateLimitPerMinute: 20,
    auditPolicy: "metadata_only",
    requiredFlag: "AI_AGENT_TOOLS_ENABLED",
  },

  search_products_and_services: {
    toolId: "search_products_and_services",
    displayName: "Produkty i uslugi",
    description:
      "Wyszukuje produkty, uslugi i zweryfikowane informacje w Bazie wiedzy oraz FAQ bez dopisywania cen.",
    category: "knowledge",
    inputSchema: {
      query: { type: "string", required: true, minLength: 2, maxLength: 300, description: "Nazwa produktu lub uslugi" },
    },
    outputSchema: {
      items: "array<{ title, excerpt, source, chunkId }>",
      insufficientEvidence: "boolean",
    },
    permissionScope: "public_session",
    executionMode: "sync_read",
    sideEffectLevel: "READ_ONLY",
    confirmationRequired: false,
    enabled: true,
    allowedProviders: ALL_MANAGED_PROVIDERS,
    timeoutMs: 8_000,
    maxRetries: 1,
    rateLimitPerMinute: 20,
    auditPolicy: "metadata_only",
    requiredFlag: "AI_AGENT_TOOLS_ENABLED",
  },

  get_faq_answer: {
    toolId: "get_faq_answer",
    displayName: "Dokladna odpowiedz z FAQ",
    description: "Wyszukuje zatwierdzona odpowiedz w FAQ skonfigurowanym przez wlasciciela.",
    category: "customer_support",
    inputSchema: {
      question: { type: "string", required: true, minLength: 2, maxLength: 300, description: "Pytanie klienta" },
    },
    outputSchema: {
      matched: "boolean",
      answer: "string | null",
      question: "string | null",
      category: "string | null",
    },
    permissionScope: "public_session",
    executionMode: "sync_read",
    sideEffectLevel: "READ_ONLY",
    confirmationRequired: false,
    enabled: true,
    allowedProviders: ALL_MANAGED_PROVIDERS,
    timeoutMs: 4_000,
    maxRetries: 0,
    rateLimitPerMinute: 25,
    auditPolicy: "metadata_only",
    requiredFlag: "AI_AGENT_TOOLS_ENABLED",
  },

  create_customer_lead: {
    toolId: "create_customer_lead",
    displayName: "Utworzenie zapytania klienta (Lead)",
    description:
      "Tworzy zapytanie kontaktowe w skrzynce wlasciciela wylacznie po swiadomym potwierdzeniu klienta.",
    category: "lead_capture",
    inputSchema: {
      name: { type: "string", required: true, minLength: 2, maxLength: 100, description: "Imie lub nazwa" },
      email: { type: "string", maxLength: 160, description: "Adres e-mail (opcjonalny gdy podano telefon)" },
      phone: { type: "string", maxLength: 32, description: "Numer telefonu (opcjonalny gdy podano e-mail)" },
      subject: { type: "string", required: true, minLength: 3, maxLength: 140, description: "Temat zapytania" },
      message: { type: "string", required: true, minLength: 5, maxLength: 2000, description: "Tresc zapytania" },
      preferredContactMethod: {
        type: "string",
        enumValues: ["email", "phone", "either"],
        description: "Preferowana forma kontaktu",
      },
      consentGranted: { type: "boolean", required: true, description: "Jawna zgoda na przekazanie firmie" },
      idempotencyKey: { type: "string", required: true, minLength: 8, maxLength: 80, description: "Klucz idempotencji" },
    },
    outputSchema: {
      leadId: "string",
      status: "LeadStatus",
      deduplicated: "boolean",
    },
    permissionScope: "public_session",
    executionMode: "confirmed_write",
    sideEffectLevel: "INTERNAL_WRITE",
    confirmationRequired: true,
    enabled: true,
    allowedProviders: ALL_MANAGED_PROVIDERS,
    timeoutMs: 6_000,
    maxRetries: 0,
    rateLimitPerMinute: 4,
    auditPolicy: "lead_minimal",
    requiredFlag: "AI_LEAD_CAPTURE_ENABLED",
  },

  request_human_handoff: {
    toolId: "request_human_handoff",
    displayName: "Przekazanie sprawy czlowiekowi",
    description:
      "Tworzy zgloszenie handoff (waiting_for_human) w panelu spraw wlasciciela po potwierdzeniu klienta.",
    category: "human_handoff",
    inputSchema: {
      reason: { type: "string", required: true, minLength: 3, maxLength: 300, description: "Powod przekazania" },
      priority: {
        type: "string",
        enumValues: ["low", "normal", "high", "urgent"],
        description: "Priorytet zgloszenia",
      },
      subject: { type: "string", maxLength: 140, description: "Tytul sprawy" },
      customerSummary: {
        type: "string",
        required: true,
        minLength: 5,
        maxLength: 1200,
        description: "Podsumowanie sprawy (oznaczane jako niezweryfikowane AI)",
      },
      requestedContactMethod: {
        type: "string",
        enumValues: ["email", "phone", "either"],
        description: "Preferowany sposob kontaktu",
      },
      contactEmail: { type: "string", maxLength: 160, description: "Opcjonalny e-mail" },
      contactPhone: { type: "string", maxLength: 32, description: "Opcjonalny telefon" },
      consentGranted: { type: "boolean", required: true, description: "Jawna zgoda klienta" },
      idempotencyKey: { type: "string", required: true, minLength: 8, maxLength: 80, description: "Klucz idempotencji" },
    },
    outputSchema: {
      handoffId: "string",
      status: "waiting_for_human",
      deduplicated: "boolean",
    },
    permissionScope: "public_session",
    executionMode: "confirmed_write",
    sideEffectLevel: "INTERNAL_WRITE",
    confirmationRequired: true,
    enabled: true,
    allowedProviders: ALL_MANAGED_PROVIDERS,
    timeoutMs: 6_000,
    maxRetries: 0,
    rateLimitPerMinute: 4,
    auditPolicy: "lead_minimal",
    requiredFlag: "AI_HUMAN_HANDOFF_ENABLED",
  },

  get_handoff_status: {
    toolId: "get_handoff_status",
    displayName: "Status zgloszenia klienta",
    description: "Zwraca status wylacznie wlasnej sprawy klienta powiazanej z biezaca sesja.",
    category: "human_handoff",
    inputSchema: {
      handoffId: { type: "string", required: true, minLength: 5, maxLength: 64, description: "Identyfikator sprawy" },
    },
    outputSchema: {
      found: "boolean",
      status: "HandoffStatus | null",
      updatedAt: "string | null",
    },
    permissionScope: "public_session",
    executionMode: "sync_read",
    sideEffectLevel: "READ_ONLY",
    confirmationRequired: false,
    enabled: true,
    allowedProviders: ALL_MANAGED_PROVIDERS,
    timeoutMs: 4_000,
    maxRetries: 0,
    rateLimitPerMinute: 12,
    auditPolicy: "metadata_only",
    requiredFlag: "AI_HUMAN_HANDOFF_ENABLED",
  },
};

export const AGENT_TOOL_IDS = Object.keys(AGENT_TOOL_REGISTRY) as AgentToolId[];

const FORBIDDEN_ARG_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "ownerUid",
  "tenantId",
  "tenantScope",
  "assistantId",
  "apiKey",
  "baseUrl",
  "secretReference",
  "permissionScope",
]);

export function isKnownAgentToolId(id: string): id is AgentToolId {
  return Object.prototype.hasOwnProperty.call(AGENT_TOOL_REGISTRY, id);
}

export function createDefaultOwnerToolPermissions(
  assistantId: string,
  ownerUid: string
): AgentToolPermissionSettings {
  return {
    assistantId,
    ownerUid,
    enabledTools: {
      search_knowledge_base: true,
      get_business_information: true,
      search_products_and_services: true,
      get_faq_answer: true,
      create_customer_lead: false, // Owner opts in intentionally
      request_human_handoff: false,
      get_handoff_status: false,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function evaluateToolAvailability(params: {
  toolId: AgentToolId;
  flags: AgentFeatureFlags;
  adminPolicy: AgentAdminPolicy;
  ownerPermissions: AgentToolPermissionSettings | null;
  assistantId: string;
  assistantActive: boolean;
  provider?: ManagedAiProviderId;
}): { allowed: boolean; reasonCode: string | null; reasonMessage: string | null } {
  const def = AGENT_TOOL_REGISTRY[params.toolId];
  if (!def || !def.enabled) {
    return { allowed: false, reasonCode: "TOOL_GLOBALLY_DISABLED", reasonMessage: "Narzedzie jest wylaczone." };
  }
  if (!params.assistantActive) {
    return { allowed: false, reasonCode: "ASSISTANT_INACTIVE", reasonMessage: "Asystent nie jest aktywny." };
  }
  if (params.adminPolicy.suspendedAssistantIds.includes(params.assistantId)) {
    return { allowed: false, reasonCode: "ASSISTANT_SUSPENDED", reasonMessage: "Asystent zostal zawieszony." };
  }
  if (params.adminPolicy.globalToolKillSwitch) {
    return { allowed: false, reasonCode: "GLOBAL_KILL_SWITCH", reasonMessage: "Globalny kill switch narzedzi jest aktywny." };
  }
  if (
    def.sideEffectLevel !== "READ_ONLY" &&
    params.adminPolicy.globalSideEffectKillSwitch
  ) {
    return {
      allowed: false,
      reasonCode: "SIDE_EFFECT_KILL_SWITCH",
      reasonMessage: "Operacje zapisujace i zewnetrzne zostaly wstrzymane przez administratora.",
    };
  }
  if (
    params.toolId === "create_customer_lead" &&
    params.adminPolicy.leadCaptureKillSwitch
  ) {
    return {
      allowed: false,
      reasonCode: "LEAD_CAPTURE_DISABLED",
      reasonMessage: "Zbieranie leadow zostalo globalnie wstrzymane.",
    };
  }
  if (params.adminPolicy.disabledTools.includes(params.toolId)) {
    return {
      allowed: false,
      reasonCode: "TOOL_ADMIN_DISABLED",
      reasonMessage: "Narzedzie zostalo wylaczone przez administratora.",
    };
  }
  if (!params.flags.AI_AGENT_TOOLS_ENABLED) {
    return {
      allowed: false,
      reasonCode: "FLAG_AI_AGENT_TOOLS_DISABLED",
      reasonMessage: "Flaga AI_AGENT_TOOLS_ENABLED jest wylaczona.",
    };
  }
  if (!params.flags[def.requiredFlag]) {
    return {
      allowed: false,
      reasonCode: `FLAG_${def.requiredFlag}_DISABLED`,
      reasonMessage: `Flaga ${def.requiredFlag} jest wylaczona.`,
    };
  }
  if (params.provider && !def.allowedProviders.includes(params.provider)) {
    return {
      allowed: false,
      reasonCode: "PROVIDER_NOT_ALLOWED",
      reasonMessage: "Ten dostawca AI nie jest dopuszczony dla wybranego narzedzia.",
    };
  }
  if (params.ownerPermissions && params.ownerPermissions.enabledTools[params.toolId] !== true) {
    return {
      allowed: false,
      reasonCode: "TOOL_OWNER_DISABLED",
      reasonMessage: "Wlasciciel nie wlaczyl tego narzedzia dla asystenta.",
    };
  }
  return { allowed: true, reasonCode: null, reasonMessage: null };
}

function validateSingleField(
  key: string,
  spec: JsonSchemaFieldSpec,
  value: unknown
): { ok: true; value: unknown } | { ok: false; error: string } {
  if (value === undefined || value === null || value === "") {
    if (spec.required) {
      return { ok: false, error: `Brak wymaganego pola '${key}'.` };
    }
    return { ok: true, value: undefined };
  }

  if (spec.type === "string") {
    if (typeof value !== "string") {
      return { ok: false, error: `Pole '${key}' musi byc tekstem.` };
    }
    const clean = value.replace(/\u0000/g, "").trim();
    if (spec.minLength !== undefined && clean.length < spec.minLength) {
      return { ok: false, error: `Pole '${key}' jest za krotkie (min. ${spec.minLength}).` };
    }
    if (spec.maxLength !== undefined && clean.length > spec.maxLength) {
      return { ok: false, error: `Pole '${key}' przekracza maksymalna dlugosc (${spec.maxLength}).` };
    }
    if (spec.enumValues && !spec.enumValues.includes(clean)) {
      return { ok: false, error: `Niedozwolona wartosc pola '${key}'.` };
    }
    return { ok: true, value: clean };
  }

  if (spec.type === "boolean") {
    if (typeof value !== "boolean") {
      return { ok: false, error: `Pole '${key}' musi byc wartoscia logiczna.` };
    }
    return { ok: true, value };
  }

  if (spec.type === "number") {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return { ok: false, error: `Pole '${key}' musi byc liczba.` };
    }
    return { ok: true, value };
  }

  return { ok: false, error: `Nieobslugiwany typ pola '${key}'.` };
}

export function validateToolArguments(
  toolDef: AgentToolDefinition,
  rawArgs: unknown,
  maxBytes = 8 * 1024
): { ok: true; args: Record<string, unknown> } | { ok: false; code: string; error: string } {
  if (!rawArgs || typeof rawArgs !== "object" || Array.isArray(rawArgs)) {
    return { ok: false, code: "INVALID_ARGS_OBJECT", error: "Argumenty narzedzia musza byc obiektem JSON." };
  }

  const serializedLen = new TextEncoder().encode(JSON.stringify(rawArgs)).byteLength;
  if (serializedLen > maxBytes) {
    return { ok: false, code: "ARGS_TOO_LARGE", error: "Argumenty narzedzia przekraczaja limit rozmiaru." };
  }

  const inputObj = rawArgs as Record<string, unknown>;
  for (const key of Object.keys(inputObj)) {
    if (FORBIDDEN_ARG_KEYS.has(key)) {
      return {
        ok: false,
        code: "FORBIDDEN_ARG_KEY",
        error: `Pole '${key}' jest zablokowane i zarzadzane wylacznie po stronie serwera.`,
      };
    }
    if (!Object.prototype.hasOwnProperty.call(toolDef.inputSchema, key)) {
      return {
        ok: false,
        code: "UNKNOWN_ARG_KEY",
        error: `Nieznane pole '${key}' w schemacie narzedzia.`,
      };
    }
  }

  const cleaned: Record<string, unknown> = {};
  for (const [key, spec] of Object.entries(toolDef.inputSchema)) {
    const res = validateSingleField(key, spec, inputObj[key]);
    if (!res.ok) {
      return { ok: false, code: "SCHEMA_VALIDATION_FAILED", error: res.error };
    }
    if (res.value !== undefined) {
      cleaned[key] = res.value;
    }
  }

  return { ok: true, args: cleaned };
}
