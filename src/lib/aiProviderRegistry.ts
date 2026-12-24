/**
 * Central AI Provider Registry, verified official model catalog,
 * and strict allowlist of Cloudflare secret / AI bindings.
 *
 * Security & architecture invariants:
 * - Supports extensible provider definitions without rewriting the admin UI.
 * - Strictly distinguishes API-key providers from Cloudflare Worker binding providers.
 * - Never permits arbitrary `env[userInput]` access or arbitrary provider URLs.
 * - Keeps pricing/quota metadata explicitly versioned and honest.
 */

export type ManagedAiProviderId =
  | "gemini"
  | "groq"
  | "cloudflare_workers_ai"
  | "openrouter";

export type ProviderIntegrationType = "api_key" | "cloudflare_binding";

export type ProviderBillingModel =
  | "google_cloud_project_tier"
  | "groq_org_token_rate"
  | "cloudflare_neurons_daily_pool"
  | "openrouter_credits_and_key_budget";

export type ProviderQuotaScope =
  | "key"
  | "project"
  | "organization"
  | "account"
  | "unknown";

export type SecretBindingMechanism =
  | "cloudflare_secrets_store"
  | "cloudflare_worker_secret"
  | "cloudflare_ai_binding";

export type ConnectionTestStrategy =
  | "zero_token_models_list"
  | "zero_token_key_info"
  | "binding_presence_check";

export interface AllowlistedBindingSpec {
  bindingName: string;
  provider: ManagedAiProviderId;
  mechanism: SecretBindingMechanism;
  environmentHint: "production" | "staging" | "development" | "any";
  description: string;
  legacyLisekManaged?: boolean;
}

export interface AiModelCatalogEntry {
  modelId: string;
  displayName: string;
  provider: ManagedAiProviderId;
  capabilities: readonly ("chat" | "structured_json" | "tool_calling" | "fast_inference" | "reasoning")[];
  supportedInput: readonly ("text" | "image" | "document")[];
  supportedOutput: readonly ("text" | "json")[];
  contextWindow: number | null;
  maxOutputTokens: number | null;
  status: "active" | "preview" | "deprecated";
  source: "official_docs_catalog";
  lastVerifiedAt: string;
  notes: string;
}

export interface AiProviderDefinition {
  id: ManagedAiProviderId;
  displayName: string;
  shortName: string;
  description: string;
  integrationType: ProviderIntegrationType;
  billingModel: ProviderBillingModel;
  defaultQuotaScope: ProviderQuotaScope;
  quotaGovernanceNote: string;
  usageReportingSupport: "response_usage_tokens" | "key_endpoint_and_tokens" | "neurons_account_level";
  connectionTestStrategy: ConnectionTestStrategy;
  connectionTestConsumesTokens: boolean;
  trustedHostname: string | null;
  testEndpointUrl: string | null;
  docsUrl: string;
  pricingVersion: string;
  pricingNote: string;
  supportsMultipleKeys: boolean;
}

export const AI_PROVIDER_PRICING_VERSION = "2026-12-v1";

/**
 * Central provider registry. Adding a new provider requires registering it here
 * plus adding its allowlisted bindings and test strategy.
 */
