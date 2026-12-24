/**
 * Phase 22 Knowledge Base - Pure-TS Document Extractors, Normalizer & Structure-Aware Chunker.
 *
 * Compatible with Cloudflare Workers (uses Web APIs DecompressionStream / TextDecoder only -
 * zero native Node addons or heavy PDF/Office binaries).
 *
 * Supported formats:
 * - TXT / Markdown (UTF-8, preserves headings, sections, lists, numbering)
 * - CSV (RFC 4180 parser, separator auto-detect ,/;/\t, header mapping, row dedup, formula neutralization)
 * - DOCX (ZIP central-directory validation + DecompressionStream("deflate-raw") + anti-XXE XML extraction)
 * - PDF (detects /Encrypt, extracts text objects from uncompressed and FlateDecode streams via
 *   DecompressionStream("deflate"); honestly flags scanned/image-only PDFs with requiresOcr: true)
 */

import type {
  KnowledgeChunkRecord,
  KnowledgeLimitsConfig,
  StructuredCompanyFact,
  StructuredFaqEntry,
  SupportedKnowledgeFileType,
} from "./knowledgeBaseTypes";
import {
  DEFAULT_KNOWLEDGE_LIMITS,
  KNOWLEDGE_CHUNKING_VERSION,
} from "./knowledgeBaseTypes";
import {
  hasDangerousXmlEntities,
  inspectZipCentralDirectory,
  neutralizeCsvCell,
  sha256HexString,
} from "./knowledgeFileSecurity";

export interface ExtractedSection {
  page: number | null;
  sectionTitle: string | null;
  text: string;
}

export interface ExtractionResult {
  ok: boolean;
  sections: ExtractedSection[];
  fullText: string;
  pageCount: number | null;
  requiresOcr: boolean;
  warning: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  languageHint: "pl" | "en" | "mixed" | "unknown";
  truncated: boolean;
}

/**
 * Rough token estimator (~4 chars per token for PL/EN mixed business text).
 */
export function estimateTextTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.max(1, Math.ceil(trimmed.length / 4));
}

/**
 * Detects PL / EN / mixed language hint using lightweight diacritic & stopword ratios.
 */
export function detectLanguageHint(text: string): "pl" | "en" | "mixed" | "unknown" {
  const sample = text.slice(0, 4_000).toLowerCase();
  if (sample.trim().length < 20) return "unknown";

  const plDiacritics = (sample.match(/[ąćęłńóśźż]/g) ?? []).length;
  const plWords = (
    sample.match(/\b(?:oraz|jest|nie|dla|przez|cena|netto|brutto|dni|godziny|zamowien\w*|kontakt|oferta|uslug\w*|firma|zwrot\w*|dostaw\w*|faktura|vat)\b/g) ?? []
  ).length;
  const enWords = (
    sample.match(/\b(?:the|and|for|with|price|hours|delivery|return|contact|service|company|product|warranty|available|orders|from|your|that|this)\b/g) ?? []
  ).length;

  const plScore = plDiacritics * 0.7 + plWords;
  const enScore = enWords;

  if (plScore < 2 && enScore < 2) return "unknown";
  if (plScore >= 3 && enScore >= 3 && Math.min(plScore, enScore) / Math.max(plScore, enScore) >= 0.45) {
    return "mixed";
  }
  return plScore >= enScore ? "pl" : "en";
}

/**
 * Normalizes extracted text without damaging PL/EN diacritics, prices, dates,
 * SKU/model numbers, VAT rates, units, versions, or availability notes.
 */
export function normalizeKnowledgeText(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/\u0000/g, "")
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    // Join hyphenated words broken strictly across PDF lines (lowercase + hyphen + newline + lowercase)
    .replace(/([a-ząćęłńóśźż])-\n([a-ząćęłńóśźż])/g, "$1$2")
    // Replace non-breaking & weird spaces with regular ASCII space
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ")
    // Collapse repeated horizontal spaces while keeping line breaks
    .replace(/[ \t]+/g, " ")
    // Trim each line
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    // Collapse 3+ blank lines to 2
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function capText(text: string, maxChars: number): { text: string; truncated: boolean } {
  if (text.length <= maxChars) return { text, truncated: false };
  return { text: text.slice(0, maxChars).trim(), truncated: true };
}

