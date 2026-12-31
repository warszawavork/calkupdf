/**
 * Polish Legal A4 Layout, Typography, Numbering & Pagination Engine.
 *
 * Implements European A4 legal document standards (inspired by Paged.js, Typst, PandaDoc):
 * - Repairs PDF hard line-wraps & hyphenated broken words (e.g. "reali-\nzacja" -> "realizacja")
 * - Cleans punctuation spacing & binds single-letter Polish orphans (i, w, z, o, a, u) with NBSP
 * - Parses structured legal hierarchy: title, §/Art. heading, 1. clause, 1.1. sub-clause,
 *   a) lettered item, and -/• bullet list with hanging-indent metadata
 * - Splits giant single paragraphs at Polish-safe sentence boundaries (skipping art., ust., pkt., etc.)
 * - DOM-ready height-based pagination with keep-with-next on headings and atomic signature block
 */

import {
  extractContractFields,
  type ContractToken,
  type ParsedContractTemplate,
} from "./smartContractFiller";

export type LayoutBlockKind =
  | "title"
  | "heading"
  | "numbered"
  | "sub_numbered"
  | "lettered"
  | "bullet"
  | "paragraph";

export interface ContractLayoutBlock {
  id: string;
  kind: LayoutBlockKind;
  marker?: string;
  tokens: ContractToken[];
  /** Headings bind to the following block so they never strand alone at page bottom */
  keepWithNext?: boolean;
  /** Short raw label for collapsible § outline navigation */
  outlineLabel?: string;
}

export interface PaginatedSheet {
  pageNumber: number;
  blocks: ContractLayoutBlock[];
  showSignatures: boolean;
}

/** Exact A4 constants at 96 DPI (matches ScaledA4Preview & exportDocument.ts) */
export const A4_CONTRACT_WIDTH_PX = 794;
export const A4_CONTRACT_HEIGHT_PX = 1123;
export const A4_CONTRACT_MARGIN_X_PX = 68; // ~18mm left/right -> 658px text column
export const A4_CONTRACT_TEXT_WIDTH_PX = A4_CONTRACT_WIDTH_PX - A4_CONTRACT_MARGIN_X_PX * 2;
export const A4_CONTRACT_PAGE1_BODY_PX = 920; // balanced Word/Google Docs bottom margin (~18mm)
export const A4_CONTRACT_CONT_BODY_PX = 960; // balanced continuation page margin (~18mm)
export const A4_CONTRACT_SIGNATURE_HEIGHT_PX = 160;

const PLACEHOLDER_PROTECT_RX = /\{\{[^}]+\}\}|\[[^\]]+\]/g;
const POLISH_ABBR_RX =
  /(?:^|\s)(?:art|ust|pkt|lit|poz|nr|ul|al|pl|os|tel|np|tj|tzn|ok|wg|ds|r|m|cm|mm|tys|mln|mld|sp|s\.a|z o\.o|prof|dr|mgr|inż|inz)\.\s*$/i;

/**
 * Normalizes messy pasted or PDF-extracted Polish contract text without altering meaning
 * or damaging {{placeholder}} markers.
 */
