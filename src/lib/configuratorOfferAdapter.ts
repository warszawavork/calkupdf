import {
  DEFAULT_OFFER_STYLE,
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_STYLES_LIST,
  STYLE_PALETTES,
  type ExtraParam,
  type OfferData,
  type OfferItem,
  type OfferStyle,
  type SavedOfferEntry,
  type SavedStylePreset,
} from "@/types/offer";
import { computeOfferSummary } from "@/lib/offerMath";
import { saveMirroredJson } from "@/lib/idbMirror";
import type { ConfiguratorOfferDesign } from "@/lib/offerDesignConfig";
import { computeOfferExpiryDate, kwotaSlowniePl } from "@/lib/norvil/norvilEngine";
import type {
  NorvilCompanyData,
  NorvilConfigurationState,
  NorvilCostCalculationResult,
} from "@/lib/norvil/norvilTypes";
import type {
  PipelineConfiguratorSchema,
  PipelineEstimateResult,
} from "@/lib/pipelineConfigurator";

/**
 * Optional text/company overrides customizable by both Admin (company default in Firestore)
 * and Client/Advisor (personal offer tweaks saved locally) without touching locked unit prices.
 */
export interface ConfiguratorOfferOverrides {
  companyName?: string;
  companyNip?: string;
  companySubtitle?: string;
  guaranteeLine?: string;
  contactAddress?: string;
  contactPhone?: string;
  contactEmail?: string;
  docBadge?: string;
  tableTitle?: string;
  issuerSignatureLabel?: string;
  clientSignatureLabel?: string;
  notesTitle?: string;
  extraNotes?: string;
  nonBindingEstimate?: boolean;
}

const MAX_STORED_IMAGE_CHARS = 240_000;

function isHexColor(v: unknown): v is string {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
}

