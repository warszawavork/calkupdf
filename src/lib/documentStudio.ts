import type { OfferData, OfferStyle } from "@/types/offer";
import type { InvoiceData, InvoiceSubtypeId } from "@/types/invoice";
import { computeOfferSummary } from "./offerMath";
import { computeInvoiceSummary } from "./invoiceMath";
import { formatCurrency } from "./formatters";

export type DocumentSaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";

export interface DocumentStepState {
  key: "s1" | "s2" | "s3" | "s4" | "s5";
  number: number;
  label: string;
  shortLabel: string;
  complete: boolean;
  summary: string;
}

export interface LineFinancialReadout {
  net: number;
  vat: number;
  gross: number;
  formattedNet: string;
  formattedGross: string;
}

/**
 * Resolves a human-readable, honest Local-First save indicator label.
 * Never claims cloud sync is complete unless explicitly tracked elsewhere.
 */
export function resolveSaveStatusMeta(
  status: DocumentSaveStatus,
  lang: "pl" | "en" = "pl"
): { label: string; ariaLabel: string; tone: "neutral" | "amber" | "sage" | "error" } {
  const pl = lang === "pl";
  switch (status) {
    case "saving":
      return {
        label: pl ? "Zapisuję..." : "Saving...",
        ariaLabel: pl ? "Zapisywanie szkicu w przeglądarce" : "Saving draft locally",
        tone: "amber",
      };
    case "saved":
      return {
        label: pl ? "Zapisano lokalnie" : "Saved locally",
        ariaLabel: pl ? "Dokument zapisany lokalnie w przeglądarce" : "Document saved locally in browser",
        tone: "sage",
      };
    case "dirty":
      return {
        label: pl ? "Niezapisane zmiany" : "Unsaved changes",
        ariaLabel: pl ? "Wprowadzono niezapisane zmiany w dokumencie" : "Document has unsaved changes",
        tone: "amber",
      };
    case "error":
      return {
        label: pl ? "Wystąpił problem z zapisem" : "Save failed",
        ariaLabel: pl ? "Nie udało się zapisać dokumentu w pamięci przeglądarki" : "Failed to save document locally",
        tone: "error",
      };
    case "idle":
    default:
      return {
        label: pl ? "Szkic lokalny" : "Local draft",
        ariaLabel: pl ? "Praca zapisywana lokalnie w przeglądarce" : "Work stored locally in browser",
        tone: "neutral",
      };
  }
}

export function computeOfferStepStates(
  data: OfferData,
  style: OfferStyle,
  includeStyleStep: boolean
): DocumentStepState[] {
  const hasCompany = Boolean(data.companyName.trim() && data.docNumber.trim());
  const hasClient = Boolean(data.clientName.trim());
  const hasValidItems =
    data.items.length > 0 &&
    data.items.every((it) => it.title.trim().length > 0 && Number(it.quantity) >= 0);
  const summary = computeOfferSummary(data);
  const hasNotes = Boolean(data.notesText.trim());
  const hasStyle = Boolean(style.paletteId || style.logoDataUrl || style.signatureDataUrl);

  const steps: DocumentStepState[] = [
    {
      key: "s1",
      number: 1,
      label: "Firma i numeracja",
      shortLabel: "Firma",
      complete: hasCompany,
      summary: data.docNumber.trim() || data.companyName.trim() || "Uzupełnij dane",
    },
    {
      key: "s2",
      number: 2,
      label: "Klient i parametry",
      shortLabel: "Klient",
      complete: hasClient,
      summary: data.clientName.trim() || "Brak danych klienta",
    },
    {
      key: "s3",
      number: 3,
      label: "Pozycje i ceny",
      shortLabel: "Pozycje",
      complete: hasValidItems,
      summary: `${data.items.length} poz. · ${formatCurrency(data.currency, summary.totalGross)}`,
    },
    {
      key: "s4",
      number: 4,
      label: "Warunki i uwagi",
      shortLabel: "Warunki",
      complete: hasNotes,
      summary: hasNotes ? "Dodano uwagi" : "Opcjonalne",
    },
  ];

  if (includeStyleStep) {
    steps.push({
      key: "s5",
      number: 5,
      label: "Wygląd i podpis",
      shortLabel: "Styl",
      complete: hasStyle,
      summary: style.logoDataUrl ? "Logo + styl" : "Gotowy szablon",
    });
  }

  return steps;
}

