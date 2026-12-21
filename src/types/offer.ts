export interface OfferItem {
  id: string;
  title: string;
  description: string;
  quantity: number;
  unit: string;
  netPrice: number; // unit net price (total net = quantity * netPrice)
  vatRate: number; // e.g. 23, 8, 5, 0
  itemDiscountPercent?: number; // optional per-item discount 0..100
}

export interface SavedOfferEntry {
  id: string;
  customName?: string;
  savedAt: string;
  docNumber: string;
  clientName: string;
  currency: string;
  totalGross: number;
  data: OfferData;
  style: OfferStyle;
}

export interface SavedStylePreset {
  id: string;
  name: string;
  style: OfferStyle;
  company: {
    companyName: string;
    companyNip?: string;
    companySubtitle: string;
    guaranteeLine: string;
    contactAddress: string;
    contactPhone: string;
    contactEmail: string;
    issuerSignatureLabel: string;
  };
}

export const CURRENCIES = [
  { code: "zł", label: "PLN (zł)" },
  { code: "EUR", label: "EUR (€)" },
  { code: "USD", label: "USD ($)" },
  { code: "GBP", label: "GBP (£)" },
] as const;

export interface ExtraParam {
  id: string;
  label: string;
  value: string;
}

export interface OfferStyle {
  paletteId: string;
  accentColor: string;
  accentDark: string;
  badgeBg: string;
  badgeText: string;
  showLogo: boolean;
  logoDataUrl: string | null;
  showCompanySubtitle: boolean;
  showGuaranteeLine: boolean;
  showContactBar: boolean;
  showClientCard: boolean;
  showParamsCard: boolean;
  showTableTitle: boolean;
  showNotes: boolean;
  showSignatures: boolean;
  signatureDataUrl: string | null;
  showStamp: boolean;
  stampNip: string;
  stampMode?: "company" | "advisor";
  stampLine1?: string;
  stampLine2?: string;
  stampLine3?: string;
  stampLine4?: string;
  stampColor?: string;
  stampShape?: "classic" | "modern" | "minimal";
  stampImageDataUrl?: string | null;
  showFooter: boolean;
  showFooterPhone: boolean;
  showFooterEmail: boolean;
  showPoweredBy: boolean;
  showWatermark: boolean;
  watermarkMode: "text" | "image";
  watermarkText: string;
  watermarkImageDataUrl: string | null;
  watermarkOpacity: number; // 0.04 to 0.30
  watermarkScale: number; // 0.5 to 1.6
  watermarkPosition?: "right" | "left" | "center" | "bottom-right" | "custom";
  watermarkX?: number; // 10 to 90 (%)
  watermarkY?: number; // 10 to 90 (%)
  watermarkRotate?: number; // -90 to 90 (deg)
}

export interface OfferData {
  // Company
  companyName: string;
  companyNip?: string;
  companySubtitle: string;
  guaranteeLine: string;
  contactAddress: string;
  contactPhone: string;
  contactEmail: string;

  // Document meta
  docBadge: string;
  docNumber: string;
  issueDate: string;
  validityText: string;

  // Client
  clientSectionTitle: string;
  clientName: string;
  clientNip?: string;
  clientPhone: string;
  clientEmail: string;
  clientLocation: string;

  // Optional right card (parameters)
  paramsSectionTitle: string;
  paramsHighlight: string;
  params: ExtraParam[];

  // Table & VAT mode
  tableTitle: string;
  currency: string;
  discountPercent: number;
  vatExempt?: boolean;
  vatExemptReason?: string;
  items: OfferItem[];

  // Optional notes / payment terms / bank account
  notesTitle: string;
  notesText: string;

  // Signatures & optional variant / 3D attachment
  issuerSignatureLabel: string;
  clientSignatureLabel: string;
  variantLabel?: string;
  attachment3dDataUrl?: string | null;
  attachment3dCaption?: string;
}

export interface StylePalette {
  id: string;
  name: string;
  accentColor: string;
  accentDark: string;
  badgeBg: string;
  badgeText: string;
}

export const STYLE_PALETTES: StylePalette[] = [
  {
    id: "norvil-orange",
    name: "Amber Business",
    accentColor: "#D97706",
    accentDark: "#B45309",
    badgeBg: "#0F172A",
    badgeText: "#FFFFFF",
  },
  {
    id: "executive-navy",
    name: "Executive Navy",
    accentColor: "#1D4ED8",
    accentDark: "#1E3A8A",
    badgeBg: "#0F172A",
    badgeText: "#FFFFFF",
  },
  {
    id: "emerald-pro",
    name: "Emerald Pro",
    accentColor: "#059669",
    accentDark: "#065F46",
    badgeBg: "#064E3B",
    badgeText: "#FFFFFF",
  },
  {
    id: "slate-minimal",
    name: "Slate Minimal",
    accentColor: "#334155",
    accentDark: "#0F172A",
    badgeBg: "#1E293B",
    badgeText: "#FFFFFF",
  },
  {
    id: "burgundy-classic",
    name: "Burgundy Classic",
    accentColor: "#BE123C",
    accentDark: "#881337",
    badgeBg: "#18181B",
    badgeText: "#FFFFFF",
  },
  {
    id: "teal-modern",
    name: "Teal Modern",
    accentColor: "#0D9488",
    accentDark: "#115E59",
    badgeBg: "#134E4A",
    badgeText: "#FFFFFF",
  },
  {
    id: "graphite-gold",
    name: "Graphite Gold",
    accentColor: "#CA8A04",
    accentDark: "#854D0E",
    badgeBg: "#18181B",
    badgeText: "#FEF08A",
  },
  {
    id: "royal-indigo",
    name: "Royal Indigo",
    accentColor: "#4F46E5",
    accentDark: "#3730A3",
    badgeBg: "#1E1B4B",
    badgeText: "#FFFFFF",
  },
  {
    id: "nordic-sky",
    name: "Nordic Sky",
    accentColor: "#0284C7",
    accentDark: "#075985",
    badgeBg: "#0C4A6E",
    badgeText: "#FFFFFF",
  },
  {
    id: "forest-arch",
    name: "Forest Arch",
    accentColor: "#15803D",
    accentDark: "#14532D",
    badgeBg: "#052E16",
    badgeText: "#FFFFFF",
  },
];

