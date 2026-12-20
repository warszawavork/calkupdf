export type ToolStatus = "active" | "next" | "planned";
export type ToolCategory = "generator" | "calculator";

export interface ToolRegistryItem {
  id: string;
  slug: string;
  category: ToolCategory;
  title: string;
  shortDescription: string;
  status: ToolStatus;
  badge?: string;
}

export interface InvoiceSubtypeItem {
  id: string;
  slug: string;
  title: string;
  enTitle: string;
  description: string;
  badge: string;
}

/**
 * Document subtypes inside "Generator Faktur i Dokumentów Sprzedażowych".
 * All share the same A4 PDF/JPG engine (src/lib/exportDocument.ts).
 */
export const INVOICE_SUBTYPES: InvoiceSubtypeItem[] = [
  {
    id: "vat-invoice",
    slug: "/generator-faktur/faktura-vat",
    title: "Faktura VAT",
    enTitle: "Invoice",
    description:
      "Klasyczna faktura VAT lub bez VAT (zwolniony) z automatycznym wyliczaniem kwot.",
    badge: "Najpopularniejsze",
  },
  {
    id: "correction-invoice",
    slug: "/generator-faktur?subtype=correction-invoice",
    title: "Korekta (art. 106j)",
    enTitle: "Correction Invoice",
    description:
      "Faktura korygująca z referencją do pierwotnego dokumentu, daty i przyczyny korekty.",
    badge: "VAT",
  },
  {
    id: "advance-invoice",
    slug: "/generator-faktur?subtype=advance-invoice",
    title: "Zaliczkowa (art. 106f)",
    enTitle: "Advance Invoice",
    description:
      "Faktura zaliczkowa dokumentująca otrzymaną przedpłatę na poczet zamówienia.",
    badge: "VAT",
  },
  {
    id: "margin-invoice",
    slug: "/generator-faktur?subtype=margin-invoice",
    title: "VAT marża",
    enTitle: "Margin Scheme Invoice",
    description:
      "Faktura w procedurze marży (towary używane, dzieła sztuki, antyki, biura podróży).",
    badge: "Art. 119/120",
  },
  {
    id: "proforma",
    slug: "/generator-faktur/proforma",
    title: "Faktura Proforma",
    enTitle: "Proforma Invoice",
    description:
      "Dokument przedpłatowy do szybkiej akceptacji i opłacenia zamówienia przed wystawieniem faktury.",
    badge: "B2B",
  },
  {
    id: "receipt",
    slug: "/generator-faktur/rachunek-receipt",
    title: "Rachunek / Potwierdzenie wpłaty",
    enTitle: "Receipt / Rent Receipt",
    description:
      "Prosty rachunek lub potwierdzenie otrzymania płatności dla usług, freelancerów i najmu.",
    badge: "Global Hit",
  },
  {
    id: "purchase-order",
    slug: "/generator-faktur/zamowienie-po",
    title: "Zamówienie zakupu (PO)",
    enTitle: "Purchase Order",
    description:
      "Formalne zamówienie towaru lub usługi wysyłane do dostawcy z numerem PO.",
    badge: "B2B",
  },
  {
    id: "packing-slip",
    slug: "/generator-faktur/specyfikacja-wz",
    title: "Specyfikacja wysyłkowa / WZ",
    enTitle: "Packing Slip / Delivery Note",
    description:
      "Dokument wydania towaru i lista zawartości paczki dla e-commerce i magazynów.",
    badge: "E-commerce",
  },
  {
    id: "custom-doc",
    slug: "/generator-faktur/uniwersalny-dokument",
    title: "Uniwersalny Invoice Maker (Dowolny PDF)",
    enTitle: "Universal Custom Invoice / PDF",
    description:
      "Wpisz własny tytuł dokumentu, dowolne etykiety, pozycje z cenami lub bez — pełna swoboda A4.",
    badge: "Dowolny",
  },
];

/**
 * Central CalcuPDF Site Map & Tool Architecture.
 */
export const SITE_MAP_TOOLS: ToolRegistryItem[] = [
  // GENERATORS
  {
    id: "offer-generator",
    slug: "/generator-ofert",
    category: "generator",
    title: "Generator Ofert PDF / JPG",
    shortDescription:
      "Szybka biała kartka A4 lub indywidualny design z logo, kolorami i znakiem wodnym.",
    status: "active",
    badge: "Aktywne",
  },
  {
    id: "invoice-hub",
    slug: "/generator-faktur",
    category: "generator",
    title: "Generator Faktur i Dokumentów",
    shortDescription:
      "Faktura VAT, Bez VAT, Korekta, Zaliczkowa, VAT marża, Proforma, Rachunek, Zamówienie (PO) oraz Wydanie WZ.",
    status: "active",
    badge: "9 typów",
  },
  {
    id: "cmr-generator",
    slug: "/generator-cmr",
    category: "generator",
    title: "Generator CMR (List Przewozowy)",
    shortDescription:
      "Międzynarodowy list przewozowy CMR dla transportu i logistyki gotowy do druku PDF.",
    status: "planned",
    badge: "Logistyka",
  },
  {
    id: "protocol-generator",
    slug: "/protokol-odbioru",
    category: "generator",
    title: "Protokół Odbioru Prac",
    shortDescription:
      "Gotowy druk odbioru robót budowlanych, remontowych i zleceń usługowych.",
    status: "planned",
    badge: "Wkrótce",
  },

  // CALCULATORS
  {
    id: "tile-calculator",
    slug: "/kalkulator-plytek",
    category: "calculator",
    title: "Kalkulator Płytek",
    shortDescription:
      "Ściany, podłoga, odpad %, liczba paczek → eksport do PDF/JPG lub oferty.",
    status: "next",
    badge: "Następny",
  },
  {
    id: "paint-calculator",
    slug: "/kalkulator-farby",
    category: "calculator",
    title: "Kalkulator Farby",
    shortDescription: "Powierzchnia ścian, liczba warstw i litry farby.",
    status: "planned",
    badge: "Wkrótce",
  },
  {
    id: "flooring-calculator",
    slug: "/kalkulator-paneli",
    category: "calculator",
    title: "Kalkulator Paneli",
    shortDescription: "Metraż, zapas na docinki i liczba opakowań.",
    status: "planned",
    badge: "Wkrótce",
  },
  {
    id: "margin-vat-calculator",
    slug: "/kalkulator-marzy-vat",
    category: "calculator",
    title: "Kalkulator Marży i VAT",
    shortDescription: "Netto, brutto, narzut i szybki eksport wyceny.",
    status: "planned",
    badge: "Wkrótce",
  },
];
