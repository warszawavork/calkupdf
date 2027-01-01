/**
 * Smart Contract Filler - Local-First Q&A Survey -> Document A4 Engine.
 *
 * Designed after benchmark insights from LawDepot, PandaDoc, and Juro:
 * - Logical grouped sections (Data i miejsce -> Strony -> Przedmiot -> Finanse)
 * - Automatic detection of {{Field}}, [Field], <Field>, and dotted/underscored blanks (...... / ______)
 * - Party role tagging for 1-click GUS / White List NIP autofill and Company Profile prefill
 * - Conditional legal clauses ({{#if ...}}...{{/if}}) toggled live via TAK/NIE
 * - Structured legal paragraph block parsing for crisp A4 typography & page-break protection
 * - 100% client-side execution (0 AI quota cost, sensitive contracts stay in browser)
 */

export type ContractSectionId = "meta" | "parties" | "scope" | "finance" | "other";

export type ContractPartyRole = "party1" | "party2" | null;

export interface ContractField {
  id: string;
  key: string;
  label: string;
  question: string;
  placeholder: string;
  helpTip: string;
  inputType: "text" | "date" | "number" | "textarea";
  sectionId: ContractSectionId;
  sectionLabel: string;
  partyRole: ContractPartyRole;
  isNipField: boolean;
  occurrences: number;
}

export interface ContractSectionGroup {
  id: ContractSectionId;
  label: string;
  shortLabel: string;
  firstFieldIndex: number;
  fieldIndices: number[];
}

export interface ContractToken {
  type: "text" | "field";
  value: string;
  fieldKey?: string;
}

export interface ContractVisualBlock {
  id: string;
  kind: "title" | "section_heading" | "paragraph";
  tokens: ContractToken[];
}

export interface ParsedContractTemplate {
  rawText: string;
  tokens: ContractToken[];
  fields: ContractField[];
  sections: ContractSectionGroup[];
  blocks: ContractVisualBlock[];
}

export interface ContractConditionalClause {
  key: string;
  label: string;
  defaultEnabled: boolean;
}

export interface StarterContractTemplate {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  estimatedMinutes: number;
  badge: string;
  text: string;
  demoValues: Record<string, string>;
}

export interface SavedCustomContractTemplate {
  id: string;
  title: string;
  text: string;
  createdAt: string;
}

export interface SavedDeskContract {
  id: string;
  title: string;
  templateId: string;
  rawTemplate: string;
  values: Record<string, string>;
  enabledClauses: Record<string, boolean>;
  accentColor?: string;
  watermarkEnabled?: boolean;
  watermarkText?: string;
  filledCount: number;
  totalFields: number;
  updatedAt: string;
}

const CUSTOM_TEMPLATES_STORAGE_KEY = "calcupdf_custom_contract_templates_v1";
export const SMART_CONTRACTS_STORAGE_KEY = "calcupdf_smart_contracts_v1";
const CONDITIONAL_BLOCK_RX = /\{\{#if\s+([^}]{1,80}?)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g;
const PLACEHOLDER_RX =
  /\{\{\s*([^}]{1,80}?)\s*\}\}|\[\s*([^\]]{1,80}?)\s*\]|<\s*([A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż][^>]{0,60}?)\s*>|([._\u2026]{4,})/g;

const SECTION_META: Record<ContractSectionId, { label: string; shortLabel: string }> = {
  meta: { label: "1. Data i miejsce", shortLabel: "1. Data" },
  parties: { label: "2. Strony umowy", shortLabel: "2. Strony" },
  scope: { label: "3. Przedmiot i termin", shortLabel: "3. Przedmiot" },
  finance: { label: "4. Finanse i rozliczenia", shortLabel: "4. Finanse" },
  other: { label: "5. Pozostałe dane", shortLabel: "5. Inne" },
};

const SECTION_ORDER: ContractSectionId[] = ["meta", "parties", "scope", "finance", "other"];

function normalizeKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

function inferInputType(label: string): ContractField["inputType"] {
  const low = normalizeKey(label);
  if (/(data|termin|dnia|date)/.test(low)) return "date";
  if (/(opis|zakres|przedmiot|uwagi|postanowien|description|scope)/.test(low)) return "textarea";
  return "text";
}

function inferSectionId(key: string): ContractSectionId {
  if (
    /^(data_zawarcia|data_wystawienia|miejscowosc|data|miasto|nr_umowy|numer_umowy|dzien|rok|egzemplarz)/.test(
      key
    )
  ) {
    return "meta";
  }
  if (
    /(zleceniodawc|zleceniobiorc|zamawiajac|wykonawc|ujawniaj|otrzymuj|mocodawc|pelnomocnik|wynajmuj|najemc|sprzedaj|kupuj|strona|firma|spolka|reprezent|prezes|imie|nazwisko|pesel|nip|regon|krs|dowod|adres|siedzib|email|e_mail|telefon|tel\b|osoba)/.test(
      key
    ) &&
    !/(adres_inwestycj|adres_budow|adres_dzialk)/.test(key)
  ) {
    return "parties";
  }
  if (
    /(kwot|wynagrodzen|cena|czynsz|kaucj|zalicz|zadat|rata|kapital|kara|odsetk|konto|rachunk|iban|bank|vat|netto|brutto|platnos|proforma|faktura|koszt|stawk)/.test(
      key
    )
  ) {
    return "finance";
  }
  if (
    /(zakres|przedmiot|projekt|dzielo|termin|okres|waznosci|etap|prace|inwestycj|dzialk|obreb|powierzchni|budyn|model|modul|lokal|mieszk|nieruchom|gwarancj|harmonogram|zalacznik|budow|wysokosc_zabud)/.test(
      key
    )
  ) {
    return "scope";
  }
  return "other";
}

