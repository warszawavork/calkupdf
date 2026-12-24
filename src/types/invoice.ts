import { OfferStyle } from "./offer";

export type InvoiceSubtypeId =
  | "vat-invoice"
  | "correction-invoice"
  | "advance-invoice"
  | "margin-invoice"
  | "proforma"
  | "receipt"
  | "purchase-order"
  | "packing-slip"
  | "custom-doc";

export type MarginSchemeType = "used-goods" | "art" | "antiques" | "tourism";

export type EuTransactionMode = "none" | "wdt" | "eu-services";

export type VatRateOption = number | "zw" | "np";

export type PaymentStatus = "Do zapłaty" | "Częściowo opłacono" | "Zapłacono";

export interface InvoiceItem {
  id: string;
  name: string;
  description?: string;
  qty: number;
  unit: string;
  netPrice: number;
  vatRate: VatRateOption;
  itemDiscountPercent?: number;
}

export interface InvoiceData {
  subtype: InvoiceSubtypeId;
  docNumber: string;
  customBadge: string;
  showPrices: boolean;

  issuePlace: string;
  issueDate: string;
  saleDate: string;
  dueDate: string;

  // Seller
  sellerName: string;
  sellerNip: string;
  sellerAddress: string;
  sellerPhone?: string;
  sellerEmail?: string;

  // Buyer
  buyerName: string;
  buyerNip: string;
  buyerAddress: string;

  // Items & currency
  currency: string;
  discountPercent: number;
  nbpExchangeRate: number; // Required under Art. 106e(11) when foreign currency has positive VAT
  nbpTableInfo: string;
  items: InvoiceItem[];

  // Payment
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  bankAccount: string;
  swiftBic?: string; // SWIFT / BIC for EU / SEPA cross-border transfers

  // Polish Tax Law & EU Directive 2006/112/EC Annotations (Art. 106e, 106f, 106j, 119/120, EU Art. 138/196/226)
  isVatExempt: boolean;
  vatExemptBasis: string;
  splitPayment: boolean; // Mechanizm podzielonej płatności (MPP)
  cashAccounting: boolean; // Metoda kasowa
  reverseCharge: boolean; // Odwrotne obciążenie
  euMode?: EuTransactionMode; // WDT Art. 138 / EU B2B Services Reverse Charge Art. 196
  bilingualPlEn?: boolean; // Bilingual PL / EN labels for EU clients
  ksefNumber?: string; // Optional KSeF 2026 reference number on PDF
  showKsefQr?: boolean; // Optional ISO/IEC 18004 Kod I verification QR on A4 preview
  ksefQrEnv?: "prod" | "demo" | "test"; // Target MF KSeF verification gateway
  correctionRefNumber?: string; // Nr faktury korygowanej (art. 106j)
  correctionRefDate?: string; // Data wystawienia faktury korygowanej
  correctionReason?: string; // Przyczyna korekty
  advanceOrderRef?: string; // Nr zamówienia / umowy (art. 106f)
  advanceBeforeGross?: number; // Wartość przed korektą lub zaliczka otrzymana wcześniej
  marginScheme?: MarginSchemeType; // Procedura marży
  notes: string;

  // Signatures
  issuerSignatureLabel: string;
  buyerSignatureLabel: string;
}

export interface InvoiceStyleToggles {
  showNip: boolean;
  showIssuePlace: boolean;
  showSaleDate: boolean;
  showContactDetails: boolean;
  showBankAccount: boolean;
  showAmountInWords: boolean;
  showVatTable: boolean;
  showNotes: boolean;
  showSignatures: boolean;
  showFooter: boolean;
  showFooterPhone: boolean;
  showFooterEmail: boolean;
  showPoweredBy: boolean;
}

export interface SavedInvoiceEntry {
  id: string;
  customName?: string;
  savedAt: string;
  subtype: InvoiceSubtypeId;
  docNumber: string;
  buyerName: string;
  currency: string;
  totalGross: number;
  data: InvoiceData;
  style: OfferStyle;
  toggles: InvoiceStyleToggles;
}

