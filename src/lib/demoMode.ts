/**
 * Unified DEMO Mode, Clean Empty Initializers, Demo-Marker Detection & Field Validation
 * for CalcuPDF Document Generators (Offer, Invoice, CMR, Protocol, Car Sale Contract).
 *
 * All DEMO identifiers are intentionally fictional / synthetic:
 * - RFC 2606 `.invalid` email domain
 * - Clearly marked placeholder names, addresses, and account numbers
 */

import {
  DEFAULT_OFFER_DATA,
  OfferData,
} from "@/types/offer";
import {
  INVOICE_SUBTYPE_META,
  InvoiceData,
  InvoiceSubtypeId,
  VAT_EXEMPT_PRESETS,
} from "@/types/invoice";
import { addDaysIso } from "@/lib/invoiceMath";
import { DEMO_PERSON_BUYER, DEMO_PERSON_SELLER } from "@/lib/demoData";

export type GeneratorDemoKind =
  | "offer"
  | "invoice"
  | "cmr"
  | "protocol"
  | "car-contract";

export interface ValidationIssue {
  fieldId: string;
  stepKey?: "s1" | "s2" | "s3" | "s4" | "s5";
  label: string;
  message: string;
}

export interface ValidationRuleCheck {
  fieldId: string;
  stepKey?: "s1" | "s2" | "s3" | "s4" | "s5";
  label: string;
  valid: boolean;
  message: string;
}

export interface GeneratorValidationResult {
  isValid: boolean;
  completedRequired: number;
  totalRequired: number;
  progressPercent: number;
  issues: ValidationIssue[];
}

export function evaluateGeneratorValidation(
  checks: readonly ValidationRuleCheck[]
): GeneratorValidationResult {
  const totalRequired = checks.length;
  const issues: ValidationIssue[] = [];
  let completedRequired = 0;

  for (const rule of checks) {
    if (rule.valid) {
      completedRequired += 1;
    } else {
      issues.push({
        fieldId: rule.fieldId,
        stepKey: rule.stepKey,
        label: rule.label,
        message: rule.message,
      });
    }
  }

  const progressPercent =
    totalRequired === 0
      ? 100
      : Math.round((completedRequired / totalRequired) * 100);

  return {
    isValid: issues.length === 0,
    completedRequired,
    totalRequired,
    progressPercent,
    issues,
  };
}

const KNOWN_DEMO_FRAGMENTS = [
  "dane przykładowe",
  "dane przykladowe",
  "example.invalid",
  "twoja firma sp. z o.o.",
  "klient biznesowy sp. z o.o.",
  "ul. przykładowa 12",
  "ul. przykladowa 12",
  "ul. przykładowa 10",
  "ul. przykladowa 10",
  "pl 00 0000 0000 0000 0000 0000 0000",
  "111-111-11-11",
  "euro logistics gmbh",
  "trans-expert sp. z o.o.",
  "studio remontowe demo",
  "nordic meble demo",
];

/**
 * Checks whether a document still contains recognizable synthetic DEMO markers
 * so users are protected against accidentally exporting sample data as a real document.
 */
export function detectDemoDataMarkers(values: readonly (string | undefined | null)[]): string[] {
  const matched: string[] = [];
  const joined = values
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join(" \n ")
    .toLowerCase();

  if (!joined) return matched;

  for (const marker of KNOWN_DEMO_FRAGMENTS) {
    if (joined.includes(marker)) {
      matched.push(marker);
    }
  }
  return matched;
}

/**
 * Focuses and smoothly scrolls to the first invalid form field if present in the DOM.
 */
export function focusValidationField(fieldId: string): boolean {
  if (typeof document === "undefined" || !fieldId) return false;
  const el = document.getElementById(fieldId);
  if (!el) return false;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  if ("focus" in el && typeof (el as HTMLElement).focus === "function") {
    window.setTimeout(() => {
      try {
        (el as HTMLElement).focus({ preventScroll: true });
      } catch {
        (el as HTMLElement).focus();
      }
    }, 180);
  }
  return true;
}

/* ============================================================================
 * 1. OFFER GENERATOR: EMPTY vs DEMO
 * ========================================================================== */

