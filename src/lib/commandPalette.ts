/**
 * Pure Polish diacritic-insensitive search, scoring, and grouping helpers
 * for the CalcuPDF Studio Command Palette (Ctrl+K).
 */

export type CommandGroupId =
  | "recent"
  | "action"
  | "desk"
  | "contractor"
  | "generator"
  | "calculator"
  | "template"
  | "configurator"
  | "blog";

export interface CommandEntry {
  id: string;
  group: CommandGroupId;
  titlePl: string;
  titleEn: string;
  subPl: string;
  subEn: string;
  href?: string;
  actionType?: "open-shortcuts";
  keywords: string;
}

const PL_DIACRITICS_MAP: Record<string, string> = {
  ą: "a",
  ć: "c",
  ę: "e",
  ł: "l",
  ń: "n",
  ó: "o",
  ś: "s",
  ź: "z",
  ż: "z",
};

export function normalizeSearchText(input: string): string {
  return String(input || "")
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (ch) => PL_DIACRITICS_MAP[ch] ?? ch)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function scoreCommandEntry(entry: CommandEntry, normalizedQuery: string): number {
  if (!normalizedQuery) return 1;
  const title = normalizeSearchText(`${entry.titlePl} ${entry.titleEn}`);
  const sub = normalizeSearchText(`${entry.subPl} ${entry.subEn}`);
  const kw = normalizeSearchText(entry.keywords);

  if (title === normalizedQuery) return 100;
  if (title.startsWith(normalizedQuery)) return 85;
  if (title.includes(normalizedQuery)) return 70;

  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const haystack = `${title} ${sub} ${kw}`;
  if (!tokens.every((t) => haystack.includes(t))) return 0;

  let score = 40;
  for (const t of tokens) {
    if (title.includes(t)) score += 12;
    else if (kw.includes(t)) score += 6;
    else score += 2;
  }
  return score;
}

export function filterCommandEntries(
  entries: readonly CommandEntry[],
  query: string,
  maxResults = 18
): CommandEntry[] {
  const norm = normalizeSearchText(query);
  if (!norm) return entries.slice(0, maxResults);

  const scored: Array<{ entry: CommandEntry; score: number; idx: number }> = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const score = scoreCommandEntry(entry, norm);
    if (score > 0) {
      scored.push({ entry, score, idx: i });
    }
  }

  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx));
  return scored.slice(0, maxResults).map((s) => s.entry);
}

export const COMMAND_GROUP_LABELS: Record<CommandGroupId, { pl: string; en: string }> = {
  recent: { pl: "Ostatnio używane", en: "Recently used" },
  action: { pl: "Szybkie akcje", en: "Quick actions" },
  desk: { pl: "Moje Biurko", en: "My Desk" },
  contractor: { pl: "Kontrahenci", en: "Contractors" },
  generator: { pl: "Generatory dokumentów", en: "Document generators" },
  calculator: { pl: "Kalkulatory", en: "Calculators" },
  template: { pl: "Wzory A4", en: "A4 templates" },
  configurator: { pl: "Konfiguratory B2B", en: "B2B configurators" },
  blog: { pl: "Poradniki", en: "Guides" },
};

export function groupCommandEntries(
  entries: readonly CommandEntry[]
): Array<{ group: CommandGroupId; items: Array<{ entry: CommandEntry; flatIndex: number }> }> {
  const groups = new Map<CommandGroupId, Array<{ entry: CommandEntry; flatIndex: number }>>();
  entries.forEach((entry, flatIndex) => {
    const bucket = groups.get(entry.group);
    if (bucket) bucket.push({ entry, flatIndex });
    else groups.set(entry.group, [{ entry, flatIndex }]);
  });
  return Array.from(groups.entries()).map(([group, items]) => ({ group, items }));
}
