import { validatePolishIban } from "./invoiceMath";

/**
 * Pure Polish NRB / IBAN validator, formatter, and KNR bank-code directory.
 * Covers major commercial and cooperative banking groups in Poland (4-digit institution ID
 * located at positions 2..6 of the 26-digit NRB).
 */

export interface PolishBankInfo {
  code: string;
  name: string;
  shortName: string;
  bic: string;
}

const POLISH_BANKS_BY_PREFIX: Record<string, Omit<PolishBankInfo, "code">> = {
  "1010": { name: "Narodowy Bank Polski", shortName: "NBP", bic: "NBPLPLPW" },
  "1020": { name: "PKO Bank Polski S.A.", shortName: "PKO BP", bic: "BPKOPLPW" },
  "1030": { name: "Bank Handlowy w Warszawie S.A. (Citi)", shortName: "Citi Handlowy", bic: "CITIPLPX" },
  "1050": { name: "ING Bank Śląski S.A.", shortName: "ING Bank Śląski", bic: "INGBPLPW" },
  "1060": { name: "Bank BPH S.A.", shortName: "Bank BPH", bic: "BPHKPLPK" },
  "1090": { name: "Santander Bank Polska S.A.", shortName: "Santander", bic: "WBKPPLPP" },
  "1130": { name: "Bank Gospodarstwa Krajowego", shortName: "BGK", bic: "GOSKPLPW" },
  "1140": { name: "mBank S.A.", shortName: "mBank", bic: "BREXPLPW" },
  "1160": { name: "Bank Millennium S.A.", shortName: "Bank Millennium", bic: "BIGBPLPW" },
  "1240": { name: "Bank Polska Kasa Opieki S.A. (Pekao)", shortName: "Bank Pekao", bic: "PKOPPLPW" },
  "1320": { name: "Bank Pocztowy S.A.", shortName: "Bank Pocztowy", bic: "POCZPLP4" },
  "1540": { name: "Bank Ochrony Środowiska S.A.", shortName: "BOŚ Bank", bic: "EBOSPLPW" },
  "1580": { name: "Mercedes-Benz Bank Polska S.A.", shortName: "Mercedes-Benz Bank", bic: "MBPLPLP1" },
  "1610": { name: "SGB-Bank S.A. (Spółdzielcza Grupa Bankowa)", shortName: "SGB-Bank", bic: "GBWCPLPP" },
  "1680": { name: "Plus Bank S.A.", shortName: "Plus Bank", bic: "IVSEPLPP" },
  "1840": { name: "Société Générale S.A. Oddział w Polsce", shortName: "Société Générale", bic: "SOGEPLPW" },
  "1870": { name: "Nest Bank S.A.", shortName: "Nest Bank", bic: "NESBPLPW" },
  "1930": { name: "Bank Polskiej Spółdzielczości S.A.", shortName: "Bank BPS", bic: "POLUPLPR" },
  "1940": { name: "Credit Agricole Bank Polska S.A.", shortName: "Credit Agricole", bic: "AGRIPLPR" },
  "2030": { name: "BNP Paribas Bank Polska S.A.", shortName: "BNP Paribas", bic: "PPABPLPK" },
  "2120": { name: "Santander Consumer Bank S.A.", shortName: "Santander Consumer", bic: "SCFBPLPW" },
  "2130": { name: "Volkswagen Bank GmbH Oddział w Polsce", shortName: "Volkswagen Bank", bic: "VOWAPLP1" },
  "2160": { name: "Toyota Bank Polska S.A.", shortName: "Toyota Bank", bic: "TOBAPLPW" },
  "2480": { name: "VeloBank S.A.", shortName: "VeloBank", bic: "GBGCPLPK" },
  "2490": { name: "Alior Bank S.A.", shortName: "Alior Bank", bic: "ALBPPLPW" },
  "2910": { name: "Aion Bank S.A. Oddział w Polsce", shortName: "Aion Bank", bic: "AIONPLPW" },
  "2920": { name: "Revolut Bank UAB (PL IBAN)", shortName: "Revolut Bank", bic: "REVOLT21" },
  "1560": { name: "VeloBank S.A. (d. Getin Noble)", shortName: "VeloBank", bic: "GBGCPLPK" },
};

export interface IbanInspectionResult {
  valid: boolean;
  isPlaceholder: boolean;
  digits: string;
  formattedIban: string;
  formattedNrb: string;
  bank: PolishBankInfo | null;
  reason?: string;
}

export function formatPolishNrb(digits: string): string {
  const clean = digits.replace(/\D/g, "");
  if (clean.length !== 26) return clean;
  return `${clean.slice(0, 2)} ${clean.slice(2, 6)} ${clean.slice(6, 10)} ${clean.slice(10, 14)} ${clean.slice(14, 18)} ${clean.slice(18, 22)} ${clean.slice(22, 26)}`;
}

export function identifyPolishBank(rawInput: string): PolishBankInfo | null {
  const cleaned = rawInput.trim().toUpperCase().replace(/^PL/, "").replace(/[\s-]/g, "");
  if (!/^\d{26}$/.test(cleaned)) return null;
  // Digits 0..2 are check digits; digits 2..6 are the 4-digit institution identifier
  const prefix = cleaned.slice(2, 6);
  const found = POLISH_BANKS_BY_PREFIX[prefix];
  if (!found) return null;
  return { code: prefix, ...found };
}

export function inspectPolishIban(rawInput: string): IbanInspectionResult {
  const cleaned = rawInput.trim().toUpperCase().replace(/^PL/, "").replace(/[\s-]/g, "");
  const check = validatePolishIban(rawInput);

  if (!/^\d{26}$/.test(cleaned)) {
    return {
      valid: false,
      isPlaceholder: false,
      digits: cleaned,
      formattedIban: rawInput.trim(),
      formattedNrb: cleaned,
      bank: null,
      reason: check.reason || "Numer rachunku NRB wymaga dokładnie 26 cyfr.",
    };
  }

  const formattedNrb = formatPolishNrb(cleaned);
  const formattedIban = `PL ${formattedNrb}`;
  const bank = check.isPlaceholder ? null : identifyPolishBank(cleaned);

  return {
    valid: check.valid && !check.isPlaceholder,
    isPlaceholder: Boolean(check.isPlaceholder),
    digits: cleaned,
    formattedIban,
    formattedNrb,
    bank,
    reason: check.isPlaceholder
      ? "Wykryto przykładowy numer szablonowy (zera)."
      : check.valid
        ? undefined
        : check.reason || "Nieprawidłowa suma kontrolna MOD-97 rachunku.",
  };
}
