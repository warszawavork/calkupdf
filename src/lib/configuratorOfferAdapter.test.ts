import test from "node:test";
import assert from "node:assert/strict";
import { computeOfferSummary } from "./offerMath";
import { DEFAULT_OFFER_STYLE } from "@/types/offer";
import {
  mergeConfiguratorOfferStyle,
  norvilToOfferData,
  pipelineToOfferData,
  sanitizeOfferOverrides,
  sanitizeOfferStyleForStorage,
} from "./configuratorOfferAdapter";
import {
  calculateNorvilCost,
  createInitialNorvilConfig,
} from "./norvil/norvilEngine";
import {
  NORVIL_SERVER_COMPANY_DATA,
  NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES,
  NORVIL_SERVER_DEFAULT_PRICING_RATES,
} from "./norvil/norvilServerData";
import {
  calculatePipelineEstimate,
  createInitialPipelineAnswers,
  createPipelineTemplate,
} from "./pipelineConfigurator";

test("sanitizeOfferStyleForStorage clamps watermark/stamp values and rejects unsafe URLs", () => {
  const sanitized = sanitizeOfferStyleForStorage({
    accentColor: "#1E3A8A",
    showStamp: true,
    stampMode: "advisor",
    stampShape: "modern",
    stampLine1: "Jan Doradca",
    showWatermark: true,
    watermarkMode: "text",
    watermarkText: "POUFNE",
    watermarkOpacity: 0.99,
    watermarkScale: 25,
    watermarkPosition: "custom",
    watermarkX: 140,
    watermarkY: -10,
    watermarkRotate: 180,
    logoDataUrl: "javascript:alert(1)",
    watermarkImageDataUrl: "data:image/png;base64,abc123",
  });

  assert.equal(sanitized.accentColor, "#1E3A8A");
  assert.equal(sanitized.showStamp, true);
  assert.equal(sanitized.stampMode, "advisor");
  assert.equal(sanitized.stampShape, "modern");
  assert.equal(sanitized.stampLine1, "Jan Doradca");
  assert.equal(sanitized.watermarkOpacity, 0.35);
  assert.equal(sanitized.watermarkScale, 10);
  assert.equal(sanitized.watermarkX, 92);
  assert.equal(sanitized.watermarkY, 8);
  assert.equal(sanitized.watermarkRotate, 90);
  assert.equal(sanitized.logoDataUrl, null);
  assert.equal(sanitized.watermarkImageDataUrl, "data:image/png;base64,abc123");
});

test("mergeConfiguratorOfferStyle enforces clear precedence: default < legacy < company < user", () => {
  const merged = mergeConfiguratorOfferStyle({
    fallbackLogoUrl: "data:image/png;base64,companyLogo",
    legacyDesign: {
      accentColor: "#E98636",
      primaryColor: "#20252B",
      showWatermark: true,
      watermarkText: "NORVIL",
    },
    companyStyle: {
      accentColor: "#065F46",
      showStamp: true,
      stampLine1: "NORVIL SP. Z O.O.",
      showWatermark: true,
      watermarkText: "NORVIL",
    },
    userStyle: {
      showWatermark: true,
      watermarkText: "MOJ ZNAK WODNY",
      watermarkPosition: "center",
    },
  });

  assert.equal(merged.accentColor, "#065F46");
  assert.equal(merged.showStamp, true);
  assert.equal(merged.stampLine1, "NORVIL SP. Z O.O.");
  assert.equal(merged.watermarkText, "MOJ ZNAK WODNY");
  assert.equal(merged.watermarkPosition, "center");
  assert.equal(merged.logoDataUrl, "data:image/png;base64,companyLogo");

  // Explicit logoDataUrl: null clears the fallback logo cleanly
  const clearedLogo = mergeConfiguratorOfferStyle({
    fallbackLogoUrl: "data:image/png;base64,companyLogo",
    userStyle: { ...DEFAULT_OFFER_STYLE, logoDataUrl: null },
  });
  assert.equal(clearedLogo.logoDataUrl, null);
});