function sanitizeImageDataUrl(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const trimmed = v.trim();
  if (!trimmed) return null;
  if (
    (trimmed.startsWith("data:image/") || trimmed.startsWith("https://")) &&
    trimmed.length <= MAX_STORED_IMAGE_CHARS
  ) {
    return trimmed;
  }
  return null;
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeShortText(v: unknown, maxLen: number): string | undefined {
  if (typeof v !== "string") return undefined;
  return v.trim().slice(0, maxLen);
}

/**
 * Sanitizes optional offer text/company overrides before saving to Firestore or localStorage.
 */
export function sanitizeOfferOverrides(raw: unknown): ConfiguratorOfferOverrides {
  if (!raw || typeof raw !== "object") return {};
  const src = raw as Record<string, unknown>;
  const out: ConfiguratorOfferOverrides = {};

  const assignStr = (key: keyof ConfiguratorOfferOverrides, maxLen: number) => {
    const val = sanitizeShortText(src[key], maxLen);
    if (val !== undefined && val !== "") {
      (out as Record<string, unknown>)[key] = val;
    }
  };

  assignStr("companyName", 140);
  assignStr("companyNip", 40);
  assignStr("companySubtitle", 160);
  assignStr("guaranteeLine", 180);
  assignStr("contactAddress", 180);
  assignStr("contactPhone", 80);
  assignStr("contactEmail", 120);
  assignStr("docBadge", 60);
  assignStr("tableTitle", 140);
  assignStr("issuerSignatureLabel", 90);
  assignStr("clientSignatureLabel", 90);
  assignStr("notesTitle", 100);
  assignStr("extraNotes", 1500);

  if (typeof src.nonBindingEstimate === "boolean") {
    out.nonBindingEstimate = src.nonBindingEstimate;
  }

  return out;
}

/**
 * Validates and bounds every property of OfferStyle so it is safe for both
 * Firestore (under 1 MiB doc cap) and localStorage / IndexedDB storage.
 */
export function sanitizeOfferStyleForStorage(
  raw: unknown,
  fallback: OfferStyle = DEFAULT_OFFER_STYLE
): OfferStyle {
  if (!raw || typeof raw !== "object") return { ...fallback };
  const src = raw as Partial<OfferStyle>;

  const validPositions = ["right", "left", "center", "bottom-right", "custom"] as const;
  const watermarkPosition = validPositions.includes(
    src.watermarkPosition as (typeof validPositions)[number]
  )
    ? (src.watermarkPosition as OfferStyle["watermarkPosition"])
    : fallback.watermarkPosition || "right";

  const validShapes = ["classic", "modern", "minimal"] as const;
  const stampShape = validShapes.includes(src.stampShape as (typeof validShapes)[number])
    ? (src.stampShape as OfferStyle["stampShape"])
    : fallback.stampShape || "classic";

  const stampMode: OfferStyle["stampMode"] =
    src.stampMode === "advisor" ? "advisor" : "company";

  const watermarkMode: OfferStyle["watermarkMode"] =
    src.watermarkMode === "image" ? "image" : "text";

  const bool = (val: unknown, fb: boolean): boolean =>
    val === undefined ? fb : Boolean(val);

  const logoDataUrl =
    src.logoDataUrl === null
      ? null
      : src.logoDataUrl !== undefined
        ? sanitizeImageDataUrl(src.logoDataUrl)
        : fallback.logoDataUrl;

  const signatureDataUrl =
    src.signatureDataUrl === null
      ? null
      : src.signatureDataUrl !== undefined
        ? sanitizeImageDataUrl(src.signatureDataUrl)
        : fallback.signatureDataUrl;

  const stampImageDataUrl =
    src.stampImageDataUrl === null
      ? null
      : src.stampImageDataUrl !== undefined
        ? sanitizeImageDataUrl(src.stampImageDataUrl)
        : fallback.stampImageDataUrl ?? null;

  const watermarkImageDataUrl =
    src.watermarkImageDataUrl === null
      ? null
      : src.watermarkImageDataUrl !== undefined
        ? sanitizeImageDataUrl(src.watermarkImageDataUrl)
        : fallback.watermarkImageDataUrl;

  return {
    paletteId:
      typeof src.paletteId === "string" && src.paletteId.trim()
        ? src.paletteId.trim().slice(0, 40)
        : fallback.paletteId,
    accentColor: isHexColor(src.accentColor) ? src.accentColor : fallback.accentColor,
    accentDark: isHexColor(src.accentDark) ? src.accentDark : fallback.accentDark,
    badgeBg: isHexColor(src.badgeBg) ? src.badgeBg : fallback.badgeBg,
    badgeText: isHexColor(src.badgeText) ? src.badgeText : fallback.badgeText,
    showLogo: bool(src.showLogo, fallback.showLogo),
    logoDataUrl,
    showCompanySubtitle: bool(src.showCompanySubtitle, fallback.showCompanySubtitle),
    showGuaranteeLine: bool(src.showGuaranteeLine, fallback.showGuaranteeLine),
    showContactBar: bool(src.showContactBar, fallback.showContactBar),
    showClientCard: bool(src.showClientCard, fallback.showClientCard),
    showParamsCard: bool(src.showParamsCard, fallback.showParamsCard),
    showTableTitle: bool(src.showTableTitle, fallback.showTableTitle),
    showNotes: bool(src.showNotes, fallback.showNotes),
    showSignatures: bool(src.showSignatures, fallback.showSignatures),
    signatureDataUrl,
    showStamp: bool(src.showStamp, fallback.showStamp),
    stampNip:
      typeof src.stampNip === "string"
        ? src.stampNip.trim().slice(0, 60)
        : fallback.stampNip,
    stampMode,
    stampLine1:
      typeof src.stampLine1 === "string"
        ? src.stampLine1.trim().slice(0, 90)
        : fallback.stampLine1,
    stampLine2:
      typeof src.stampLine2 === "string"
        ? src.stampLine2.trim().slice(0, 90)
        : fallback.stampLine2,
    stampLine3:
      typeof src.stampLine3 === "string"
        ? src.stampLine3.trim().slice(0, 90)
        : fallback.stampLine3,
    stampLine4:
      typeof src.stampLine4 === "string"
        ? src.stampLine4.trim().slice(0, 90)
        : fallback.stampLine4,
    stampColor: isHexColor(src.stampColor) ? src.stampColor : fallback.stampColor || "#1E3A8A",
    stampShape,
    stampImageDataUrl,
    showFooter: bool(src.showFooter, fallback.showFooter),
    showFooterPhone: bool(src.showFooterPhone, fallback.showFooterPhone),
    showFooterEmail: bool(src.showFooterEmail, fallback.showFooterEmail),
    showPoweredBy: bool(src.showPoweredBy, fallback.showPoweredBy),
    showWatermark: bool(src.showWatermark, fallback.showWatermark),
    watermarkMode,
    watermarkText:
      typeof src.watermarkText === "string"
        ? src.watermarkText.trim().slice(0, 60)
        : fallback.watermarkText,
    watermarkImageDataUrl,
    watermarkOpacity: clampNum(src.watermarkOpacity, 0.04, 0.35, fallback.watermarkOpacity),
    watermarkScale: clampNum(src.watermarkScale, 0.4, 10, fallback.watermarkScale),
    watermarkPosition,
    watermarkX:
      src.watermarkX !== undefined
        ? Math.round(clampNum(src.watermarkX, 8, 92, 75))
        : fallback.watermarkX,
    watermarkY:
      src.watermarkY !== undefined
        ? Math.round(clampNum(src.watermarkY, 8, 92, 50))
        : fallback.watermarkY,
    watermarkRotate:
      src.watermarkRotate !== undefined
        ? Math.round(clampNum(src.watermarkRotate, -90, 90, 0))
        : fallback.watermarkRotate,
  };
}

/**
 * Bridges legacy ConfiguratorOfferDesign fields into canonical OfferStyle
 * so existing Firestore configurators upgrade seamlessly without losing styling.
 */
export function bridgeLegacyDesignToOfferStyle(
  design?: Partial<ConfiguratorOfferDesign> | null,
  base: OfferStyle = DEFAULT_OFFER_STYLE
): OfferStyle {
  if (!design) return { ...base };
  const accent = isHexColor(design.accentColor) ? design.accentColor : base.accentColor;
  const primary = isHexColor(design.primaryColor) ? design.primaryColor : base.badgeBg;
  const matchedPalette = STYLE_PALETTES.find(
    (p) => p.accentColor.toLowerCase() === accent.toLowerCase()
  );

  return sanitizeOfferStyleForStorage(
    {
      ...base,
      paletteId: matchedPalette?.id || "custom",
      accentColor: accent,
      accentDark: matchedPalette?.accentDark || primary,
      badgeBg: primary,
      badgeText: "#FFFFFF",
      showLogo: design.showLogo ?? base.showLogo,
      showGuaranteeLine: design.showWarranty ?? base.showGuaranteeLine,
      showSignatures: design.showSignature ?? base.showSignatures,
      showWatermark: design.showWatermark ?? base.showWatermark,
      watermarkText:
        design.watermarkText && design.watermarkText.trim()
          ? design.watermarkText.trim()
          : base.watermarkText,
    },
    base
  );
}

/**
 * Resolves the effective OfferStyle with clear priority:
 * DEFAULT_OFFER_STYLE -> fallbackLogoUrl -> legacyDesign -> companyStyle (Admin) -> userStyle (Client/Advisor)
 */
export function mergeConfiguratorOfferStyle(params: {
  companyStyle?: Partial<OfferStyle> | null;
  legacyDesign?: Partial<ConfiguratorOfferDesign> | null;
  userStyle?: Partial<OfferStyle> | null;
  fallbackLogoUrl?: string | null;
  defaultWatermarkText?: string;
}): OfferStyle {
  let base: OfferStyle = {
    ...DEFAULT_OFFER_STYLE,
    watermarkText: params.defaultWatermarkText || DEFAULT_OFFER_STYLE.watermarkText,
    logoDataUrl: sanitizeImageDataUrl(params.fallbackLogoUrl) ?? DEFAULT_OFFER_STYLE.logoDataUrl,
  };

  if (params.legacyDesign) {
    base = bridgeLegacyDesignToOfferStyle(params.legacyDesign, base);
  }

  if (params.companyStyle) {
    base = sanitizeOfferStyleForStorage(params.companyStyle, base);
    if (!base.logoDataUrl && params.fallbackLogoUrl && params.companyStyle.logoDataUrl === undefined) {
      base.logoDataUrl = sanitizeImageDataUrl(params.fallbackLogoUrl);
    }
  }

  if (params.userStyle) {
    base = sanitizeOfferStyleForStorage(params.userStyle, base);
  }

  return base;
}

function applyOverridesToOfferData(
  base: OfferData,
  overrides?: ConfiguratorOfferOverrides | null
): OfferData {
  if (!overrides) return base;
  const extraNotes = overrides.extraNotes?.trim();
  const mergedNotes = extraNotes
    ? base.notesText
      ? `${base.notesText}\n\n${extraNotes}`
      : extraNotes
    : base.notesText;

  return {
    ...base,
    companyName: overrides.companyName?.trim() || base.companyName,
    companyNip:
      overrides.companyNip !== undefined && overrides.companyNip.trim() !== ""
        ? overrides.companyNip.trim()
        : base.companyNip,
    companySubtitle: overrides.companySubtitle?.trim() || base.companySubtitle,
    guaranteeLine: overrides.guaranteeLine?.trim() || base.guaranteeLine,
    contactAddress: overrides.contactAddress?.trim() || base.contactAddress,
    contactPhone: overrides.contactPhone?.trim() || base.contactPhone,
    contactEmail: overrides.contactEmail?.trim() || base.contactEmail,
    docBadge: overrides.docBadge?.trim() || base.docBadge,
    tableTitle: overrides.tableTitle?.trim() || base.tableTitle,
    issuerSignatureLabel:
      overrides.issuerSignatureLabel?.trim() || base.issuerSignatureLabel,
    clientSignatureLabel:
      overrides.clientSignatureLabel?.trim() || base.clientSignatureLabel,
    notesTitle: overrides.notesTitle?.trim() || base.notesTitle,
    notesText: mergedNotes,
    nonBindingEstimate:
      typeof overrides.nonBindingEstimate === "boolean"
        ? overrides.nonBindingEstimate
        : base.nonBindingEstimate,
  };
}

function groupItemsIntoExecutiveSummary(
  rows: Array<{
    id: string;
    title: string;
    description: string;
    netPrice: number;
    vatRateInt: number;
  }>,
  packageTitle: string
): OfferItem[] {
  const byVat = new Map<number, { net: number; labels: string[] }>();
  for (const r of rows) {
    if (r.netPrice <= 0) continue;
    const bucket = byVat.get(r.vatRateInt) || { net: 0, labels: [] };
    bucket.net = Math.round((bucket.net + r.netPrice) * 100) / 100;
    bucket.labels.push(r.title);
    byVat.set(r.vatRateInt, bucket);
  }

  const entries = Array.from(byVat.entries()).sort((a, b) => a[0] - b[0]);
  return entries.map(([vatRate, bucket], idx) => ({
    id: `summary_vat_${vatRate}_${idx}`,
    title:
      entries.length > 1
        ? `${packageTitle} (stawka VAT ${vatRate}%)`
        : packageTitle,
    description: `Zakres obejmuje: ${bucket.labels.join(" · ")}`,
    quantity: 1,
    unit: "kpl.",
    netPrice: bucket.net,
    vatRate,
  }));
}

/**
 * Converts a live NORVIL modular house configuration + calculation result into canonical OfferData
 * rendered by CalcuPDF's standard <OfferPreviewA4 /> engine.
 */
export function norvilToOfferData(params: {
  config: NorvilConfigurationState;
  result: NorvilCostCalculationResult;
  companyData: NorvilCompanyData;
  legacyDesign?: Partial<ConfiguratorOfferDesign> | null;
  overrides?: ConfiguratorOfferOverrides | null;
}): OfferData {
  const { config, result, companyData, legacyDesign, overrides } = params;
  const expiryDate = computeOfferExpiryDate(config.quoteDate, config.offerValidityDays || 30);

  const stdLabel =
    config.constructionStandard === "deweloperski"
      ? "Standard Deweloperski"
      : "Standard NORVIL (Pod Klucz)";
  const insLabel =
    config.insulationType === "rekreacyjny" ? "Rekreacyjny" : "Caloroczny WT2021";
  const storeyLabel =
    config.storeyType === "poddasze"
      ? "Poddasze uzytkowe"
      : config.storeyType === "pietro"
        ? "Pietro"
        : "Parter";

  const positiveItems = result.items.filter((i) => i.included && i.netPrice > 0);
  const discountItems = result.items.filter((i) => i.included && i.netPrice < 0);
  const hiddenSet = new Set(config.hiddenItemPriceIds || []);

  let offerItems: OfferItem[] = [];

  if (config.pdfPricingMode === "tylko_suma") {
    offerItems = groupItemsIntoExecutiveSummary(
      positiveItems.map((i) => ({
        id: i.id,
        title: i.label,
        description: i.details,
        netPrice: i.netPrice,
        vatRateInt: Math.round(i.vatRate * 100),
      })),
      `Kompleksowa realizacja domu modulowego NORVIL ${config.houseArea} m2`
    );
  } else {
    // Full pricing mode: fold any hidden-price items cleanly into the first visible item of the same VAT rate
    const visibleItems = positiveItems.filter((i) => !hiddenSet.has(i.id));
    const hiddenItems = positiveItems.filter((i) => hiddenSet.has(i.id));

    const working = visibleItems.map((item) => ({
      id: item.id,
      title: item.label,
      description: [item.details, item.calculationDetails].filter(Boolean).join(" · "),
      quantity: 1,
      unit: "kpl.",
      netPrice: item.netPrice,
      vatRate: Math.round(item.vatRate * 100),
    }));

    for (const h of hiddenItems) {
      const hVat = Math.round(h.vatRate * 100);
      const target = working.find((w) => w.vatRate === hVat);
      if (target) {
        target.netPrice = Math.round((target.netPrice + h.netPrice) * 100) / 100;
        target.description = target.description
          ? `${target.description} | W cenie: ${h.label}`
          : `W cenie: ${h.label}`;
      } else {
        working.push({
          id: h.id,
          title: `${h.label} (pakiet laczny)`,
          description: h.details || "Pozycja wliczona w kosztorys",
          quantity: 1,
          unit: "kpl.",
          netPrice: h.netPrice,
          vatRate: hVat,
        });
      }
    }
    offerItems = working;
  }

  const positiveSubtotalNet = offerItems.reduce((s, i) => s + i.netPrice, 0);
  const totalDiscountAbsNet = discountItems.reduce((s, i) => s + Math.abs(i.netPrice), 0);
  const discountPercent =
    positiveSubtotalNet > 0 && totalDiscountAbsNet > 0
      ? Math.min(100, Math.round((totalDiscountAbsNet / positiveSubtotalNet) * 10000) / 100)
      : 0;

  const noteLines: string[] = [];
  if (discountItems.length > 0) {
    const discountSummary = discountItems
      .map((d) => `${d.label}: ${Math.round(d.netPrice).toLocaleString("pl-PL")} zl netto`)
      .join(" · ");
    noteLines.push(`Zastosowane rabaty: ${discountSummary}`);
  }
  if (config.customAgreements.length > 0) {
    noteLines.push(
      `Ustalenia indywidualne:\n${config.customAgreements.map((a) => `- ${a}`).join("\n")}`
    );
  }
  if (config.notes.trim()) {
    noteLines.push(`Uwagi doradcy: ${config.notes.trim()}`);
  }
  noteLines.push(`Slownie brutto: ${kwotaSlowniePl(result.totalGross)}`);

  const paramsList: ExtraParam[] = [
    { id: "p_area", label: "Powierzchnia", value: `${config.houseArea} m2` },
    { id: "p_std", label: "Standard", value: stdLabel },
    { id: "p_ins", label: "Izolacja", value: insLabel },
    { id: "p_storey", label: "Uklad", value: storeyLabel },
  ];
  if (result.pricePerM2Gross > 0) {
    paramsList.push({
      id: "p_m2",
      label: "Srednio / m2 brutto",
      value: `${result.pricePerM2Gross.toLocaleString("pl-PL")} zl`,
    });
  }

  const phones = [companyData.phone1, companyData.phone2].filter(Boolean).join(" / ");

  const base: OfferData = {
    companyName: companyData.brandName,
    companyNip: companyData.nip || "",
    companySubtitle: companyData.tagline,
    guaranteeLine: companyData.warrantyText ? `✓ ${companyData.warrantyText}` : "",
    contactAddress: companyData.showroomAddress,
    contactPhone: phones,
    contactEmail: companyData.email,

    docBadge: legacyDesign?.documentBadge || "KOSZTORYS INWESTORSKI",
    docNumber: config.quoteNumber,
    issueDate: config.quoteDate,
    validityText: `${config.offerValidityDays || 30} dni (do ${expiryDate})`,

    clientSectionTitle: "DANE INWESTORA",
    clientName: config.clientName.trim() || "Klient Indywidualny",
    clientNip: "",
    clientPhone: config.clientPhone.trim(),
    clientEmail: config.clientEmail.trim(),
    clientLocation: config.clientLocation.trim(),

    paramsSectionTitle: "PARAMETRY INWESTYCJI",
    paramsHighlight: `Dom modulowy ${config.houseArea} m2`,
    params: paramsList,

    tableTitle:
      config.pdfPricingMode === "tylko_suma"
        ? "Podsumowanie zakresu i wartosci inwestycji"
        : "Szczegolowy kosztorys inwestycji NORVIL",
    currency: "zł",
    discountPercent,
    vatExempt: false,
    items: offerItems,

    notesTitle: "Ustalenia, warunki i uwagi do kosztorysu",
    notesText: noteLines.join("\n\n"),
    nonBindingEstimate: true,

    issuerSignatureLabel:
      legacyDesign?.signatureLabel || "Podpis opiekuna oferty NORVIL",
    clientSignatureLabel: "Akceptacja Inwestora",
    attachment3dDataUrl: config.uploadedSketchUrl || null,
    attachment3dCaption:
      config.uploadedSketchName?.trim()
        ? `Zalacznik - Szkic / rzut projektu (${config.uploadedSketchName.trim()})`
        : "Zalacznik - Szkic / rzut projektu",
  };

  return applyOverridesToOfferData(base, overrides);
}

/**
 * Converts a live Pipeline Configurator schema + estimate into canonical OfferData
 * rendered by CalcuPDF's standard <OfferPreviewA4 /> engine.
 */
export function pipelineToOfferData(params: {
  schema: PipelineConfiguratorSchema;
  estimate: PipelineEstimateResult;
  quoteNumber: string;
  quoteDate: string;
  pricingView: "pelny" | "tylko_suma";
  overrides?: ConfiguratorOfferOverrides | null;
}): OfferData {
  const { schema, estimate, quoteNumber, quoteDate, pricingView, overrides } = params;
  const { branding, design } = schema;

  const positiveItems = estimate.items.filter(
    (i) => i.id !== "advisor_discount" && i.netPrice > 0
  );

  const offerItems: OfferItem[] =
    pricingView === "tylko_suma"
      ? groupItemsIntoExecutiveSummary(
          positiveItems.map((i) => ({
            id: i.id,
            title: i.label,
            description: i.details,
            netPrice: i.netPrice,
            vatRateInt: Math.round(i.vatRate * 100),
          })),
          `Kompleksowa wycena - ${branding.brandName}`
        )
      : positiveItems.map((item) => ({
          id: item.id,
          title: item.label,
          description: [item.details, item.calculationDetails].filter(Boolean).join(" · "),
          quantity: 1,
          unit: "kpl.",
          netPrice: item.netPrice,
          vatRate: Math.round(item.vatRate * 100),
        }));

  const paramsList: ExtraParam[] = [
    { id: "pp_valid", label: "Waznosc oferty", value: `do ${estimate.expiryDate}` },
    { id: "pp_items", label: "Pozycje w zakresie", value: `${positiveItems.length} elem.` },
    {
      id: "pp_mode",
      label: "Prezentacja cen",
      value: pricingView === "tylko_suma" ? "Suma koncowa" : "Pelny kosztorys",
    },
  ];
  if (estimate.appliedDiscountPercent > 0) {
    paramsList.push({
      id: "pp_disc",
      label: "Rabat handlowy",
      value: `-${estimate.appliedDiscountPercent}%`,
    });
  }

  const noteLines: string[] = [];
  if (estimate.boundClient.notes.trim()) {
    noteLines.push(estimate.boundClient.notes.trim());
  }
  if (estimate.grossInWords) {
    noteLines.push(`Slownie brutto: ${estimate.grossInWords}`);
  }
  if (branding.footerDisclaimer?.trim()) {
    noteLines.push(branding.footerDisclaimer.trim());
  }

  const base: OfferData = {
    companyName: branding.brandName,
    companyNip: "",
    companySubtitle: branding.tagline,
    guaranteeLine: branding.warrantyText ? `✓ ${branding.warrantyText}` : "",
    contactAddress: branding.address,
    contactPhone: branding.phone,
    contactEmail: branding.email,

    docBadge: design?.documentBadge || "OFERTA HANDLOWA",
    docNumber: quoteNumber,
    issueDate: quoteDate,
    validityText: `${branding.validityDays || 30} dni (do ${estimate.expiryDate})`,

    clientSectionTitle: "DANE KLIENTA",
    clientName: estimate.boundClient.clientName.trim() || "Klient Indywidualny",
    clientNip: "",
    clientPhone: estimate.boundClient.clientPhone.trim(),
    clientEmail: estimate.boundClient.clientEmail.trim(),
    clientLocation: estimate.boundClient.clientLocation.trim(),

    paramsSectionTitle: "PARAMETRY WYCENY",
    paramsHighlight: `Oferta ${quoteNumber}`,
    params: paramsList,

    tableTitle:
      pricingView === "tylko_suma"
        ? "Podsumowanie zakresu i wartosci oferty"
        : "Szczegolowe zestawienie zakresu prac i kosztow",
    currency: "zł",
    discountPercent: estimate.appliedDiscountPercent,
    vatExempt: false,
    items: offerItems,

    notesTitle: "Uwagi i warunki oferty",
    notesText: noteLines.join("\n\n"),
    nonBindingEstimate: true,

    issuerSignatureLabel: design?.signatureLabel || "Podpis i pieczec wystawcy",
    clientSignatureLabel: "Akceptacja oferty przez Klienta",
  };

  return applyOverridesToOfferData(base, overrides);
}

/**
 * Reads the canonical shared style presets list used across Generator Ofert,
 * Moje Biurko, NORVIL Configurator, and all Pipeline Configurators.
 */
export function loadSharedOfferStylePresets(): SavedStylePreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedStylePreset =>
        Boolean(item && typeof item === "object" && item.id && item.name && item.style)
    );
  } catch {
    return [];
  }
}

