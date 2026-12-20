import test from "node:test";
import assert from "node:assert/strict";
import { buildVectorDocumentPdf } from "./serverPdf";

test("buildVectorDocumentPdf generates non-empty multi-page PDF binary", () => {
  const items = Array.from({ length: 48 }, (_, i) => ({
    name: `Pozycja budowlana nr ${i + 1} — wykonanie prac wykończeniowych`,
    qty: 2,
    unit: "m2",
    unitPrice: 120,
    total: 240,
  }));
  const buf = buildVectorDocumentPdf({
    title: "OFERTA HANDLOWA",
    docNumber: "OF/2026/12",
    issueDate: "2026-12-20",
    dueDate: "2027-01-03",
    sellerName: "Firma Budowlana Sp. z o.o.",
    buyerName: "Jan Kowalski",
    paymentMethod: "Przelew bankowy",
    bankAccount: "PL 61 1090 1014 0000 0712 1981 2874",
    accentColor: "#D97706",
    currency: "PLN",
    items,
    vatSummary: [{ rateLabel: "23%", net: 11520, vat: 2649.6, gross: 14169.6 }],
    totalNet: 11520,
    totalVat: 2649.6,
    totalGross: 14169.6,
  });
  const bytes = new Uint8Array(buf);
  assert.ok(bytes.byteLength > 2000);
  // Check PDF magic header "%PDF-"
  assert.equal(String.fromCharCode(...bytes.slice(0, 5)), "%PDF-");
});