export function polishContractTypography(rawText: string): string {
  const protectedTokens: string[] = [];
  let text = (rawText ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/\t/g, " ")
    // Join hyphenated words broken across PDF lines: "reali-\nzacja" -> "realizacja"
    .replace(/([A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż])-[ \t]*\n[ \t]*([a-ząćęłńóśźż])/g, "$1$2");

  // Protect {{...}} and [...] placeholders during punctuation cleanup
  text = text.replace(PLACEHOLDER_PROTECT_RX, (m) => {
    const idx = protectedTokens.push(m) - 1;
    return `__CPL_TOK_${idx}__`;
  });

  // Clean spaces around punctuation line by line
  const cleanedLines = text.split("\n").map((line) => {
    let l = line.replace(/[ ]{2,}/g, " ").trim();
    if (!l) return "";
    // Also repair already-joined PDF hyphen breaks like "reali- zacja" -> "realizacja"
    l = l.replace(/([A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż])-[ \t]+([a-ząćęłńóśźż])/g, "$1$2");
    // Remove space before comma, semicolon, closing paren, period (unless ellipses)
    l = l.replace(/\s+([,;:)\]])/g, "$1");
    l = l.replace(/\s+\.(?!\.)/g, ".");
    // Ensure single space after comma/semicolon/colon when followed by a Polish letter (not digits like 4,50 or 12:30)
    l = l.replace(/([,;:])([A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż])/g, "$1 $2");
    // Ensure single space after colon before a digit when NOT a timestamp like 12:30 (e.g. "Termin:7 dni" -> "Termin: 7 dni")
    l = l.replace(/(?<!\d):(\d)/g, ": $1");
    // Ensure space after opening paren never exists
    l = l.replace(/\(\s+/g, "(");
    // Normalize bullet dashes at line start to ASCII "- "
    l = l.replace(/^[•*\u2022\u25aa\u25e6]\s*/, "- ");
    l = l.replace(/^-\s+/, "- ");
    // Fix stray space inside `§1.` -> `§ 1.`
    l = l.replace(/^§(\d+)/, "§ $1");
    // Split inline sub-clause numbering like "...częściowego. 1.1. Szczegółowa..." onto its own line
    l = l.replace(/([.!?;:])\s+(\d+\.\d+(?:\.\d+)?\.?\s+)/g, "$1\n$2");
    // Bind single-letter Polish conjunctions/prepositions with non-breaking space
    l = l.replace(/(^|\s)([iIwWzZoOaAuU])\s+(?=\S)/g, "$1$2\u00a0");
    return l;
  });

  // Flatten any newly introduced "\n" lines before structural merge
  const flatCleanedLines = cleanedLines.flatMap((line) =>
    line.includes("\n") ? line.split("\n").map((s) => s.trim()) : [line]
  );

  // Rejoin mid-sentence PDF wrapped lines while keeping legal structure intact
  const merged: string[] = [];
  for (const line of flatCleanedLines) {
    if (!line) {
      if (merged.length > 0 && merged[merged.length - 1] !== "") {
        merged.push("");
      }
      continue;
    }

    const startsNewStructure =
      /^(§\s*\d+|Art\.\s*\d+|Rozdział\s+[IVX0-9]+|ZAŁĄCZNIK|\d+\.\d+\.?\s|\d+\.\s|[a-z]\)\s|-\s|[IVX]+\.\s)/i.test(
        line
      );
    const isShortUppercaseHeading =
      line.length <= 72 &&
      line === line.toUpperCase() &&
      /[A-ZĄĆĘŁŃÓŚŹŻ]{3}/.test(line);

    if (
      merged.length === 0 ||
      merged[merged.length - 1] === "" ||
      startsNewStructure ||
      isShortUppercaseHeading
    ) {
      merged.push(line);
      continue;
    }

    const prev = merged[merged.length - 1];
    const prevIsHeading =
      /^(§\s*\d+|Art\.\s*\d+|Rozdział\s+[IVX0-9]+|ZAŁĄCZNIK)/i.test(prev) ||
      (prev.length <= 72 && prev === prev.toUpperCase() && /[A-ZĄĆĘŁŃÓŚŹŻ]{3}/.test(prev));
    const prevEndsHard = /[:;?!]$/.test(prev);

    if (prevIsHeading || prevEndsHard || prev.length < 44) {
      merged.push(line);
    } else {
      merged[merged.length - 1] = `${prev} ${line}`;
    }
  }

  let out = merged.join("\n").replace(/\n{3,}/g, "\n\n").trim();

  // Restore protected tokens
  out = out.replace(/__CPL_TOK_(\d+)__/g, (_m, i: string) => {
    return protectedTokens[Number(i)] ?? "";
  });

  return out;
}

