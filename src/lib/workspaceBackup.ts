import {
  BACKUP_ALLOWED_KEYS,
  BACKUP_ALLOWED_KEYS_SET,
  canRestoreStorageKey,
  classifyAndSanitizeBackupEntries,
  parseSafeJsonWithGuards,
  runLegacySecretScrubOnStorage,
} from "./backupSecurity";
import { isQuotaExceededError } from "./localStorageHealth";
import { idbMirrorSet } from "./idbMirror";

export const BACKUP_FORMAT_ID = "calcupdf-full-backup";
export const BACKUP_FORMAT_VERSION = 3;
export const BACKUP_SCHEMA_ID = "calcupdf-backup-v3";
export const BACKUP_LEGACY_VERSION_2 = 2;
export const BACKUP_APP_VERSION = "0.1.0";
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB safety limit
export const MAX_BACKUP_KEYS = 64;

export { BACKUP_ALLOWED_KEYS, BACKUP_ALLOWED_KEYS_SET };

export interface CalcupdfBackupPayload {
  format: typeof BACKUP_FORMAT_ID;
  version: number;
  schemaVersion: number;
  schemaId?: string;
  appVersion?: string;
  backupType?: "PLAINTEXT" | "ENCRYPTED_INNER";
  /** Legacy FNV-1a checksum retained strictly for v2 accidental-corruption detection (NOT cryptographic security). */
  checksum?: string;
  /** SHA-256 hex digest for v3 accidental-corruption detection (NOT protection against intentional tampering). */
  integritySha256?: string;
  exportedAt: string;
  entries: Record<string, string>;
}

export interface BackupPreviewSummary {
  totalKeys: number;
  offersCount: number;
  invoicesCount: number;
  contractorsCount: number;
  otherCount: number;
}

export interface BackupValidationResult {
  ok: boolean;
  entries: Record<string, string>;
  count: number;
  checksumValid?: boolean;
  schemaVersion?: number;
  backupType?: "PLAINTEXT" | "ENCRYPTED_INNER";
  isLegacyFormat?: boolean;
  skippedDisallowedKeysCount?: number;
  skippedInvalidEntriesCount?: number;
  removedSecretsCount?: number;
  summary?: BackupPreviewSummary;
  error?: string;
}

/**
 * Deterministic lightweight FNV-1a hex checksum used strictly for legacy v2
 * accidental-corruption checks. NEVER treat FNV-1a as cryptographic integrity.
 */