export const STORAGE_KEY_INVOICE_HISTORY = "calcupdf_invoice_history_v1";
export const STORAGE_KEY_INVOICE_DRAFT = "calcupdf_invoice_draft_v1";

export const DEFAULT_INVOICE_TOGGLES: InvoiceStyleToggles = {
  showNip: true,
  showIssuePlace: true,
  showSaleDate: true,
  showContactDetails: true,
  showBankAccount: true,
  showAmountInWords: true,
  showVatTable: true,
  showNotes: true,
  showSignatures: true,
  showFooter: true,
  showFooterPhone: true,
  showFooterEmail: true,
  showPoweredBy: false,
};

export const VAT_EXEMPT_PRESETS: { label: string; basis: string }[] = [
  {
    label: "Zwolnienie podmiotowe (art. 113 ust. 1)",
    basis:
      "Zwolnienie podmiotowe z podatku VAT na podstawie art. 113 ust. 1 ustawy o VAT.",
  },
  {
    label: "Zwolnienie przedmiotowe (art. 43 ust. 1)",
    basis:
      "Zwolnienie przedmiotowe z podatku VAT na podstawie art. 43 ust. 1 ustawy o VAT.",
  },
  {
    label: "Działalność nierejestrowana (brak VAT)",
    basis:
      "Zwolnienie z podatku VAT na podstawie art. 113 ust. 1 ustawy o VAT (sprzedawca niebędący podatnikiem VAT czynnym).",
  },
];

export const PAYMENT_METHODS = [
  "Przelew bankowy",
  "Gotówka",
  "Karta płatnicza",
  "BLIK",
  "Kompensata / potrącenie",
] as const;

export const INVOICE_SUBTYPE_META: Record<
  InvoiceSubtypeId,
  {
    title: string;
    shortTitle: string;
    badge: string;
    exemptBadge?: string;
    prefix: string;
    numberPrefix: string;
    sellerLabel: string;
    buyerLabel: string;
    showPrices: boolean;
    defaultWatermark: string;
    defaultDueDays: number;
    legalSubtitle?: string;
  }
