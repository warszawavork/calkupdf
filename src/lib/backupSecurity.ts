/**
 * Central backup data classification, explicit allowlist, deep sanitization,
 * prototype-pollution protection, and idempotent legacy secret scrubbing (P0-04).
 *
 * Security invariants:
 * - Exports ONLY explicitly approved user-data keys (`BACKUP_ALLOWED_KEYS`).
 *   NEVER exports keys solely because they start with `calcupdf_`.
 * - Scrubs exact known secret/credential field names inside nested JSON objects
 *   without touching legitimate user business fields (NO naive `.includes("key")`).
 * - Blocks `__proto__`, `constructor`, and `prototype` at every nesting level.
 * - Never logs, displays, or persists any removed secret value.
 */

import { idbMirrorDelete } from "./idbMirror";

export const LEGACY_ADMIN_AI_SLOTS_KEY = "calcupdf_admin_ai_slots_v1";

export type BackupValueKind =
  | "json-object"
  | "json-array"
  | "json-object-or-string"
  | "string-id"
  | "string-lang"
  | "string-bool-flag";

/**
 * Explicit catalog of user-owned localStorage keys permitted in CalcuPDF backups.
 * Every key below was verified directly against the actual codebase writers & readers.
 */
export const BACKUP_KEY_SCHEMAS: Readonly<Record<string, BackupValueKind>> = Object.freeze({
  // A. Company profile, branding, team & catalog
  calcupdf_offer_company_v1: "json-object",
  calcupdf_offer_style_v1: "json-object",
  calcupdf_saved_styles_v1: "json-array",
  calcupdf_default_style_id_v1: "string-id",
  calcupdf_company_employees_v1: "json-array",
  calcupdf_active_employee_id_v1: "string-id",
  calcupdf_item_catalog_v1: "json-array",
  calcupdf_company_auto_apply_v1: "json-object",

  // B. My Desk layout, folders, notes & status metadata
  calcupdf_workspace_config_v1: "json-object",
  calcupdf_desk_meta_v1: "json-object",
  calcupdf_desk_large_icons_v1: "string-bool-flag",
  calcupdf_lang_v1: "string-lang",

  // C. Business directories, stamps & saved documents
  calcupdf_contractors_v1: "json-array",
  calcupdf_seller_profiles_v1: "json-array",
  calcupdf_company_stamp_v1: "json-object-or-string",
  calcupdf_offer_history_v1: "json-array",
  calcupdf_invoice_history_v1: "json-array",
  calcupdf_smart_contracts_v1: "json-array",
  calcupdf_custom_contract_templates_v1: "json-array",

  // D. Transport, fleet, calculations & configurator records
  calcupdf_cmr_profile_v1: "json-object",
  calcupdf_cmr_routes_v1: "json-array",
  calcupdf_my_car_v1: "json-object",
  calcupdf_car_profile_v1: "json-object",
  calcupdf_fuel_car_v1: "json-object",
  calcupdf_fuel_log_v1: "json-array",
  calcupdf_house_budget_v1: "json-object",
  calcupdf_calc_saved_v1: "json-array",
  calcupdf_configurator_saved_v1: "json-array",

  // E. Active document drafts (user work in progress)
  calcupdf_offer_draft_v1: "json-object",
  calcupdf_invoice_draft_v1: "json-object",
  calcupdf_protocol_draft_v1: "json-object",
  calcupdf_pl_doc_drafts_v1: "json-object",
});

export const BACKUP_ALLOWED_KEYS: readonly string[] = Object.freeze(
  Object.keys(BACKUP_KEY_SCHEMAS)
);

export const BACKUP_ALLOWED_KEYS_SET: ReadonlySet<string> = new Set<string>(
  BACKUP_ALLOWED_KEYS
);

/**
 * Explicit audit catalog of keys that exist in the codebase and MUST NEVER be exported
 * or restored from backups.
 */
