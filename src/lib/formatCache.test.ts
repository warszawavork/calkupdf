import test from "node:test";
import assert from "node:assert/strict";
import {
  formatPlNumber,
  getCachedNumberFormat,
  getFormatterCacheSize,
} from "./formatCache";

test("getCachedNumberFormat returns identical cached Intl.NumberFormat instance", () => {
  const a = getCachedNumberFormat("pl-PL", 2, 2);
  const b = getCachedNumberFormat("pl-PL", 2, 2);
  assert.strictEqual(a, b);
  assert.ok(getFormatterCacheSize() >= 1);
});

test("formatPlNumber formats decimals, whole numbers, and non-finite inputs safely", () => {
  assert.equal(formatPlNumber(123.4, true), "123,40");
  assert.equal(formatPlNumber(100, false), "100");
  assert.equal(formatPlNumber(100, true), "100,00");
  assert.equal(formatPlNumber(Number.NaN, true), "0,00");
});