export function computeBackupChecksum(entries: Record<string, string>): string {
  const canonical = JSON.stringify(
    Object.keys(entries)
      .sort()
      .map((k) => [k, entries[k]])
  );
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * Computes SHA-256 hex digest over canonicalized entries via Web Crypto API
 * to detect accidental file corruption in plaintext v3 exports.
 * Note: A plain checksum does NOT protect against intentional modification.
 */
export async function computeBackupSha256(
  entries: Record<string, string>
): Promise<string> {
  const canonical = JSON.stringify(
    Object.keys(entries)
      .sort()
      .map((k) => [k, entries[k]])
  );
  const bytes = new TextEncoder().encode(canonical);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function summarizeBackupEntries(
  entries: Record<string, string>
): BackupPreviewSummary {
  const keys = Object.keys(entries);
  let offersCount = 0;
  let invoicesCount = 0;
  let contractorsCount = 0;
  for (const k of keys) {
    if (k.includes("offer")) offersCount++;
    else if (k.includes("invoice")) invoicesCount++;
    else if (k.includes("contractor")) contractorsCount++;
  }
  return {
    totalKeys: keys.length,
    offersCount,
    invoicesCount,
    contractorsCount,
    otherCount: Math.max(
      0,
      keys.length - offersCount - invoicesCount - contractorsCount
    ),
  };
}

/**
 * Central pure builder that collects ONLY explicitly allowlisted user-data keys
 * (`BACKUP_ALLOWED_KEYS`), validates schemas, and strips nested secret fields.
 * Never mutates the source snapshot.
 */
export function buildBackupPayload(
  source: Record<string, string | null | undefined>,
  nowIso = new Date().toISOString(),
  options?: { backupType?: "PLAINTEXT" | "ENCRYPTED_INNER" }
): CalcupdfBackupPayload {
  const sanitized = classifyAndSanitizeBackupEntries(source);
  const limitedEntries: Record<string, string> = {};
  for (const key of Object.keys(sanitized.entries).sort().slice(0, MAX_BACKUP_KEYS)) {
    limitedEntries[key] = sanitized.entries[key];
  }

  return {
    format: BACKUP_FORMAT_ID,
    version: BACKUP_FORMAT_VERSION,
    schemaVersion: BACKUP_FORMAT_VERSION,
    schemaId: BACKUP_SCHEMA_ID,
    appVersion: BACKUP_APP_VERSION,
    backupType: options?.backupType ?? "PLAINTEXT",
    exportedAt: nowIso,
    entries: limitedEntries,
  };
}

/**
 * Async v3 builder that attaches a SHA-256 accidental-corruption digest for plaintext exports.
 */
export async function buildBackupPayloadWithIntegrity(
  source: Record<string, string | null | undefined>,
  nowIso = new Date().toISOString(),
  options?: { backupType?: "PLAINTEXT" | "ENCRYPTED_INNER" }
): Promise<CalcupdfBackupPayload> {
  const payload = buildBackupPayload(source, nowIso, options);
  if (globalThis.crypto?.subtle) {
    payload.integritySha256 = await computeBackupSha256(payload.entries);
  }
  return payload;
}

/**
 * Strictly parses and validates an untrusted backup payload (v1, v2, or v3).
 *
 * Security invariants:
 * - Blocks files > 5 MB, invalid JSON, prototype pollution, excessive depth/records.
 * - Rejects unsupported format versions (> 3 or < 1).
 * - Preserves v1/v2 backward compatibility while verifying legacy v2 FNV-1a checksum
 *   against the ORIGINAL entries before stripping disallowed/secret fields.
 * - Always runs explicit `BACKUP_ALLOWED_KEYS` allowlist & deep secret scrubbing
 *   so old backups containing `calcupdf_admin_ai_slots_v1` / `localTestKey` / tokens
 *   can never restore those secrets while preserving all valid user documents.
 */
export function parseAndValidateBackupPayload(rawJson: string): BackupValidationResult {
  if (!rawJson || rawJson.length > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      entries: {},
      count: 0,
      error: "Plik kopii zapasowej jest pusty lub zbyt duży (maks. 5 MB).",
    };
  }

  const byteLen = new TextEncoder().encode(rawJson).byteLength;
  if (byteLen > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      entries: {},
      count: 0,
      error: "Plik kopii zapasowej przekracza maksymalny limit 5 MB.",
    };
  }

  const guarded = parseSafeJsonWithGuards(rawJson);
  if (!guarded.ok) {
    if (guarded.code === "PROTOTYPE_POLLUTION") {
      return {
        ok: false,
        entries: {},
        count: 0,
        error: "Plik kopii zapasowej zawiera niedozwoloną strukturę i został odrzucony.",
      };
    }
    if (guarded.code === "MAX_DEPTH_EXCEEDED" || guarded.code === "MAX_RECORDS_EXCEEDED") {
      return {
        ok: false,
        entries: {},
        count: 0,
        error: "Plik kopii zapasowej przekracza bezpieczne limity struktury.",
      };
    }
    return {
      ok: false,
      entries: {},
      count: 0,
      error: "Nieprawidłowy format JSON.",
    };
  }

  const parsed = guarded.value;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      entries: {},
      count: 0,
      error: "Nieprawidłowa struktura pliku kopii zapasowej.",
    };
  }

  const obj = parsed as Partial<CalcupdfBackupPayload>;
  if (
    obj.format !== BACKUP_FORMAT_ID ||
    !obj.entries ||
    typeof obj.entries !== "object" ||
    Array.isArray(obj.entries)
  ) {
    return {
      ok: false,
      entries: {},
      count: 0,
      error: "Ten plik nie jest pełną kopią zapasową CalcuPDF.",
    };
  }

  const rawVersion =
    typeof obj.schemaVersion === "number"
      ? obj.schemaVersion
      : typeof obj.version === "number"
        ? obj.version
        : 1;

  if (
    !Number.isInteger(rawVersion) ||
    rawVersion < 1 ||
    rawVersion > BACKUP_FORMAT_VERSION
  ) {
    return {
      ok: false,
      entries: {},
      count: 0,
      schemaVersion: rawVersion,
      error: "Nieobsługiwana wersja pliku kopii zapasowej.",
    };
  }

  const rawEntriesMap = obj.entries as Record<string, unknown>;
  const rawEntryKeys = Object.keys(rawEntriesMap);
  if (rawEntryKeys.length > MAX_BACKUP_KEYS * 2) {
    return {
      ok: false,
      entries: {},
      count: 0,
      schemaVersion: rawVersion,
      error: "Kopia zapasowa zawiera zbyt wiele kluczy.",
    };
  }

  // Legacy v2 accidental-corruption checksum verification over raw string entries
  // (computed BEFORE allowlist filtering so valid old v2 files that contained a stripped
  // technical key like `calcupdf_admin_ai_slots_v1` still pass integrity check and can
  // safely restore user documents after scrubbing!).
  let checksumValid = true;
  if (typeof obj.checksum === "string" && obj.checksum.length > 0) {
    const rawStringEntries: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawEntriesMap)) {
      if (k.startsWith("calcupdf_") && k.length <= 80 && typeof v === "string") {
        rawStringEntries[k] = v;
      }
    }
    checksumValid = computeBackupChecksum(rawStringEntries) === obj.checksum;
    if (!checksumValid) {
      return {
        ok: false,
        entries: {},
        count: 0,
        checksumValid: false,
        schemaVersion: rawVersion,
        error: "Suma kontrolna pliku nie zgadza się - kopia może być uszkodzona.",
      };
    }
  }

  // Central explicit allowlist + schema validation + deep secret field scrubbing
  const sanitized = classifyAndSanitizeBackupEntries(rawEntriesMap);
  if (sanitized.rejectedReason) {
    return {
      ok: false,
      entries: {},
      count: 0,
      schemaVersion: rawVersion,
      error: "Kopia zapasowa zawiera niedozwoloną strukturę i została odrzucona.",
    };
  }

  const safeEntries: Record<string, string> = {};
  for (const k of Object.keys(sanitized.entries).sort().slice(0, MAX_BACKUP_KEYS)) {
    safeEntries[k] = sanitized.entries[k];
  }

  const count = Object.keys(safeEntries).length;
  if (count === 0) {
    return {
      ok: false,
      entries: {},
      count: 0,
      schemaVersion: rawVersion,
      skippedDisallowedKeysCount: sanitized.skippedDisallowedKeysCount,
      removedSecretsCount: sanitized.removedSecretsCount,
      error: "Kopia zapasowa nie zawiera żadnych zatwierdzonych danych użytkownika CalcuPDF.",
    };
  }

  return {
    ok: true,
    entries: safeEntries,
    count,
    checksumValid,
    schemaVersion: rawVersion,
    backupType: obj.backupType === "ENCRYPTED_INNER" ? "ENCRYPTED_INNER" : "PLAINTEXT",
    isLegacyFormat: rawVersion < BACKUP_FORMAT_VERSION,
    skippedDisallowedKeysCount: sanitized.skippedDisallowedKeysCount,
    skippedInvalidEntriesCount: sanitized.skippedInvalidEntriesCount,
    removedSecretsCount: sanitized.removedSecretsCount,
    summary: summarizeBackupEntries(safeEntries),
  };
}

