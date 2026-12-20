import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_KITCHEN_CONFIG,
  DEFAULT_SOLAR_CONFIG,
  DEFAULT_TURNKEY_CONFIG,
  DEFAULT_WINDOWS_CONFIG,
  estimateKitchen,
  estimateSolar,
  estimateTurnkey,
  estimateWindows,
} from "./configuratorMath";

describe("configuratorMath estimators", () => {
  it("estimates kitchen cabinetry with island & installation OfferItems", () => {
    const res = estimateKitchen(DEFAULT_KITCHEN_CONFIG);
    assert.equal(res.moduleId, "kitchen");
    assert.equal(res.items.length, 4);
    assert.ok(res.totalNet > 25000);
    assert.ok(res.totalGross > res.totalNet);
  });

  it("estimates windows, HST patio doors, shutters, and warm installation", () => {
    const res = estimateWindows(DEFAULT_WINDOWS_CONFIG);
    assert.equal(res.items.length, 4);
    assert.ok(res.totalNet > 30000);

    const supplyOnly = estimateWindows({
      ...DEFAULT_WINDOWS_CONFIG,
      patioHstCount: 0,
      electricShuttersCount: 0,
      warmInstall: false,
    });
    assert.equal(supplyOnly.items.length, 1);
  });

  it("sizes PV installation, battery, and heat pump with ROI payback", () => {
    const res = estimateSolar(DEFAULT_SOLAR_CONFIG);
    assert.equal(res.items.length, 3);
    assert.match(res.headlineMetricPl, /kWp/);
    assert.match(res.secondaryMetricPl, /lat/);
  });

  it("scales turnkey interior fit-out cost by tier and area", () => {
    const eco = estimateTurnkey({ ...DEFAULT_TURNKEY_CONFIG, tier: "eco" });
    const arch = estimateTurnkey({ ...DEFAULT_TURNKEY_CONFIG, tier: "architect" });
    assert.ok(arch.totalGross > eco.totalGross * 1.5);
  });
});
