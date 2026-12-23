import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeInvoiceSummary,
  getInvoiceComplianceIssues,
  incrementInvoiceDocNumber,
  validateAnyIban,
  validateNip,
  validatePolishIban,
} from "./invoiceMath";
import { InvoiceData } from "@/types/invoice";
import { amountToPolishWords } from "./numberToPolishWords";

function makeBaseInvoice(overrides: Partial<InvoiceData> = {}): InvoiceData {
  return {
    subtype: "vat-invoice",
    docNumber: "FV/2026/12/001",
    customBadge: "FAKTURA VAT",
    showPrices: true,
    issuePlace: "Warszawa",
    issueDate: "2026-12-20",
    saleDate: "2026-12-20",
    dueDate: "2027-01-03",
    sellerName: "TWOJA FIRMA SP. Z O.O.",
    sellerNip: "123-456-32-18",
    sellerAddress: "ul. Przykładowa 12, 00-001 Warszawa",
    sellerPhone: "+48 500 000 000",
    sellerEmail: "biuro@twojafirma.pl",
    buyerName: "KLIENT BIZNESOWY SP. Z O.O.",
    buyerNip: "111-111-11-11",
    buyerAddress: "ul. Odbiorcza 5, 30-001 Kraków",
    currency: "zł",
    discountPercent: 0,
    nbpExchangeRate: 4.3,
    nbpTableInfo: "",
    items: [
      {
        id: "1",
        name: "Usługa projektowa",
        qty: 1,
        unit: "kpl.",
        netPrice: 2500,
        vatRate: 23,
      },
      {
        id: "2",
        name: "Książki branżowe",
        qty: 2,
        unit: "szt.",
        netPrice: 100,
        vatRate: 5,
      },
    ],
    paymentMethod: "Przelew bankowy",
    paymentStatus: "Do zapłaty",
    paidAmount: 0,
    bankAccount: "PL 00 0000 0000 0000 0000 0000 0000",
    isVatExempt: false,
    vatExemptBasis: "",
    splitPayment: false,
    cashAccounting: false,
    reverseCharge: false,
    notes: "",
    issuerSignatureLabel: "Osoba upoważniona do wystawienia",
    buyerSignatureLabel: "Osoba upoważniona do odbioru",
    ...overrides,
  };
}

describe("validateNip", () => {
  it("accepts valid Polish 10-digit NIPs and EU VAT numbers", () => {
    assert.equal(validateNip("123-456-32-18").valid, true);
    assert.equal(validateNip("PL1234563218").valid, true);
    assert.equal(validateNip("DE123456789").valid, true);
    assert.equal(validateNip("DE123456789").isForeignEuVat, true);
    assert.equal(validateNip("GB123456789").valid, true);
    assert.equal(validateNip("GB123456789").isForeignEuVat, false);
    assert.equal(validateNip("CHE-123.456.789").valid, true);
    assert.equal(validateNip("US123456789").valid, true);
  });

  it("validates international ISO 13616 IBANs via mod-97", () => {
    assert.equal(validateAnyIban("DE89 3704 0044 0532 0130 00").valid, true);
    assert.equal(validateAnyIban("GB29 NWBK 6016 1331 9268 19").valid, true);
    assert.equal(validateAnyIban("CH93 0076 2011 6238 5295 7").valid, true);
    assert.equal(validateAnyIban("DE89 3704 0044 0532 0130 99").valid, false);
  });

  it("rejects malformed or wrong-checksum Polish NIPs", () => {
    assert.equal(validateNip("123-456-78-90").valid, false);
    assert.equal(validateNip("12345").valid, false);
    assert.equal(validateNip("").valid, false);
  });
});