/**
 * Verifies the optional v3 SHA-256 accidental-corruption checksum against raw string entries.
 */
export async function verifyBackupSha256IfPresent(
  rawJson: string
): Promise<boolean> {
  try {
    const obj = JSON.parse(rawJson) as Partial<CalcupdfBackupPayload>;
    if (
      !obj ||
      typeof obj.integritySha256 !== "string" ||
      !obj.integritySha256.trim() ||
      !obj.entries ||
      typeof obj.entries !== "object" ||
      !globalThis.crypto?.subtle
    ) {
      return true;
    }
    const rawStringEntries: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj.entries)) {
      if (typeof v === "string") rawStringEntries[k] = v;
    }
    const computed = await computeBackupSha256(rawStringEntries);
    return computed === obj.integritySha256.trim().toLowerCase();
  } catch {
    return false;
  }
}

/**
 * Collects ONLY explicitly allowlisted user-data keys from `localStorage`.
 * Runs the idempotent legacy `localTestKey` scrub first without modifying user documents.
 */
export function collectAllCalcupdfLocalStorage(options?: {
  backupType?: "PLAINTEXT" | "ENCRYPTED_INNER";
}): CalcupdfBackupPayload {
  const snapshot: Record<string, string> = {};
  if (typeof window === "undefined") {
    return buildBackupPayload(snapshot, undefined, options);
  }
  try {
    // Ensure any lingering historical admin secret field is scrubbed before building snapshot
    runLegacySecretScrubOnStorage(window.localStorage);
    for (const key of BACKUP_ALLOWED_KEYS) {
      const val = window.localStorage.getItem(key);
      if (val !== null) {
        snapshot[key] = val;
      }
    }
  } catch {
    /* ignore storage access errors */
  }
  return buildBackupPayload(snapshot, undefined, options);
}

export interface AtomicRestoreResult {
  ok: boolean;
  writtenCount: number;
  totalCount: number;
  skippedDisallowedCount: number;
  quotaExceeded: boolean;
  rolledBack: boolean;
  error?: string;
}

const IDB_SYNCED_RESTORE_KEYS = new Set<string>([
  "calcupdf_offer_history_v1",
  "calcupdf_invoice_history_v1",
  "calcupdf_saved_styles_v1",
  "calcupdf_offer_style_v1",
  "calcupdf_offer_company_v1",
  "calcupdf_offer_draft_v1",
  "calcupdf_invoice_draft_v1",
]);

