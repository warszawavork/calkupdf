/**
 * Cached Intl.NumberFormat instances to avoid allocating a new formatter
 * inside high-frequency invoice/offer/calculator table render loops.
 */

const formatterCache = new Map<string, Intl.NumberFormat>();

export function getCachedNumberFormat(
  locale: string,
  minFrac: number,
  maxFrac: number
): Intl.NumberFormat {
  const key = `${locale}|${minFrac}|${maxFrac}`;
  let fmt = formatterCache.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, {
      minimumFractionDigits: minFrac,
      maximumFractionDigits: maxFrac,
    });
    formatterCache.set(key, fmt);
  }
  return fmt;
}

export function formatPlNumber(value: number, alwaysTwoDecimals = true): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round((safe + Number.EPSILON) * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.001;
  const minFrac = alwaysTwoDecimals || !isWhole ? 2 : 0;
  return getCachedNumberFormat("pl-PL", minFrac, 2).format(rounded);
}

export function getFormatterCacheSize(): number {
  return formatterCache.size;
}
