import type { jsPDF as JsPdfType } from "jspdf";
import {
  computeA4FitLayout,
  computeSmartPageSlices,
  getSafePixelRatio,
  sanitizeExportFilename,
} from "./exportDocumentHelpers";

let htmlToImageLoader: Promise<typeof import("html-to-image")> | null = null;
let jsPdfLoader: Promise<typeof import("jspdf")> | null = null;

/**
 * Lazy-loads html-to-image on first export click so initial page bundles
 * stay lightweight until the user actually downloads a PDF or JPG.
 */
function loadHtmlToImage(): Promise<typeof import("html-to-image")> {
  if (!htmlToImageLoader) {
    htmlToImageLoader = import("html-to-image");
  }
  return htmlToImageLoader;
}

/**
 * Lazy-loads jsPDF on first PDF export click and caches the module promise.
 */
function loadJsPdf(): Promise<typeof import("jspdf")> {
  if (!jsPdfLoader) {
    jsPdfLoader = import("jspdf");
  }
  return jsPdfLoader;
}

async function waitForRenderReady(): Promise<void> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      /* ignore font readiness errors */
    }
  }
}

async function createA4Pdf(title: string): Promise<JsPdfType> {
  const { jsPDF } = await loadJsPdf();
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  pdf.setProperties({
    title: title || "Dokument CalcuPDF",
    creator: "CalcuPDF",
    subject: "Dokument A4 wygenerowany lokalnie w przegladarce",
  });
  return pdf;
}

function collectSafeBreakPointsPx(element: HTMLElement): number[] {
  const rootRect = element.getBoundingClientRect();
  if (!rootRect || rootRect.height <= 0) return [];
  const scaleFactor =
    element.offsetHeight > 0 && rootRect.height > 0
      ? element.offsetHeight / rootRect.height
      : 1;
  const nodes = element.querySelectorAll<HTMLElement>(
    "[data-pdf-block], tr, section, .break-inside-avoid, h2, h3, p, li"
  );
  const points: number[] = [];
  nodes.forEach((node) => {
    const r = node.getBoundingClientRect();
    if (r.height <= 0) return;
    const topPx = (r.top - rootRect.top) * scaleFactor;
    const bottomPx = (r.bottom - rootRect.top) * scaleFactor;
    if (topPx > 40) points.push(topPx);
    if (bottomPx > 40) points.push(bottomPx);
  });
  return points;
}

function addSingleSheetToPdf(
  pdf: JsPdfType,
  dataUrl: string,
  elWidth: number,
  elHeight: number,
  pageWidth: number,
  pageHeight: number
): void {
  const layout = computeA4FitLayout(elWidth, elHeight, pageWidth, pageHeight);
  if (layout.mode === "single-full" || layout.mode === "single-fit-height") {
    pdf.addImage(
      dataUrl,
      "JPEG",
      layout.offsetX,
      0,
      layout.drawWidth,
      layout.drawHeight,
      undefined,
      "FAST"
    );
    return;
  }
  const drawWidth = (elWidth * pageHeight) / Math.max(1, elHeight);
  if (drawWidth <= pageWidth) {
    pdf.addImage(
      dataUrl,
      "JPEG",
      Math.max(0, (pageWidth - drawWidth) / 2),
      0,
      drawWidth,
      pageHeight,
      undefined,
      "FAST"
    );
  } else {
    pdf.addImage(dataUrl, "JPEG", 0, 0, pageWidth, pageHeight, undefined, "FAST");
  }
}

