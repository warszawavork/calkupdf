import test from "node:test";
import assert from "node:assert/strict";
import {
  computeA4FitLayout,
  getSafePixelRatio,
  sanitizeExportFilename,
} from "./exportDocumentHelpers";

test("sanitizeExportFilename transliterates Polish diacritics and strips unsafe chars", () => {
  assert.equal(
    sanitizeExportFilename("Faktura VAT / Żółć & Gęślą 2026!"),
    "faktura_vat_zolc_gesla_2026"
  );
  assert.equal(sanitizeExportFilename("   "), "dokument");
});

test("getSafePixelRatio uses 2x for standard A4 and steps down to 1.5x for giant canvases", () => {
  assert.equal(getSafePixelRatio(794, 1123), 2);
  assert.equal(getSafePixelRatio(794, 4000), 1.5);
});

test("computeA4FitLayout distinguishes single-page, 4mm tolerance fit, and multi-page splits", () => {
  const single = computeA4FitLayout(794, 1120);
  assert.equal(single.mode, "single-full");
  assert.equal(single.pageCount, 1);

  const tolerant = computeA4FitLayout(794, 1134);
  assert.equal(tolerant.mode, "single-fit-height");
  assert.equal(tolerant.pageCount, 1);

  const multi = computeA4FitLayout(794, 2400);
  assert.equal(multi.mode, "multi-page");
  assert.equal(multi.pageCount, 3);
});