/**
 * Decompresses raw DEFLATE or zlib DEFLATE bytes using Web Compression Streams API
 * with strict output size ceiling to defend against decompression bombs.
 */
async function decompressWithLimit(
  input: Uint8Array,
  format: "deflate" | "deflate-raw",
  maxOutputBytes: number
): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("DecompressionStream nie jest dostepny w tym srodowisku.");
  }
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream(format));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxOutputBytes) {
        await reader.cancel();
        throw new Error("ZIP_BOMB_DECOMPRESSION_LIMIT");
      }
      chunks.push(value);
    }
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

// ---------- TXT & Markdown ----------

export function extractTxtOrMarkdown(
  bytes: Uint8Array,
  limits: KnowledgeLimitsConfig = DEFAULT_KNOWLEDGE_LIMITS
): ExtractionResult {
  let raw: string;
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: "INVALID_UTF8",
      errorMessage: "Nie udalo sie odczytac pliku tekstowego jako UTF-8.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  const normalized = normalizeKnowledgeText(raw);
  const capped = capText(normalized, limits.maxExtractedCharsPerDocument);
  const lines = capped.text.split("\n");
  const sections: ExtractedSection[] = [];

  let currentHeading: string | null = null;
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join("\n").trim();
    if (body) {
      sections.push({
        page: null,
        sectionTitle: currentHeading,
        text: body,
      });
    }
    buffer = [];
  };

  for (const line of lines) {
    const mdHeading = line.match(/^#{1,6}\s+(.+)$/);
    if (mdHeading) {
      flush();
      currentHeading = mdHeading[1].trim().slice(0, 140);
      continue;
    }
    buffer.push(line);
  }
  flush();

  const finalSections =
    sections.length > 0
      ? sections
      : capped.text
        ? [{ page: null, sectionTitle: null, text: capped.text }]
        : [];

  return {
    ok: finalSections.length > 0,
    sections: finalSections,
    fullText: capped.text,
    pageCount: 1,
    requiresOcr: false,
    warning: capped.truncated
      ? `Tekst zostal przyciety do limitu ${limits.maxExtractedCharsPerDocument} znakow.`
      : null,
    errorCode: finalSections.length > 0 ? null : "EMPTY_EXTRACTED_TEXT",
    errorMessage:
      finalSections.length > 0 ? null : "Dokument nie zawiera zadnego tekstu do zaindeksowania.",
    languageHint: detectLanguageHint(capped.text),
    truncated: capped.truncated,
  };
}

// ---------- CSV ----------

function detectCsvSeparator(sampleLine: string): "," | ";" | "\t" {
  const counts: Array<{ sep: "," | ";" | "\t"; count: number }> = [
    { sep: ";", count: (sampleLine.match(/;/g) ?? []).length },
    { sep: ",", count: (sampleLine.match(/,/g) ?? []).length },
    { sep: "\t", count: (sampleLine.match(/\t/g) ?? []).length },
  ];
  counts.sort((a, b) => b.count - a.count);
  return counts[0].count > 0 ? counts[0].sep : ",";
}

function parseCsvRows(text: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === sep) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.length > 0));
}

