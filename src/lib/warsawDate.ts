/**
 * Dynamic Europe/Warsaw date utilities for new document defaults and calculations.
 * Avoids UTC midnight drift from `new Date().toISOString().slice(0, 10)` so
 * Polish year boundaries (e.g. 2026-12-31 23:30 UTC = 2027-01-01 00:30 CET) are exact.
 *
 * NOTE: Use only for new document defaults / current-day checks — never mutate
 * already saved user drafts or imported documents.
 */

const WARSAW_DATE_FMT = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Returns today's calendar date in Europe/Warsaw as `YYYY-MM-DD`.
 */
export function getWarsawTodayIso(now: Date = new Date()): string {
  const formatted = WARSAW_DATE_FMT.format(now);
  // Defensive normalization in case runtime returns localized separators
  const match = formatted.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  return now.toISOString().slice(0, 10);
}

/**
 * Returns the current calendar year in Europe/Warsaw (e.g. 2026 or 2027).
 */
export function getWarsawYear(now: Date = new Date()): number {
  return Number(getWarsawTodayIso(now).slice(0, 4));
}

/**
 * Returns the current calendar month prefix `YYYY-MM` in Europe/Warsaw.
 */
export function getWarsawMonthIso(now: Date = new Date()): string {
  return getWarsawTodayIso(now).slice(0, 7);
}

/**
 * Adds whole calendar days to a `YYYY-MM-DD` date string without timezone drift.
 */
export function addDaysToIsoDate(isoDate: string, days: number): string {
  const match = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return getWarsawTodayIso();
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  dt.setUTCDate(dt.getUTCDate() + Math.trunc(days));
  return dt.toISOString().slice(0, 10);
}
