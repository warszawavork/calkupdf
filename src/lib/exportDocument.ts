import { toJpeg, toPng } from "html-to-image";
import { jsPDF } from "jspdf";

function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .replace(/[^a-zA-Z0-9-_]/g, "_")
      .replace(/_+/g, "_")
      .toLowerCase() || "dokument"
  );
}

/**
 * Shared client-side A4 PDF export engine for all CalcuPDF generators & calculators.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  filenameBase: string
): Promise<void> {
  const dataUrl = await toPng(element, {
    pixelRatio: 2,
    backgroundColor: "#ffffff",
    cacheBust: true,
  });

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  pdf.addImage(dataUrl, "PNG", 0, 0, pageWidth, pageHeight);
  pdf.save(`calcupdf_${sanitizeFilename(filenameBase)}.pdf`);
}

/**
 * Shared client-side high-res JPG export engine for all CalcuPDF generators & calculators.
 */
export async function exportElementToJpg(
  element: HTMLElement,
  filenameBase: string
): Promise<void> {
  const dataUrl = await toJpeg(element, {
    quality: 0.95,
    pixelRatio: 2,
    backgroundColor: "#ffffff",
    cacheBust: true,
  });

  const link = document.createElement("a");
  link.download = `calcupdf_${sanitizeFilename(filenameBase)}.jpg`;
  link.href = dataUrl;
  link.click();
}
