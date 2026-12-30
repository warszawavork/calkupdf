import {
  DEFAULT_OFFER_DATA,
  DEFAULT_OFFER_STYLE,
  OfferStyle,
  SavedOfferEntry,
  SavedStylePreset,
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";
import { TrashedStorageRestore } from "@/lib/workspaceConfig";

import {
  SavedInvoiceEntry,
  STORAGE_KEY_INVOICE_HISTORY,
} from "@/types/invoice";

export type ShortcutCategory = "template" | "document" | "calc";
export type ShortcutSourceKind =
  | "saved-style"
  | "active-style"
  | "offer"
  | "offer-draft"
  | "invoice"
  | "invoice-draft"
  | "protocol-draft"
  | "pl-doc"
  | "cmr"
  | "car"
  | "fuel"
  | "house"
  | "calc-report"
  | "configurator"
  | "smart-contract";

export interface WorkspaceShortcut {
  id: string;
  category: ShortcutCategory;
  sourceKind: ShortcutSourceKind;
  rawId?: string;
  label: string;
  meta: string;
  href: string;
  accentColor?: string;
  removable: boolean;
}

export type StorageSnapshot = Record<string, string | null | undefined>;

export const FUEL_LOG_STORAGE_KEY = "calcupdf_fuel_log_v1";
export const CAR_PROFILE_STORAGE_KEY = "calcupdf_car_profile_v1";
export const LEGACY_CAR_PROFILE_STORAGE_KEY = "calcupdf_fuel_car_v1";
export const HOUSE_BUDGET_STORAGE_KEY = "calcupdf_house_budget_v1";
export const MY_CAR_STORAGE_KEY = "calcupdf_my_car_v1";
export const CMR_PROFILE_STORAGE_KEY = "calcupdf_cmr_profile_v1";
export const OFFER_DRAFT_STORAGE_KEY = "calcupdf_offer_draft_v1";
export const INVOICE_DRAFT_STORAGE_KEY = "calcupdf_invoice_draft_v1";
export const PROTOCOL_DRAFT_STORAGE_KEY = "calcupdf_protocol_draft_v1";
export const PL_DOC_DRAFTS_STORAGE_KEY = "calcupdf_pl_doc_drafts_v1";
export const CALC_SAVED_RESULTS_KEY = "calcupdf_calc_saved_v1";
export const CONFIGURATOR_SAVED_KEY = "calcupdf_configurator_saved_v1";
export const SMART_CONTRACTS_STORAGE_KEY = "calcupdf_smart_contracts_v1";

function safeParseJson<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function formatShortcutAmount(value: number, currency: string): string {
  if (!Number.isFinite(value)) return "";
  const formatted = new Intl.NumberFormat("pl-PL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${formatted} ${currency || "zł"}`.trim();
}

function firstNonEmptyLine(text: unknown): string {
  if (typeof text !== "string") return "";
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines[0] || "";
}

function hasCustomBranding(
  style: Partial<OfferStyle> | null,
  company: Partial<{
    companyName: string;
    contactEmail: string;
    contactPhone: string;
  }> | null
): boolean {
  if (!style && !company) return false;
  if (style) {
    if (style.logoDataUrl) return true;
    if (style.signatureDataUrl) return true;
    if (style.showWatermark) return true;
    if (style.paletteId && style.paletteId !== DEFAULT_OFFER_STYLE.paletteId) return true;
    if (style.accentColor && style.accentColor !== DEFAULT_OFFER_STYLE.accentColor) return true;
  }
  if (company) {
    const name = company.companyName?.trim();
    if (name && name !== DEFAULT_OFFER_DATA.companyName) return true;
    const email = company.contactEmail?.trim();
    if (email && email !== DEFAULT_OFFER_DATA.contactEmail) return true;
  }
  return false;
}

/**
 * Pure collector that builds the user's "Moje Biurko" shortcuts from a key-value snapshot
 * (testable with zero browser/DOM globals).
 */
export function collectWorkspaceShortcuts(
  storage: StorageSnapshot,
  lang: "pl" | "en" = "pl"
): WorkspaceShortcut[] {
  const pl = lang === "pl";
  const list: WorkspaceShortcut[] = [];

  // 1. Saved Offer Style Presets (highest value templates)
  const styles = safeParseJson<SavedStylePreset[]>(storage[STORAGE_KEY_STYLES_LIST]);
  if (Array.isArray(styles)) {
    for (const s of styles.slice(0, 50)) {
      if (!s || typeof s.id !== "string" || !s.name) continue;
      const metaParts: string[] = [];
      if (s.company?.companyName) metaParts.push(s.company.companyName);
      if (s.style?.logoDataUrl) metaParts.push("Logo");
      if (s.style?.showWatermark) metaParts.push(pl ? "Znak wodny" : "Watermark");
      list.push({
        id: `saved-style-${s.id}`,
        category: "template",
        sourceKind: "saved-style",
        rawId: s.id,
        label: s.name,
        meta: metaParts.join(" · ") || (pl ? "Szablon oferty PDF" : "PDF quote template"),
        href: `/generator-ofert?styleId=${encodeURIComponent(s.id)}`,
        accentColor: s.style?.accentColor || DEFAULT_OFFER_STYLE.accentColor,
        removable: true,
      });
    }
  }

  // 2. Active Brand / Company Style (if user customized style or company header)
  const activeStyle = safeParseJson<Partial<OfferStyle>>(storage[STORAGE_KEY_STYLE]);
  const activeCompany = safeParseJson<{
    companyName?: string;
    contactEmail?: string;
    contactPhone?: string;
  }>(storage[STORAGE_KEY_COMPANY]);

  if (hasCustomBranding(activeStyle, activeCompany)) {
    const companyTitle = activeCompany?.companyName?.trim();
    const metaParts: string[] = [pl ? "Aktywny styl" : "Active brand"];
    if (activeStyle?.logoDataUrl) metaParts.push("Logo");
    if (activeStyle?.signatureDataUrl) metaParts.push(pl ? "Podpis" : "Signature");
    list.push({
      id: "active-brand-style",
      category: "template",
      sourceKind: "active-style",
      label: companyTitle || (pl ? "Mój szablon firmy" : "My brand template"),
      meta: metaParts.join(" · "),
      href: "/generator-ofert",
      accentColor: activeStyle?.accentColor || DEFAULT_OFFER_STYLE.accentColor,
      removable: true,
    });
  }

  // 3. Saved Offers & Cost Estimates
  const offers = safeParseJson<SavedOfferEntry[]>(storage[STORAGE_KEY_HISTORY]);
  if (Array.isArray(offers)) {
    for (const o of offers.slice(0, 50)) {
      if (!o || typeof o.id !== "string") continue;
      const metaParts: string[] = [];
      if (o.docNumber) metaParts.push(o.docNumber);
      if (typeof o.totalGross === "number" && o.totalGross > 0) {
        metaParts.push(formatShortcutAmount(o.totalGross, o.currency || "zł"));
      }
      if (o.savedAt) {
        metaParts.push(o.savedAt.slice(0, 10));
      }
      list.push({
        id: `offer-${o.id}`,
        category: "document",
        sourceKind: "offer",
        rawId: o.id,
        label:
          o.customName ||
          o.clientName ||
          o.docNumber ||
          (pl ? "Zapisana oferta" : "Saved quote"),
        meta: metaParts.join(" · ") || (pl ? "Oferta A4" : "A4 Quote"),
        href: `/generator-ofert?offerId=${encodeURIComponent(o.id)}`,
        accentColor: o.style?.accentColor,
        removable: true,
      });
    }
  }

  // 3B. Auto-saved Offer Work-in-Progress Draft
  const offerDraft = safeParseJson<{
    updatedAt?: string;
    data?: { clientName?: string; docNumber?: string; currency?: string };
    totalGross?: number;
  }>(storage[OFFER_DRAFT_STORAGE_KEY]);
  if (offerDraft?.data) {
    const metaParts: string[] = [pl ? "Wersja robocza" : "Auto-saved draft"];
    if (typeof offerDraft.totalGross === "number" && offerDraft.totalGross > 0) {
      metaParts.push(formatShortcutAmount(offerDraft.totalGross, offerDraft.data.currency || "zł"));
    }
    if (offerDraft.updatedAt) {
      metaParts.push(offerDraft.updatedAt.slice(0, 10));
    }
    list.push({
      id: "doc-offer-draft",
      category: "document",
      sourceKind: "offer-draft",
      label:
        offerDraft.data.clientName?.trim() ||
        offerDraft.data.docNumber?.trim() ||
        (pl ? "Oferta w trakcie" : "Quote draft"),
      meta: metaParts.join(" · "),
      href: "/generator-ofert?offerDraft=1",
      removable: true,
    });
  }

  // 3B2. Saved Invoices & Documents
  const savedInvoices = safeParseJson<SavedInvoiceEntry[]>(
    storage[STORAGE_KEY_INVOICE_HISTORY]
  );
  if (Array.isArray(savedInvoices)) {
    for (const inv of savedInvoices.slice(0, 50)) {
      if (!inv || typeof inv.id !== "string") continue;
      const metaParts: string[] = [];
      if (inv.docNumber) metaParts.push(inv.docNumber);
      if (typeof inv.totalGross === "number" && inv.totalGross > 0) {
        metaParts.push(formatShortcutAmount(inv.totalGross, inv.currency || "zł"));
      }
      if (inv.savedAt) {
        metaParts.push(inv.savedAt.slice(0, 10));
      }
      list.push({
        id: `invoice-${inv.id}`,
        category: "document",
        sourceKind: "invoice",
        rawId: inv.id,
        label:
          inv.customName ||
          inv.buyerName ||
          inv.docNumber ||
          (pl ? "Zapisana faktura" : "Saved invoice"),
        meta: metaParts.join(" · ") || (pl ? "Faktura A4" : "A4 Invoice"),
        href: `/generator-faktur?subtype=${encodeURIComponent(inv.subtype || "vat-invoice")}&invoiceId=${encodeURIComponent(inv.id)}`,
        accentColor: inv.style?.accentColor,
        removable: true,
      });
    }
  }

  // 3C. Auto-saved Invoice / Document Draft
  const invoiceDraft = safeParseJson<{
    subtype?: string;
    docNumber?: string;
    buyerName?: string;
    currency?: string;
    totalGross?: number;
    updatedAt?: string;
  }>(storage[INVOICE_DRAFT_STORAGE_KEY]);
  if (invoiceDraft && (invoiceDraft.docNumber || invoiceDraft.buyerName)) {
    const metaParts: string[] = [invoiceDraft.docNumber || (pl ? "Faktura" : "Invoice")];
    if (typeof invoiceDraft.totalGross === "number" && invoiceDraft.totalGross > 0) {
      metaParts.push(formatShortcutAmount(invoiceDraft.totalGross, invoiceDraft.currency || "zł"));
    }
    if (invoiceDraft.updatedAt) {
      metaParts.push(invoiceDraft.updatedAt.slice(0, 10));
    }
    list.push({
      id: "doc-invoice-draft",
      category: "document",
      sourceKind: "invoice-draft",
      label:
        invoiceDraft.buyerName?.trim() ||
        invoiceDraft.docNumber?.trim() ||
        (pl ? "Faktura robocza" : "Invoice draft"),
      meta: metaParts.join(" · "),
      href: `/generator-faktur?subtype=${encodeURIComponent(invoiceDraft.subtype || "vat-invoice")}&draft=1`,
      removable: true,
    });
  }

  // 3D. Auto-saved Protocol Draft
  const protocolDraft = safeParseJson<{
    protocolNo?: string;
    client?: string;
    date?: string;
  }>(storage[PROTOCOL_DRAFT_STORAGE_KEY]);
  if (protocolDraft && (protocolDraft.protocolNo || protocolDraft.client)) {
    const metaParts = [protocolDraft.protocolNo || (pl ? "Protokół odbioru" : "Protocol")];
    if (protocolDraft.date) metaParts.push(protocolDraft.date);
    list.push({
      id: "doc-protocol-draft",
      category: "document",
      sourceKind: "protocol-draft",
      label: protocolDraft.client?.trim() || (pl ? "Protokół odbioru" : "Handover protocol"),
      meta: metaParts.join(" · "),
      href: "/protokol-odbioru?draft=1",
      removable: true,
    });
  }

  // 3E. Auto-saved Polish Legal / Business Document Drafts (Umowa najmu, Wypowiedzenie, Wezwanie...)
  const plDocsMap = safeParseJson<
    Record<
      string,
      {
        slug?: string;
        title?: string;
        partyLabel?: string;
        updatedAt?: string;
      }
    >
  >(storage[PL_DOC_DRAFTS_STORAGE_KEY]);
  if (plDocsMap && typeof plDocsMap === "object" && !Array.isArray(plDocsMap)) {
    for (const [slugKey, entry] of Object.entries(plDocsMap).slice(0, 50)) {
      if (!entry || typeof entry !== "object") continue;
      const slug = (entry.slug || slugKey).trim();
      if (!slug) continue;
      const metaParts: string[] = [];
      if (entry.partyLabel?.trim()) metaParts.push(entry.partyLabel.trim());
      if (entry.updatedAt) metaParts.push(entry.updatedAt.slice(0, 10));
      list.push({
        id: `pl-doc-${slug}`,
        category: "document",
        sourceKind: "pl-doc",
        rawId: slug,
        label: entry.title?.trim() || slug,
        meta: metaParts.join(" · ") || (pl ? "Dokument A4" : "A4 Document"),
        href: `/dokumenty/${encodeURIComponent(slug)}`,
        removable: true,
      });
    }
  }

  // 4. Saved CMR Carrier & Sender Profile
  const cmr = safeParseJson<{
    sender?: string;
    carrier?: string;
    tractorPlate?: string;
    trailerPlate?: string;
  }>(storage[CMR_PROFILE_STORAGE_KEY]);
  if (cmr && (cmr.carrier || cmr.sender || cmr.tractorPlate)) {
    const carrierName = firstNonEmptyLine(cmr.carrier) || firstNonEmptyLine(cmr.sender);
    const plates = [cmr.tractorPlate, cmr.trailerPlate].filter(Boolean).join(" / ");
    const metaParts = [pl ? "Profil CMR" : "CMR Profile"];
    if (plates) metaParts.push(plates);
    list.push({
      id: "doc-cmr-profile",
      category: "document",
      sourceKind: "cmr",
      label: carrierName || (pl ? "Szablon listu CMR" : "CMR Freight Template"),
      meta: metaParts.join(" · "),
      href: "/generator-cmr",
      removable: true,
    });
  }

  // 5. Saved Car Sale Contract Draft
  const car = safeParseJson<{
    carBrandModel?: string;
    carPlate?: string;
    carYear?: string;
  }>(storage[MY_CAR_STORAGE_KEY]);
  if (car && (car.carBrandModel || car.carPlate)) {
    const metaParts = [pl ? "Umowa kupna-sprzedaży" : "Car sale contract"];
    if (car.carPlate) metaParts.push(car.carPlate);
    if (car.carYear) metaParts.push(car.carYear);
    list.push({
      id: "doc-my-car",
      category: "document",
      sourceKind: "car",
      label: car.carBrandModel || (pl ? "Moje auto - umowa" : "Car sale draft"),
      meta: metaParts.join(" · "),
      href: "/umowa-kupna-sprzedazy-samochodu",
      removable: true,
    });
  }

  // 6. Fuel & EV Log
  const fuelLogs = safeParseJson<Array<{ carBrandModel?: string }>>(
    storage[FUEL_LOG_STORAGE_KEY]
  );
  const fuelCar = safeParseJson<{ carBrandModel?: string }>(
    storage[CAR_PROFILE_STORAGE_KEY] ?? storage[LEGACY_CAR_PROFILE_STORAGE_KEY]
  );
  if (Array.isArray(fuelLogs) && fuelLogs.length > 0) {
    const carLabel = fuelCar?.carBrandModel || fuelLogs[0]?.carBrandModel;
    const countLabel = pl
      ? `${fuelLogs.length} ${fuelLogs.length === 1 ? "wpis" : fuelLogs.length < 5 ? "wpisy" : "wpisów"}`
      : `${fuelLogs.length} entries`;
    list.push({
      id: "calc-fuel-log",
      category: "calc",
      sourceKind: "fuel",
      label: pl ? "Dziennik tankowań" : "Fuel & EV log",
      meta: carLabel ? `${carLabel} · ${countLabel}` : countLabel,
      href: "/kalkulator-spalania",
      removable: true,
    });
  }

  // 7. House Build Budget
  const house = safeParseJson<{
    projectName?: string;
    houseAreaM2?: number;
    items?: Array<{ enabled?: boolean }>;
  }>(storage[HOUSE_BUDGET_STORAGE_KEY]);
  if (house) {
    const metaParts: string[] = [];
    if (house.houseAreaM2) metaParts.push(`${house.houseAreaM2} m²`);
    if (Array.isArray(house.items)) {
      const enabledCount = house.items.filter((i) => i.enabled !== false).length;
      metaParts.push(pl ? `${enabledCount} pozycji` : `${enabledCount} items`);
    }
    list.push({
      id: "calc-house-budget",
      category: "calc",
      sourceKind: "house",
      label: house.projectName || (pl ? "Budżet budowy domu" : "House build budget"),
      meta: metaParts.join(" · ") || (pl ? "6 etapów budowy" : "6 build stages"),
      href: "/kalkulator-budowy-domu",
      removable: true,
    });
  }

  // 8. Saved Calculator Reports (Salary, B2B Rate, Margin, Transport, Materials)
  const calcSaved = safeParseJson<
    Array<{ id?: string; title?: string; meta?: string; href?: string; updatedAt?: string }>
  >(storage[CALC_SAVED_RESULTS_KEY]);
  if (Array.isArray(calcSaved)) {
    for (const c of calcSaved.slice(0, 50)) {
      if (!c || typeof c.id !== "string" || !c.title || !c.href) continue;
      const parts = [c.meta, c.updatedAt ? c.updatedAt.slice(0, 10) : ""].filter(Boolean);
      list.push({
        id: `calc-report-${c.id}`,
        category: "calc",
        sourceKind: "calc-report",
        rawId: c.id,
        label: c.title,
        meta: parts.join(" · ") || (pl ? "Kalkulacja PDF" : "PDF Calculation"),
        href: c.href,
        removable: true,
      });
    }
  }

  // 9. Saved Industry Configurators
  const configSaved = safeParseJson<
    Array<{ id?: string; title?: string; meta?: string; href?: string; updatedAt?: string }>
  >(storage[CONFIGURATOR_SAVED_KEY]);
  if (Array.isArray(configSaved)) {
    for (const cfg of configSaved.slice(0, 50)) {
      if (!cfg || typeof cfg.id !== "string" || !cfg.title || !cfg.href) continue;
      const parts = [cfg.meta, cfg.updatedAt ? cfg.updatedAt.slice(0, 10) : ""].filter(Boolean);
      list.push({
        id: `configurator-${cfg.id}`,
        category: "calc",
        sourceKind: "configurator",
        rawId: cfg.id,
        label: cfg.title,
        meta: parts.join(" · ") || (pl ? "Konfigurator 3D" : "3D Configurator"),
        href: cfg.href,
        removable: true,
      });
    }
  }

  // 10. Saved Smart Contracts (Wypełniacz Umów)
  const smartContracts = safeParseJson<
    Array<{
      id?: string;
      title?: string;
      filledCount?: number;
      totalFields?: number;
      updatedAt?: string;
    }>
  >(storage[SMART_CONTRACTS_STORAGE_KEY]);
  if (Array.isArray(smartContracts)) {
    for (const sc of smartContracts.slice(0, 50)) {
      if (!sc || typeof sc.id !== "string" || !sc.title) continue;
      const progress =
        typeof sc.filledCount === "number" && typeof sc.totalFields === "number"
          ? `${sc.filledCount}/${sc.totalFields} ${pl ? "pól" : "fields"}`
          : "";
      const parts = [progress, sc.updatedAt ? sc.updatedAt.slice(0, 10) : ""].filter(Boolean);
      list.push({
        id: `smart-contract-${sc.id}`,
        category: "document",
        sourceKind: "smart-contract",
        rawId: sc.id,
        label: sc.title,
        meta: parts.join(" · ") || (pl ? "Umowa PDF A4" : "A4 Contract PDF"),
        href: `/wypelniacz-umow?id=${encodeURIComponent(sc.id)}`,
        removable: true,
      });
    }
  }

  return list;
}

export function loadWorkspaceShortcuts(lang: "pl" | "en" = "pl"): WorkspaceShortcut[] {
  if (typeof window === "undefined") return [];
  const snapshot: StorageSnapshot = {};
  const keys = [
    STORAGE_KEY_STYLES_LIST,
    STORAGE_KEY_STYLE,
    STORAGE_KEY_COMPANY,
    STORAGE_KEY_HISTORY,
    OFFER_DRAFT_STORAGE_KEY,
    STORAGE_KEY_INVOICE_HISTORY,
    INVOICE_DRAFT_STORAGE_KEY,
    PROTOCOL_DRAFT_STORAGE_KEY,
    PL_DOC_DRAFTS_STORAGE_KEY,
    CMR_PROFILE_STORAGE_KEY,
    MY_CAR_STORAGE_KEY,
    FUEL_LOG_STORAGE_KEY,
    CAR_PROFILE_STORAGE_KEY,
    LEGACY_CAR_PROFILE_STORAGE_KEY,
    HOUSE_BUDGET_STORAGE_KEY,
    CALC_SAVED_RESULTS_KEY,
    CONFIGURATOR_SAVED_KEY,
    SMART_CONTRACTS_STORAGE_KEY,
  ];
  for (const key of keys) {
    try {
      snapshot[key] = localStorage.getItem(key);
    } catch {
      snapshot[key] = null;
    }
  }
  return collectWorkspaceShortcuts(snapshot, lang);
}

/**
 * Captures the raw storage payload before trashing an item so Trash -> Restore
 * can recover 100% of the user's real document data.
 */
export function snapshotShortcutStorageBackup(
  item: WorkspaceShortcut
): TrashedStorageRestore | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    if (item.sourceKind === "saved-style" && item.rawId) {
      const list = safeParseJson<Array<{ id: string }>>(
        localStorage.getItem(STORAGE_KEY_STYLES_LIST)
      );
      const found = Array.isArray(list) ? list.find((s) => s.id === item.rawId) : null;
      if (!found) return undefined;
      return {
        storageKey: STORAGE_KEY_STYLES_LIST,
        storageMode: "prepend-array-item",
        rawJson: JSON.stringify(found),
      };
    }
    if (item.sourceKind === "active-style") {
      return {
        storageKey: STORAGE_KEY_STYLE,
        storageMode: "pair",
        rawJson: localStorage.getItem(STORAGE_KEY_STYLE),
        secondaryStorageKey: STORAGE_KEY_COMPANY,
        secondaryRawJson: localStorage.getItem(STORAGE_KEY_COMPANY),
      };
    }
    if (item.sourceKind === "offer" && item.rawId) {
      const list = safeParseJson<Array<{ id: string }>>(
        localStorage.getItem(STORAGE_KEY_HISTORY)
      );
      const found = Array.isArray(list) ? list.find((o) => o.id === item.rawId) : null;
      if (!found) return undefined;
      return {
        storageKey: STORAGE_KEY_HISTORY,
        storageMode: "prepend-array-item",
        rawJson: JSON.stringify(found),
      };
    }
    if (item.sourceKind === "invoice" && item.rawId) {
      const list = safeParseJson<Array<{ id: string }>>(
        localStorage.getItem(STORAGE_KEY_INVOICE_HISTORY)
      );
      const found = Array.isArray(list) ? list.find((inv) => inv.id === item.rawId) : null;
      if (!found) return undefined;
      return {
        storageKey: STORAGE_KEY_INVOICE_HISTORY,
        storageMode: "prepend-array-item",
        rawJson: JSON.stringify(found),
      };
    }
    if (item.sourceKind === "pl-doc" && item.rawId) {
      const map = safeParseJson<Record<string, unknown>>(
        localStorage.getItem(PL_DOC_DRAFTS_STORAGE_KEY)
      );
      const found = map && typeof map === "object" ? map[item.rawId] : null;
      if (!found) return undefined;
      return {
        storageKey: PL_DOC_DRAFTS_STORAGE_KEY,
        storageMode: "merge-map-entry",
        mapKey: item.rawId,
        rawJson: JSON.stringify(found),
      };
    }
    if (item.sourceKind === "calc-report" && item.rawId) {
      const list = safeParseJson<Array<{ id: string }>>(
        localStorage.getItem(CALC_SAVED_RESULTS_KEY)
      );
      const found = Array.isArray(list) ? list.find((c) => c.id === item.rawId) : null;
      if (!found) return undefined;
      return {
        storageKey: CALC_SAVED_RESULTS_KEY,
        storageMode: "prepend-array-item",
        rawJson: JSON.stringify(found),
      };
    }
    if (item.sourceKind === "configurator" && item.rawId) {
      const list = safeParseJson<Array<{ id: string }>>(
        localStorage.getItem(CONFIGURATOR_SAVED_KEY)
      );
      const found = Array.isArray(list) ? list.find((c) => c.id === item.rawId) : null;
      if (!found) return undefined;
      return {
        storageKey: CONFIGURATOR_SAVED_KEY,
        storageMode: "prepend-array-item",
        rawJson: JSON.stringify(found),
      };
    }
    const singleKeyMap: Partial<Record<ShortcutSourceKind, string>> = {
      "offer-draft": OFFER_DRAFT_STORAGE_KEY,
      "invoice-draft": INVOICE_DRAFT_STORAGE_KEY,
      "protocol-draft": PROTOCOL_DRAFT_STORAGE_KEY,
      cmr: CMR_PROFILE_STORAGE_KEY,
      car: MY_CAR_STORAGE_KEY,
      fuel: FUEL_LOG_STORAGE_KEY,
      house: HOUSE_BUDGET_STORAGE_KEY,
    };
    const key = singleKeyMap[item.sourceKind];
    if (!key) return undefined;
    return {
      storageKey: key,
      storageMode: "replace",
      rawJson: localStorage.getItem(key),
    };
  } catch {
    return undefined;
  }
}

