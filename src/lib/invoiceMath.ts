import {
  InvoiceData,
  InvoiceItem,
  InvoiceSubtypeId,
  INVOICE_SUBTYPE_META,
  VatRateOption,
} from "@/types/invoice";
import { formatPlNumber } from "./formatCache";

export interface CalculatedInvoiceItem extends InvoiceItem {
  qty: number;
  unitNet: number;
  effectiveVatRate: VatRateOption;
  numericVatRate: number;
  vatLabel: string;
  netBeforeDiscount: number;
  net: number;
  vat: number;
  gross: number;
}

export interface VatRateSummaryRow {
  rateKey: string;
  label: string;
  numericRate: number;
  net: number;
  vat: number;
  gross: number;
  vatPln: number | null;
}

export interface InvoiceSummary {
  rows: CalculatedInvoiceItem[];
  subtotalNet: number;
  discountPct: number;
  discountNetAmount: number;
  totalNet: number;
  totalVat: number;
  totalGross: number;
  paidAmount: number;
  remainingToPay: number;
  hasPositiveVat: boolean;
  isForeignCurrencyVat: boolean;
  nbpRate: number;
  totalVatPln: number | null;
  vatSummaryByRate: VatRateSummaryRow[];
  effectiveBadge: string;
}

export interface ComplianceIssue {
  level: "warning" | "info";
  message: string;
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatInvoiceMoney(
  val: number,
  currency: string,
  alwaysDecimals = true
): string {
  const formatted = formatPlNumber(val, alwaysDecimals);
  return currency ? `${formatted} ${currency}` : formatted;
}

export function addDaysIso(isoDate: string, days: number): string {
  const base = isoDate ? new Date(`${isoDate}T12:00:00Z`) : new Date();
  if (Number.isNaN(base.getTime())) {
    return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  }
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export const EU_VAT_COUNTRY_CODES = [
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "EL", "ES",
  "FI", "FR", "HR", "HU", "IE", "IT", "LT", "LU", "LV", "MT",
  "NL", "PL", "PT", "RO", "SE", "SI", "SK", "XI",
] as const;

export interface ParsedEuVatId {
  hasPrefix: boolean;
  countryCode: string;
  vatNumber: string;
  normalized: string;
  isValidEuPrefix: boolean;
}

export function parseEuVatId(raw: string): ParsedEuVatId {
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  const m = cleaned.match(/^([A-Z]{2})([A-Z0-9]{4,})$/);
  if (!m) {
    return {
      hasPrefix: false,
      countryCode: "",
      vatNumber: cleaned,
      normalized: cleaned,
      isValidEuPrefix: false,
    };
  }
  const code = m[1];
  return {
    hasPrefix: true,
    countryCode: code,
    vatNumber: m[2],
    normalized: cleaned,
    isValidEuPrefix: (EU_VAT_COUNTRY_CODES as readonly string[]).includes(code),
  };
}

/**
 * Validates Polish NIP (10 digits, modulo-11 checksum).
 * Accepts optional "PL" prefix, hyphens, or spaces.
 * Foreign EU VAT numbers (e.g. DE..., FR...) validate prefix against official EU/XI member states.
 */
export const GLOBAL_TAX_ID_PREFIXES = [
  "GB", "CH", "NO", "US", "CA", "AU", "NZ", "JP", "SG", "UA", "TR",
] as const;

export function validateNip(raw: string): {
  valid: boolean;
  isForeignEuVat: boolean;
  reason?: string;
} {
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  if (!cleaned) {
    return { valid: false, isForeignEuVat: false, reason: "Brak numeru NIP" };
  }

  // Swiss UID (CHE-123.456.789)
  if (/^CHE[0-9.]{9,12}(MWST|TVA|IVA)?$/.test(cleaned)) {
    return { valid: true, isForeignEuVat: false };
  }

  // Foreign EU / Global Tax ID (non-PL 2-letter prefix)
  if (/^[A-Z]{2}[A-Z0-9]{4,}$/.test(cleaned) && !cleaned.startsWith("PL")) {
    const parsed = parseEuVatId(cleaned);
    if (parsed.isValidEuPrefix) {
      return { valid: true, isForeignEuVat: true };
    }
    if ((GLOBAL_TAX_ID_PREFIXES as readonly string[]).includes(parsed.countryCode)) {
      return { valid: true, isForeignEuVat: false };
    }
    return {
      valid: false,
      isForeignEuVat: true,
      reason: `Nieznany prefiks VAT-UE („${parsed.countryCode}”) - np. DE, FR, NL, CZ, SK, GB, CH, US`,
    };
  }

  const digits = cleaned.startsWith("PL") ? cleaned.slice(2) : cleaned;
  if (!/^\d{10}$/.test(digits)) {
    return {
      valid: false,
      isForeignEuVat: false,
      reason: "Polski NIP musi składać się z dokładnie 10 cyfr",
    };
  }

  const weights = [6, 5, 7, 2, 3, 4, 5, 6, 7];
  const sum = weights.reduce((acc, w, i) => acc + w * Number(digits[i]), 0);
  const mod = sum % 11;
  if (mod === 10 || mod !== Number(digits[9])) {
    return {
      valid: false,
      isForeignEuVat: false,
      reason: "Nieprawidłowa suma kontrolna numeru NIP (sprawdź cyfry)",
    };
  }

  return { valid: true, isForeignEuVat: false };
}

/**
 * Validates Polish NRB / IBAN bank account number using ISO 13616 mod-97 checksum.
 * Recognizes all-zeros template placeholder so default documents don't show noisy errors.
 */
export function validatePolishIban(raw: string): {
  valid: boolean;
  isPlaceholder: boolean;
  reason?: string;
} {
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  if (!cleaned) {
    return { valid: false, isPlaceholder: false, reason: "Brak numeru rachunku" };
  }

  const normalized = cleaned.startsWith("PL") ? cleaned : `PL${cleaned}`;
  if (!/^PL\d{26}$/.test(normalized)) {
    return {
      valid: false,
      isPlaceholder: false,
      reason: "Polski numer NRB/IBAN musi mieć 26 cyfr (opcjonalnie prefiks PL)",
    };
  }

  const digits = normalized.slice(2);
  if (/^0+$/.test(digits)) {
    return {
      valid: false,
      isPlaceholder: true,
      reason: "Numer szablonowy - uzupełnij własny rachunek",
    };
  }

  // ISO 13616 mod-97: move first 4 chars (PL + 2 check digits) to end, P=25, L=21
  const rearranged = `${digits.slice(2)}2521${digits.slice(0, 2)}`;
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i++) {
    remainder = (remainder * 10 + Number(rearranged[i])) % 97;
  }

  if (remainder !== 1) {
    return {
      valid: false,
      isPlaceholder: false,
      reason: "Nieprawidłowa suma kontrolna NRB/IBAN (sprawdź cyfry)",
    };
  }

  return { valid: true, isPlaceholder: false };
}

/**
 * Validates any ISO 13616 IBAN (15-34 alphanumeric chars, mod-97 = 1).
 * Delegates Polish accounts (or bare 26-digit NRB) to validatePolishIban so existing PL messages remain exact.
 */
export function validateAnyIban(raw: string): {
  valid: boolean;
  isPlaceholder: boolean;
  reason?: string;
} {
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  if (!cleaned) {
    return { valid: false, isPlaceholder: false, reason: "Brak numeru rachunku" };
  }
  if (cleaned.startsWith("PL") || /^\d{26}$/.test(cleaned)) {
    return validatePolishIban(raw);
  }
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(cleaned)) {
    return {
      valid: false,
      isPlaceholder: false,
      reason: "Nieprawidłowy format IBAN (np. PL..., DE..., NL..., GB..., CH...)",
    };
  }
  const rearranged = `${cleaned.slice(4)}${cleaned.slice(0, 4)}`;
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i++) {
    const code = rearranged.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      remainder = (remainder * 10 + (code - 48)) % 97;
    } else if (code >= 65 && code <= 90) {
      const val = code - 55; // A=10..Z=35
      remainder = (remainder * 100 + val) % 97;
    } else {
      return { valid: false, isPlaceholder: false, reason: "Niedozwolony znak w numerze IBAN" };
    }
  }
  if (remainder !== 1) {
    return {
      valid: false,
      isPlaceholder: false,
      reason: "Nieprawidłowa suma kontrolna IBAN (sprawdź cyfry)",
    };
  }
  return { valid: true, isPlaceholder: false };
}