export const BACKUP_EXCLUDED_KEY_REASONS: Readonly<Record<string, string>> = Object.freeze({
  calcupdf_admin_ai_slots_v1: "Dane administracyjne oraz historyczne pole localTestKey",
  calcupdf_cloud_last_sync_at: "Techniczny znacznik synchronizacji chmury (urządzenie)",
  calcupdf_cloud_last_hash_v1: "Techniczny hash stanu synchronizacji (urządzenie)",
  calcupdf_cloud_pending_push_v1: "Kolejka lokalna oczekującego zapisu do chmury",
  calcupdf_cloud_client_id_v1: "Tymczasowy identyfikator karty przeglądarki (sessionStorage)",
  calcupdf_consent_v1: "Legacy zgoda cookies (stan lokalny przeglądarki)",
  calcupdf_consent_v2: "Zgoda cookies RODO/GPC (stan prawny tego urządzenia)",
  calcupdf_theme_v1: "Usunięty historyczny klucz motywu",
  calcupdf_chunk_reload_at: "Tymczasowy timestamp odzyskiwania chunku Next.js",
  calcupdf_pwa_dismissed_v1: "Lokalna flaga ukrycia banera instalacji PWA",
  calcupdf_last_backup_at: "Data ostatniego eksportu na tym urządzeniu",
  calcupdf_transfer_offer_items_v1: "Jednorazowy bufor transferu pozycji do oferty",
  calcupdf_transfer_invoice_from_offer_v1: "Jednorazowy bufor transferu oferty do faktury",
  calcupdf_transfer_offer_3d_attach_v1: "Jednorazowy bufor załącznika 3D do oferty",
});

export const DANGEROUS_PROTO_KEYS: ReadonlySet<string> = new Set<string>([
  "__proto__",
  "constructor",
  "prototype",
]);

/**
 * Exact normalized (lowercase, stripped of `_`/`-`) secret & credential property names.
 * We match exact property names - NEVER substring `includes("key")` - so normal fields
 * like `key`, `keyword`, `sortKey`, or `primaryKey` inside user records remain intact.
 */
const EXACT_FORBIDDEN_SECRET_FIELDS_NORMALIZED: ReadonlySet<string> = new Set<string>([
  "localtestkey",
  "apikey",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "sessiontoken",
  "bearertoken",
  "authtoken",
  "clientsecret",
  "webhooksecret",
  "bottoken",
  "secretkey",
  "privatekey",
  "password",
  "passwd",
  "pwd",
  "authorization",
  "xapikey",
  "xgoogapikey",
  "telegrambottoken",
  "telegramwebhooksecret",
  "resendapikey",
  "geminiapikey",
  "groqapikey",
  "openaiapikey",
  "anthropicapikey",
  "openrouterapikey",
  "tallywebhooksecret",
  "tallywebhookpassword",
  "isadmin",
  "adminuid",
  "roleoverride",
]);

export const MAX_BACKUP_JSON_DEPTH = 24;
export const MAX_BACKUP_ARRAY_ITEMS = 5_000;
export const MAX_BACKUP_TOTAL_RECORDS = 10_000;
export const MAX_BACKUP_SINGLE_VALUE_CHARS = 3_500_000;

function normalizeFieldName(name: string): string {
  return name.toLowerCase().replace(/[_-]/g, "");
}

export function isForbiddenSecretFieldName(name: string): boolean {
  if (!name) return false;
  return EXACT_FORBIDDEN_SECRET_FIELDS_NORMALIZED.has(normalizeFieldName(name));
}

export function isBackupAllowedKey(key: string): boolean {
  if (!key || key.length > 80) return false;
  if (DANGEROUS_PROTO_KEYS.has(key)) return false;
  if (key.startsWith("calcupdf_last_private_cfg_")) return false;
  if (key === LEGACY_ADMIN_AI_SLOTS_KEY) return false;
  return BACKUP_ALLOWED_KEYS_SET.has(key);
}

/**
 * Checks whether a key must be blocked from IndexedDB vault storage/hydration.
 */
