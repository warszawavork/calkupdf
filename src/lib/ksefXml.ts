import { InvoiceData } from "@/types/invoice";
import { InvoiceSummary, parseEuVatId, validateAnyIban, validateNip } from "./invoiceMath";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizeNipDigits(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  return cleaned.startsWith("PL") ? cleaned.slice(2) : cleaned;
}

function mapCurrencyToIso(currency: string): string {
  const c = currency.trim().toUpperCase();
  if (c === "ZŁ" || c === "PLN") return "PLN";
  if (c === "€" || c === "EUR") return "EUR";
  if (c === "$" || c === "USD") return "USD";
  if (c === "£" || c === "GBP") return "GBP";
  if (c === "CHF") return "CHF";
  return "PLN";
}

function mapTaxRateToKsef(
  rate: number | "zw" | "np",
  euMode?: InvoiceData["euMode"],
  reverseCharge?: boolean
): string {
  if (rate === "zw") return "zw";
  if (rate === "np") {
    return euMode === "eu-services" ? "np II" : "np I";
  }
  if (reverseCharge && rate === 0 && !euMode) return "oo";
  return String(rate);
}

function buildMarginTagXml(marginScheme: InvoiceData["marginScheme"]): string {
  switch (marginScheme) {
    case "tourism":
      return "      <PMarzy>\n        <P_PMarzy>1</P_PMarzy>\n        <P_PMarzy_2>1</P_PMarzy_2>\n      </PMarzy>";
    case "art":
      return "      <PMarzy>\n        <P_PMarzy>1</P_PMarzy>\n        <P_PMarzy_3_2>1</P_PMarzy_3_2>\n      </PMarzy>";
    case "antiques":
      return "      <PMarzy>\n        <P_PMarzy>1</P_PMarzy>\n        <P_PMarzy_3_3>1</P_PMarzy_3_3>\n      </PMarzy>";
    case "used-goods":
    default:
      return "      <PMarzy>\n        <P_PMarzy>1</P_PMarzy>\n        <P_PMarzy_3_1>1</P_PMarzy_3_1>\n      </PMarzy>";
  }
}

function resolveRodzajFaktury(subtype: InvoiceData["subtype"]): string {
  switch (subtype) {
    case "correction-invoice":
      return "KOR";
    case "advance-invoice":
      return "ZAL";
    default:
      return "VAT";
  }
}

/** Maps Polish payment method label to official KSeF FA(3) TFormaPlatnosci code */
function mapPaymentMethodToKsefCode(method: string): string {
  const low = (method || "").toLowerCase();
  if (low.includes("gotówk") || low.includes("cash")) return "1";
  if (low.includes("kart") || low.includes("card")) return "2";
  if (low.includes("blik") || low.includes("mobil")) return "7";
  return "6"; // Przelew bankowy (default)
}

export interface KsefIssue {
  level: "error" | "warning";
  message: string;
}

/**
 * Validates draft readiness for KSeF FA(3) XML export locally (no server calls).
 */
