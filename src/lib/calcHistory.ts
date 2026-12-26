/**
 * Local-First Calculation History & Side-by-Side Comparison store for CalcuPDF Calculators.
 * Stored exclusively in browser localStorage. Never sent to external servers.
 */

export const CALC_HISTORY_STORAGE_KEY = "calcupdf_calc_history_v1";
export const CALC_HISTORY_EVENT = "calcupdf-calc-history-change";
export const MAX_CALC_HISTORY_ENTRIES = 30;

export type CalculatorKind =
  | "margin"
  | "tiles"
  | "paint"
  | "flooring"
  | "transport"
  | "fuel"
  | "house"
  | "salary"
  | "b2b";

export interface CalcHistoryMetric {
  key: string;
  labelPl: string;
  labelEn: string;
  value: number;
  unit: string;
  formatted: string;
}

export interface CalcHistoryEntry<TInput = Record<string, unknown>> {
  id: string;
  calculator: CalculatorKind;
  title: string;
  primaryLabel: string;
  primaryValue: string;
  metrics: CalcHistoryMetric[];
  inputs: TInput;
  createdAt: number;
}

export interface CalcMetricComparisonRow {
  key: string;
  labelPl: string;
  labelEn: string;
  unit: string;
  valueA: number;
  formattedA: string;
  valueB: number;
  formattedB: string;
  delta: number;
  deltaPercent: number | null;
}

export function parseCalcHistory(raw: string | null): CalcHistoryEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CalcHistoryEntry =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof item.id === "string" &&
          typeof item.calculator === "string" &&
          typeof item.title === "string" &&
          typeof item.primaryLabel === "string" &&
          typeof item.primaryValue === "string" &&
          Array.isArray(item.metrics) &&
          typeof item.createdAt === "number"
      )
      .slice(0, MAX_CALC_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

export function addCalcHistoryEntry<TInput = Record<string, unknown>>(
  list: readonly CalcHistoryEntry[],
  entry: Omit<CalcHistoryEntry<TInput>, "id" | "createdAt">,
  nowMs = Date.now(),
  id = `calc-${nowMs}-${Math.random().toString(36).slice(2, 7)}`
): CalcHistoryEntry[] {
  const nextEntry: CalcHistoryEntry = {
    ...entry,
    id,
    createdAt: nowMs,
    inputs: entry.inputs as Record<string, unknown>,
  };
  return [nextEntry, ...list].slice(0, MAX_CALC_HISTORY_ENTRIES);
}

export function deleteCalcHistoryEntry(
  list: readonly CalcHistoryEntry[],
  id: string
): CalcHistoryEntry[] {
  return list.filter((entry) => entry.id !== id);
}

export function compareCalcHistoryEntries(
  entryA: CalcHistoryEntry,
  entryB: CalcHistoryEntry
): CalcMetricComparisonRow[] {
  const mapB = new Map(entryB.metrics.map((m) => [m.key, m]));
  const rows: CalcMetricComparisonRow[] = [];

  for (const metricA of entryA.metrics) {
    const metricB = mapB.get(metricA.key);
    if (!metricB) continue;
    const delta = Number((metricB.value - metricA.value).toFixed(4));
    const deltaPercent =
      Math.abs(metricA.value) > 0.00001
        ? Number((((metricB.value - metricA.value) / Math.abs(metricA.value)) * 100).toFixed(1))
        : null;
    rows.push({
      key: metricA.key,
      labelPl: metricA.labelPl,
      labelEn: metricA.labelEn,
      unit: metricA.unit,
      valueA: metricA.value,
      formattedA: metricA.formatted,
      valueB: metricB.value,
      formattedB: metricB.formatted,
      delta,
      deltaPercent,
    });
  }
  return rows;
}

export function formatCalcHistorySummaryText(
  entry: CalcHistoryEntry,
  lang: "pl" | "en"
): string {
  const lines: string[] = [
    `${entry.title}`,
    `${entry.primaryLabel}: ${entry.primaryValue}`,
  ];
  for (const m of entry.metrics) {
    lines.push(`- ${lang === "pl" ? m.labelPl : m.labelEn}: ${m.formatted}`);
  }
  return lines.join("\n");
}

export function loadCalcHistory(calculator?: CalculatorKind): CalcHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const all = parseCalcHistory(localStorage.getItem(CALC_HISTORY_STORAGE_KEY));
    return calculator ? all.filter((item) => item.calculator === calculator) : all;
  } catch {
    return [];
  }
}

export function saveCalcHistoryEntry<TInput = Record<string, unknown>>(
  entry: Omit<CalcHistoryEntry<TInput>, "id" | "createdAt">
): CalcHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const all = loadCalcHistory();
    const next = addCalcHistoryEntry(all, entry);
    localStorage.setItem(CALC_HISTORY_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CALC_HISTORY_EVENT));
    return next.filter((item) => item.calculator === entry.calculator);
  } catch {
    return [];
  }
}

export function removeCalcHistoryEntry(
  id: string,
  calculator?: CalculatorKind
): CalcHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const all = loadCalcHistory();
    const next = deleteCalcHistoryEntry(all, id);
    localStorage.setItem(CALC_HISTORY_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CALC_HISTORY_EVENT));
    return calculator ? next.filter((item) => item.calculator === calculator) : next;
  } catch {
    return [];
  }
}