export function isForbiddenVaultKey(key: string): boolean {
  if (!key || DANGEROUS_PROTO_KEYS.has(key)) return true;
  if (key === LEGACY_ADMIN_AI_SLOTS_KEY) return true;
  if (key.startsWith("calcupdf_last_private_cfg_")) return true;
  if (key.startsWith("firebase:")) return true;
  return false;
}

/**
 * Strictly parses untrusted JSON while guarding against:
 * - prototype pollution (`__proto__`, `constructor`, `prototype`)
 * - excessive nesting depth
 * - excessive array lengths / total record count
 */
export function parseSafeJsonWithGuards(
  rawJson: string
):
  | { ok: true; value: unknown }
  | {
      ok: false;
      code:
        | "INVALID_JSON"
        | "PROTOTYPE_POLLUTION"
        | "MAX_DEPTH_EXCEEDED"
        | "MAX_RECORDS_EXCEEDED";
    } {
  let hasProtoPollution = false;
  let parsed: unknown;

  try {
    parsed = JSON.parse(rawJson, (key, value) => {
      if (DANGEROUS_PROTO_KEYS.has(key)) {
        hasProtoPollution = true;
        return undefined;
      }
      return value;
    });
  } catch {
    return { ok: false, code: "INVALID_JSON" };
  }

  if (hasProtoPollution) {
    return { ok: false, code: "PROTOTYPE_POLLUTION" };
  }

  // Secondary check for raw JSON key occurrences that bypass reviver edge cases
  let totalNodes = 0;
  const stack: Array<{ node: unknown; depth: number }> = [{ node: parsed, depth: 0 }];

  while (stack.length > 0) {
    const current = stack.pop()!;
    totalNodes++;
    if (totalNodes > MAX_BACKUP_TOTAL_RECORDS * 20) {
      return { ok: false, code: "MAX_RECORDS_EXCEEDED" };
    }
    if (current.depth > MAX_BACKUP_JSON_DEPTH) {
      return { ok: false, code: "MAX_DEPTH_EXCEEDED" };
    }

    const { node, depth } = current;
    if (!node || typeof node !== "object") continue;

    if (Array.isArray(node)) {
      if (node.length > MAX_BACKUP_ARRAY_ITEMS) {
        return { ok: false, code: "MAX_RECORDS_EXCEEDED" };
      }
      for (let i = 0; i < node.length; i++) {
        if (node[i] && typeof node[i] === "object") {
          stack.push({ node: node[i], depth: depth + 1 });
        }
      }
    } else {
      const ownNames = Object.getOwnPropertyNames(node);
      for (let i = 0; i < ownNames.length; i++) {
        const k = ownNames[i];
        if (DANGEROUS_PROTO_KEYS.has(k)) {
          return { ok: false, code: "PROTOTYPE_POLLUTION" };
        }
        const v = (node as Record<string, unknown>)[k];
        if (v && typeof v === "object") {
          stack.push({ node: v, depth: depth + 1 });
        }
      }
    }
  }

  return { ok: true, value: parsed };
}

/**
 * Recursively creates an immutable clean clone with all exact forbidden secret fields
 * and prototype-pollution keys removed. Preserves all valid user data untouched.
 */
export function scrubSecretFieldsDeep<T>(value: T): {
  value: T;
  removedSecretsCount: number;
} {
  let removedSecretsCount = 0;

  const walk = (node: unknown, depth: number): unknown => {
    if (depth > MAX_BACKUP_JSON_DEPTH) return null;
    if (node === null || typeof node !== "object") return node;

    if (Array.isArray(node)) {
      return node.map((item) => walk(item, depth + 1));
    }

    const cleanObj: Record<string, unknown> = Object.create(null);
    for (const key of Object.keys(node as Record<string, unknown>)) {
      if (DANGEROUS_PROTO_KEYS.has(key) || isForbiddenSecretFieldName(key)) {
        removedSecretsCount++;
        continue;
      }
      cleanObj[key] = walk((node as Record<string, unknown>)[key], depth + 1);
    }

    // Convert back to plain object without losing safety (all dangerous keys already removed)
    const plain: Record<string, unknown> = {};
    for (const key of Object.keys(cleanObj)) {
      plain[key] = cleanObj[key];
    }
    return plain;
  };

  return {
    value: walk(value, 0) as T,
    removedSecretsCount,
  };
}

