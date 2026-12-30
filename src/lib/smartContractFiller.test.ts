import test from "node:test";
import assert from "node:assert/strict";
import {
  extractConditionalClauses,
  extractContractFields,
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

test("STARTER_CONTRACT_TEMPLATES all parse cleanly and fill 100% with demoValues", () => {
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
});