export function buildEmptyOfferData(todayIso: string): OfferData {
  const ym = todayIso.slice(0, 7).replace("-", "/");
  return {
    ...DEFAULT_OFFER_DATA,
    companyName: "",
    companyNip: "",
    companySubtitle: "",
    guaranteeLine: "",
    contactAddress: "",
    contactPhone: "",
    contactEmail: "",
    docNumber: `OF/${ym}/001`,
    issueDate: todayIso,
    validityText: "14 dni od daty wystawienia",
    clientName: "",
    clientNip: "",
    clientPhone: "",
    clientEmail: "",
    clientLocation: "",
    params: [],
    items: [
      {
        id: "item-1",
        title: "",
        description: "",
        quantity: 1,
        unit: "szt.",
        netPrice: 0,
        vatRate: 23,
      },
    ],
    notesText: "",
    issuerSignatureLabel: "Osoba sporządzająca ofertę",
    clientSignatureLabel: "Akceptacja klienta",
  };
}

export function buildDemoOfferData(todayIso: string): OfferData {
  const ym = todayIso.slice(0, 7).replace("-", "/");
  return {
    ...DEFAULT_OFFER_DATA,
    companyName: "STUDIO REMONTOWE DEMO SP. Z O.O.",
    companyNip: "000-000-00-00",
    companySubtitle: "Wykończenia wnętrz i realizacje pod klucz (DANE PRZYKŁADOWE)",
    guaranteeLine: "24 miesiące pisemnej gwarancji na wykonane prace",
    contactAddress: "ul. Przykładowa 12, 00-001 Warszawa",
    contactPhone: "+48 000 000 000",
    contactEmail: "oferty@example.invalid",
    docBadge: "OFERTA HANDLOWA (DEMO)",
    docNumber: `DEMO/${ym}/001`,
    issueDate: todayIso,
    validityText: "14 dni od daty wystawienia",
    clientName: "Anna Nowak (DANE PRZYKŁADOWE)",
    clientNip: "",
    clientPhone: "+48 000 000 001",
    clientEmail: "anna.nowak@example.invalid",
    clientLocation: "ul. Słoneczna 5, 30-001 Kraków",
    params: [
      { id: "p1", label: "Termin rozpoczęcia", value: "14 dni od akceptacji" },
      { id: "p2", label: "Czas realizacji", value: "10 dni roboczych" },
    ],
    items: [
      {
        id: "demo-1",
        title: "Przygotowanie podłoża i gruntowanie ścian",
        description: "Wyrównanie podłoża, grunt głęboko penetrujący i zabezpieczenie folią",
        quantity: 1,
        unit: "kpl.",
        netPrice: 1450,
        vatRate: 8,
      },
      {
        id: "demo-2",
        title: "Układanie płytek gresowych 60x60 cm",
        description: "Montaż na klej elastyczny C2TE S1, krzyżyki 2 mm i fugowanie",
        quantity: 28,
        unit: "m²",
        netPrice: 170,
        vatRate: 8,
      },
      {
        id: "demo-3",
        title: "Malowanie ścian i sufitów (2 warstwy)",
        description: "Farba lateksowa zmywalna, matowa - kolor biały",
        quantity: 64,
        unit: "m²",
        netPrice: 38,
        vatRate: 8,
      },
    ],
    notesText:
      "DANE PRZYKŁADOWE - dokument demonstracyjny CalcuPDF.\nZaliczka na materiały: 30% po akceptacji oferty.\nPozostałe rozliczenie po podpisaniu protokołu odbioru.",
    issuerSignatureLabel: "Jan Kowalski (DEMO)",
    clientSignatureLabel: "Akceptacja klienta",
  };
}

/* ============================================================================
 * 2. INVOICE GENERATOR: EMPTY vs DEMO
 * ========================================================================== */

