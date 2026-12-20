import { validateNip, validatePolishIban } from "./invoiceMath";

/**
 * Pure validation & response sanitizer for Poland's Ministry of Finance VAT White List API
 * (`wykazpodatnikowvat.mf.gov.pl`). Always enforces local NIP/NRB checksum validation before any network call.
 */

export interface VatCheckNormalized {
  ok: true;
  nip: string;
  name: string;
  statusVat: string;
  workingAddress: string;
  accountNumbers: string[];
  accountMatched: boolean | null;
  checkedDate: string;
  requestIdMf: string;
}

export function cleanNipForMf(raw: string): string | null {
  const digits = raw.trim().toUpperCase().replace(/^PL/, "").replace(/[\s-]/g, "");
  if (!/^\d{10}$/.test(digits)) return null;
  const check = validateNip(digits);
  return check.valid && !check.isForeignEuVat ? digits : null;
}

export function cleanNrbForMf(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/^PL/, "").replace(/[\s-]/g, "");
  if (!/^\d{26}$/.test(cleaned)) return null;
  const check = validatePolishIban(cleaned);
  return check.valid && !check.isPlaceholder ? cleaned : null;
}

export function sanitizeMfWhiteListResponse(
  payload: unknown,
  checkedDate: string,
  expectedAccount?: string | null
): VatCheckNormalized | null {
  if (!payload || typeof payload !== "object") return null;
  const result = (payload as { result?: unknown }).result;
  if (!result || typeof result !== "object") return null;
  const subject = (result as { subject?: unknown }).subject;
  if (!subject || typeof subject !== "object") return null;

  const s = subject as Record<string, unknown>;
  const accountNumbers = Array.isArray(s.accountNumbers)
    ? s.accountNumbers
        .filter((x): x is string => typeof x === "string")
        .map((x) => x.replace(/\s+/g, ""))
        .slice(0, 12)
    : [];

  const matched =
    expectedAccount && accountNumbers.length > 0
      ? accountNumbers.includes(expectedAccount)
      : expectedAccount
        ? false
        : null;

  const reqIdRaw = (result as { requestId?: unknown }).requestId;
  return {
    ok: true,
    nip: typeof s.nip === "string" ? s.nip : "",
    name: typeof s.name === "string" ? s.name : "",
    statusVat: typeof s.statusVat === "string" ? s.statusVat : "Nieznany",
    workingAddress:
      typeof s.workingAddress === "string"
        ? s.workingAddress
        : typeof s.residenceAddress === "string"
          ? s.residenceAddress
          : "",
    accountNumbers,
    accountMatched: matched,
    checkedDate,
    requestIdMf: typeof reqIdRaw === "string" ? reqIdRaw : "",
  };
}