export function extractCsv(
  bytes: Uint8Array,
  limits: KnowledgeLimitsConfig = DEFAULT_KNOWLEDGE_LIMITS
): ExtractionResult {
  let raw: string;
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: "INVALID_UTF8",
      errorMessage: "Plik CSV musi byc zakodowany w UTF-8.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  // Strip UTF-8 BOM if present
  const cleanRaw = raw.replace(/^\uFEFF/, "").trim();
  if (!cleanRaw) {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: "EMPTY_CSV",
      errorMessage: "Plik CSV jest pusty.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  const firstLine = cleanRaw.split(/\r?\n/, 1)[0] ?? "";
  const sep = detectCsvSeparator(firstLine);
  const rows = parseCsvRows(cleanRaw, sep);
  if (rows.length === 0) {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: "EMPTY_CSV_ROWS",
      errorMessage: "Nie znaleziono wierszy w pliku CSV.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  const headers = rows[0].map((h, idx) =>
    neutralizeCsvCell(h).replace(/^'/, "").trim() || `Kolumna ${idx + 1}`
  );
  const dataRows = rows.slice(1);
  const seen = new Set<string>();
  const lines: string[] = [];

  for (const r of dataRows) {
    const pairs: string[] = [];
    for (let c = 0; c < Math.max(headers.length, r.length); c++) {
      const valRaw = (r[c] ?? "").trim();
      if (!valRaw) continue;
      const safeVal = neutralizeCsvCell(valRaw);
      const colName = headers[c] ?? `Kolumna ${c + 1}`;
      pairs.push(`${colName}: ${safeVal}`);
    }
    if (pairs.length === 0) continue;
    const serialized = pairs.join(" | ");
    const dedupKey = serialized.toLowerCase();
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    lines.push(serialized);
  }

  // Handle header-only CSV gracefully
  if (lines.length === 0 && headers.length > 0) {
    lines.push(`Naglowki: ${headers.join(" | ")}`);
  }

  const fullNormalized = normalizeKnowledgeText(lines.join("\n"));
  const capped = capText(fullNormalized, limits.maxExtractedCharsPerDocument);
  const sections: ExtractedSection[] = [];
  const rowsPerSection = 20;
  const cappedLines = capped.text.split("\n");
  for (let i = 0; i < cappedLines.length; i += rowsPerSection) {
    const chunk = cappedLines.slice(i, i + rowsPerSection).join("\n").trim();
    if (chunk) {
      sections.push({
        page: null,
        sectionTitle: `Tabela CSV (wiersze ${i + 1}-${Math.min(i + rowsPerSection, cappedLines.length)})`,
        text: chunk,
      });
    }
  }

  return {
    ok: sections.length > 0,
    sections,
    fullText: capped.text,
    pageCount: 1,
    requiresOcr: false,
    warning: capped.truncated
      ? `Dane CSV zostaly przyciete do limitu ${limits.maxExtractedCharsPerDocument} znakow.`
      : null,
    errorCode: sections.length > 0 ? null : "EMPTY_CSV",
    errorMessage: sections.length > 0 ? null : "Brak tresci w pliku CSV.",
    languageHint: detectLanguageHint(capped.text),
    truncated: capped.truncated,
  };
}

// ---------- DOCX (OpenXML ZIP) ----------

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&amp;/g, "&");
}

function extractInlineWordText(xmlFragment: string): string {
  const parts: string[] = [];
  const tokenRegex = /<w:t(?:\s+[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\s*\/>/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(xmlFragment)) !== null) {
    if (match[1] !== undefined) {
      parts.push(decodeXmlEntities(match[1]));
    } else if (match[0].includes("w:tab")) {
      parts.push(" ");
    } else {
      parts.push("\n");
    }
  }
  return parts.join("").trim();
}