export function buildEmptyInvoiceData(
  subtype: InvoiceSubtypeId,
  baseDate: string
): InvoiceData {
  const meta = INVOICE_SUBTYPE_META[subtype];
  const due = addDaysIso(baseDate, meta.defaultDueDays);
  const isExemptDoc = subtype === "receipt";

  return {
    subtype,
    docNumber: `${meta.prefix}/${baseDate.slice(0, 4)}/${baseDate.slice(5, 7)}/001`,
    customBadge: meta.badge,
    showPrices: meta.showPrices,
    issuePlace: "",
    issueDate: baseDate,
    saleDate: baseDate,
    dueDate: due,
    sellerName: "",
    sellerNip: "",
    sellerAddress: "",
    sellerPhone: "",
    sellerEmail: "",
    buyerName: "",
    buyerNip: "",
    buyerAddress: "",
    currency: "zł",
    discountPercent: 0,
    nbpExchangeRate: 4.3,
    nbpTableInfo: "",
    items: [
      {
        id: "1",
        name: "",
        description: "",
        qty: 1,
        unit: "szt.",
        netPrice: 0,
        vatRate: isExemptDoc ? "zw" : 23,
      },
    ],
    paymentMethod: "Przelew bankowy",
    paymentStatus: subtype === "receipt" ? "Zapłacono" : "Do zapłaty",
    paidAmount: 0,
    bankAccount: "",
    isVatExempt: isExemptDoc,
    vatExemptBasis: isExemptDoc ? VAT_EXEMPT_PRESETS[0].basis : "",
    splitPayment: false,
    cashAccounting: false,
    reverseCharge: false,
    correctionRefNumber: "",
    correctionRefDate: subtype === "correction-invoice" ? baseDate : "",
    correctionReason: "",
    advanceOrderRef: "",
    advanceBeforeGross: 0,
    marginScheme: subtype === "margin-invoice" ? "used-goods" : undefined,
    notes: "",
    issuerSignatureLabel: "Osoba upoważniona do wystawienia",
    buyerSignatureLabel: "Osoba upoważniona do odbioru",
  };
}

export function buildDemoInvoiceData(
  subtype: InvoiceSubtypeId,
  baseDate: string
): InvoiceData {
  const meta = INVOICE_SUBTYPE_META[subtype];
  const due = addDaysIso(baseDate, meta.defaultDueDays);
  const isExemptDoc = subtype === "receipt";

  return {
    subtype,
    docNumber: `${meta.prefix}/${baseDate.slice(0, 4)}/${baseDate.slice(5, 7)}/DEMO`,
    customBadge: `${meta.badge} (DEMO)`,
    showPrices: meta.showPrices,
    issuePlace: "Warszawa",
    issueDate: baseDate,
    saleDate: baseDate,
    dueDate: due,
    sellerName: "TWOJA FIRMA SP. Z O.O. (DANE PRZYKŁADOWE)",
    sellerNip: "000-000-00-00",
    sellerAddress: "ul. Przykładowa 12, 00-001 Warszawa",
    sellerPhone: "+48 000 000 000",
    sellerEmail: "biuro@example.invalid",
    buyerName: "KLIENT BIZNESOWY SP. Z O.O. (DANE PRZYKŁADOWE)",
    buyerNip: "111-111-11-11",
    buyerAddress: "ul. Odbiorcza 5, 30-001 Kraków",
    currency: "zł",
    discountPercent: 0,
    nbpExchangeRate: 4.3,
    nbpTableInfo: "",
    items: [
      {
        id: "demo-inv-1",
        name: "Usługa projektowa i wdrożenie (PRZYKŁAD DEMO)",
        description: "Kompleksowa realizacja zgodnie z zamówieniem",
        qty: 1,
        unit: "kpl.",
        netPrice: 2800,
        vatRate: isExemptDoc ? "zw" : 23,
      },
      {
        id: "demo-inv-2",
        name: "Materiały pomocnicze i dostawa",
        description: "",
        qty: 2,
        unit: "szt.",
        netPrice: 350,
        vatRate: isExemptDoc ? "zw" : 23,
      },
    ],
    paymentMethod: "Przelew bankowy",
    paymentStatus: subtype === "receipt" ? "Zapłacono" : "Do zapłaty",
    paidAmount: 0,
    bankAccount: "PL 00 0000 0000 0000 0000 0000 0000",
    isVatExempt: isExemptDoc,
    vatExemptBasis: isExemptDoc ? VAT_EXEMPT_PRESETS[0].basis : "",
    splitPayment: false,
    cashAccounting: false,
    reverseCharge: false,
    correctionRefNumber: subtype === "correction-invoice" ? "FV/2026/12/001" : "",
    correctionRefDate: subtype === "correction-invoice" ? baseDate : "",
    correctionReason:
      subtype === "correction-invoice"
        ? "Korekta ceny po uzgodnieniu stron (DEMO)"
        : "",
    advanceOrderRef:
      subtype === "advance-invoice" ? "Zamówienie nr ZAM/DEMO/01" : "",
    advanceBeforeGross: 0,
    marginScheme: subtype === "margin-invoice" ? "used-goods" : undefined,
    notes: "DOKUMENT DEMONSTRACYJNY - dane fikcyjne do podglądu układu A4.",
    issuerSignatureLabel: "Osoba upoważniona do wystawienia",
    buyerSignatureLabel: "Osoba upoważniona do odbioru",
  };
}

