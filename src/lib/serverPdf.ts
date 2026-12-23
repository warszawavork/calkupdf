import { jsPDF } from "jspdf";

/**
 * Pure server-side vector A4 PDF generator for structured CalcuPDF documents.
 * Uses crisp vector typography, clean margins, hairline dividers, and automatic pagination
 * with repeated table headers and `Strona X / Y` numbering.
 */

export interface VectorPdfItem {
  name: string;
  qty: number;
  unit?: string;
  unitPrice: number;
  total: number;
}

export interface VectorPdfVatRow {
  rateLabel: string;
  net: number;
  vat: number;
  gross: number;
}

export interface VectorPdfPayload {
  title: string;
  docNumber: string;
  issueDate: string;
  dueDate?: string;
  sellerName: string;
  sellerMeta?: string;
  buyerName: string;
  buyerMeta?: string;
  paymentMethod?: string;
  bankAccount?: string;
  accentColor?: string;
  currency?: string;
  items: VectorPdfItem[];
  vatSummary?: VectorPdfVatRow[];
  totalNet?: number;
  totalVat?: number;
  totalGross: number;
  notes?: string;
  lang?: "pl" | "en";
}

function parseHexRgb(hex?: string): [number, number, number] {
  if (typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    const clean = hex.trim().slice(1);
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [180, 83, 9];
}

const PL_MAP: Record<string, string> = {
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

function pdfSafeText(text: string): string {
  return text
    .replace(/[\x00-\x09\x0B-\x1F\x7F]/g, " ")
    .replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, (ch) => PL_MAP[ch] || ch);
}

function formatMoney(amount: number, currency: string): string {
  return `${amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} ${pdfSafeText(currency)}`;
}

export function buildVectorDocumentPdf(input: VectorPdfPayload): ArrayBuffer {
  const pl = input.lang !== "en";
  const currency = input.currency || "PLN";
  const [accR, accG, accB] = parseHexRgb(input.accentColor);
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  doc.setProperties({
    title: pdfSafeText(`${input.title} ${input.docNumber}`),
    creator: "CalcuPDF Vector PDF Engine",
    subject: pdfSafeText(input.title),
  });

  const margin = 16;
  const pageW = 210;
  const pageH = 297;
  const contentW = pageW - margin * 2;
  let y = 20;

  // Header accent band
  doc.setFillColor(accR, accG, accB);
  doc.rect(margin, y, contentW, 2.2, "F");
  y += 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafeText(input.title), margin, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(pdfSafeText(`${pl ? "Nr" : "No."} ${input.docNumber}`), pageW - margin, y - 4, {
    align: "right",
  });
  doc.text(pdfSafeText(`${pl ? "Data" : "Date"}: ${input.issueDate}`), pageW - margin, y + 1.5, {
    align: "right",
  });
  if (input.dueDate) {
    doc.text(
      pdfSafeText(`${pl ? "Termin platnosci" : "Due date"}: ${input.dueDate}`),
      pageW - margin,
      y + 6.5,
      { align: "right" }
    );
  }
  y += input.dueDate ? 16 : 14;

  // Seller / Buyer columns
  const colW = (contentW - 10) / 2;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y - 4, pageW - margin, y - 4);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(accR, accG, accB);
  doc.text(pdfSafeText(pl ? "SPRZEDAWCA / WYSTAWCA" : "SELLER / ISSUER"), margin, y + 2);
  doc.text(pdfSafeText(pl ? "NABYWCA / KLIENT" : "BUYER / CLIENT"), margin + colW + 10, y + 2);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafeText(input.sellerName), margin, y + 8, { maxWidth: colW });
  doc.text(pdfSafeText(input.buyerName), margin + colW + 10, y + 8, { maxWidth: colW });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  if (input.sellerMeta) {
    doc.text(pdfSafeText(input.sellerMeta), margin, y + 14, { maxWidth: colW });
  }
  if (input.buyerMeta) {
    doc.text(pdfSafeText(input.buyerMeta), margin + colW + 10, y + 14, { maxWidth: colW });
  }

  y += 30;

  const drawTableHeader = () => {
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y, contentW, 8, "F");
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y + 8, pageW - margin, y + 8);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(pdfSafeText(pl ? "Lp." : "#"), margin + 2, y + 5.5);
    doc.text(pdfSafeText(pl ? "Nazwa pozycji" : "Description"), margin + 12, y + 5.5);
    doc.text(pdfSafeText(pl ? "Ilosc" : "Qty"), margin + 114, y + 5.5, { align: "right" });
    doc.text(pdfSafeText(pl ? "Cena jedn." : "Unit price"), margin + 145, y + 5.5, { align: "right" });
    doc.text(pdfSafeText(pl ? "Wartosc" : "Total"), pageW - margin - 2, y + 5.5, { align: "right" });
    y += 12;
  };

  drawTableHeader();

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  input.items.forEach((item, idx) => {
    const lines = doc.splitTextToSize(pdfSafeText(item.name || "-"), 86) as string[];
    const rowH = Math.max(7, lines.length * 4.5 + 3);
    if (y + rowH > pageH - 36) {
      doc.addPage();
      y = 20;
      drawTableHeader();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
    }

    doc.setTextColor(100, 116, 139);
    doc.text(String(idx + 1), margin + 2, y + 1);

    doc.setTextColor(15, 23, 42);
    doc.text(lines, margin + 12, y + 1);

    doc.setTextColor(51, 65, 85);
    doc.text(pdfSafeText(`${item.qty} ${item.unit || "szt."}`), margin + 114, y + 1, {
      align: "right",
    });
    doc.text(formatMoney(item.unitPrice, currency), margin + 145, y + 1, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text(formatMoney(item.total, currency), pageW - margin - 2, y + 1, { align: "right" });
    doc.setFont("helvetica", "normal");

    y += rowH;
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y - 2, pageW - margin, y - 2);
  });

  // Optional VAT summary breakdown table
  if (input.vatSummary && input.vatSummary.length > 0) {
    const vatBlockH = 10 + input.vatSummary.length * 5.5;
    if (y + vatBlockH > pageH - 42) {
      doc.addPage();
      y = 22;
    } else {
      y += 4;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(pdfSafeText(pl ? "Podsumowanie VAT" : "VAT Summary"), margin, y + 2);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    for (const row of input.vatSummary.slice(0, 8)) {
      doc.setTextColor(51, 65, 85);
      doc.text(
        pdfSafeText(
          `${row.rateLabel}:  ${pl ? "netto" : "net"} ${formatMoney(row.net, currency)}  |  VAT ${formatMoney(row.vat, currency)}  |  ${pl ? "brutto" : "gross"} ${formatMoney(row.gross, currency)}`
        ),
        margin,
        y + 2
      );
      y += 5;
    }
  }

  // Totals & Payment block
  if (y + 38 > pageH - 22) {
    doc.addPage();
    y = 24;
  } else {
    y += 6;
  }

  // Payment metadata on left side of totals row
  if (input.paymentMethod || input.bankAccount) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(pdfSafeText(pl ? "Dane platnosci" : "Payment details"), margin, y + 5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    let py = y + 11;
    if (input.paymentMethod) {
      doc.text(
        pdfSafeText(`${pl ? "Metoda" : "Method"}: ${input.paymentMethod}`),
        margin,
        py,
        { maxWidth: contentW - 84 }
      );
      py += 5;
    }
    if (input.bankAccount) {
      doc.text(
        pdfSafeText(`${pl ? "Rachunek" : "Account"}: ${input.bankAccount}`),
        margin,
        py,
        { maxWidth: contentW - 84 }
      );
    }
  }

  const boxW = 78;
  const boxX = pageW - margin - boxW;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(boxX, y, boxW, 24, 2, 2, "F");

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  if (typeof input.totalNet === "number") {
    doc.text(pdfSafeText(pl ? "Suma netto:" : "Subtotal:"), boxX + 4, y + 7);
    doc.text(formatMoney(input.totalNet, currency), boxX + boxW - 4, y + 7, { align: "right" });
  }
  if (typeof input.totalVat === "number") {
    doc.text("VAT:", boxX + 4, y + 13);
    doc.text(formatMoney(input.totalVat, currency), boxX + boxW - 4, y + 13, { align: "right" });
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafeText(pl ? "Razem brutto:" : "Total due:"), boxX + 4, y + 20);
  doc.setTextColor(accR, accG, accB);
  doc.text(formatMoney(input.totalGross, currency), boxX + boxW - 4, y + 20, { align: "right" });

  if (input.notes) {
    y += 32;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafeText(input.notes), margin, y, { maxWidth: contentW });
  }

  // Page numbering footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageH - 14, pageW - margin, pageH - 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      pdfSafeText(`CalcuPDF · ${input.docNumber}`),
      margin,
      pageH - 9
    );
    doc.text(
      pdfSafeText(`${pl ? "Strona" : "Page"} ${p} / ${totalPages}`),
      pageW - margin,
      pageH - 9,
      { align: "right" }
    );
  }

  return doc.output("arraybuffer");
}
