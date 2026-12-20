import { OfferData, OfferItem, OfferStyle } from "@/types/offer";
import { CALC_SAVED_RESULTS_KEY, CONFIGURATOR_SAVED_KEY } from "./workspaceShortcuts";

export const TRANSFER_OFFER_ITEMS_KEY = "calcupdf_transfer_offer_items_v1";
export const TRANSFER_INVOICE_FROM_OFFER_KEY = "calcupdf_transfer_invoice_from_offer_v1";

export interface TransferOfferToInvoicePayload {
  data: OfferData;
  style?: OfferStyle;
  createdAt: string;
}

export interface SavedCalcResultEntry {
  id: string;
  toolSlug: string;
  title: string;
  meta: string;
  href: string;
  updatedAt: string;
}

export interface SavedConfiguratorEntry {
  id: string;
  moduleId: string;
  title: string;
  meta: string;
  href: string;
  updatedAt: string;
}

export function buildCalcScenarioId(toolSlug: string, label?: string): string {
  const cleanLabel = (label || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/Ł/g, "l")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  return cleanLabel ? `calc-${toolSlug}-${cleanLabel}` : `calc-${toolSlug}`;
}

export function saveCalcToDesk(entry: Omit<SavedCalcResultEntry, "updatedAt">): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(CALC_SAVED_RESULTS_KEY);
    const list: SavedCalcResultEntry[] = raw ? JSON.parse(raw) : [];
    const next: SavedCalcResultEntry[] = [
      { ...entry, updatedAt: new Date().toISOString() },
      ...(Array.isArray(list) ? list.filter((x) => x.id !== entry.id) : []),
    ].slice(0, 30);
    localStorage.setItem(CALC_SAVED_RESULTS_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota errors */
  }
}

export function saveConfiguratorToDesk(
  entry: Omit<SavedConfiguratorEntry, "updatedAt">
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(CONFIGURATOR_SAVED_KEY);
    const list: SavedConfiguratorEntry[] = raw ? JSON.parse(raw) : [];
    const next: SavedConfiguratorEntry[] = [
      { ...entry, updatedAt: new Date().toISOString() },
      ...(Array.isArray(list) ? list.filter((x) => x.id !== entry.id) : []),
    ].slice(0, 30);
    localStorage.setItem(CONFIGURATOR_SAVED_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota errors */
  }
}

export function stageOfferItemsForNavigation(items: OfferItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TRANSFER_OFFER_ITEMS_KEY, JSON.stringify(items));
  } catch {
    /* ignore quota errors */
  }
}

export const TRANSFER_OFFER_3D_ATTACH_KEY = "calcupdf_transfer_offer_3d_attach_v1";

export interface Offer3dAttachmentPayload {
  imageDataUrl: string;
  caption: string;
  createdAt: string;
}

export function stage3dAttachmentForOffer(
  imageDataUrl: string,
  caption: string
): void {
  if (typeof window === "undefined") return;
  try {
    const payload: Offer3dAttachmentPayload = {
      imageDataUrl,
      caption,
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(TRANSFER_OFFER_3D_ATTACH_KEY, JSON.stringify(payload));
  } catch {
    /* ignore quota errors */
  }
}

export function stageInvoiceDraftFromOffer(
  data: OfferData,
  style?: OfferStyle
): void {
  if (typeof window === "undefined") return;
  try {
    const payload: TransferOfferToInvoicePayload = {
      data,
      style,
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(TRANSFER_INVOICE_FROM_OFFER_KEY, JSON.stringify(payload));
  } catch {
    /* ignore quota errors */
  }
}
