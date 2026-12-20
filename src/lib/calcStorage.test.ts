import test from "node:test";
import assert from "node:assert/strict";
import { buildCalcScenarioId } from "./calcStorage";

test("buildCalcScenarioId generates clean diacritic-safe scenario IDs", () => {
  assert.equal(
    buildCalcScenarioId("tiles", "Łazienka parter — 60×60"),
    "calc-tiles-lazienka-parter-60-60"
  );
  assert.equal(
    buildCalcScenarioId("transport", "Trasa Łódź – Monachium"),
    "calc-transport-trasa-lodz-monachium"
  );
  assert.equal(buildCalcScenarioId("paint", "   "), "calc-paint");
});

test("buildCalcScenarioId separates distinct named scenarios for the same calculator", () => {
  const a = buildCalcScenarioId("tiles", "Łazienka parter");
  const b = buildCalcScenarioId("tiles", "Łazienka piętro");
  assert.notEqual(a, b);
});
