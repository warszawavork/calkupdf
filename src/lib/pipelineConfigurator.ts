import { computeOfferExpiryDate, kwotaSlowniePl } from "./norvil/norvilEngine";
import {
  DEFAULT_OFFER_DESIGN,
  sanitizeOfferDesign,
  type ConfiguratorOfferDesign,
} from "./offerDesignConfig";
import type { OfferStyle } from "@/types/offer";
import {
  mergeConfiguratorOfferStyle,
  sanitizeOfferOverrides,
  type ConfiguratorOfferOverrides,
} from "./configuratorOfferAdapter";

export interface PipelineManualOfferItem {
  id: string;
  label: string;
  details: string;
  quantity?: number;
  unit?: string;
  unitNetPrice?: number;
  netPrice: number;
  vatRate: 0.08 | 0.23;
}

export type PipelineFieldType =
  | "single_choice"
  | "multi_choice"
  | "number_slider"
  | "yes_no"
  | "text"
  | "textarea";

export type PipelinePricingMode =
  | "none"
  | "fixed"
  | "per_unit"
  | "per_ref_field"
  | "per_sum_fields"
  | "multiplier_on_base";

export type PipelineConditionOperator = "eq" | "neq" | "gt" | "gte" | "lt" | "includes";

export interface PipelineCondition {
  fieldId: string;
  operator: PipelineConditionOperator;
  value: string | number | boolean;
}

export interface PipelineOption {
  id: string;
  value: string;
  label: string;
  description?: string;
  /** Net PLN price (for fixed / per_ref_field / per_sum_fields) or multiplier factor (e.g. 1.5 for multiplier_on_base) */
  price: number;
  badge?: string;
}

export type PipelinePdfBinding =
  | "none"
  | "clientName"
  | "clientPhone"
  | "clientEmail"
  | "clientLocation"
  | "notes";

export interface PipelineField {
  id: string;
  type: PipelineFieldType;
  label: string;
  description?: string;
  placeholder?: string;
  required?: boolean;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: string | number | boolean | string[];
  options?: PipelineOption[];
  pricingMode: PipelinePricingMode;
  /** Net price per unit (number_slider) or fixed net price (yes_no) */
  unitPrice?: number;
  /** Referenced numeric field ID (for per_ref_field) or base priced field ID (for multiplier_on_base) */
  refFieldId?: string;
  /** Referenced numeric field IDs summed together (for per_sum_fields) */
  refFieldIds?: string[];
  /** Line category shown on the generated A4 PDF offer */
  category?: string;
  /** Default VAT rate: 0.08 or 0.23 */
  vatRate: 0.08 | 0.23;
  /** Optional conditional visibility rule (Tally-style logic) */
  showIf?: PipelineCondition | null;
  /** Optional binding to A4 PDF offer investor/notes header */
  pdfBinding?: PipelinePdfBinding;
}

export interface PipelineStep {
  id: string;
  title: string;
  subtitle?: string;
  showIf?: PipelineCondition | null;
  fields: PipelineField[];
}

export interface PipelineCompanyBranding {
  brandName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  warrantyText: string;
  quotePrefix: string;
  validityDays: number;
  accentColor: string;
  logoDataUrl?: string;
  footerDisclaimer?: string;
}

export interface PipelineConfiguratorSchema {
  version: 1;
  branding: PipelineCompanyBranding;
  /** Legacy visual offer design (bridged seamlessly to offerStyle) */
  design?: ConfiguratorOfferDesign;
  /** Full canonical CalcuPDF OfferStyle (stamp, watermark, signature, logo, palettes, sections) */
  offerStyle?: OfferStyle;
  /** Optional permanent company header/text overrides */
  offerOverrides?: ConfiguratorOfferOverrides;
  /** Strictly false for security: only Admin may modify prices in /admin */
  advisorCanEditPrices: false;
  /** Maximum percentage discount an advisor is allowed to apply (0 = disabled) */
  maxAdvisorDiscountPercent: number;
  defaultPricingView: "pelny" | "tylko_suma";
  steps: PipelineStep[];
}

export type PipelineAnswerValue = string | number | boolean | string[];
export type PipelineAnswers = Record<string, PipelineAnswerValue>;

export interface PipelineLineItem {
  id: string;
  fieldId: string;
  category: string;
  label: string;
  details: string;
  calculationDetails: string;
  netPrice: number;
  vatRate: 0.08 | 0.23;
  vatAmount: number;
  grossPrice: number;
}

export interface PipelineEstimateResult {
  items: PipelineLineItem[];
  totalNet: number;
  totalVat: number;
  vatAmount8: number;
  vatAmount23: number;
  totalGross: number;
  appliedDiscountPercent: number;
  discountNet: number;
  discountGross: number;
  grossInWords: string;
  expiryDate: string;
  boundClient: {
    clientName: string;
    clientPhone: string;
    clientEmail: string;
    clientLocation: string;
    notes: string;
  };
}