export async function extractDocx(
  bytes: Uint8Array,
  limits: KnowledgeLimitsConfig = DEFAULT_KNOWLEDGE_LIMITS
): Promise<ExtractionResult> {
  const zipCheck = inspectZipCentralDirectory(bytes, limits);
  if (!zipCheck.ok) {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: zipCheck.code,
      errorMessage: zipCheck.message,
      languageHint: "unknown",
      truncated: false,
    };
  }

  const docEntry = zipCheck.entries.find((e) => e.name === "word/document.xml");
  if (!docEntry) {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: "DOCX_MISSING_BODY",
      errorMessage: "Plik DOCX nie zawiera word/document.xml.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const offset = docEntry.localHeaderOffset;
  if (offset + 30 > bytes.length || view.getUint32(offset, true) !== 0x04034b50) {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: "DOCX_CORRUPT_HEADER",
      errorMessage: "Uszkodzony naglowek wpisu word/document.xml w pliku DOCX.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  const nameLen = view.getUint16(offset + 26, true);
  const extraLen = view.getUint16(offset + 28, true);
  const dataStart = offset + 30 + nameLen + extraLen;
  const dataEnd = dataStart + docEntry.compressedSize;
  if (dataEnd > bytes.length) {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: "DOCX_TRUNCATED_DATA",
      errorMessage: "Niepelne dane wewnatrz pliku DOCX.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  const compressedSlice = bytes.subarray(dataStart, dataEnd);
  let xmlBytes: Uint8Array;
  try {
    if (docEntry.compressionMethod === 0) {
      xmlBytes = compressedSlice;
    } else if (docEntry.compressionMethod === 8) {
      xmlBytes = await decompressWithLimit(
        compressedSlice,
        "deflate-raw",
        limits.maxZipUncompressedBytes
      );
    } else {
      return {
        ok: false,
        sections: [],
        fullText: "",
        pageCount: null,
        requiresOcr: false,
        warning: null,
        errorCode: "DOCX_UNSUPPORTED_COMPRESSION",
        errorMessage: "Nieobslugiwana metoda kompresji w pliku DOCX.",
        languageHint: "unknown",
        truncated: false,
      };
    }
  } catch (err) {
    const isBomb = err instanceof Error && err.message === "ZIP_BOMB_DECOMPRESSION_LIMIT";
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: isBomb ? "ZIP_BOMB_SIZE" : "DOCX_DECOMPRESS_ERROR",
      errorMessage: isBomb
        ? "Rozpakowany plik DOCX przekracza limit bezpieczenstwa."
        : "Nie udalo sie rozpakowac tresci dokumentu DOCX.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  const xml = new TextDecoder("utf-8", { fatal: false }).decode(xmlBytes);
  if (hasDangerousXmlEntities(xml)) {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: "XML_XXE_BLOCKED",
      errorMessage: "Wykryto niedozwolone encje XML (ochrona przed XXE) - plik zostal odrzucony.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  const sections: ExtractedSection[] = [];
  let currentHeading: string | null = null;
  let currentLines: string[] = [];

  const flush = () => {
    const body = normalizeKnowledgeText(currentLines.join("\n"));
    if (body) {
      sections.push({
        page: null,
        sectionTitle: currentHeading,
        text: body,
      });
    }
    currentLines = [];
  };

  // Parse top-level tables and paragraphs inside <w:body>
  const bodyMatch = xml.match(/<w:body[^>]*>([\s\S]*?)<\/w:body>/);
  const bodyXml = bodyMatch ? bodyMatch[1] : xml;

  const blockRegex = /<w:tbl\b[^>]*>([\s\S]*?)<\/w:tbl>|<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = blockRegex.exec(bodyXml)) !== null) {
    if (blockMatch[1] !== undefined) {
      // Table extraction: convert rows into readable pipe-separated lines
      const tblXml = blockMatch[1];
      const trRegex = /<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g;
      let trMatch: RegExpExecArray | null;
      while ((trMatch = trRegex.exec(tblXml)) !== null) {
        const tcRegex = /<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g;
        const cells: string[] = [];
        let tcMatch: RegExpExecArray | null;
        while ((tcMatch = tcRegex.exec(trMatch[1])) !== null) {
          const cellText = extractInlineWordText(tcMatch[1]).replace(/\n+/g, " ").trim();
          if (cellText) cells.push(cellText);
        }
        if (cells.length > 0) {
          currentLines.push(cells.join(" | "));
        }
      }
      continue;
    }

    const pXml = blockMatch[2] ?? "";
    const text = extractInlineWordText(pXml);
    if (!text) continue;

    const isHeading = /<w:pStyle\s+[^>]*w:val="(?:Heading|Naglowek|Title|Tytul)[0-9]*"/i.test(pXml);
    const isList = /<w:numPr\b/.test(pXml);

    if (isHeading) {
      flush();
      currentHeading = text.slice(0, 140);
    } else if (isList) {
      currentLines.push(`- ${text}`);
    } else {
      currentLines.push(text);
    }
  }
  flush();

  const fullTextRaw = sections
    .map((s) => (s.sectionTitle ? `${s.sectionTitle}\n${s.text}` : s.text))
    .join("\n\n");
  const capped = capText(normalizeKnowledgeText(fullTextRaw), limits.maxExtractedCharsPerDocument);

  return {
    ok: sections.length > 0 && capped.text.length > 0,
    sections: sections.length > 0 ? sections : [],
    fullText: capped.text,
    pageCount: 1,
    requiresOcr: false,
    warning: capped.truncated
      ? `Tekst DOCX zostal przyciety do limitu ${limits.maxExtractedCharsPerDocument} znakow.`
      : null,
    errorCode: capped.text.length > 0 ? null : "EMPTY_DOCX_TEXT",
    errorMessage:
      capped.text.length > 0 ? null : "Dokument DOCX nie zawiera tekstu do zaindeksowania.",
    languageHint: detectLanguageHint(capped.text),
    truncated: capped.truncated,
  };
}

// ---------- PDF (Pure-TS Worker-safe stream & text extractor) ----------

function decodePdfLiteralString(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "\\" && i + 1 < raw.length) {
      const next = raw[++i];
      if (next === "n") out += "\n";
      else if (next === "r") out += "\r";
      else if (next === "t") out += "\t";
      else if (next === "b") out += "\b";
      else if (next === "f") out += "\f";
      else if (next === "(" || next === ")" || next === "\\") out += next;
      else if (/[0-7]/.test(next)) {
        let oct = next;
        if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
        if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
        out += String.fromCharCode(parseInt(oct, 8));
      } else {
        out += next;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  const padded = clean.length % 2 === 0 ? clean : `${clean}0`;
  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 2) {
    const val = parseInt(padded.slice(i, i + 2), 16);
    if (Number.isFinite(val)) bytes.push(val);
  }
  // UTF-16BE BOM check (common for PL diacritics in PDF)
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let str = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      str += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return str;
  }
  return new TextDecoder("latin1").decode(new Uint8Array(bytes));
}

function extractTextFromPdfContentStream(content: string): string {
  const lines: string[] = [];
  const btRegex = /BT\b([\s\S]*?)ET\b/g;
  let btMatch: RegExpExecArray | null;

  while ((btMatch = btRegex.exec(content)) !== null) {
    const block = btMatch[1];
    let currentLine = "";

    // Walk PDF text operators in order
    const opRegex =
      /\((?:\\.|[^\\)])*\)\s*(?:Tj|'|")|\[(?:\\.|[^\]])*\]\s*TJ|<[0-9a-fA-F\s]+>\s*Tj|\b(?:T\*|Td|TD)\b/g;
    let opMatch: RegExpExecArray | null;
    while ((opMatch = opRegex.exec(block)) !== null) {
      const token = opMatch[0];
      if (token === "T*" || token.endsWith("Td") || token.endsWith("TD")) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
          currentLine = "";
        }
        continue;
      }

      if (token.startsWith("(")) {
        const innerEnd = token.lastIndexOf(")");
        const inner = innerEnd > 0 ? token.slice(1, innerEnd) : "";
        currentLine += decodePdfLiteralString(inner);
        if (token.endsWith("'") || token.endsWith('"')) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = "";
        }
      } else if (token.startsWith("<")) {
        const innerEnd = token.indexOf(">");
        const inner = innerEnd > 0 ? token.slice(1, innerEnd) : "";
        currentLine += decodePdfHexString(inner);
      } else if (token.startsWith("[")) {
        const arrEnd = token.lastIndexOf("]");
        const arr = arrEnd > 0 ? token.slice(1, arrEnd) : "";
        const itemRegex = /\((?:\\.|[^\\)])*\)|<[0-9a-fA-F\s]+>|-?\d+(?:\.\d+)?/g;
        let itemMatch: RegExpExecArray | null;
        while ((itemMatch = itemRegex.exec(arr)) !== null) {
          const item = itemMatch[0];
          if (item.startsWith("(")) {
            currentLine += decodePdfLiteralString(item.slice(1, -1));
          } else if (item.startsWith("<")) {
            currentLine += decodePdfHexString(item.slice(1, -1));
          } else {
            const kern = Number(item);
            if (Number.isFinite(kern) && kern < -120) {
              currentLine += " ";
            }
          }
        }
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }
  }

  return normalizeKnowledgeText(lines.join("\n"));
}