export function getKsefReadinessIssues(
  data: InvoiceData,
  summary: InvoiceSummary
): KsefIssue[] {
  const issues: KsefIssue[] = [];

  const sellerNip = validateNip(data.sellerNip);
  if (!sellerNip.valid || sellerNip.isForeignEuVat) {
    issues.push({
      level: "error",
      message: "KSeF wymaga prawidłowego 10-cyfrowego polskiego NIP Sprzedawcy.",
    });
  }

  if (!data.docNumber.trim()) {
    issues.push({ level: "error", message: "Brak numeru faktury (pole P_2)." });
  }
  if (!data.issueDate.trim()) {
    issues.push({ level: "error", message: "Brak daty wystawienia (pole P_1)." });
  }
  if (!data.sellerName.trim() || !data.sellerAddress.trim()) {
    issues.push({ level: "error", message: "Uzupełnij nazwę i adres Sprzedawcy (Podmiot1)." });
  }
  if (!data.buyerName.trim() || !data.buyerAddress.trim()) {
    issues.push({ level: "error", message: "Uzupełnij nazwę i adres Nabywcy (Podmiot2)." });
  }

  if (data.buyerNip.trim() && !validateNip(data.buyerNip).valid) {
    issues.push({ level: "warning", message: "Sprawdź poprawność NIP / VAT-UE Nabywcy (Podmiot2)." });
  }

  if (data.bankAccount.trim()) {
    const ibanCheck = validateAnyIban(data.bankAccount);
    if (!ibanCheck.valid && !ibanCheck.isPlaceholder) {
      issues.push({ level: "warning", message: `Rachunek bankowy (NrRB): ${ibanCheck.reason}` });
    }
  }

  if (data.items.some((i) => !i.name.trim())) {
    issues.push({ level: "error", message: "Wszystkie wiersze (FaWiersz) muszą mieć nazwę towaru/usługi (P_7)." });
  }

  if (data.subtype === "correction-invoice") {
    if (!data.correctionRefNumber?.trim()) {
      issues.push({
        level: "error",
        message: "Dla faktury korygującej (KOR) podaj numer faktury pierwotnej (art. 106j).",
      });
    }
    if (!data.correctionReason?.trim()) {
      issues.push({
        level: "warning",
        message: "Wskaż przyczynę korekty (PrzyczynaKorekty).",
      });
    }
  }

  if (data.subtype === "advance-invoice" && !data.advanceOrderRef?.trim()) {
    issues.push({
      level: "warning",
      message: "Dla faktury zaliczkowej (ZAL) uzupełnij nr zamówienia/umowy (art. 106f).",
    });
  }

  if (summary.isForeignCurrencyVat && summary.nbpRate <= 0) {
    issues.push({
      level: "error",
      message: "Przy walucie obcej i VAT > 0 podaj kurs NBP (KursWaluty).",
    });
  }

  if (data.isVatExempt && !data.vatExemptBasis.trim()) {
    issues.push({
      level: "warning",
      message: "Przy zwolnieniu z VAT podaj podstawę prawną (pole P_19A/P_19B/P_19C).",
    });
  }

  return issues;
}

/**
 * Generates a clean, readable KSeF FA(3) structured XML draft locally in the browser.
 * Note: Intended as a drafting / integration preview — verify against the official MF XSD schema & e-signature before sending.
 */
