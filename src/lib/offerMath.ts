import { OfferData, OfferItem } from "@/types/offer";
import { formatPlNumber } from "./formatCache";

export interface CalculatedOfferItem extends OfferItem {
  qty: number;
  unitNet: number;
  net: number;
  vatRate: number;
  vatAmount: number;
  gross: number;
}

export interface OfferSummary {
  calculatedItems: CalculatedOfferItem[];
  subtotalNet: number;
  discountPct: number;
  discountFactor: number;
  discountNetAmount: number;
  totalNet: number;
  totalVat: number;
  totalGross: number;
  vatBreakdown: Record<number, number>;
}

/**
 * Pure offer calculation helper shared by OfferGenerator (live total, history, drafts)
 * and OfferPreviewA4 (printable A4 sheet).
 */
export function computeOfferSummary(offerData: OfferData): OfferSummary {
  const isVatExempt = Boolean(offerData.vatExempt);
  const calculatedItems: CalculatedOfferItem[] = offerData.items.map((item) => {
    const rawQty = Number(item.quantity);
    const qty = Number.isFinite(rawQty) && rawQty >= 0 ? rawQty : 0;
    const rawPrice = Number(item.netPrice);
    const unitNet = Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0;
    const rawVat = Number(item.vatRate);
    const vatRate = isVatExempt
      ? 0
      : Number.isFinite(rawVat)
        ? Math.max(0, Math.min(100, rawVat))
        : 0;
    const rawItemDisc = Number(item.itemDiscountPercent ?? 0);
    const itemDisc = Number.isFinite(rawItemDisc)
      ? Math.min(100, Math.max(0, rawItemDisc))
      : 0;

    const net = qty * unitNet * (1 - itemDisc / 100);
    const vatAmount = isVatExempt ? 0 : (net * vatRate) / 100;
    const gross = net + vatAmount;
    return { ...item, qty, unitNet, net, vatRate, vatAmount, gross };
  });

  const subtotalNet = calculatedItems.reduce((sum, i) => sum + i.net, 0);
  const rawDiscount = Number(offerData.discountPercent);
  const discountPct = Number.isFinite(rawDiscount)
    ? Math.min(100, Math.max(0, rawDiscount))
    : 0;
  const discountFactor = 1 - discountPct / 100;
  const discountNetAmount = subtotalNet * (discountPct / 100);
  const totalNet = subtotalNet * discountFactor;
  const totalVat = calculatedItems.reduce(
    (sum, i) => sum + i.vatAmount * discountFactor,
    0
  );
  const totalGross = totalNet + totalVat;

  const vatBreakdown = calculatedItems.reduce<Record<number, number>>(
    (acc, item) => {
      const discountedVat = item.vatAmount * discountFactor;
      if (discountedVat > 0) {
        acc[item.vatRate] = (acc[item.vatRate] || 0) + discountedVat;
      }
      return acc;
    },
    {}
  );

  return {
    calculatedItems,
    subtotalNet,
    discountPct,
    discountFactor,
    discountNetAmount,
    totalNet,
    totalVat,
    totalGross,
    vatBreakdown,
  };
}

export function formatOfferMoney(value: number, currency: string): string {
  const formatted = formatPlNumber(value, false);
  return currency ? `${formatted} ${currency}` : formatted;
}

/**
 * Increments a trailing numeric sequence in an offer document number, keeping zero-padding.
 */
export function incrementOfferDocNumber(
  docNumber: string,
  now: Date = new Date()
): string {
  const nextDocNumber = docNumber.replace(/(\d+)$/, (m) =>
    String(Number(m) + 1).padStart(m.length, "0")
  );
  if (nextDocNumber !== docNumber) return nextDocNumber;
  return `OF/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/002`;
}

/**
 * Clones line items with guaranteed unique IDs so static template presets never share references.
 */
export function cloneOfferItems(
  items: OfferItem[],
  seed: number = Date.now()
): OfferItem[] {
  return items.map((item, idx) => ({
    ...item,
    id: `${seed}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
  }));
}
