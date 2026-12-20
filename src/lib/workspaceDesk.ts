export type DeskDocStatus = "none" | "draft" | "sent" | "paid" | "accepted";
export type DeskSortMode = "newest" | "name" | "type";
export type DeskViewMode = "grid" | "table";

export const DESK_META_STORAGE_KEY = "calcupdf_desk_meta_v1";
export const DESK_LAST_BACKUP_KEY = "calcupdf_last_backup_at";
export const BACKUP_REMINDER_DAYS = 30;

export interface DeskMetaState {
  statuses: Record<string, DeskDocStatus>;
  updatedAt?: Record<string, string>;
  pinnedIds?: string[];
  viewMode?: DeskViewMode;
  hideFinanceStrip?: boolean;
}

export const DEFAULT_DESK_META: DeskMetaState = {
  statuses: {},
  updatedAt: {},
  pinnedIds: [],
  viewMode: "grid",
  hideFinanceStrip: false,
};

export interface DeskStatusOption {
  id: DeskDocStatus;
  labelPl: string;
  labelEn: string;
  dotClass: string;
  badgeClass: string;
}

export const DESK_STATUS_OPTIONS: DeskStatusOption[] = [
  {
    id: "none",
    labelPl: "Bez statusu",
    labelEn: "No status",
    dotClass: "bg-slate-300 dark:bg-white/25",
    badgeClass:
      "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-[#141923] dark:text-[#A7B1C2]",
  },
  {
    id: "draft",
    labelPl: "Szkic",
    labelEn: "Draft",
    dotClass: "bg-slate-500 dark:bg-slate-400",
    badgeClass:
      "border-slate-300 bg-slate-100 text-slate-800 dark:border-white/15 dark:bg-white/[0.08] dark:text-[#E5E8EE]",
  },
  {
    id: "sent",
    labelPl: "Wysłano",
    labelEn: "Sent",
    dotClass: "bg-amber-500 dark:bg-[#DFA44C]",
    badgeClass:
      "border-amber-300 bg-amber-50 text-amber-900 dark:border-[#DFA44C]/35 dark:bg-[#DFA44C]/15 dark:text-[#F5DCAB]",
  },
  {
    id: "paid",
    labelPl: "Opłacono",
    labelEn: "Paid",
    dotClass: "bg-emerald-500 dark:bg-emerald-400",
    badgeClass:
      "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-200",
  },
  {
    id: "accepted",
    labelPl: "Zaakceptowano",
    labelEn: "Accepted",
    dotClass: "bg-sky-500 dark:bg-sky-400",
    badgeClass:
      "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200",
  },
];

export function getDeskStatusMeta(status: DeskDocStatus | undefined): DeskStatusOption {
  return (
    DESK_STATUS_OPTIONS.find((item) => item.id === (status ?? "none")) ??
    DESK_STATUS_OPTIONS[0]
  );
}

export function isValidDeskStatus(value: unknown): value is DeskDocStatus {
  return (
    value === "none" ||
    value === "draft" ||
    value === "sent" ||
    value === "paid" ||
    value === "accepted"
  );
}

export function parseDeskMeta(raw: unknown): DeskMetaState {
  if (!raw || typeof raw !== "object") return DEFAULT_DESK_META;
  const obj = raw as Record<string, unknown>;
  const statuses: Record<string, DeskDocStatus> = {};
  const updatedAt: Record<string, string> = {};
  const pinnedIds: string[] = [];

  if (obj.statuses && typeof obj.statuses === "object") {
    for (const [k, v] of Object.entries(obj.statuses as Record<string, unknown>)) {
      if (isValidDeskStatus(v) && v !== "none") {
        statuses[k] = v;
      }
    }
  }
  if (obj.updatedAt && typeof obj.updatedAt === "object") {
    for (const [k, v] of Object.entries(obj.updatedAt as Record<string, unknown>)) {
      if (typeof v === "string" && v.length <= 40) {
        updatedAt[k] = v;
      }
    }
  }
  if (Array.isArray(obj.pinnedIds)) {
    for (const id of obj.pinnedIds) {
      if (typeof id === "string" && id.trim() && !pinnedIds.includes(id)) {
        pinnedIds.push(id);
      }
    }
  }
  const viewMode: DeskViewMode = obj.viewMode === "table" ? "table" : "grid";
  const hideFinanceStrip = Boolean(obj.hideFinanceStrip);
  return { statuses, updatedAt, pinnedIds, viewMode, hideFinanceStrip };
}

