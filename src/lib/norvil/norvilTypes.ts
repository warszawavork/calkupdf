import type { OfferStyle } from "@/types/offer";
import type { ConfiguratorOfferOverrides } from "../configuratorOfferAdapter";
import type { ConfiguratorOfferDesign } from "../offerDesignConfig";

export type ConstructionStandard = "pod_klucz" | "deweloperski";
export type InsulationType = "wt2021" | "rekreacyjny";
export type StoreyType = "parter" | "poddasze" | "pietro";
export type ArchitectPackage =
  | "letniskowy"
  | "mieszkalny_70"
  | "mieszkalny_120"
  | "premium"
  | "wlasny";
export type FoundationType = "slupy" | "lawy" | "plyta" | "brak";
export type BathroomPackage = "podstawowy" | "premium" | "brak";
export type TransportType = "fabryczny" | "odbior_wlasny";
export type FurniturePackage = "kuchnia" | "kuchnia_meble" | "meble" | "brak";
export type FireplaceOption = "koza" | "przygotowanie" | "brak";
export type RoofOption = "standard" | "mpzp";
export type PdfPageLayout = "1_strona" | "2_strony";
export type PdfPricingMode = "pelny" | "tylko_suma";

export interface NorvilCompanyData {
  brandName: string;
  tagline: string;
  warrantyText: string;
  showroomAddress: string;
  phone1: string;
  phone2: string;
  email: string;
  nip: string;
}

export interface NorvilCustomManualItem {
  id: string;
  label: string;
  details: string;
  calculationDetails?: string;
  quantity?: number;
  unit?: string;
  unitNetPrice?: number;
  netPrice: number;
  vatRate: 0.08 | 0.23;
}

export interface NorvilConfigurationState {
  // Step 1: Investor & Project Info
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  clientLocation: string;
  quoteNumber: string;
  quoteDate: string;
  offerValidityDays: number;

  // Step 2: Area & Construction
  houseArea: number;
  constructionStandard: ConstructionStandard;
  insulationType: InsulationType;
  storeyType: StoreyType;
  uploadedSketchUrl: string | null;
  uploadedSketchName: string | null;

  // Step 3: Architect & Permits
  architectPackage: ArchitectPackage;

  // Step 4: Heating & AC
  radiatorsCount: number;
  acCount: number;
  underfloorHeatingEnabled: boolean;
  underfloorHeatingArea: number;

  // Step 5: Foundation
  foundationType: FoundationType;

  // Step 6: Bathroom
  bathroomPackage: BathroomPackage;

  // Step 7: Terraces
  coveredTerraceArea: number;
  openTerraceArea: number;

  // Step 8: Transport
  transportType: TransportType;
  transportDistanceKm: number;
  transportTrucksCount: number;

  // Step 9: Additional options & discounts
  furniturePackage: FurniturePackage;
  fireplaceOption: FireplaceOption;
  roofOption: RoofOption;

  // Per-item VAT rates (0.08 or 0.23) keyed by CostLineItem.id
  itemVatRates: Record<string, number>;
  vatRate: 0.08 | 0.23;

  // Step 10: PDF layout, notes & custom agreements
  pdfPageLayout: PdfPageLayout;
  pdfPricingMode: PdfPricingMode;
  hiddenItemPriceIds: string[];
  excludedItemIds: string[];
  customPdfItems: NorvilCustomManualItem[];
  contactMethod: "whatsapp" | "email";
  notes: string;
  customAgreements: string[];

  // Discount layers
  customDiscountAmount: number;
  customDiscountLabel: string;
  specialDiscountAmount: number;
  specialDiscountLabel: string;
  finalOfferDiscountAmount: number;
  finalOfferDiscountLabel: string;
}

export interface NorvilCostLineItem {
  id: string;
  category: string;
  label: string;
  details: string;
  calculationDetails: string;
  netPrice: number;
  vatRate: number;
  vatAmount: number;
  grossPrice: number;
  included: boolean;
}

export interface NorvilCostCalculationResult {
  items: NorvilCostLineItem[];
  totalNet: number;
  totalVat: number;
  vatAmount8: number;
  vatAmount23: number;
  totalGross: number;
  pricePerM2Net: number;
  pricePerM2Gross: number;
  hasDiscount: boolean;
  totalDiscountNet: number;
  totalDiscountGross: number;
  totalNetBeforeDiscount: number;
  totalGrossBeforeDiscount: number;
  discountPercent: number;
}

export interface NorvilPricingRates {
  baseM2Price: {
    pod_klucz: number;
    deweloperski: number;
  };
  insulationM2Diff: {
    wt2021: number;
    rekreacyjny: number;
  };
  storeyMultiplier: {
    parter: number;
    poddasze: number;
    pietro: number;
  };
  architect: {
    letniskowy: number;
    mieszkalny_70: number;
    mieszkalny_120: number;
    premium: number;
    wlasny: number;
  };
  radiatorUnit: number;
  acUnit: number;
  underfloorHeatingM2: number;
  foundationM2Price: {
    slupy: number;
    lawy: number;
    plyta: number;
    brak: number;
  };
  bathroom: {
    podstawowy: number;
    premium: number;
    brak: number;
  };
  coveredTerraceM2Price: number;
  openTerraceM2Price: number;
  transportKmPerTruck: number;
  furniture: {
    kuchnia: number;
    kuchnia_meble: number;
    meble: number;
    brak: number;
  };
  fireplace: {
    koza: number;
    przygotowanie: number;
    brak: number;
  };
  roofMpzpM2Price: number;
  globalDiscountAmount: number;
}

export interface NorvilModelSpec {
  id: string;
  name: string;
  area: number;
  usableAreaPUM: number;
  modulesCount: number;
  dimensions: string;
  recommendedTrucks: number;
  badge?: string;
  description: string;
}

export interface NorvilBootstrapPayload {
  authorized: true;
  role: "norvil_company" | "owner_admin";
  /** Strictly true ONLY for Owner Admin - advisors cannot edit unit prices */
  canEditPricing: boolean;
  userEmail: string;
  companyData: NorvilCompanyData;
  houseModels: NorvilModelSpec[];
  defaultPricingRates: NorvilPricingRates;
  defaultItemVatRates: Record<string, number>;
  /** Legacy Admin-configured visual offer design for NORVIL */
  offerDesign: ConfiguratorOfferDesign;
  /** Full canonical CalcuPDF OfferStyle (stamp, watermark, signature, logo, palettes, sections) */
  offerStyle: OfferStyle;
  /** Optional permanent company text overrides saved by Admin */
  offerOverrides?: ConfiguratorOfferOverrides;
  logoDataUrl: string;
}

export interface NorvilSavedQuote {
  id: string;
  savedAt: string;
  quoteNumber: string;
  clientName: string;
  houseArea: number;
  totalGross: number;
  config: NorvilConfigurationState;
}