/**
 * Resolves VAT rate label consistently for Polish documents.
 */
export function formatVatLabel(rate: VatRateOption): string {
  if (rate === "zw" || rate === "np") return `${rate}.`;
  return `${rate}%`;
}

/**
 * Computes full Polish Art. 106e-compliant invoice totals with:
 * - item-level net rounding & global discount support (Art. 106e ust. 1 pkt 10)
 * - per-rate VAT bucket rounding so totalNet + totalVat === totalGross cleanly
 * - VAT-exempt mode enforcement (forces effective rate to "zw." and badge to "FAKTURA")
 * - Foreign currency PLN VAT conversion (Art. 106e ust. 11)
 * - Partial & full payment tracking
 */
export function computeInvoiceSummary(data: InvoiceData): InvoiceSummary {
  const meta = INVOICE_SUBTYPE_META[data.subtype];
  const rawDiscount = Number(data.discountPercent);
  const discountPct = Number.isFinite(rawDiscount)
    ? Math.min(100, Math.max(0, rawDiscount))
    : 0;
  const discountFactor = 1 - discountPct / 100;

  const forceExempt =
    data.isVatExempt || data.subtype === "receipt";
  const forceMargin = data.subtype === "margin-invoice";

  const rows: CalculatedInvoiceItem[] = data.items.map((item) => {
    const rawQty = Number(item.qty);
    const qty = Number.isFinite(rawQty) && rawQty >= 0 ? rawQty : 0;
    const rawPrice = Number(item.netPrice);
    const unitNet = Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0;

    let effectiveVatRate: VatRateOption = item.vatRate;
    if (forceMargin) {
      effectiveVatRate = "np";
    } else if (forceExempt) {
      effectiveVatRate = "zw";
    } else if (
      typeof effectiveVatRate === "number" &&
      (!Number.isFinite(effectiveVatRate) || effectiveVatRate < 0)
    ) {
      effectiveVatRate = 0;
    }

    const numericVatRate =
      typeof effectiveVatRate === "number"
        ? Math.min(100, Math.max(0, effectiveVatRate))
        : 0;

    const rawItemDisc = Number(item.itemDiscountPercent ?? 0);
    const itemDisc = Number.isFinite(rawItemDisc)
      ? Math.min(100, Math.max(0, rawItemDisc))
      : 0;
    const netBeforeDiscount = round2(qty * unitNet * (1 - itemDisc / 100));
    const net = round2(netBeforeDiscount * discountFactor);
    const vat = round2((net * numericVatRate) / 100);
    const gross = round2(net + vat);

    return {
      ...item,
      qty,
      unitNet,
      effectiveVatRate,
      numericVatRate,
      vatLabel: forceMargin ? "marża" : formatVatLabel(effectiveVatRate),
      netBeforeDiscount,
      net,
      vat,
      gross,
    };
  });

  const subtotalNetBeforeDiscount = round2(
    rows.reduce((sum, r) => sum + r.netBeforeDiscount, 0)
  );

  // Group by VAT rate for Polish Art. 106e summary table
  const bucketsMap = new Map<
    string,
    { rateKey: string; label: string; numericRate: number; net: number }
  >();

  for (const r of rows) {
    const key = r.vatLabel;
    const existing = bucketsMap.get(key);
    if (existing) {
      existing.net = round2(existing.net + r.net);
    } else {
      bucketsMap.set(key, {
        rateKey: key,
        label: r.vatLabel,
        numericRate: r.numericVatRate,
        net: r.net,
      });
    }
  }

  const rawNbp = Number(data.nbpExchangeRate);
  const nbpRate = Number.isFinite(rawNbp) && rawNbp > 0 ? rawNbp : 0;
  const isForeignCurrency = data.currency !== "zł" && data.currency !== "PLN";

  const vatSummaryByRate: VatRateSummaryRow[] = Array.from(
    bucketsMap.values()
  ).map((b) => {
    const vat = round2((b.net * b.numericRate) / 100);
    const gross = round2(b.net + vat);
    const vatPln =
      isForeignCurrency && vat > 0 && nbpRate > 0
        ? round2(vat * nbpRate)
        : isForeignCurrency && b.numericRate === 0
          ? 0
          : null;
    return {
      ...b,
      vat,
      gross,
      vatPln,
    };
  });

  const totalNet = round2(
    vatSummaryByRate.reduce((sum, row) => sum + row.net, 0)
  );
  const totalVat = round2(
    vatSummaryByRate.reduce((sum, row) => sum + row.vat, 0)
  );
  const totalGross = round2(totalNet + totalVat);
  const discountNetAmount = round2(
    Math.max(0, subtotalNetBeforeDiscount - totalNet)
  );

  const hasPositiveVat = totalVat > 0;
  const isForeignCurrencyVat = isForeignCurrency && hasPositiveVat;
  const totalVatPln =
    isForeignCurrencyVat && nbpRate > 0 ? round2(totalVat * nbpRate) : null;

  const rawPaid = Number(data.paidAmount);
  let paidAmount = 0;
  if (data.paymentStatus === "Zapłacono") {
    paidAmount = totalGross;
  } else if (data.paymentStatus === "Częściowo opłacono") {
    paidAmount = Number.isFinite(rawPaid)
      ? Math.min(totalGross, Math.max(0, round2(rawPaid)))
      : 0;
  }
  const remainingToPay = round2(Math.max(0, totalGross - paidAmount));

  let effectiveBadge = data.customBadge.trim() || meta.badge;
  if (
    data.subtype === "vat-invoice" &&
    data.isVatExempt &&
    effectiveBadge.toUpperCase() === "FAKTURA VAT"
  ) {
    effectiveBadge = meta.exemptBadge || "FAKTURA";
  }

  return {
    rows,
    subtotalNet: subtotalNetBeforeDiscount,
    discountPct,
    discountNetAmount,
    totalNet,
    totalVat,
    totalGross,
    paidAmount,
    remainingToPay,
    hasPositiveVat,
    isForeignCurrencyVat,
    nbpRate,
    totalVatPln,
    vatSummaryByRate,
    effectiveBadge,
  };
}

