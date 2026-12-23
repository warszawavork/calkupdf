/**
 * Local-only recent tools tracker for CalcuPDF Studio Command Palette & Home Dashboard.
 * Never transmits usage history to any server.
 */

export const RECENT_TOOLS_STORAGE_KEY = "calcupdf_recent_tools_v1";
export const MAX_RECENT_TOOLS = 6;

export interface RecentToolEntry {
  id: string;
  href: string;
  titlePl: string;
  titleEn: string;
  category: "generator" | "calculator" | "template" | "configurator" | "blog";
  visitedAt: number;
}

export function addRecentTool(
  list: readonly RecentToolEntry[],
  entry: Omit<RecentToolEntry, "visitedAt">,
  nowMs = Date.now()
): RecentToolEntry[] {
  const safeHref = String(entry.href || "").trim();
  if (!safeHref.startsWith("/")) return [...list];
  const filtered = list.filter((item) => item.id !== entry.id && item.href !== safeHref);
  return [{ ...entry, href: safeHref, visitedAt: nowMs }, ...filtered].slice(
    0,
    MAX_RECENT_TOOLS
  );
}

export function parseRecentTools(raw: string | null): RecentToolEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (it): it is RecentToolEntry =>
          Boolean(it) &&
          typeof it === "object" &&
          typeof it.id === "string" &&
          typeof it.href === "string" &&
          it.href.startsWith("/") &&
          typeof it.titlePl === "string" &&
          typeof it.titleEn === "string" &&
          typeof it.visitedAt === "number"
      )
      .slice(0, MAX_RECENT_TOOLS);
  } catch {
    return [];
  }
}

export function loadRecentTools(): RecentToolEntry[] {
  if (typeof window === "undefined") return [];
  try {
    return parseRecentTools(localStorage.getItem(RECENT_TOOLS_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function recordRecentToolVisit(
  entry: Omit<RecentToolEntry, "visitedAt">
): RecentToolEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const current = loadRecentTools();
    const next = addRecentTool(current, entry);
    localStorage.setItem(RECENT_TOOLS_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}
