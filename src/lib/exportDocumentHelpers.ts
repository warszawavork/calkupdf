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