export async function extractPdf(
  bytes: Uint8Array,
  limits: KnowledgeLimitsConfig = DEFAULT_KNOWLEDGE_LIMITS
): Promise<ExtractionResult> {
  const latin1 = new TextDecoder("latin1").decode(bytes);
  if (!latin1.slice(0, 1024).includes("%PDF-")) {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: "INVALID_PDF_SIGNATURE",
      errorMessage: "Plik nie ma poprawnej sygnatury %PDF-.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  if (/\/Encrypt\b/.test(latin1)) {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: null,
      requiresOcr: false,
      warning: null,
      errorCode: "PDF_ENCRYPTED",
      errorMessage: "Zaszyfrowane lub zabezpieczone haslem pliki PDF nie sa obslugiwane.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  const pageMatches = latin1.match(/\/Type\s*\/Page\b(?!s)/g);
  const estimatedPages = Math.max(1, pageMatches ? pageMatches.length : 1);
  if (estimatedPages > limits.maxPdfPages) {
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: estimatedPages,
      requiresOcr: false,
      warning: null,
      errorCode: "PDF_TOO_MANY_PAGES",
      errorMessage: `Dokument PDF ma zbyt wiele stron (${estimatedPages} > ${limits.maxPdfPages}).`,
      languageHint: "unknown",
      truncated: false,
    };
  }

  const sections: ExtractedSection[] = [];
  let pageCursor = 0;

  // Iterate over all PDF streams (both uncompressed and FlateDecode)
  const streamRegex = /(<<[\s\S]*?>>)\s*stream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(latin1)) !== null) {
    const dict = match[1];
    const startIdx = match.index + match[0].length;
    const endIdx = latin1.indexOf("endstream", startIdx);
    if (endIdx < 0) break;

    let trimEnd = endIdx;
    while (trimEnd > startIdx && (bytes[trimEnd - 1] === 0x0a || bytes[trimEnd - 1] === 0x0d)) {
      trimEnd--;
    }

    const rawSlice = bytes.subarray(startIdx, trimEnd);
    const isFlate = /\/FlateDecode\b/.test(dict);
    let streamText = "";

    if (isFlate) {
      try {
        const decompressed = await decompressWithLimit(
          rawSlice,
          "deflate",
          Math.min(limits.maxZipUncompressedBytes, 5 * 1024 * 1024)
        );
        streamText = new TextDecoder("latin1").decode(decompressed);
      } catch {
        // Fallback: try raw deflate for streams missing zlib header
        try {
          const decompressed = await decompressWithLimit(
            rawSlice,
            "deflate-raw",
            Math.min(limits.maxZipUncompressedBytes, 5 * 1024 * 1024)
          );
          streamText = new TextDecoder("latin1").decode(decompressed);
        } catch {
          continue;
        }
      }
    } else {
      streamText = new TextDecoder("latin1").decode(rawSlice);
    }

    if (streamText.includes("BT") && streamText.includes("ET")) {
      const extracted = extractTextFromPdfContentStream(streamText);
      if (extracted) {
        pageCursor++;
        sections.push({
          page: Math.min(pageCursor, estimatedPages),
          sectionTitle: `Strona ${Math.min(pageCursor, estimatedPages)}`,
          text: extracted,
        });
      }
    }
  }

  // Fallback for minimal inline PDFs where BT/ET appears outside stream markers
  if (sections.length === 0 && latin1.includes("BT") && latin1.includes("ET")) {
    const inline = extractTextFromPdfContentStream(latin1);
    if (inline) {
      sections.push({ page: 1, sectionTitle: "Strona 1", text: inline });
    }
  }

  if (sections.length === 0) {
    // Honestly detect scanned / image-only PDF without faking OCR
    return {
      ok: false,
      sections: [],
      fullText: "",
      pageCount: estimatedPages,
      requiresOcr: true,
      warning: "Dokument PDF nie posiada warstwy tekstowej (wyglada na skan) i wymaga OCR.",
      errorCode: "PDF_REQUIRES_OCR",
      errorMessage:
        "Ten plik PDF nie zawiera warstwy tekstowej (prawdopodobnie skan lub grafika). OCR nie jest wlaczony w tym srodowisku - dodaj wersje tekstowa lub DOCX.",
      languageHint: "unknown",
      truncated: false,
    };
  }

  const fullTextRaw = sections.map((s) => s.text).join("\n\n");
  const capped = capText(normalizeKnowledgeText(fullTextRaw), limits.maxExtractedCharsPerDocument);

  return {
    ok: true,
    sections,
    fullText: capped.text,
    pageCount: Math.max(estimatedPages, sections.length),
    requiresOcr: false,
    warning: capped.truncated
      ? `Tekst PDF zostal przyciety do limitu ${limits.maxExtractedCharsPerDocument} znakow.`
      : null,
    errorCode: null,
    errorMessage: null,
    languageHint: detectLanguageHint(capped.text),
    truncated: capped.truncated,
  };
}

