import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateNorvilCost,
  computeOfferExpiryDate,
  createInitialNorvilConfig,
  getFoundationTotalArea,
  getRecommendedTrucks,
  kwotaSlowniePl,
  sanitizeNorvilPricingRates,
} from "./norvilEngine";
import {
  NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES,
  NORVIL_SERVER_DEFAULT_PRICING_RATES,
} from "./norvilServerData";

test("norvilEngine calculates full 10-step modular house estimate with foundation = house + terraces", () => {
  const cfg = createInitialNorvilConfig(
    NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES,
    new Date("2026-12-28T10:00:00Z")
  );
  cfg.houseArea = 70;
  cfg.constructionStandard = "pod_klucz";
  cfg.insulationType = "wt2021";
  cfg.storeyType = "parter";
  cfg.architectPackage = "mieszkalny_70";
  cfg.radiatorsCount = 2;
  cfg.acCount = 1;
  cfg.underfloorHeatingEnabled = true;
  cfg.underfloorHeatingArea = 70;
  cfg.foundationType = "slupy";
  cfg.bathroomPackage = "premium";
  cfg.coveredTerraceArea = 15;
  cfg.openTerraceArea = 10;
  cfg.transportType = "fabryczny";
  cfg.transportDistanceKm = 120;
  cfg.transportTrucksCount = 2;
  cfg.furniturePackage = "kuchnia";
  cfg.fireplaceOption = "koza";
  cfg.roofOption = "mpzp";

  const footprint = getFoundationTotalArea(cfg);
  assert.equal(footprint.houseArea, 70);
  assert.equal(footprint.terraceArea, 25);
  assert.equal(footprint.totalArea, 95);

  const res = calculateNorvilCost(
    cfg,
    NORVIL_SERVER_DEFAULT_PRICING_RATES,
    NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES
  );

  const byId = Object.fromEntries(res.items.map((i) => [i.id, i]));
  assert.equal(byId.base_construction.netPrice, 70 * 3150);
  assert.equal(byId.architect.netPrice, 16000);
  assert.equal(byId.radiators.netPrice, 2 * 514);
  assert.equal(byId.ac.netPrice, 3050);
  assert.equal(byId.underfloor_heating.netPrice, 70 * 187);
  assert.equal(byId.foundation.netPrice, 95 * 350);
  assert.equal(byId.bathroom.netPrice, 20000);
  assert.equal(byId.terrace_covered.netPrice, 15 * 1500);
  assert.equal(byId.terrace_open.netPrice, 10 * 1000);
  assert.equal(byId.furniture.netPrice, 15000);
  assert.equal(byId.fireplace.netPrice, 9500);
  assert.equal(byId.roof.netPrice, 70 * 300);
  assert.equal(byId.transport.netPrice, 120 * 2 * 25);
  assert.equal(res.totalGross, res.totalNet + res.totalVat);
  assert.ok(res.pricePerM2Gross > 0);
});

test("norvilEngine supports per-item VAT 8% / 23%, custom items, and 3 discount layers", () => {
  const cfg = createInitialNorvilConfig(NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES);
  cfg.houseArea = 55;
  cfg.architectPackage = "wlasny";
  cfg.acCount = 0;
  cfg.underfloorHeatingEnabled = false;
  cfg.foundationType = "brak";
  cfg.bathroomPackage = "brak";
  cfg.transportType = "odbior_wlasny";
  cfg.itemVatRates = {
    ...cfg.itemVatRates,
    base_construction: 0.08,
    custom_1: 0.23,
  };
  cfg.customPdfItems = [
    {
      id: "custom_1",
      label: "Rolety zewnetrzne",
      details: "Komplet okien",
      netPrice: 10000,
      vatRate: 0.23,
    },
  ];
  cfg.customDiscountAmount = -5000;
  cfg.specialDiscountAmount = -2000;
  cfg.finalOfferDiscountAmount = -1000;

  const res = calculateNorvilCost(
    cfg,
    NORVIL_SERVER_DEFAULT_PRICING_RATES,
    NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES
  );
  assert.equal(res.hasDiscount, true);
  assert.equal(res.totalDiscountNet, -8000);
  assert.ok(res.vatAmount8 > 0);
  assert.ok(res.vatAmount23 > 0);
  assert.equal(res.totalVat, res.vatAmount8 + res.vatAmount23);
  assert.ok(res.discountPercent > 0);
});

test("norvilEngine helpers compute trucks, expiry dates, rate sanitization, and Polish words", () => {
  assert.equal(getRecommendedTrucks(35), 1);
  assert.equal(getRecommendedTrucks(55), 2);
  assert.equal(getRecommendedTrucks(100), 3);
  assert.equal(getRecommendedTrucks(150), 4);
  assert.equal(getRecommendedTrucks(200), 6);

  assert.equal(computeOfferExpiryDate("2026-12-01", 30), "2026-12-31");

  const sanitized = sanitizeNorvilPricingRates(
    { baseM2Price: { pod_klucz: 3400, deweloperski: "bad" } },
    NORVIL_SERVER_DEFAULT_PRICING_RATES
  );
  assert.equal(sanitized.baseM2Price.pod_klucz, 3400);
  assert.equal(
    sanitized.baseM2Price.deweloperski,
    NORVIL_SERVER_DEFAULT_PRICING_RATES.baseM2Price.deweloperski
  );

  assert.equal(kwotaSlowniePl(0), "zero zlotych 00/100");
  assert.ok(kwotaSlowniePl(250000).includes("dwiescie piecdziesiat tysiecy zlotych 00/100"));
});