export const AI_PROVIDER_REGISTRY: Readonly<Record<ManagedAiProviderId, AiProviderDefinition>> = {
  gemini: {
    id: "gemini",
    displayName: "Google Gemini API",
    shortName: "Gemini",
    description:
      "Modele Gemini 2.5 (Flash, Pro, Flash-Lite) dostepne przez klucz API z autoryzacja w naglowku x-goog-api-key.",
    integrationType: "api_key",
    billingModel: "google_cloud_project_tier",
    defaultQuotaScope: "project",
    quotaGovernanceNote:
      "Limity RPM/TPM/RPD w Google AI Studio i Cloud sa liczone na poziomie projektu Google Cloud, a nie pojedynczego klucza API.",
    usageReportingSupport: "response_usage_tokens",
    connectionTestStrategy: "zero_token_models_list",
    connectionTestConsumesTokens: false,
    trustedHostname: "generativelanguage.googleapis.com",
    testEndpointUrl: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",
    docsUrl: "https://ai.google.dev/gemini-api/docs/rate-limits",
    pricingVersion: AI_PROVIDER_PRICING_VERSION,
    pricingNote:
      "Free tier ma dzienne limity RPD (reset o polnocy czasu pacyficznego); plany platne skaluja sie wg Tier 1-3 na koncie billingowym Google Cloud.",
    supportsMultipleKeys: true,
  },
  groq: {
    id: "groq",
    displayName: "Groq API",
    shortName: "Groq",
    description:
      "Ultraszybka inferencja modeli open-weight (Llama 3.3, GPT-OSS) przez API zgodne z OpenAI.",
    integrationType: "api_key",
    billingModel: "groq_org_token_rate",
    defaultQuotaScope: "organization",
    quotaGovernanceNote:
      "Limity RPM/RPD/TPM/TPD w Groq obowiazuja na poziomie calej organizacji - wiele projektow i kluczy w tej samej organizacji wspoldzieli pule.",
    usageReportingSupport: "response_usage_tokens",
    connectionTestStrategy: "zero_token_models_list",
    connectionTestConsumesTokens: false,
    trustedHostname: "api.groq.com",
    testEndpointUrl: "https://api.groq.com/openai/v1/models",
    docsUrl: "https://console.groq.com/docs/rate-limits",
    pricingVersion: AI_PROVIDER_PRICING_VERSION,
    pricingNote:
      "Projekty izoluja klucze i raportowanie kosztow, lecz limity szybkosci i tokenow sa wspolne dla calej organizacji Groq.",
    supportsMultipleKeys: true,
  },
  cloudflare_workers_ai: {
    id: "cloudflare_workers_ai",
    displayName: "Cloudflare Workers AI",
    shortName: "Cloudflare AI",
    description:
      "Natywna inferencja GPU uruchamiana wewnatrz Cloudflare Worker przez binding env.AI.run() bez osobnego klucza API.",
    integrationType: "cloudflare_binding",
    billingModel: "cloudflare_neurons_daily_pool",
    defaultQuotaScope: "account",
    quotaGovernanceNote:
      "Pula 10 000 darmowych Neuronow dziennie (reset 00:00 UTC) jest wspolna dla calego konta Cloudflare i wszystkich modeli Workers AI.",
    usageReportingSupport: "neurons_account_level",
    connectionTestStrategy: "binding_presence_check",
    connectionTestConsumesTokens: false,
    trustedHostname: null,
    testEndpointUrl: null,
    docsUrl: "https://developers.cloudflare.com/workers-ai/platform/pricing/",
    pricingVersion: AI_PROVIDER_PRICING_VERSION,
    pricingNote:
      "10 000 darmowych Neuronow dziennie na konto; powyzej limitu w planie Workers Paid rozliczenie $0.011 / 1 000 Neuronow.",
    supportsMultipleKeys: true,
  },
  openrouter: {
    id: "openrouter",
    displayName: "OpenRouter",
    shortName: "OpenRouter",
    description:
      "Wielodostawcowy router API z dostepem do modeli Google, OpenAI, Anthropic i Meta oraz oddzielnymi budzetami na klucz.",
    integrationType: "api_key",
    billingModel: "openrouter_credits_and_key_budget",
    defaultQuotaScope: "account",
    quotaGovernanceNote:
      "Modele platne korzystaja ze wspolnego salda kredytow konta oraz opcjonalnego limitu per klucz (GET /api/v1/key); warianty :free maja sztywne limity dzienne konta.",
    usageReportingSupport: "key_endpoint_and_tokens",
    connectionTestStrategy: "zero_token_key_info",
    connectionTestConsumesTokens: false,
    trustedHostname: "openrouter.ai",
    testEndpointUrl: "https://openrouter.ai/api/v1/key",
    docsUrl: "https://openrouter.ai/docs/api-reference/limits",
    pricingVersion: AI_PROVIDER_PRICING_VERSION,
    pricingNote:
      "GET /api/v1/key zwraca zuzycie i limity danego klucza bez generowania tokenow; warianty :free podlegaja limitom 20 RPM i 50/1000 RPD.",
    supportsMultipleKeys: true,
  },
};