export type PipelineTemplateId =
  | "domy_modulowe"
  | "fotowoltaika"
  | "wykonczenie"
  | "pusty";

export function isPipelineConditionMet(
  condition: PipelineCondition | null | undefined,
  answers: PipelineAnswers
): boolean {
  if (!condition || !condition.fieldId) return true;
  const raw = answers[condition.fieldId];
  const target = condition.value;

  switch (condition.operator) {
    case "eq":
      if (typeof target === "boolean") return Boolean(raw) === target;
      if (typeof target === "number") return Number(raw) === target;
      return String(raw ?? "") === String(target ?? "");
    case "neq":
      if (typeof target === "boolean") return Boolean(raw) !== target;
      if (typeof target === "number") return Number(raw) !== target;
      return String(raw ?? "") !== String(target ?? "");
    case "gt":
      return Number(raw ?? 0) > Number(target ?? 0);
    case "gte":
      return Number(raw ?? 0) >= Number(target ?? 0);
    case "lt":
      return Number(raw ?? 0) < Number(target ?? 0);
    case "includes":
      if (Array.isArray(raw)) {
        return raw.map(String).includes(String(target ?? ""));
      }
      return String(raw ?? "").toLowerCase().includes(String(target ?? "").toLowerCase());
    default:
      return true;
  }
}

export function createInitialPipelineAnswers(schema: PipelineConfiguratorSchema): PipelineAnswers {
  const answers: PipelineAnswers = {};
  for (const step of schema.steps) {
    for (const field of step.fields) {
      if (field.defaultValue !== undefined) {
        answers[field.id] = Array.isArray(field.defaultValue)
          ? [...field.defaultValue]
          : field.defaultValue;
      } else if (field.type === "single_choice") {
        answers[field.id] = field.options?.[0]?.value ?? "";
      } else if (field.type === "multi_choice") {
        answers[field.id] = [];
      } else if (field.type === "number_slider") {
        answers[field.id] = field.min ?? 0;
      } else if (field.type === "yes_no") {
        answers[field.id] = false;
      } else {
        answers[field.id] = "";
      }
    }
  }
  return answers;
}

export function getVisiblePipelineSteps(
  schema: PipelineConfiguratorSchema,
  answers: PipelineAnswers
): PipelineStep[] {
  return schema.steps.filter((step) => isPipelineConditionMet(step.showIf, answers));
}

export function getVisibleFieldsForStep(
  step: PipelineStep,
  answers: PipelineAnswers
): PipelineField[] {
  return step.fields.filter((field) => isPipelineConditionMet(field.showIf, answers));
}