function inferPartyRole(key: string): ContractPartyRole {
  if (/(zleceniodawc|zamawiajac|ujawniaj|mocodawc|wynajmuj|sprzedaj|strony_1|strona_1)/.test(key)) {
    return "party1";
  }
  if (/(zleceniobiorc|wykonawc|otrzymuj|pelnomocnik|najemc|kupuj|strony_2|strona_2)/.test(key)) {
    return "party2";
  }
  return null;
}

function buildQuestionFromLabel(label: string): string {
  const clean = label.trim();
  if (!clean) return "Podaj wartość dla tego pola:";
  if (clean.endsWith("?")) return clean;
  return `Podaj: ${clean}`;
}

export function getFieldHelpTip(label: string): string {
  const low = normalizeKey(label);
  if (/pesel/.test(low)) {
    return "11-cyfrowy numer PESEL osoby fizycznej. Dane nie opuszczają Twojej przeglądarki.";
  }
  if (/nip/.test(low)) {
    return "Wpisz 10-cyfrowy NIP i kliknij Pobierz z GUS / MF, aby automatycznie uzupełnić nazwę i adres firmy.";
  }
  if (/(konto|rachunk|iban)/.test(low)) {
    return "26-cyfrowy numer rachunku bankowego (NRB/IBAN) do rozliczenia przelewem.";
  }
  if (/(kwot|wynagrodzen|czynsz|kara|cena)/.test(low)) {
    return "Wpisz konkretną kwotę (np. 3 500,00) - jednoznaczny zapis chroni przed sporami przy płatności.";
  }
  if (/(data|termin)/.test(low)) {
    return "Wybierz dokładną datę kalendarzową z kalendarza lub wpisz w formacie RRRR-MM-DD.";
  }
  if (/(zakres|przedmiot|dzielo|projekt)/.test(low)) {
    return "Opisz konkretnie efekt prac, deliverables i standard wykonania - ułatwi to końcowy odbiór.";
  }
  if (/adres/.test(low)) {
    return "Pełny adres do doręczeń (ulica, nr domu/lokalu, kod pocztowy i miasto).";
  }
  return "Wpisana wartość pojawi się na żywo w podglądzie A4 po prawej stronie.";
}

function inferBlankLabelFromContext(beforeText: string, blankIndex: number): string {
  const snippet = beforeText.slice(-80).replace(/\s+/g, " ").trim();
  const low = snippet
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (/pesel\s*:?\s*$/.test(low)) return `PESEL (${blankIndex})`;
  if (/nip\s*:?\s*$/.test(low)) return `NIP (${blankIndex})`;
  if (/regon\s*:?\s*$/.test(low)) return `REGON (${blankIndex})`;
  if (/(dnia|data)\s*:?\s*$/.test(low)) return `Data (${blankIndex})`;
  if (/(miejscowosc[ia]?|zawarta w|sporzadzono w)\s*:?\s*$/.test(low)) return `Miejscowość (${blankIndex})`;
  if (/(zamieszkal|siedziba w|adres)\s*:?\s*$/.test(low)) return `Adres (${blankIndex})`;
  if (/(kwote|kwota|wynagrodzenie|czynsz|kaucja)\s*:?\s*$/.test(low)) return `Kwota (${blankIndex})`;
  if (/(numer|nr)\s*(konta|rachunku)\s*:?\s*$/.test(low)) return `Numer rachunku (${blankIndex})`;
  if (/(email|e-mail)\s*:?\s*$/.test(low)) return `Adres e-mail (${blankIndex})`;
  if (/(telefon|tel\.?)\s*:?\s*$/.test(low)) return `Telefon (${blankIndex})`;

  const tailMatch = snippet.match(
    /([A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż0-9-]{2,}(?:\s+[A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż0-9-]{2,}){0,2})\s*:?\s*$/
  );
  if (tailMatch && tailMatch[1] && tailMatch[1].length >= 3) {
    const rawLabel = tailMatch[1].trim();
    const cap = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
    return `${cap} (${blankIndex})`;
  }
  return `Pole do uzupełnienia #${blankIndex}`;
}

