/**
 * Full-Book & Large-Document Knowledge Chunker + Multi-Book Retriever.
 *
 * Designed for storing entire books, manuals, and catalogs (up to 500 pages / 1.5M chars)
 * across compact Firestore chunk bundles (`ai_knowledge_chunks`) without truncating content
 * or hitting the 256 KB single-document profile limit.
 *
 * Shared safely between browser (client-side preview/chunking) and Cloudflare Workers / Node.js.
 */

import type { AssistantKnowledgeBookRef } from "./assistantStudioTypes";
import type { RagPromptBlock } from "./assistantPromptBuilder";
import { rankHybridKnowledgeCandidates } from "./ragQualityGuard";

export const MAX_KNOWLEDGE_BOOKS = 30;
export const MAX_BOOK_PAGES = 500;
export const MAX_BOOK_CHARS = 1_500_000;
export const MAX_BOOK_CHUNKS = 1_000;
export const BOOK_CHUNK_TARGET_CHARS = 1_450;
export const BOOK_CHUNK_MAX_CHARS = 1_750;
export const BOOK_CHUNK_OVERLAP_CHARS = 180;
export const BOOK_CHUNKS_PER_BUNDLE = 40;
export const MAX_BOOK_BUNDLES = Math.ceil(MAX_BOOK_CHUNKS / BOOK_CHUNKS_PER_BUNDLE);
export const MAX_BOOK_OUTLINE_CHARS = 750;

export interface BookPageInput {
  page: number;
  text: string;
}

export interface KnowledgeBookChunk {
  seq: number;
  pageStart: number;
  pageEnd: number;
  sectionTitle: string | null;
  text: string;
}

export interface ChunkedBookResult {
  chunks: KnowledgeBookChunk[];
  outline: string;
  totalChars: number;
  pageCount: number;
  truncated: boolean;
}

function normalizePageText(raw: string): string {
  return (raw || "")
    .replace(/\u0000/g, "")
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/([a-ząćęłńóśźż])-\n([a-ząćęłńóśźż])/g, "$1$2")
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Detects probable chapter or section headings inside Polish/English books and manuals.
 */
