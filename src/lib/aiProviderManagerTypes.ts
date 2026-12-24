/**
 * Domain types, strict metadata validators, secret-leak prevention guards,
 * and atomic key-profile transition helpers for AI Provider Manager.
 *
 * Security invariants:
 * - Zero raw API keys, secret values, credentials, or auth headers allowed in any record.
 * - `assertNoSecretFields` explicitly rejects secret-bearing payloads before validation or storage.
 * - Primary key assignment per (provider, environment) is strictly atomic.
 */

import {
  AI_PROVIDER_REGISTRY,
  isAllowlistedBindingForProvider,
  isManagedAiProviderId,
  type ManagedAiProviderId,
  type ProviderQuotaScope,
  type SecretBindingMechanism,
} from "./aiProviderRegistry";
import { validateModelName } from "./aiProviderGuard";

export type KeyEnvironment = "production" | "staging" | "development";

export type KeyUsageRole = "primary" | "backup" | "project" | "testing";

export type ProviderKeyStatus =
  | "pending_configuration"
  | "missing_secret"
  | "configured"
  | "active"
  | "disabled"
  | "connection_failed"
  | "authentication_failed"
  | "rate_limited"
  | "archived";

export type ConnectionTestStatus =
  | "connected"
  | "authentication_failed"
  | "provider_unavailable"
  | "rate_limited"
  | "missing_secret"
  | "missing_binding"
  | "timeout"
  | "not_tested";

export type UsageDataSource =
  | "provider_actual"
  | "calcupdf_local_counter"
  | "estimated"
  | "no_data";

export interface ProviderKeyRecord {
  id: string;
  displayName: string;
  provider: ManagedAiProviderId;
  accountLabel: string;
  projectLabel: string;
  environment: KeyEnvironment;
  usageRole: KeyUsageRole;
  secretReference: string;
  secretBindingName: string;
  status: ProviderKeyStatus;
  enabled: boolean;
  isPrimary: boolean;
  priority: number;
  allowedModels: string[];
  quotaScope: ProviderQuotaScope;
  quotaGroupId: string;
  quotaGroupLabel: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  lastConnectionTestAt: string | null;
  lastConnectionTestStatus: ConnectionTestStatus;
  lastConnectionLatencyMs: number | null;
  lastUsedAt: string | null;
  lastErrorCode: string | null;
}

export interface ProviderKeyInput {
  id?: string;
  displayName: string;
  provider: ManagedAiProviderId;
  accountLabel: string;
  projectLabel: string;
  environment: KeyEnvironment;
  usageRole: KeyUsageRole;
  secretReference: string;
  secretBindingName: string;
  enabled: boolean;
  isPrimary: boolean;
  priority: number;
  allowedModels: string[];
  quotaScope: ProviderQuotaScope;
  quotaGroupId: string;
  quotaGroupLabel: string;
  notes?: string;
}

export interface BindingRuntimeInfo {
  bindingName: string;
  provider: ManagedAiProviderId;
  mechanism: SecretBindingMechanism;
  available: boolean;
  runtimeSource: "cloudflare_secrets_store" | "worker_env" | "cloudflare_ai_binding" | "missing";
  environmentHint: "production" | "staging" | "development" | "any";
  description: string;
  legacyLisekManaged?: boolean;
}

export interface QuotaGroupSummary {
  quotaGroupId: string;
  quotaGroupLabel: string;
  provider: ManagedAiProviderId;
  quotaScope: ProviderQuotaScope;
  keyIds: string[];
  activeKeyCount: number;
  dailyRequestLimit: number | null;
  monthlyRequestLimit: number | null;
}

export interface UsageLedgerEntry {
  requestId: string;
  providerKeyId: string;
  quotaGroupId: string;
  provider: ManagedAiProviderId;
  model: string;
  assistantId: string | null;
  userUid: string | null;
  requestType: "connection_test" | "assistant_chat" | "system_task";
  dataSource: UsageDataSource;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  latencyMs: number;
  status: "ok" | "error" | "rate_limited" | "timeout";
  errorCode: string | null;
  createdAt: string;
  estimatedCostUsd: number | null;
  pricingVersion: string;
}

