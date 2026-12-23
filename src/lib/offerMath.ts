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

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/**
 * Pure offer calculation helper shared by OfferGenerator (live total, history, drafts)
 * and OfferPreviewA4 (printable A4 sheet).
 * Applies grosz-accurate 2-decimal rounding so totalNet + totalVat === totalGross cleanly.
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

    const net = round2(qty * unitNet * (1 - itemDisc / 100));
    const vatAmount = isVatExempt ? 0 : round2((net * vatRate) / 100);
    const gross = round2(net + vatAmount);
    return { ...item, qty, unitNet, net, vatRate, vatAmount, gross };
  });

  const subtotalNet = round2(calculatedItems.reduce((sum, i) => sum + i.net, 0));
  const rawDiscount = Number(offerData.discountPercent);
  const discountPct = Number.isFinite(rawDiscount)
    ? Math.min(100, Math.max(0, rawDiscount))
    : 0;
  const discountFactor = 1 - discountPct / 100;

  // Group net by VAT rate after global discount so VAT breakdown and grand total match to the grosz
  const netByRate = new Map<number, number>();
  let totalNet = 0;
  for (const item of calculatedItems) {
    const discountedNet = round2(item.net * discountFactor);
    totalNet = round2(totalNet + discountedNet);
    netByRate.set(item.vatRate, round2((netByRate.get(item.vatRate) || 0) + discountedNet));
  }

  const discountNetAmount = round2(Math.max(0, subtotalNet - totalNet));

  const vatBreakdown: Record<number, number> = {};
  let totalVat = 0;
  if (!isVatExempt) {
    for (const [rate, bucketNet] of netByRate.entries()) {
      const bucketVat = round2((bucketNet * rate) / 100);
      if (bucketVat > 0) {
        vatBreakdown[rate] = bucketVat;
        totalVat = round2(totalVat + bucketVat);
      }
    }
  }

  const totalGross = round2(totalNet + totalVat);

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