/**
 * Saves a named OfferStyle preset into the canonical shared CalcuPDF styles registry
 * (immediately visible in Generator Ofert, Moje Biurko, and all Configurators).
 */
export function saveSharedOfferStylePreset(params: {
  name: string;
  style: OfferStyle;
  company: SavedStylePreset["company"];
}): SavedStylePreset[] {
  const cleanName = params.name.trim().slice(0, 60) || "Moj styl oferty";
  const existing = loadSharedOfferStylePresets();
  const preset: SavedStylePreset = {
    id: `style_${Date.now()}`,
    name: cleanName,
    style: sanitizeOfferStyleForStorage(params.style),
    company: { ...params.company },
  };
  const next = [
    preset,
    ...existing.filter((p) => p.name.toLowerCase() !== cleanName.toLowerCase()),
  ].slice(0, 20);
  saveMirroredJson(STORAGE_KEY_STYLES_LIST, JSON.stringify(next));
  return next;
}

export function deleteSharedOfferStylePreset(id: string): SavedStylePreset[] {
  const existing = loadSharedOfferStylePresets();
  const next = existing.filter((p) => p.id !== id);
  saveMirroredJson(STORAGE_KEY_STYLES_LIST, JSON.stringify(next));
  return next;
}

/**
 * Saves a configurator offer (NORVIL or Pipeline) into the canonical Moje Biurko
 * offer history (`calcupdf_offer_history_v1`), so it immediately appears as a file icon
 * on the desktop with 1-click VAT Invoice conversion, editing, and AI Reply Assistant.
 */
