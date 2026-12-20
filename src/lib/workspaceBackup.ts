export const BACKUP_FORMAT_ID = "calcupdf-full-backup";
export const BACKUP_FORMAT_VERSION = 2;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB safety limit
export const MAX_BACKUP_KEYS = 64;

export interface CalcupdfBackupPayload {
  format: typeof BACKUP_FORMAT_ID;
  version: number;
  schemaVersion: number;
  checksum: string;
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

/**
 * Deterministic lightweight FNV-1a hex checksum to detect accidental file corruption.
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
    otherCount: Math.max(0, keys.length - offersCount - invoicesCount - contractorsCount),
  };
}

/**
 * Pure builder that collects only `calcupdf_*` keys from a key-value snapshot.
 */
export function buildBackupPayload(
  source: Record<string, string | null | undefined>,
  nowIso = new Date().toISOString()
): CalcupdfBackupPayload {
  const entries: Record<string, string> = {};
  const keys = Object.keys(source)
    .filter((k) => k.startsWith("calcupdf_") && k.length <= 80)
    .sort()
    .slice(0, MAX_BACKUP_KEYS);

  for (const key of keys) {
    const val = source[key];
    if (typeof val === "string") {
      entries[key] = val;
    }
  }

  return {
    format: BACKUP_FORMAT_ID,
    version: BACKUP_FORMAT_VERSION,
    schemaVersion: BACKUP_FORMAT_VERSION,
    checksum: computeBackupChecksum(entries),
    exportedAt: nowIso,
    entries,
  };
}

/**
 * Pure validator with backward compatibility for v1 backups, checksum verification,
 * and strict key filtering rejecting non-CalcuPDF keys.
 */
export function parseAndValidateBackupPayload(rawJson: string): {
  ok: boolean;
  entries: Record<string, string>;
  count: number;
  checksumValid?: boolean;
  schemaVersion?: number;
  summary?: BackupPreviewSummary;
  error?: string;
} {
  if (!rawJson || rawJson.length > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      entries: {},
      count: 0,
      error: "Plik kopii zapasowej jest pusty lub zbyt duży (maks. 5 MB).",
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      entries: {},
      count: 0,
      error: "Nieprawidłowy format JSON.",
    };
  }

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

  const safeEntries: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj.entries)) {
    if (!k.startsWith("calcupdf_") || k.length > 80) continue;
    if (typeof v !== "string") continue;
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (Object.keys(safeEntries).length >= MAX_BACKUP_KEYS) break;
    safeEntries[k] = v;
  }

  const count = Object.keys(safeEntries).length;
  if (count === 0) {
    return {
      ok: false,
      entries: {},
      count: 0,
      error: "Kopia zapasowa nie zawiera żadnych danych CalcuPDF.",
    };
  }

  const schemaVersion =
    typeof obj.schemaVersion === "number"
      ? obj.schemaVersion
      : typeof obj.version === "number"
        ? obj.version
        : 1;

  let checksumValid = true;
  if (typeof obj.checksum === "string" && obj.checksum.length > 0) {
    checksumValid = computeBackupChecksum(safeEntries) === obj.checksum;
    if (!checksumValid) {
      return {
        ok: false,
        entries: {},
        count: 0,
        checksumValid: false,
        schemaVersion,
        error: "Suma kontrolna pliku nie zgadza się — kopia może być uszkodzona.",
      };
    }
  }

  return {
    ok: true,
    entries: safeEntries,
    count,
    checksumValid,
    schemaVersion,
    summary: summarizeBackupEntries(safeEntries),
  };
}

export function collectAllCalcupdfLocalStorage(): CalcupdfBackupPayload {
  const snapshot: Record<string, string> = {};
  if (typeof window === "undefined") return buildBackupPayload(snapshot);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("calcupdf_")) {
        const val = localStorage.getItem(key);
        if (val !== null) snapshot[key] = val;
      }
    }
  } catch {
    /* ignore storage access errors */
  }
  return buildBackupPayload(snapshot);
}

export function applyCalcupdfBackupEntries(entries: Record<string, string>): number {
  if (typeof window === "undefined") return 0;
  let written = 0;
  for (const [k, v] of Object.entries(entries)) {
    if (!k.startsWith("calcupdf_") || typeof v !== "string") continue;
    try {
      localStorage.setItem(k, v);
      written++;
    } catch {
      /* ignore quota errors per key */
    }
  }
  return written;
}