export const DEFAULT_OFFER_STYLE: OfferStyle = {
  paletteId: "norvil-orange",
  accentColor: "#D97706",
  accentDark: "#B45309",
  badgeBg: "#0F172A",
  badgeText: "#FFFFFF",
  showLogo: true,
  logoDataUrl: null,
  showCompanySubtitle: true,
  showGuaranteeLine: true,
  showContactBar: true,
  showClientCard: true,
  showParamsCard: true,
  showTableTitle: true,
  showNotes: true,
  showSignatures: true,
  signatureDataUrl: null,
  showStamp: false,
  stampNip: "NIP: 123-456-78-90",
  showFooter: true,
  showFooterPhone: true,
  showFooterEmail: true,
  showPoweredBy: false,
  showWatermark: false,
  watermarkMode: "text",
  watermarkText: "OFERTA",
  watermarkImageDataUrl: null,
  watermarkOpacity: 0.08,
  watermarkScale: 1,
  watermarkPosition: "right",
};

export const DEFAULT_OFFER_DATA: OfferData = {
  companyName: "TWOJA FIRMA SP. Z O.O.",
  companyNip: "",
  companySubtitle: "Profesjonalne Usługi Budowlane i Wykończeniowe",
  guaranteeLine: "✓ Gwarancja jakości i terminowej realizacji",
  contactAddress: "ul. Przykładowa 12, 00-001 Warszawa",
  contactPhone: "+48 500 000 000",
  contactEmail: "kontakt@twojafirma.pl",

  docBadge: "OFERTA HANDLOWA",
  docNumber: "OF/2026/12/001",
  issueDate: new Date().toISOString().slice(0, 10),
  validityText: "14 dni",

  clientSectionTitle: "DANE KLIENTA",
  clientName: "Jan Kowalski",
  clientNip: "",
  clientPhone: "+48 600 123 456",
  clientEmail: "jan.kowalski@email.pl",
  clientLocation: "Warszawa",

  paramsSectionTitle: "PARAMETRY REALIZACJI",
  paramsHighlight: "Zakres: Kompleksowy",
  params: [
    { id: "p1", label: "Termin rozpoczęcia", value: "Do ustalenia" },
    { id: "p2", label: "Czas realizacji", value: "14 dni roboczych" },
    { id: "p3", label: "Warunki płatności", value: "Przelew 7 dni" },
  ],

  tableTitle: "Szczegółowe zestawienie zakresu prac i kosztów",
  currency: "zł",
  discountPercent: 0,
  vatExempt: false,
  vatExemptReason: "Sprzedawca zwolniony podmiotowo z podatku VAT (art. 113 ust. 1 i 9 ustawy o VAT).",
  items: [
    {
      id: "1",
      title: "Przygotowanie podłoża i gruntowanie",
      description: "Wyrównanie powierzchni oraz aplikacja gruntu głęboko penetrującego",
      quantity: 1,
      unit: "kpl.",
      netPrice: 2400,
      vatRate: 23,
    },
    {
      id: "2",
      title: "Układanie płytek gresowych (60×60 cm)",
      description: "Montaż na klej elastyczny klasy C2TE S1, fugowanie epoksydowe",
      quantity: 40,
      unit: "m²",
      netPrice: 170,
      vatRate: 23,
    },
    {
      id: "3",
      title: "Materiały pomocnicze i transport",
      description: "Kleje, fugi, silikony, listwy wykończeniowe oraz dostawa na miejsce",
      quantity: 1,
      unit: "kpl.",
      netPrice: 1500,
      vatRate: 23,
    },
  ],

  notesTitle: "Uwagi i warunki płatności",
  notesText:
    "Zaliczka 30% po akceptacji oferty, pozostała kwota po zakończeniu prac. Konto bankowe: PL 00 0000 0000 0000 0000 0000 0000.",

  issuerSignatureLabel: "Podpis i pieczęć wystawcy",
  clientSignatureLabel: "Akceptacja oferty przez Klienta",
};

export const STORAGE_KEY_STYLE = "calcupdf_offer_style_v1";
export const STORAGE_KEY_STYLES_LIST = "calcupdf_saved_styles_v1";
export const STORAGE_KEY_COMPANY = "calcupdf_offer_company_v1";
export const STORAGE_KEY_HISTORY = "calcupdf_offer_history_v1";
