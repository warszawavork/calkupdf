import test from "node:test";
import assert from "node:assert/strict";
import {
  autoDetectContractFields,
  extractConditionalClauses,
  extractContractFields,
  paginateBlocksIntoA4Pages,
  reflowUploadedContractText,
  renderFilledContract,
  resolveConditionalClauses,
  STARTER_CONTRACT_TEMPLATES,
} from "./smartContractFiller";

test("extractContractFields parses {{}}, [], <> and deduplicates repeated placeholders", () => {
  const raw =
    "Umowa dla {{Nazwa firmy}} z dnia [Data]. Strona {{Nazwa firmy}} akceptuje <Kwota>.";
  const parsed = extractContractFields(raw);
  assert.equal(parsed.fields.length, 3);
  assert.equal(parsed.fields[0].label, "Nazwa firmy");
  assert.equal(parsed.fields[0].occurrences, 2);
  assert.equal(parsed.fields[1].inputType, "date");

  const filled = renderFilledContract(parsed, {
    nazwa_firmy: "Norvil Sp. z o.o.",
    data: "2026-12-30",
    kwota: "12 000 zł",
  });
  assert.equal(
    filled,
    "Umowa dla Norvil Sp. z o.o. z dnia 2026-12-30. Strona Norvil Sp. z o.o. akceptuje 12 000 zł."
  );
});

test("extractContractFields infers context labels for dotted and underscored blanks", () => {
  const raw = "Zawarta dnia ........ w miejscowości ______. PESEL: ..........";
  const parsed = extractContractFields(raw);
  assert.equal(parsed.fields.length, 3);
  assert.match(parsed.fields[0].label, /Data/i);
  assert.match(parsed.fields[1].label, /Miejscowość/i);
  assert.match(parsed.fields[2].label, /PESEL/i);
});

test("extractContractFields groups sections, party roles, NIP flags, and structured blocks", () => {
  const resolved = resolveConditionalClauses(STARTER_CONTRACT_TEMPLATES[0].text, {});
  const parsed = extractContractFields(resolved);

  assert.ok(parsed.sections.length >= 4, "Should group into Meta, Parties, Scope, Finance");
  assert.equal(parsed.blocks[0]?.kind, "title");
  assert.ok(parsed.blocks.some((b) => b.kind === "section_heading"));

  const nipField = parsed.fields.find((f) => f.isNipField);
  assert.ok(nipField, "Umowa Zlecenie should flag NIP field for GUS lookup");
  assert.equal(nipField?.partyRole, "party1");
});

test("STARTER_CONTRACT_TEMPLATES all parse cleanly and fill 100% with demoValues", () => {
  assert.equal(STARTER_CONTRACT_TEMPLATES.length, 4);
  for (const tpl of STARTER_CONTRACT_TEMPLATES) {
    const resolved = resolveConditionalClauses(tpl.text, {});
    const parsed = extractContractFields(resolved);
    assert.ok(parsed.fields.length >= 8, `${tpl.id} should have >= 8 fields`);
    const filled = renderFilledContract(parsed, tpl.demoValues);
    assert.equal(filled.includes("{{"), false, `${tpl.id} should have zero unfilled placeholders`);
  }
});

test("extractConditionalClauses and resolveConditionalClauses toggle optional paragraphs", () => {
  const tpl = STARTER_CONTRACT_TEMPLATES[0].text;
  const clauses = extractConditionalClauses(tpl);
  assert.equal(clauses.length, 2);
  const withoutCopyright = resolveConditionalClauses(tpl, {
    [clauses[0].key]: false,
    [clauses[1].key]: true,
  });
  assert.equal(withoutCopyright.includes("Prawa autorskie"), false);
  assert.equal(withoutCopyright.includes("RODO"), true);
  assert.equal(withoutCopyright.includes("§ 3. Poufność"), true);
  assert.equal(withoutCopyright.includes("§ 4. Postanowienia końcowe"), true);
  assert.equal(withoutCopyright.includes("§ 5."), false);
});

test("autoDetectContractFields converts real dates, NIP, PESEL, IBAN, amounts, email, and phone into {{Field}} tiles", () => {
  const realDoc =
    "Umowa z dnia 15.05.2026. Firma NIP: 525-291-44-10, PESEL: 89041205431, kwota 4 500,00 zł, konto 48 1020 1026 0000 1202 0345 6789, kontakt jan@firma.pl tel. +48 500 600 700.";
  const res = autoDetectContractFields(realDoc);
  assert.equal(res.detectedCount, 7);
  assert.equal(res.templatedText.includes("{{Data}}"), true);
  assert.equal(res.templatedText.includes("{{NIP}}"), true);
  assert.equal(res.templatedText.includes("{{PESEL}}"), true);
  assert.equal(res.templatedText.includes("{{Kwota}}"), true);
  assert.equal(res.templatedText.includes("{{Numer konta bankowego}}"), true);
  assert.equal(res.templatedText.includes("{{Adres e-mail}}"), true);
  assert.equal(res.templatedText.includes("{{Telefon}}"), true);
});

test("autoDetectContractFields deduplicates repeated identical NIP, date, and amount so user never types twice", () => {
  const repeatedDoc =
    "Dnia 15.05.2026 firma NIP: 525-291-44-10 płaci 4 500,00 zł. Potwierdzenie z dnia 15.05.2026: NIP: 5252914410, kwota 4 500,00 zł.";
  const res = autoDetectContractFields(repeatedDoc);
  assert.equal(res.detectedCount, 3);
  assert.equal(res.deduplicatedCount, 3);
  assert.equal(res.templatedText.includes("{{NIP 2}}"), false);
  assert.equal(res.templatedText.includes("{{Data 2}}"), false);
  assert.equal(res.templatedText.includes("{{Kwota 2}}"), false);
});

test("reflowUploadedContractText joins hard-wrapped PDF lines while preserving § and numbered clauses", () => {
  const messyPdf =
    "§ 1. Przedmiot umowy\nZamawiający zobowiązuje się do dostarczenia pełnej dokumentacji technicznej oraz\nuzgodnień w terminie 7 dni.\n1. Pierwszy punkt umowy.\n2. Drugi punkt umowy.";
  const clean = reflowUploadedContractText(messyPdf);
  assert.equal(
    clean.includes("dokumentacji technicznej oraz uzgodnień w terminie 7 dni."),
    true
  );
  assert.equal(clean.includes("\n1. Pierwszy punkt umowy."), true);
  assert.equal(clean.includes("\n2. Drugi punkt umowy."), true);
});

test("paginateBlocksIntoA4Pages splits long contracts into discrete A4 pages without empty pages", () => {
  const longText = Array.from(
    { length: 25 },
    (_, i) =>
      `§ ${i + 1}. Paragraf testowy\nTo jest dłuższy akapit umowy numer ${i + 1}, który symuluje wielostronicową umowę budowlaną z wieloma postanowieniami szczegółowymi dla obu stron.`
  ).join("\n\n");
  const parsed = extractContractFields(longText);
  const pages = paginateBlocksIntoA4Pages(parsed.blocks, 36);
  assert.ok(pages.length >= 2, "Long contract should split into multiple discrete A4 pages");
  assert.equal(
    pages.reduce((sum, p) => sum + p.length, 0),
    parsed.blocks.length
  );
});
