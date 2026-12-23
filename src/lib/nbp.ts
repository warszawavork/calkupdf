/**
 * Pure validation & URL builders for the official National Bank of Poland (NBP) Table A API.
 * Strictly allowlists currencies and date format to prevent SSRF or malformed upstream requests.
 */

export const ALLOWED_NBP_CURRENCIES = ["EUR", "USD", "GBP", "CHF"] as const;
export type NbpCurrency = (typeof ALLOWED_NBP_CURRENCIES)[number];

export interface NbpRateResult {
  currency: NbpCurrency;
  rate: number;
  tableNumber: string;
  effectiveDate: string;
  source: "nbp-api";
  requestedDate?: string;
  fallbackUsed?: boolean;
}

export function normalizeNbpCurrency(raw: string | null): NbpCurrency | null {
  if (!raw) return "EUR";
  const upper = raw.trim().toUpperCase();
  if ((ALLOWED_NBP_CURRENCIES as readonly string[]).includes(upper)) {
    return upper as NbpCurrency;
  }
  return null;
}

/**
 * Parses a comma-separated batch query such as "EUR,USD,CHF" into unique validated NBP currencies.
 */
export function parseNbpBatchCurrencies(raw: string | null): NbpCurrency[] {
  if (!raw || !raw.trim()) return [];
  const seen = new Set<NbpCurrency>();
  for (const part of raw.split(",")) {
    const upper = part.trim().toUpperCase();
    if ((ALLOWED_NBP_CURRENCIES as readonly string[]).includes(upper)) {
      seen.add(upper as NbpCurrency);
    }
  }
  return Array.from(seen);
}

/**
 * Subtracts `days` calendar days from a validated YYYY-MM-DD date string (UTC safe).
 */
export function stepBackCalendarDate(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() - days);
  return dt.toISOString().slice(0, 10);
}

export function normalizeNbpDate(raw: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return "INVALID";
  const dt = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== trimmed) {
    return "INVALID";
  }
  // NBP Table A archive starts around 2002-01-02
  if (trimmed < "2002-01-02") return "INVALID";
  return trimmed;
}

export function buildNbpApiUrl(currency: NbpCurrency, date: string | null): string {
  const base = "https://api.nbp.pl/api/exchangerates/rates/a";
  if (date) {
    return `${base}/${currency.toLowerCase()}/${date}/?format=json`;
  }
  return `${base}/${currency.toLowerCase()}/?format=json`;
}

export function parseNbpResponse(
  currency: NbpCurrency,
  payload: unknown
): NbpRateResult | null {
  if (!payload || typeof payload !== "object") return null;
  const rates = (payload as { rates?: unknown }).rates;
  if (!Array.isArray(rates) || rates.length === 0) return null;
  const first = rates[0] as { no?: unknown; effectiveDate?: unknown; mid?: unknown };
  if (
    typeof first.mid !== "number" ||
    !Number.isFinite(first.mid) ||
    first.mid <= 0 ||
    typeof first.effectiveDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(first.effectiveDate) ||
    typeof first.no !== "string" ||
    first.no.length === 0 ||
    first.no.length > 64
  ) {
    return null;
  }
  return {
    currency,
    rate: Number(first.mid.toFixed(4)),
    tableNumber: first.no,
    effectiveDate: first.effectiveDate,
    source: "nbp-api",
  };
}
