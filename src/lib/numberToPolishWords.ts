const UNITS = [
  "",
  "jeden",
  "dwa",
  "trzy",
  "cztery",
  "pięć",
  "sześć",
  "siedem",
  "osiem",
  "dziewięć",
];

const TEENS = [
  "dziesięć",
  "jedenaście",
  "dwanaście",
  "trzynaście",
  "czternaście",
  "piętnaście",
  "szesnaście",
  "siedemnaście",
  "osiemnaście",
  "dziewiętnaście",
];

const TENS = [
  "",
  "dziesięć",
  "dwadzieścia",
  "trzydzieści",
  "czterdzieści",
  "pięćdziesiąt",
  "sześćdziesiąt",
  "siedemdziesiąt",
  "osiemdziesiąt",
  "dziewięćdziesiąt",
];

const HUNDREDS = [
  "",
  "sto",
  "dwieście",
  "trzysta",
  "czterysta",
  "pięćset",
  "sześćset",
  "siedemset",
  "osiemset",
  "dziewięćset",
];

function chunkToWords(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const t = Math.floor(rem / 10);
  const u = rem % 10;
  const parts: string[] = [];
  if (h > 0) parts.push(HUNDREDS[h]);
  if (rem >= 10 && rem < 20) {
    parts.push(TEENS[rem - 10]);
  } else {
    if (t > 0) parts.push(TENS[t]);
    if (u > 0) parts.push(UNITS[u]);
  }
  return parts.join(" ");
}

function pluralForm(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (n === 1) return one;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return few;
  return many;
}

const CURRENCY_FORMS: Record<string, [string, string, string]> = {
  PLN: ["złoty", "złote", "złotych"],
  EUR: ["euro", "euro", "euro"],
  USD: ["dolar", "dolary", "dolarów"],
  GBP: ["funt", "funty", "funtów"],
  CHF: ["frank", "franki", "franków"],
};

function resolveCurrencyLabel(currency: string, whole: number): string {
  const code = currency.trim().toUpperCase();
  const forms = CURRENCY_FORMS[code];
  if (forms) {
    return pluralForm(whole, forms[0], forms[1], forms[2]);
  }
  return currency;
}

/**
 * Converts a numeric amount to Polish words for legal Polish VAT invoices
 * (e.g. 3690.50 -> "trzy tysiące sześćset dziewięćdziesiąt zł 50/100").
 * Supports negative amounts (e.g. correction invoices) with "minus" prefix
 * and Polish declension for ISO currency codes (PLN, EUR, USD, GBP, CHF).
 */
export function amountToPolishWords(amount: number, currency: string): string {
  const safeNum = Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0;
  const isNegative = safeNum < 0;
  const abs = Math.abs(safeNum);
  const whole = Math.floor(abs);
  const cents = Math.round((abs - whole) * 100);
  const centsStr = String(cents).padStart(2, "0");
  const curLabel = resolveCurrencyLabel(currency, whole);
  const prefix = isNegative ? "minus " : "";

  if (whole === 0) {
    return `${prefix}zero ${curLabel} ${centsStr}/100`;
  }

  const parts: string[] = [];
  const millions = Math.floor(whole / 1_000_000);
  const thousands = Math.floor((whole % 1_000_000) / 1_000);
  const rest = whole % 1_000;

  if (millions > 0) {
    parts.push(
      `${chunkToWords(millions)} ${pluralForm(millions, "milion", "miliony", "milionów")}`
    );
  }
  if (thousands > 0) {
    parts.push(
      `${chunkToWords(thousands)} ${pluralForm(thousands, "tysiąc", "tysiące", "tysięcy")}`
    );
  }
  if (rest > 0) {
    parts.push(chunkToWords(rest));
  }

  return `${prefix}${parts.join(" ")} ${curLabel} ${centsStr}/100`;
}
