export type OfferTemplateStyle =
  | "classic"
  | "modern_dark"
  | "minimal_scandi"
  | "architect_grid";

export type OfferFontStyle = "sans" | "serif" | "mono_tech";
export type OfferDensity = "comfortable" | "compact";

export interface ConfiguratorOfferDesign {
  templateStyle: OfferTemplateStyle;
  primaryColor: string;
  accentColor: string;
  fontStyle: OfferFontStyle;
  density: OfferDensity;
  documentBadge: string;
  showLogo: boolean;
  showWatermark: boolean;
  watermarkText: string;
  showWarranty: boolean;
  showAmountInWords: boolean;
  showCalcDetails: boolean;
  showSignature: boolean;
  signatureLabel: string;
}

export const DEFAULT_OFFER_DESIGN: ConfiguratorOfferDesign = {
  templateStyle: "classic",
  primaryColor: "#20252B",
  accentColor: "#E98636",
  fontStyle: "sans",
  density: "comfortable",
  documentBadge: "KOSZTORYS INWESTORSKI",
  showLogo: true,
  showWatermark: false,
  watermarkText: "",
  showWarranty: true,
  showAmountInWords: true,
  showCalcDetails: true,
  showSignature: true,
  signatureLabel: "Podpis opiekuna oferty",
};

export const OFFER_DESIGN_PALETTES: Array<{
  id: string;
  label: string;
  primaryColor: string;
  accentColor: string;
}> = [
  { id: "norvil_amber", label: "Bursztyn Studio", primaryColor: "#20252B", accentColor: "#E98636" },
  { id: "navy_arch", label: "Granat Architekt", primaryColor: "#162A45", accentColor: "#C87A28" },
  { id: "forest_eco", label: "Zielen Eco / PV", primaryColor: "#173D39", accentColor: "#2D9C7A" },
  { id: "scandi_slate", label: "Skandynawski Grafit", primaryColor: "#262B31", accentColor: "#8C6D46" },
];

export const OFFER_TEMPLATE_META: Record<
  OfferTemplateStyle,
  { title: string; subtitle: string }
> = {
  classic: {
    title: "Klasyczny Studio",
    subtitle: "Czysta gora z logo, cieple boksy i wyrazna ciemna tabela",
  },
  modern_dark: {
    title: "Modern Executive",
    subtitle: "Pelny ciemny baner naglowkowy z mocnym akcentem firmowym",
  },
  minimal_scandi: {
    title: "Skandynawski Minimal",
    subtitle: "Duzo swiatla, subtelne ramki i elegancka typografia",
  },
  architect_grid: {
    title: "Techniczny / Architekt",
    subtitle: "Inzynieryjna kratka parametrow i precyzyjne linie kosztorysu",
  },
};

function isHexColor(v: unknown): v is string {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
}

export function sanitizeOfferDesign(
  raw: unknown,
  fallback: ConfiguratorOfferDesign = DEFAULT_OFFER_DESIGN
): ConfiguratorOfferDesign {
  if (!raw || typeof raw !== "object") return { ...fallback };
  const src = raw as Partial<ConfiguratorOfferDesign>;
  const templateStyle: OfferTemplateStyle = (
    ["classic", "modern_dark", "minimal_scandi", "architect_grid"] as const
  ).includes(src.templateStyle as OfferTemplateStyle)
    ? (src.templateStyle as OfferTemplateStyle)
    : fallback.templateStyle;
  const fontStyle: OfferFontStyle = (["sans", "serif", "mono_tech"] as const).includes(
    src.fontStyle as OfferFontStyle
  )
    ? (src.fontStyle as OfferFontStyle)
    : fallback.fontStyle;
  const density: OfferDensity = src.density === "compact" ? "compact" : "comfortable";

  return {
    templateStyle,
    primaryColor: isHexColor(src.primaryColor) ? src.primaryColor : fallback.primaryColor,
    accentColor: isHexColor(src.accentColor) ? src.accentColor : fallback.accentColor,
    fontStyle,
    density,
    documentBadge:
      typeof src.documentBadge === "string" && src.documentBadge.trim()
        ? src.documentBadge.trim().slice(0, 60)
        : fallback.documentBadge,
    showLogo: src.showLogo === undefined ? fallback.showLogo : Boolean(src.showLogo),
    showWatermark:
      src.showWatermark === undefined ? fallback.showWatermark : Boolean(src.showWatermark),
    watermarkText:
      typeof src.watermarkText === "string"
        ? src.watermarkText.trim().slice(0, 48)
        : fallback.watermarkText,
    showWarranty: src.showWarranty === undefined ? fallback.showWarranty : Boolean(src.showWarranty),
    showAmountInWords:
      src.showAmountInWords === undefined
        ? fallback.showAmountInWords
        : Boolean(src.showAmountInWords),
    showCalcDetails:
      src.showCalcDetails === undefined ? fallback.showCalcDetails : Boolean(src.showCalcDetails),
    showSignature:
      src.showSignature === undefined ? fallback.showSignature : Boolean(src.showSignature),
    signatureLabel:
      typeof src.signatureLabel === "string" && src.signatureLabel.trim()
        ? src.signatureLabel.trim().slice(0, 80)
        : fallback.signatureLabel,
  };
}