function parseTokensSegment(
  segmentText: string,
  fieldMap: Map<string, ContractField>,
  fields: ContractField[],
  blankCounterRef: { count: number }
): ContractToken[] {
  const tokens: ContractToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  PLACEHOLDER_RX.lastIndex = 0;
  while ((match = PLACEHOLDER_RX.exec(segmentText)) !== null) {
    const matchStart = match.index;
    const matchEnd = PLACEHOLDER_RX.lastIndex;

    if (matchStart > lastIndex) {
      tokens.push({ type: "text", value: segmentText.slice(lastIndex, matchStart) });
    }

    const explicitLabel = (match[1] || match[2] || match[3] || "").trim();
    let label: string;
    let key: string;

    if (explicitLabel) {
      label = explicitLabel;
      key = normalizeKey(explicitLabel) || `pole_${fields.length + 1}`;
    } else {
      blankCounterRef.count += 1;
      label = inferBlankLabelFromContext(segmentText.slice(0, matchStart), blankCounterRef.count);
      key = `luka_${blankCounterRef.count}`;
    }

    const existing = fieldMap.get(key);
    if (existing) {
      existing.occurrences += 1;
    } else {
      const sectionId = inferSectionId(key);
      const field: ContractField = {
        id: `field_${fields.length + 1}`,
        key,
        label,
        question: buildQuestionFromLabel(label),
        placeholder: `Wpisz: ${label.toLowerCase()}...`,
        helpTip: getFieldHelpTip(label),
        inputType: inferInputType(label),
        sectionId,
        sectionLabel: SECTION_META[sectionId].label,
        partyRole: inferPartyRole(key),
        isNipField: /\bnip\b|nip_/.test(key),
        occurrences: 1,
      };
      fieldMap.set(key, field);
      fields.push(field);
    }

    tokens.push({
      type: "field",
      value: match[0],
      fieldKey: key,
    });

    lastIndex = matchEnd;
  }

  if (lastIndex < segmentText.length) {
    tokens.push({ type: "text", value: segmentText.slice(lastIndex) });
  }

  return tokens;
}

function classifyParagraphKind(rawParagraph: string, index: number): ContractVisualBlock["kind"] {
  const clean = rawParagraph.trim();
  if (index === 0 && clean.length <= 90 && !clean.includes("{{")) {
    return "title";
  }
  if (/^(§\s*\d+|Art\.\s*\d+|Rozdział\s+[IVX0-9]+|ZAŁĄCZNIK)/i.test(clean)) {
    return "section_heading";
  }
  return "paragraph";
}

export function extractContractFields(rawText: string): ParsedContractTemplate {
  const text = (rawText ?? "").replace(/\r\n/g, "\n");
  const fieldMap = new Map<string, ContractField>();
  const fields: ContractField[] = [];
  const blankCounterRef = { count: 0 };

  const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const blocks: ContractVisualBlock[] = [];
  const flatTokens: ContractToken[] = [];

  paragraphs.forEach((para, idx) => {
    const tokens = parseTokensSegment(para, fieldMap, fields, blankCounterRef);
    const kind = classifyParagraphKind(para, idx);
    blocks.push({
      id: `block_${idx}`,
      kind,
      tokens,
    });
    if (idx > 0) {
      flatTokens.push({ type: "text", value: "\n\n" });
    }
    flatTokens.push(...tokens);
  });

  const sections: ContractSectionGroup[] = [];
  for (const sId of SECTION_ORDER) {
    const indices: number[] = [];
    fields.forEach((f, idx) => {
      if (f.sectionId === sId) indices.push(idx);
    });
    if (indices.length > 0) {
      sections.push({
        id: sId,
        label: SECTION_META[sId].label,
        shortLabel: SECTION_META[sId].shortLabel,
        firstFieldIndex: indices[0],
        fieldIndices: indices,
      });
    }
  }

  return { rawText: text, tokens: flatTokens, fields, sections, blocks };
}

/**
 * Repairs hard-wrapped lines from PDF/DOCX extraction so uploaded contracts
 * reflow cleanly into crisp A4 paragraphs without jagged mid-sentence breaks.
 */