/**
 * Splits a long single plain-text line into balanced sentence chunks (skipping Polish legal abbreviations).
 */
export function splitTextIntoSentences(text: string): string[] {
  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < text.length - 1; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if ((ch === "." || ch === "!" || ch === "?") && /\s/.test(next)) {
      const prefix = text.slice(Math.max(0, i - 14), i + 1);
      if (ch === "." && POLISH_ABBR_RX.test(prefix)) {
        continue;
      }
      const chunk = text.slice(start, i + 1).trim();
      if (chunk) sentences.push(chunk);
      start = i + 1;
      while (start < text.length && /\s/.test(text[start])) start += 1;
      i = start - 1;
    }
  }

  const tail = text.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences.length > 0 ? sentences : [text];
}

function splitTokensByLine(tokens: ContractToken[]): ContractToken[][] {
  const lines: ContractToken[][] = [[]];
  for (const tok of tokens) {
    if (tok.type === "field") {
      lines[lines.length - 1].push(tok);
      continue;
    }
    const parts = tok.value.split("\n");
    parts.forEach((part, idx) => {
      if (idx > 0) lines.push([]);
      if (part.length > 0) {
        lines[lines.length - 1].push({ type: "text", value: part });
      }
    });
  }
  return lines.filter((line) =>
    line.some((t) => (t.type === "field" ? true : t.value.trim().length > 0))
  );
}

function lineToPlainString(line: ContractToken[]): string {
  return line.map((t) => t.value).join("").trim();
}

function stripLeadingPrefix(line: ContractToken[], prefixLen: number): ContractToken[] {
  let remaining = prefixLen;
  const out: ContractToken[] = [];
  for (const tok of line) {
    if (remaining <= 0) {
      out.push(tok);
      continue;
    }
    if (tok.type === "text") {
      if (tok.value.length <= remaining) {
        remaining -= tok.value.length;
      } else {
        out.push({ type: "text", value: tok.value.slice(remaining) });
        remaining = 0;
      }
    } else {
      remaining = 0;
      out.push(tok);
    }
  }
  return out;
}

/**
 * Splits a single oversized token line into multiple paragraph chunks at sentence boundaries
 * when plain length > maxChunkChars so huge legal clauses never cause giant blank page gaps.
 */
function maybeSplitLongTokens(
  tokens: ContractToken[],
  maxChunkChars = 540
): ContractToken[][] {
  const plain = lineToPlainString(tokens);
  if (plain.length <= maxChunkChars) return [tokens];

  // If the line contains placeholder tokens, keep intact if moderately sized to preserve exact refs
  if (tokens.some((t) => t.type === "field")) return [tokens];

  const sentences = splitTextIntoSentences(plain);
  if (sentences.length <= 2) return [tokens];

  const chunks: ContractToken[][] = [];
  let buf = "";
  for (const s of sentences) {
    const candidate = buf ? `${buf} ${s}` : s;
    if (buf && candidate.length > maxChunkChars) {
      chunks.push([{ type: "text", value: buf }]);
      buf = s;
    } else {
      buf = candidate;
    }
  }
  if (buf) chunks.push([{ type: "text", value: buf }]);
  return chunks;
}

/**
 * Converts a parsed contract template into fine-grained, measurable A4 layout blocks
 * with exact legal hierarchy (`title`, `heading`, `numbered`, `sub_numbered`, `lettered`, `bullet`, `paragraph`).
 */