/* ============================================================================
 * 3. CMR GENERATOR: EMPTY vs DEMO
 * ========================================================================== */

export interface CmrDemoPayload {
  cmrNumber: string;
  sender: string;
  consignee: string;
  deliveryPlace: string;
  loadingPlaceDate: string;
  attachedDocs: string;
  carrier: string;
  tractorPlate: string;
  trailerPlate: string;
  toBePaidBySender: string;
  toBePaidByConsignee: string;
  instructions: string;
  paymentTerms: string;
  cashOnDelivery: string;
  establishedIn: string;
  cargoRows: Array<{
    id: string;
    marks: string;
    packages: string;
    packing: string;
    nature: string;
    statNumber: string;
    weightKg: number;
    volumeM3: number;
  }>;
}

export function buildEmptyCmrPayload(todayIso: string): CmrDemoPayload {
  const ym = todayIso.slice(0, 7).replace("-", "/");
  return {
    cmrNumber: `CMR/${ym}/001`,
    sender: "",
    consignee: "",
    deliveryPlace: "",
    loadingPlaceDate: todayIso,
    attachedDocs: "",
    carrier: "",
    tractorPlate: "",
    trailerPlate: "",
    toBePaidBySender: "",
    toBePaidByConsignee: "",
    instructions: "",
    paymentTerms: "Przewoźne opłacone (Franco)",
    cashOnDelivery: "",
    establishedIn: todayIso,
    cargoRows: [
      {
        id: "c1",
        marks: "",
        packages: "",
        packing: "",
        nature: "",
        statNumber: "",
        weightKg: 0,
        volumeM3: 0,
      },
    ],
  };
}

export function buildDemoCmrPayload(todayIso: string): CmrDemoPayload {
  const ym = todayIso.slice(0, 7).replace("-", "/");
  return {
    cmrNumber: `CMR/${ym}/DEMO`,
    sender:
      "TWOJA FIRMA SP. Z O.O. (DANE PRZYKŁADOWE)\nul. Przykładowa 12, 00-001 Warszawa, POLSKA\nNIP: PL0000000000",
    consignee:
      "EURO LOGISTICS GMBH (DANE PRZYKŁADOWE)\nIndustriestrasse 44, 10115 Berlin, NIEMCY",
    deliveryPlace: "10115 Berlin, NIEMCY",
    loadingPlaceDate: `Warszawa, POLSKA · ${todayIso}`,
    attachedDocs: "Faktura VAT, Specyfikacja wysyłkowa (Packing List)",
    carrier:
      "TRANS-EXPERT SP. Z O.O. (DANE PRZYKŁADOWE)\nul. Transportowa 8, 60-001 Poznań, POLSKA",
    tractorPlate: "WX 00001",
    trailerPlate: "WX 00002",
    toBePaidBySender: "Wg zlecenia",
    toBePaidByConsignee: "-",
    instructions:
      "Awizacja telefoniczna 2h przed rozładunkiem. Wymiana palet EPAL: NIE.",
    paymentTerms: "Przewoźne opłacone (Franco)",
    cashOnDelivery: "Brak (0,00 EUR)",
    establishedIn: `Warszawa, ${todayIso}`,
    cargoRows: [
      {
        id: "demo-c1",
        marks: "PAL-01..12",
        packages: "12 szt.",
        packing: "Europalety EPAL",
        nature: "Towar handlowy (PRZYKŁAD DEMO) - zabezpieczony folią stretch",
        statNumber: "8479.89",
        weightKg: 4800,
        volumeM3: 18.5,
      },
    ],
  };
}

/* ============================================================================
 * 4. PROTOCOL GENERATOR: EMPTY vs DEMO
 * ========================================================================== */

export interface ProtocolDemoPayload {
  protocolNo: string;
  date: string;
  location: string;
  contractRef: string;
  contractor: string;
  client: string;
  scope: string;
  status: string;
  remarks: string;
  warrantyMonths: string;
  settlementAmount: string;
}