export async function extractKnowledgeDocument(params: {
  fileType: SupportedKnowledgeFileType;
  bytes: Uint8Array;
  limits?: KnowledgeLimitsConfig;
}): Promise<ExtractionResult> {
  const limits = params.limits ?? DEFAULT_KNOWLEDGE_LIMITS;
  switch (params.fileType) {
    case "txt":
    case "md":
      return extractTxtOrMarkdown(params.bytes, limits);
    case "csv":
      return extractCsv(params.bytes, limits);
    case "docx":
      return extractDocx(params.bytes, limits);
    case "pdf":
      return extractPdf(params.bytes, limits);
  }
}

// ---------- Structure-Aware Chunking ----------

export interface ChunkingOptions {
  targetChars?: number;
  minChars?: number;
  maxChars?: number;
  overlapChars?: number;
  maxChunks?: number;
}

const DEFAULT_CHUNKING: Required<ChunkingOptions> = {
  targetChars: 1_200,
  minChars: 80,
  maxChars: 1_800,
  overlapChars: 160,
  maxChunks: DEFAULT_KNOWLEDGE_LIMITS.maxChunksPerDocument,
};

function splitOversizedParagraph(text: string, maxChars: number, overlapChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const out: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(text.length, start + maxChars);
    if (end < text.length) {
      const sentenceBreak = Math.max(
        text.lastIndexOf(". ", end),
        text.lastIndexOf("\n", end),
        text.lastIndexOf("; ", end)
      );
      if (sentenceBreak > start + Math.floor(maxChars * 0.45)) {
        end = sentenceBreak + 1;
      } else {
        const spaceBreak = text.lastIndexOf(" ", end);
        if (spaceBreak > start + Math.floor(maxChars * 0.5)) {
          end = spaceBreak;
        }
      }
    }
    const piece = text.slice(start, end).trim();
    if (piece) out.push(piece);
    if (end >= text.length) break;
    start = Math.max(start + 1, end - overlapChars);
  }
  return out;
}