export interface AiProviderAuditEntry {
  id: string;
  actorUid: string;
  actorEmail: string | null;
  action:
    | "key_created"
    | "key_updated"
    | "key_renamed"
    | "key_enabled"
    | "key_disabled"
    | "key_primary_changed"
    | "key_archived"
    | "key_reactivated"
    | "connection_tested"
    | "limits_updated";
  targetType: "provider_key" | "limits" | "provider";
  targetId: string;
  targetLabel: string;
  outcome: "success" | "failed" | "denied";
  detail: string;
  createdAt: string;
}

export interface ConnectionTestResultPayload {
  ok: boolean;
  provider: ManagedAiProviderId;
  bindingName: string;
  keyId: string | null;
  status: ConnectionTestStatus;
  strategy: string;
  consumesTokens: boolean;
  latencyMs: number;
  checkedAt: string;
  message: string;
  errorCode: string | null;
  providerMetadata?: {
    modelsCount?: number;
    keyUsageUsd?: number | null;
    keyLimitUsd?: number | null;
    keyLimitRemainingUsd?: number | null;
    isFreeTier?: boolean | null;
  };
}

/**
 * Keys that must NEVER appear in metadata payloads, Firestore writes, or audit logs.
 */
export const FORBIDDEN_SECRET_FIELD_NAMES = [
  "apiKey",
  "api_key",
  "apikey",
  "secretValue",
  "secret_value",
  "secret",
  "rawCredential",
  "raw_credential",
  "authorizationHeader",
  "authorization_header",
  "authorization",
  "bearerToken",
  "bearer_token",
  "privateKey",
  "private_key",
  "rawKey",
  "raw_key",
  "cloudflareApiToken",
  "CLOUDFLARE_GLOBAL_API_TOKEN",
] as const;

const FORBIDDEN_SECRET_SET = new Set(
  FORBIDDEN_SECRET_FIELD_NAMES.map((k) => k.toLowerCase())
);

/**
 * Suspicious secret-value patterns that should never be stored even accidentally inside labels/notes.
 */
const RAW_SECRET_VALUE_PATTERNS: readonly RegExp[] = [
  /\bAIza[0-9A-Za-z_-]{20,}\b/,
  /\bgsk_[0-9A-Za-z]{20,}\b/,
  /\bsk-or-v1-[0-9a-fA-F]{20,}\b/,
  /\bsk-proj-[0-9A-Za-z_-]{20,}\b/,
  /\bsk-ant-[0-9A-Za-z_-]{20,}\b/,
  /\bBearer\s+[A-Za-z0-9._-]{20,}\b/i,
  /-----BEGIN\s+[A-Z ]*PRIVATE KEY-----/,
];

export function containsRawSecretPattern(text: string): boolean {
  if (!text) return false;
  return RAW_SECRET_VALUE_PATTERNS.some((re) => re.test(text));
}

/**
 * Recursively scans a payload to ensure zero secret fields or raw API key strings are present.
 */
export function assertNoSecretFields(
  input: unknown,
  pathPrefix = ""
): { ok: true } | { ok: false; field: string; reason: "FORBIDDEN_FIELD" | "RAW_SECRET_PATTERN" } {
  if (input === null || input === undefined) return { ok: true };

  if (typeof input === "string") {
    if (containsRawSecretPattern(input)) {
      return { ok: false, field: pathPrefix || "value", reason: "RAW_SECRET_PATTERN" };
    }
    return { ok: true };
  }

  if (Array.isArray(input)) {
    for (let i = 0; i < input.length; i++) {
      const check = assertNoSecretFields(input[i], `${pathPrefix}[${i}]`);
      if (!check.ok) return check;
    }
    return { ok: true };
  }

  if (typeof input === "object") {
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      const fullPath = pathPrefix ? `${pathPrefix}.${key}` : key;
      if (FORBIDDEN_SECRET_SET.has(key.toLowerCase())) {
        if (val !== undefined && val !== null && String(val).trim().length > 0) {
          return { ok: false, field: fullPath, reason: "FORBIDDEN_FIELD" };
        }
      }
      const nested = assertNoSecretFields(val, fullPath);
      if (!nested.ok) return nested;
    }
  }

  return { ok: true };
}

const VALID_ENVIRONMENTS: ReadonlySet<string> = new Set([
  "production",
  "staging",
  "development",
]);