export function buildKsefFa3Xml(
  data: InvoiceData,
  summary: InvoiceSummary
): string {
  const isoCurrency = mapCurrencyToIso(data.currency);
  const sellerNip = normalizeNipDigits(data.sellerNip);
  const buyerNip = normalizeNipDigits(data.buyerNip);
  const createdAt = `${data.issueDate || new Date().toISOString().slice(0, 10)}T12:00:00Z`;
  const isMargin = data.subtype === "margin-invoice";
  const isExempt = data.isVatExempt;

  const rate23 = summary.vatSummaryByRate.find((r) => r.label === "23%");
  const rate8 = summary.vatSummaryByRate.find((r) => r.label === "8%");
  const rate5 = summary.vatSummaryByRate.find((r) => r.label === "5%");
  const rate0 = summary.vatSummaryByRate.find((r) => r.label === "0%");
  const rateZw = summary.vatSummaryByRate.find((r) => r.label === "zw.");
  const rateNp = summary.vatSummaryByRate.find(
    (r) => r.label === "np." || r.label === "np"
  );
  const hasAnyExempt = isExempt || Boolean(rateZw);
  const needsForeignPlnVat = isoCurrency !== "PLN" && summary.nbpRate > 0;

  const summaryLines: string[] = [];
  if (!isMargin) {
    if (rate23) {
      summaryLines.push(`    <P_13_1>${rate23.net.toFixed(2)}</P_13_1>`);
      summaryLines.push(`    <P_14_1>${rate23.vat.toFixed(2)}</P_14_1>`);
      if (needsForeignPlnVat && rate23.vatPln !== null && rate23.vat > 0) {
        summaryLines.push(`    <P_14_1W>${rate23.vatPln.toFixed(2)}</P_14_1W>`);
      }
    }
    if (rate8) {
      summaryLines.push(`    <P_13_2>${rate8.net.toFixed(2)}</P_13_2>`);
      summaryLines.push(`    <P_14_2>${rate8.vat.toFixed(2)}</P_14_2>`);
      if (needsForeignPlnVat && rate8.vatPln !== null && rate8.vat > 0) {
        summaryLines.push(`    <P_14_2W>${rate8.vatPln.toFixed(2)}</P_14_2W>`);
      }
    }
    if (rate5) {
      summaryLines.push(`    <P_13_3>${rate5.net.toFixed(2)}</P_13_3>`);
      summaryLines.push(`    <P_14_3>${rate5.vat.toFixed(2)}</P_14_3>`);
      if (needsForeignPlnVat && rate5.vatPln !== null && rate5.vat > 0) {
        summaryLines.push(`    <P_14_3W>${rate5.vatPln.toFixed(2)}</P_14_3W>`);
      }
    }
    if (rate0) {
      if (data.euMode === "wdt") {
        summaryLines.push(`    <P_13_6_2>${rate0.net.toFixed(2)}</P_13_6_2>`);
      } else {
        summaryLines.push(`    <P_13_6_1>${rate0.net.toFixed(2)}</P_13_6_1>`);
      }
    }
    if (rateZw) {
      summaryLines.push(`    <P_13_7>${rateZw.net.toFixed(2)}</P_13_7>`);
    }
    if (rateNp) {
      if (data.euMode === "eu-services") {
        summaryLines.push(`    <P_13_9>${rateNp.net.toFixed(2)}</P_13_9>`);
      } else {
        summaryLines.push(`    <P_13_8>${rateNp.net.toFixed(2)}</P_13_8>`);
      }
    }
  } else {
    summaryLines.push(`    <P_13_11>${summary.totalGross.toFixed(2)}</P_13_11>`);
  }

  const linesXml = summary.rows
    .map((r, idx) => {
      const rateTag = isMargin
        ? null
        : mapTaxRateToKsef(r.effectiveVatRate, data.euMode, data.reverseCharge);
      return [
        "    <FaWiersz>",
        `      <NrWierszaFa>${idx + 1}</NrWierszaFa>`,
        `      <P_7>${escapeXml(r.name || "Pozycja")}</P_7>`,
        `      <P_8A>${escapeXml(r.unit || "szt.")}</P_8A>`,
        `      <P_8B>${r.qty}</P_8B>`,
        `      <P_9A>${r.unitNet.toFixed(2)}</P_9A>`,
        `      <P_11>${r.net.toFixed(2)}</P_11>`,
        rateTag ? `      <P_12>${rateTag}</P_12>` : "",
        needsForeignPlnVat && r.vat > 0
          ? `      <KursWaluty>${summary.nbpRate.toFixed(4)}</KursWaluty>`
          : "",
        "    </FaWiersz>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const correctionXml =
    data.subtype === "correction-invoice"
      ? [
          data.correctionReason
            ? `    <PrzyczynaKorekty>${escapeXml(data.correctionReason)}</PrzyczynaKorekty>`
            : "",
          "    <DaneFaKorygowanej>",
          `      <DataWystFaKorygowanej>${escapeXml(data.correctionRefDate || data.issueDate)}</DataWystFaKorygowanej>`,
          `      <NrFaKorygowanej>${escapeXml(data.correctionRefNumber || "BRAK")}</NrFaKorygowanej>`,
          "    </DaneFaKorygowanej>",
        ]
          .filter(Boolean)
          .join("\n")
      : "";

  const bankDigits = data.bankAccount.replace(/[\s-]/g, "").toUpperCase();
  const swiftClean = (data.swiftBic || "").trim().toUpperCase();
  const buyerParsedEu = parseEuVatId(data.buyerNip);
  const buyerNipValidation = data.buyerNip.trim() ? validateNip(data.buyerNip) : null;
  const isForeignEuBuyer = Boolean(
    buyerNipValidation?.isForeignEuVat && buyerParsedEu.isValidEuPrefix
  );
  const buyerCountryCode = isForeignEuBuyer ? buyerParsedEu.countryCode : "PL";

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/">',
    "  <Naglowek>",
    '    <KodFormularza kodSystemowy="FA (3)" wersjaSchemy="1-0E">FA</KodFormularza>',
    "    <WariantFormularza>3</WariantFormularza>",
    `    <DataWytworzeniaFa>${createdAt}</DataWytworzeniaFa>`,
    "    <SystemInfo>CalcuPDF Local Draft FA(3)</SystemInfo>",
    "  </Naglowek>",
    "  <Podmiot1>",
    "    <DaneIdentyfikacyjne>",
    `      <NIP>${escapeXml(sellerNip)}</NIP>`,
    `      <Nazwa>${escapeXml(data.sellerName)}</Nazwa>`,
    "    </DaneIdentyfikacyjne>",
    "    <Adres>",
    "      <KodKraju>PL</KodKraju>",
    `      <AdresL1>${escapeXml(data.sellerAddress)}</AdresL1>`,
    "    </Adres>",
    "  </Podmiot1>",
    "  <Podmiot2>",
    "    <DaneIdentyfikacyjne>",
    isForeignEuBuyer
      ? `      <KodUE>${escapeXml(buyerParsedEu.countryCode)}</KodUE>\n      <NrVatUE>${escapeXml(buyerParsedEu.vatNumber)}</NrVatUE>`
      : buyerNip
        ? `      <NIP>${escapeXml(buyerNip)}</NIP>`
        : "      <BrakID>1</BrakID>",
    `      <Nazwa>${escapeXml(data.buyerName)}</Nazwa>`,
    "    </DaneIdentyfikacyjne>",
    "    <Adres>",
    `      <KodKraju>${escapeXml(buyerCountryCode)}</KodKraju>`,
    `      <AdresL1>${escapeXml(data.buyerAddress)}</AdresL1>`,
    "    </Adres>",
    "  </Podmiot2>",
    "  <Fa>",
    `    <KodWaluty>${isoCurrency}</KodWaluty>`,
    `    <P_1>${escapeXml(data.issueDate)}</P_1>`,
    data.issuePlace ? `    <P_1M>${escapeXml(data.issuePlace)}</P_1M>` : "",
    `    <P_2>${escapeXml(data.docNumber)}</P_2>`,
    `    <P_6>${escapeXml(data.saleDate)}</P_6>`,
    ...summaryLines,
    `    <P_15>${summary.totalGross.toFixed(2)}</P_15>`,
    data.subtype === "advance-invoice" && summary.isForeignCurrencyVat && summary.nbpRate > 0
      ? `    <KursWalutyZ>${summary.nbpRate.toFixed(4)}</KursWalutyZ>`
      : "",
    "    <Adnotacje>",
    `      <P_16>${data.cashAccounting ? "1" : "2"}</P_16>`,
    "      <P_17>2</P_17>",
    `      <P_18>${data.reverseCharge ? "1" : "2"}</P_18>`,
    `      <P_18A>${data.splitPayment ? "1" : "2"}</P_18A>`,
    "      <Zwolnienie>",
    hasAnyExempt
      ? `        <P_19>1</P_19>\n        <P_19A>${escapeXml(data.vatExemptBasis || "Art. 113 ust. 1 ustawy o VAT")}</P_19A>`
      : "        <P_19N>1</P_19N>",
    "      </Zwolnienie>",
    "      <NoweSrodkiTransportu>",
    "        <P_22N>1</P_22N>",
    "      </NoweSrodkiTransportu>",
    "      <P_23>2</P_23>",
    isMargin
      ? buildMarginTagXml(data.marginScheme)
      : "      <PMarzy>\n        <P_PMarzyN>1</P_PMarzyN>\n      </PMarzy>",
    "    </Adnotacje>",
    `    <RodzajFaktury>${resolveRodzajFaktury(data.subtype)}</RodzajFaktury>`,
    correctionXml,
    data.advanceOrderRef
      ? `    <ZamowienieOpis>${escapeXml(data.advanceOrderRef)}</ZamowienieOpis>`
      : "",
    linesXml,
    "    <Platnosc>",
    data.paymentStatus === "Zapłacono"
      ? `      <Zaplacono>1</Zaplacono>\n      <DataZaplaty>${escapeXml(data.issueDate)}</DataZaplaty>`
      : `      <TerminPlatnosci>\n        <Termin>${escapeXml(data.dueDate)}</Termin>\n      </TerminPlatnosci>`,
    `      <FormaPlatnosci>${mapPaymentMethodToKsefCode(data.paymentMethod)}</FormaPlatnosci>`,
    bankDigits
      ? [
          "      <RachunekBankowy>",
          `        <NrRB>${escapeXml(bankDigits)}</NrRB>`,
          swiftClean ? `        <SWIFT>${escapeXml(swiftClean)}</SWIFT>` : "",
          "      </RachunekBankowy>",
        ]
          .filter(Boolean)
          .join("\n")
      : "",
    "    </Platnosc>",
    "  </Fa>",
    "</Faktura>",
  ]
    .filter((line) => line !== "")
    .join("\n");
}