export const AI_PROVIDER_LIST: readonly AiProviderDefinition[] = [
  AI_PROVIDER_REGISTRY.gemini,
  AI_PROVIDER_REGISTRY.groq,
  AI_PROVIDER_REGISTRY.cloudflare_workers_ai,
  AI_PROVIDER_REGISTRY.openrouter,
];

export function isManagedAiProviderId(raw: unknown): raw is ManagedAiProviderId {
  return (
    typeof raw === "string" &&
    Object.prototype.hasOwnProperty.call(AI_PROVIDER_REGISTRY, raw)
  );
}

/**
 * Strict allowlist of server-side secret / binding names.
 * No dynamic `env[arbitraryName]` lookup is ever allowed.
 */
export const ALLOWLISTED_SECRET_BINDINGS: readonly AllowlistedBindingSpec[] = [
  // Google Gemini - Worker Secrets & Secrets Store
  {
    bindingName: "GEMINI_API_KEY",
    provider: "gemini",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "production",
    description: "Istniejacy sekret Worker Env (uzywany rowniez przez obecnego Liska AI - nie modyfikowany automatycznie).",
    legacyLisekManaged: true,
  },
  {
    bindingName: "GEMINI_API_KEY_PRIMARY",
    provider: "gemini",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "production",
    description: "Dedykowany sekret Worker Env dla glownego konta Gemini nowej platformy AI.",
  },
  {
    bindingName: "GEMINI_API_KEY_BACKUP",
    provider: "gemini",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "production",
    description: "Zapasowy sekret Worker Env dla osobnego projektu Google Cloud Gemini.",
  },
  {
    bindingName: "GEMINI_API_KEY_PROJECT_2",
    provider: "gemini",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "production",
    description: "Dodatkowy projekt Google Cloud Gemini (np. rozdzielenie kosztow dzialow).",
  },
  {
    bindingName: "GEMINI_API_KEY_TEST",
    provider: "gemini",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "development",
    description: "Sekret testowy / staging dla Google Gemini.",
  },
  {
    bindingName: "SS_GEMINI_PRIMARY",
    provider: "gemini",
    mechanism: "cloudflare_secrets_store",
    environmentHint: "production",
    description: "Binding Cloudflare Secrets Store (async env.SS_GEMINI_PRIMARY.get()) - konto glowne.",
  },
  {
    bindingName: "SS_GEMINI_BACKUP",
    provider: "gemini",
    mechanism: "cloudflare_secrets_store",
    environmentHint: "production",
    description: "Binding Cloudflare Secrets Store (async env.SS_GEMINI_BACKUP.get()) - konto zapasowe.",
  },
  {
    bindingName: "SS_GEMINI_TEST",
    provider: "gemini",
    mechanism: "cloudflare_secrets_store",
    environmentHint: "staging",
    description: "Binding Cloudflare Secrets Store - projekt testowy.",
  },

  // Groq - Worker Secrets & Secrets Store
  {
    bindingName: "GROQ_API_KEY",
    provider: "groq",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "production",
    description: "Istniejacy sekret Worker Env (uzywany rowniez przez obecnego Liska AI - nie modyfikowany automatycznie).",
    legacyLisekManaged: true,
  },
  {
    bindingName: "GROQ_API_KEY_PRIMARY",
    provider: "groq",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "production",
    description: "Dedykowany sekret Worker Env dla glownego projektu Groq.",
  },
  {
    bindingName: "GROQ_API_KEY_BACKUP",
    provider: "groq",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "production",
    description: "Zapasowy klucz Groq (dla osobnej organizacji / budzetu).",
  },
  {
    bindingName: "GROQ_API_KEY_TEST",
    provider: "groq",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "development",
    description: "Sekret testowy Groq.",
  },
  {
    bindingName: "SS_GROQ_PRIMARY",
    provider: "groq",
    mechanism: "cloudflare_secrets_store",
    environmentHint: "production",
    description: "Binding Cloudflare Secrets Store (async env.SS_GROQ_PRIMARY.get()) - konto glowne Groq.",
  },
  {
    bindingName: "SS_GROQ_BACKUP",
    provider: "groq",
    mechanism: "cloudflare_secrets_store",
    environmentHint: "production",
    description: "Binding Cloudflare Secrets Store - konto zapasowe Groq.",
  },
  {
    bindingName: "SS_GROQ_TEST",
    provider: "groq",
    mechanism: "cloudflare_secrets_store",
    environmentHint: "staging",
    description: "Binding Cloudflare Secrets Store - projekt testowy Groq.",
  },

  // Cloudflare Workers AI - Native Worker Bindings (not API keys)
  {
    bindingName: "AI",
    provider: "cloudflare_workers_ai",
    mechanism: "cloudflare_ai_binding",
    environmentHint: "production",
    description: "Natywny binding Cloudflare Workers AI (`[ai] binding = \"AI\"` w wrangler.jsonc).",
  },
  {
    bindingName: "AI_STAGING",
    provider: "cloudflare_workers_ai",
    mechanism: "cloudflare_ai_binding",
    environmentHint: "staging",
    description: "Opcjonalny binding Workers AI dla srodowiska testowego/staging.",
  },

  // OpenRouter - Worker Secrets & Secrets Store
  {
    bindingName: "OPENROUTER_API_KEY",
    provider: "openrouter",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "production",
    description: "Glowny klucz OpenRouter w Worker Env.",
  },
  {
    bindingName: "OPENROUTER_API_KEY_BACKUP",
    provider: "openrouter",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "production",
    description: "Dodatkowy klucz OpenRouter (np. z osobnym limitem wydatkow na klucz).",
  },
  {
    bindingName: "OPENROUTER_API_KEY_TEST",
    provider: "openrouter",
    mechanism: "cloudflare_worker_secret",
    environmentHint: "development",
    description: "Klucz testowy OpenRouter.",
  },
  {
    bindingName: "SS_OPENROUTER_PRIMARY",
    provider: "openrouter",
    mechanism: "cloudflare_secrets_store",
    environmentHint: "production",
    description: "Binding Cloudflare Secrets Store (async env.SS_OPENROUTER_PRIMARY.get()) - konto glowne.",
  },
  {
    bindingName: "SS_OPENROUTER_BACKUP",
    provider: "openrouter",
    mechanism: "cloudflare_secrets_store",
    environmentHint: "production",
    description: "Binding Cloudflare Secrets Store - dodatkowy routing OpenRouter.",
  },
];