const VALID_ROLES: ReadonlySet<string> = new Set([
  "primary",
  "backup",
  "project",
  "testing",
]);

const VALID_QUOTA_SCOPES: ReadonlySet<string> = new Set([
  "key",
  "project",
  "organization",
  "account",
  "unknown",
]);

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\r\n\t\0]/g, " ")
    .replace(/[\u2013\u2014]/g, "-")
    .trim()
    .slice(0, maxLen);
}

export function slugifyQuotaGroupId(raw: string): string {
  const normalized = raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return normalized || "default-group";
}

export function buildKeyProfileId(provider: ManagedAiProviderId, displayName: string, nowMs = Date.now()): string {
  const base = slugifyQuotaGroupId(displayName).slice(0, 28) || "key";
  const suffix = nowMs.toString(36).slice(-5);
  return `pk_${provider.slice(0, 6)}_${base}_${suffix}`.replace(/[^a-z0-9_-]/g, "_").slice(0, 64);
}

export function validateProviderKeyInput(
  raw: unknown
): { ok: true; data: ProviderKeyInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Nieprawidlowy obiekt profilu klucza." };
  }

  const secretCheck = assertNoSecretFields(raw);
  if (!secretCheck.ok) {
    return {
      ok: false,
      error:
        secretCheck.reason === "FORBIDDEN_FIELD"
          ? `Pole "${secretCheck.field}" jest zablokowane - wartosci kluczy API nigdy nie sa zapisywane w formularzu ani w Firestore.`
          : `Wykryto wzorzec surowego klucza API w polu "${secretCheck.field}". Uzyj wylacznie nazwy logicznej i aliasu bindingu.`,
    };
  }

  const obj = raw as Record<string, unknown>;

  if (!isManagedAiProviderId(obj.provider)) {
    return {
      ok: false,
      error: "Nieobslugiwany dostawca AI. Dozwolone: gemini, groq, cloudflare_workers_ai, openrouter.",
    };
  }
  const provider = obj.provider;

  const displayName = cleanText(obj.displayName, 90);
  if (displayName.length < 3) {
    return { ok: false, error: "Nazwa klucza musi miec co najmniej 3 znaki (np. Gemini - Konto glowne)." };
  }

  const accountLabel = cleanText(obj.accountLabel, 80);
  if (accountLabel.length < 2) {
    return { ok: false, error: "Podaj czytelna etykiete konta (min. 2 znaki)." };
  }

  const projectLabel = cleanText(obj.projectLabel, 80) || "Domyslny projekt";

  const envRaw = cleanText(obj.environment, 20).toLowerCase();
  if (!VALID_ENVIRONMENTS.has(envRaw)) {
    return { ok: false, error: "Srodowisko musi byc jednym z: production, staging, development." };
  }
  const environment = envRaw as KeyEnvironment;

  const roleRaw = cleanText(obj.usageRole, 20).toLowerCase() || (obj.isPrimary === true ? "primary" : "backup");
  if (!VALID_ROLES.has(roleRaw)) {
    return { ok: false, error: "Typ zastosowania musi byc jednym z: primary, backup, project, testing." };
  }
  const usageRole = roleRaw as KeyUsageRole;

  const secretBindingName = cleanText(obj.secretBindingName, 64);
  if (!secretBindingName || !isAllowlistedBindingForProvider(secretBindingName, provider)) {
    return {
      ok: false,
      error: `Binding "${secretBindingName || "(pusty)"}" nie znajduje sie na bezpiecznej allowliscie dla dostawcy ${AI_PROVIDER_REGISTRY[provider].shortName}.`,
    };
  }

  const secretReference =
    cleanText(obj.secretReference, 96) || `cf-binding://${secretBindingName}`;
  if (!/^[a-zA-Z0-9._:/-]{3,96}$/.test(secretReference)) {
    return {
      ok: false,
      error: "Alias referencji sekretu zawiera niedozwolone znaki.",
    };
  }

  const priorityNum = Number(obj.priority);
  if (!Number.isInteger(priorityNum) || priorityNum < 1 || priorityNum > 999) {
    return { ok: false, error: "Priorytet musi byc liczba calkowita z zakresu 1-999." };
  }

  const rawModels = Array.isArray(obj.allowedModels) ? obj.allowedModels : [];
  const allowedModels: string[] = [];
  for (const m of rawModels) {
    const valid = validateModelName(m);
    if (valid === null || !valid) {
      return { ok: false, error: `Nieprawidlowy identyfikator modelu: ${String(m).slice(0, 40)}.` };
    }
    if (!allowedModels.includes(valid)) {
      allowedModels.push(valid);
    }
  }
  if (allowedModels.length > 25) {
    return { ok: false, error: "Maksymalna liczba dozwolonych modeli na klucz to 25." };
  }

  const quotaScopeRaw =
    cleanText(obj.quotaScope, 24).toLowerCase() || AI_PROVIDER_REGISTRY[provider].defaultQuotaScope;
  if (!VALID_QUOTA_SCOPES.has(quotaScopeRaw)) {
    return { ok: false, error: "Nieprawidlowy zakres limitow (quotaScope)." };
  }
  const quotaScope = quotaScopeRaw as ProviderQuotaScope;

  const quotaGroupLabel =
    cleanText(obj.quotaGroupLabel, 90) || `${AI_PROVIDER_REGISTRY[provider].shortName} - ${projectLabel}`;
  const quotaGroupId = slugifyQuotaGroupId(
    cleanText(obj.quotaGroupId, 64) || `${provider}-${quotaScope}-${projectLabel}`
  );

  const notes = cleanText(obj.notes, 240);

  let id: string | undefined;
  if (obj.id !== undefined && obj.id !== null && String(obj.id).trim() !== "") {
    const rawId = cleanText(obj.id, 64);
    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(rawId)) {
      return { ok: false, error: "Nieprawidlowy identyfikator wpisu klucza." };
    }
    id = rawId;
  }

  return {
    ok: true,
    data: {
      ...(id ? { id } : {}),
      displayName,
      provider,
      accountLabel,
      projectLabel,
      environment,
      usageRole,
      secretReference,
      secretBindingName,
      enabled: obj.enabled !== false,
      isPrimary: obj.isPrimary === true,
      priority: priorityNum,
      allowedModels,
      quotaScope,
      quotaGroupId,
      quotaGroupLabel,
      ...(notes ? { notes } : {}),
    },
  };
}

