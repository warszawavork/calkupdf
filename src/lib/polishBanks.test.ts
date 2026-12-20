import test from "node:test";
import assert from "node:assert/strict";
import {
  formatPolishNrb,
  identifyPolishBank,
  inspectPolishIban,
} from "./polishBanks";

test("identifyPolishBank recognizes major Polish KNR prefixes", () => {
  const santander = identifyPolishBank("PL61 1090 1014 0000 0712 1981 2874");
  assert.equal(santander?.shortName, "Santander");
  assert.equal(santander?.bic, "WBKPPLPP");

  const mbank = identifyPolishBank("27 1140 2004 0000 3002 0135 5387");
  assert.equal(mbank?.shortName, "mBank");
});

test("inspectPolishIban validates MOD-97 checksum, formats IBAN, and rejects placeholders", () => {
  const valid = inspectPolishIban("61109010140000071219812874");
  assert.equal(valid.valid, true);
  assert.equal(valid.isPlaceholder, false);
  assert.equal(valid.formattedIban, "PL 61 1090 1014 0000 0712 1981 2874");
  assert.equal(valid.bank?.code, "1090");

  const placeholder = inspectPolishIban("PL 00 0000 0000 0000 0000 0000 0000");
  assert.equal(placeholder.valid, false);
  assert.equal(placeholder.isPlaceholder, true);
  assert.equal(placeholder.bank, null);

  const badChecksum = inspectPolishIban("62109010140000071219812874");
  assert.equal(badChecksum.valid, false);
  assert.equal(formatPolishNrb("61109010140000071219812874"), "61 1090 1014 0000 0712 1981 2874");
});
