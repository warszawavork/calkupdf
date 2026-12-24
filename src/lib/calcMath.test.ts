import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeFreelanceRate,
  computeMarginVat,
  computePolishSalary,
  computeSalaryComparison2026,
  computeTransportCost,
  LINIOWY_HEALTH_DEDUCTION_2026,
  MIN_HEALTH_2026,
  MIN_HOURLY_PL_2026,
  MIN_WAGE_PL_2026,
  RYCZALT_HEALTH_2026,
  ZUS_2026_DUZY_BEZ_CHOROBOWEJ,
  ZUS_2026_DUZY_Z_CHOROBOWA,
  ZUS_30X_LIMIT_2026,
} from "./calcMath";

describe("computePolishSalary (PL 2026)", () => {
  it("exposes exact 2026 Polish statutory rates (gov.pl / ZUS / MF)", () => {
    assert.equal(MIN_WAGE_PL_2026, 4806);
    assert.equal(MIN_HOURLY_PL_2026, 31.4);
    assert.equal(ZUS_30X_LIMIT_2026, 282600);
    assert.equal(ZUS_2026_DUZY_BEZ_CHOROBOWEJ, 1788.29);
    assert.equal(ZUS_2026_DUZY_Z_CHOROBOWA, 1926.76);
    assert.equal(MIN_HEALTH_2026, 432.54);
    assert.equal(LINIOWY_HEALTH_DEDUCTION_2026, 14100);
    assert.equal(RYCZALT_HEALTH_2026.tier1, 498.35);
    assert.equal(RYCZALT_HEALTH_2026.tier2, 830.58);
    assert.equal(RYCZALT_HEALTH_2026.tier3, 1495.04);
  });

  it("calculates UoP net salary, ZUS, zdrowotna 9%, PIT-2, and employer cost", () => {
    const res = computePolishSalary({
      contract: "uop",
      grossSalary: 8500,
      under26: false,
      pit2: true,
      commutingKup: false,
      ppkEnabled: false,
      studentZlecenie: false,
      dzieloKup50: false,
    });
    assert.ok(Math.abs(res.zusTotal - 1165.35) < 0.05);
    assert.ok(Math.abs(res.zdrowotna - 660.12) < 0.05);
    assert.equal(res.pit, 550); // round(7334.65 - 250 = 7085) * 0.12 = 850 - 300 = 550
    assert.ok(Math.abs(res.netSalary - 6124.53) < 0.05);
    assert.ok(Math.abs(res.totalEmployerCost - 10240.8) < 0.05);
  });

  it("zeroes ZUS/PIT on student Umowa zlecenie (<26)", () => {
    const res = computePolishSalary({
      contract: "zlecenie",
      grossSalary: 5000,
      under26: true,
      pit2: false,
      commutingKup: false,
      ppkEnabled: false,
      studentZlecenie: true,
      dzieloKup50: false,
    });
    assert.equal(res.netSalary, 5000);
    assert.equal(res.totalEmployerCost, 5000);
  });

  it("supports optional chorobowe on zlecenie and PIT-2 on dzielo", () => {
    const zlec = computePolishSalary({
      contract: "zlecenie",
      grossSalary: 6000,
      under26: false,
      pit2: true,
      commutingKup: false,
      ppkEnabled: false,
      studentZlecenie: false,
      voluntaryChoroboweZlecenie: true,
      dzieloKup50: false,
    });
    assert.ok(zlec.zusChorobowa > 0);

    const dzielo = computePolishSalary({
      contract: "dzielo",
      grossSalary: 5000,
      under26: true, // does not apply to dzielo per art. 21
      pit2: true,
      commutingKup: false,
      ppkEnabled: false,
      studentZlecenie: false,
      dzieloKup50: true,
    });
    assert.equal(dzielo.kup, 2500);
    assert.equal(dzielo.pit, 0); // 2500 * 0.12 = 300 - 300 PIT-2 = 0
  });
});

describe("computeFreelanceRate / computeMarginVat / computeTransportCost", () => {
  it("computes B2B hourly rate with vacation and 12% skala/ryczalt", () => {
    const res = computeFreelanceRate({
      targetNetMonthly: 12000,
      monthlyCosts: 2400,
      taxRatePct: 12,
      billableHoursPerWeek: 30,
      vacationWeeksPerYear: 4,
    });
    assert.equal(res.annualBillableHours, 1440);
    assert.ok(res.hourlyNet > 130 && res.hourlyNet < 140);
    assert.ok(Math.abs(res.dailyNet8h - res.hourlyNet * 8) < 0.01);
  });

  it("computes margin, markup, and VAT correctly", () => {
    const res = computeMarginVat(1000, 1500, 23, 10);
    assert.equal(res.profitNet, 500);
    assert.ok(Math.abs(res.marginPct - 33.333) < 0.01);
    assert.equal(res.markupPct, 50);
    assert.equal(res.sellGross, 1845);
    assert.equal(res.monthlyProfitNet, 5000);
  });

  it("computes TSL freight and rate per km from target margin", () => {
    const res = computeTransportCost(500, 30, 6.5, 400, 625, 20);
    assert.equal(res.litersTotal, 150);
    assert.equal(res.fuelCost, 975);
    assert.equal(res.totalCost, 2000);
    assert.equal(res.suggestedFreightNet, 2500);
    assert.equal(res.ratePerKm, 5);
  });

  it("compares 6 Polish 2026 work forms against a unified employer/client budget", () => {
    const rows = computeSalaryComparison2026(10000, { b2bRyczaltPct: 12 });
    assert.equal(rows.length, 6);
    const ids = rows.map((r) => r.id);
    assert.deepEqual(ids, [
      "uop",
      "zlecenie",
      "dzielo",
      "b2b-ryczalt",
      "b2b-liniowy",
      "b2b-skala",
    ]);
    for (const r of rows) {
      assert.ok(r.netTakeHome > 0);
      assert.equal(r.monthlyBudget, rows[0].monthlyBudget);
      assert.ok(r.retentionPct > 40 && r.retentionPct <= 100);
    }
  });

  it("handles zero, negative, and extreme inputs safely across financial engines", () => {
    const zeroSalary = computePolishSalary({
      contract: "uop",
      grossSalary: -500,
      under26: false,
      pit2: true,
      commutingKup: false,
      ppkEnabled: true,
      studentZlecenie: false,
      dzieloKup50: false,
    });
    assert.equal(zeroSalary.gross, 0);
    assert.equal(zeroSalary.netSalary, 0);
    assert.equal(zeroSalary.totalEmployerCost, 0);

    const zeroMargin = computeMarginVat(0, 0, 200, 0);
    assert.equal(zeroMargin.marginPct, 0);
    assert.equal(zeroMargin.markupPct, 0);
    assert.equal(zeroMargin.vatAmount, 0);
    assert.equal(zeroMargin.monthlyProfitNet, 0);

    const extremeFreelance = computeFreelanceRate({
      targetNetMonthly: -1000,
      monthlyCosts: -500,
      taxRatePct: 95,
      billableHoursPerWeek: 0,
      vacationWeeksPerYear: 60,
    });
    assert.equal(extremeFreelance.workingWeeksPerYear, 1);
    assert.equal(extremeFreelance.annualBillableHours, 1);
    assert.equal(extremeFreelance.hourlyNet, 0);

    const zeroTransport = computeTransportCost(0, -10, -5, -100, -200, 99);
    assert.equal(zeroTransport.ratePerKm, 0);
    assert.equal(zeroTransport.totalCost, 0);
    assert.equal(zeroTransport.suggestedFreightNet, 0);
  });
});