export function reflowUploadedContractText(rawText: string): string {
  const normalized = (rawText ?? "").replace(/\r\n/g, "\n").replace(/\u00a0/g, " ");
  const rawParagraphs = normalized.split(/\n{2,}/);
  const cleanedParagraphs: string[] = [];

  for (const para of rawParagraphs) {
    const lines = para
      .split("\n")
      .map((l) => l.replace(/[ \t]{2,}/g, " ").trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    const merged: string[] = [];
    for (const line of lines) {
      const startsNewClause =
        /^(§\s*\d+|Art\.\s*\d+|Rozdział\s+[IVX0-9]+|\d+\.\s|[a-z]\)\s|[-•]\s|ZAŁĄCZNIK)/i.test(
          line
        );
      if (merged.length === 0 || startsNewClause) {
        merged.push(line);
      } else {
        const prev = merged[merged.length - 1];
        const prevEndsSentence = /[:;?!]$/.test(prev);
        if (prevEndsSentence || prev.length < 48) {
          merged.push(line);
        } else {
          // Join mid-sentence wrapped PDF line cleanly
          merged[merged.length - 1] = `${prev} ${line}`;
        }
      }
    }
    cleanedParagraphs.push(merged.join("\n"));
  }

  return cleanedParagraphs.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Splits structured contract blocks into discrete A4 pages (~36 visual lines per page)
 * so each page renders as a real separate A4 sheet with proper margins and footer,
 * never slicing a paragraph in half.
 */
export function paginateBlocksIntoA4Pages(
  blocks: ContractVisualBlock[],
  maxLinesPerPage = 36
): ContractVisualBlock[][] {
  if (blocks.length === 0) return [[]];
  const pages: ContractVisualBlock[][] = [];
  let currentPage: ContractVisualBlock[] = [];
  let currentLines = 0;

  const estimateBlockLines = (block: ContractVisualBlock): number => {
    const text = block.tokens.map((t) => t.value).join("");
    const explicitLines = text.split("\n");
    let lines = 0;
    for (const l of explicitLines) {
      lines += Math.max(1, Math.ceil(l.length / 86));
    }
    if (block.kind === "title") return lines + 3;
    if (block.kind === "section_heading") return lines + 2;
    return lines + 1;
  };

  for (const block of blocks) {
    const est = estimateBlockLines(block);
    if (currentPage.length > 0 && currentLines + est > maxLinesPerPage) {
      pages.push(currentPage);
      currentPage = [block];
      currentLines = est;
    } else {
      currentPage.push(block);
      currentLines += est;
    }
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages;
}

export function renderFilledContract(
  parsed: ParsedContractTemplate,
  values: Record<string, string>
): string {
  return parsed.tokens
    .map((tok) => {
      if (tok.type === "text") return tok.value;
      const val = (tok.fieldKey ? values[tok.fieldKey] : "")?.trim();
      return val ? val : tok.value;
    })
    .join("");
}

/**
 * Smart Auto-Detector for uploaded real-world contracts (PDF / DOCX / TXT) that
 * don't yet contain {{placeholder}} markers. Converts detected dates, NIP, PESEL,
 * IBAN bank accounts, amounts, emails, and phones into clean {{Field}} tiles
 * (0 AI quota cost, 100% local in browser).
 */
export function autoDetectContractFields(rawText: string): {
  templatedText: string;
  detectedCount: number;
  deduplicatedCount: number;
} {
  let text = (rawText ?? "").replace(/\r\n/g, "\n");
  let detectedCount = 0;
  let deduplicatedCount = 0;

  const counters: Record<string, number> = {
    data: 0,
    nip: 0,
    pesel: 0,
    krs: 0,
    regon: 0,
    umowa: 0,
    konto: 0,
    kwota: 0,
    email: 0,
    tel: 0,
  };

  // Deduplicate identical values across the whole document so the user NEVER types the same value twice
  const valueToTag = new Map<string, string>();
  const labelCounts = new Map<string, number>();

  const inferAmountLabelFromContext = (beforeSnippet: string): string => {
    const low = beforeSnippet
      .toLowerCase()
      .replace(/ł/g, "l")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (/kapital\w*\s+zakladow\w*/.test(low)) return "Kapitał zakładowy";
    if (/zaliczk/.test(low)) return "Zaliczka";
    if (/zadat/.test(low)) return "Zadatek";
    if (/kaucj/.test(low)) return "Kaucja";
    if (/kar[aey]\s+umown|kare/.test(low)) return "Kara umowna";
    if (/czynsz/.test(low)) return "Czynsz";
    if (/wynagrodzen/.test(low)) return "Wynagrodzenie";
    if (/modul\s*2/.test(low)) return "Kwota - Moduł 2";
    if (/modul\s*1/.test(low)) return "Kwota - Moduł 1";
    if (/rat[ay]/.test(low)) return "Rata";
    if (/koszt/.test(low)) return "Koszt";
    if (/cen[aey]/.test(low)) return "Cena";
    return "Kwota";
  };

  const inferDateLabelFromContext = (beforeSnippet: string): string => {
    const low = beforeSnippet
      .toLowerCase()
      .replace(/ł/g, "l")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (/zawart\w*\s+w\s+dniu|sporzadz\w*\s+w\s+dniu/.test(low)) return "Data zawarcia";
    if (/termin\w*\s+do|nie\s+pozniej\s+niz/.test(low)) return "Termin wykonania";
    if (/obowiazuj\w*\s+od|rozpocz\w*/.test(low)) return "Data rozpoczęcia";
    return "Data";
  };

  const tagForValue = (
    base: string,
    key: keyof typeof counters,
    rawVal: string
  ) => {
    const norm = `${key}:${rawVal.toLowerCase().replace(/[\s-]+/g, "").trim()}`;
    const existing = valueToTag.get(norm);
    if (existing) {
      deduplicatedCount += 1;
      return existing;
    }
    counters[key] = (counters[key] ?? 0) + 1;
    detectedCount += 1;
    const countForLabel = (labelCounts.get(base) ?? 0) + 1;
    labelCounts.set(base, countForLabel);
    const token =
      countForLabel === 1 ? `{{${base}}}` : `{{${base} ${countForLabel}}}`;
    valueToTag.set(norm, token);
    return token;
  };

  // Skip already-templated {{...}} segments by temporarily protecting them
  const protectedTokens: string[] = [];
  text = text.replace(/\{\{[^}]+\}\}/g, (m) => {
    const idx = protectedTokens.push(m) - 1;
    return `__CALCU_PROTECTED_${idx}__`;
  });

  // 1. Polish IBAN / 26-digit bank account
  text = text.replace(
    /\b(?:PL\s*)?\d{2}(?:[\s-]?\d{4}){6}\b/g,
    (m) => tagForValue("Numer konta bankowego", "konto", m)
  );

  // 2. NIP (with optional NIP: prefix or hyphenated 10-digit NIP)
  text = text.replace(
    /\b(NIP\s*:?\s*)(\d{3}[-\s]?\d{3}[-\s]?\d{2}[-\s]?\d{2}|\d{3}[-\s]?\d{2}[-\s]?\d{2}[-\s]?\d{3})\b/gi,
    (_m, prefix: string, val: string) =>
      `${prefix}${tagForValue("NIP", "nip", val)}`
  );

  // 3. KRS (10 digits after KRS label)
  text = text.replace(
    /\b(KRS\s*:?\s*)(\d{10})\b/gi,
    (_m, prefix: string, val: string) =>
      `${prefix}${tagForValue("KRS", "krs", val)}`
  );

  // 4. REGON (9 or 14 digits after REGON label)
  text = text.replace(
    /\b(REGON\s*:?\s*)(\d{14}|\d{9})\b/gi,
    (_m, prefix: string, val: string) =>
      `${prefix}${tagForValue("REGON", "regon", val)}`
  );

  // 5. PESEL (11 digits after PESEL label)
  text = text.replace(
    /\b(PESEL\s*:?\s*)(\d{11})\b/gi,
    (_m, prefix: string, val: string) =>
      `${prefix}${tagForValue("PESEL", "pesel", val)}`
  );

  // 6. Contract number (e.g. "nr GI/2026/12/01-P")
  text = text.replace(
    /\b((?:nr|numer)\s+umowy\s*:?\s*|umowa\s+nr\s*:?\s*)([A-Z0-9][A-Z0-9/._-]{3,28})\b/gi,
    (_m, prefix: string, val: string) =>
      `${prefix}${tagForValue("Numer umowy", "umowa", val)}`
  );

  // 7. Dates (YYYY-MM-DD or DD.MM.YYYY) with context-aware Polish labels
  text = text.replace(
    /\b(?:\d{4}-\d{2}-\d{2}|\d{2}\.\d{2}\.\d{4})\b/g,
    (m, offset: number) => {
      const ctx = text.slice(Math.max(0, offset - 45), offset);
      return tagForValue(inferDateLabelFromContext(ctx), "data", m);
    }
  );

  // 8. Amounts in PLN / zł / EUR with context-aware Polish labels (safe after ł)
  text = text.replace(
    /\b\d{1,3}(?:[\s ]\d{3})*(?:[.,]\d{2})?\s*(?:zł|PLN|EUR)(?![A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż])/gi,
    (m, offset: number) => {
      const ctx = text.slice(Math.max(0, offset - 50), offset);
      return tagForValue(inferAmountLabelFromContext(ctx), "kwota", m);
    }
  );

  // 9. Emails
  text = text.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    (m) => tagForValue("Adres e-mail", "email", m)
  );

  // 10. Polish phone numbers
  text = text.replace(
    /(?:\+48[\s-]?)?\b\d{3}[\s-]\d{3}[\s-]\d{3}\b/g,
    (m) => tagForValue("Telefon", "tel", m)
  );

  // Restore protected {{...}} tokens
  text = text.replace(/__CALCU_PROTECTED_(\d+)__/g, (_m, i: string) => {
    return protectedTokens[Number(i)] ?? "";
  });

  return { templatedText: text, detectedCount, deduplicatedCount };
}