export function restoreShortcutStorageBackup(backup?: TrashedStorageRestore): void {
  if (typeof window === "undefined" || !backup) return;
  try {
    if (backup.storageMode === "prepend-array-item" && backup.rawJson) {
      const entry = JSON.parse(backup.rawJson) as { id?: string };
      const existing =
        safeParseJson<Array<{ id?: string }>>(localStorage.getItem(backup.storageKey)) ?? [];
      const next = [entry, ...existing.filter((x) => x.id !== entry.id)].slice(0, 50);
      localStorage.setItem(backup.storageKey, JSON.stringify(next));
    } else if (backup.storageMode === "merge-map-entry" && backup.rawJson && backup.mapKey) {
      const entry = JSON.parse(backup.rawJson);
      const existing =
        safeParseJson<Record<string, unknown>>(localStorage.getItem(backup.storageKey)) ?? {};
      localStorage.setItem(
        backup.storageKey,
        JSON.stringify({ ...existing, [backup.mapKey]: entry })
      );
    } else if (backup.storageMode === "pair") {
      if (backup.rawJson !== null) {
        localStorage.setItem(backup.storageKey, backup.rawJson);
      }
      if (backup.secondaryStorageKey && backup.secondaryRawJson) {
        localStorage.setItem(backup.secondaryStorageKey, backup.secondaryRawJson);
      }
    } else if (backup.storageMode === "replace" && backup.rawJson) {
      localStorage.setItem(backup.storageKey, backup.rawJson);
    }
  } catch {
    /* ignore storage failures */
  }
}

