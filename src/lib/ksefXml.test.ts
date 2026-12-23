import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildKsefFa3Xml, getKsefReadinessIssues } from "./ksefXml";
import { computeInvoiceSummary } from "./invoiceMath";
import { InvoiceData } from "@/types/invoice";

function sampleInvoice(overrides: Partial<InvoiceData> = {}): InvoiceData {
  return {
    subtype: "vat-invoice",
    docNumber: "FV/2026/12/001",
    customBadge: "FAKTURA VAT",
    showPrices: true,
    issuePlace: "Warszawa",
    issueDate: "2026-12-20",
    saleDate: "2026-12-20",
    dueDate: "2027-01-03",
    sellerName: 'ACME & "Beta" <Sp. z o.o.>',
    sellerNip: "123-456-32-18",
    sellerAddress: "ul. Testowa 1, 00-001 Warszawa",
    buyerName: "KLIENT S.A.",
    buyerNip: "111-111-11-11",
    buyerAddress: "ul. Główna 2, 30-001 Kraków",
    currency: "zł",
    discountPercent: 0,
    nbpExchangeRate: 4.3,
    nbpTableInfo: "",
    items: [
      {
        id: "1",
        name: "Usługa & Konsulting",
        qty: 1,
        unit: "kpl.",
        netPrice: 1000,
        vatRate: 23,
      },
    ],
    paymentMethod: "Przelew bankowy",
    paymentStatus: "Do zapłaty",
    paidAmount: 0,
    bankAccount: "PL 61 1090 1014 0000 0712 1981 2874",
    isVatExempt: false,
    vatExemptBasis: "",
    splitPayment: false,
    cashAccounting: false,
    reverseCharge: false,
    notes: "",
    issuerSignatureLabel: "Wystawca",
    buyerSignatureLabel: "Odbiorca",
    ...overrides,
  };
}