/**
 * Checks Polish VAT Law (Art. 106e & Rozp. MF) readiness for the current invoice.
 * Returns gentle warnings/recommendations without blocking download.
 */
export function getInvoiceComplianceIssues(
  data: InvoiceData,
  summary: InvoiceSummary
): ComplianceIssue[] {
  const issues: ComplianceIssue[] = [];
  const isTaxDoc =
    data.subtype === "vat-invoice" ||
    data.subtype === "correction-invoice" ||
    data.subtype === "advance-invoice" ||
    data.subtype === "margin-invoice" ||
    data.subtype === "proforma";

  if (!data.docNumber.trim()) {
    issues.push({
      level: "warning",
      message: "Brak kolejnego numeru dokumentu (wymagany wg art. 106e ust. 1 pkt 2).",
    });
  }

  if (!data.sellerName.trim() || !data.sellerAddress.trim()) {
    issues.push({
      level: "warning",
      message: "Uzupełnij pełną nazwę oraz adres Sprzedawcy.",
    });
  }

  if (isTaxDoc) {
    const sellerNipCheck = validateNip(data.sellerNip);
    if (!sellerNipCheck.valid) {
      issues.push({
        level: "warning",
        message: `NIP Sprzedawcy: ${sellerNipCheck.reason}.`,
      });
    }
  }

  if (!data.buyerName.trim() || !data.buyerAddress.trim()) {
    issues.push({
      level: "warning",
      message: "Uzupełnij nazwę oraz adres Nabywcy.",
    });
  } else if (data.buyerNip.trim()) {
    const buyerNipCheck = validateNip(data.buyerNip);
    if (!buyerNipCheck.valid) {
      issues.push({
        level: "warning",
        message: `NIP Nabywcy: ${buyerNipCheck.reason}.`,
      });
    }
  }

  if (
    isTaxDoc &&
    data.subtype !== "proforma" &&
    !data.saleDate?.trim()
  ) {
    issues.push({
      level: "warning",
      message: "Brak daty sprzedaży / wykonania usługi (wymagana wg art. 106e ust. 1 pkt 6, jeśli różna od daty wystawienia).",
    });
  }

  if (data.showPrices && data.dueDate && data.issueDate && data.dueDate < data.issueDate) {
    issues.push({
      level: "warning",
      message: "Termin płatności jest wcześniejszy niż data wystawienia dokumentu.",
    });
  }

  const usesZw = summary.rows.some((r) => r.effectiveVatRate === "zw");
  if (
    data.subtype === "vat-invoice" &&
    (data.isVatExempt || usesZw) &&
    !data.vatExemptBasis.trim()
  ) {
    issues.push({
      level: "warning",
      message:
        "Przy stawce „zw.” wskaż podstawę prawną zwolnienia z VAT (np. art. 113 ust. 1 lub art. 43 ust. 1).",
    });
  }

  if (summary.isForeignCurrencyVat && summary.nbpRate <= 0) {
    issues.push({
      level: "warning",
      message:
        "Zgodnie z art. 106e ust. 11 przy walucie obcej i stawce VAT > 0 podaj kurs NBP do wykazania podatku VAT w PLN.",
    });
  } else if (summary.isForeignCurrencyVat && !data.nbpTableInfo.trim()) {
    issues.push({
      level: "info",
      message:
        "Warto uzupełnić numer tabeli i datę kursu średniego NBP (np. Tabela nr 245/A/NBP/2026).",
    });
  }

  if (
    isTaxDoc &&
    data.subtype === "vat-invoice" &&
    !data.isVatExempt &&
    !data.splitPayment &&
    (data.currency === "zł" || data.currency === "PLN") &&
    summary.totalGross > 15000 &&
    data.buyerNip.trim() !== "" &&
    (!data.euMode || data.euMode === "none")
  ) {
    issues.push({
      level: "info",
      message:
        "Wartość brutto przekracza 15 000 zł - jeśli faktura dotyczy towarów/usług z zał. nr 15 (art. 108a ust. 1a ustawy o VAT), zaznacz „Mechanizm podzielonej płatności”.",
    });
  }

  if (data.subtype === "vat-invoice" && (data.euMode === "wdt" || data.euMode === "eu-services")) {
    const sellerEu = parseEuVatId(data.sellerNip);
    if (!sellerEu.hasPrefix) {
      issues.push({
        level: "warning",
        message:
          "Transakcja UE (art. 226 pkt 3 Dyrektywy 2006/112/WE): NIP Sprzedawcy powinien mieć prefiks VAT-UE (np. PL...).",
      });
    }
    const buyerEu = parseEuVatId(data.buyerNip);
    if (!data.buyerNip.trim() || !buyerEu.isValidEuPrefix) {
      issues.push({
        level: "warning",
        message:
          "Transakcja UE (art. 226 pkt 4 Dyrektywy 2006/112/WE): podaj ważny numer VAT-UE Nabywcy z prefiksem kraju (np. DE..., FR..., NL...) i zweryfikuj go w VIES.",
      });
    }
    if (data.euMode === "wdt" && summary.rows.some((r) => r.effectiveVatRate !== 0)) {
      issues.push({
        level: "warning",
        message:
          "Dla WDT (Art. 138 Dyrektywy 2006/112/WE / art. 42 ustawy o VAT) pozycje towarowe powinny mieć stawkę 0% VAT oraz potwierdzenie wywozu towaru poza Polskę.",
      });
    }
    if (data.euMode === "eu-services" && summary.rows.some((r) => r.effectiveVatRate !== "np")) {
      issues.push({
        level: "warning",
        message:
          "Dla usług B2B poza Polskę (Reverse charge - Art. 196 Dyrektywy) pozycje powinny mieć stawkę „np” (nie podlega VAT w Polsce).",
      });
    }
  }

  if (data.subtype === "correction-invoice") {
    if (!data.correctionRefNumber?.trim()) {
      issues.push({
        level: "warning",
        message:
          "Dla faktury korygującej (art. 106j) wskaż numer faktury pierwotnej.",
      });
    }
    if (!data.correctionReason?.trim()) {
      issues.push({
        level: "info",
        message: "Warto podać przyczynę korekty (wymagane przez art. 106j ust. 2 pkt 4).",
      });
    }
  }

  if (data.subtype === "advance-invoice" && !data.advanceOrderRef?.trim()) {
    issues.push({
      level: "info",
      message: "Dla faktury zaliczkowej (art. 106f) wpisz numer zamówienia lub umowy.",
    });
  }

  if (data.bankAccount.trim()) {
    const ibanCheck = validateAnyIban(data.bankAccount);
    if (!ibanCheck.valid && !ibanCheck.isPlaceholder) {
      issues.push({
        level: "warning",
        message: `Numer rachunku bankowego: ${ibanCheck.reason}.`,
      });
    }
  }

  if (data.items.some((i) => !i.name.trim())) {
    issues.push({
      level: "warning",
      message: "Jedna z pozycji nie ma wpisanej nazwy towaru lub usługi.",
    });
  }

  if (
    isTaxDoc &&
    data.subtype !== "proforma" &&
    (!data.euMode || data.euMode === "none") &&
    data.buyerNip.trim() !== "" &&
    !validateNip(data.buyerNip).isForeignEuVat &&
    !data.ksefNumber?.trim()
  ) {
    issues.push({
      level: "info",
      message:
        "Faktura krajowa B2B (KSeF 2.0): jeśli podlegasz obowiązkowi KSeF, wyeksportuj XML FA(3) w zakładce „KSeF / XML”, wyślij w Aplikacji Podatnika MF i wpisz nadany numer KSeF, aby wygenerować wizualizację z kodem QR.",
    });
  }

  return issues;
}

export function incrementInvoiceDocNumber(
  docNumber: string,
  subtype: InvoiceSubtypeId,
  now: Date = new Date()
): string {
  const next = docNumber.replace(/(\d+)$/, (m) =>
    String(Number(m) + 1).padStart(m.length, "0")
  );
  if (next !== docNumber) return next;
  const meta = INVOICE_SUBTYPE_META[subtype];
  return `${meta.prefix}/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/002`;
}

export function cloneInvoiceItems(
  items: InvoiceItem[],
  seed: number = Date.now()
): InvoiceItem[] {
  return items.map((item, idx) => ({
    ...item,
    id: `${seed}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
  }));
}