export function buildContractLayoutBlocks(
  parsed: ParsedContractTemplate
): ContractLayoutBlock[] {
  const blocks: ContractLayoutBlock[] = [];
  let blockSeq = 0;

  for (let bIdx = 0; bIdx < parsed.blocks.length; bIdx += 1) {
    const src = parsed.blocks[bIdx];
    const lines = splitTokensByLine(src.tokens);

    for (let lIdx = 0; lIdx < lines.length; lIdx += 1) {
      const line = lines[lIdx];
      const plain = lineToPlainString(line);
      if (!plain) continue;

      // 1. Document Title (first short line without placeholders, and NOT already a §/Art./numbered clause)
      if (
        blocks.length === 0 &&
        plain.length <= 92 &&
        !line.some((t) => t.type === "field") &&
        !/^(§\s*\d+|Art\.\s*\d+|Rozdział\s+[IVX0-9]+|ZAŁĄCZNIK|\d+\.\s|[a-z]\)\s|-\s)/i.test(plain)
      ) {
        blocks.push({
          id: `lb_${blockSeq++}`,
          kind: "title",
          tokens: line,
          keepWithNext: true,
        });
        continue;
      }

      // 2. Top-level Legal Section Heading (§ 1., Art. 1., Rozdział I, ZAŁĄCZNIK nr 1)
      if (/^(§\s*\d+|Art\.\s*\d+|Rozdział\s+[IVX0-9]+|ZAŁĄCZNIK)/i.test(plain)) {
        blocks.push({
          id: `lb_${blockSeq++}`,
          kind: "heading",
          tokens: line,
          keepWithNext: true,
          outlineLabel: plain.slice(0, 48),
        });
        continue;
      }

      // 3. Sub-clause numbering (1.1., 2.3.1.)
      const subMatch = plain.match(/^(\d+\.\d+(?:\.\d+)?\.?)\s+/);
      if (subMatch) {
        const marker = subMatch[1];
        const body = stripLeadingPrefix(line, subMatch[0].length);
        blocks.push({
          id: `lb_${blockSeq++}`,
          kind: "sub_numbered",
          marker,
          tokens: body,
        });
        continue;
      }

      // 4. Primary numbered clause (1., 2., 10.)
      const numMatch = plain.match(/^(\d+\.)\s+/);
      if (numMatch) {
        const marker = numMatch[1];
        const body = stripLeadingPrefix(line, numMatch[0].length);
        const chunks = maybeSplitLongTokens(body);
        chunks.forEach((chunk, cIdx) => {
          blocks.push({
            id: `lb_${blockSeq++}`,
            kind: cIdx === 0 ? "numbered" : "paragraph",
            marker: cIdx === 0 ? marker : undefined,
            tokens: chunk,
          });
        });
        continue;
      }

      // 5. Lettered sub-item (a), b), c))
      const letterMatch = plain.match(/^([a-z]\))\s+/i);
      if (letterMatch) {
        const marker = letterMatch[1];
        const body = stripLeadingPrefix(line, letterMatch[0].length);
        blocks.push({
          id: `lb_${blockSeq++}`,
          kind: "lettered",
          marker,
          tokens: body,
        });
        continue;
      }

      // 6. Bullet item (-, •, *)
      const bulletMatch = plain.match(/^(?:-\s+|•\s+|\*\s+)/);
      if (bulletMatch) {
        const body = stripLeadingPrefix(line, bulletMatch[0].length);
        blocks.push({
          id: `lb_${blockSeq++}`,
          kind: "bullet",
          marker: "\u2022",
          tokens: body,
        });
        continue;
      }

      // 7. Regular justified paragraph (auto-split giant unformatted walls of text at sentence boundaries)
      const chunks = maybeSplitLongTokens(line);
      for (const chunk of chunks) {
        blocks.push({
          id: `lb_${blockSeq++}`,
          kind: "paragraph",
          tokens: chunk,
        });
      }
    }
  }

  return blocks;
}

/**
 * Deterministic fallback height estimator (used during SSR / tests / before DOM measurement).
 */
export function estimateLayoutBlockHeightPx(block: ContractLayoutBlock): number {
  const plain = block.tokens.map((t) => t.value).join("");
  const charsPerLine =
    block.kind === "sub_numbered" || block.kind === "lettered"
      ? 80
      : block.kind === "numbered" || block.kind === "bullet"
        ? 86
        : 94;
  const lines = Math.max(1, Math.ceil(plain.length / charsPerLine));
  if (block.kind === "title") return lines * 28 + 24;
  if (block.kind === "heading") return lines * 21 + 24;
  if (block.kind === "bullet" || block.kind === "lettered") return lines * 19 + 8;
  return lines * 19.5 + 11;
}