export async function chunkExtractedDocument(params: {
  documentId: string;
  assistantId: string;
  tenantScope: string;
  version: number;
  documentTitle: string;
  sections: ExtractedSection[];
  languageHint: "pl" | "en" | "mixed" | "unknown";
  status?: "active" | "staging";
  options?: ChunkingOptions;
}): Promise<KnowledgeChunkRecord[]> {
  const opts: Required<ChunkingOptions> = {
    ...DEFAULT_CHUNKING,
    ...params.options,
  };
  const chunks: KnowledgeChunkRecord[] = [];
  let sequence = 0;

  for (const section of params.sections) {
    if (chunks.length >= opts.maxChunks) break;
    const body = normalizeKnowledgeText(section.text);
    if (!body) continue;

    const paragraphs = body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let buffer = "";
    const pushBuffer = async (textToEmit: string) => {
      const clean = textToEmit.trim();
      if (!clean || chunks.length >= opts.maxChunks) return;
      const prefixed =
        section.sectionTitle && !clean.startsWith(section.sectionTitle)
          ? `${section.sectionTitle}\n${clean}`
          : clean;
      const contentHash = await sha256HexString(prefixed);
      const chunkId = `chk_${params.documentId}_v${params.version}_${String(sequence).padStart(4, "0")}_${contentHash.slice(0, 8)}`;
      chunks.push({
        chunkId,
        documentId: params.documentId,
        assistantId: params.assistantId,
        tenantScope: params.tenantScope,
        version: params.version,
        documentTitle: params.documentTitle,
        sourcePage: section.page,
        sectionTitle: section.sectionTitle,
        sequence,
        text: prefixed,
        tokenCount: estimateTextTokens(prefixed),
        contentHash,
        chunkingVersion: KNOWLEDGE_CHUNKING_VERSION,
        language: params.languageHint,
        status: params.status ?? "staging",
        kind: "document_chunk",
      });
      sequence++;
    };

    for (const para of paragraphs) {
      if (chunks.length >= opts.maxChunks) break;
      const pieces = splitOversizedParagraph(para, opts.maxChars, opts.overlapChars);
      for (const piece of pieces) {
        if (chunks.length >= opts.maxChunks) break;
        if (!buffer) {
          buffer = piece;
          continue;
        }
        if (buffer.length + piece.length + 2 <= opts.targetChars) {
          buffer = `${buffer}\n\n${piece}`;
        } else {
          await pushBuffer(buffer);
          const overlapTail =
            opts.overlapChars > 0 && buffer.length > opts.overlapChars
              ? buffer.slice(-opts.overlapChars).trim()
              : "";
          buffer = overlapTail && overlapTail.length + piece.length + 2 <= opts.maxChars
            ? `${overlapTail}\n\n${piece}`
            : piece;
        }
      }
    }

    if (buffer) {
      if (
        buffer.length < opts.minChars &&
        chunks.length > 0 &&
        chunks[chunks.length - 1].sectionTitle === section.sectionTitle &&
        chunks[chunks.length - 1].sourcePage === section.page &&
        chunks[chunks.length - 1].text.length + buffer.length <= opts.maxChars
      ) {
        const prev = chunks[chunks.length - 1];
        const merged = `${prev.text}\n\n${buffer}`;
        const newHash = await sha256HexString(merged);
        chunks[chunks.length - 1] = {
          ...prev,
          text: merged,
          tokenCount: estimateTextTokens(merged),
          contentHash: newHash,
        };
      } else {
        await pushBuffer(buffer);
      }
    }
  }

  return chunks;
}

