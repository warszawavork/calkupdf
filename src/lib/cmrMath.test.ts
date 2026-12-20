import test from "node:test";
import assert from "node:assert/strict";
import { computeCmrLoadMetrics } from "./cmrMath";

test("computeCmrLoadMetrics calculates EUR pallets, LDM, and detects overloads", () => {
  const normal = computeCmrLoadMetrics([
    { quantity: "12 szt.", packaging: "Europalety EPAL", weightKg: 4800, volumeM3: 18.5 },
    { quantity: "5 kartonów", packaging: "Kartony zbiorcze", weightKg: 120, volumeM3: 1.2 },
  ]);
  assert.equal(normal.eurPallets, 12);
  assert.equal(normal.ldm, 4.8);
  assert.equal(normal.totalWeightKg, 4920);
  assert.equal(normal.palletOverload, false);
  assert.equal(normal.weightOverload, false);

  const overloaded = computeCmrLoadMetrics([
    { quantity: "35 palet", packaging: "Palety EUR", weightKg: 25500, volumeM3: 68 },
  ]);
  assert.equal(overloaded.eurPallets, 35);
  assert.equal(overloaded.ldm, 14);
  assert.equal(overloaded.palletOverload, true);
  assert.equal(overloaded.weightOverload, true);
});