export function calculatePipelineEstimate(
  schema: PipelineConfiguratorSchema,
  answers: PipelineAnswers,
  options?: {
    quoteDate?: string;
    advisorDiscountPercent?: number;
    vatOverrides?: Record<string, 0.08 | 0.23>;
    manualItems?: PipelineManualOfferItem[];
  }
): PipelineEstimateResult {
  const rawItems: Array<{
    id: string;
    fieldId: string;
    category: string;
    label: string;
    details: string;
    calculationDetails: string;
    netPrice: number;
    vatRate: 0.08 | 0.23;
  }> = [];

  const boundClient = {
    clientName: "",
    clientPhone: "",
    clientEmail: "",
    clientLocation: "",
    notes: "",
  };

  const netByFieldId = new Map<string, number>();

  const getNum = (fieldId?: string): number => {
    if (!fieldId) return 0;
    const val = Number(answers[fieldId]);
    return Number.isFinite(val) ? Math.max(0, val) : 0;
  };

  const visibleSteps = getVisiblePipelineSteps(schema, answers);

  for (const step of visibleSteps) {
    const visibleFields = getVisibleFieldsForStep(step, answers);
    for (const field of visibleFields) {
      const val = answers[field.id];

      // Capture PDF header bindings
      if (field.pdfBinding && field.pdfBinding !== "none" && typeof val === "string") {
        const trimmed = val.trim();
        if (trimmed) {
          if (field.pdfBinding === "notes") {
            boundClient.notes = boundClient.notes
              ? `${boundClient.notes}\n${trimmed}`
              : trimmed;
          } else {
            boundClient[field.pdfBinding] = trimmed;
          }
        }
      }

      if (field.pricingMode === "none") continue;

      const vatRate: 0.08 | 0.23 =
        options?.vatOverrides?.[field.id] ?? (field.vatRate === 0.08 ? 0.08 : 0.23);
      const category = field.category?.trim() || step.title;

      // 1. Single Choice
      if (field.type === "single_choice") {
        const opt = field.options?.find((o) => o.value === String(val ?? ""));
        if (!opt) continue;

        if (field.pricingMode === "fixed") {
          if (opt.price === 0) continue;
          rawItems.push({
            id: field.id,
            fieldId: field.id,
            category,
            label: field.label,
            details: opt.description ? `${opt.label} - ${opt.description}` : opt.label,
            calculationDetails: "Pakiet ryczaltowy",
            netPrice: opt.price,
            vatRate,
          });
          netByFieldId.set(field.id, opt.price);
        } else if (field.pricingMode === "per_ref_field") {
          const refQty = getNum(field.refFieldId);
          const net = Math.round(opt.price * refQty);
          if (net === 0) continue;
          rawItems.push({
            id: field.id,
            fieldId: field.id,
            category,
            label: `${field.label} (${opt.label})`,
            details: opt.description || `${refQty} ${field.unit || "j."}`,
            calculationDetails: `${refQty} ${field.unit || "m2"} x ${opt.price.toLocaleString("pl-PL")} zl`,
            netPrice: net,
            vatRate,
          });
          netByFieldId.set(field.id, net);
        } else if (field.pricingMode === "per_sum_fields") {
          const ids = field.refFieldIds?.length
            ? field.refFieldIds
            : field.refFieldId
              ? [field.refFieldId]
              : [];
          const sumQty = ids.reduce((s, id) => s + getNum(id), 0);
          const net = Math.round(opt.price * sumQty);
          if (net === 0) continue;
          rawItems.push({
            id: field.id,
            fieldId: field.id,
            category,
            label: `${field.label} (${opt.label})`,
            details: opt.description || `Powierzchnia laczna: ${sumQty} ${field.unit || "m2"}`,
            calculationDetails: `${sumQty} ${field.unit || "m2"} x ${opt.price.toLocaleString("pl-PL")} zl`,
            netPrice: net,
            vatRate,
          });
          netByFieldId.set(field.id, net);
        } else if (field.pricingMode === "multiplier_on_base") {
          const baseNet = field.refFieldId ? netByFieldId.get(field.refFieldId) ?? 0 : 0;
          const factor = Number(opt.price) || 1;
          const delta = Math.round(baseNet * (factor - 1));
          if (delta === 0) continue;
          rawItems.push({
            id: field.id,
            fieldId: field.id,
            category,
            label: `${field.label}: ${opt.label}`,
            details: opt.description || `Mnoznik konstrukcji x${factor}`,
            calculationDetails: `Korekta bazowa (x${factor})`,
            netPrice: delta,
            vatRate,
          });
          netByFieldId.set(field.id, delta);
        }
      }

      // 2. Multi Choice
      if (field.type === "multi_choice") {
        const selected = Array.isArray(val) ? val.map(String) : [];
        for (const opt of field.options || []) {
          if (!selected.includes(opt.value)) continue;
          let net = opt.price;
          let calc = "Dodatek ryczaltowy";
          if (field.pricingMode === "per_ref_field") {
            const refQty = getNum(field.refFieldId);
            net = Math.round(opt.price * refQty);
            calc = `${refQty} ${field.unit || "m2"} x ${opt.price.toLocaleString("pl-PL")} zl`;
          } else if (field.pricingMode === "per_sum_fields") {
            const sumQty = (field.refFieldIds || []).reduce((s, id) => s + getNum(id), 0);
            net = Math.round(opt.price * sumQty);
            calc = `${sumQty} ${field.unit || "m2"} x ${opt.price.toLocaleString("pl-PL")} zl`;
          }
          if (net === 0) continue;
          const itemId = `${field.id}__${opt.value}`;
          const itemVat: 0.08 | 0.23 = options?.vatOverrides?.[itemId] ?? vatRate;
          rawItems.push({
            id: itemId,
            fieldId: field.id,
            category,
            label: opt.label,
            details: opt.description || field.label,
            calculationDetails: calc,
            netPrice: net,
            vatRate: itemVat,
          });
        }
      }

      // 3. Number / Slider
      if (field.type === "number_slider") {
        const qty = Math.max(0, Number(val) || 0);
        const unitPrice = Number(field.unitPrice) || 0;
        if (qty <= 0 || unitPrice === 0) continue;
        const net = Math.round(qty * unitPrice);
        rawItems.push({
          id: field.id,
          fieldId: field.id,
          category,
          label: field.label,
          details: field.description || `${qty} ${field.unit || "szt."}`,
          calculationDetails: `${qty} ${field.unit || "szt."} x ${unitPrice.toLocaleString("pl-PL")} zl`,
          netPrice: net,
          vatRate,
        });
        netByFieldId.set(field.id, net);
      }

      // 4. Yes / No toggle
      if (field.type === "yes_no" && val === true) {
        const unitPrice = Number(field.unitPrice) || 0;
        let net = unitPrice;
        let calc = "Opcja wybrana";
        if (field.pricingMode === "per_ref_field") {
          const refQty = getNum(field.refFieldId);
          net = Math.round(unitPrice * refQty);
          calc = `${refQty} ${field.unit || "m2"} x ${unitPrice.toLocaleString("pl-PL")} zl`;
        } else if (field.pricingMode === "per_sum_fields") {
          const sumQty = (field.refFieldIds || []).reduce((s, id) => s + getNum(id), 0);
          net = Math.round(unitPrice * sumQty);
          calc = `${sumQty} ${field.unit || "m2"} x ${unitPrice.toLocaleString("pl-PL")} zl`;
        }
        if (net !== 0) {
          rawItems.push({
            id: field.id,
            fieldId: field.id,
            category,
            label: field.label,
            details: field.description || "Pakiet opcjonalny",
            calculationDetails: calc,
            netPrice: net,
            vatRate,
          });
          netByFieldId.set(field.id, net);
        }
      }
    }
  }

  // Optional manual ad-hoc items added by the advisor for this specific offer
  if (Array.isArray(options?.manualItems) && options.manualItems.length > 0) {
    for (const item of options.manualItems) {
      if (!item || !item.id || !item.label.trim()) continue;
      const qty = Number(item.quantity);
      const unitNet = Number(item.unitNetPrice);
      const computedNet =
        Number.isFinite(qty) && qty > 0 && Number.isFinite(unitNet) && unitNet > 0
          ? Math.round(qty * unitNet)
          : Math.round(Number(item.netPrice) || 0);
      if (computedNet === 0) continue;
      const calcText =
        Number.isFinite(qty) && qty > 0 && Number.isFinite(unitNet) && unitNet > 0
          ? `${qty} ${item.unit?.trim() || "szt."} x ${unitNet.toLocaleString("pl-PL")} zl`
          : "Pozycja dodana recznie";
      rawItems.push({
        id: item.id,
        fieldId: item.id,
        category: "Pozycje indywidualne",
        label: item.label.trim(),
        details: item.details?.trim() || "",
        calculationDetails: calcText,
        netPrice: computedNet,
        vatRate:
          options?.vatOverrides?.[item.id] ?? (item.vatRate === 0.08 ? 0.08 : 0.23),
      });
    }
  }

  // Enforce Admin-configured max advisor discount cap (0 = discounts completely blocked)
  const maxPct = Math.max(0, Math.min(50, Number(schema.maxAdvisorDiscountPercent) || 0));
  const requestedPct = Math.max(0, Number(options?.advisorDiscountPercent) || 0);
  const appliedDiscountPercent = Math.min(maxPct, requestedPct);

  const subtotalNet = rawItems.reduce((s, i) => s + i.netPrice, 0);
  let discountNet = 0;
  if (appliedDiscountPercent > 0 && subtotalNet > 0) {
    discountNet = -Math.round(subtotalNet * (appliedDiscountPercent / 100));
    rawItems.push({
      id: "advisor_discount",
      fieldId: "advisor_discount",
      category: "Rabaty",
      label: `Rabat handlowy (-${appliedDiscountPercent}%)`,
      details: "Upust w granicach limitu ustalonego przez Administratora",
      calculationDetails: `-${appliedDiscountPercent}% od wartosci netto`,
      netPrice: discountNet,
      vatRate: 0.23,
    });
  }

  const items: PipelineLineItem[] = rawItems.map((raw) => {
    const vatAmount = Math.round(raw.netPrice * raw.vatRate);
    return {
      ...raw,
      vatAmount,
      grossPrice: raw.netPrice + vatAmount,
    };
  });

  const totalNet = items.reduce((s, i) => s + i.netPrice, 0);
  const vatAmount8 = items.reduce(
    (s, i) => (Math.abs(i.vatRate - 0.08) < 0.01 ? s + i.vatAmount : s),
    0
  );
  const vatAmount23 = items.reduce(
    (s, i) => (Math.abs(i.vatRate - 0.23) < 0.01 ? s + i.vatAmount : s),
    0
  );
  const totalVat = vatAmount8 + vatAmount23;
  const totalGross = totalNet + totalVat;
  const discountGross = items
    .filter((i) => i.id === "advisor_discount")
    .reduce((s, i) => s + i.grossPrice, 0);

  return {
    items,
    totalNet,
    totalVat,
    vatAmount8,
    vatAmount23,
    totalGross,
    appliedDiscountPercent,
    discountNet,
    discountGross,
    grossInWords: kwotaSlowniePl(totalGross),
    expiryDate: computeOfferExpiryDate(options?.quoteDate, schema.branding.validityDays || 30),
    boundClient,
  };
}

