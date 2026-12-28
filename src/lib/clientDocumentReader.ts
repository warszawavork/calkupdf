"use client";

/**
 * Local-First Browser Full-Book Document Reader (PDF / DOCX / TXT / MD / CSV).
 *
 * Reads up to 500 pages / 50 MB PDF books directly in the user's browser using Mozilla pdfjs-dist
 * (with same-origin `/pdf.worker.min.mjs` worker, 100% CSP-compliant and zero server timeout)
 * preserving exact Polish Unicode diacritics (ToUnicode CMap / CIDFont) and page numbers.
 */

import type { KnowledgeBookFileType } from "./assistantStudioTypes";
import { extractDocx } from "./knowledgeIngestion";
import { DEFAULT_KNOWLEDGE_LIMITS } from "./knowledgeBaseTypes";
import { MAX_BOOK_CHARS, MAX_BOOK_PAGES, type BookPageInput } from "./knowledgeBookChunker";

export const MAX_CLIENT_BOOK_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export interface ClientReadProgress {
  phase: "reading" | "chunking" | "uploading" | "committing";
  label: string;
  current: number;
  total: number;
  percent: number;
}

export interface ClientReadBookResult {
  ok: true;
  fileType: KnowledgeBookFileType;
  fileName: string;
  title: string;
  pageCount: number;
  pages: BookPageInput[];
  totalChars: number;
  isLikelyScannedPdf: boolean;
  truncatedByPageLimit: boolean;
}

export interface ClientReadBookError {
  ok: false;
  error: string;
}

export function detectClientBookFileType(fileName: string): KnowledgeBookFileType | null {
  const ext = fileName.trim().toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf" || ext === "docx" || ext === "txt" || ext === "md" || ext === "csv") {
    return ext;
  }
  return null;
}

function defaultBookTitleFromFileName(fileName: string): string {
  return (
    fileName
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120) || "Dokument firmowy"
  );
}

interface PdfTextItemLike {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
  height?: number;
}

function reconstructPdfPageText(items: unknown[]): string {
  const lines: string[] = [];
  let currentLine = "";
  let prevY: number | null = null;
  let prevHeight = 12;

  const flushLine = () => {
    const clean = currentLine.replace(/\s+/g, " ").trim();
    if (clean) lines.push(clean);
    currentLine = "";
  };

  for (const rawItem of items) {
    if (!rawItem || typeof rawItem !== "object") continue;
    const item = rawItem as PdfTextItemLike;
    if (typeof item.str !== "string") continue;

    const str = item.str;
    const y = Array.isArray(item.transform) && typeof item.transform[5] === "number" ? item.transform[5] : null;
    const h = typeof item.height === "number" && item.height > 2 ? item.height : prevHeight;

    if (prevY !== null && y !== null) {
      const dy = Math.abs(prevY - y);
      if (dy > Math.max(h, prevHeight) * 1.65) {
        flushLine();
        if (lines.length > 0 && lines[lines.length - 1] !== "") {
          lines.push("");
        }
      } else if (dy > Math.max(h, prevHeight) * 0.45) {
        flushLine();
      }
    }

    if (str) {
      if (currentLine && !currentLine.endsWith(" ") && !str.startsWith(" ")) {
        currentLine += " ";
      }
      currentLine += str;
    }

    if (item.hasEOL) {
      flushLine();
    }
    if (y !== null) prevY = y;
    if (h > 2) prevHeight = h;
  }

  flushLine();
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

async function readPdfInBrowser(
  file: File,
  onProgress?: (p: ClientReadProgress) => void
): Promise<ClientReadBookResult | ClientReadBookError> {
  try {
    const pdfjs = await import("pdfjs-dist");
    if (pdfjs.GlobalWorkerOptions) {
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    }

    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      disableFontFace: true,
    });
    const pdf = await loadingTask.promise;

    const totalPages = pdf.numPages;
    const pagesToRead = Math.min(totalPages, MAX_BOOK_PAGES);
    const pages: BookPageInput[] = [];
    let totalChars = 0;

    for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
      onProgress?.({
        phase: "reading",
        label: `Czytam PDF: strona ${pageNum} z ${pagesToRead}...`,
        current: pageNum,
        total: pagesToRead,
        percent: Math.round((pageNum / Math.max(1, pagesToRead)) * 65),
      });

      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = reconstructPdfPageText(textContent.items as unknown[]);
      if (pageText) {
        pages.push({ page: pageNum, text: pageText });
        totalChars += pageText.length;
      }
      page.cleanup();
    }

    await loadingTask.destroy();

    const avgCharsPerPage = totalChars / Math.max(1, pagesToRead);
    const isLikelyScannedPdf = totalChars < 120 || (pagesToRead >= 3 && avgCharsPerPage < 20);

    return {
      ok: true,
      fileType: "pdf",
      fileName: file.name,
      title: defaultBookTitleFromFileName(file.name),
      pageCount: totalPages,
      pages,
      totalChars,
      isLikelyScannedPdf,
      truncatedByPageLimit: totalPages > MAX_BOOK_PAGES,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (/password/i.test(msg)) {
      return {
        ok: false,
        error: "Ten plik PDF jest zabezpieczony haslem. Zapisz wersje bez hasla i sprobuj ponownie.",
      };
    }
    return {
      ok: false,
      error: "Nie udalo sie otworzyc pliku PDF w przegladarce. Sprawdz, czy plik nie jest uszkodzony.",
    };
  }
}

