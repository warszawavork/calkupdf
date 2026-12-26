/**
 * Local-First user tool preferences for CalcuPDF:
 * - Favorite tools (starred by user)
 * - Local usage frequency counts for gentle personalization
 * - Transparent personalization toggle (can be turned off anytime)
 * - Dismissible Fox onboarding guide flag
 *
 * Strictly stored in browser localStorage. Never sent to third parties.
 */

export const TOOL_PREFS_STORAGE_KEY = "calcupdf_tool_prefs_v1";
export const TOOL_PREFS_EVENT = "calcupdf-tool-prefs-change";
export const MAX_FAVORITE_TOOLS = 12;

export type HomeToolCategory =
  | "generator"
  | "calculator"
  | "configurator"
  | "ai"
  | "desk";

export interface CatalogToolMeta {
  id: string;
  href: string;
  titlePl: string;
  titleEn: string;
  resultPl: string;
  resultEn: string;
  category: HomeToolCategory;
  homeSection?: string;
}

export const HOME_TOOL_CATALOG: readonly CatalogToolMeta[] = [
  {
    id: "gen-offers",
    href: "/generator-ofert",
    titlePl: "Generator Ofert A4",
    titleEn: "A4 Quote Generator",
    resultPl: "Gotowa oferta PDF/JPG z logo i wyceną",
    resultEn: "Branded A4 PDF/JPG quote",
    category: "generator",
    homeSection: "offers-choice",
  },
  {
    id: "gen-invoices",
    href: "/generator-faktur",
    titlePl: "Generator Faktur VAT",
    titleEn: "VAT Invoice Generator",
    resultPl: "Faktura VAT PDF + szkic KSeF FA(3) XML",
    resultEn: "VAT invoice PDF + KSeF XML draft",
    category: "generator",
    homeSection: "invoices-hub",
  },
  {
    id: "gen-cmr",
    href: "/generator-cmr",
    titlePl: "List Przewozowy CMR",
    titleEn: "CMR Consignment Note",
    resultPl: "4 kopie CMR PDF z polami 1-24 i LDM",
    resultEn: "4-copy Geneva CMR PDF",
    category: "generator",
    homeSection: "cmr-editor",
  },
  {
    id: "gen-protocol",
    href: "/protokol-odbioru",
    titlePl: "Protokół Odbioru Prac",
    titleEn: "Work Handover Protocol",
    resultPl: "Protokół odbioru A4 z checklistą i zdjęciami",
    resultEn: "A4 handover protocol with checklist",
    category: "generator",
    homeSection: "protocol-editor",
  },
  {
    id: "gen-car",
    href: "/umowa-kupna-sprzedazy-samochodu",
    titlePl: "Umowa Samochodu A4",
    titleEn: "Car Sale Agreement",
    resultPl: "Umowa kupna-sprzedaży PDF z VIN i zbyciem",
    resultEn: "Vehicle sale PDF with VIN",
    category: "generator",
  },
  {
    id: "calc-tiles",
    href: "/kalkulator-plytek",
    titlePl: "Kalkulator Płytek 3D",
    titleEn: "3D Tile Calculator",
    resultPl: "Ilość paczek, odpad i podgląd 3D",
    resultEn: "Boxes, waste & 3D preview",
    category: "calculator",
    homeSection: "calculators",
  },
  {
    id: "calc-margin",
    href: "/kalkulator-marzy-vat",
    titlePl: "Kalkulator Marży i VAT",
    titleEn: "Margin & VAT Calculator",
    resultPl: "Marża, narzut, VAT i zysk netto",
    resultEn: "Margin, markup, VAT & profit",
    category: "calculator",
    homeSection: "calc-margin",
  },
  {
    id: "calc-paint",
    href: "/kalkulator-farby",
    titlePl: "Kalkulator Farby",
    titleEn: "Paint Calculator",
    resultPl: "Dokładna liczba litrów i puszek farby",
    resultEn: "Exact liters & paint cans",
    category: "calculator",
    homeSection: "calc-paint",
  },
  {
    id: "calc-floor",
    href: "/kalkulator-paneli",
    titlePl: "Kalkulator Paneli",
    titleEn: "Flooring Calculator",
    resultPl: "Metraż, zapas na docinki i liczba paczek",
    resultEn: "Area, waste allowance & boxes",
    category: "calculator",
    homeSection: "calc-flooring",
  },
  {
    id: "calc-fuel",
    href: "/kalkulator-spalania",
    titlePl: "Kalkulator Spalania",
    titleEn: "Fuel & EV Calculator",
    resultPl: "Średnie spalanie i miesięczny raport PDF",
    resultEn: "Fuel log & monthly PDF report",
    category: "calculator",
    homeSection: "calc-fuel",
  },
  {
    id: "calc-house",
    href: "/kalkulator-budowy-domu",
    titlePl: "Budowa Domu - Budżet",
    titleEn: "House Build Budget",
    resultPl: "Kosztorys 6 etapów i koszt za m2",
    resultEn: "6-stage budget & cost per m2",
    category: "calculator",
    homeSection: "calc-house",
  },
  {
    id: "calc-salary",
    href: "/kalkulator-wynagrodzen",
    titlePl: "Kalkulator Wynagrodzeń",
    titleEn: "Salary Calculator",
    resultPl: "Brutto na netto (UoP, Zlecenie, B2B)",
    resultEn: "Gross to net payroll breakdown",
    category: "calculator",
  },
  {
    id: "calc-b2b",
    href: "/kalkulator-stawki-godzinowej",
    titlePl: "Stawka Godzinowa B2B",
    titleEn: "B2B Hourly Rate",
    resultPl: "Minimalna stawka netto/h po kosztach",
    resultEn: "Minimum net hourly rate",
    category: "calculator",
  },
  {
    id: "calc-tsl",
    href: "/kalkulator-transportu",
    titlePl: "Koszty Transportu TSL",
    titleEn: "Freight Cost Calculator",
    resultPl: "Stawka za km, myto, paliwo i zysk",
    resultEn: "Per-km rate, tolls & route profit",
    category: "calculator",
  },
  {
    id: "studio-ai",
    href: "/asystenci-ai",
    titlePl: "Studio Asystentów AI",
    titleEn: "AI Assistants Studio",
    resultPl: "Asystent firmy z bazą wiedzy (25/100 dziennie)",
    resultEn: "Company AI assistant (25/100 daily limit)",
    category: "ai",
  },
];