async function addSmartSlicedCanvasToPdf(
  pdf: JsPdfType,
  fullCanvas: HTMLCanvasElement,
  elWidth: number,
  elHeight: number,
  safeBreakPointsPx: number[],
  pageWidth: number,
  pageHeight: number
): Promise<void> {
  const pxPerMm = elWidth / pageWidth;
  // Leave 8mm clean breathing margin at bottom on continuation cuts for footer
  const usablePageHeightPx = Math.floor((pageHeight - 8) * pxPerMm);
  const slices = computeSmartPageSlices(elHeight, usablePageHeightPx, safeBreakPointsPx);

  const canvasScaleY = fullCanvas.height / Math.max(1, elHeight);

  for (let i = 0; i < slices.length; i++) {
    const slice = slices[i];
    if (i > 0) pdf.addPage();

    const srcY = Math.max(0, Math.round(slice.startY * canvasScaleY));
    const srcH = Math.max(
      1,
      Math.min(fullCanvas.height - srcY, Math.round(slice.height * canvasScaleY))
    );

    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = fullCanvas.width;
    pageCanvas.height = srcH;
    const ctx = pageCanvas.getContext("2d");
    if (!ctx) continue;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    ctx.drawImage(
      fullCanvas,
      0,
      srcY,
      fullCanvas.width,
      srcH,
      0,
      0,
      fullCanvas.width,
      srcH
    );

    const sliceUrl = pageCanvas.toDataURL("image/jpeg", 0.96);
    const drawHeightMm = Math.min(pageHeight - (i === 0 ? 0 : 6), slice.height / pxPerMm);
    const topMarginMm = i === 0 ? 0 : 4;
    pdf.addImage(
      sliceUrl,
      "JPEG",
      0,
      topMarginMm,
      pageWidth,
      drawHeightMm,
      undefined,
      "FAST"
    );
  }
}

function applyPageFooters(pdf: JsPdfType): void {
  const totalPages = pdf.getNumberOfPages();
  if (totalPages <= 1) return;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    pdf.text(`Strona ${i} / ${totalPages} · CalcuPDF`, pageWidth - 12, pageHeight - 4.5, {
      align: "right",
    });
  }
}

function findExplicitA4Pages(element: HTMLElement): HTMLElement[] {
  const nested = Array.from(element.querySelectorAll<HTMLElement>('[data-a4-page="true"]'));
  if (nested.length > 0) return nested;
  if (element.getAttribute("data-a4-page") === "true") return [element];
  return [];
}

/**
 * Shared client-side A4 PDF export engine for all CalcuPDF generators & calculators.
 *
 * 1. If the DOM contains explicit `[data-a4-page="true"]` sheets (OfferPreviewA4, InvoicePreviewA4,
 *    TileCalculator 3D PDF, NORVIL & Pipeline Configurators), each A4 sheet is captured 1:1 into its
 *    own crisp 210x297 mm PDF page with zero cut-offs and native styled page footers.
 * 2. Otherwise, if a single legacy container overflows 1 A4 page, it automatically slices along
 *    measured block/table-row boundaries so text lines and rows are never sliced in half.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  filenameBase: string
): Promise<void> {
  const [{ toJpeg, toCanvas }, pdf] = await Promise.all([
    loadHtmlToImage(),
    createA4Pdf(filenameBase),
    waitForRenderReady(),
  ]);

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  // Mode 1: Explicit discrete A4 pages (native multi-page layout)
  const explicitPages = findExplicitA4Pages(element);
  if (explicitPages.length > 0) {
    for (let i = 0; i < explicitPages.length; i++) {
      const sheet = explicitPages[i];
      const w = sheet.offsetWidth || 794;
      const h = sheet.offsetHeight || 1123;
      const layout = computeA4FitLayout(w, h, pageWidth, pageHeight);

      if (i > 0) pdf.addPage();

      if (layout.mode === "multi-page") {
        // Safety net: even if a single explicit sheet still overflows (e.g. giant freeform text),
        // slice cleanly at block boundaries instead of shrinking/clipping it!
        const pixelRatio = getSafePixelRatio(w, h);
        const safeBreaks = collectSafeBreakPointsPx(sheet);
        const canvas = await toCanvas(sheet, {
          pixelRatio,
          backgroundColor: "#ffffff",
        });
        await addSmartSlicedCanvasToPdf(pdf, canvas, w, h, safeBreaks, pageWidth, pageHeight);
      } else {
        const pixelRatio = getSafePixelRatio(w, h);
        const dataUrl = await toJpeg(sheet, {
          quality: 0.96,
          pixelRatio,
          backgroundColor: "#ffffff",
        });
        addSingleSheetToPdf(pdf, dataUrl, w, h, pageWidth, pageHeight);
      }
    }

    // Native [data-a4-page] sheets already render their own styled "Strona X z Y" footer
    const hasNativeFooter = explicitPages.every(
      (s) => s.getAttribute("data-a4-native-footer") === "true"
    );
    if (!hasNativeFooter) {
      applyPageFooters(pdf);
    }

    pdf.save(`calcupdf_${sanitizeExportFilename(filenameBase)}.pdf`);
    return;
  }

  // Mode 2: Legacy single-root container -> single-page fit OR smart block-boundary multi-page slicing
  const elWidth = element.offsetWidth || 794;
  const elHeight = element.offsetHeight || 1123;
  const layout = computeA4FitLayout(elWidth, elHeight, pageWidth, pageHeight);
  const pixelRatio = getSafePixelRatio(elWidth, elHeight);

  if (layout.mode === "multi-page") {
    const safeBreaks = collectSafeBreakPointsPx(element);
    const fullCanvas = await toCanvas(element, {
      pixelRatio,
      backgroundColor: "#ffffff",
    });
    await addSmartSlicedCanvasToPdf(
      pdf,
      fullCanvas,
      elWidth,
      elHeight,
      safeBreaks,
      pageWidth,
      pageHeight
    );
    applyPageFooters(pdf);
  } else {
    const dataUrl = await toJpeg(element, {
      quality: 0.96,
      pixelRatio,
      backgroundColor: "#ffffff",
    });
    addSingleSheetToPdf(pdf, dataUrl, elWidth, elHeight, pageWidth, pageHeight);
  }

  pdf.save(`calcupdf_${sanitizeExportFilename(filenameBase)}.pdf`);
}

/**
 * Shared client-side high-res JPG export engine for all CalcuPDF generators & calculators.
 */
