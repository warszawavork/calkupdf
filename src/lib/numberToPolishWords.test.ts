import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { amountToPolishWords } from "./numberToPolishWords";

describe("amountToPolishWords", () => {
  it("keeps shorthand zł symbol untouched for compatibility", () => {
    assert.equal(
      amountToPolishWords(3285.5, "zł"),
      "trzy tysiące dwieście osiemdziesiąt pięć zł 50/100"
    );
  });

  it("declines Polish ISO currency codes properly (PLN, EUR, USD, GBP, CHF)", () => {
    assert.equal(amountToPolishWords(1, "PLN"), "jeden złoty 00/100");
    assert.equal(amountToPolishWords(2, "PLN"), "dwa złote 00/100");
    assert.equal(amountToPolishWords(5, "PLN"), "pięć złotych 00/100");
    assert.equal(amountToPolishWords(12, "PLN"), "dwanaście złotych 00/100");
    assert.equal(amountToPolishWords(22, "PLN"), "dwadzieścia dwa złote 00/100");
    assert.equal(amountToPolishWords(100.25, "EUR"), "sto euro 25/100");
    assert.equal(amountToPolishWords(3, "USD"), "trzy dolary 00/100");
    assert.equal(amountToPolishWords(7, "GBP"), "siedem funtów 00/100");
    assert.equal(amountToPolishWords(4, "CHF"), "cztery franki 00/100");
  });

  it("supports negative amounts for correction invoices", () => {
    assert.equal(
      amountToPolishWords(-250.4, "PLN"),
      "minus dwieście pięćdziesiąt złotych 40/100"
    );
    assert.equal(amountToPolishWords(0, "PLN"), "zero złotych 00/100");
  });
});
