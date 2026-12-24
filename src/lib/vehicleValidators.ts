export interface PeselValidationResult {
  valid: boolean;
  isEmpty: boolean;
  birthDate?: string;
  gender?: "F" | "M";
  reason?: string;
}

export interface VinValidationResult {
  valid: boolean;
  isEmpty: boolean;
  normalized: string;
  checkDigitStatus: "valid" | "mismatch" | "not-applicable";
  reason?: string;
}

const PESEL_WEIGHTS = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];

/**
 * Validates Polish PESEL number (11 digits, modulo-10 checksum, valid calendar date across 1800-2299).
 */
export function validatePesel(raw: string): PeselValidationResult {
  const digits = raw.trim().replace(/[\s-]/g, "");
  if (!digits) {
    return { valid: false, isEmpty: true, reason: "Brak numeru PESEL" };
  }
  if (!/^\d{11}$/.test(digits)) {
    return {
      valid: false,
      isEmpty: false,
      reason: "PESEL musi składać się z dokładnie 11 cyfr",
    };
  }

  let year = Number(digits.slice(0, 2));
  let month = Number(digits.slice(2, 4));
  const day = Number(digits.slice(4, 6));

  if (month >= 81 && month <= 92) {
    year += 1800;
    month -= 80;
  } else if (month >= 1 && month <= 12) {
    year += 1900;
  } else if (month >= 21 && month <= 32) {
    year += 2000;
    month -= 20;
  } else if (month >= 41 && month <= 52) {
    year += 2100;
    month -= 40;
  } else if (month >= 61 && month <= 72) {
    year += 2200;
    month -= 60;
  } else {
    return {
      valid: false,
      isEmpty: false,
      reason: "Nieprawidłowy miesiąc urodzenia w numerze PESEL",
    };
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return {
      valid: false,
      isEmpty: false,
      reason: "Nieprawidłowa data urodzenia w numerze PESEL",
    };
  }

  const sum = PESEL_WEIGHTS.reduce((acc, w, i) => acc + w * Number(digits[i]), 0);
  const check = (10 - (sum % 10)) % 10;
  if (check !== Number(digits[10])) {
    return {
      valid: false,
      isEmpty: false,
      reason: "Nieprawidłowa suma kontrolna numeru PESEL",
    };
  }

  const gender: "F" | "M" = Number(digits[9]) % 2 === 0 ? "F" : "M";
  const birthDate = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { valid: true, isEmpty: false, birthDate, gender };
}

/**
 * Validates either Polish PESEL (11 digits) or Polish NIP (10 digits, mod-11) for contracts
 * where a buyer/seller may be a private person or a company.
 */
export function validatePolishNipOrPesel(raw: string): {
  valid: boolean;
  kind: "pesel" | "nip" | "empty" | "invalid";
  reason?: string;
} {
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  if (!cleaned) {
    return { valid: false, kind: "empty", reason: "Brak numeru PESEL / NIP" };
  }
  const digitsOnly = cleaned.startsWith("PL") ? cleaned.slice(2) : cleaned;
  if (/^\d{11}$/.test(cleaned)) {
    const res = validatePesel(cleaned);
    return res.valid
      ? { valid: true, kind: "pesel" }
      : { valid: false, kind: "invalid", reason: res.reason };
  }
  if (/^\d{10}$/.test(digitsOnly)) {
    const weights = [6, 5, 7, 2, 3, 4, 5, 6, 7];
    const sum = weights.reduce((acc, w, i) => acc + w * Number(digitsOnly[i]), 0);
    const mod = sum % 11;
    if (mod !== 10 && mod === Number(digitsOnly[9])) {
      return { valid: true, kind: "nip" };
    }
    return {
      valid: false,
      kind: "invalid",
      reason: "Nieprawidłowa suma kontrolna NIP",
    };
  }
  return {
    valid: false,
    kind: "invalid",
    reason: "Wpisz 11 cyfr (PESEL) lub 10 cyfr (NIP)",
  };
}

const VIN_TRANSLITERATION: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

/**
 * Validates Vehicle Identification Number (VIN, ISO 3779 / 3780).
 * Checks 17-character length, forbidden letters (I, O, Q), and reports ISO check-digit status
 * (non-blocking note for European vehicles that use position 9 as a manufacturer character).
 */
export function validateVin(raw: string): VinValidationResult {
  const normalized = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  if (!normalized) {
    return {
      valid: false,
      isEmpty: true,
      normalized: "",
      checkDigitStatus: "not-applicable",
      reason: "Brak numeru VIN",
    };
  }
  if (/[IOQ]/.test(normalized)) {
    return {
      valid: false,
      isEmpty: false,
      normalized,
      checkDigitStatus: "not-applicable",
      reason: "VIN nie może zawierać liter I, O ani Q",
    };
  }
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(normalized)) {
    return {
      valid: false,
      isEmpty: false,
      normalized,
      checkDigitStatus: "not-applicable",
      reason: `VIN musi mieć dokładnie 17 znaków (teraz: ${normalized.length})`,
    };
  }

  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const ch = normalized[i];
    const val = /\d/.test(ch) ? Number(ch) : VIN_TRANSLITERATION[ch];
    sum += val * VIN_WEIGHTS[i];
  }
  const remainder = sum % 11;
  const expected = remainder === 10 ? "X" : String(remainder);
  const checkDigitStatus = normalized[8] === expected ? "valid" : "mismatch";

  return {
    valid: true,
    isEmpty: false,
    normalized,
    checkDigitStatus,
  };
}
