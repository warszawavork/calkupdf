/**
 * Phase 22 File Security, Magic-Byte Validation, Anti-Zip-Bomb & XXE Guards,
 * Safe Private R2 Object Keys, and Server-Side HMAC Tenant Scope Derivation.
 *
 * Security invariants:
 * - Never trusts browser-supplied Content-Type or filename extension alone.
 * - Explicitly rejects executables, HTML/SVG/JS scripts, macros (docm/xlsm),
 *   encrypted PDFs, ZIP bombs, and XML entity expansion (<!ENTITY / <!DOCTYPE).
 * - Tenant scope identifiers are HMAC-SHA256 derived (never raw email or UID in vector metadata).
 * - Private storage keys never live in public/ and never contain email addresses.
 */

import type {
  KnowledgeLimitsConfig,
  SupportedKnowledgeFileType,
} from "./knowledgeBaseTypes";
import { DEFAULT_KNOWLEDGE_LIMITS } from "./knowledgeBaseTypes";

const ALLOWED_EXTENSIONS = new Set<SupportedKnowledgeFileType>([
  "pdf",
  "docx",
  "txt",
  "md",
  "csv",
]);

const FORBIDDEN_EXTENSIONS = new Set([
  "exe",
  "bat",
  "cmd",
  "sh",
  "ps1",
  "msi",
  "dll",
  "js",
  "mjs",
  "cjs",
  "ts",
  "html",
  "htm",
  "svg",
  "xml",
  "php",
  "py",
  "rb",
  "jar",
  "docm",
  "xlsm",
  "pptm",
  "zip",
  "rar",
  "7z",
  "tar",
  "gz",
]);

export interface FileValidationResult {
  ok: boolean;
  fileType?: SupportedKnowledgeFileType;
  canonicalMime?: string;
  sanitizedFileName?: string;
  contentHash?: string;
  errorCode?: string;
  errorMessage?: string;
  malwareScanStatus: "not_available_in_environment" | "blocked";
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function sha256HexBytes(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy);
  return bytesToHex(new Uint8Array(digest));
}

export async function sha256HexString(text: string): Promise<string> {
  return sha256HexBytes(new TextEncoder().encode(text));
}

/**
 * Derives an opaque, non-reversible tenantScope identifier for vector metadata & R2 paths
 * using HMAC-SHA256 when a server secret is available, falling back to salted SHA-256 in local tests.
 * Raw Firebase UID or email never leaks into vector metadata.
 */
export async function deriveTenantScopeId(params: {
  ownerUid: string;
  assistantId: string;
  hmacSecret?: string;
}): Promise<string> {
  const payload = `calcupdf-kb-v1:${params.ownerUid}:${params.assistantId}`;
  const secret = (params.hmacSecret || "").trim();
  if (secret.length >= 16) {
    const keyBytes = new TextEncoder().encode(secret);
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sig = await crypto.subtle.sign(
      "HMAC",
      cryptoKey,
      new TextEncoder().encode(payload)
    );
    return `ts_${bytesToHex(new Uint8Array(sig)).slice(0, 32)}`;
  }
  const digest = await sha256HexString(`local-fallback:${payload}`);
  return `ts_${digest.slice(0, 32)}`;
}

/**
 * Builds private R2 storage object key strictly without email addresses or traversal segments.
 */
export function buildPrivateKnowledgeStorageKey(params: {
  tenantScope: string;
  assistantId: string;
  documentId: string;
  version?: number;
}): string {
  const sanitize = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  const scope = sanitize(params.tenantScope);
  const assistant = sanitize(params.assistantId);
  const doc = sanitize(params.documentId);
  if (!scope || !assistant || !doc) {
    throw new Error("Nieprawidlowe segmenty sciezki prywatnego storage.");
  }
  if (params.version && params.version > 1) {
    return `knowledge/${scope}/${assistant}/${doc}/v${Math.floor(params.version)}/original`;
  }
  return `knowledge/${scope}/${assistant}/${doc}/original`;
}

