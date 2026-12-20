import test from "node:test";
import assert from "node:assert/strict";
import {
  buildNbpApiUrl,
  normalizeNbpCurrency,
  normalizeNbpDate,
  parseNbpBatchCurrencies,
  parseNbpResponse,
  stepBackCalendarDate,
} from "./nbp";

test("normalizeNbpCurrency allowlists EUR, USD, GBP, CHF", () => {
  assert.equal(normalizeNbpCurrency("eur"), "EUR");
  assert.equal(normalizeNbpCurrency("CHF"), "CHF");
  assert.equal(normalizeNbpCurrency(null), "EUR");
  assert.equal(normalizeNbpCurrency("XYZ"), null);
});

test("parseNbpBatchCurrencies deduplicates and filters allowlisted codes", () => {
  assert.deepEqual(parseNbpBatchCurrencies("eur, USD, eur, XYZ, chf"), ["EUR", "USD", "CHF"]);
  assert.deepEqual(parseNbpBatchCurrencies(""), []);
  assert.deepEqual(parseNbpBatchCurrencies("BTC,ETH"), []);
});

test("stepBackCalendarDate walks across month and year boundaries safely", () => {
  assert.equal(stepBackCalendarDate("2026-12-20", 2), "2026-12-18");
  assert.equal(stepBackCalendarDate("2026-01-01", 1), "2025-12-31");
});

test("normalizeNbpDate validates real calendar dates", () => {
  assert.equal(normalizeNbpDate(null), null);
  assert.equal(normalizeNbpDate("2026-12-18"), "2026-12-18");
  assert.equal(normalizeNbpDate("2026-02-31"), "INVALID");
  assert.equal(normalizeNbpDate("2000-01-01"), "INVALID");
  assert.equal(normalizeNbpDate("../etc/passwd"), "INVALID");
});

test("buildNbpApiUrl and parseNbpResponse handle valid Table A payloads", () => {
  assert.equal(
    buildNbpApiUrl("EUR", "2026-12-18"),
    "https://api.nbp.pl/api/exchangerates/rates/a/eur/2026-12-18/?format=json"
  );
  const parsed = parseNbpResponse("EUR", {
    rates: [{ no: "245/A/NBP/2026", effectiveDate: "2026-12-18", mid: 4.2873 }],
  });
  assert.deepEqual(parsed, {
    currency: "EUR",
    rate: 4.2873,
    tableNumber: "245/A/NBP/2026",
    effectiveDate: "2026-12-18",
    source: "nbp-api",
  });
});
