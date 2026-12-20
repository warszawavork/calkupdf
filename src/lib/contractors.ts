export const CONTRACTORS_STORAGE_KEY = "calcupdf_contractors_v1";
export const MAX_CONTRACTORS = 30;

export interface SavedContractor {
  id: string;
  name: string;
  nip: string;
  address: string;
  updatedAt: string;
}

function normalizeKey(value: string): string {
  return value.trim().toUpperCase().replace(/[\s-]/g, "");
}

/**
 * Pure upsert helper for local contractor address book (deduplicates by NIP first, then name).
 */
export function upsertContractor(
  list: SavedContractor[],
  input: { name: string; nip?: string; address?: string },
  nowIso = new Date().toISOString()
): SavedContractor[] {
  const name = input.name.trim();
  if (!name) return list;
  const nip = (input.nip ?? "").trim();
  const address = (input.address ?? "").trim();

  const nipKey = normalizeKey(nip);
  const nameKey = name.toLowerCase();

  const existingIndex = list.findIndex((item) => {
    if (nipKey && normalizeKey(item.nip) === nipKey) return true;
    return !nipKey && item.name.trim().toLowerCase() === nameKey;
  });

  const entry: SavedContractor = {
    id:
      existingIndex >= 0
        ? list[existingIndex].id
        : `ctr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    nip,
    address,
    updatedAt: nowIso,
  };

  const rest = list.filter((_, i) => i !== existingIndex);
  return [entry, ...rest].slice(0, MAX_CONTRACTORS);
}

/**
 * Pure search helper matching contractor name, NIP (ignoring hyphens/spaces), or address.
 */
export function filterContractors(
  list: SavedContractor[],
  query: string
): SavedContractor[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  const qNorm = normalizeKey(query);
  return list.filter((c) => {
    if (c.name.toLowerCase().includes(q)) return true;
    if (c.address.toLowerCase().includes(q)) return true;
    if (qNorm && normalizeKey(c.nip).includes(qNorm)) return true;
    return false;
  });
}

export function loadContractors(): SavedContractor[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CONTRACTORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is SavedContractor =>
          Boolean(x) &&
          typeof x.id === "string" &&
          typeof x.name === "string" &&
          x.name.trim().length > 0
      )
      .map((x) => ({
        id: x.id,
        name: x.name,
        nip: typeof x.nip === "string" ? x.nip : "",
        address: typeof x.address === "string" ? x.address : "",
        updatedAt: typeof x.updatedAt === "string" ? x.updatedAt : "",
      }))
      .slice(0, MAX_CONTRACTORS);
  } catch {
    return [];
  }
}

export function saveContractors(list: SavedContractor[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      CONTRACTORS_STORAGE_KEY,
      JSON.stringify(list.slice(0, MAX_CONTRACTORS))
    );
  } catch {
    /* ignore storage quota errors */
  }
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportContractorsCsv(list: SavedContractor[]): string {
  const header = "name;nip;address";
  const rows = list.map((c) =>
    [escapeCsvCell(c.name), escapeCsvCell(c.nip), escapeCsvCell(c.address)].join(";")
  );
  return [header, ...rows].join("\n");
}

function parseCsvLine(line: string, delimiter = ";"): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function importContractorsCsv(
  existing: SavedContractor[],
  rawCsv: string
): { list: SavedContractor[]; imported: number } {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { list: existing, imported: 0 };

  const delimiter = lines[0].includes(";") ? ";" : ",";
  let start = 0;
  const firstLower = lines[0].toLowerCase();
  if (firstLower.includes("name") || firstLower.includes("nazwa") || firstLower.includes("nip")) {
    start = 1;
  }

  let next = [...existing];
  let imported = 0;
  for (let i = start; i < lines.length && imported < MAX_CONTRACTORS; i++) {
    const [rawName, rawNip, rawAddress] = parseCsvLine(lines[i], delimiter);
    const name = (rawName || "").replace(/^'/, "").trim();
    if (!name) continue;
    next = upsertContractor(next, {
      name: name.slice(0, 140),
      nip: (rawNip || "").replace(/^'/, "").trim().slice(0, 32),
      address: (rawAddress || "").replace(/^'/, "").trim().slice(0, 220),
    });
    imported++;
  }
  return { list: next, imported };
}