/**
 * Derives truthful operational status for a key profile based on:
 * - archived / disabled flags
 * - real server-side binding availability
 * - most recent server-side connection test outcome
 *
 * Metadata alone NEVER yields "active".
 */
export function deriveEffectiveKeyStatus(
  record: Pick<
    ProviderKeyRecord,
    "status" | "enabled" | "lastConnectionTestStatus" | "secretBindingName"
  >,
  bindingAvailable: boolean | null
): ProviderKeyStatus {
  if (record.status === "archived") return "archived";
  if (!record.enabled) return "disabled";

  if (bindingAvailable === false) {
    return "missing_secret";
  }

  if (bindingAvailable === null) {
    return "pending_configuration";
  }

  // Binding is genuinely present on server: check latest connection test
  switch (record.lastConnectionTestStatus) {
    case "connected":
      return "active";
    case "authentication_failed":
      return "authentication_failed";
    case "rate_limited":
      return "rate_limited";
    case "provider_unavailable":
    case "timeout":
      return "connection_failed";
    case "missing_secret":
    case "missing_binding":
      return "missing_secret";
    case "not_tested":
    default:
      return "configured";
  }
}

/**
 * Atomically promotes `targetId` to primary within its (provider, environment) scope,
 * demoting any other primary key in that exact scope so two primary keys can never coexist.
 */