export function detectBookHeadingInLine(line: string): string | null {
  const clean = line.trim();
  if (clean.length < 3 || clean.length > 110) return null;

  // Markdown heading
  const md = clean.match(/^#{1,4}\s+(.+)$/);
  if (md) return md[1].trim().slice(0, 100);

  // Explicit Polish / English chapter / part / section markers
  if (
    /^(?:rozdzia[lł]|cz[eę][sś][cć]|dzia[lł]|sekcja|modu[lł]|za[lł][aą]cznik|anek[sx]|chapter|part|section|appendix)\s+[0-9ivxlcdm]+(?:[\s.:-].*)?$/i.test(
      clean
    )
  ) {
    return clean.slice(0, 100);
  }

  // Numbered heading like "1. Wprowadzenie" or "2.3. Warunki montazu" (no trailing period/comma sentence)
  if (
    /^\d{1,2}(?:\.\d{1,2}){0,2}\.?\s+[A-ZŁŚĆŻŹÓŃĄĘ][^\n]{2,85}$/.test(clean) &&
    !/[.;!?]$/.test(clean) &&
    clean.split(" ").length <= 12
  ) {
    return clean.slice(0, 100);
  }

  // Short uppercase heading (e.g. "SPIS TRESCI", "WARUNKI GWARANCJI", "CENNIK 2026")
  const letters = clean.match(/[A-Za-zÀ-ž]/g) ?? [];
  const upperLetters = clean.match(/[A-ZĄĆĘŁŃÓŚŹŻ]/g) ?? [];
  if (
    letters.length >= 4 &&
    clean.length <= 72 &&
    upperLetters.length / letters.length >= 0.85 &&
    !/[.;!?]$/.test(clean) &&
    clean.split(" ").length <= 9
  ) {
    return clean.slice(0, 100);
  }

  return null;
}

/**
 * Splits an entire multi-page book/document into overlapping, page-numbered semantic chunks
 * without summarization or content loss, and generates a compact book outline.
 */
export function chunkBookPages(
  rawPages: BookPageInput[],
  options?: {
    maxChunks?: number;
    targetChars?: number;
    maxChars?: number;
    overlapChars?: number;
  }
): ChunkedBookResult {
  const maxChunks = Math.max(1, Math.min(options?.maxChunks ?? MAX_BOOK_CHUNKS, MAX_BOOK_CHUNKS));
  const targetChars = Math.max(400, options?.targetChars ?? BOOK_CHUNK_TARGET_CHARS);
  const maxChars = Math.max(targetChars + 100, options?.maxChars ?? BOOK_CHUNK_MAX_CHARS);
  const overlapChars = Math.max(0, Math.min(400, options?.overlapChars ?? BOOK_CHUNK_OVERLAP_CHARS));

  const boundedPages = rawPages
    .slice(0, MAX_BOOK_PAGES)
    .map((p, idx) => ({
      page: Number.isFinite(p.page) && p.page > 0 ? Math.floor(p.page) : idx + 1,
      text: normalizePageText(p.text),
    }))
    .filter((p) => p.text.length > 0);

  if (boundedPages.length === 0) {
    return {
      chunks: [],
      outline: "",
      totalChars: 0,
      pageCount: rawPages.length,
      truncated: false,
    };
  }

  // Build flat paragraph stream tagged with page number & detected section heading
  interface TaggedParagraph {
    page: number;
    sectionTitle: string | null;
    text: string;
  }

  const paragraphs: TaggedParagraph[] = [];
  const detectedHeadings: Array<{ page: number; title: string }> = [];
  const seenHeadings = new Set<string>();
  let currentSection: string | null = null;
  let totalChars = 0;
  let truncated = rawPages.length > MAX_BOOK_PAGES;

  for (const pageEntry of boundedPages) {
    if (totalChars >= MAX_BOOK_CHARS) {
      truncated = true;
      break;
    }

    const rawBlocks = pageEntry.text
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);

    for (const block of rawBlocks) {
      if (totalChars >= MAX_BOOK_CHARS) {
        truncated = true;
        break;
      }

      const firstLine = block.split("\n")[0] ?? "";
      const heading = detectBookHeadingInLine(firstLine);
      if (heading) {
        currentSection = heading;
        const key = heading.toLowerCase();
        if (!seenHeadings.has(key) && detectedHeadings.length < 30) {
          seenHeadings.add(key);
          detectedHeadings.push({ page: pageEntry.page, title: heading });
        }
      }

      const remainingBudget = MAX_BOOK_CHARS - totalChars;
      const safeBlock = block.length > remainingBudget ? block.slice(0, remainingBudget) : block;
      if (block.length > remainingBudget) truncated = true;
      totalChars += safeBlock.length;

      // Sub-split gigantic single paragraphs cleanly along line or sentence boundaries
      if (safeBlock.length > maxChars) {
        const lines = safeBlock.split("\n");
        let buf = "";
        for (const line of lines) {
          if (line.length > maxChars) {
            if (buf.trim()) {
              paragraphs.push({ page: pageEntry.page, sectionTitle: currentSection, text: buf.trim() });
              buf = "";
            }
            for (let i = 0; i < line.length; i += targetChars) {
              const slice = line.slice(i, i + targetChars).trim();
              if (slice) {
                paragraphs.push({ page: pageEntry.page, sectionTitle: currentSection, text: slice });
              }
            }
            continue;
          }
          const next = buf ? `${buf}\n${line}` : line;
          if (next.length > maxChars) {
            if (buf.trim()) {
              paragraphs.push({ page: pageEntry.page, sectionTitle: currentSection, text: buf.trim() });
            }
            buf = line;
          } else {
            buf = next;
          }
        }
        if (buf.trim()) {
          paragraphs.push({ page: pageEntry.page, sectionTitle: currentSection, text: buf.trim() });
        }
      } else {
        paragraphs.push({
          page: pageEntry.page,
          sectionTitle: currentSection,
          text: safeBlock,
        });
      }
    }
  }

  // Pack paragraphs into semantic chunks with clean overlap
  const chunks: KnowledgeBookChunk[] = [];
  let bufText = "";
  let bufPageStart = paragraphs[0]?.page ?? 1;
  let bufPageEnd = bufPageStart;
  let bufSection: string | null = paragraphs[0]?.sectionTitle ?? null;

  const flushChunk = () => {
    const clean = bufText.trim();
    if (!clean) return;
    if (chunks.length >= maxChunks) {
      truncated = true;
      return;
    }
    chunks.push({
      seq: chunks.length,
      pageStart: bufPageStart,
      pageEnd: bufPageEnd,
      sectionTitle: bufSection,
      text: clean.slice(0, maxChars),
    });
  };

  for (const para of paragraphs) {
    if (chunks.length >= maxChunks) {
      truncated = true;
      break;
    }

    if (!bufText) {
      bufText = para.text;
      bufPageStart = para.page;
      bufPageEnd = para.page;
      bufSection = para.sectionTitle;
      continue;
    }

    const candidate = `${bufText}\n\n${para.text}`;
    const sectionChanged =
      para.sectionTitle !== null &&
      bufSection !== null &&
      para.sectionTitle !== bufSection &&
      bufText.length >= Math.floor(targetChars * 0.55);

    if (candidate.length > targetChars || sectionChanged) {
      const prevTail =
        !sectionChanged && overlapChars > 0
          ? extractOverlapTail(bufText, overlapChars)
          : "";
      flushChunk();
      if (chunks.length >= maxChunks) {
        truncated = true;
        bufText = "";
        break;
      }
      bufText = prevTail ? `${prevTail}\n${para.text}` : para.text;
      if (bufText.length > maxChars) {
        bufText = para.text;
      }
      bufPageStart = para.page;
      bufPageEnd = para.page;
      bufSection = para.sectionTitle;
    } else {
      bufText = candidate;
      bufPageEnd = para.page;
      if (!bufSection && para.sectionTitle) bufSection = para.sectionTitle;
    }
  }

  if (bufText.trim() && chunks.length < maxChunks) {
    flushChunk();
  } else if (bufText.trim()) {
    truncated = true;
  }

  const outline = buildBookOutline(detectedHeadings, boundedPages);
  const highestPage = Math.max(
    rawPages.length,
    boundedPages[boundedPages.length - 1]?.page ?? 1
  );

  return {
    chunks,
    outline,
    totalChars,
    pageCount: highestPage,
    truncated,
  };
}

