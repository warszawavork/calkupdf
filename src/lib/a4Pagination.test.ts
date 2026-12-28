import test from "node:test";
import assert from "node:assert/strict";
import {
  computeVisualA4PageCount,
  estimateOfferItemRowHeightPx,
  formatPolishA4PageCount,
  paginateA4Document,
} from "./a4Pagination";
import { computeSmartPageSlices } from "./exportDocumentHelpers";
import { computeTileNeeds } from "./constructionMath";

test("paginateA4Document keeps short offers on 1 A4 page and splits overflowing offers onto 2, 3, 4+ pages", () => {
  // 1. Short offer fits on 1 page
  const shortPages = paginateA4Document({
    mode: "auto",
    page1BodyHeightPx: 670,
    continuationBodyHeightPx: 950,
    tableHeaderHeightPx: 70,
    items: [
      { item: { id: "1" }, heightPx: 52 },
      { item: { id: "2" }, heightPx: 52 },
    ],
    closingBlocks: [
      { id: "summary", heightPx: 150 },
      { id: "signatures", heightPx: 90 },
    ],
  });
  assert.equal(shortPages.length, 1);
  assert.equal(shortPages[0].pageNumber, 1);
  assert.equal(shortPages[0].totalPages, 1);

  // 2. NORVIL-style 7 items + totals + notes + floorplan attachment + signatures -> 2 clean pages
  const norvilPages = paginateA4Document({
    mode: "auto",
    page1BodyHeightPx: 670,
    continuationBodyHeightPx: 950,
    tableHeaderHeightPx: 70,
    items: Array.from({ length: 7 }, (_, i) => ({
      item: { id: `n_${i + 1}` },
      heightPx: estimateOfferItemRowHeightPx({
        title: `Pozycja kosztorysowa NORVIL ${i + 1}`,
        description: "Szczegolowy opis zakresu prac i materialow standardu NORVIL.",
        hasQtySubline: true,
        isVatExempt: false,
      }),
    })),
    closingBlocks: [
      { id: "summary", heightPx: 170 },
      { id: "notes", heightPx: 95 },
      { id: "attachment", heightPx: 255 },
      { id: "signatures", heightPx: 110 },
    ],
  });
  assert.equal(norvilPages.length, 2);
  assert.equal(norvilPages[0].totalPages, 2);
  assert.equal(norvilPages[1].pageNumber, 2);
  assert.ok(norvilPages[1].closingBlocks.includes("attachment"));
  assert.ok(norvilPages[1].closingBlocks.includes("signatures"));

  // 3. Long 30-item offer -> 3+ pages with repeated table header on continuation pages
  const longPages = paginateA4Document({
    mode: "auto",
    page1BodyHeightPx: 670,
    continuationBodyHeightPx: 950,
    tableHeaderHeightPx: 70,
    items: Array.from({ length: 30 }, (_, i) => ({
      item: { id: `item_${i + 1}` },
      heightPx: 68,
    })),
    closingBlocks: [
      { id: "summary", heightPx: 160 },
      { id: "signatures", heightPx: 90 },
    ],
  });
  assert.ok(longPages.length >= 3, `Expected >= 3 pages for 30 items, got ${longPages.length}`);
  assert.equal(longPages[1].showTableHeader, true);
  assert.equal(
    longPages.reduce((sum, p) => sum + p.items.length, 0),
    30
  );

  // 4. "single" mode maximizes Page 1 fit and automatically spills onto Page 2+ only when overflowing
  const compactFit = paginateA4Document({
    mode: "single",
    page1BodyHeightPx: 670,
    continuationBodyHeightPx: 950,
    tableHeaderHeightPx: 70,
    items: Array.from({ length: 7 }, (_, i) => ({ item: { id: `c_${i}` }, heightPx: 70 })),
    closingBlocks: [{ id: "summary", heightPx: 160 }],
  });
  assert.equal(compactFit.length, 1);

  const singleOverflow = paginateA4Document({
    mode: "single",
    page1BodyHeightPx: 670,
    continuationBodyHeightPx: 950,
    tableHeaderHeightPx: 70,
    items: Array.from({ length: 20 }, (_, i) => ({ item: { id: `s_${i}` }, heightPx: 70 })),
    closingBlocks: [{ id: "summary", heightPx: 160 }],
  });
  assert.ok(singleOverflow.length >= 2, "Overflowing single-mode offer must auto-spill onto Page 2+");
  assert.equal(
    singleOverflow.reduce((sum, p) => sum + p.items.length, 0),
    20
  );
});