describe("ksefXml FA(3) draft builder", () => {
  it("escapes XML special characters and sets FA(3) header & RodzajFaktury", () => {
    const inv = sampleInvoice();
    const xml = buildKsefFa3Xml(inv, computeInvoiceSummary(inv));

    assert.ok(xml.includes('kodSystemowy="FA (3)"'));
    assert.ok(xml.includes("<RodzajFaktury>VAT</RodzajFaktury>"));
    assert.ok(xml.includes("ACME &amp; &quot;Beta&quot; &lt;Sp. z o.o.&gt;"));
    assert.ok(xml.includes("Usługa &amp; Konsulting"));
    assert.ok(xml.includes("<P_13_1>1000.00</P_13_1>"));
    assert.ok(xml.includes("<P_14_1>230.00</P_14_1>"));
    assert.ok(xml.includes("<P_15>1230.00</P_15>"));
    assert.ok(xml.includes("<NrRB>PL61109010140000071219812874</NrRB>"));
  });

  it("emits KOR tags for correction-invoice and ZAL for advance-invoice", () => {
    const kor = sampleInvoice({
      subtype: "correction-invoice",
      correctionRefNumber: "FV/2026/11/099",
      correctionRefDate: "2026-11-30",
      correctionReason: "Rabat posprzedażowy",
    });
    const korXml = buildKsefFa3Xml(kor, computeInvoiceSummary(kor));
    assert.ok(korXml.includes("<RodzajFaktury>KOR</RodzajFaktury>"));
    assert.ok(korXml.includes("<NrFaKorygowanej>FV/2026/11/099</NrFaKorygowanej>"));
    assert.ok(korXml.includes("<PrzyczynaKorekty>Rabat posprzedażowy</PrzyczynaKorekty>"));

    const zal = sampleInvoice({
      subtype: "advance-invoice",
      advanceOrderRef: "ZAM/2026/12/05",
    });
    const zalXml = buildKsefFa3Xml(zal, computeInvoiceSummary(zal));
    assert.ok(zalXml.includes("<RodzajFaktury>ZAL</RodzajFaktury>"));
    assert.ok(zalXml.includes("<ZamowienieOpis>ZAM/2026/12/05</ZamowienieOpis>"));
  });

  it("flags missing correction ref and invalid NIP in readiness check", () => {
    const korMissing = sampleInvoice({
      subtype: "correction-invoice",
      sellerNip: "123-456-78-90",
      correctionRefNumber: "",
    });
    const issues = getKsefReadinessIssues(korMissing, computeInvoiceSummary(korMissing));
    assert.ok(issues.some((i) => i.level === "error" && i.message.includes("NIP Sprzedawcy")));
    assert.ok(issues.some((i) => i.level === "error" && i.message.includes("faktury pierwotnej")));
  });

  it("emits KodUE/NrVatUE, P_13_6_2 (WDT), P_13_9 (np) and SWIFT in FA(3) and passes KSeF validator", async () => {
    const { validateKsefFa3Xml } = await import("./ksefValidator");

    const wdtInv = sampleInvoice({
      euMode: "wdt",
      sellerNip: "PL1234563218",
      buyerNip: "DE123456789",
      swiftBic: "BPKOPLPW",
      items: [{ id: "1", name: "Okna PVC", qty: 2, unit: "szt.", netPrice: 2500, vatRate: 0 }],
    });
    const wdtXml = buildKsefFa3Xml(wdtInv, computeInvoiceSummary(wdtInv));
    assert.ok(wdtXml.includes("<KodUE>DE</KodUE>"));
    assert.ok(wdtXml.includes("<NrVatUE>123456789</NrVatUE>"));
    assert.ok(wdtXml.includes("<KodKraju>DE</KodKraju>"));
    assert.ok(wdtXml.includes("<P_13_6_2>5000.00</P_13_6_2>"));
    assert.ok(wdtXml.includes("<SWIFT>BPKOPLPW</SWIFT>"));

    const validation = validateKsefFa3Xml(wdtXml);
    assert.equal(validation.valid, true);
    assert.equal(validation.summary.buyerNipValid, true);
  });

  it("emits FA(3) compliant P_12 np II / np I and PMarzy choice tags", () => {
    const euSvc = sampleInvoice({
      euMode: "eu-services",
      buyerNip: "DE123456789",
      items: [{ id: "1", name: "SaaS consulting", qty: 1, unit: "usł.", netPrice: 500, vatRate: "np" }],
    });
    const euSvcXml = buildKsefFa3Xml(euSvc, computeInvoiceSummary(euSvc));
    assert.ok(euSvcXml.includes("<P_12>np II</P_12>"));
    assert.ok(euSvcXml.includes("<P_13_9>500.00</P_13_9>"));

    const otherNp = sampleInvoice({
      euMode: "none",
      items: [{ id: "1", name: "Export service", qty: 1, unit: "usł.", netPrice: 300, vatRate: "np" }],
    });
    const otherNpXml = buildKsefFa3Xml(otherNp, computeInvoiceSummary(otherNp));
    assert.ok(otherNpXml.includes("<P_12>np I</P_12>"));
    assert.ok(otherNpXml.includes("<P_13_8>300.00</P_13_8>"));
    assert.ok(!otherNpXml.includes("<P_13_9>"));

    const marginUsed = sampleInvoice({
      subtype: "margin-invoice",
      marginScheme: "used-goods",
      items: [{ id: "1", name: "Auto używane", qty: 1, unit: "szt.", netPrice: 10000, vatRate: 0 }],
    });
    const marginUsedXml = buildKsefFa3Xml(marginUsed, computeInvoiceSummary(marginUsed));
    assert.ok(marginUsedXml.includes("<P_PMarzy_3_1>1</P_PMarzy_3_1>"));
    assert.ok(!marginUsedXml.includes("<P_PMarzyOpis>"));
    assert.ok(!marginUsedXml.includes("<P_12>"));

    const marginTour = sampleInvoice({
      subtype: "margin-invoice",
      marginScheme: "tourism",
      items: [{ id: "1", name: "Wycieczka", qty: 1, unit: "szt.", netPrice: 2000, vatRate: 0 }],
    });
    assert.ok(
      buildKsefFa3Xml(marginTour, computeInvoiceSummary(marginTour)).includes("<P_PMarzy_2>1</P_PMarzy_2>")
    );
  });

  it("emits P_14_1W, KursWaluty, NoweSrodkiTransportu/P_23, FormaPlatnosci, and per-row zw. Zwolnienie", async () => {
    const { validateKsefFa3Xml } = await import("./ksefValidator");
    const eurInv = sampleInvoice({
      currency: "EUR",
      nbpExchangeRate: 4.3,
      paymentMethod: "Przelew bankowy",
      items: [
        { id: "1", name: "Usługa EUR", qty: 1, unit: "usł.", netPrice: 1000, vatRate: 23 },
        { id: "2", name: "Szkolenie zwolnione", qty: 1, unit: "usł.", netPrice: 200, vatRate: "zw" },
      ],
      vatExemptBasis: "Art. 43 ust. 1 pkt 29 ustawy o VAT",
    });
    const xml = buildKsefFa3Xml(eurInv, computeInvoiceSummary(eurInv));
    assert.ok(xml.includes("<P_14_1W>989.00</P_14_1W>"));
    assert.ok(xml.includes("<KursWaluty>4.3000</KursWaluty>"));
    assert.ok(xml.includes("<P_22N>1</P_22N>"));
    assert.ok(xml.includes("<P_23>2</P_23>"));
    assert.ok(xml.includes("<FormaPlatnosci>6</FormaPlatnosci>"));
    assert.ok(xml.includes("<P_19>1</P_19>"));
    assert.ok(xml.includes("Art. 43 ust. 1 pkt 29"));

    const validation = validateKsefFa3Xml(xml);
    assert.equal(validation.valid, true);
    assert.equal(validation.warnings.length, 0);
  });
});