export function sanitizePipelineSchema(raw: unknown): PipelineConfiguratorSchema {
  const fallback = createPipelineTemplate("pusty");
  if (!raw || typeof raw !== "object") return fallback;
  const src = raw as Partial<PipelineConfiguratorSchema>;
  const brandingSrc = (src.branding || {}) as Partial<PipelineCompanyBranding>;

  const branding: PipelineCompanyBranding = {
    brandName: String(brandingSrc.brandName || fallback.branding.brandName).trim().slice(0, 120),
    tagline: String(brandingSrc.tagline || "").trim().slice(0, 140),
    address: String(brandingSrc.address || "").trim().slice(0, 180),
    phone: String(brandingSrc.phone || "").trim().slice(0, 80),
    email: String(brandingSrc.email || "").trim().slice(0, 120),
    warrantyText: String(brandingSrc.warrantyText || "").trim().slice(0, 160),
    quotePrefix: String(brandingSrc.quotePrefix || "OF").trim().slice(0, 16) || "OF",
    validityDays: Math.max(1, Math.min(365, Math.round(Number(brandingSrc.validityDays) || 30))),
    accentColor:
      typeof brandingSrc.accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(brandingSrc.accentColor)
        ? brandingSrc.accentColor
        : "#E98636",
    logoDataUrl:
      typeof brandingSrc.logoDataUrl === "string" &&
      (brandingSrc.logoDataUrl.startsWith("data:image/") ||
        brandingSrc.logoDataUrl.startsWith("https://"))
        ? brandingSrc.logoDataUrl.slice(0, 260_000)
        : "",
    footerDisclaimer: String(
      brandingSrc.footerDisclaimer ||
        "Oferta ma charakter informacyjny i nie stanowi oferty w rozumieniu art. 66 par. 1 KC."
    )
      .trim()
      .slice(0, 260),
  };

  const steps: PipelineStep[] = Array.isArray(src.steps)
    ? src.steps
        .filter((st): st is PipelineStep => Boolean(st && typeof st === "object"))
        .slice(0, 20)
        .map((st, sIdx) => ({
          id: String(st.id || `step_${sIdx + 1}`),
          title: String(st.title || `Etap ${sIdx + 1}`).trim().slice(0, 100),
          subtitle: st.subtitle ? String(st.subtitle).trim().slice(0, 180) : "",
          showIf: st.showIf && st.showIf.fieldId ? st.showIf : null,
          fields: Array.isArray(st.fields)
            ? st.fields
                .filter((f): f is PipelineField => Boolean(f && typeof f === "object"))
                .slice(0, 24)
                .map((f, fIdx) => ({
                  id: String(f.id || `field_${sIdx + 1}_${fIdx + 1}`),
                  type: (
                    [
                      "single_choice",
                      "multi_choice",
                      "number_slider",
                      "yes_no",
                      "text",
                      "textarea",
                    ] as const
                  ).includes(f.type)
                    ? f.type
                    : "single_choice",
                  label: String(f.label || `Pytanie ${fIdx + 1}`).trim().slice(0, 140),
                  description: f.description ? String(f.description).trim().slice(0, 240) : "",
                  placeholder: f.placeholder ? String(f.placeholder).trim().slice(0, 120) : "",
                  required: Boolean(f.required),
                  unit: f.unit ? String(f.unit).trim().slice(0, 16) : "",
                  min: Number.isFinite(Number(f.min)) ? Number(f.min) : 0,
                  max: Number.isFinite(Number(f.max)) ? Number(f.max) : 250,
                  step: Number.isFinite(Number(f.step)) && Number(f.step) > 0 ? Number(f.step) : 1,
                  defaultValue: f.defaultValue,
                  options: Array.isArray(f.options)
                    ? f.options.slice(0, 20).map((o, oIdx) => ({
                        id: String(o.id || `opt_${oIdx + 1}`),
                        value: String(o.value || `opt_${oIdx + 1}`),
                        label: String(o.label || `Opcja ${oIdx + 1}`).trim().slice(0, 120),
                        description: o.description ? String(o.description).trim().slice(0, 200) : "",
                        price: Number.isFinite(Number(o.price)) ? Number(o.price) : 0,
                        badge: o.badge ? String(o.badge).trim().slice(0, 32) : "",
                      }))
                    : [],
                  pricingMode: (
                    [
                      "none",
                      "fixed",
                      "per_unit",
                      "per_ref_field",
                      "per_sum_fields",
                      "multiplier_on_base",
                    ] as const
                  ).includes(f.pricingMode)
                    ? f.pricingMode
                    : "none",
                  unitPrice: Number.isFinite(Number(f.unitPrice)) ? Number(f.unitPrice) : 0,
                  refFieldId: f.refFieldId ? String(f.refFieldId) : "",
                  refFieldIds: Array.isArray(f.refFieldIds) ? f.refFieldIds.map(String) : [],
                  category: f.category ? String(f.category).trim().slice(0, 80) : "",
                  vatRate: f.vatRate === 0.08 ? 0.08 : 0.23,
                  showIf: f.showIf && f.showIf.fieldId ? f.showIf : null,
                  pdfBinding: f.pdfBinding || "none",
                }))
            : [],
        }))
    : fallback.steps;

  const sanitizedDesign = sanitizeOfferDesign(src.design, {
    ...DEFAULT_OFFER_DESIGN,
    accentColor: branding.accentColor,
    documentBadge: "OFERTA HANDLOWA",
  });

  const resolvedOfferStyle = mergeConfiguratorOfferStyle({
    companyStyle: src.offerStyle,
    legacyDesign: sanitizedDesign,
    fallbackLogoUrl: branding.logoDataUrl || null,
    defaultWatermarkText: branding.brandName.slice(0, 24).toUpperCase() || "OFERTA",
  });

  const sanitizedOverrides = src.offerOverrides
    ? sanitizeOfferOverrides(src.offerOverrides)
    : undefined;

  return {
    version: 1,
    branding,
    design: sanitizedDesign,
    offerStyle: resolvedOfferStyle,
    ...(sanitizedOverrides && Object.keys(sanitizedOverrides).length > 0
      ? { offerOverrides: sanitizedOverrides }
      : {}),
    advisorCanEditPrices: false,
    maxAdvisorDiscountPercent: Math.max(
      0,
      Math.min(50, Number(src.maxAdvisorDiscountPercent) || 0)
    ),
    defaultPricingView: src.defaultPricingView === "tylko_suma" ? "tylko_suma" : "pelny",
    steps: steps.length > 0 ? steps : fallback.steps,
  };
}