export function buildEmptyProtocolPayload(todayIso: string): ProtocolDemoPayload {
  const ym = todayIso.slice(0, 7).replace("-", "/");
  return {
    protocolNo: `PO/${ym}/001`,
    date: todayIso,
    location: "",
    contractRef: "",
    contractor: "",
    client: "",
    scope: "",
    status: "Bez zastrzeżeń i usterek",
    remarks: "",
    warrantyMonths: "24 miesiące",
    settlementAmount: "",
  };
}

export function buildDemoProtocolPayload(todayIso: string): ProtocolDemoPayload {
  const ym = todayIso.slice(0, 7).replace("-", "/");
  return {
    protocolNo: `PO/${ym}/DEMO`,
    date: todayIso,
    location: "Warszawa, ul. Przykładowa 12 (DANE PRZYKŁADOWE)",
    contractRef: "Umowa / Zlecenie nr DEMO/2026",
    contractor: "TWOJA FIRMA SP. Z O.O. (DANE PRZYKŁADOWE), NIP: 000-000-00-00",
    client: `${DEMO_PERSON_SELLER.fullName} (DANE PRZYKŁADOWE)`,
    scope:
      "1. Przygotowanie podłoża i gruntowanie powierzchni.\n2. Układanie płytek gresowych w łazience i korytarzu.\n3. Fugowanie, silikonowanie i sprzątanie po pracach.",
    status: "Bez zastrzeżeń i usterek",
    remarks:
      "PRZYKŁAD DEMO: Prace wykonano zgodnie ze sztuką budowlaną i zawartą umową.",
    warrantyMonths: "24 miesiące",
    settlementAmount: "8 400,00 zł brutto",
  };
}

/* ============================================================================
 * 5. CAR SALE CONTRACT: EMPTY vs DEMO
 * ========================================================================== */

export interface CarContractDemoPayload {
  city: string;
  sellerName: string;
  sellerAddress: string;
  sellerPesel: string;
  sellerIdCard: string;
  buyerName: string;
  buyerAddress: string;
  buyerPesel: string;
  buyerIdCard: string;
  carBrandModel: string;
  carYear: string;
  carVin: string;
  carPlate: string;
  carRegDoc: string;
  carMileage: string;
  carColor: string;
  keysCount: string;
  ocPolicy: string;
  knownDefects: string;
  pricePln: number;
}

export function buildEmptyCarContractPayload(): CarContractDemoPayload {
  return {
    city: "",
    sellerName: "",
    sellerAddress: "",
    sellerPesel: "",
    sellerIdCard: "",
    buyerName: "",
    buyerAddress: "",
    buyerPesel: "",
    buyerIdCard: "",
    carBrandModel: "",
    carYear: "",
    carVin: "",
    carPlate: "",
    carRegDoc: "",
    carMileage: "",
    carColor: "",
    keysCount: "2",
    ocPolicy: "",
    knownDefects: "",
    pricePln: 0,
  };
}

export function buildDemoCarContractPayload(): CarContractDemoPayload {
  return {
    city: "Warszawa",
    sellerName: `${DEMO_PERSON_SELLER.fullName} (DANE PRZYKŁADOWE)`,
    sellerAddress: DEMO_PERSON_SELLER.address,
    sellerPesel: "",
    sellerIdCard: DEMO_PERSON_SELLER.idCardPlaceholder,
    buyerName: `${DEMO_PERSON_BUYER.fullName} (DANE PRZYKŁADOWE)`,
    buyerAddress: DEMO_PERSON_BUYER.address,
    buyerPesel: "",
    buyerIdCard: DEMO_PERSON_BUYER.idCardPlaceholder,
    carBrandModel: "Toyota Corolla 1.8 Hybrid (PRZYKŁAD DEMO)",
    carYear: "2021",
    carVin: "SB1K93BE00E123456",
    carPlate: "WX 00001",
    carRegDoc: "DR/DEMO 0000001",
    carMileage: "68 500 km",
    carColor: "Srebrny metalik",
    keysCount: "2",
    ocPolicy: "Ubezpieczyciel DEMO / nr polisy 000000",
    knownDefects: "Brak ukrytych wad; drobne ślady normalnego użytkowania.",
    pricePln: 89000,
  };
}
