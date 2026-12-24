import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeFlooringNeeds,
  computeFuelLogSummary,
  computeFuelStats,
  computeHouseBudget,
  computePaintNeeds,
  computeTileNeeds,
} from "./constructionMath";

describe("computePaintNeeds", () => {
  it("calculates standard wall + ceiling paint needs, buckets, and primer", () => {
    const res = computePaintNeeds({
      wallAreaM2: 54,
      ceilingAreaM2: 22,
      deductM2: 6,
      coats: 2,
      coverageM2PerL: 12,
      bucketLiters: 10,
      pricePerBucket: 189,
    });
    assert.equal(res.netArea, 70);
    assert.equal(res.totalPaintArea, 140);
    assert.ok(Math.abs(res.litersNeeded - 140 / 12) < 1e-6);
    assert.equal(res.bucketsNeeded, 2);
    assert.equal(res.primerLiters, 7);
    assert.equal(res.estimatedCost, 378);
  });

  it("clamps negative inputs and handles zero coverage / zero bucket safely", () => {
    const neg = computePaintNeeds({
      wallAreaM2: -20,
      ceilingAreaM2: 10,
      deductM2: 50,
      coats: -2,
      coverageM2PerL: 0,
      bucketLiters: 0,
      pricePerBucket: -100,
    });
    assert.equal(neg.netArea, 0);
    assert.equal(neg.totalPaintArea, 0);
    assert.equal(neg.litersNeeded, 0);
    assert.equal(neg.bucketsNeeded, 0);
    assert.equal(neg.primerLiters, 0);
    assert.equal(neg.estimatedCost, 0);
  });
});

describe("computeFlooringNeeds", () => {
  it("calculates laminate packs, skirting boards, underlay, and cost", () => {
    const res = computeFlooringNeeds({
      lengthM: 5.5,
      widthM: 4.2,
      wastePct: 10,
      packM2: 2.22,
      pricePerM2: 79,
    });
    assert.ok(Math.abs(res.netM2 - 23.1) < 1e-6);
    assert.ok(Math.abs(res.withWasteM2 - 25.41) < 1e-6);
    assert.equal(res.packsNeeded, 12);
    assert.ok(Math.abs(res.purchasedM2 - 26.64) < 1e-6);
    assert.ok(Math.abs(res.perimeterM - 19.4) < 1e-6);
    assert.equal(res.skirtingPieces, 9);
    assert.equal(res.underlayM2, 24);
    assert.ok(Math.abs(res.estimatedCost - 26.64 * 79) < 1e-4);
  });

  it("clamps negative dimensions and waste to zero safely", () => {
    const res = computeFlooringNeeds({
      lengthM: -4,
      widthM: 5,
      wastePct: -15,
      packM2: 0,
      pricePerM2: -50,
    });
    assert.equal(res.netM2, 0);
    assert.equal(res.packsNeeded, 0);
    assert.equal(res.perimeterM, 0);
    assert.equal(res.skirtingPieces, 0);
    assert.equal(res.underlayM2, 0);
    assert.equal(res.estimatedCost, 0);
  });
});

describe("computeTileNeeds", () => {
  it("calculates bathroom surfaces, waste, boxes, glue, and grout", () => {
    const res = computeTileNeeds({
      surfaces: [
        { widthM: 3.2, heightM: 2.6, deductM2: 1.6 },
        { widthM: 2.4, heightM: 2.6, deductM2: 0 },
        { widthM: 3.2, heightM: 2.6, deductM2: 0 },
        { widthM: 2.4, heightM: 2.6, deductM2: 0.8 },
        { widthM: 3.2, heightM: 2.4, deductM2: 0 },
      ],
      tileWidthCm: 60,
      tileHeightCm: 60,
      wastePercent: 10,
      boxAreaM2: 1.44,
      pricePerM2: 129,
    });
    assert.ok(Math.abs(res.totalNetM2 - 34.4) < 1e-6);
    assert.ok(Math.abs(res.totalWithWasteM2 - 37.84) < 1e-6);
    assert.equal(res.boxesNeeded, 27);
    assert.ok(Math.abs(res.purchasedM2 - 27 * 1.44) < 1e-6);
    assert.equal(res.glueKg, 172);
    assert.equal(res.glueBags25kg, 7);
    assert.equal(res.groutKg, 18);
  });

  it("returns zeroes when all surfaces are empty or zeroed", () => {
    const res = computeTileNeeds({
      surfaces: [{ widthM: -2, heightM: 3, deductM2: 10 }],
      tileWidthCm: 0,
      tileHeightCm: -10,
      wastePercent: -5,
      boxAreaM2: 0,
      pricePerM2: -100,
    });
    assert.equal(res.totalNetM2, 0);
    assert.equal(res.tilesCount, 0);
    assert.equal(res.boxesNeeded, 0);
    assert.equal(res.glueKg, 0);
    assert.equal(res.glueBags25kg, 0);
    assert.equal(res.groutKg, 0);
    assert.equal(res.safeBoxM2, 1);
    assert.equal(res.estimatedCost, 0);
  });
});

describe("computeHouseBudget", () => {
  it("sums only enabled items, applies reserve percentage, and computes cost per m2", () => {
    const res = computeHouseBudget(
      [
        { enabled: true, cost: 100000 },
        { enabled: false, cost: 50000 },
        { enabled: true, cost: 200000 },
      ],
      120,
      10
    );
    assert.equal(res.baseTotal, 300000);
    assert.equal(res.reserveAmount, 30000);
    assert.equal(res.grandTotal, 330000);
    assert.equal(res.costPerM2, 2750);
  });

  it("clamps negative costs, negative reserve, and zero house area", () => {
    const res = computeHouseBudget(
      [
        { enabled: true, cost: -5000 },
        { enabled: true, cost: 100000 },
      ],
      0,
      -10
    );
    assert.equal(res.baseTotal, 100000);
    assert.equal(res.reservePctClamped, 0);
    assert.equal(res.grandTotal, 100000);
    assert.equal(res.costPerM2, 0);
  });
});

describe("computeFuelStats & computeFuelLogSummary", () => {
  it("calculates fuel consumption per 100 km and cost accurately", () => {
    const stats = computeFuelStats({ distanceKm: 620, amount: 42, unitPrice: 6.49 });
    assert.ok(Math.abs(stats.consumptionPer100 - (42 / 620) * 100) < 1e-6);
    assert.ok(Math.abs(stats.totalCost - 272.58) < 1e-6);
    assert.ok(Math.abs(stats.costPer100Km - (272.58 / 620) * 100) < 1e-6);
  });

  it("handles zero / negative values and aggregates log summary safely", () => {
    const zero = computeFuelStats({ distanceKm: 0, amount: -5, unitPrice: -6 });
    assert.equal(zero.consumptionPer100, 0);
    assert.equal(zero.totalCost, 0);
    assert.equal(zero.costPer100Km, 0);

    const summary = computeFuelLogSummary(
      [
        { distanceKm: 500, totalCost: 250, consumptionPer100: 7.5 },
        { distanceKm: 500, totalCost: 300, consumptionPer100: 8.5 },
      ],
      zero
    );
    assert.equal(summary.totalLogKm, 1000);
    assert.equal(summary.totalLogCost, 550);
    assert.equal(summary.avgLogConsumption, 8);
    assert.equal(summary.avgCostPerKm, 0.55);
  });
});