export function createPipelineTemplate(templateId: PipelineTemplateId): PipelineConfiguratorSchema {
  if (templateId === "domy_modulowe") {
    return {
      version: 1,
      branding: {
        brandName: "DOMY MODULOWE PRO",
        tagline: "Szybki Pipeline Wycen B2B",
        address: "ul. Przykladowa 10, Warszawa",
        phone: "+48 500 000 000",
        email: "biuro@firma.pl",
        warrantyText: "240 miesiecy gwarancji na szkielet konstrukcyjny",
        quotePrefix: "MOD",
        validityDays: 30,
        accentColor: "#E98636",
        footerDisclaimer:
          "Oferta ma charakter informacyjny i nie stanowi oferty w rozumieniu art. 66 par. 1 KC.",
      },
      advisorCanEditPrices: false,
      maxAdvisorDiscountPercent: 5,
      defaultPricingView: "pelny",
      steps: [
        {
          id: "step_client",
          title: "1. Dane Inwestora",
          subtitle: "Podstawowe informacje trafia automatycznie do naglowka PDF.",
          fields: [
            {
              id: "client_name",
              type: "text",
              label: "Imie i nazwisko / Firma Inwestora",
              placeholder: "np. Jan Kowalski",
              pricingMode: "none",
              vatRate: 0.23,
              pdfBinding: "clientName",
            },
            {
              id: "client_phone",
              type: "text",
              label: "Telefon kontaktowy",
              placeholder: "+48 600 000 000",
              pricingMode: "none",
              vatRate: 0.23,
              pdfBinding: "clientPhone",
            },
            {
              id: "client_location",
              type: "text",
              label: "Miejscowosc inwestycji",
              placeholder: "np. Piaseczno",
              pricingMode: "none",
              vatRate: 0.23,
              pdfBinding: "clientLocation",
            },
          ],
        },
        {
          id: "step_house",
          title: "2. Metraz i Standard",
          subtitle: "Wybierz powierzchnie zabudowy, standard oraz kondygnacje.",
          fields: [
            {
              id: "house_area",
              type: "number_slider",
              label: "Powierzchnia zabudowy",
              unit: "m2",
              min: 20,
              max: 200,
              step: 5,
              defaultValue: 55,
              pricingMode: "none",
              vatRate: 0.23,
            },
            {
              id: "standard",
              type: "single_choice",
              label: "Standard wykonania budynku",
              pricingMode: "per_ref_field",
              refFieldId: "house_area",
              unit: "m2",
              category: "Konstrukcja",
              vatRate: 0.23,
              defaultValue: "pod_klucz",
              options: [
                {
                  id: "opt_pk",
                  value: "pod_klucz",
                  label: "Pod Klucz",
                  description: "Gotowy do zamieszkania ze stolarka i instalacjami.",
                  price: 3150,
                  badge: "Bestseller",
                },
                {
                  id: "opt_dew",
                  value: "deweloperski",
                  label: "Stan Deweloperski",
                  description: "Zamknieta konstrukcja pod wlasne wykonczenie.",
                  price: 2650,
                },
              ],
            },
            {
              id: "storey",
              type: "single_choice",
              label: "Uklad kondygnacji",
              pricingMode: "multiplier_on_base",
              refFieldId: "standard",
              category: "Konstrukcja",
              vatRate: 0.23,
              defaultValue: "parter",
              options: [
                { id: "st_1", value: "parter", label: "Parter (x1.0)", price: 1 },
                { id: "st_2", value: "poddasze", label: "Poddasze uzytkowe (x1.5)", price: 1.5 },
                { id: "st_3", value: "pietro", label: "Pelne pietro (x2.0)", price: 2 },
              ],
            },
          ],
        },
        {
          id: "step_extras",
          title: "3. Fundament, Ogrzewanie i Dodatki",
          subtitle: "Pytania warunkowe pojawiaja sie po zaznaczeniu opcji.",
          fields: [
            {
              id: "terrace_area",
              type: "number_slider",
              label: "Taras drewniany zadaszony",
              unit: "m2",
              min: 0,
              max: 60,
              step: 2,
              defaultValue: 0,
              pricingMode: "per_unit",
              unitPrice: 1500,
              category: "Tarasy",
              vatRate: 0.23,
            },
            {
              id: "foundation",
              type: "single_choice",
              label: "Posadowienie i fundament (dom + taras)",
              pricingMode: "per_sum_fields",
              refFieldIds: ["house_area", "terrace_area"],
              unit: "m2",
              category: "Fundament",
              vatRate: 0.23,
              defaultValue: "slupy",
              options: [
                { id: "f1", value: "slupy", label: "Slupy / geowkrety", price: 350 },
                { id: "f2", value: "lawy", label: "Lawy zelbetowe", price: 600 },
                { id: "f3", value: "plyta", label: "Plyta ocieplona XPS", price: 750 },
                { id: "f4", value: "brak", label: "Po stronie Inwestora", price: 0 },
              ],
            },
            {
              id: "underfloor_on",
              type: "yes_no",
              label: "Czy doliczyc ogrzewanie podlogowe?",
              description: "Folie grzewcze WiFi z termostatami (187 zl/m2).",
              pricingMode: "per_ref_field",
              refFieldId: "house_area",
              unit: "m2",
              unitPrice: 187,
              category: "Ogrzewanie",
              vatRate: 0.23,
              defaultValue: true,
            },
            {
              id: "extra_packs",
              type: "multi_choice",
              label: "Pakiety wyposazenia dodatkowego",
              pricingMode: "fixed",
              category: "Wyposazenie",
              vatRate: 0.23,
              options: [
                { id: "e1", value: "lazienka", label: "Lazienka Podstawowa", price: 14000 },
                { id: "e2", value: "kuchnia", label: "Zabudowa kuchenna AGD", price: 15000 },
                { id: "e3", value: "kominek", label: "Kominek Koza + komin", price: 9500 },
              ],
            },
          ],
        },
        {
          id: "step_transport",
          title: "4. Transport i Uwagi",
          subtitle: "Odleglosc w km wyswietli sie tylko dla transportu fabrycznego.",
          fields: [
            {
              id: "transport_mode",
              type: "single_choice",
              label: "Sposob dostawy",
              pricingMode: "none",
              vatRate: 0.23,
              defaultValue: "fabryczny",
              options: [
                { id: "t1", value: "fabryczny", label: "Transport fabryczny CARGO", price: 0 },
                { id: "t2", value: "wlasny", label: "Odbior wlasny z placu", price: 0 },
              ],
            },
            {
              id: "transport_km",
              type: "number_slider",
              label: "Odleglosc od fabryki",
              unit: "km",
              min: 0,
              max: 800,
              step: 10,
              defaultValue: 100,
              pricingMode: "per_unit",
              unitPrice: 50,
              category: "Logistyka",
              vatRate: 0.23,
              showIf: { fieldId: "transport_mode", operator: "eq", value: "fabryczny" },
            },
            {
              id: "offer_notes",
              type: "textarea",
              label: "Uwagi i ustalenia dla klienta",
              placeholder: "Np. termin realizacji 90 dni...",
              pricingMode: "none",
              vatRate: 0.23,
              pdfBinding: "notes",
            },
          ],
        },
      ],
    };
  }

  if (templateId === "fotowoltaika") {
    return {
      version: 1,
      branding: {
        brandName: "SOLAR PRO ENERGY",
        tagline: "Fotowoltaika, Magazyny Energii i Pompy Ciepla",
        address: "Warszawa / cala Polska",
        phone: "+48 500 100 200",
        email: "oferty@solarpro.pl",
        warrantyText: "25 lat gwarancji na uzysk mocy modulow",
        quotePrefix: "PV",
        validityDays: 14,
        accentColor: "#1F4E4A",
      },
      advisorCanEditPrices: false,
      maxAdvisorDiscountPercent: 5,
      defaultPricingView: "pelny",
      steps: [
        {
          id: "pv_client",
          title: "1. Dane Klienta",
          fields: [
            {
              id: "client_name",
              type: "text",
              label: "Imie i nazwisko / Firma",
              pricingMode: "none",
              vatRate: 0.08,
              pdfBinding: "clientName",
            },
            {
              id: "client_location",
              type: "text",
              label: "Lokalizacja montazu",
              pricingMode: "none",
              vatRate: 0.08,
              pdfBinding: "clientLocation",
            },
          ],
        },
        {
          id: "pv_system",
          title: "2. Moc instalacji i Magazyn",
          fields: [
            {
              id: "pv_kwp",
              type: "number_slider",
              label: "Moc instalacji PV",
              unit: "kWp",
              min: 3,
              max: 50,
              step: 1,
              defaultValue: 10,
              pricingMode: "per_unit",
              unitPrice: 3600,
              category: "Instalacja PV",
              vatRate: 0.08,
            },
            {
              id: "battery_on",
              type: "yes_no",
              label: "Dodac magazyn energii?",
              pricingMode: "none",
              vatRate: 0.08,
              defaultValue: true,
            },
            {
              id: "battery_pack",
              type: "single_choice",
              label: "Pojemnosc magazynu energii",
              pricingMode: "fixed",
              category: "Magazyn Energii",
              vatRate: 0.08,
              defaultValue: "10kwh",
              showIf: { fieldId: "battery_on", operator: "eq", value: true },
              options: [
                { id: "b1", value: "5kwh", label: "Magazyn 5 kWh LFP", price: 11500 },
                { id: "b2", value: "10kwh", label: "Magazyn 10 kWh LFP", price: 18900, badge: "Popularny" },
                { id: "b3", value: "15kwh", label: "Magazyn 15 kWh LFP", price: 25500 },
              ],
            },
          ],
        },
      ],
    };
  }

  if (templateId === "wykonczenie") {
    return {
      version: 1,
      branding: {
        brandName: "STUDIO WNETRZ POD KLUCZ",
        tagline: "Kompleksowe Wykonczenia Mieszkan i Domow",
        address: "Warszawa",
        phone: "+48 500 200 300",
        email: "wyceny@studiownetrz.pl",
        warrantyText: "36 miesiecy gwarancji na prace wykonczeniowe",
        quotePrefix: "WYK",
        validityDays: 21,
        accentColor: "#A94D0E",
      },
      advisorCanEditPrices: false,
      maxAdvisorDiscountPercent: 5,
      defaultPricingView: "pelny",
      steps: [
        {
          id: "w_client",
          title: "1. Klient i Nieruchomosc",
          fields: [
            {
              id: "client_name",
              type: "text",
              label: "Klient",
              pricingMode: "none",
              vatRate: 0.08,
              pdfBinding: "clientName",
            },
            {
              id: "area_m2",
              type: "number_slider",
              label: "Metraz lokalu",
              unit: "m2",
              min: 20,
              max: 250,
              step: 1,
              defaultValue: 60,
              pricingMode: "none",
              vatRate: 0.08,
            },
          ],
        },
        {
          id: "w_pack",
          title: "2. Pakiet i Dodatki",
          fields: [
            {
              id: "finish_pack",
              type: "single_choice",
              label: "Pakiet wykonczenia pod klucz",
              pricingMode: "per_ref_field",
              refFieldId: "area_m2",
              unit: "m2",
              category: "Wykonczenie",
              vatRate: 0.08,
              defaultValue: "comfort",
              options: [
                { id: "w1", value: "basic", label: "Pakiet Start", price: 1190 },
                { id: "w2", value: "comfort", label: "Pakiet Comfort", price: 1690, badge: "Najczestszy" },
                { id: "w3", value: "premium", label: "Pakiet Premium", price: 2390 },
              ],
            },
            {
              id: "w_extras",
              type: "multi_choice",
              label: "Prace dodatkowe",
              pricingMode: "fixed",
              category: "Dodatki",
              vatRate: 0.08,
              options: [
                { id: "we1", value: "klima", label: "Klimatyzacja z montazem", price: 5400 },
                { id: "we2", value: "projekt", label: "Projekt architekta + wizualizacje 3D", price: 4500 },
              ],
            },
          ],
        },
      ],
    };
  }

  return {
    version: 1,
    branding: {
      brandName: "TWOJA FIRMA",
      tagline: "Konfigurator Ofert B2B",
      address: "",
      phone: "",
      email: "",
      warrantyText: "",
      quotePrefix: "OF",
      validityDays: 30,
      accentColor: "#E98636",
      footerDisclaimer:
        "Oferta ma charakter informacyjny i nie stanowi oferty w rozumieniu art. 66 par. 1 KC.",
    },
    advisorCanEditPrices: false,
    maxAdvisorDiscountPercent: 0,
    defaultPricingView: "pelny",
    steps: [
      {
        id: "step_1",
        title: "1. Dane Klienta",
        fields: [
          {
            id: "client_name",
            type: "text",
            label: "Imie i nazwisko / Firma",
            placeholder: "np. Jan Kowalski",
            pricingMode: "none",
            vatRate: 0.23,
            pdfBinding: "clientName",
          },
        ],
      },
      {
        id: "step_2",
        title: "2. Wybor pakietu",
        fields: [
          {
            id: "main_package",
            type: "single_choice",
            label: "Wybierz wariant oferty",
            pricingMode: "fixed",
            category: "Pakiet glowny",
            vatRate: 0.23,
            defaultValue: "standard",
            options: [
              { id: "p1", value: "standard", label: "Wariant Standard", price: 5000 },
              { id: "p2", value: "pro", label: "Wariant Pro", price: 9500 },
            ],
          },
        ],
      },
    ],
  };
}