> = {
  "vat-invoice": {
    title: "Generator Faktury VAT",
    shortTitle: "Faktura VAT",
    badge: "FAKTURA VAT",
    exemptBadge: "FAKTURA",
    prefix: "FV",
    numberPrefix: "Nr faktury",
    sellerLabel: "SPRZEDAWCA",
    buyerLabel: "NABYWCA",
    showPrices: true,
    defaultWatermark: "ORYGINAŁ",
    defaultDueDays: 14,
  },
  "correction-invoice": {
    title: "Faktura Korygująca (art. 106j)",
    shortTitle: "Faktura korygująca",
    badge: "FAKTURA KORYGUJĄCA",
    prefix: "FK",
    numberPrefix: "Nr korekty",
    sellerLabel: "SPRZEDAWCA",
    buyerLabel: "NABYWCA",
    showPrices: true,
    defaultWatermark: "KOREKTA",
    defaultDueDays: 14,
    legalSubtitle:
      "Faktura korygująca wystawiona zgodnie z art. 106j ustawy o podatku od towarów i usług.",
  },
  "advance-invoice": {
    title: "Faktura Zaliczkowa (art. 106f)",
    shortTitle: "Faktura zaliczkowa",
    badge: "FAKTURA ZALICZKOWA",
    prefix: "FZ",
    numberPrefix: "Nr zaliczki",
    sellerLabel: "SPRZEDAWCA",
    buyerLabel: "NABYWCA",
    showPrices: true,
    defaultWatermark: "ZALICZKA",
    defaultDueDays: 7,
    legalSubtitle:
      "Faktura dokumentująca otrzymanie całości lub części zapłaty przed dokonaniem dostawy / usługi (art. 106f ustawy o VAT).",
  },
  "margin-invoice": {
    title: "Faktura VAT Marża (art. 119 / 120)",
    shortTitle: "Faktura VAT marża",
    badge: "FAKTURA VAT MARŻA",
    prefix: "FVM",
    numberPrefix: "Nr faktury marża",
    sellerLabel: "SPRZEDAWCA",
    buyerLabel: "NABYWCA",
    showPrices: true,
    defaultWatermark: "MARŻA",
    defaultDueDays: 14,
    legalSubtitle:
      "Procedura marży - kwota podatku VAT jest zawarta w cenie i nie podlega odrębnemu wykazaniu na fakturze.",
  },
  proforma: {
    title: "Generator Faktury Proforma",
    shortTitle: "Faktura Proforma",
    badge: "FAKTURA PROFORMA",
    prefix: "PRO",
    numberPrefix: "Nr proformy",
    sellerLabel: "WYSTAWCA",
    buyerLabel: "NABYWCA",
    showPrices: true,
    defaultWatermark: "PROFORMA",
    defaultDueDays: 7,
    legalSubtitle:
      "Dokument proforma - nie stanowi faktury VAT w rozumieniu art. 106e ustawy o VAT i nie jest podstawą do odliczenia podatku.",
  },
  receipt: {
    title: "Generator Rachunku / Potwierdzenia",
    shortTitle: "Rachunek / Receipt",
    badge: "RACHUNEK",
    prefix: "RACH",
    numberPrefix: "Nr rachunku",
    sellerLabel: "WYSTAWCA",
    buyerLabel: "NABYWCA / PŁATNIK",
    showPrices: true,
    defaultWatermark: "OPŁACONO",
    defaultDueDays: 7,
    legalSubtitle:
      "Rachunek wystawiony zgodnie z art. 87 Ordynacji podatkowej (bez podatku VAT).",
  },
  "purchase-order": {
    title: "Generator Zamówienia Zakupu (PO)",
    shortTitle: "Zamówienie (PO)",
    badge: "ZAMÓWIENIE ZAKUPU (PO)",
    prefix: "PO",
    numberPrefix: "Nr zamówienia",
    sellerLabel: "ZAMAWIAJĄCY",
    buyerLabel: "DOSTAWCA",
    showPrices: true,
    defaultWatermark: "ZAMÓWIENIE",
    defaultDueDays: 14,
  },
  "packing-slip": {
    title: "Specyfikacja Wysyłkowa / WZ",
    shortTitle: "Wydanie WZ",
    badge: "DOKUMENT WYDANIA / WZ",
    prefix: "WZ",
    numberPrefix: "Nr dokumentu WZ",
    sellerLabel: "NADAWCA / MAGAZYN",
    buyerLabel: "ODBIORCA",
    showPrices: false,
    defaultWatermark: "WYDANIE WZ",
    defaultDueDays: 0,
  },
  "custom-doc": {
    title: "Uniwersalny Dokument Sprzedażowy A4",
    shortTitle: "Własny dokument A4",
    badge: "DOKUMENT / INVOICE",
    prefix: "DOC",
    numberPrefix: "Nr dokumentu",
    sellerLabel: "WYSTAWCA / FROM",
    buyerLabel: "ODBIORCA / BILL TO",
    showPrices: true,
    defaultWatermark: "ORYGINAŁ",
    defaultDueDays: 14,
  },
};

export const MARGIN_SCHEME_LABELS: Record<MarginSchemeType, string> = {
  "used-goods": "Procedura marży - towary używane (art. 120 ust. 4)",
  art: "Procedura marży - dzieła sztuki (art. 120 ust. 4)",
  antiques: "Procedura marży - przedmioty kolekcjonerskie i antyki (art. 120 ust. 4)",
  tourism: "Procedura marży dla biur podróży (art. 119)",
};
