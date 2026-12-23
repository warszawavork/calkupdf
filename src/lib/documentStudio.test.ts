import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeInvoiceStepStates,
  computeOfferStepStates,
  computeStepProgressPercent,
  getAdjacentStepKey,
  getInvoiceLineReadouts,
  getOfferLineReadouts,
  resolveSaveStatusMeta,
} from "./documentStudio";
import { computeOfferSummary } from "./offerMath";
import { computeInvoiceSummary } from "./invoiceMath";
import { DEFAULT_OFFER_DATA, DEFAULT_OFFER_STYLE, OfferData } from "@/types/offer";
import { InvoiceData, INVOICE_SUBTYPE_META } from "@/types/invoice";
import { INVOICE_SUBTYPES } from "@/data/siteMap";

function makeOffer(overrides: Partial<OfferData> = {}): OfferData {
  return {
    ...DEFAULT_OFFER_DATA,
    ...overrides,
  };
}

function makeInvoice(overrides: Partial<InvoiceData> = {}): InvoiceData {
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
        qty: 2,
        unit: "kpl.",
        netPrice: 4250,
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

describe("documentStudio: resolveSaveStatusMeta", () => {
  it("returns honest Local-First Polish copy for all 5 statuses", () => {
    assert.equal(resolveSaveStatusMeta("idle", "pl").label, "Szkic lokalny");
    assert.equal(resolveSaveStatusMeta("dirty", "pl").label, "Niezapisane zmiany");
    assert.equal(resolveSaveStatusMeta("saving", "pl").label, "Zapisuję...");
    assert.equal(resolveSaveStatusMeta("saved", "pl").label, "Zapisano lokalnie");
    assert.equal(resolveSaveStatusMeta("error", "pl").label, "Wystąpił problem z zapisem");
    assert.equal(resolveSaveStatusMeta("error", "pl").tone, "error");
    assert.equal(resolveSaveStatusMeta("saved", "pl").tone, "sage");
  });

  it("returns English copy when lang is en", () => {
    assert.equal(resolveSaveStatusMeta("saved", "en").label, "Saved locally");
    assert.equal(resolveSaveStatusMeta("dirty", "en").label, "Unsaved changes");
    assert.equal(resolveSaveStatusMeta("error", "en").label, "Save failed");
  });

  it("never falsely mentions cloud sync or server persistence", () => {
    const statuses = ["idle", "dirty", "saving", "saved", "error"] as const;
    for (const s of statuses) {
      const pl = resolveSaveStatusMeta(s, "pl");
      const en = resolveSaveStatusMeta(s, "en");
      assert.doesNotMatch(`${pl.label} ${pl.ariaLabel}`, /chmur|ksef|wysłano|serwer/i);
      assert.doesNotMatch(`${en.label} ${en.ariaLabel}`, /cloud|ksef|synced|server/i);
    }
  });
});

describe("documentStudio: step states & progress", () => {
  it("computes offer steps with and without style step", () => {
    const withStyle = computeOfferStepStates(makeOffer(), DEFAULT_OFFER_STYLE, true);
    assert.equal(withStyle.length, 5);
    assert.ok(withStyle.every((s) => s.complete));
    assert.equal(computeStepProgressPercent(withStyle), 100);

    const withoutStyle = computeOfferStepStates(makeOffer(), DEFAULT_OFFER_STYLE, false);
    assert.equal(withoutStyle.length, 4);
    assert.ok(withoutStyle.every((s) => s.complete));
  });

  it("marks incomplete offer steps accurately", () => {
    const incomplete = makeOffer({
      companyName: "   ",
      clientName: "",
      items: [],
      notesText: "",
    });
    const steps = computeOfferStepStates(incomplete, DEFAULT_OFFER_STYLE, false);
    assert.equal(steps[0].complete, false);
    assert.equal(steps[1].complete, false);
    assert.equal(steps[2].complete, false);
    assert.equal(steps[3].complete, false);
    assert.equal(computeStepProgressPercent(steps), 0);
  });

  it("computes invoice steps including packing-slip buyer optionality and showPrices=false", () => {
    const packing = makeInvoice({
      subtype: "packing-slip",
      buyerName: "",
      showPrices: false,
    });
    const steps = computeInvoiceStepStates(packing, DEFAULT_OFFER_STYLE, "packing-slip");
    assert.equal(steps.length, 5);
    // Seller present + packing-slip makes buyer optional
    assert.equal(steps[1].complete, true);
    // showPrices=false hides currency summary in step 3
    assert.equal(steps[2].summary, "2 poz.");
    assert.equal(steps[3].summary, "Uwagi i dostawa");

    const vatMissingBuyer = makeInvoice({ subtype: "vat-invoice", buyerName: "" });
    const vatSteps = computeInvoiceStepStates(vatMissingBuyer, DEFAULT_OFFER_STYLE, "vat-invoice");
    assert.equal(vatSteps[1].complete, false);
  });

  it("computes progress percentages and empty-list guard", () => {
    assert.equal(computeStepProgressPercent([]), 0);
    const partial = computeOfferStepStates(
      makeOffer({ clientName: "", notesText: "" }),
      DEFAULT_OFFER_STYLE,
      false
    );
    assert.equal(computeStepProgressPercent(partial), 50);
  });

  it("navigates adjacent step keys cleanly including boundaries", () => {
    const steps = computeOfferStepStates(makeOffer(), DEFAULT_OFFER_STYLE, true);
    assert.equal(getAdjacentStepKey(steps, "s1", -1), null);
    assert.equal(getAdjacentStepKey(steps, "s1", 1), "s2");
    assert.equal(getAdjacentStepKey(steps, "s3", 1), "s4");
    assert.equal(getAdjacentStepKey(steps, "s5", 1), null);
    assert.equal(getAdjacentStepKey(steps, "s5", -1), "s4");

    const fourSteps = computeOfferStepStates(makeOffer(), DEFAULT_OFFER_STYLE, false);
    assert.equal(getAdjacentStepKey(fourSteps, "s4", 1), null);
    assert.equal(getAdjacentStepKey(fourSteps, "s5", 1), null);
  });
});

describe("documentStudio: line readouts delegate strictly to existing math engines", () => {
  it("offer readouts match computeOfferSummary and format Polish currency cleanly", () => {
    const offer = makeOffer({
      discountPercent: 10,
      items: [
        {
          id: "row-1",
          title: "Projekt",
          description: "",
          quantity: 1,
          unit: "kpl.",
          netPrice: 8500,
          vatRate: 23,
        },
        {
          id: "row-2",
          title: "Usługa",
          description: "",
          quantity: 2,
          unit: "szt.",
          netPrice: 500,
          vatRate: 8,
          itemDiscountPercent: 20,
        },
      ],
    });
    const summary = computeOfferSummary(offer);
    const readouts = getOfferLineReadouts(offer);
    assert.equal(readouts.size, summary.calculatedItems.length);

    for (const item of summary.calculatedItems) {
      const r = readouts.get(item.id);
      assert.ok(r);
      assert.equal(r.net, item.net);
      assert.equal(r.vat, item.vatAmount);
      assert.equal(r.gross, item.gross);
    }
    assert.match(readouts.get("row-1")!.formattedNet.replace(/\u00a0/g, " "), /8 500,00 zł/);
  });

  it("invoice readouts match computeInvoiceSummary for standard, VAT exempt, and margin invoices", () => {
    const standard = makeInvoice({ discountPercent: 5 });
    const stdSummary = computeInvoiceSummary(standard);
    const stdReadouts = getInvoiceLineReadouts(standard);
    assert.equal(stdReadouts.size, stdSummary.rows.length);
    for (const row of stdSummary.rows) {
      const r = stdReadouts.get(row.id);
      assert.ok(r);
      assert.equal(r.net, row.net);
      assert.equal(r.vat, row.vat);
      assert.equal(r.gross, row.gross);
    }
    assert.match(stdReadouts.get("1")!.formattedNet.replace(/\u00a0/g, " "), /8 075,00 zł/);

    const exempt = makeInvoice({ isVatExempt: true, vatExemptBasis: "art. 113 ust. 1" });
    const exemptReadouts = getInvoiceLineReadouts(exempt);
    assert.equal(exemptReadouts.get("1")!.vat, 0);
    assert.equal(exemptReadouts.get("1")!.gross, exemptReadouts.get("1")!.net);

    const margin = makeInvoice({
      subtype: "margin-invoice",
      items: [
        {
          id: "m1",
          name: "Samochód używany",
          qty: 1,
          unit: "szt.",
          netPrice: 50000,
          vatRate: "np",
        },
      ],
    });
    const marginSummary = computeInvoiceSummary(margin);
    const marginReadouts = getInvoiceLineReadouts(margin);
    assert.equal(marginReadouts.get("m1")!.net, marginSummary.rows[0].net);
    assert.equal(marginReadouts.get("m1")!.vat, marginSummary.rows[0].vat);
    assert.equal(marginReadouts.get("m1")!.gross, marginSummary.rows[0].gross);
  });
});

describe("documentStudio: all 9 invoice subtypes remain registered", () => {
  it("preserves all 9 real invoice subtypes in siteMap and INVOICE_SUBTYPE_META", () => {
    const expectedIds = [
      "vat-invoice",
      "correction-invoice",
      "advance-invoice",
      "margin-invoice",
      "proforma",
      "receipt",
      "purchase-order",
      "packing-slip",
      "custom-doc",
    ];
    assert.equal(INVOICE_SUBTYPES.length, 9);
    const mapIds = INVOICE_SUBTYPES.map((s) => s.id);
    for (const id of expectedIds) {
      assert.ok(mapIds.includes(id), `Missing subtype ${id} in INVOICE_SUBTYPES`);
      assert.ok(id in INVOICE_SUBTYPE_META, `Missing subtype ${id} in INVOICE_SUBTYPE_META`);
    }
  });
});
