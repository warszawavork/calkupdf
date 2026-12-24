import test from "node:test";
import assert from "node:assert/strict";
import { buildDocumentEmailDraft } from "./emailTemplate";

test("buildDocumentEmailDraft formats Polish invoice and English quote cleanly", () => {
  const plInv = buildDocumentEmailDraft({
    kind: "invoice",
    lang: "pl",
    docNumber: "FV/2026/12/001",
    recipientName: "Jan Kowalski",
    senderName: "Studio Beta Sp. z o.o.",
    totalGrossLabel: "4 182,00 zł",
    dueDateOrValidity: "2027-01-03",
    bankAccount: "PL 12 3456 7890",
  });
  assert.equal(plInv.subject, "Faktura FV/2026/12/001 - Studio Beta Sp. z o.o.");
  assert.ok(plInv.body.includes("4 182,00 zł"));
  assert.ok(plInv.body.includes("2027-01-03"));
  assert.ok(plInv.body.includes("PL 12 3456 7890"));

  const enOffer = buildDocumentEmailDraft({
    kind: "offer",
    lang: "en",
    docNumber: "OF/2026/05",
    senderName: "Apex Build",
    totalGrossLabel: "1 500.00 EUR",
    dueDateOrValidity: "14 days",
  });
  assert.equal(enOffer.subject, "Quote / Proposal OF/2026/05 - Apex Build");
  assert.ok(enOffer.body.includes("1 500.00 EUR"));
  assert.ok(enOffer.body.includes("14 days"));
});
