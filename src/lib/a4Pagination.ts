/**
 * Universal Multi-Page A4 Pagination Engine for CalcuPDF (Offers, Configurators, Invoices, Calculators).
 *
 * Splits long documents cleanly into discrete 794x1123 px A4 sheets (2, 3, 4+ pages)
 * with zero mid-row cuts, atomic closing blocks (totals, notes, floorplan attachments, signatures),
 * repeated table headers on continuation pages, and accurate "Strona X z Y" numbering.
 */

export const A4_SHEET_WIDTH_PX = 794;
export const A4_SHEET_HEIGHT_PX = 1123;

export type A4PageBreakMode = "auto" | "single";

export interface PaginatedClosingBlock<TBlockId extends string = string> {
  id: TBlockId;
  heightPx: number;
  /** Optional minimum space required after this block (e.g. avoid stranding a heading alone) */
  keepWithNext?: boolean;
}

export interface PaginatedA4Page<TItem, TBlockId extends string = string> {
  pageNumber: number;
  totalPages: number;
  isFirstPage: boolean;
  items: TItem[];
  showTableHeader: boolean;
  closingBlocks: TBlockId[];
}

export interface PaginateA4Input<TItem, TBlockId extends string> {
  mode?: A4PageBreakMode;
  /** Usable body height on Page 1 after header/contact/client cards and footer (px) */
  page1BodyHeightPx: number;
  /** Usable body height on Page 2+ after compact continuation header and footer (px) */
  continuationBodyHeightPx: number;
  /** Height of the table title + thead block (px) */
  tableHeaderHeightPx: number;
  /** Height of repeated thead block on continuation pages (px) */
  continuationTableHeaderHeightPx?: number;
  items: Array<{ item: TItem; heightPx: number }>;
  closingBlocks: PaginatedClosingBlock<TBlockId>[];
}

/**
 * Estimates the number of rendered lines for a text string inside a column of width `charsPerLine`.
 */
export function estimateWrappedLines(text: string | undefined | null, charsPerLine: number): number {
  const clean = (text ?? "").trim();
  if (!clean) return 0;
  const safeChars = Math.max(12, charsPerLine);
  const rawLines = clean.split(/\r?\n/);
  let total = 0;
  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) {
      total += 0.6;
      continue;
    }
    total += Math.max(1, Math.ceil(trimmed.length / safeChars));
  }
  return Math.ceil(total);
}

/**
 * Conservative height estimate for an OfferPreviewA4 table row (in px at 794px sheet width).
 */
export function estimateOfferItemRowHeightPx(params: {
  title: string;
  description?: string;
  hasQtySubline: boolean;
  isVatExempt: boolean;
}): number {
  const titleCharsPerLine = params.isVatExempt ? 68 : 44;
  const descCharsPerLine = params.isVatExempt ? 78 : 52;
  const titleLines = Math.max(1, estimateWrappedLines(params.title, titleCharsPerLine));
  const descLines = estimateWrappedLines(params.description, descCharsPerLine);
  const qtyPx = params.hasQtySubline ? 16 : 0;
  const descPx = descLines > 0 ? descLines * 14 + 4 : 0;
  return Math.ceil(18 + titleLines * 16 + qtyPx + descPx);
}

/**
 * Conservative height estimate for an InvoicePreviewA4 table row (in px at 794px sheet width).
 */
export function estimateInvoiceItemRowHeightPx(params: {
  name: string;
  extraMeta?: string;
  narrowColumn?: boolean;
}): number {
  const charsPerLine = params.narrowColumn ? 30 : 38;
  const nameLines = Math.max(1, estimateWrappedLines(params.name, charsPerLine));
  const metaLines = estimateWrappedLines(params.extraMeta, charsPerLine + 8);
  return Math.ceil(16 + nameLines * 15 + (metaLines > 0 ? metaLines * 13 + 3 : 0));
}

/**
 * Splits items and atomic closing blocks across as many A4 pages (1, 2, 3, 4...) as needed.
 */