/**
 * Packs layout blocks into discrete A4 pages using either real DOM-measured pixel heights
 * or fallback estimates, honoring:
 * - keepWithNext on § / Art. headings and document title (zero orphaned headings)
 * - atomic 2-column Signature block kept together cleanly at end of document
 * - zero text slicing across page boundaries
 */
export function paginateContractSheets(
  blocks: ContractLayoutBlock[],
  measuredHeightsPx?: Record<string, number>,
  options?: {
    page1BodyPx?: number;
    contBodyPx?: number;
    signatureHeightPx?: number;
  }
): PaginatedSheet[] {
  const page1Cap = options?.page1BodyPx ?? A4_CONTRACT_PAGE1_BODY_PX;
  const contCap = options?.contBodyPx ?? A4_CONTRACT_CONT_BODY_PX;
  const sigHeight = options?.signatureHeightPx ?? A4_CONTRACT_SIGNATURE_HEIGHT_PX;

  if (blocks.length === 0) {
    return [{ pageNumber: 1, blocks: [], showSignatures: true }];
  }

  const getH = (b: ContractLayoutBlock) => {
    const est = estimateLayoutBlockHeightPx(b);
    const measured = measuredHeightsPx?.[b.id];
    // Never let a hidden/collapsed DOM measurement underpack a real A4 sheet and clip text!
    return typeof measured === "number" && measured > 0
      ? Math.max(measured, est)
      : est;
  };

  const sheets: PaginatedSheet[] = [];
  let currentBlocks: ContractLayoutBlock[] = [];
  let usedPx = 0;

  const currentCap = () => (sheets.length === 0 ? page1Cap : contCap);

  const flushPage = () => {
    sheets.push({
      pageNumber: sheets.length + 1,
      blocks: currentBlocks,
      showSignatures: false,
    });
    currentBlocks = [];
    usedPx = 0;
  };

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    const h = getH(block);
    const nextBlock = i + 1 < blocks.length ? blocks[i + 1] : null;
    const neededWithNext =
      block.keepWithNext && nextBlock ? h + Math.min(getH(nextBlock), 140) : h;

    if (currentBlocks.length > 0 && usedPx + neededWithNext > currentCap()) {
      flushPage();
    }

    currentBlocks.push(block);
    usedPx += h;
  }

  if (currentBlocks.length > 0) {
    flushPage();
  }

  // Attach atomic Signature block to the final page if it fits cleanly, otherwise add a clean final sheet
  const lastSheet = sheets[sheets.length - 1];
  const lastCap = sheets.length === 1 ? page1Cap : contCap;
  const lastUsed = lastSheet.blocks.reduce((sum, b) => sum + getH(b), 0);

  if (lastUsed + sigHeight <= lastCap) {
    lastSheet.showSignatures = true;
  } else if (lastSheet.blocks.length >= 2) {
    // Pull the final clause along with signatures so the closing signature page never looks weirdly empty
    const moved = lastSheet.blocks.pop();
    sheets.push({
      pageNumber: sheets.length + 1,
      blocks: moved ? [moved] : [],
      showSignatures: true,
    });
  } else {
    sheets.push({
      pageNumber: sheets.length + 1,
      blocks: [],
      showSignatures: true,
    });
  }

  return sheets;
}

/**
 * Convenience helper for tests and callers starting from raw contract text.
 */
export function buildFormattedContractSheets(rawText: string): {
  parsed: ParsedContractTemplate;
  blocks: ContractLayoutBlock[];
  sheets: PaginatedSheet[];
} {
  const parsed = extractContractFields(rawText);
  const blocks = buildContractLayoutBlocks(parsed);
  const sheets = paginateContractSheets(blocks);
  return { parsed, blocks, sheets };
}