export function extractConditionalClauses(rawText: string): ContractConditionalClause[] {
  const clauses: ContractConditionalClause[] = [];
  const seen = new Set<string>();
  CONDITIONAL_BLOCK_RX.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = CONDITIONAL_BLOCK_RX.exec(rawText ?? "")) !== null) {
    const label = (m[1] || "").trim();
    const key = normalizeKey(label) || `klauzula_${clauses.length + 1}`;
    if (!seen.has(key)) {
      seen.add(key);
      clauses.push({ key, label, defaultEnabled: true });
    }
  }
  return clauses;
}

export function resolveConditionalClauses(
  rawText: string,
  enabledClauses: Record<string, boolean>
): string {
  CONDITIONAL_BLOCK_RX.lastIndex = 0;
  const resolved = (rawText ?? "")
    .replace(CONDITIONAL_BLOCK_RX, (_full, rawLabel: string, inner: string) => {
      const key = normalizeKey(String(rawLabel || "").trim());
      const enabled = enabledClauses[key] ?? true;
      return enabled ? inner : "";
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Auto-renumber sequential `§ N.` headings so disabling an optional clause never leaves a gap
  let sectionNum = 0;
  return resolved.replace(/^§\s*\d+\./gm, () => {
    sectionNum += 1;
    return `§ ${sectionNum}.`;
  });
}

export function loadSavedContractTemplates(): SavedCustomContractTemplate[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is SavedCustomContractTemplate =>
          Boolean(x) &&
          typeof x === "object" &&
          typeof (x as SavedCustomContractTemplate).id === "string" &&
          typeof (x as SavedCustomContractTemplate).title === "string" &&
          typeof (x as SavedCustomContractTemplate).text === "string"
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}

export function saveCustomContractTemplate(
  title: string,
  text: string
): SavedCustomContractTemplate[] {
  const cleanTitle = title.trim().slice(0, 60) || "Mój szablon umowy";
  const current = loadSavedContractTemplates();
  const nextItem: SavedCustomContractTemplate = {
    id: `custom_${Date.now()}`,
    title: cleanTitle,
    text,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  const updated = [nextItem, ...current].slice(0, 20);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      /* ignore */
    }
  }
  return updated;
}

export function deleteCustomContractTemplate(id: string): SavedCustomContractTemplate[] {
  const updated = loadSavedContractTemplates().filter((t) => t.id !== id);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      /* ignore */
    }
  }
  return updated;
}

