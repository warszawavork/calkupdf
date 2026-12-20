import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getClientIp,
  rateLimitHeaders,
  readBoundedJson,
  sanitizeMultiLine,
  sanitizeSingleLine,
} from "@/lib/apiSecurity";
import {
  buildVectorDocumentPdf,
  VectorPdfItem,
  VectorPdfVatRow,
} from "@/lib/serverPdf";

const PDF_RATE_LIMIT = 20;

export async function POST(req: Request) {
  const requestId = createRequestId();
  const ip = getClientIp(req);
  const rl = checkRateLimit(`pdf:${ip}`, PDF_RATE_LIMIT, 60_000);
  const baseHeaders = apiSecurityHeaders(requestId, rateLimitHeaders(rl, PDF_RATE_LIMIT));

  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Zbyt wiele eksportów PDF. Spróbuj ponownie za minutę.", requestId },
      { status: 429, headers: baseHeaders }
    );
  }

  const parsed = await readBoundedJson<{
    title?: unknown;
    docNumber?: unknown;
    issueDate?: unknown;
    dueDate?: unknown;
    sellerName?: unknown;
    sellerMeta?: unknown;
    buyerName?: unknown;
    buyerMeta?: unknown;
    paymentMethod?: unknown;
    bankAccount?: unknown;
    accentColor?: unknown;
    currency?: unknown;
    items?: unknown;
    vatSummary?: unknown;
    totalNet?: unknown;
    totalVat?: unknown;
    totalGross?: unknown;
    notes?: unknown;
    lang?: unknown;
  }>(req, 128 * 1024);

  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error, requestId },
      { status: parsed.status, headers: baseHeaders }
    );
  }

  const d = parsed.data;
  const rawItems = Array.isArray(d.items) ? d.items.slice(0, 200) : [];
  const items: VectorPdfItem[] = rawItems
    .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === "object")
    .map((it) => ({
      name: sanitizeSingleLine(it.name, 220) || "Pozycja",
      qty: typeof it.qty === "number" && Number.isFinite(it.qty) ? it.qty : 1,
      unit: sanitizeSingleLine(it.unit, 20) || "szt.",
      unitPrice:
        typeof it.unitPrice === "number" && Number.isFinite(it.unitPrice) ? it.unitPrice : 0,
      total: typeof it.total === "number" && Number.isFinite(it.total) ? it.total : 0,
    }));

  if (items.length === 0) {
    return NextResponse.json(
      { error: "Dokument musi zawierać przynajmniej jedną pozycję.", requestId },
      { status: 400, headers: baseHeaders }
    );
  }

  const rawVat = Array.isArray(d.vatSummary) ? d.vatSummary.slice(0, 8) : [];
  const vatSummary: VectorPdfVatRow[] = rawVat
    .filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === "object")
    .map((v) => ({
      rateLabel: sanitizeSingleLine(v.rateLabel, 16) || "23%",
      net: typeof v.net === "number" && Number.isFinite(v.net) ? v.net : 0,
      vat: typeof v.vat === "number" && Number.isFinite(v.vat) ? v.vat : 0,
      gross: typeof v.gross === "number" && Number.isFinite(v.gross) ? v.gross : 0,
    }));

  const totalGross =
    typeof d.totalGross === "number" && Number.isFinite(d.totalGross)
      ? d.totalGross
      : items.reduce((s, it) => s + it.total, 0);

  const rawAccent = sanitizeSingleLine(d.accentColor, 16);
  const accentColor = /^#[0-9a-fA-F]{6}$/.test(rawAccent) ? rawAccent : undefined;

  const pdfBuffer = buildVectorDocumentPdf({
    title: sanitizeSingleLine(d.title, 80) || "DOKUMENT A4",
    docNumber: sanitizeSingleLine(d.docNumber, 48) || "DOK/2026/01",
    issueDate: sanitizeSingleLine(d.issueDate, 20) || new Date().toISOString().slice(0, 10),
    dueDate: sanitizeSingleLine(d.dueDate, 20) || undefined,
    sellerName: sanitizeSingleLine(d.sellerName, 140) || "Wystawca",
    sellerMeta: sanitizeMultiLine(d.sellerMeta, 300),
    buyerName: sanitizeSingleLine(d.buyerName, 140) || "Klient",
    buyerMeta: sanitizeMultiLine(d.buyerMeta, 300),
    paymentMethod: sanitizeSingleLine(d.paymentMethod, 60) || undefined,
    bankAccount: sanitizeSingleLine(d.bankAccount, 48) || undefined,
    accentColor,
    currency: sanitizeSingleLine(d.currency, 8) || "PLN",
    items,
    vatSummary: vatSummary.length > 0 ? vatSummary : undefined,
    totalNet:
      typeof d.totalNet === "number" && Number.isFinite(d.totalNet) ? d.totalNet : undefined,
    totalVat:
      typeof d.totalVat === "number" && Number.isFinite(d.totalVat) ? d.totalVat : undefined,
    totalGross,
    notes: sanitizeMultiLine(d.notes, 800),
    lang: d.lang === "en" ? "en" : "pl",
  });

  const safeName = (sanitizeSingleLine(d.docNumber, 40) || "dokument")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .toLowerCase();

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="calcupdf_${safeName}.pdf"`,
    },
  });
}