function splitPlainTextIntoVirtualPages(rawText: string, charsPerPage = 2_400): BookPageInput[] {
  const clean = rawText.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  const paragraphs = clean.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const pages: BookPageInput[] = [];
  let buf = "";
  let pageNum = 1;

  for (const para of paragraphs) {
    const candidate = buf ? `${buf}\n\n${para}` : para;
    if (buf && candidate.length > charsPerPage) {
      pages.push({ page: pageNum++, text: buf.trim() });
      buf = para;
    } else {
      buf = candidate;
    }
  }
  if (buf.trim()) {
    pages.push({ page: pageNum++, text: buf.trim() });
  }
  return pages;
}

export async function readFullBookFileInBrowser(
  file: File,
  onProgress?: (p: ClientReadProgress) => void
): Promise<ClientReadBookResult | ClientReadBookError> {
  const fileType = detectClientBookFileType(file.name);
  if (!fileType) {
    return {
      ok: false,
      error: "Obslugiwane formaty biblioteki to: PDF, DOCX, TXT, MD oraz CSV.",
    };
  }
  if (file.size > MAX_CLIENT_BOOK_FILE_BYTES) {
    return {
      ok: false,
      error: "Plik przekracza maksymalny rozmiar 50 MB.",
    };
  }

  if (fileType === "pdf") {
    return readPdfInBrowser(file, onProgress);
  }

  onProgress?.({
    phase: "reading",
    label: `Odczytuje dokument ${file.name}...`,
    current: 1,
    total: 1,
    percent: 40,
  });

  if (fileType === "docx") {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extracted = await extractDocx(bytes, {
      ...DEFAULT_KNOWLEDGE_LIMITS,
      maxExtractedCharsPerDocument: MAX_BOOK_CHARS,
      maxZipUncompressedBytes: 50 * 1024 * 1024,
    });
    if (!extracted.ok || extracted.fullText.trim().length < 15) {
      return {
        ok: false,
        error: extracted.errorMessage || "Nie udalo sie odczytac tekstu z pliku DOCX.",
      };
    }
    const pages = splitPlainTextIntoVirtualPages(extracted.fullText);
    return {
      ok: true,
      fileType: "docx",
      fileName: file.name,
      title: defaultBookTitleFromFileName(file.name),
      pageCount: pages.length,
      pages,
      totalChars: extracted.fullText.length,
      isLikelyScannedPdf: false,
      truncatedByPageLimit: false,
    };
  }

  const text = (await file.text()).replace(/\uFEFF/g, "").trim();
  if (text.length < 15) {
    return {
      ok: false,
      error: "Plik tekstowy jest pusty lub zbyt krotki (min. 15 znakow).",
    };
  }
  const pages = splitPlainTextIntoVirtualPages(text.slice(0, MAX_BOOK_CHARS));
  return {
    ok: true,
    fileType,
    fileName: file.name,
    title: defaultBookTitleFromFileName(file.name),
    pageCount: pages.length,
    pages,
    totalChars: Math.min(text.length, MAX_BOOK_CHARS),
    isLikelyScannedPdf: false,
    truncatedByPageLimit: false,
  };
}