export const TOOL_BY_ID: Readonly<Record<string, CatalogToolMeta>> =
  Object.fromEntries(HOME_TOOL_CATALOG.map((item) => [item.id, item]));

export interface ToolPreferencesState {
  favoriteToolIds: string[];
  personalizationEnabled: boolean;
  foxGuideDismissed: boolean;
  usageCounts: Record<string, number>;
}

export const DEFAULT_TOOL_PREFERENCES: ToolPreferencesState = {
  favoriteToolIds: [],
  personalizationEnabled: true,
  foxGuideDismissed: false,
  usageCounts: {},
};

export function parseToolPreferences(raw: string | null): ToolPreferencesState {
  if (!raw) return { ...DEFAULT_TOOL_PREFERENCES, usageCounts: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<ToolPreferencesState> | null;
    if (!parsed || typeof parsed !== "object") {
      return { ...DEFAULT_TOOL_PREFERENCES, usageCounts: {} };
    }
    const favoriteToolIds = Array.isArray(parsed.favoriteToolIds)
      ? Array.from(
          new Set(
            parsed.favoriteToolIds.filter(
              (id): id is string =>
                typeof id === "string" && Boolean(TOOL_BY_ID[id])
            )
          )
        ).slice(0, MAX_FAVORITE_TOOLS)
      : [];

    const usageCounts: Record<string, number> = {};
    if (parsed.usageCounts && typeof parsed.usageCounts === "object") {
      for (const [key, val] of Object.entries(parsed.usageCounts)) {
        if (
          TOOL_BY_ID[key] &&
          typeof val === "number" &&
          Number.isFinite(val) &&
          val > 0
        ) {
          usageCounts[key] = Math.min(9999, Math.floor(val));
        }
      }
    }

    return {
      favoriteToolIds,
      personalizationEnabled:
        typeof parsed.personalizationEnabled === "boolean"
          ? parsed.personalizationEnabled
          : true,
      foxGuideDismissed: Boolean(parsed.foxGuideDismissed),
      usageCounts,
    };
  } catch {
    return { ...DEFAULT_TOOL_PREFERENCES, usageCounts: {} };
  }
}

export function toggleFavoriteToolInState(
  state: ToolPreferencesState,
  toolId: string
): ToolPreferencesState {
  if (!TOOL_BY_ID[toolId]) return state;
  const exists = state.favoriteToolIds.includes(toolId);
  const nextFavorites = exists
    ? state.favoriteToolIds.filter((id) => id !== toolId)
    : [toolId, ...state.favoriteToolIds].slice(0, MAX_FAVORITE_TOOLS);
  return {
    ...state,
    favoriteToolIds: nextFavorites,
  };
}

export function recordToolUsageInState(
  state: ToolPreferencesState,
  toolId: string
): ToolPreferencesState {
  if (!TOOL_BY_ID[toolId]) return state;
  const prev = state.usageCounts[toolId] ?? 0;
  return {
    ...state,
    usageCounts: {
      ...state.usageCounts,
      [toolId]: Math.min(9999, prev + 1),
    },
  };
}

export function getSuggestedToolIds(
  state: ToolPreferencesState,
  limit = 4
): string[] {
  if (!state.personalizationEnabled) return [];
  const favSet = new Set(state.favoriteToolIds);
  return Object.entries(state.usageCounts)
    .filter(([id, count]) => count > 0 && !favSet.has(id) && Boolean(TOOL_BY_ID[id]))
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.max(0, limit))
    .map(([id]) => id);
}

export function loadToolPreferences(): ToolPreferencesState {
  if (typeof window === "undefined") {
    return { ...DEFAULT_TOOL_PREFERENCES, usageCounts: {} };
  }
  try {
    return parseToolPreferences(localStorage.getItem(TOOL_PREFS_STORAGE_KEY));
  } catch {
    return { ...DEFAULT_TOOL_PREFERENCES, usageCounts: {} };
  }
}

export function saveToolPreferences(next: ToolPreferencesState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TOOL_PREFS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(TOOL_PREFS_EVENT));
  } catch {
    /* ignore quota errors */
  }
}