/**
 * Converts active structured FAQ entries and company facts into discrete high-precision chunks
 * so short exact facts (prices, hours, warranties, addresses) are never buried in long prose.
 */
export async function buildChunksFromStructuredData(params: {
  assistantId: string;
  tenantScope: string;
  faqs: StructuredFaqEntry[];
  facts: StructuredCompanyFact[];
}): Promise<KnowledgeChunkRecord[]> {
  const chunks: KnowledgeChunkRecord[] = [];
  let seq = 0;

  const activeFaqs = params.faqs
    .filter((f) => f.status === "active" && f.question.trim() && f.answer.trim())
    .sort((a, b) => a.order - b.order);

  for (const faq of activeFaqs) {
    const tagLine = faq.tags.length > 0 ? `Tagi: ${faq.tags.join(", ")}\n` : "";
    const text = normalizeKnowledgeText(
      `FAQ (${faq.category})\n${tagLine}Pytanie: ${faq.question}\nOdpowiedz: ${faq.answer}`
    );
    const contentHash = await sha256HexString(text);
    chunks.push({
      chunkId: `chk_faq_${faq.id}_${contentHash.slice(0, 8)}`,
      documentId: `faq:${faq.id}`,
      assistantId: params.assistantId,
      tenantScope: params.tenantScope,
      version: 1,
      documentTitle: `FAQ - ${faq.category}`,
      sourcePage: null,
      sectionTitle: faq.question.slice(0, 120),
      sequence: seq++,
      text,
      tokenCount: estimateTextTokens(text),
      contentHash,
      chunkingVersion: KNOWLEDGE_CHUNKING_VERSION,
      language: detectLanguageHint(text),
      status: "active",
      kind: "structured_faq",
    });
  }

  for (const fact of params.facts) {
    if (!fact.label.trim() || !fact.content.trim()) continue;
    const text = normalizeKnowledgeText(
      `Informacja firmowa (${fact.category})\n${fact.label}: ${fact.content}`
    );
    const contentHash = await sha256HexString(text);
    chunks.push({
      chunkId: `chk_fact_${fact.id}_${contentHash.slice(0, 8)}`,
      documentId: `fact:${fact.id}`,
      assistantId: params.assistantId,
      tenantScope: params.tenantScope,
      version: 1,
      documentTitle: `Fakt firmowy - ${fact.label}`,
      sourcePage: null,
      sectionTitle: fact.label.slice(0, 120),
      sequence: seq++,
      text,
      tokenCount: estimateTextTokens(text),
      contentHash,
      chunkingVersion: KNOWLEDGE_CHUNKING_VERSION,
      language: detectLanguageHint(text),
      status: "active",
      kind: "company_fact",
    });
  }

  return chunks;
}