/**
 * Atomically applies validated backup entries with full snapshot & rollback.
 *
 * - Never writes any key outside `BACKUP_ALLOWED_KEYS`.
 * - Never modifies auth, admin, token, consent, or cloud-sync keys.
 * - If ANY `setItem` throws (e.g., `QuotaExceededError`), rolls back ALL modified keys
 *   to their exact prior values and returns `{ ok: false, rolledBack: true }`.
 */
export function applyCalcupdfBackupEntriesAtomic(
  entries: Record<string, string>,
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem">,
  mode: "merge" | "replace" = "merge"
): AtomicRestoreResult {
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!target) {
    return {
      ok: false,
      writtenCount: 0,
      totalCount: 0,
      skippedDisallowedCount: 0,
      quotaExceeded: false,
      rolledBack: false,
      error: "Brak dostępu do pamięci przeglądarki.",
    };
  }

  const sanitized = classifyAndSanitizeBackupEntries(entries);
  if (sanitized.rejectedReason) {
    return {
      ok: false,
      writtenCount: 0,
      totalCount: 0,
      skippedDisallowedCount: sanitized.skippedDisallowedKeysCount,
      quotaExceeded: false,
      rolledBack: false,
      error: "Dane kopii zapasowej nie przeszły weryfikacji bezpieczeństwa.",
    };
  }

  const allowedEntries: Array<[string, string]> = Object.entries(sanitized.entries).filter(
    ([k, v]) => canRestoreStorageKey(k) && typeof v === "string"
  );

  // Build rollback snapshot of every key we might touch
  const keysToTouch = new Set<string>(allowedEntries.map(([k]) => k));
  if (mode === "replace") {
    for (const k of BACKUP_ALLOWED_KEYS) {
      if (canRestoreStorageKey(k)) keysToTouch.add(k);
    }
  }

  const rollbackSnapshot = new Map<string, string | null>();
  try {
    for (const k of keysToTouch) {
      rollbackSnapshot.set(k, target.getItem(k));
    }
  } catch {
    return {
      ok: false,
      writtenCount: 0,
      totalCount: allowedEntries.length,
      skippedDisallowedCount: sanitized.skippedDisallowedKeysCount,
      quotaExceeded: false,
      rolledBack: false,
      error: "Nie udało się przygotować bezpiecznego punktu przywracania.",
    };
  }

  let writtenCount = 0;
  try {
    if (mode === "replace") {
      const incomingKeys = new Set(allowedEntries.map(([k]) => k));
      for (const k of BACKUP_ALLOWED_KEYS) {
        if (!incomingKeys.has(k) && canRestoreStorageKey(k) && rollbackSnapshot.get(k) !== null) {
          target.removeItem(k);
        }
      }
    }

    for (const [k, v] of allowedEntries) {
      target.setItem(k, v);
      writtenCount++;
    }
  } catch (err) {
    // Full rollback so browser never remains in a partially restored state
    for (const [k, prevVal] of rollbackSnapshot.entries()) {
      try {
        if (prevVal === null) {
          target.removeItem(k);
        } else {
          target.setItem(k, prevVal);
        }
      } catch {
        /* best-effort rollback */
      }
    }
    const quotaExceeded = isQuotaExceededError(err);
    return {
      ok: false,
      writtenCount: 0,
      totalCount: allowedEntries.length,
      skippedDisallowedCount: sanitized.skippedDisallowedKeysCount,
      quotaExceeded,
      rolledBack: true,
      error: quotaExceeded
        ? "Brak wolnego miejsca w pamięci przeglądarki - zmiany zostały cofnięte, Twoje dotychczasowe dane są bezpieczne."
        : "Błąd zapisu podczas przywracania - zmiany zostały cofnięte.",
    };
  }

  // Mirror large document keys to IndexedDB asynchronously when running in browser
  if (!storage && typeof window !== "undefined") {
    for (const [k, v] of allowedEntries) {
      if (IDB_SYNCED_RESTORE_KEYS.has(k)) {
        void idbMirrorSet(k, v);
      }
    }
  }

  return {
    ok: true,
    writtenCount,
    totalCount: allowedEntries.length,
    skippedDisallowedCount: sanitized.skippedDisallowedKeysCount,
    quotaExceeded: false,
    rolledBack: false,
  };
}

/**
 * Backward-compatible wrapper returning written count (0 on rolled-back error).
 */
export function applyCalcupdfBackupEntries(entries: Record<string, string>): number {
  const res = applyCalcupdfBackupEntriesAtomic(entries);
  return res.ok ? res.writtenCount : 0;
}