test("computeSmartPageSlices cuts along measured safe block boundaries instead of mid-line", () => {
  const safeBreaks = [300, 620, 960, 1080, 1450, 1890, 2100];
  const slices = computeSmartPageSlices(2400, 1100, safeBreaks);
  assert.equal(slices.length, 3);
  assert.equal(slices[0].startY, 0);
  assert.equal(slices[0].height, 1080); // Snapped cleanly to safe break 1080 instead of 1100
  assert.equal(slices[1].startY, 1080);
  assert.equal(slices[1].height, 1020); // Snapped cleanly to safe break 2100
  assert.equal(slices[2].startY, 2100);
  assert.equal(slices[2].height, 300);
});

test("computeTileNeeds computes editable glue & grout costs and per-wall breakdowns cleanly", () => {
  const res = computeTileNeeds({
    surfaces: [
      { widthM: 3.2, heightM: 2.6, deductM2: 1.6 },
      { widthM: 3.2, heightM: 2.4, deductM2: 0 },
    ],
    tileWidthCm: 60,
    tileHeightCm: 60,
    wastePercent: 10,
    boxAreaM2: 1.44,
    pricePerM2: 120,
    includeGlue: true,
    glueKgPerM2: 6,
    glueBagKg: 25,
    gluePricePerBag: 60,
    includeGrout: true,
    groutKgPerM2: 0.5,
    groutPackKg: 2,
    groutPricePerPack: 40,
  });

  assert.equal(res.surfaceRows.length, 2);
  assert.ok(res.surfaceRows[0].tilesCount > 0);
  assert.ok(res.surfaceRows[0].glueKg > 0);
  assert.ok(res.glueBagsNeeded > 0);
  assert.equal(res.glueCost, res.glueBagsNeeded * 60);
  assert.ok(res.groutPacksNeeded > 0);
  assert.equal(res.groutCost, res.groutPacksNeeded * 40);
  assert.equal(res.totalMaterialCost, res.estimatedCost + res.glueCost + res.groutCost);

  // Turning off glue and grout zeroes their costs cleanly
  const tilesOnly = computeTileNeeds({
    surfaces: [{ widthM: 3, heightM: 3, deductM2: 0 }],
    tileWidthCm: 60,
    tileHeightCm: 60,
    wastePercent: 10,
    boxAreaM2: 1.44,
    pricePerM2: 100,
    includeGlue: false,
    includeGrout: false,
  });
  assert.equal(tilesOnly.glueBagsNeeded, 0);
  assert.equal(tilesOnly.glueCost, 0);
  assert.equal(tilesOnly.groutPacksNeeded, 0);
  assert.equal(tilesOnly.groutCost, 0);
  assert.equal(tilesOnly.totalMaterialCost, tilesOnly.estimatedCost);
});

test("computeVisualA4PageCount and formatPolishA4PageCount handle native and continuous A4 previews", () => {
  assert.equal(computeVisualA4PageCount(1123, 0), 1);
  assert.equal(computeVisualA4PageCount(1130, 1), 1);
  assert.equal(computeVisualA4PageCount(1200, 0), 2);
  assert.equal(computeVisualA4PageCount(2500, 1), 3);
  assert.equal(computeVisualA4PageCount(2246, 2), 2);
  assert.equal(computeVisualA4PageCount(1100, 4), 4);

  assert.equal(formatPolishA4PageCount(1), "1 strona A4");
  assert.equal(formatPolishA4PageCount(2), "2 strony A4");
  assert.equal(formatPolishA4PageCount(4), "4 strony A4");
  assert.equal(formatPolishA4PageCount(5), "5 stron A4");
  assert.equal(formatPolishA4PageCount(12), "12 stron A4");
  assert.equal(formatPolishA4PageCount(22), "22 strony A4");
});