export function applyAtomicPrimaryKey(
  records: readonly ProviderKeyRecord[],
  targetId: string,
  nowIso = new Date().toISOString()
): { ok: true; next: ProviderKeyRecord[]; demotedIds: string[] } | { ok: false; error: string } {
  const target = records.find((r) => r.id === targetId);
  if (!target) {
    return { ok: false, error: "Nie znaleziono wskazanego profilu klucza." };
  }
  if (target.status === "archived") {
    return { ok: false, error: "Zarchiwizowany klucz nie moze zostac ustawiony jako glowny. Najpierw go przywroc." };
  }
  if (!target.enabled) {
    return { ok: false, error: "Wylaczony klucz nie moze zostac ustawiony jako glowny. Najpierw go wlacz." };
  }

  const demotedIds: string[] = [];
  const next = records.map((rec) => {
    if (rec.id === targetId) {
      return {
        ...rec,
        isPrimary: true,
        usageRole: "primary" as KeyUsageRole,
        updatedAt: nowIso,
      };
    }
    if (
      rec.provider === target.provider &&
      rec.environment === target.environment &&
      rec.isPrimary
    ) {
      demotedIds.push(rec.id);
      return {
        ...rec,
        isPrimary: false,
        usageRole: rec.usageRole === "primary" ? ("backup" as KeyUsageRole) : rec.usageRole,
        updatedAt: nowIso,
      };
    }
    return rec;
  });

  return { ok: true, next, demotedIds };
}

/**
 * Ensures adding or updating a key with `isPrimary: true` atomically demotes
 * any conflicting primary key in the same (provider, environment) scope.
 */
export function upsertProviderKeyRecord(
  existing: readonly ProviderKeyRecord[],
  record: ProviderKeyRecord
): ProviderKeyRecord[] {
  const withoutCurrent = existing.filter((r) => r.id !== record.id);
  const adjusted = record.isPrimary
    ? withoutCurrent.map((r) =>
        r.provider === record.provider &&
        r.environment === record.environment &&
        r.isPrimary
          ? {
              ...r,
              isPrimary: false,
              usageRole: r.usageRole === "primary" ? ("backup" as KeyUsageRole) : r.usageRole,
              updatedAt: record.updatedAt,
            }
          : r
      )
    : withoutCurrent;

  return [...adjusted, record].sort((a, b) => {
    if (a.provider !== b.provider) return a.provider.localeCompare(b.provider);
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.displayName.localeCompare(b.displayName);
  });
}

/**
 * Transitions key status safely for archive / reactivate / enable / disable actions.
 */
export function transitionProviderKeyState(
  record: ProviderKeyRecord,
  action: "enable" | "disable" | "archive" | "reactivate",
  bindingAvailable: boolean | null,
  nowIso = new Date().toISOString()
): ProviderKeyRecord {
  if (action === "archive") {
    return {
      ...record,
      enabled: false,
      isPrimary: false,
      status: "archived",
      updatedAt: nowIso,
    };
  }

  if (action === "reactivate") {
    const nextEnabled = true;
    const base: ProviderKeyRecord = {
      ...record,
      enabled: nextEnabled,
      status: "pending_configuration",
      updatedAt: nowIso,
    };
    return {
      ...base,
      status: deriveEffectiveKeyStatus(base, bindingAvailable),
    };
  }

  if (action === "disable") {
    return {
      ...record,
      enabled: false,
      isPrimary: false,
      status: "disabled",
      updatedAt: nowIso,
    };
  }

  // enable
  const base: ProviderKeyRecord = {
    ...record,
    enabled: true,
    status: record.status === "archived" ? "archived" : "pending_configuration",
    updatedAt: nowIso,
  };
  return {
    ...base,
    status: deriveEffectiveKeyStatus(base, bindingAvailable),
  };
}

export function buildQuotaGroupSummaries(
  records: readonly ProviderKeyRecord[]
): QuotaGroupSummary[] {
  const map = new Map<string, QuotaGroupSummary>();
  for (const rec of records) {
    if (rec.status === "archived") continue;
    const key = `${rec.provider}:${rec.quotaGroupId}`;
    const existing = map.get(key);
    if (existing) {
      existing.keyIds.push(rec.id);
      if (rec.enabled && (rec.status === "active" || rec.status === "configured")) {
        existing.activeKeyCount += 1;
      }
    } else {
      map.set(key, {
        quotaGroupId: rec.quotaGroupId,
        quotaGroupLabel: rec.quotaGroupLabel,
        provider: rec.provider,
        quotaScope: rec.quotaScope,
        keyIds: [rec.id],
        activeKeyCount: rec.enabled && (rec.status === "active" || rec.status === "configured") ? 1 : 0,
        dailyRequestLimit: null,
        monthlyRequestLimit: null,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    `${a.provider}:${a.quotaGroupLabel}`.localeCompare(`${b.provider}:${b.quotaGroupLabel}`)
  );
}