export const ALLOWLISTED_BINDINGS_BY_NAME: ReadonlyMap<string, AllowlistedBindingSpec> = new Map(
  ALLOWLISTED_SECRET_BINDINGS.map((spec) => [spec.bindingName, spec])
);

export function getAllowlistedBindingsForProvider(
  provider: ManagedAiProviderId
): readonly AllowlistedBindingSpec[] {
  return ALLOWLISTED_SECRET_BINDINGS.filter((b) => b.provider === provider);
}

export function isAllowlistedBindingForProvider(
  bindingName: string,
  provider: ManagedAiProviderId
): boolean {
  const spec = ALLOWLISTED_BINDINGS_BY_NAME.get(bindingName);
  return Boolean(spec && spec.provider === provider);
}

/**
 * Verified catalog of current official models (2026-12-24).
 * Note: Catalog availability is displayed separately from account-level verification.
 */
export const AI_MODEL_CATALOG: readonly AiModelCatalogEntry[] = [
  // Google Gemini
  {
    modelId: "gemini-2.5-flash",
    displayName: "Gemini 2.5 Flash",
    provider: "gemini",
    capabilities: ["chat", "structured_json", "tool_calling", "fast_inference", "reasoning"],
    supportedInput: ["text", "image", "document"],
    supportedOutput: ["text", "json"],
    contextWindow: 1_048_576,
    maxOutputTokens: 65_536,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Zalecany model podstawowy dla szybkich asystentow firmowych i analizy dokumentow.",
  },
  {
    modelId: "gemini-2.5-flash-lite",
    displayName: "Gemini 2.5 Flash-Lite",
    provider: "gemini",
    capabilities: ["chat", "structured_json", "fast_inference"],
    supportedInput: ["text", "image"],
    supportedOutput: ["text", "json"],
    contextWindow: 1_048_576,
    maxOutputTokens: 65_536,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Wariant o najnizszym koszcie i najnizszej latencji dla prostych zapytan i klasyfikacji.",
  },
  {
    modelId: "gemini-2.5-pro",
    displayName: "Gemini 2.5 Pro",
    provider: "gemini",
    capabilities: ["chat", "structured_json", "tool_calling", "reasoning"],
    supportedInput: ["text", "image", "document"],
    supportedOutput: ["text", "json"],
    contextWindow: 1_048_576,
    maxOutputTokens: 65_536,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Model wysokiej precyzji do zlozonego rozumowania; uwaga na mniejsze limity RPD na darmowym poziomie.",
  },
  {
    modelId: "gemini-flash-lite-latest",
    displayName: "Gemini Flash-Lite (Alias Lisek)",
    provider: "gemini",
    capabilities: ["chat", "fast_inference"],
    supportedInput: ["text"],
    supportedOutput: ["text"],
    contextWindow: 1_048_576,
    maxOutputTokens: 8_192,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Obecny alias uzywany przez istniejacego Liska AI (niezmieniany w PHASE 19).",
  },

  // Groq
  {
    modelId: "llama-3.3-70b-versatile",
    displayName: "Llama 3.3 70B Versatile",
    provider: "groq",
    capabilities: ["chat", "structured_json", "tool_calling", "reasoning"],
    supportedInput: ["text"],
    supportedOutput: ["text", "json"],
    contextWindow: 131_072,
    maxOutputTokens: 32_768,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Model open-weight 70B o wysokiej jakosci w jezyku polskim i szybkiej inferencji.",
  },
  {
    modelId: "openai/gpt-oss-20b",
    displayName: "OpenAI GPT-OSS 20B (Groq)",
    provider: "groq",
    capabilities: ["chat", "structured_json", "tool_calling", "fast_inference"],
    supportedInput: ["text"],
    supportedOutput: ["text", "json"],
    contextWindow: 131_072,
    maxOutputTokens: 65_536,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Kompaktowy model MoE (ok. 1000 tok/s) uzywany rowniez jako zapasowy w istniejacym Lisku AI.",
  },
  {
    modelId: "llama-3.1-8b-instant",
    displayName: "Llama 3.1 8B Instant",
    provider: "groq",
    capabilities: ["chat", "fast_inference"],
    supportedInput: ["text"],
    supportedOutput: ["text"],
    contextWindow: 131_072,
    maxOutputTokens: 8_192,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Ekonomiczny wariant do szybkich podpowiedzi i lekkich zadan pomocniczych.",
  },

  // Cloudflare Workers AI
  {
    modelId: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    displayName: "Llama 3.3 70B Instruct FP8 Fast",
    provider: "cloudflare_workers_ai",
    capabilities: ["chat", "structured_json", "reasoning"],
    supportedInput: ["text"],
    supportedOutput: ["text", "json"],
    contextWindow: 24_000,
    maxOutputTokens: 4_096,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Wysokiej jakosci model 70B w Workers AI; wyzsze zuzycie Neuronow (26 668 in / 204 805 out na 1M tokenow).",
  },
  {
    modelId: "@cf/meta/llama-3.1-8b-instruct-fast",
    displayName: "Llama 3.1 8B Instruct Fast",
    provider: "cloudflare_workers_ai",
    capabilities: ["chat", "fast_inference"],
    supportedInput: ["text"],
    supportedOutput: ["text"],
    contextWindow: 128_000,
    maxOutputTokens: 4_096,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Lekki model edge o niskim zuzyciu dziennej puli 10 000 darmowych Neuronow.",
  },
  {
    modelId: "@cf/meta/llama-3.2-3b-instruct",
    displayName: "Llama 3.2 3B Instruct",
    provider: "cloudflare_workers_ai",
    capabilities: ["chat", "fast_inference"],
    supportedInput: ["text"],
    supportedOutput: ["text"],
    contextWindow: 128_000,
    maxOutputTokens: 2_048,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Bardzo tani w Neuronach model pomocniczy do krotkich zadan klasyfikacyjnych.",
  },

  // OpenRouter
  {
    modelId: "google/gemini-2.5-flash",
    displayName: "Google Gemini 2.5 Flash (OpenRouter)",
    provider: "openrouter",
    capabilities: ["chat", "structured_json", "tool_calling", "fast_inference"],
    supportedInput: ["text", "image"],
    supportedOutput: ["text", "json"],
    contextWindow: 1_048_576,
    maxOutputTokens: 65_536,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Zapasowy routing do Gemini 2.5 Flash przez saldo kredytow OpenRouter.",
  },
  {
    modelId: "openai/gpt-4o-mini",
    displayName: "OpenAI GPT-4o Mini (OpenRouter)",
    provider: "openrouter",
    capabilities: ["chat", "structured_json", "tool_calling", "fast_inference"],
    supportedInput: ["text", "image"],
    supportedOutput: ["text", "json"],
    contextWindow: 128_000,
    maxOutputTokens: 16_384,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Stabilny model wielozadaniowy dostepny przez pojedynczy klucz OpenRouter.",
  },
  {
    modelId: "anthropic/claude-3.5-haiku",
    displayName: "Anthropic Claude 3.5 Haiku (OpenRouter)",
    provider: "openrouter",
    capabilities: ["chat", "structured_json", "tool_calling", "fast_inference"],
    supportedInput: ["text"],
    supportedOutput: ["text", "json"],
    contextWindow: 200_000,
    maxOutputTokens: 8_192,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Szybki model redakcyjny i analityczny dostepny w OpenRouter.",
  },
  {
    modelId: "meta-llama/llama-3.3-70b-instruct",
    displayName: "Meta Llama 3.3 70B Instruct (OpenRouter)",
    provider: "openrouter",
    capabilities: ["chat", "structured_json", "reasoning"],
    supportedInput: ["text"],
    supportedOutput: ["text", "json"],
    contextWindow: 131_072,
    maxOutputTokens: 16_384,
    status: "active",
    source: "official_docs_catalog",
    lastVerifiedAt: "2026-12-24",
    notes: "Wariant open-weight routowany przez OpenRouter z opcja limitu budzetu na klucz.",
  },
];

export function getModelsForProvider(provider: ManagedAiProviderId): readonly AiModelCatalogEntry[] {
  return AI_MODEL_CATALOG.filter((m) => m.provider === provider);
}

export function isKnownCatalogModel(provider: ManagedAiProviderId, modelId: string): boolean {
  return AI_MODEL_CATALOG.some((m) => m.provider === provider && m.modelId === modelId);
}
