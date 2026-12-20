import type { jsPDF as JsPdfType } from "jspdf";
import {
  computeA4FitLayout,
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
    subject: "Dokument A4 wygenerowany lokalnie w przeglądarce",
  });
  return pdf;
}

function addImageAspectSafe(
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

  // Genuine multi-page overflow
  let remaining = layout.drawHeight;
  let position = 0;
  pdf.addImage(dataUrl, "JPEG", 0, position, pageWidth, layout.drawHeight, undefined, "FAST");
  remaining -= pageHeight;
  while (remaining > 2) {
    position -= pageHeight;
    pdf.addPage();
    pdf.addImage(dataUrl, "JPEG", 0, position, pageWidth, layout.drawHeight, undefined, "FAST");
    remaining -= pageHeight;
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
    pdf.text(`Strona ${i} / ${totalPages} · CalcuPDF`, pageWidth - 12, pageHeight - 5, {
      align: "right",
    });
  }
}

/**
 * Shared client-side A4 PDF export engine for all CalcuPDF generators & calculators.
 * Dynamically imports html-to-image + jsPDF on demand to keep page loads fast.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  filenameBase: string
): Promise<void> {
  const [{ toJpeg }, pdf] = await Promise.all([
    loadHtmlToImage(),
    createA4Pdf(filenameBase),
    waitForRenderReady(),
  ]);

  const elWidth = element.offsetWidth || 794;
  const elHeight = element.offsetHeight || 1123;
  const pixelRatio = getSafePixelRatio(elWidth, elHeight);

  const dataUrl = await toJpeg(element, {
    quality: 0.96,
    pixelRatio,
    backgroundColor: "#ffffff",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  addImageAspectSafe(pdf, dataUrl, elWidth, elHeight, pageWidth, pageHeight);
  applyPageFooters(pdf);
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
  const validElements = elements.filter(
    (el): el is HTMLElement => Boolean(el)
  );
  if (validElements.length === 0) return;

  const [{ toJpeg }, pdf] = await Promise.all([
    loadHtmlToImage(),
    createA4Pdf(filenameBase),
    waitForRenderReady(),
  ]);

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  for (let i = 0; i < validElements.length; i++) {
    const el = validElements[i];
    const elWidth = el.offsetWidth || 794;
    const elHeight = el.offsetHeight || 1123;
    const pixelRatio = getSafePixelRatio(elWidth, elHeight);
    const dataUrl = await toJpeg(el, {
      quality: 0.95,
      pixelRatio,
      backgroundColor: "#ffffff",
    });
    if (i > 0) pdf.addPage();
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
    } else {
      pdf.addImage(dataUrl, "JPEG", 0, 0, pageWidth, pageHeight, undefined, "FAST");
    }
  }

  applyPageFooters(pdf);
  pdf.save(`calcupdf_${sanitizeExportFilename(filenameBase)}.pdf`);
}

export interface VectorPdfFallbackPayload {
  title: string;
  docNumber: string;
  issueDate?: string;
  dueDate?: string;
  paymentMethod?: string;
  bankAccount?: string;
  accentColor?: string;
  sellerName: string;
  sellerMeta?: string;
  buyerName: string;
  buyerMeta?: string;
  currency?: string;
  items: Array<{
    name: string;
    qty: number;
    unit: string;
    unitPrice: number;
    total: number;
  }>;
  vatSummary?: Array<{
    rateLabel: string;
    net: number;
    vat: number;
    gross: number;
  }>;
  totalNet?: number;
  totalVat?: number;
  totalGross?: number;
  notes?: string;
  lang?: "pl" | "en";
}

/**
 * Requests a crisp server-generated vector A4 PDF via POST /api/pdf,
 * falling back cleanly to the client DOM snapshot export if offline or unavailable.
 */
export async function exportVectorPdfWithFallback(
  payload: VectorPdfFallbackPayload,
  fallbackElement: HTMLElement | null,
  filenameBase: string
): Promise<"server" | "client"> {
  try {
    const res = await fetch("/api/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("server_pdf_failed");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calcupdf_${sanitizeExportFilename(filenameBase)}.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return "server";
  } catch {
    if (fallbackElement) {
      await exportElementToPdf(fallbackElement, filenameBase);
      return "client";
    }
    throw new Error("Nie udało się wygenerować pliku PDF.");
  }
}