export async function exportElementToJpg(
  element: HTMLElement,
  filenameBase: string
): Promise<void> {
  const [{ toJpeg }] = await Promise.all([loadHtmlToImage(), waitForRenderReady()]);
  const elWidth = element.offsetWidth || 794;
  const elHeight = element.offsetHeight || 1123;
  const pixelRatio = getSafePixelRatio(elWidth, elHeight);

  const dataUrl = await toJpeg(element, {
    quality: 0.95,
    pixelRatio,
    backgroundColor: "#ffffff",
  });

  const link = document.createElement("a");
  link.download = `calcupdf_${sanitizeExportFilename(filenameBase)}.jpg`;
  link.href = dataUrl;
  link.click();
}

/**
 * Exports multiple A4 DOM nodes as separate crisp pages inside a single PDF file
 * (e.g. 4-copy CMR bundle or Lease Agreement + Handover Protocol).
 */
export async function exportElementsToMultiPagePdf(
  elements: HTMLElement[],
  filenameBase: string
): Promise<void> {
  const validElements = elements.filter((el): el is HTMLElement => Boolean(el));
  if (validElements.length === 0) return;

  const [{ toJpeg, toCanvas }, pdf] = await Promise.all([
    loadHtmlToImage(),
    createA4Pdf(filenameBase),
    waitForRenderReady(),
  ]);

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  let pageAdded = false;

  for (let i = 0; i < validElements.length; i++) {
    const el = validElements[i];
    const nestedPages = findExplicitA4Pages(el);
    const sheets = nestedPages.length > 0 ? nestedPages : [el];

    for (const sheet of sheets) {
      if (pageAdded) pdf.addPage();
      pageAdded = true;
      const w = sheet.offsetWidth || 794;
      const h = sheet.offsetHeight || 1123;
      const layout = computeA4FitLayout(w, h, pageWidth, pageHeight);
      const pixelRatio = getSafePixelRatio(w, h);

      if (layout.mode === "multi-page") {
        const safeBreaks = collectSafeBreakPointsPx(sheet);
        const canvas = await toCanvas(sheet, {
          pixelRatio,
          backgroundColor: "#ffffff",
        });
        await addSmartSlicedCanvasToPdf(pdf, canvas, w, h, safeBreaks, pageWidth, pageHeight);
      } else {
        const dataUrl = await toJpeg(sheet, {
          quality: 0.95,
          pixelRatio,
          backgroundColor: "#ffffff",
        });
        addSingleSheetToPdf(pdf, dataUrl, w, h, pageWidth, pageHeight);
      }
    }
  }

  applyPageFooters(pdf);
  pdf.save(`calcupdf_${sanitizeExportFilename(filenameBase)}.pdf`);
}
