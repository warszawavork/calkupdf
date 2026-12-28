/**
 * Pure layout & filename helpers for client-side A4 PDF/JPG export.
 * Kept free of DOM/library imports so they are cleanly unit-testable and tree-shakeable.
 */

const POLISH_CHAR_MAP: Record<string, string> = {
  ą: "a",
  ć: "c",
  ę: "e",
  ł: "l",
  ń: "n",
  ó: "o",
  ś: "s",
  ź: "z",
  ż: "z",
  Ą: "A",
  Ć: "C",
  Ę: "E",
  Ł: "L",
  Ń: "N",
  Ó: "O",
  Ś: "S",
  Ź: "Z",
  Ż: "Z",
};

export function sanitizeExportFilename(name: string): string {
  const transliterated = (name || "").replace(
    /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g,
    (ch) => POLISH_CHAR_MAP[ch] || ch
  );
  return (
    transliterated
      .trim()
      .replace(/[^a-zA-Z0-9-_]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "")
      .toLowerCase() || "dokument"
  );
}

/**
 * Picks a crisp 2x capture ratio for normal A4 sheets, stepping down to 1.5x
 * on very tall multi-page elements so mobile Safari/Chrome stay well under canvas memory limits.
 */
export function getSafePixelRatio(elWidth: number, elHeight: number): number {
  const area = Math.max(1, elWidth) * Math.max(1, elHeight);
  return area > 2_500_000 ? 1.5 : 2;
}

export interface A4FitLayout {
  mode: "single-full" | "single-fit-height" | "multi-page";
  drawWidth: number;
  drawHeight: number;
  offsetX: number;
  pageCount: number;
}

export function computeA4FitLayout(
  elWidth: number,
  elHeight: number,
  pageWidth = 210,
  pageHeight = 297
): A4FitLayout {
  const safeW = Math.max(1, elWidth);
  const safeH = Math.max(1, elHeight);
  const scaledHeightMm = (safeH * pageWidth) / safeW;

  if (scaledHeightMm <= pageHeight) {
    return {
      mode: "single-full",
      drawWidth: pageWidth,
      drawHeight: scaledHeightMm,
      offsetX: 0,
      pageCount: 1,
    };
  }

  // Tiny rounding overflow (<= 4mm) fits cleanly onto 1 page proportionally
  if (scaledHeightMm <= pageHeight + 4) {
    const drawWidth = (safeW * pageHeight) / safeH;
    return {
      mode: "single-fit-height",
      drawWidth,
      drawHeight: pageHeight,
      offsetX: Math.max(0, (pageWidth - drawWidth) / 2),
      pageCount: 1,
    };
  }

  const extraPages = Math.ceil(Math.max(0, scaledHeightMm - pageHeight - 2) / pageHeight);
  return {
    mode: "multi-page",
    drawWidth: pageWidth,
    drawHeight: scaledHeightMm,
    offsetX: 0,
    pageCount: 1 + extraPages,
  };
}

export interface SmartPageSlice {
  startY: number;
  height: number;
}

/**
 * Computes safe vertical pixel slices across a tall DOM capture using measured
 * child block boundaries (`safeBreakPointsPx`) so text lines, table rows, and cards
 * are NEVER cut in half across A4 page boundaries.
 */
export function computeSmartPageSlices(
  totalHeightPx: number,
  pageHeightPx: number,
  safeBreakPointsPx: number[] = []
): SmartPageSlice[] {
  const total = Math.max(1, Math.round(totalHeightPx));
  const pageH = Math.max(100, Math.round(pageHeightPx));

  if (total <= pageH + 14) {
    return [{ startY: 0, height: total }];
  }

  const sortedBreaks = Array.from(
    new Set(
      safeBreakPointsPx
        .map((y) => Math.round(y))
        .filter((y) => Number.isFinite(y) && y > 0 && y < total)
    )
  ).sort((a, b) => a - b);

  const slices: SmartPageSlice[] = [];
  let cursor = 0;
  let guard = 0;

  while (cursor < total && guard < 40) {
    guard += 1;
    const remaining = total - cursor;
    if (remaining <= pageH + 14) {
      slices.push({ startY: cursor, height: remaining });
      break;
    }

    const idealEnd = cursor + pageH;
    // Prefer a clean block boundary in the bottom 38% of the page (never leaving an almost-empty page)
    const minAcceptableEnd = cursor + Math.round(pageH * 0.62);
    let chosenEnd = idealEnd;

    for (let i = sortedBreaks.length - 1; i >= 0; i--) {
      const bp = sortedBreaks[i];
      if (bp <= idealEnd && bp >= minAcceptableEnd) {
        chosenEnd = bp;
        break;
      }
    }

    const sliceH = Math.max(1, chosenEnd - cursor);
    slices.push({ startY: cursor, height: sliceH });
    cursor = chosenEnd;
  }

  return slices.length > 0 ? slices : [{ startY: 0, height: total }];
}