export function saveConfiguratorOfferToDeskHistory(params: {
  data: OfferData;
  style: OfferStyle;
  customName?: string;
}): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
    const existing: SavedOfferEntry[] = raw ? (JSON.parse(raw) as SavedOfferEntry[]) : [];
    const safeList = Array.isArray(existing) ? existing : [];

    const summary = computeOfferSummary(params.data);
    const totalGross = Math.round(summary.totalGross * 100) / 100;
    const docNumber = params.data.docNumber?.trim() || "Bez numeru";
    const clientName = params.data.clientName?.trim() || "Klient Indywidualny";
    const customName =
      params.customName?.trim() || `${clientName} - ${docNumber}`;

    const existingMatch = safeList.find((e) => e.docNumber === docNumber);
    const entry: SavedOfferEntry = {
      id: existingMatch?.id || `cfg_offer_${Date.now()}`,
      customName,
      savedAt: new Date().toLocaleString("pl-PL", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      docNumber,
      clientName,
      currency: params.data.currency || "zł",
      totalGross,
      data: structuredClone(params.data),
      style: sanitizeOfferStyleForStorage(params.style),
    };

    const next = [entry, ...safeList.filter((e) => e.id !== entry.id)].slice(0, 50);
    const res = saveMirroredJson(STORAGE_KEY_HISTORY, JSON.stringify(next));
    window.dispatchEvent(new Event("calcupdf-workspace-sync"));
    return res.localOk;
  } catch {
    return false;
  }
}