export function setDeskItemStatus(
  meta: DeskMetaState,
  itemId: string,
  status: DeskDocStatus,
  nowIso = new Date().toISOString()
): DeskMetaState {
  const nextStatuses = { ...meta.statuses };
  const nextUpdated = { ...(meta.updatedAt ?? {}) };
  if (status === "none") {
    delete nextStatuses[itemId];
  } else {
    nextStatuses[itemId] = status;
  }
  nextUpdated[itemId] = nowIso;
  return { ...meta, statuses: nextStatuses, updatedAt: nextUpdated };
}

export function setDeskBulkStatus(
  meta: DeskMetaState,
  itemIds: string[],
  status: DeskDocStatus,
  nowIso = new Date().toISOString()
): DeskMetaState {
  let next = meta;
  for (const id of itemIds) {
    next = setDeskItemStatus(next, id, status, nowIso);
  }
  return next;
}

export function toggleDeskItemPin(meta: DeskMetaState, itemId: string): DeskMetaState {
  const current = meta.pinnedIds ?? [];
  const exists = current.includes(itemId);
  const pinnedIds = exists
    ? current.filter((id) => id !== itemId)
    : [itemId, ...current].slice(0, 30);
  return { ...meta, pinnedIds };
}

export function loadDeskMeta(): DeskMetaState {
  if (typeof window === "undefined") return DEFAULT_DESK_META;
  try {
    const raw = localStorage.getItem(DESK_META_STORAGE_KEY);
    if (!raw) return DEFAULT_DESK_META;
    return parseDeskMeta(JSON.parse(raw));
  } catch {
    return DEFAULT_DESK_META;
  }
}

export function saveDeskMeta(meta: DeskMetaState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DESK_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    /* ignore quota errors */
  }
}

export function readLastBackupAt(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = localStorage.getItem(DESK_LAST_BACKUP_KEY);
    return val && val.length >= 10 ? val : null;
  } catch {
    return null;
  }
}

export function markBackupExported(nowIso = new Date().toISOString()): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DESK_LAST_BACKUP_KEY, nowIso);
  } catch {
    /* ignore */
  }
}

export function getDaysSinceBackup(
  lastBackupIso: string | null,
  nowMs = Date.now()
): number | null {
  if (!lastBackupIso) return null;
  const parsed = Date.parse(lastBackupIso);
  if (!Number.isFinite(parsed)) return null;
  const diff = Math.max(0, nowMs - parsed);
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

export function shouldShowBackupReminder(
  itemCount: number,
  lastBackupIso: string | null,
  nowMs = Date.now(),
  thresholdDays = BACKUP_REMINDER_DAYS
): boolean {
  if (itemCount < 3) return false;
  const days = getDaysSinceBackup(lastBackupIso, nowMs);
  if (days === null) return true;
  return days >= thresholdDays;
}

export interface SortableDeskEntry {
  id: string;
  title: string;
  badgeText: string;
  orderIndex: number;
  pinned?: boolean;
}

export function sortDeskEntries<T extends SortableDeskEntry>(
  entries: T[],
  mode: DeskSortMode,
  lang: "pl" | "en" = "pl"
): T[] {
  const copy = [...entries];
  copy.sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    if (mode === "name") {
      return a.title.localeCompare(b.title, lang === "pl" ? "pl" : "en");
    }
    if (mode === "type") {
      const byType = a.badgeText.localeCompare(b.badgeText, "en");
      return byType !== 0 ? byType : a.title.localeCompare(b.title, lang === "pl" ? "pl" : "en");
    }
    return a.orderIndex - b.orderIndex;
  });
  return copy;
}

export interface DeskFinancialSummary {
  monthLabel: string;
  totalMonthPln: number;
  paidPln: number;
  unpaidPln: number;
  invoiceCount: number;
  offerCount: number;
  hasData: boolean;
}