export interface SanitizedEntryResult {
  entries: Record<string, string>;
  skippedDisallowedKeysCount: number;
  skippedInvalidEntriesCount: number;
  removedSecretsCount: number;
  rejectedReason?:
    | "PROTOTYPE_POLLUTION"
    | "MAX_DEPTH_EXCEEDED"
    | "MAX_RECORDS_EXCEEDED";
}

function validateAndSanitizeSingleValue(
  kind: BackupValueKind,
  rawValue: string
):
  | { ok: true; value: string; removedSecretsCount: number }
  | {
      ok: false;
      fatalCode?: "PROTOTYPE_POLLUTION" | "MAX_DEPTH_EXCEEDED" | "MAX_RECORDS_EXCEEDED";
    } {
  if (rawValue.length > MAX_BACKUP_SINGLE_VALUE_CHARS) {
    return { ok: false };
  }

  if (kind === "string-lang") {
    const v = rawValue.trim().toLowerCase();
    return v === "pl" || v === "en"
      ? { ok: true, value: v, removedSecretsCount: 0 }
      : { ok: false };
  }

  if (kind === "string-bool-flag") {
    const v = rawValue.trim();
    return v === "0" || v === "1"
      ? { ok: true, value: v, removedSecretsCount: 0 }
      : { ok: false };
  }

  if (kind === "string-id") {
    const v = rawValue.trim();
    if (!v || v.length > 128 || /[\r\n\0]/.test(v)) return { ok: false };
    return { ok: true, value: v, removedSecretsCount: 0 };
  }

  // Handle JSON object / array / object-or-string (stamp)
  const trimmed = rawValue.trim();
  if (!trimmed) return { ok: false };

  if (kind === "json-object-or-string" && !trimmed.startsWith("{") && !trimmed.startsWith("[")) {
    // Allow bounded SVG/data-URL string for company stamp
    if (trimmed.length <= 250_000) {
      return { ok: true, value: rawValue, removedSecretsCount: 0 };
    }
    return { ok: false };
  }

  const parsed = parseSafeJsonWithGuards(rawValue);
  if (!parsed.ok) {
    if (parsed.code === "INVALID_JSON") {
      return { ok: false };
    }
    return { ok: false, fatalCode: parsed.code };
  }

  if (kind === "json-array" && !Array.isArray(parsed.value)) {
    return { ok: false };
  }
  if (
    (kind === "json-object" || kind === "json-object-or-string") &&
    (!parsed.value || typeof parsed.value !== "object" || Array.isArray(parsed.value))
  ) {
    return { ok: false };
  }

  const scrubbed = scrubSecretFieldsDeep(parsed.value);
  return {
    ok: true,
    value: scrubbed.removedSecretsCount > 0 ? JSON.stringify(scrubbed.value) : rawValue,
    removedSecretsCount: scrubbed.removedSecretsCount,
  };
}

/**
 * Central backup classifier & sanitizer used by BOTH export and import paths.
 * Never mutates the input object; returns a clean, validated snapshot plus neutral counters
 * (no key names or secret values are ever exposed in counters).
 */