export function paginateA4Document<TItem, TBlockId extends string>(
  input: PaginateA4Input<TItem, TBlockId>
): PaginatedA4Page<TItem, TBlockId>[] {
  const mode: A4PageBreakMode = input.mode ?? "single";

  // In "single" mode we maximize Page 1 fit (+18% capacity) so standard offers stay on 1 A4 sheet,
  // and only spill onto Page 2+ at the very end when content physically runs out of room.
  const basePage1Cap = Math.max(220, input.page1BodyHeightPx);
  const page1Cap = mode === "single" ? Math.round(basePage1Cap * 1.18) : basePage1Cap;
  const contCap = Math.max(360, input.continuationBodyHeightPx);
  const contTheadPx = input.continuationTableHeaderHeightPx ?? Math.min(44, input.tableHeaderHeightPx);

  interface DraftPage {
    isFirstPage: boolean;
    items: TItem[];
    showTableHeader: boolean;
    closingBlocks: TBlockId[];
    usedPx: number;
    capacityPx: number;
  }

  const pages: DraftPage[] = [
    {
      isFirstPage: true,
      items: [],
      showTableHeader: true,
      closingBlocks: [],
      usedPx: input.tableHeaderHeightPx,
      capacityPx: page1Cap,
    },
  ];

  const startContinuationPage = (withTableHeader: boolean): DraftPage => {
    const next: DraftPage = {
      isFirstPage: false,
      items: [],
      showTableHeader: withTableHeader,
      closingBlocks: [],
      usedPx: withTableHeader ? contTheadPx : 0,
      capacityPx: contCap,
    };
    pages.push(next);
    return next;
  };

  // 1. Flow table rows across pages without ever breaking a single row in half
  for (const entry of input.items) {
    let current = pages[pages.length - 1];
    const rowH = Math.max(28, entry.heightPx);
    if (current.items.length > 0 && current.usedPx + rowH > current.capacityPx) {
      current = startContinuationPage(true);
    }
    current.items.push(entry.item);
    current.usedPx += rowH;
  }

  // 2. Pack atomic closing blocks (totals, notes, floorplan attachment, signatures)
  for (let idx = 0; idx < input.closingBlocks.length; idx++) {
    const block = input.closingBlocks[idx];
    const nextBlock = input.closingBlocks[idx + 1];
    let current = pages[pages.length - 1];

    const requiredH = Math.max(20, block.heightPx);
    const lookaheadH = block.keepWithNext && nextBlock ? requiredH + Math.max(20, nextBlock.heightPx) : requiredH;
    const hasContentOnCurrent = current.items.length > 0 || current.closingBlocks.length > 0;

    if (hasContentOnCurrent && current.usedPx + lookaheadH > current.capacityPx) {
      current = startContinuationPage(false);
    }
    current.closingBlocks.push(block.id);
    current.usedPx += requiredH;
  }

  const totalPages = pages.length;
  return pages.map((p, idx) => ({
    pageNumber: idx + 1,
    totalPages,
    isFirstPage: p.isFirstPage,
    items: p.items,
    showTableHeader: p.showTableHeader,
    closingBlocks: p.closingBlocks,
  }));
}

/**
 * Computes how many A4 pages a rendered preview occupies.
 * Prefers explicit [data-a4-page="true"] sheet count when > 1, otherwise
 * splits continuous sheets automatically at every 1123px (A4 height) boundary.
 */
export function computeVisualA4PageCount(
  contentHeightPx: number,
  nativeSheetsCount: number,
  sheetHeightPx: number = A4_SHEET_HEIGHT_PX
): number {
  if (nativeSheetsCount > 1) return nativeSheetsCount;
  if (!Number.isFinite(contentHeightPx) || contentHeightPx <= sheetHeightPx + 12) {
    return 1;
  }
  return Math.max(2, Math.ceil(contentHeightPx / sheetHeightPx));
}

/**
 * Formats Polish page count label (e.g. "1 strona A4", "2 strony A4", "5 stron A4").
 */
export function formatPolishA4PageCount(count: number): string {
  const n = Math.max(1, Math.floor(count));
  if (n === 1) return "1 strona A4";
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${n} strony A4`;
  }
  return `${n} stron A4`;
}
