import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildDemoCarContractPayload,
  buildDemoCmrPayload,
  buildDemoInvoiceData,
  buildDemoOfferData,
  buildDemoProtocolPayload,
  buildEmptyCarContractPayload,
  buildEmptyCmrPayload,
  buildEmptyInvoiceData,
  buildEmptyOfferData,
  buildEmptyProtocolPayload,
  detectDemoDataMarkers,
  evaluateGeneratorValidation,
} from "./demoMode";

describe("demoMode: Clean Empty Defaults vs Explicit DEMO Payloads", () => {
  const today = "2026-12-26";

  it("empty initializers never contain fake people, companies, or DEMO markers", () => {
    const emptyOffer = buildEmptyOfferData(today);
    assert.equal(emptyOffer.companyName, "");
    assert.equal(emptyOffer.clientName, "");
    assert.equal(
      detectDemoDataMarkers([
        emptyOffer.companyName,
        emptyOffer.clientName,
        emptyOffer.contactEmail,
        emptyOffer.notesText,
      ]).length,
      0
    );

    const emptyInv = buildEmptyInvoiceData("vat-invoice", today);
    assert.equal(emptyInv.sellerName, "");
    assert.equal(emptyInv.buyerName, "");
    assert.equal(emptyInv.bankAccount, "");
    assert.equal(
      detectDemoDataMarkers([
        emptyInv.sellerName,
        emptyInv.buyerName,
        emptyInv.bankAccount,
      ]).length,
      0
    );

    const emptyCmr = buildEmptyCmrPayload(today);
    assert.equal(emptyCmr.sender, "");
    assert.equal(emptyCmr.consignee, "");
    assert.equal(emptyCmr.carrier, "");

    const emptyProto = buildEmptyProtocolPayload(today);
    assert.equal(emptyProto.contractor, "");
    assert.equal(emptyProto.client, "");

    const emptyCar = buildEmptyCarContractPayload();
    assert.equal(emptyCar.sellerName, "");
    assert.equal(emptyCar.buyerName, "");
    assert.equal(emptyCar.carBrandModel, "");
  });

  it("DEMO builders populate complete realistic data and trigger demo-marker protection", () => {
    const demoOffer = buildDemoOfferData(today);
    assert.ok(demoOffer.items.length >= 2);
    assert.ok(
      detectDemoDataMarkers([demoOffer.companyName, demoOffer.contactEmail, demoOffer.notesText])
        .length > 0
    );

    const demoInv = buildDemoInvoiceData("vat-invoice", today);
    assert.ok(demoInv.items.length >= 2);
    assert.ok(
      detectDemoDataMarkers([demoInv.sellerName, demoInv.buyerName, demoInv.bankAccount]).length > 0
    );

    const demoCmr = buildDemoCmrPayload(today);
    assert.ok(detectDemoDataMarkers([demoCmr.sender, demoCmr.consignee, demoCmr.carrier]).length > 0);

    const demoProto = buildDemoProtocolPayload(today);
    assert.ok(detectDemoDataMarkers([demoProto.location, demoProto.contractor, demoProto.client]).length > 0);

    const demoCar = buildDemoCarContractPayload();
    assert.ok(detectDemoDataMarkers([demoCar.sellerName, demoCar.buyerName]).length > 0);
  });

  it("evaluates real field completion accurately without falsely showing 100%", () => {
    const incomplete = evaluateGeneratorValidation([
      { fieldId: "f1", label: "Firma", valid: true, message: "Brak firmy" },
      { fieldId: "f2", label: "Klient", valid: false, message: "Brak klienta" },
      { fieldId: "f3", label: "Pozycje", valid: false, message: "Brak pozycji" },
      { fieldId: "f4", label: "Numer", valid: true, message: "Brak numeru" },
    ]);
    assert.equal(incomplete.isValid, false);
    assert.equal(incomplete.completedRequired, 2);
    assert.equal(incomplete.totalRequired, 4);
    assert.equal(incomplete.progressPercent, 50);
    assert.equal(incomplete.issues.length, 2);
    assert.equal(incomplete.issues[0]?.fieldId, "f2");

    const complete = evaluateGeneratorValidation([
      { fieldId: "f1", label: "Firma", valid: true, message: "Brak firmy" },
      { fieldId: "f2", label: "Klient", valid: true, message: "Brak klienta" },
    ]);
    assert.equal(complete.isValid, true);
    assert.equal(complete.progressPercent, 100);
    assert.equal(complete.issues.length, 0);
  });
});
