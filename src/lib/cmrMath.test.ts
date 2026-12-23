import test from "node:test";
import assert from "node:assert/strict";
import { computeCmrLoadMetrics, getCmrComplianceIssues } from "./cmrMath";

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

test("getCmrComplianceIssues validates Art. 6 mandatory boxes and ADR dangerous goods fields", () => {
  const valid = getCmrComplianceIssues({
    cmrNumber: "CMR/2026/12/001",
    sender: "POL-LOGISTICS Sp. z o.o., Warszawa",
    consignee: "BERLIN HANDEL GmbH, Berlin",
    deliveryPlace: "Berlin, DE",
    loadingPlace: "Warszawa, PL",
    loadingDate: "2026-12-20",
    carrier: "EURO-TRANS Sp. z o.o., Poznań",
    vehiclePlates: "PO 12345 / PO 98765",
    issuePlace: "Warszawa",
    issueDate: "2026-12-20",
    adrEnabled: false,
    cargoRows: [
      { nature: "Części maszyn", packages: "12", packing: "Palety EUR", weightKg: 4200, volumeM3: 16 },
    ],
  });
  assert.equal(valid.length, 0);

  const adrMissing = getCmrComplianceIssues({
    cmrNumber: "CMR/2026/12/002",
    sender: "Nadawca",
    consignee: "",
    deliveryPlace: "Hamburg, DE",
    loadingPlace: "Poznań, PL",
    loadingDate: "2026-12-20",
    carrier: "Przewoźnik",
    vehiclePlates: "",
    issuePlace: "Poznań",
    issueDate: "2026-12-20",
    adrEnabled: true,
    adrClass: "",
    adrUnNumber: "",
    cargoRows: [{ nature: "Farby", packages: "4", packing: "Palety EUR", weightKg: 0, volumeM3: 5 }],
  });
  assert.ok(adrMissing.some((i) => i.box === "Pole 2"));
  assert.ok(adrMissing.some((i) => i.box === "Pole 11"));
  assert.ok(adrMissing.some((i) => i.box === "ADR"));
  assert.ok(adrMissing.some((i) => i.box === "Pole 16" && i.level === "info"));
});

