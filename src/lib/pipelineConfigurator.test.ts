import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePipelineEstimate,
  createInitialPipelineAnswers,
  createPipelineTemplate,
  getVisibleFieldsForStep,
  isPipelineConditionMet,
  sanitizePipelineSchema,
} from "./pipelineConfigurator";

test("pipelineConfigurator evaluates Tally-style conditional logic and all 5 pricing formulas", () => {
  const schema = createPipelineTemplate("domy_modulowe");
  const answers = createInitialPipelineAnswers(schema);
  answers.client_name = "Anna Nowak";
  answers.house_area = 60;
  answers.standard = "pod_klucz";
  answers.storey = "poddasze"; // x1.5 multiplier on base!
  answers.terrace_area = 10; // 10 * 1500 = 15000
  answers.foundation = "slupy"; // (60 + 10) * 350 = 24500
  answers.underfloor_on = true; // 60 * 187 = 11220
  answers.extra_packs = ["lazienka", "kominek"]; // 14000 + 9500 = 23500
  answers.transport_mode = "fabryczny";
  answers.transport_km = 100; // 100 * 50 = 5000

  const estimate = calculatePipelineEstimate(schema, answers, {
    quoteDate: "2026-12-28",
  });

  const byId = Object.fromEntries(estimate.items.map((i) => [i.id, i]));
  assert.equal(estimate.boundClient.clientName, "Anna Nowak");
  assert.equal(byId.standard.netPrice, 60 * 3150);
  assert.equal(byId.storey.netPrice, Math.round(60 * 3150 * 0.5));
  assert.equal(byId.terrace_area.netPrice, 15000);
  assert.equal(byId.foundation.netPrice, 70 * 350);
  assert.equal(byId.underfloor_on.netPrice, 60 * 187);
  assert.equal(byId.extra_packs__lazienka.netPrice, 14000);
  assert.equal(byId.extra_packs__kominek.netPrice, 9500);
  assert.equal(byId.transport_km.netPrice, 5000);
  assert.equal(estimate.totalGross, estimate.totalNet + estimate.totalVat);

  // Switch transport to "wlasny" -> conditional field transport_km must hide & drop from price
  answers.transport_mode = "wlasny";
  const transportStep = schema.steps.find((s) => s.id === "step_transport")!;
  const visibleFields = getVisibleFieldsForStep(transportStep, answers);
  assert.equal(
    visibleFields.some((f) => f.id === "transport_km"),
    false
  );
  const estimateNoTransport = calculatePipelineEstimate(schema, answers);
  assert.equal(
    estimateNoTransport.items.some((i) => i.id === "transport_km"),
    false
  );
});

test("pipelineConfigurator enforces Admin-only pricing lock and hard-clamps advisor discount cap", () => {
  const raw = {
    ...createPipelineTemplate("fotowoltaika"),
    advisorCanEditPrices: true, // malicious client attempt
    maxAdvisorDiscountPercent: 5,
  };
  const safe = sanitizePipelineSchema(raw);
  assert.equal(safe.advisorCanEditPrices, false);

  const answers = createInitialPipelineAnswers(safe);
  answers.pv_kwp = 10; // 36,000 net (8% VAT)
  answers.battery_on = false; // hides battery_pack

  assert.equal(
    isPipelineConditionMet({ fieldId: "battery_on", operator: "eq", value: true }, answers),
    false
  );

  // Advisor requests 40% discount, but Admin cap is 5%
  const est = calculatePipelineEstimate(safe, answers, { advisorDiscountPercent: 40 });
  assert.equal(est.appliedDiscountPercent, 5);
  assert.equal(est.discountNet, -1800);
  assert.ok(est.grossInWords.length > 5);
});

test("pipelineConfigurator supports manual ad-hoc offer items and permanent visual offer design sanitization", () => {
  const schema = sanitizePipelineSchema({
    ...createPipelineTemplate("wykonczenie"),
    design: {
      templateStyle: "modern_dark",
      primaryColor: "#162A45",
      accentColor: "#C87A28",
      fontStyle: "serif",
      density: "compact",
      showWatermark: true,
      watermarkText: "PREMIUM",
    },
  });
  assert.equal(schema.design?.templateStyle, "modern_dark");
  assert.equal(schema.design?.primaryColor, "#162A45");
  assert.equal(schema.design?.showWatermark, true);

  const answers = createInitialPipelineAnswers(schema);
  const est = calculatePipelineEstimate(schema, answers, {
    manualItems: [
      {
        id: "manual_1",
        label: "Montaz rolet zewnetrznych",
        details: "6 okien",
        quantity: 6,
        unit: "szt.",
        unitNetPrice: 800,
        netPrice: 4800,
        vatRate: 0.23,
      },
    ],
  });
  const manualRow = est.items.find((i) => i.id === "manual_1");
  assert.ok(manualRow);
  assert.equal(manualRow.netPrice, 4800);
  assert.equal(manualRow.vatRate, 0.23);
  assert.equal(manualRow.calculationDetails, "6 szt. x 800 zl");
});