export function sanitizeOriginalFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "dokument";
  const cleaned = base
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[<>:"|?*]/g, "_")
    .trim()
    .slice(0, 120);
  return cleaned || "dokument.txt";
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx < 0 || idx === name.length - 1) return "";
  return name.slice(idx + 1).toLowerCase();
}

function startsWithBytes(buf: Uint8Array, sig: number[]): boolean {
  if (buf.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (buf[i] !== sig[i]) return false;
  }
  return true;
}

function decodeAsciiSnippet(buf: Uint8Array, maxBytes = 65_536): string {
  const slice = buf.subarray(0, Math.min(buf.length, maxBytes));
  return new TextDecoder("latin1").decode(slice);
}

export interface ZipEntryMeta {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

/**
 * Inspects a ZIP archive (DOCX container) for entries, macros, zip-bomb ratios,
 * path traversal, and dangerous entry counts before any decompression occurs.
 */
export function inspectZipCentralDirectory(
  bytes: Uint8Array,
  limits: Pick<
    KnowledgeLimitsConfig,
    "maxZipEntries" | "maxZipUncompressedBytes" | "maxZipCompressionRatio"
  > = DEFAULT_KNOWLEDGE_LIMITS
): { ok: true; entries: ZipEntryMeta[] } | { ok: false; code: string; message: string } {
  if (bytes.length < 22) {
    return { ok: false, code: "ZIP_TRUNCATED", message: "Archiwum DOCX jest uszkodzone lub niekompletne." };
  }

  // Locate End of Central Directory (EOCD) signature 0x06054b50 from the tail
  const minOffset = Math.max(0, bytes.length - 65_557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    return { ok: false, code: "ZIP_EOCD_MISSING", message: "Nieprawidlowa struktura archiwum DOCX." };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  if (totalEntries > limits.maxZipEntries) {
    return {
      ok: false,
      code: "ZIP_TOO_MANY_ENTRIES",
      message: `Archiwum DOCX zawiera zbyt wiele obiektow (${totalEntries} > ${limits.maxZipEntries}).`,
    };
  }

  const entries: ZipEntryMeta[] = [];
  let cursor = cdOffset;
  let totalUncompressed = 0;

  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > bytes.length) {
      return { ok: false, code: "ZIP_CORRUPT_CD", message: "Uszkodzony katalog centralny archiwum DOCX." };
    }
    const sig = view.getUint32(cursor, true);
    if (sig !== 0x02014b50) {
      return { ok: false, code: "ZIP_INVALID_SIG", message: "Nieprawidlowy wpis w archiwum DOCX." };
    }
    const compressionMethod = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    if (cursor + 46 + nameLen > bytes.length) {
      return { ok: false, code: "ZIP_TRUNCATED_ENTRY", message: "Uszkodzona nazwa wpisu w DOCX." };
    }
    const name = new TextDecoder("utf-8", { fatal: false }).decode(
      bytes.subarray(cursor + 46, cursor + 46 + nameLen)
    );

    if (name.includes("..") || name.startsWith("/") || name.includes("\\")) {
      return {
        ok: false,
        code: "ZIP_PATH_TRAVERSAL",
        message: "Wykryto niedozwolona sciezke wewnatrz archiwum DOCX.",
      };
    }

    const lower = name.toLowerCase();
    if (lower.includes("vbaproject") || lower.endsWith(".bin") && lower.includes("macro")) {
      return {
        ok: false,
        code: "DOCX_MACROS_FORBIDDEN",
        message: "Pliki zawierajace makra (VBA) sa zablokowane ze wzgledow bezpieczenstwa.",
      };
    }

    if (compressionMethod !== 0 && compressionMethod !== 8) {
      return {
        ok: false,
        code: "ZIP_UNSUPPORTED_METHOD",
        message: "Archiwum DOCX uzywa nieobslugiwanej metody kompresji.",
      };
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > limits.maxZipUncompressedBytes) {
      return {
        ok: false,
        code: "ZIP_BOMB_SIZE",
        message: "Rozpakowany rozmiar DOCX przekracza dopuszczalny limit bezpieczenstwa.",
      };
    }

    const ratio = uncompressedSize / Math.max(1, compressedSize);
    if (uncompressedSize > 64 * 1024 && ratio > limits.maxZipCompressionRatio) {
      return {
        ok: false,
        code: "ZIP_BOMB_RATIO",
        message: "Wykryto podejrzany stopien kompresji archiwum (potencjalny zip bomb).",
      };
    }

    entries.push({ name, compressionMethod, compressedSize, uncompressedSize, localHeaderOffset });
    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return { ok: true, entries };
}

/**
 * Rejects dangerous XML entity expansion / DTD constructs before XML parsing.
 */
export function hasDangerousXmlEntities(xml: string): boolean {
  return /<!ENTITY\b|<!DOCTYPE\b|SYSTEM\s+["']file:|SYSTEM\s+["']https?:/i.test(xml);
}

/**
 * Neutralizes spreadsheet formula prefixes so exported/quoted CSV cells never execute formulas.
 */
export function neutralizeCsvCell(raw: string): string {
  const trimmed = raw.replace(/\u0000/g, "");
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

/**
 * Checks if buffer is valid UTF-8 without binary NUL bytes.
 */
function checkUtf8Text(bytes: Uint8Array): { ok: true; text: string } | { ok: false } {
  for (let i = 0; i < Math.min(bytes.length, 65_536); i++) {
    if (bytes[i] === 0x00) return { ok: false };
  }
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { ok: true, text };
  } catch {
    return { ok: false };
  }
}

function looksLikeActiveMarkup(text: string): boolean {
  return /^\s*(?:<!doctype\s+html|<html\b|<script\b|<svg\b|<\?php\b)/i.test(text);
}

/**
 * Full server-side file validation pipeline combining extension allowlist, size cap,
 * magic-byte inspection, executable rejection, PDF encryption check, DOCX zip-bomb check,
 * and UTF-8 / active-HTML checks.
 */
export async function validateKnowledgeFileUpload(params: {
  fileName: string;
  declaredMimeType?: string;
  bytes: Uint8Array;
  limits?: KnowledgeLimitsConfig;
}): Promise<FileValidationResult> {
  const limits = params.limits ?? DEFAULT_KNOWLEDGE_LIMITS;
  const sanitizedFileName = sanitizeOriginalFileName(params.fileName);
  const ext = getFileExtension(sanitizedFileName);

  if (!params.bytes || params.bytes.byteLength === 0) {
    return {
      ok: false,
      errorCode: "EMPTY_FILE",
      errorMessage: "Przeslany plik jest pusty.",
      malwareScanStatus: "blocked",
    };
  }

  if (params.bytes.byteLength > limits.maxFileBytes) {
    return {
      ok: false,
      errorCode: "FILE_TOO_LARGE",
      errorMessage: `Plik przekracza maksymalny rozmiar (${Math.round(limits.maxFileBytes / (1024 * 1024))} MB).`,
      malwareScanStatus: "blocked",
    };
  }

  if (FORBIDDEN_EXTENSIONS.has(ext) || !ALLOWED_EXTENSIONS.has(ext as SupportedKnowledgeFileType)) {
    return {
      ok: false,
      errorCode: "UNSUPPORTED_FILE_TYPE",
      errorMessage: "Dozwolone formaty to wylacznie PDF, DOCX, TXT, MD oraz CSV.",
      malwareScanStatus: "blocked",
    };
  }

  // Block PE/ELF/Mach-O/shell executables regardless of renamed extension
  if (
    startsWithBytes(params.bytes, [0x4d, 0x5a]) || // MZ (EXE/DLL)
    startsWithBytes(params.bytes, [0x7f, 0x45, 0x4c, 0x46]) || // ELF
    startsWithBytes(params.bytes, [0xfe, 0xed, 0xfa, 0xce]) || // Mach-O
    startsWithBytes(params.bytes, [0xca, 0xfe, 0xba, 0xbe]) || // Java/Mach-O fat
    startsWithBytes(params.bytes, [0x23, 0x21]) // #! shell script
  ) {
    return {
      ok: false,
      errorCode: "EXECUTABLE_REJECTED",
      errorMessage: "Wykryto plik wykonywalny - przesylanie zostalo zablokowane.",
      malwareScanStatus: "blocked",
    };
  }

  const fileType = ext as SupportedKnowledgeFileType;

  // PDF validation
  if (fileType === "pdf") {
    const header = decodeAsciiSnippet(params.bytes, 1024);
    if (!header.includes("%PDF-")) {
      return {
        ok: false,
        errorCode: "INVALID_PDF_SIGNATURE",
        errorMessage: "Plik ma rozszerzenie PDF, ale nie posiada poprawnej sygnatury %PDF-.",
        malwareScanStatus: "blocked",
      };
    }
    const fullAscii = decodeAsciiSnippet(params.bytes, Math.min(params.bytes.length, 2_000_000));
    if (/\/Encrypt\b/.test(fullAscii)) {
      return {
        ok: false,
        errorCode: "PDF_ENCRYPTED",
        errorMessage: "Zaszyfrowane lub zabezpieczone haslem pliki PDF nie sa obslugiwane.",
        malwareScanStatus: "blocked",
      };
    }
    const contentHash = await sha256HexBytes(params.bytes);
    return {
      ok: true,
      fileType: "pdf",
      canonicalMime: "application/pdf",
      sanitizedFileName,
      contentHash,
      malwareScanStatus: "not_available_in_environment",
    };
  }

  // DOCX validation (must be valid ZIP with word/document.xml and no zip bomb / macros)
  if (fileType === "docx") {
    if (!startsWithBytes(params.bytes, [0x50, 0x4b, 0x03, 0x04])) {
      return {
        ok: false,
        errorCode: "INVALID_DOCX_SIGNATURE",
        errorMessage: "Plik DOCX nie jest poprawnym archiwum OpenXML.",
        malwareScanStatus: "blocked",
      };
    }
    const zipCheck = inspectZipCentralDirectory(params.bytes, limits);
    if (!zipCheck.ok) {
      return {
        ok: false,
        errorCode: zipCheck.code,
        errorMessage: zipCheck.message,
        malwareScanStatus: "blocked",
      };
    }
    const hasDocXml = zipCheck.entries.some((e) => e.name === "word/document.xml");
    if (!hasDocXml) {
      return {
        ok: false,
        errorCode: "DOCX_MISSING_BODY",
        errorMessage: "Archiwum nie zawiera wymaganego dokumentu word/document.xml.",
        malwareScanStatus: "blocked",
      };
    }
    const contentHash = await sha256HexBytes(params.bytes);
    return {
      ok: true,
      fileType: "docx",
      canonicalMime:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      sanitizedFileName,
      contentHash,
      malwareScanStatus: "not_available_in_environment",
    };
  }

  // TXT / MD / CSV validation (strict UTF-8, no binary NULs, no HTML/script disguised as text)
  const utf8 = checkUtf8Text(params.bytes);
  if (!utf8.ok) {
    return {
      ok: false,
      errorCode: "INVALID_UTF8_ENCODING",
      errorMessage: "Plik tekstowy musi byc zakodowany w UTF-8 i nie moze zawierac danych binarnych.",
      malwareScanStatus: "blocked",
    };
  }
  if (looksLikeActiveMarkup(utf8.text)) {
    return {
      ok: false,
      errorCode: "ACTIVE_MARKUP_REJECTED",
      errorMessage: "Pliki HTML, SVG, PHP lub skrypty nie sa dozwolone w bazie wiedzy.",
      malwareScanStatus: "blocked",
    };
  }

  const contentHash = await sha256HexBytes(params.bytes);
  const canonicalMime =
    fileType === "csv"
      ? "text/csv; charset=utf-8"
      : fileType === "md"
        ? "text/markdown; charset=utf-8"
        : "text/plain; charset=utf-8";

  return {
    ok: true,
    fileType,
    canonicalMime,
    sanitizedFileName,
    contentHash,
    malwareScanStatus: "not_available_in_environment",
  };
}