function extractOverlapTail(text: string, overlapChars: number): string {
  if (text.length <= overlapChars) return text;
  const tail = text.slice(-overlapChars);
  const firstSpace = tail.indexOf(" ");
  if (firstSpace > 0 && firstSpace < overlapChars * 0.4) {
    return tail.slice(firstSpace + 1).trim();
  }
  return tail.trim();
}

function buildBookOutline(
  headings: Array<{ page: number; title: string }>,
  pages: Array<{ page: number; text: string }>
): string {
  if (headings.length >= 2) {
    const parts: string[] = [];
    let len = 0;
    for (const h of headings) {
      const item = `str. ${h.page}: ${h.title}`;
      if (len + item.length + 3 > MAX_BOOK_OUTLINE_CHARS) break;
      parts.push(item);
      len += item.length + 3;
    }
    return parts.join(" | ");
  }

  // Fallback when book has no formal chapter headings: sample opening snippet of start/middle/end
  const indices = Array.from(
    new Set([0, Math.floor(pages.length / 2), Math.max(0, pages.length - 1)])
  );
  const excerpts = indices
    .map((i) => {
      const p = pages[i];
      if (!p) return "";
      const snippet = p.text.replace(/\s+/g, " ").slice(0, 180).trim();
      return `str. ${p.page}: ${snippet}`;
    })
    .filter(Boolean);
  return excerpts.join(" | ").slice(0, MAX_BOOK_OUTLINE_CHARS);
}

/**
 * Splits chunk array into Firestore-safe bundles (~65 KB each).
 */
export function packBookChunksIntoBundles(chunks: KnowledgeBookChunk[]): KnowledgeBookChunk[][] {
  const bundles: KnowledgeBookChunk[][] = [];
  for (let i = 0; i < chunks.length; i += BOOK_CHUNKS_PER_BUNDLE) {
    bundles.push(chunks.slice(i, i + BOOK_CHUNKS_PER_BUNDLE));
  }
  return bundles.slice(0, MAX_BOOK_BUNDLES);
}

function detectExplicitPageQuery(query: string): number | null {
  const norm = query
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const m = norm.match(/(?:stron[ayie]|str\.?|page|p\.)\s*(\d{1,4})\b/);
  if (!m) return null;
  const page = Number.parseInt(m[1], 10);
  return Number.isFinite(page) && page >= 1 && page <= MAX_BOOK_PAGES ? page : null;
}

function isBroadSummaryQuery(query: string): boolean {
  const norm = query
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l");
  return /(o czym jest|stresc|streszczenie|podsumuj|spis tresci|jakie rozdzial|tematyka|cala ksiazka|caly dokument|summary|overview|table of contents)/.test(
    norm
  );
}

