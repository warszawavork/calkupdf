/**
 * RAG Quality Guard, Hybrid Lexical+Semantic Reranker & Contradiction Detector.
 *
 * Solves common RAG failure modes:
 * 1. Citation-only or empty answers (e.g. model replying literally "[1]" or "[1][2].").
 * 2. Hallucinated citation numbers (e.g. "[5]" when only 2 sources were retrieved).
 * 3. Missed exact-match queries (prices, dates, SKUs, PLN rates) via hybrid lexical + semantic scoring.
 * 4. Conflicting facts across documents/tiles (e.g. two different PLN/km rates for delivery).
 */

export interface HybridKnowledgeCandidate {
  id: string;
  documentId: string;
  documentTitle: string;
  sourcePage: number | null;
  sectionTitle: string | null;
  text: string;
  /** Optional semantic similarity score in [0, 1]. Defaults to 0 when only lexical search is available. */
  semanticScore?: number;
  /** Optional YYYY-MM-DD freshness date. */
  validAsOf?: string;
}

export interface RankedHybridCandidate extends HybridKnowledgeCandidate {
  lexicalScore: number;
  hybridScore: number;
}

export interface CitationValidationResult {
  cleanedReply: string;
  wasCitationOnly: boolean;
  strippedInvalidCitations: number[];
  validCitationIndices: number[];
}

export interface KnowledgeContradiction {
  topic: string;
  sourceA: string;
  valueA: string;
  sourceB: string;
  valueB: string;
}