export function loadSavedDeskContracts(): SavedDeskContract[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SMART_CONTRACTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is SavedDeskContract =>
          Boolean(x) &&
          typeof x === "object" &&
          typeof (x as SavedDeskContract).id === "string" &&
          typeof (x as SavedDeskContract).title === "string" &&
          typeof (x as SavedDeskContract).rawTemplate === "string"
      )
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function saveDeskContract(entry: Omit<SavedDeskContract, "updatedAt">): SavedDeskContract {
  const record: SavedDeskContract = {
    ...entry,
    updatedAt: new Date().toISOString(),
  };
  const current = loadSavedDeskContracts().filter((c) => c.id !== record.id);
  const updated = [record, ...current].slice(0, 50);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(SMART_CONTRACTS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      /* ignore */
    }
  }
  return record;
}

export function loadDeskContractById(id: string): SavedDeskContract | null {
  return loadSavedDeskContracts().find((c) => c.id === id) ?? null;
}

export const STARTER_CONTRACT_TEMPLATES: readonly StarterContractTemplate[] = [
  {
    id: "umowa-zlecenie",
    title: "Umowa Zlecenie",
    subtitle: "Usługi B2B / zlecenia z terminem, wynagrodzeniem i klauzulami RODO",
    category: "Usługi / B2B",
    estimatedMinutes: 2,
    badge: "Najczęstsza",
    text: `UMOWA ZLECENIE

zawarta w dniu {{Data zawarcia}} w miejscowości {{Miejscowość}} pomiędzy:

1. {{Nazwa Zleceniodawcy}}, z siedzibą przy {{Adres Zleceniodawcy}}, NIP: {{NIP Zleceniodawcy}}, zwanym dalej "Zleceniodawcą",

a

2. {{Imię i nazwisko Zleceniobiorcy}}, zamieszkałym przy {{Adres Zleceniobiorcy}}, PESEL: {{PESEL Zleceniobiorcy}}, zwanym dalej "Zleceniobiorcą".

§ 1. Przedmiot umowy
Zleceniodawca zleca, a Zleceniobiorca zobowiązuje się do wykonania następujących czynności: {{Zakres prac / przedmiot zlecenia}}. Zleceniobiorca wykona przedmiot umowy w terminie do dnia {{Termin wykonania}}.

§ 2. Wynagrodzenie
Za prawidłowe wykonanie przedmiotu umowy Zleceniodawca zapłaci Zleceniobiorcy wynagrodzenie w wysokości {{Kwota wynagrodzenia brutto}} zł brutto. Wynagrodzenie zostanie wypłacone przelewem na rachunek bankowy Zleceniobiorcy nr {{Numer konta bankowego}} w terminie 14 dni od odbioru prac.

{{#if Przeniesienie praw autorskich}}
§ 3. Prawa autorskie
Z chwilą zapłaty wynagrodzenia Zleceniobiorca przenosi na Zleceniodawcę autorskie prawa majątkowe do wszelkich utworów powstałych w wyniku realizacji niniejszej umowy na wszystkich znanych polach eksploatacji.
{{/if}}

{{#if Klauzula poufności i RODO}}
§ 4. Poufność i ochrona danych (RODO)
Strony zobowiązują się do zachowania w poufności danych uzyskanych w trakcie współpracy oraz przetwarzania danych osobowych wyłącznie w celu realizacji niniejszej umowy zgodnie z Rozporządzeniem RODO.
{{/if}}

§ 5. Postanowienia końcowe
W sprawach nieuregulowanych niniejszą umową mają zastosowanie przepisy Kodeksu cywilnego. Umowę sporządzono w dwóch jednobrzmiących egzemplarzach, po jednym dla każdej ze stron.`,
    demoValues: {
      data_zawarcia: "2026-12-30",
      miejscowosc: "Warszawa",
      nazwa_zleceniodawcy: "Studio Budowlane Kwadrat Sp. z o.o.",
      adres_zleceniodawcy: "ul. Mokotowska 14/8, 00-561 Warszawa",
      nip_zleceniodawcy: "525-291-44-10",
      imie_i_nazwisko_zleceniobiorcy: "Marek Nowak",
      adres_zleceniobiorcy: "ul. Słoneczna 22, 05-077 Warszawa",
      pesel_zleceniobiorcy: "89041205431",
      zakres_prac_przedmiot_zlecenia:
        "Przygotowanie kosztorysu inwestorskiego oraz wizualizacji 3D łazienki (12 m2) wraz z wykazem materiałów.",
      termin_wykonania: "2027-01-15",
      kwota_wynagrodzenia_brutto: "3 500,00",
      numer_konta_bankowego: "48 1020 1026 0000 1202 0345 6789",
    },
  },
  {
    id: "umowa-o-dzielo",
    title: "Umowa o Dzieło (B2B / Kreatywna)",
    subtitle: "Wykonanie konkretnego projektu, strony WWW lub realizacji na efekt",
    category: "Projekty / IT",
    estimatedMinutes: 2,
    badge: "Na efekt",
    text: `UMOWA O DZIEŁO

zawarta w dniu {{Data zawarcia}} w miejscowości {{Miejscowość}} pomiędzy:

1. {{Nazwa Zamawiającego}}, z siedzibą przy {{Adres Zamawiającego}}, NIP: {{NIP Zamawiającego}}, zwanym dalej "Zamawiającym",

a

2. {{Nazwa lub imię Wykonawcy}}, z siedzibą / zamieszkałym przy {{Adres Wykonawcy}}, NIP / PESEL: {{NIP lub PESEL Wykonawcy}}, zwanym dalej "Wykonawcą".

§ 1. Przedmiot umowy
Zamawiający zamawia, a Wykonawca zobowiązuje się wykonać następujące dzieło: {{Opis dzieła i rezultat}}. Przekazanie ukończonego dzieła nastąpi do dnia {{Termin oddania dzieła}}.

§ 2. Wynagrodzenie i rozliczenie
Za wykonanie i przekazanie dzieła Zamawiający zapłaci Wykonawcy wynagrodzenie w wysokości {{Kwota wynagrodzenia}} zł. Płatność nastąpi przelewem na rachunek nr {{Numer konta bankowego}} w terminie 7 dni od podpisania protokołu odbioru.

{{#if Przekazanie plików źródłowych i praw autorskich}}
§ 3. Prawa autorskie i pliki źródłowe
W ramach wynagrodzenia określonego w § 2 Wykonawca przekaże Zamawiającemu komplet edytowalnych plików źródłowych oraz przeniesie całość majątkowych praw autorskich do dzieła.
{{/if}}

{{#if Gwarancja i poprawki przez 30 dni}}
§ 4. Rękojmia i bezpłatne poprawki
Wykonawca udziela 30-dniowej gwarancji na poprawki i usunięcie ewentualnych usterek zgłoszonych przez Zamawiającego po odbiorze dzieła.
{{/if}}

§ 5. Postanowienia końcowe
Wszelkie zmiany umowy wymagają formy pisemnej pod rygorem nieważności.`,
    demoValues: {
      data_zawarcia: "2026-12-30",
      miejscowosc: "Poznań",
      nazwa_zamawiajacego: "Nordic Timber Sp. z o.o.",
      adres_zamawiajacego: "ul. Św. Marcin 45, 61-806 Poznań",
      nip_zamawiajacego: "779-245-18-02",
      nazwa_lub_imie_wykonawcy: "Studio Projektowe Forma Jan Zieliński",
      adres_wykonawcy: "ul. Dąbrowskiego 19/3, 60-839 Poznań",
      nip_lub_pesel_wykonawcy: "781-190-33-42",
      opis_dziela_i_rezultat:
        "Zaprojektowanie i wdrożenie interaktywnego kalkulatora wyceny domów modułowych wraz z eksportem kosztorysu PDF A4.",
      termin_oddania_dziela: "2027-01-20",
      kwota_wynagrodzenia: "6 800,00 netto",
      numer_konta_bankowego: "21 1140 2004 0000 3102 8891 1204",
    },
  },
  {
    id: "umowa-nda",
    title: "Umowa o Poufności (NDA)",
    subtitle: "Ochrona cenników, know-how i danych firmy przed rozmowami z partnerem",
    category: "Biznes",
    estimatedMinutes: 1,
    badge: "Szybka",
    text: `UMOWA O ZACHOWANIU POUFNOŚCI (NDA)

zawarta w dniu {{Data zawarcia}} w {{Miejscowość}} pomiędzy:

1. {{Nazwa Strony Ujawniającej}}, z siedzibą w {{Adres Strony Ujawniającej}}, NIP: {{NIP Strony Ujawniającej}}, zwaną dalej "Stroną Ujawniającą",

a

2. {{Nazwa Strony Otrzymującej}}, z siedzibą w {{Adres Strony Otrzymującej}}, NIP: {{NIP Strony Otrzymującej}}, zwaną dalej "Stroną Otrzymującą".

§ 1. Cel umowy
Strony zamierzają podjąć rozmowy dotyczące projektu: {{Nazwa projektu lub współpracy}}.

§ 2. Zobowiązanie do poufności
Strona Otrzymująca zobowiązuje się zachować w ścisłej tajemnicy wszelkie informacje techniczne, handlowe, cenniki oraz dokumenty przekazane przez {{Nazwa Strony Ujawniającej}}. Obowiązek zachowania poufności trwa przez okres {{Okres poufności (np. 3 lat)}} od dnia zakończenia rozmów.

{{#if Zakaz przejmowania pracowników (Non-solicitation)}}
§ 3. Zakaz rekrutacji współpracowników
W okresie obowiązywania umowy oraz przez 12 miesięcy po jej zakończeniu Strona Otrzymująca zobowiązuje się nie składać ofert zatrudnienia pracownikom ani podwykonawcom Strony Ujawniającej zaangażowanym w projekt.
{{/if}}

§ 4. Kara umowna
W przypadku naruszenia obowiązku poufności Strona Otrzymująca zapłaci karę umowną w wysokości {{Wysokość kary umownej}} zł za każde naruszenie.`,
    demoValues: {
      data_zawarcia: "2026-12-30",
      miejscowosc: "Kraków",
      nazwa_strony_ujawniajacej: "CalcuTech Polska Sp. z o.o.",
      adres_strony_ujawniajacej: "ul. Zabłocie 23, 30-701 Kraków",
      nip_strony_ujawniajacej: "679-318-22-91",
      nazwa_strony_otrzymujacej: "Digital Partner S.A.",
      adres_strony_otrzymujacej: "ul. Prosta 51, 00-838 Warszawa",
      nip_strony_otrzymujacej: "527-244-19-03",
      nazwa_projektu_lub_wspolpracy: "Wdrożenie konfiguratora ofert i cenników B2B",
      okres_poufnosci_np_3_lat: "3 lat",
      wysokosc_kary_umownej: "25 000,00",
    },
  },
  {
    id: "pelnomocnictwo",
    title: "Pełnomocnictwo",
    subtitle: "Upoważnienie do załatwienia spraw przed urzędem, bankiem lub kontrahentem",
    category: "Urzędy / Prywatne",
    estimatedMinutes: 1,
    badge: "Urzędowe",
    text: `PEŁNOMOCNICTWO

{{Miejscowość}}, dnia {{Data wystawienia}}

Ja, niżej podpisany/a {{Imię i nazwisko Mocodawcy}}, zamieszkały/a przy {{Adres Mocodawcy}}, legitymujący/a się dowodem osobistym serii i numeru {{Numer dowodu Mocodawcy}}, PESEL: {{PESEL Mocodawcy}}, niniejszym udzielam pełnomocnictwa

Panu/Pani {{Imię i nazwisko Pełnomocnika}}, zamieszkałemu/ej przy {{Adres Pełnomocnika}}, PESEL: {{PESEL Pełnomocnika}}, do reprezentowania mnie oraz składania w moim imieniu oświadczeń woli w następującym zakresie: {{Zakres pełnomocnictwa}}.

{{#if Prawo do udzielania dalszych pełnomocnictw (substytucja)}}
§ 1. Substytucja
Pełnomocnik jest upoważniony do udzielania dalszych pełnomocnictw (substytucji) innym osobom w zakresie objętym niniejszym dokumentem.
{{/if}}

§ 2. Ważność pełnomocnictwa
Pełnomocnictwo jest ważne do dnia {{Data ważności pełnomocnictwa}} lub do momentu jego pisemnego odwołania.`,
    demoValues: {
      miejscowosc: "Gdańsk",
      data_wystawienia: "2026-12-30",
      imie_i_nazwisko_mocodawcy: "Anna Kowalska",
      adres_mocodawcy: "ul. Grunwaldzka 112/4, 80-244 Gdańsk",
      numer_dowodu_mocodawcy: "DDK 482910",
      pesel_mocodawcy: "85071908224",
      imie_i_nazwisko_pelnomocnika: "Piotr Kowalski",
      adres_pelnomocnika: "ul. Grunwaldzka 112/4, 80-244 Gdańsk",
      pesel_pelnomocnika: "83021104115",
      zakres_pelnomocnictwa:
        "Odbiór decyzji administracyjnej oraz złożenie wniosku o pozwolenie na budowę w Urzędzie Miejskim w Gdańsku.",
      data_waznosci_pelnomocnictwa: "2027-06-30",
    },
  },
];