interface StoredInvoiceLite {
  id?: string;
  docNumber?: string;
  subtype?: string;
  buyerName?: string;
  savedAt?: string;
  currency?: string;
  totalGross?: number;
  data?: {
    issueDate?: string;
    buyerNip?: string;
    paymentStatus?: string;
    items?: Array<{ qty?: number; netPrice?: number; vatRate?: number | string }>;
  };
}

interface StoredOfferLite {
  id?: string;
  docNumber?: string;
  clientName?: string;
  savedAt?: string;
  currency?: string;
  totalGross?: number;
  data?: {
    issueDate?: string;
  };
}

function safeJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function computeDeskFinancialSummary(
  snapshot: Record<string, string | null | undefined>,
  statuses: Record<string, DeskDocStatus>,
  monthPrefix: string // YYYY-MM
): DeskFinancialSummary {
  const invoices = safeJsonArray<StoredInvoiceLite>(snapshot["calcupdf_invoice_history_v1"]);
  const offers = safeJsonArray<StoredOfferLite>(snapshot["calcupdf_offer_history_v1"]);

  let totalMonthPln = 0;
  let paidPln = 0;
  let unpaidPln = 0;

  for (const inv of invoices) {
    if (!inv || typeof inv.totalGross !== "number" || !Number.isFinite(inv.totalGross)) continue;
    const isPln = !inv.currency || inv.currency === "zł" || inv.currency === "PLN";
    if (!isPln) continue;
    const dateStr = inv.data?.issueDate || inv.savedAt?.slice(0, 10) || "";
    const deskStatus = inv.id ? statuses[`invoice-${inv.id}`] : undefined;
    const isPaid = deskStatus === "paid" || inv.data?.paymentStatus === "Zapłacono";

    if (dateStr.startsWith(monthPrefix)) {
      totalMonthPln += inv.totalGross;
    }
    if (isPaid) {
      paidPln += inv.totalGross;
    } else {
      unpaidPln += inv.totalGross;
    }
  }

  for (const off of offers) {
    if (!off || typeof off.totalGross !== "number" || !Number.isFinite(off.totalGross)) continue;
    const isPln = !off.currency || off.currency === "zł" || off.currency === "PLN";
    if (!isPln) continue;
    const dateStr = off.data?.issueDate || off.savedAt?.slice(0, 10) || "";
    if (dateStr.startsWith(monthPrefix)) {
      totalMonthPln += off.totalGross;
    }
  }

  return {
    monthLabel: monthPrefix,
    totalMonthPln: Math.round(totalMonthPln * 100) / 100,
    paidPln: Math.round(paidPln * 100) / 100,
    unpaidPln: Math.round(unpaidPln * 100) / 100,
    invoiceCount: invoices.length,
    offerCount: offers.length,
    hasData: invoices.length > 0 || offers.length > 0,
  };
}