export function computeInvoiceStepStates(
  data: InvoiceData,
  style: OfferStyle,
  subtype: InvoiceSubtypeId
): DocumentStepState[] {
  const hasDocMeta = Boolean(data.docNumber.trim() && data.issueDate);
  const hasParties = Boolean(
    data.sellerName.trim() && (subtype === "packing-slip" ? true : data.buyerName.trim())
  );
  const hasItems =
    data.items.length > 0 &&
    data.items.every((it) => it.name.trim().length > 0 && Number(it.qty) >= 0);
  const summary = computeInvoiceSummary(data);
  const hasPayment = Boolean(data.paymentMethod || data.bankAccount.trim() || data.notes.trim());
  const hasStyle = Boolean(style.paletteId || style.logoDataUrl || style.signatureDataUrl);

  return [
    {
      key: "s1",
      number: 1,
      label: "Dokument i daty",
      shortLabel: "Dokument",
      complete: hasDocMeta,
      summary: data.docNumber.trim() || "Uzupełnij numer",
    },
    {
      key: "s2",
      number: 2,
      label: "Sprzedawca i nabywca",
      shortLabel: "Strony",
      complete: hasParties,
      summary: data.buyerName.trim() || data.sellerName.trim() || "Uzupełnij strony",
    },
    {
      key: "s3",
      number: 3,
      label: "Pozycje i VAT",
      shortLabel: "Pozycje",
      complete: hasItems,
      summary: data.showPrices
        ? `${data.items.length} poz. · ${formatCurrency(data.currency, summary.totalGross)}`
        : `${data.items.length} poz.`,
    },
    {
      key: "s4",
      number: 4,
      label: "Płatność i adnotacje",
      shortLabel: "Płatność",
      complete: hasPayment,
      summary: data.showPrices ? data.paymentMethod : "Uwagi i dostawa",
    },
    {
      key: "s5",
      number: 5,
      label: "Wygląd i podpis",
      shortLabel: "Styl",
      complete: hasStyle,
      summary: style.logoDataUrl ? "Logo + styl" : "Gotowy szablon",
    },
  ];
}

export function computeStepProgressPercent(steps: DocumentStepState[]): number {
  if (steps.length === 0) return 0;
  const completed = steps.filter((s) => s.complete).length;
  return Math.round((completed / steps.length) * 100);
}

/**
 * Display-only line readout delegating directly to the existing offer math engine.
 */
export function getOfferLineReadouts(data: OfferData): Map<string, LineFinancialReadout> {
  const summary = computeOfferSummary(data);
  const map = new Map<string, LineFinancialReadout>();
  for (const row of summary.calculatedItems) {
    map.set(row.id, {
      net: row.net,
      vat: row.vatAmount,
      gross: row.gross,
      formattedNet: formatCurrency(data.currency, row.net),
      formattedGross: formatCurrency(data.currency, row.gross),
    });
  }
  return map;
}

/**
 * Display-only line readout delegating directly to the existing invoice math engine.
 */
export function getInvoiceLineReadouts(data: InvoiceData): Map<string, LineFinancialReadout> {
  const summary = computeInvoiceSummary(data);
  const map = new Map<string, LineFinancialReadout>();
  for (const row of summary.rows) {
    map.set(row.id, {
      net: row.net,
      vat: row.vat,
      gross: row.gross,
      formattedNet: formatCurrency(data.currency, row.net),
      formattedGross: formatCurrency(data.currency, row.gross),
    });
  }
  return map;
}

/**
 * Returns the next sequential section key for "Dalej" / "Wstecz" workflow navigation.
 */
export function getAdjacentStepKey(
  steps: DocumentStepState[],
  current: DocumentStepState["key"],
  direction: -1 | 1
): DocumentStepState["key"] | null {
  const idx = steps.findIndex((s) => s.key === current);
  if (idx === -1) return null;
  const next = steps[idx + direction];
  return next ? next.key : null;
}
