export const DEFAULT_LOCAL_STORAGE_QUOTA_BYTES = 5 * 1024 * 1024; // ~5 MB typical browser limit

export type StorageHealthLevel = "ok" | "warn" | "critical";

export interface StorageKeyUsage {
  key: string;
  bytes: number;
}

export interface StorageUsageReport {
  totalBytes: number;
  calcupdfBytes: number;
  quotaBytes: number;
  percent: number;
  level: StorageHealthLevel;
  heaviestKeys: StorageKeyUsage[];
}

export const DRAFT_ONLY_STORAGE_KEYS = [
  "calcupdf_offer_draft_v1",
  "calcupdf_invoice_draft_v1",
  "calcupdf_protocol_draft_v1",
  "calcupdf_pl_doc_drafts_v1",
  "calcupdf_transfer_offer_items_v1",
  "calcupdf_transfer_invoice_from_offer_v1",
] as const;

export function estimateUtf16Bytes(value: string): number {
  return value.length * 2;
}

export function formatBytesLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1).replace(".", ",")} MB`;
}

export function measureStorageUsage(
  snapshot: Record<string, string | null | undefined>,
  quotaBytes = DEFAULT_LOCAL_STORAGE_QUOTA_BYTES
): StorageUsageReport {
  let totalBytes = 0;
  let calcupdfBytes = 0;
  const usages: StorageKeyUsage[] = [];

  for (const [key, value] of Object.entries(snapshot)) {
    if (typeof value !== "string") continue;
    const entryBytes = estimateUtf16Bytes(key) + estimateUtf16Bytes(value);
    totalBytes += entryBytes;
    if (key.startsWith("calcupdf_")) {
      calcupdfBytes += entryBytes;
      usages.push({ key, bytes: entryBytes });
    }
  }

  usages.sort((a, b) => b.bytes - a.bytes);
  const safeQuota = quotaBytes > 0 ? quotaBytes : DEFAULT_LOCAL_STORAGE_QUOTA_BYTES;
  const percent = Math.min(100, Math.round((totalBytes / safeQuota) * 100));
  const level: StorageHealthLevel =
    percent >= 85 ? "critical" : percent >= 60 ? "warn" : "ok";

  return {
    totalBytes,
    calcupdfBytes,
    quotaBytes: safeQuota,
    percent,
    level,
    heaviestKeys: usages.slice(0, 5),
  };
}

export function measureBrowserLocalStorage(): StorageUsageReport {
  if (typeof window === "undefined") {
    return measureStorageUsage({});
  }
  const snapshot: Record<string, string | null> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) snapshot[k] = localStorage.getItem(k);
    }
  } catch {
    /* ignore storage read errors */
  }
  return measureStorageUsage(snapshot);
}

/**
 * Inserts or updates a saved document entry in history without silent truncation.
 * - mode "overwrite": replaces the existing item matching targetId (if present) and moves it to the top.
 * - mode "copy": always prepends a new entry.
 */
export function upsertSavedEntry<T extends { id: string }>(
  list: T[],
  entry: T,
  mode: "overwrite" | "copy",
  targetId?: string | null,
  maxItems = 50
): T[] {
  const safeMax = Math.max(1, maxItems);
  if (mode === "overwrite" && targetId) {
    const withoutTarget = list.filter((item) => item.id !== targetId);
    return [{ ...entry, id: targetId }, ...withoutTarget].slice(0, safeMax);
  }
  return [entry, ...list.filter((item) => item.id !== entry.id)].slice(0, safeMax);
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String((err as { name?: unknown }).name) : "";
  const code = "code" in err ? Number((err as { code?: unknown }).code) : 0;
  return (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    code === 22 ||
    code === 1014
  );
}

export function safeSetLocalStorageItem(
  key: string,
  value: string,
  storage?: Pick<Storage, "setItem">
): { ok: boolean; quotaExceeded: boolean } {
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!target) return { ok: false, quotaExceeded: false };
  try {
    target.setItem(key, value);
    return { ok: true, quotaExceeded: false };
  } catch (err) {
    return { ok: false, quotaExceeded: isQuotaExceededError(err) };
  }
}

export function humanizeStorageKey(key: string, pl = true): string {
  const labels: Record<string, [string, string]> = {
    calcupdf_offer_history_v1: ["Zapisane oferty", "Saved quotes"],
    calcupdf_invoice_history_v1: ["Zapisane faktury", "Saved invoices"],
    calcupdf_saved_styles_v1: ["Szablony stylów i logo", "Brand style presets"],
    calcupdf_style_v1: ["Aktywny styl / logo", "Active style / logo"],
    calcupdf_offer_draft_v1: ["Szkic oferty", "Quote draft"],
    calcupdf_invoice_draft_v1: ["Szkic faktury", "Invoice draft"],
    calcupdf_contractors_v1: ["Książka kontrahentów", "Contractors book"],
    calcupdf_fuel_log_v1: ["Dziennik tankowań", "Fuel log"],
    calcupdf_house_budget_v1: ["Budżet budowy domu", "House build budget"],
    calcupdf_pl_doc_drafts_v1: ["Szkice dokumentów PL", "PL doc drafts"],
    calcupdf_workspace_config_v1: ["Układ Mojego Biurka", "My Desk layout"],
  };
  const found = labels[key];
  if (found) return pl ? found[0] : found[1];
  return key.replace(/^calcupdf_/, "").replace(/_v\d+$/, "");
}