export function classifyAndSanitizeBackupEntries(
  source: Record<string, unknown>
): SanitizedEntryResult {
  const entries: Record<string, string> = {};
  let skippedDisallowedKeysCount = 0;
  let skippedInvalidEntriesCount = 0;
  let removedSecretsCount = 0;

  const sortedKeys = Object.keys(source).sort();
  for (const key of sortedKeys) {
    if (DANGEROUS_PROTO_KEYS.has(key)) {
      return {
        entries: {},
        skippedDisallowedKeysCount: 0,
        skippedInvalidEntriesCount: 0,
        removedSecretsCount: 0,
        rejectedReason: "PROTOTYPE_POLLUTION",
      };
    }

    if (!isBackupAllowedKey(key)) {
      skippedDisallowedKeysCount++;
      continue;
    }

    const rawVal = source[key];
    if (rawVal === null || rawVal === undefined) continue;
    if (typeof rawVal !== "string") {
      skippedInvalidEntriesCount++;
      continue;
    }

    const kind = BACKUP_KEY_SCHEMAS[key];
    const check = validateAndSanitizeSingleValue(kind, rawVal);
    if (!check.ok) {
      if (check.fatalCode) {
        return {
          entries: {},
          skippedDisallowedKeysCount,
          skippedInvalidEntriesCount,
          removedSecretsCount,
          rejectedReason: check.fatalCode,
        };
      }
      skippedInvalidEntriesCount++;
      continue;
    }

    entries[key] = check.value;
    removedSecretsCount += check.removedSecretsCount;
  }

  return {
    entries,
    skippedDisallowedKeysCount,
    skippedInvalidEntriesCount,
    removedSecretsCount,
  };
}

/**
 * Checks whether a value in `localStorage` is safe to restore over existing browser data.
 * Explicit defense-in-depth wrapper so restore can never overwrite auth/admin/security keys.
 */
export function canRestoreStorageKey(key: string): boolean {
  return isBackupAllowedKey(key) && !isForbiddenVaultKey(key);
}

// ---------------------------------------------------------------------------
// Idempotent Migration: Scrub historical `localTestKey` / secrets from
// `calcupdf_admin_ai_slots_v1` in both localStorage and IndexedDB vault.
// ---------------------------------------------------------------------------

const ALLOWED_ADMIN_AI_PROVIDERS = new Set<string>([
  "gemini",
  "groq",
  "openai",
  "openrouter",
  "anthropic",
]);

const ADMIN_AI_ENV_NAMES: Record<string, string> = {
  gemini: "GEMINI_API_KEY",
  groq: "GROQ_API_KEY",
  openai: "OPENAI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
};

const LEGACY_SCRUB_NOTICE_SESSION_KEY = "calcupdf_legacy_scrub_notice_v1";

export interface LegacySecretScrubResult {
  migrated: boolean;
  removedFieldsCount: number;
  droppedUnsafeSlotsCount: number;
  cleanedIdb: boolean;
}

/**
 * Pure, idempotent sanitizer for the historical `calcupdf_admin_ai_slots_v1` JSON string.
 * Removes `localTestKey`, `baseUrl`, `apiKey`, tokens, and disallowed `custom` providers
 * while preserving safe slot metadata (`id`, `department`, `label`, `provider`, `envVarName`,
 * `model`, `builtIn`). Never returns or logs removed secret values.
 */
export function scrubLegacyAdminAiSlotsJson(rawJson: string): {
  changed: boolean;
  cleanedJson: string | null;
  removedFieldsCount: number;
  droppedUnsafeSlotsCount: number;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      changed: true,
      cleanedJson: null,
      removedFieldsCount: 1,
      droppedUnsafeSlotsCount: 0,
    };
  }

  if (!Array.isArray(parsed)) {
    return {
      changed: true,
      cleanedJson: null,
      removedFieldsCount: 1,
      droppedUnsafeSlotsCount: 0,
    };
  }

  let removedFieldsCount = 0;
  let droppedUnsafeSlotsCount = 0;
  let changed = false;
  const cleanedSlots: Array<Record<string, unknown>> = [];

  for (const item of parsed) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      droppedUnsafeSlotsCount++;
      changed = true;
      continue;
    }

    const rec = item as Record<string, unknown>;
    const provider = typeof rec.provider === "string" ? rec.provider.trim().toLowerCase() : "";

    // Check for any secret or disallowed extra fields
    const allowedMetaKeys = new Set([
      "id",
      "department",
      "label",
      "provider",
      "envVarName",
      "model",
      "builtIn",
    ]);

    for (const k of Object.keys(rec)) {
      if (!allowedMetaKeys.has(k)) {
        removedFieldsCount++;
        changed = true;
      }
    }

    if (!ALLOWED_ADMIN_AI_PROVIDERS.has(provider) || typeof rec.id !== "string" || !rec.id.trim()) {
      droppedUnsafeSlotsCount++;
      changed = true;
      continue;
    }

    const expectedEnv = ADMIN_AI_ENV_NAMES[provider];
    if (rec.envVarName !== expectedEnv) {
      changed = true;
    }

    cleanedSlots.push({
      id: rec.id.trim().slice(0, 80),
      department: rec.department === "lisek" ? "lisek" : "extra",
      label:
        typeof rec.label === "string" && rec.label.trim()
          ? rec.label.trim().slice(0, 140)
          : `Agent AI (${provider})`,
      provider,
      envVarName: expectedEnv,
      model:
        typeof rec.model === "string" && rec.model.trim()
          ? rec.model.trim().slice(0, 120)
          : "",
      builtIn: Boolean(rec.builtIn),
    });
  }

  if (!changed) {
    return {
      changed: false,
      cleanedJson: rawJson,
      removedFieldsCount: 0,
      droppedUnsafeSlotsCount: 0,
    };
  }

  return {
    changed: true,
    cleanedJson: cleanedSlots.length > 0 ? JSON.stringify(cleanedSlots) : null,
    removedFieldsCount,
    droppedUnsafeSlotsCount,
  };
}

