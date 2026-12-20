import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validatePesel,
  validatePolishNipOrPesel,
  validateVin,
} from "./vehicleValidators";

describe("validatePesel", () => {
  it("validates real checksum PESEL across 1900s and 2000s", () => {
    const p1900 = validatePesel("44051401359");
    assert.equal(p1900.valid, true);
    assert.equal(p1900.birthDate, "1944-05-14");
    assert.equal(p1900.gender, "M");

    const p2000 = validatePesel("02270803624");
    assert.equal(p2000.valid, true);
    assert.equal(p2000.birthDate, "2002-07-08");
    assert.equal(p2000.gender, "F");
  });

  it("rejects bad checksum, invalid date, or wrong length", () => {
    assert.equal(validatePesel("44051401350").valid, false);
    assert.equal(validatePesel("99133200001").valid, false);
    assert.equal(validatePesel("12345").valid, false);
    assert.equal(validatePesel("").isEmpty, true);
  });
});

describe("validatePolishNipOrPesel", () => {
  it("recognizes valid NIP and valid PESEL", () => {
    assert.deepEqual(validatePolishNipOrPesel("123-456-32-18"), {
      valid: true,
      kind: "nip",
    });
    assert.deepEqual(validatePolishNipOrPesel("44051401359"), {
      valid: true,
      kind: "pesel",
    });
    assert.equal(validatePolishNipOrPesel("1234567890").valid, false);
  });
});

describe("validateVin", () => {
  it("validates 17-char ISO VINs and rejects I, O, Q or wrong lengths", () => {
    const ok = validateVin("1HGCM82633A004352");
    assert.equal(ok.valid, true);
    assert.equal(ok.checkDigitStatus, "valid");

    const euOk = validateVin("SB1K93BE00E123456");
    assert.equal(euOk.valid, true);

    assert.equal(validateVin("SB1K93BE0OI123456").valid, false);
    assert.equal(validateVin("SHORT123").valid, false);
    assert.equal(validateVin("").isEmpty, true);
  });
});