/**
 * Searches across ALL chunks of ALL active books for an assistant, supporting:
 * 1. Exact page lookups ("co jest na stronie 42?"),
 * 2. Broad book summary / TOC queries ("o czym jest ksiazka?", "spis tresci"),
 * 3. Hybrid lexical + Polish stemming + numeric boost ranking across hundreds of pages,
 * 4. Neighbor chunk expansion so facts spanning page breaks are never cut in half.
 */
export function retrieveFromKnowledgeBooks(params: {
  query: string;
  books: Array<{
    ref: AssistantKnowledgeBookRef;
    chunks: KnowledgeBookChunk[];
  }>;
  topK?: number;
}): RagPromptBlock[] {
  const maxBlocks = Math.max(1, Math.min(params.topK ?? 10, 14));
  const activeBooks = params.books.filter((b) => b.ref.active !== false && b.chunks.length > 0);
  if (activeBooks.length === 0) return [];

  const query = (params.query || "").trim();
  const requestedPage = detectExplicitPageQuery(query);
  const broadSummary = isBroadSummaryQuery(query);

  interface IndexedBookChunk {
    id: string;
    book: AssistantKnowledgeBookRef;
    chunk: KnowledgeBookChunk;
    allBookChunks: KnowledgeBookChunk[];
  }

  const lookup = new Map<string, IndexedBookChunk>();
  const candidates = [];

  for (const entry of activeBooks) {
    for (const chunk of entry.chunks) {
      const id = `${entry.ref.id}::${chunk.seq}`;
      lookup.set(id, {
        id,
        book: entry.ref,
        chunk,
        allBookChunks: entry.chunks,
      });

      // Exact page query boost via synthetic semanticScore slot (used strictly as relevance boost)
      let pageBoost = 0;
      if (requestedPage !== null && chunk.pageStart <= requestedPage && chunk.pageEnd >= requestedPage) {
        pageBoost = 0.95;
      }

      candidates.push({
        id,
        documentId: entry.ref.id,
        documentTitle: entry.ref.title,
        sourcePage: chunk.pageStart,
        sectionTitle: chunk.sectionTitle,
        text: chunk.text,
        semanticScore: pageBoost > 0 ? pageBoost : undefined,
        validAsOf: entry.ref.validAsOf,
      });
    }
  }

  const chosenIds: string[] = [];
  const chosenSet = new Set<string>();
  const addId = (id: string) => {
    if (!chosenSet.has(id) && lookup.has(id) && chosenIds.length < maxBlocks) {
      chosenSet.add(id);
      chosenIds.push(id);
    }
  };

  // 1. Ranked search hits
  const ranked = rankHybridKnowledgeCandidates(query, candidates, Math.min(8, maxBlocks));
  for (const hit of ranked) {
    addId(hit.id);
  }

  // 2. Neighbor expansion around top 2 hits (preserves paragraphs/tables across page breaks)
  for (const topHit of ranked.slice(0, 2)) {
    const item = lookup.get(topHit.id);
    if (!item) continue;
    const nextSeq = item.chunk.seq + 1;
    if (nextSeq < item.allBookChunks.length) {
      addId(`${item.book.id}::${nextSeq}`);
    }
  }

  // 3. Broad summary or zero-hit fallback: sample opening + evenly spaced chunks across books
  if (broadSummary || chosenIds.length === 0) {
    for (const entry of activeBooks) {
      const len = entry.chunks.length;
      const sampleIndices =
        len <= 4
          ? entry.chunks.map((_, i) => i)
          : [0, 1, Math.floor(len * 0.33), Math.floor(len * 0.66), len - 1];
      for (const idx of sampleIndices) {
        if (entry.chunks[idx]) {
          addId(`${entry.ref.id}::${entry.chunks[idx].seq}`);
        }
      }
    }
  }

  return chosenIds.map((id, idx) => {
    const item = lookup.get(id)!;
    const pageLabel =
      item.chunk.pageEnd > item.chunk.pageStart
        ? `${item.chunk.pageStart}-${item.chunk.pageEnd}`
        : null;
    const sectionLabel = [
      item.chunk.sectionTitle,
      pageLabel ? `str. ${pageLabel}` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    return {
      citation: {
        citationIndex: idx + 1,
        documentId: item.book.id,
        documentTitle: item.book.title,
        chunkId: item.id,
        sourcePage: item.chunk.pageStart,
        sectionTitle: sectionLabel || null,
        score: 1,
        matchType: "hybrid" as const,
        excerpt: item.chunk.text.slice(0, 220),
      },
      text: item.chunk.text,
    };
  });
}
