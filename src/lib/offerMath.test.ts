import test from "node:test";
import assert from "node:assert/strict";
import {
  cloneOfferItems,
  computeOfferSummary,
  formatOfferMoney,
  incrementOfferDocNumber,
} from "./offerMath";
import { DEFAULT_OFFER_DATA, OfferData } from "@/types/offer";

function makeOffer(overrides: Partial<OfferData> = {}): OfferData {
  return {
    ...DEFAULT_OFFER_DATA,
    ...overrides,
  };
}

test("computeOfferSummary calculates net, VAT breakdown, discount, and gross accurately", () => {
  const offer = makeOffer({
    discountPercent: 10,
    items: [
      {
        id: "a",
        title: "Montaż",
        description: "",
        quantity: 2.5,
        unit: "m²",
        netPrice: 200,
        vatRate: 23,
      },
      {
        id: "b",
        title: "Usługa mieszkaniowa",
        description: "",
        quantity: 1,
        unit: "kpl.",
        netPrice: 1000,
        vatRate: 8,
      },
      {
        id: "c",
        title: "Eksport",
        description: "",
        quantity: 0,
        unit: "szt.",
        netPrice: 500,
        vatRate: 0,
      },
    ],
  });

  const summary = computeOfferSummary(offer);
  // Item a: 2.5 * 200 = 500 net, VAT 115
  // Item b: 1 * 1000 = 1000 net, VAT 80
  // Item c: 0 * 500 = 0 net, VAT 0
  assert.equal(summary.subtotalNet, 1500);
  assert.equal(summary.discountPct, 10);
  assert.equal(summary.discountNetAmount, 150);
  assert.equal(summary.totalNet, 1350);
  // Discounted VAT: 115 * 0.9 = 103.5; 80 * 0.9 = 72
  assert.equal(Math.round(summary.vatBreakdown[23] * 100) / 100, 103.5);
  assert.equal(Math.round(summary.vatBreakdown[8] * 100) / 100, 72);
  assert.equal(summary.vatBreakdown[0], undefined);
  assert.equal(Math.round(summary.totalVat * 100) / 100, 175.5);
  assert.equal(Math.round(summary.totalGross * 100) / 100, 1525.5);
});

test("computeOfferSummary clamps out-of-bounds discount and negative values safely", () => {
  const offer = makeOffer({
    discountPercent: 180,
    items: [
      {
        id: "x",
        title: "Pozycja",
        description: "",
        quantity: -4,
        unit: "szt.",
        netPrice: -100,
        vatRate: 23,
      },
    ],
  });
  const summary = computeOfferSummary(offer);
  assert.equal(summary.discountPct, 100);
  assert.equal(summary.totalNet, 0);
  assert.equal(summary.totalGross, 0);
});

test("incrementOfferDocNumber increments padded trailing numbers or generates fallback", () => {
  assert.equal(incrementOfferDocNumber("OF/2026/12/001"), "OF/2026/12/002");
  assert.equal(incrementOfferDocNumber("OF-099"), "OF-100");
  assert.equal(
    incrementOfferDocNumber("WYCENA", new Date("2026-04-05T12:00:00Z")),
    "OF/2026/04/002"
  );
});

test("cloneOfferItems generates distinct IDs without mutating source template items", () => {
  const source = DEFAULT_OFFER_DATA.items;
  const cloned = cloneOfferItems(source, 1000);
  assert.equal(cloned.length, source.length);
  assert.notEqual(cloned[0].id, source[0].id);
  assert.equal(cloned[0].title, source[0].title);
  cloned[0].title = "Zmienione";
  assert.notEqual(source[0].title, "Zmienione");
});

test("formatOfferMoney formats whole and fractional PLN values cleanly", () => {
  const whole = formatOfferMoney(1200, "zł");
  const frac = formatOfferMoney(1200.5, "zł");
  assert.ok(whole.endsWith("zł"));
  assert.ok(!whole.includes(",00"));
  assert.ok(frac.includes("50"));
});

test("computeOfferSummary zeroes VAT cleanly when vatExempt is enabled", () => {
  const offer = makeOffer({
    vatExempt: true,
    discountPercent: 0,
    items: [
      {
        id: "z1",
        title: "Usługa bez VAT",
        description: "",
        quantity: 2,
        unit: "szt.",
        netPrice: 500,
        vatRate: 23,
      },
    ],
  });
  const summary = computeOfferSummary(offer);
  assert.equal(summary.totalNet, 1000);
  assert.equal(summary.totalVat, 0);
  assert.equal(summary.totalGross, 1000);
  assert.deepEqual(summary.vatBreakdown, {});
});

test("computeOfferSummary maintains exact grosz coherence with fractional prices and discounts", () => {
  const offer = makeOffer({
    discountPercent: 7,
    items: [
      { id: "f1", title: "Usługa A", description: "", quantity: 3, unit: "szt.", netPrice: 33.33, vatRate: 23 },
      { id: "f2", title: "Usługa B", description: "", quantity: 2, unit: "szt.", netPrice: 19.99, vatRate: 8 },
    ],
  });
  const summary = computeOfferSummary(offer);
  const sumBreakdown = Object.values(summary.vatBreakdown).reduce((a, b) => a + b, 0);
  assert.equal(Math.round((summary.totalNet + summary.totalVat) * 100), Math.round(summary.totalGross * 100));
  assert.equal(Math.round(sumBreakdown * 100), Math.round(summary.totalVat * 100));
});