describe("computeInvoiceSummary & Polish Art. 106e compliance", () => {
  it("computes multi-rate VAT buckets cleanly with no rounding drift", () => {
    const summary = computeInvoiceSummary(makeBaseInvoice());
    assert.equal(summary.totalNet, 2700);
    assert.equal(summary.totalVat, 585); // 575 + 10
    assert.equal(summary.totalGross, 3285);
    assert.equal(summary.vatSummaryByRate.length, 2);
    assert.equal(summary.vatSummaryByRate[0].vat, 575);
    assert.equal(summary.vatSummaryByRate[1].vat, 10);
    assert.equal(summary.remainingToPay, 3285);
  });

  it("enforces VAT-exempt rules: strips VAT to 0, forces zw. rate, and updates badge to FAKTURA", () => {
    const inv = makeBaseInvoice({
      isVatExempt: true,
      vatExemptBasis: "Art. 113 ust. 1 ustawy o VAT",
    });
    const summary = computeInvoiceSummary(inv);
    assert.equal(summary.totalNet, 2700);
    assert.equal(summary.totalVat, 0);
    assert.equal(summary.totalGross, 2700);
    assert.equal(summary.effectiveBadge, "FAKTURA");
    assert.equal(summary.vatSummaryByRate[0].label, "zw.");
  });

  it("applies global discount percentage cleanly before VAT", () => {
    const inv = makeBaseInvoice({
      discountPercent: 10,
      items: [{ id: "1", name: "Usługa IT", qty: 1, unit: "kpl.", netPrice: 1000, vatRate: 23 }],
    });
    const summary = computeInvoiceSummary(inv);
    assert.equal(summary.subtotalNet, 1000);
    assert.equal(summary.discountNetAmount, 100);
    assert.equal(summary.totalNet, 900);
    assert.equal(summary.totalVat, 207);
    assert.equal(summary.totalGross, 1107);
  });

  it("calculates mandatory PLN VAT conversion in foreign currency (Art. 106e ust. 11)", () => {
    const inv = makeBaseInvoice({
      currency: "EUR",
      nbpExchangeRate: 4.3,
      items: [{ id: "1", name: "Konsulting", qty: 1, unit: "usł.", netPrice: 1000, vatRate: 23 }],
    });
    const summary = computeInvoiceSummary(inv);
    assert.equal(summary.isForeignCurrencyVat, true);
    assert.equal(summary.totalVat, 230); // EUR
    assert.equal(summary.totalVatPln, 989); // 230 * 4.30 PLN
  });

  it("tracks partial and full payment balances accurately", () => {
    const partial = computeInvoiceSummary(
      makeBaseInvoice({ paymentStatus: "Częściowo opłacono", paidAmount: 1000 })
    );
    assert.equal(partial.paidAmount, 1000);
    assert.equal(partial.remainingToPay, 2285);

    const paid = computeInvoiceSummary(
      makeBaseInvoice({ paymentStatus: "Zapłacono", paidAmount: 0 })
    );
    assert.equal(paid.paidAmount, 3285);
    assert.equal(paid.remainingToPay, 0);
  });

  it("detects missing exempt legal basis, missing NBP rate, and MPP > 15 000 zł hint", () => {
    const missingBasis = makeBaseInvoice({ isVatExempt: true, vatExemptBasis: "" });
    const issues1 = getInvoiceComplianceIssues(missingBasis, computeInvoiceSummary(missingBasis));
    assert.ok(issues1.some((i) => i.message.includes("podstawę prawną")));

    const missingNbp = makeBaseInvoice({ currency: "EUR", nbpExchangeRate: 0 });
    const issues2 = getInvoiceComplianceIssues(missingNbp, computeInvoiceSummary(missingNbp));
    assert.ok(issues2.some((i) => i.message.includes("kurs NBP")));

    const exact15k = makeBaseInvoice({
      items: [{ id: "1", name: "Prace", qty: 1, unit: "kpl.", netPrice: 15000, vatRate: 0 }],
    });
    const issuesExact = getInvoiceComplianceIssues(exact15k, computeInvoiceSummary(exact15k));
    assert.ok(!issuesExact.some((i) => i.message.includes("Mechanizm podzielonej płatności")));

    const mppHintInv = makeBaseInvoice({
      items: [{ id: "1", name: "Prace", qty: 1, unit: "kpl.", netPrice: 15000, vatRate: 23 }],
    });
    const issues3 = getInvoiceComplianceIssues(mppHintInv, computeInvoiceSummary(mppHintInv));
    assert.ok(issues3.some((i) => i.message.includes("Mechanizm podzielonej płatności")));
  });

  it("formats amount in Polish words and increments document numbers", () => {
    assert.equal(amountToPolishWords(3285.5, "zł"), "trzy tysiące dwieście osiemdziesiąt pięć zł 50/100");
    assert.equal(incrementInvoiceDocNumber("FV/2026/12/001", "vat-invoice"), "FV/2026/12/002");
    assert.equal(incrementInvoiceDocNumber("PRO/2026/12/009", "proforma"), "PRO/2026/12/010");
  });

  it("validates Polish NRB/IBAN using mod-97 and detects template placeholder", () => {
    assert.equal(validatePolishIban("PL 61 1090 1014 0000 0712 1981 2874").valid, true);
    assert.equal(validatePolishIban("61109010140000071219812874").valid, true);
    assert.equal(validatePolishIban("PL 00 0000 0000 0000 0000 0000 0000").isPlaceholder, true);
    assert.equal(validatePolishIban("PL 61 1090 1014 0000 0712 1981 2875").valid, false);
    assert.equal(validatePolishIban("PL 12345").valid, false);
  });

  it("handles margin-invoice (0 separate VAT, marża label) and correction/advance checks", () => {
    const margin = makeBaseInvoice({
      subtype: "margin-invoice",
      marginScheme: "used-goods",
      items: [{ id: "1", name: "Auto używane", qty: 1, unit: "szt.", netPrice: 40000, vatRate: 23 }],
    });
    const mSummary = computeInvoiceSummary(margin);
    assert.equal(mSummary.totalVat, 0);
    assert.equal(mSummary.totalGross, 40000);
    assert.equal(mSummary.rows[0].vatLabel, "marża");

    const korMissing = makeBaseInvoice({ subtype: "correction-invoice", correctionRefNumber: "" });
    const kIssues = getInvoiceComplianceIssues(korMissing, computeInvoiceSummary(korMissing));
    assert.ok(kIssues.some((i) => i.message.includes("faktury pierwotnej")));

    const advMissing = makeBaseInvoice({ subtype: "advance-invoice", advanceOrderRef: "" });
    const aIssues = getInvoiceComplianceIssues(advMissing, computeInvoiceSummary(advMissing));
    assert.ok(aIssues.some((i) => i.message.includes("zamówienia lub umowy")));
  });

  it("enforces EU Directive 2006/112/EC compliance checks for WDT and EU reverse charge", () => {
    const wdtInvalid = makeBaseInvoice({
      euMode: "wdt",
      sellerNip: "123-456-32-18",
      buyerNip: "XX123456",
      items: [{ id: "1", name: "Towar UE", qty: 1, unit: "szt.", netPrice: 5000, vatRate: 23 }],
    });
    const issues = getInvoiceComplianceIssues(wdtInvalid, computeInvoiceSummary(wdtInvalid));
    assert.ok(issues.some((i) => i.message.includes("prefiks VAT-UE")));
    assert.ok(issues.some((i) => i.message.includes("numer VAT-UE Nabywcy")));
    assert.ok(issues.some((i) => i.message.includes("stawkę 0% VAT")));

    const euValid = makeBaseInvoice({
      euMode: "eu-services",
      sellerNip: "PL1234563218",
      buyerNip: "DE123456789",
      reverseCharge: true,
      items: [{ id: "1", name: "IT Consulting", qty: 1, unit: "kpl.", netPrice: 2000, vatRate: "np" }],
    });
    const okIssues = getInvoiceComplianceIssues(euValid, computeInvoiceSummary(euValid));
    assert.equal(okIssues.filter((i) => i.level === "warning").length, 0);
  });

  it("treats both 'zł' and 'PLN' as domestic currency and flags missing saleDate", () => {
    const plnInv = makeBaseInvoice({ currency: "PLN", nbpExchangeRate: 0 });
    const plnSummary = computeInvoiceSummary(plnInv);
    assert.equal(plnSummary.isForeignCurrencyVat, false);
    assert.equal(plnSummary.totalVatPln, null);

    const noSaleDate = makeBaseInvoice({ saleDate: "" });
    const issues = getInvoiceComplianceIssues(noSaleDate, computeInvoiceSummary(noSaleDate));
    assert.ok(issues.some((i) => i.level === "warning" && i.message.includes("daty sprzedaży")));
  });
});

