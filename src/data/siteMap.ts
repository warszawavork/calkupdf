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

/**
 * Central CalkuPDF Site Map & Tool Architecture.
 * Every generator and calculator plugs into the shared A4 PDF/JPG export engine
 * (src/lib/exportDocument.ts) and localStorage style persistence.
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
    badge: "Start",
  },
  {
    id: "invoice-generator",
    slug: "/generator-faktur",
    category: "generator",
    title: "Generator Faktur VAT",
    shortDescription:
      "Szybkie wystawianie faktur VAT i bez VAT z eksportem do PDF i JPG.",
    status: "planned",
    badge: "Wkrótce",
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
    title: "Protokół Odbioru Prac / Rachunek",
    shortDescription:
      "Gotowe druki dla wykonawców, budowlańców i freelancerów.",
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