function escapeCsvCell(val: string | number | undefined | null): string {
  const str = String(val ?? "").replace(/\r?\n/g, " ");
  if (str.includes(";") || str.includes('"') || str.includes(",")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSalesRegisterCsv(
  snapshot: Record<string, string | null | undefined>,
  statuses: Record<string, DeskDocStatus>,
  filterIds?: Set<string>
): string {
  const invoices = safeJsonArray<StoredInvoiceLite>(snapshot["calcupdf_invoice_history_v1"]);
  const offers = safeJsonArray<StoredOfferLite>(snapshot["calcupdf_offer_history_v1"]);

  const header = [
    "Data",
    "Numer dokumentu",
    "Typ",
    "Kontrahent",
    "NIP",
    "Waluta",
    "Brutto",
    "Status",
  ].join(";");

  const lines: string[] = [header];

  for (const inv of invoices) {
    if (!inv?.id) continue;
    const itemId = `invoice-${inv.id}`;
    if (filterIds && filterIds.size > 0 && !filterIds.has(itemId)) continue;
    const st = getDeskStatusMeta(statuses[itemId]).labelPl;
    const date = inv.data?.issueDate || inv.savedAt?.slice(0, 10) || "";
    const gross = Number(inv.totalGross ?? 0).toFixed(2).replace(".", ",");
    lines.push(
      [
        escapeCsvCell(date),
        escapeCsvCell(inv.docNumber || ""),
        escapeCsvCell(inv.subtype || "Faktura"),
        escapeCsvCell(inv.buyerName || ""),
        escapeCsvCell(inv.data?.buyerNip || ""),
        escapeCsvCell(inv.currency || "PLN"),
        escapeCsvCell(gross),
        escapeCsvCell(st === "Bez statusu" ? inv.data?.paymentStatus || "Do zapłaty" : st),
      ].join(";")
    );
  }

  for (const off of offers) {
    if (!off?.id) continue;
    const itemId = `offer-${off.id}`;
    if (filterIds && filterIds.size > 0 && !filterIds.has(itemId)) continue;
    const st = getDeskStatusMeta(statuses[itemId]).labelPl;
    const date = off.data?.issueDate || off.savedAt?.slice(0, 10) || "";
    const gross = Number(off.totalGross ?? 0).toFixed(2).replace(".", ",");
    lines.push(
      [
        escapeCsvCell(date),
        escapeCsvCell(off.docNumber || ""),
        escapeCsvCell("Oferta"),
        escapeCsvCell(off.clientName || ""),
        escapeCsvCell(""),
        escapeCsvCell(off.currency || "PLN"),
        escapeCsvCell(gross),
        escapeCsvCell(st),
      ].join(";")
    );
  }

  return `\uFEFF${lines.join("\r\n")}`;
}

export function incrementDocNumberForClone(docNumber: string, now = new Date()): string {
  const ym = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const replaced = docNumber.replace(/(\d+)$/, (m) =>
    String(Number(m) + 1).padStart(m.length, "0")
  );
  if (replaced !== docNumber) return replaced;
  return `${docNumber || "DOC"}/${ym}/002`;
}

/**
 * Duplicates a saved Offer or Invoice in localStorage with an incremented number and today's date.
 */
export function duplicateDeskDocumentInStorage(
  sourceKind: string,
  rawId: string,
  now = new Date()
): { newItemId: string; newDocNumber: string } | null {
  if (typeof window === "undefined") return null;
  const todayIso = now.toISOString().slice(0, 10);
  const nowIso = now.toISOString();

  try {
    if (sourceKind === "invoice") {
      const key = "calcupdf_invoice_history_v1";
      const list = safeJsonArray<Record<string, unknown>>(localStorage.getItem(key));
      const found = list.find((x) => x.id === rawId);
      if (!found) return null;
      const newId = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const nextNum = incrementDocNumberForClone(String(found.docNumber || "FV/2026/001"), now);
      const dataObj = (found.data && typeof found.data === "object"
        ? { ...(found.data as Record<string, unknown>) }
        : {}) as Record<string, unknown>;
      dataObj.docNumber = nextNum;
      dataObj.issueDate = todayIso;
      dataObj.saleDate = todayIso;
      const clone = {
        ...found,
        id: newId,
        savedAt: nowIso,
        docNumber: nextNum,
        customName: found.customName ? `${found.customName} (kopia)` : undefined,
        data: dataObj,
      };
      localStorage.setItem(key, JSON.stringify([clone, ...list].slice(0, 50)));
      return { newItemId: `invoice-${newId}`, newDocNumber: nextNum };
    }

    if (sourceKind === "offer") {
      const key = "calcupdf_offer_history_v1";
      const list = safeJsonArray<Record<string, unknown>>(localStorage.getItem(key));
      const found = list.find((x) => x.id === rawId);
      if (!found) return null;
      const newId = `off_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const nextNum = incrementDocNumberForClone(String(found.docNumber || "OF/2026/001"), now);
      const dataObj = (found.data && typeof found.data === "object"
        ? { ...(found.data as Record<string, unknown>) }
        : {}) as Record<string, unknown>;
      dataObj.docNumber = nextNum;
      dataObj.issueDate = todayIso;
      const clone = {
        ...found,
        id: newId,
        savedAt: nowIso,
        docNumber: nextNum,
        customName: found.customName ? `${found.customName} (kopia)` : undefined,
        data: dataObj,
      };
      localStorage.setItem(key, JSON.stringify([clone, ...list].slice(0, 50)));
      return { newItemId: `offer-${newId}`, newDocNumber: nextNum };
    }
  } catch {
    return null;
  }
  return null;
}

