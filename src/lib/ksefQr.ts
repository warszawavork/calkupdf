import QRCode from "qrcode";

export type KsefQrEnv = "prod" | "demo" | "test";

const KSEF_QR_BASE: Record<KsefQrEnv, string> = {
  prod: "https://qr.ksef.mf.gov.pl/invoice",
  demo: "https://qr-demo.ksef.mf.gov.pl/invoice",
  test: "https://qr-test.ksef.mf.gov.pl/invoice",
};

/**
 * Converts YYYY-MM-DD to strict MF KSeF QR date format DD-MM-YYYY.
 */
export function formatKsefQrDate(isoDate: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/**
 * Encodes raw bytes as RFC 4648 Base64URL without '=' padding.
 */
export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/**
 * Computes SHA-256 of the exact UTF-8 XML bytes and encodes as Base64URL.
 */
export async function computeSha256Base64Url(xml: string): Promise<string> {
  const bytes = new TextEncoder().encode(xml);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return toBase64Url(new Uint8Array(digest));
}

/**
 * Normalizes a Polish NIP (with optional PL prefix / separators) to 10 digits.
 */
export function normalizeKsefQrNip(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  const digits = cleaned.startsWith("PL") ? cleaned.slice(2) : cleaned;
  return /^\d{10}$/.test(digits) ? digits : null;
}

/**
 * Builds the official KSeF 2.0 (2026) Kod I verification URL:
 * {base}/invoice/{NIP}/{DD-MM-YYYY}/{SHA256_Base64URL}
 */
export function buildKsefQrUrl(params: {
  sellerNip: string;
  issueDate: string;
  xmlHashBase64Url: string;
  env?: KsefQrEnv;
}): string | null {
  const nip = normalizeKsefQrNip(params.sellerNip);
  const qrDate = formatKsefQrDate(params.issueDate);
  const hash = params.xmlHashBase64Url.trim();
  if (!nip || !qrDate || !hash) return null;
  const base = KSEF_QR_BASE[params.env || "prod"];
  return `${base}/${nip}/${qrDate}/${hash}`;
}

/**
 * Renders an ISO/IEC 18004 QR code PNG data URL (error correction M, safe for html-to-image & print).
 */
export async function generateKsefQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 240,
    color: {
      dark: "#0F172A",
      light: "#FFFFFF",
    },
  });
}