test("norvilToOfferData maps full items, discounts, sketch attachment, and computes coherent VAT totals", () => {
  const config = createInitialNorvilConfig(NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES);
  config.clientName = "Anna Nowak";
  config.clientLocation = "Piaseczno";
  config.customDiscountAmount = -5000;
  config.uploadedSketchUrl = "data:image/png;base64,sketch123";
  config.uploadedSketchName = "rzut-parteru.png";
  config.customAgreements = ["Montaz w maju 2027"];

  const res = calculateNorvilCost(
    config,
    NORVIL_SERVER_DEFAULT_PRICING_RATES,
    NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES
  );
  const offerData = norvilToOfferData({
    config,
    result: res,
    companyData: NORVIL_SERVER_COMPANY_DATA,
    overrides: sanitizeOfferOverrides({
      docBadge: "OFERTA SPECJALNA",
      extraNotes: "Dodatkowa uwaga doradcy",
    }),
  });

  assert.equal(offerData.clientName, "Anna Nowak");
  assert.equal(offerData.docBadge, "OFERTA SPECJALNA");
  assert.equal(offerData.attachment3dDataUrl, "data:image/png;base64,sketch123");
  assert.ok(offerData.items.length >= 4);
  assert.ok(offerData.items.every((i) => i.vatRate === 8 || i.vatRate === 23));
  assert.ok(offerData.discountPercent > 0);
  assert.ok(offerData.notesText.includes("Rabat Inwestorski NORVIL"));
  assert.ok(offerData.notesText.includes("Montaz w maju 2027"));
  assert.ok(offerData.notesText.includes("Dodatkowa uwaga doradcy"));
  assert.equal(offerData.nonBindingEstimate, true);

  const summary = computeOfferSummary(offerData);
  assert.equal(
    Math.round((summary.totalNet + summary.totalVat) * 100),
    Math.round(summary.totalGross * 100)
  );
  assert.ok(summary.discountNetAmount > 0);
});

test("norvilToOfferData executive mode (tylko_suma) preserves exact net subtotal by VAT rate", () => {
  const config = createInitialNorvilConfig(NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES);
  config.pdfPricingMode = "tylko_suma";
  const res = calculateNorvilCost(
    config,
    NORVIL_SERVER_DEFAULT_PRICING_RATES,
    NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES
  );
  const offerData = norvilToOfferData({
    config,
    result: res,
    companyData: NORVIL_SERVER_COMPANY_DATA,
  });

  // Grouped by VAT rates (8% and 23% max 2 summary lines)
  assert.ok(offerData.items.length >= 1 && offerData.items.length <= 2);
  const summary = computeOfferSummary(offerData);
  assert.equal(Math.round(summary.totalNet), Math.round(res.totalNet));
  assert.equal(
    Math.round((summary.totalNet + summary.totalVat) * 100),
    Math.round(summary.totalGross * 100)
  );
  // Bucketed grosz VAT stays within rounding tolerance of per-line integer-rounded NORVIL VAT
  assert.ok(Math.abs(summary.totalGross - res.totalGross) <= 5);
});

test("pipelineToOfferData maps items and advisor discount cleanly without duplicating discount rows", () => {
  const schema = createPipelineTemplate("domy_modulowe");
  const answers = createInitialPipelineAnswers(schema);
  answers.client_name = "Marek Testowy";
  const estimate = calculatePipelineEstimate(schema, answers, {
    quoteDate: "2026-12-28",
    advisorDiscountPercent: 5,
  });

  const offerData = pipelineToOfferData({
    schema,
    estimate,
    quoteNumber: "MOD-2026-12-001",
    quoteDate: "2026-12-28",
    pricingView: "pelny",
    overrides: { companyNip: "123-456-78-90" },
  });

  assert.equal(offerData.clientName, "Marek Testowy");
  assert.equal(offerData.companyNip, "123-456-78-90");
  assert.equal(offerData.discountPercent, 5);
  assert.ok(offerData.items.every((i) => i.id !== "advisor_discount"));
  assert.ok(offerData.items.every((i) => i.netPrice > 0));

  const summary = computeOfferSummary(offerData);
  assert.equal(summary.discountPct, 5);
  assert.ok(summary.totalGross > 0);
  assert.equal(
    Math.round((summary.totalNet + summary.totalVat) * 100),
    Math.round(summary.totalGross * 100)
  );
});