export function removeWorkspaceShortcutFromStorage(item: WorkspaceShortcut): void {
  if (typeof window === "undefined") return;
  try {
    if (item.sourceKind === "saved-style" && item.rawId) {
      const raw = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
      const parsed = safeParseJson<Array<{ id: string }>>(raw);
      if (Array.isArray(parsed)) {
        const next = parsed.filter((s) => s.id !== item.rawId);
        localStorage.setItem(STORAGE_KEY_STYLES_LIST, JSON.stringify(next));
      }
    } else if (item.sourceKind === "active-style") {
      localStorage.removeItem(STORAGE_KEY_STYLE);
      localStorage.removeItem(STORAGE_KEY_COMPANY);
    } else if (item.sourceKind === "offer" && item.rawId) {
      const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
      const parsed = safeParseJson<Array<{ id: string }>>(raw);
      if (Array.isArray(parsed)) {
        const next = parsed.filter((o) => o.id !== item.rawId);
        localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
      }
    } else if (item.sourceKind === "invoice" && item.rawId) {
      const raw = localStorage.getItem(STORAGE_KEY_INVOICE_HISTORY);
      const parsed = safeParseJson<Array<{ id: string }>>(raw);
      if (Array.isArray(parsed)) {
        const next = parsed.filter((inv) => inv.id !== item.rawId);
        localStorage.setItem(STORAGE_KEY_INVOICE_HISTORY, JSON.stringify(next));
      }
    } else if (item.sourceKind === "pl-doc" && item.rawId) {
      const raw = localStorage.getItem(PL_DOC_DRAFTS_STORAGE_KEY);
      const parsed = safeParseJson<Record<string, unknown>>(raw);
      if (parsed && typeof parsed === "object") {
        const next = { ...parsed };
        delete next[item.rawId];
        localStorage.setItem(PL_DOC_DRAFTS_STORAGE_KEY, JSON.stringify(next));
      }
    } else if (item.sourceKind === "calc-report" && item.rawId) {
      const raw = localStorage.getItem(CALC_SAVED_RESULTS_KEY);
      const parsed = safeParseJson<Array<{ id: string }>>(raw);
      if (Array.isArray(parsed)) {
        const next = parsed.filter((c) => c.id !== item.rawId);
        localStorage.setItem(CALC_SAVED_RESULTS_KEY, JSON.stringify(next));
      }
    } else if (item.sourceKind === "configurator" && item.rawId) {
      const raw = localStorage.getItem(CONFIGURATOR_SAVED_KEY);
      const parsed = safeParseJson<Array<{ id: string }>>(raw);
      if (Array.isArray(parsed)) {
        const next = parsed.filter((c) => c.id !== item.rawId);
        localStorage.setItem(CONFIGURATOR_SAVED_KEY, JSON.stringify(next));
      }
    } else if (item.sourceKind === "offer-draft") {
      localStorage.removeItem(OFFER_DRAFT_STORAGE_KEY);
    } else if (item.sourceKind === "invoice-draft") {
      localStorage.removeItem(INVOICE_DRAFT_STORAGE_KEY);
    } else if (item.sourceKind === "protocol-draft") {
      localStorage.removeItem(PROTOCOL_DRAFT_STORAGE_KEY);
    } else if (item.sourceKind === "cmr") {
      localStorage.removeItem(CMR_PROFILE_STORAGE_KEY);
    } else if (item.sourceKind === "car") {
      localStorage.removeItem(MY_CAR_STORAGE_KEY);
    } else if (item.sourceKind === "fuel") {
      localStorage.removeItem(FUEL_LOG_STORAGE_KEY);
    } else if (item.sourceKind === "house") {
      localStorage.removeItem(HOUSE_BUDGET_STORAGE_KEY);
    }
  } catch {
    /* ignore storage failures */
  }
}