function normalizePolish(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9\s.,/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeQuery(raw: string): string[] {
  const stop = new Set([
    "czy",
    "jak",
    "jaki",
    "jaka",
    "jakie",
    "ile",
    "jest",
    "sa",
    "sie",
    "dla",
    "oraz",
    "lub",
    "albo",
    "nad",
    "pod",
    "przy",
    "przez",
    "ktory",
    "ktora",
    "ktore",
    "the",
    "and",
    "for",
    "with",
    "what",
    "how",
  ]);
  return normalizePolish(raw)
    .split(" ")
    .filter((tok) => tok.length >= 2 && !stop.has(tok));
}

/**
 * Hybrid reranker combining semantic similarity (when available) with exact lexical/numeric matching
 * so Polish business queries (prices, dates, rules, SKUs) reliably surface the exact right chunks.
 */
export function rankHybridKnowledgeCandidates(
  query: string,
  candidates: HybridKnowledgeCandidate[],
  topK = 5
): RankedHybridCandidate[] {
  const tokens = tokenizeQuery(query);
  const normQuery = normalizePolish(query);

  const scored: RankedHybridCandidate[] = candidates.map((cand) => {
    const haystack = normalizePolish(
      `${cand.documentTitle} ${cand.sectionTitle ?? ""} ${cand.text}`
    );
    let lexicalHits = 0;
    for (const tok of tokens) {
      const stem = tok.length >= 6 ? tok.slice(0, Math.max(5, tok.length - 2)) : tok;
      if (haystack.includes(tok)) {
        // Boost numeric tokens (prices, dates, km, %)
        lexicalHits += /\d/.test(tok) ? 1.5 : 1;
      } else if (stem.length >= 5 && haystack.includes(stem)) {
        // Polish inflection stem match (e.g. zaliczka -> zaliczki, produkcja -> produkcji)
        lexicalHits += 0.85;
      }
    }
    const maxWeight = tokens.reduce((acc, tok) => acc + (/\d/.test(tok) ? 1.5 : 1), 0) || 1;
    let lexicalScore = Math.min(1, lexicalHits / maxWeight);

    // Bonus for exact phrase match
    if (normQuery.length >= 5 && haystack.includes(normQuery)) {
      lexicalScore = Math.min(1, lexicalScore + 0.2);
    }

    const sem =
      typeof cand.semanticScore === "number" && Number.isFinite(cand.semanticScore)
        ? Math.max(0, Math.min(1, cand.semanticScore))
        : 0;

    // Hybrid blend: 60% semantic + 40% lexical when semantic is present; 100% lexical otherwise
    const hybridScore = sem > 0 ? sem * 0.6 + lexicalScore * 0.4 : lexicalScore;

    return {
      ...cand,
      lexicalScore: Number(lexicalScore.toFixed(4)),
      hybridScore: Number(hybridScore.toFixed(4)),
    };
  });

  return scored
    .filter((item) => item.hybridScore > 0.08)
    .sort((a, b) => {
      if (b.hybridScore !== a.hybridScore) return b.hybridScore - a.hybridScore;
      // Tie-breaker: newer validAsOf date wins
      return (b.validAsOf ?? "").localeCompare(a.validAsOf ?? "");
    })
    .slice(0, Math.max(1, topK));
}

/**
 * Validates and cleans model answers against the actual retrieved source count:
 * - Detects empty or citation-only answers (like "[1]" or "[1][2].") so they NEVER reach users.
 * - Removes hallucinated citation indices outside [1..sourceCount].
 */
export function validateAndCleanRagReply(
  rawReply: string,
  sourceCount: number,
  fallbackMessage = "Nie mam wystarczających informacji w bazie wiedzy, aby precyzyjnie odpowiedzieć na to pytanie. Skontaktuj się bezpośrednio z naszym zespołem."
): CitationValidationResult {
  const trimmed = (rawReply || "").trim();
  const strippedInvalid: number[] = [];
  const validIndices = new Set<number>();

  const cleanedCitations = trimmed.replace(/\[(\d{1,3})\]/g, (full, numStr: string) => {
    const idx = Number.parseInt(numStr, 10);
    if (sourceCount <= 0 || !Number.isFinite(idx) || idx < 1 || idx > sourceCount) {
      strippedInvalid.push(idx);
      return "";
    }
    validIndices.add(idx);
    return full;
  });

  // Check if stripping all citation markers and punctuation leaves no real answer text
  const textWithoutCitations = cleanedCitations
    .replace(/\[\d{1,3}\]/g, "")
    .replace(/[\s.,;:!?()\-\u2013\u2014]+/g, "")
    .trim();

  if (textWithoutCitations.length < 4) {
    return {
      cleanedReply: fallbackMessage,
      wasCitationOnly: true,
      strippedInvalidCitations: strippedInvalid,
      validCitationIndices: [],
    };
  }

  return {
    cleanedReply: cleanedCitations.replace(/\s{2,}/g, " ").trim(),
    wasCitationOnly: false,
    strippedInvalidCitations: strippedInvalid,
    validCitationIndices: Array.from(validIndices).sort((a, b) => a - b),
  };
}

/**
 * Detects obvious numeric/price contradictions across retrieved sources
 * (e.g. two documents quoting different PLN/km delivery rates).
 */
export function detectConflictingKnowledgeFacts(
  candidates: Pick<HybridKnowledgeCandidate, "documentTitle" | "text">[]
): KnowledgeContradiction[] {
  const rateRe = /(\d+(?:[.,]\d{1,2})?)\s*(?:zł|zl|pln)\s*(?:\/\s*km|za\s*km|netto\s*\/\s*km)/i;
  const matches: Array<{ title: string; value: string; numeric: number }> = [];

  for (const cand of candidates) {
    const m = cand.text.match(rateRe);
    if (m) {
      const numeric = Number.parseFloat(m[1].replace(",", "."));
      if (Number.isFinite(numeric)) {
        matches.push({ title: cand.documentTitle, value: `${m[1]} zł/km`, numeric });
      }
    }
  }

  const conflicts: KnowledgeContradiction[] = [];
  for (let i = 0; i < matches.length; i++) {
    for (let j = i + 1; j < matches.length; j++) {
      if (Math.abs(matches[i].numeric - matches[j].numeric) > 0.01) {
        conflicts.push({
          topic: "Stawka transportu za km",
          sourceA: matches[i].title,
          valueA: matches[i].value,
          sourceB: matches[j].title,
          valueB: matches[j].value,
        });
      }
    }
  }
  return conflicts;
}
