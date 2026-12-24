/**
 * Unified Polish & multi-currency formatting helpers built on Intl.
 * Normalizes thin/non-breaking spaces cleanly for deterministic UI & tests.
 */

export type SupportedCurrency = "PLN" | "EUR" | "USD" | "GBP" | "CHF";

const NUMBER_FORMATTERS = new Map<string, Intl.NumberFormat>();
const DATE_FORMATTER_PL = new Intl.DateTimeFormat("pl-PL", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function getNumberFmt(
  locale: string,
  minFrac: number,
  maxFrac: number
): Intl.NumberFormat {
  const key = `${locale}|${minFrac}|${maxFrac}`;
  let fmt = NUMBER_FORMATTERS.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, {
      minimumFractionDigits: minFrac,
      maximumFractionDigits: maxFrac,
      useGrouping: true,
    });
    NUMBER_FORMATTERS.set(key, fmt);
  }
  return fmt;
}

function normalizeSpaces(text: string): string {
  // Replace non-breaking / narrow spaces with standard space for consistent display & copying
  return text.replace(/[\u00A0\u202F]/g, " ");
}

function roundTo(value: number, decimals: number): number {
  const safe = Number.isFinite(value) ? value : 0;
  const factor = Math.pow(10, decimals);
  return Math.round((safe + Number.EPSILON) * factor) / factor;
}

const CURRENCY_SUFFIX: Record<SupportedCurrency, string> = {
  PLN: "zł",
  EUR: "€",
  USD: "$",
  GBP: "£",
  CHF: "CHF",
};

/**
 * Formats a numeric value using Polish grouping and comma decimals.
 * Example: formatNumber(8500, 2) -> "8 500,00"
 */
export function formatNumber(
  value: number,
  maxDecimals = 2,
  minDecimals = 0
): string {
  const rounded = roundTo(value, maxDecimals);
  return normalizeSpaces(
    getNumberFmt("pl-PL", minDecimals, maxDecimals).format(rounded)
  );
}

/**
 * Formats a currency amount in Polish convention.
 * Example: formatCurrency("PLN", 8500) -> "8 500,00 zł"
 */
export function formatCurrency(
  currency: SupportedCurrency | string,
  amount: number,
  options?: { alwaysTwoDecimals?: boolean }
): string {
  const raw = String(currency || "PLN").trim().toUpperCase();
  const code = (raw === "ZŁ" || raw === "ZL" ? "PLN" : raw) as SupportedCurrency;
  const rounded = roundTo(amount, 2);
  const alwaysTwo = options?.alwaysTwoDecimals ?? true;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.001;
  const minFrac = alwaysTwo || !isWhole ? 2 : 0;
  const formatted = normalizeSpaces(getNumberFmt("pl-PL", minFrac, 2).format(rounded));
  const suffix = CURRENCY_SUFFIX[code] ?? code;
  return `${formatted} ${suffix}`;
}

/**
 * Formats a percentage in Polish convention.
 * Example: formatPercent(23.5) -> "23,5%"
 */
export function formatPercent(value: number, maxDecimals = 1): string {
  return `${formatNumber(value, maxDecimals)}%`;
}

/**
 * Formats hours in Polish convention.
 * Example: formatHours(160) -> "160 godz."
 */
export function formatHours(value: number): string {
  return `${formatNumber(value, 1)} godz.`;
}

/**
 * Formats a number with unit suffix.
 * Example: formatUnit(42.5, "m²") -> "42,5 m²"
 */
export function formatUnit(value: number, unit: string, maxDecimals = 2): string {
  return `${formatNumber(value, maxDecimals)} ${unit.trim()}`;
}

/**
 * Formats an ISO date (`YYYY-MM-DD`) in Polish format (`DD.MM.YYYY`).
 */
export function formatDatePl(isoDate: string): string {
  const match = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(isoDate || "-");
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return DATE_FORMATTER_PL.format(dt);
}