/**
 * Synchronous localStorage scrub that can be tested with any Storage-like mock.
 * Leaves all user documents, invoices, offers, contractors, and styles completely untouched.
 */
export function runLegacySecretScrubOnStorage(
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">
): Omit<LegacySecretScrubResult, "cleanedIdb"> {
  try {
    const raw = storage.getItem(LEGACY_ADMIN_AI_SLOTS_KEY);
    if (raw === null) {
      return { migrated: false, removedFieldsCount: 0, droppedUnsafeSlotsCount: 0 };
    }

    const res = scrubLegacyAdminAiSlotsJson(raw);
    if (!res.changed) {
      return { migrated: false, removedFieldsCount: 0, droppedUnsafeSlotsCount: 0 };
    }

    if (res.cleanedJson === null) {
      storage.removeItem(LEGACY_ADMIN_AI_SLOTS_KEY);
    } else {
      storage.setItem(LEGACY_ADMIN_AI_SLOTS_KEY, res.cleanedJson);
    }

    return {
      migrated: true,
      removedFieldsCount: res.removedFieldsCount,
      droppedUnsafeSlotsCount: res.droppedUnsafeSlotsCount,
    };
  } catch {
    return { migrated: false, removedFieldsCount: 0, droppedUnsafeSlotsCount: 0 };
  }
}

/**
 * Runs the idempotent legacy secret cleanup across both localStorage and IndexedDB vault.
 * Safe to invoke on every startup, before cloud sync reconciliation, and before backup export.
 */
export async function runLegacySecretScrubMigration(): Promise<LegacySecretScrubResult> {
  if (typeof window === "undefined") {
    return {
      migrated: false,
      removedFieldsCount: 0,
      droppedUnsafeSlotsCount: 0,
      cleanedIdb: false,
    };
  }

  const localRes = runLegacySecretScrubOnStorage(window.localStorage);
  // Always ensure the admin AI slots key can never linger in IndexedDB mirror
  const cleanedIdb = await idbMirrorDelete(LEGACY_ADMIN_AI_SLOTS_KEY).catch(() => false);

  if (localRes.migrated) {
    try {
      window.sessionStorage.setItem(LEGACY_SCRUB_NOTICE_SESSION_KEY, "1");
    } catch {
      /* ignore sessionStorage restrictions */
    }
  }

  return {
    ...localRes,
    cleanedIdb,
  };
}

export function consumeLegacyScrubNotice(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const val = window.sessionStorage.getItem(LEGACY_SCRUB_NOTICE_SESSION_KEY);
    if (val === "1") {
      window.sessionStorage.removeItem(LEGACY_SCRUB_NOTICE_SESSION_KEY);
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}
