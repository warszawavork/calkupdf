import { polishAssistantReplyFormatting } from "./ragQualityGuard";

/**
 * Deterministic Client Contact Extractor & One-Click Dispatch URL Builders
 * (WhatsApp, mailto:, Gmail Web) for CalcuPDF AI Assistants.
 *
 * Extracts client name, phone number (normalized to E.164 digits for wa.me),
 * and email address directly from pasted customer inquiries - 100% local, zero PII leaks.
 */

export interface ExtractedClientContact {
  name: string;
  phoneRaw: string;
  phoneWaDigits: string;
  email: string;
}

const NAME_STOP_WORDS = new Set([
  "dzien",
  "dobry",
  "witam",
  "czesc",
  "hej",
  "prosze",
  "dziekuje",
  "pozdrawiam",
  "z",
  "powazaniem",
  "oferta",
  "wycena",
  "pytanie",
  "firma",
  "kontakt",
  "tel",
  "telefon",
  "mail",
  "email",
]);

/**
 * Normalizes a Polish or international phone string into pure digits suitable for https://wa.me/<digits>.
 * Returns empty string if the input does not look like a valid 9-15 digit phone number.
 */
export function normalizePhoneForWhatsApp(raw: string): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  let digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  // Standard Polish 9-digit local mobile/landline number -> prepend country code 48
  if (digits.length === 9) {
    digits = `48${digits}`;
  }
  if (digits.length < 9 || digits.length > 15) {
    return "";
  }
  return digits;
}

function cleanCandidateName(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-zÀ-žĄąĆćĘęŁłŃńÓóŚśŹźŻż-]/g, "").trim();
  if (cleaned.length < 2 || cleaned.length > 28) return "";
  const asciiLower = cleaned
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (NAME_STOP_WORDS.has(asciiLower)) return "";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Extracts client's first name, phone number, and email from a pasted message or conversation text.
 */
export function extractClientContactFromText(text: string): ExtractedClientContact {
  const src = (text ?? "").trim();
  if (!src) {
    return { name: "", phoneRaw: "", phoneWaDigits: "", email: "" };
  }

  // 1. Email address
  const emailMatch = src.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0].toLowerCase() : "";

  // 2. Phone number (supports +48 533 950 185, 533-950-185, 533950185, 0048...)
  const phoneRegex = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,3}\)?[\s.-]?)?\d{3}[\s.-]?\d{3}[\s.-]?\d{3}\b/g;
  let phoneRaw = "";
  let phoneWaDigits = "";
  const phoneMatches = src.match(phoneRegex) ?? [];
  for (const candidate of phoneMatches) {
    const normalized = normalizePhoneForWhatsApp(candidate);
    if (normalized) {
      phoneRaw = candidate.trim();
      phoneWaDigits = normalized;
      break;
    }
  }

  // 3. Client first name from common Polish/English intro or sign-off phrases
  let name = "";
  const namePatterns: RegExp[] = [
    /(?:nazywam\s+si[eę]|jestem|mam\s+na\s+imi[eę]|tu|z\s+tej\s+strony|imi[eę]\s*[:\-])\s+([A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]{1,24})/i,
    /(?:pozdrawiam|dziekuj[eę]|dziękuj[eę]|z\s+powa[żz]aniem|regards|best)[,\s!\n]+([A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]{1,24})/i,
    /(?:klient|nadawca|od)\s*[:\-]\s*([A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]{1,24})/i,
  ];
  for (const rx of namePatterns) {
    const m = src.match(rx);
    if (m && m[1]) {
      const candidate = cleanCandidateName(m[1]);
      if (candidate) {
        name = candidate;
        break;
      }
    }
  }

  return { name, phoneRaw, phoneWaDigits, email };
}

/**
 * Strips light markdown markers (**bold**, *italic*, headings) so copied/dispatched
 * messages look like clean, natural human correspondence in WhatsApp and Email.
 */
export function formatReplyForClientDispatch(markdownText: string): string {
  return polishAssistantReplyFormatting(markdownText ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function buildWhatsAppDispatchUrl(params: {
  phone?: string;
  message: string;
}): string {
  const cleanText = formatReplyForClientDispatch(params.message);
  const digits = normalizePhoneForWhatsApp(params.phone ?? "");
  const encoded = encodeURIComponent(cleanText);
  return digits
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildMailtoDispatchUrl(params: {
  email?: string;
  subject: string;
  body: string;
}): string {
  const to = (params.email ?? "").trim();
  const subject = encodeURIComponent((params.subject || "Odpowiedz na zapytanie").trim());
  const body = encodeURIComponent(formatReplyForClientDispatch(params.body));
  return `mailto:${encodeURIComponent(to)}?subject=${subject}&body=${body}`;
}

export type PreferredMailClient = "gmail" | "outlook_live" | "outlook_office" | "mailto";

export const PREFERRED_MAIL_CLIENT_STORAGE_KEY = "calcupdf_preferred_mail_client_v1";

export const MAIL_CLIENT_OPTIONS: readonly {
  id: PreferredMailClient;
  label: string;
  shortLabel: string;
}[] = [
  { id: "gmail", label: "Gmail (w przeglądarce)", shortLabel: "Gmail" },
  { id: "outlook_live", label: "Outlook.com (prywatny)", shortLabel: "Outlook" },
  { id: "outlook_office", label: "Outlook 365 (firmowy)", shortLabel: "Outlook 365" },
  { id: "mailto", label: "Domyślna poczta w systemie", shortLabel: "Poczta" },
];

export function buildGmailComposeUrl(params: {
  email?: string;
  subject: string;
  body: string;
}): string {
  const to = encodeURIComponent((params.email ?? "").trim());
  const su = encodeURIComponent((params.subject || "Odpowiedz na zapytanie").trim());
  const body = encodeURIComponent(formatReplyForClientDispatch(params.body));
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}&body=${body}`;
}

export function buildOutlookComposeUrl(params: {
  email?: string;
  subject: string;
  body: string;
  variant?: "live" | "office";
}): string {
  const base =
    params.variant === "office"
      ? "https://outlook.office.com/mail/0/deeplink/compose"
      : "https://outlook.live.com/mail/0/deeplink/compose";
  const to = encodeURIComponent((params.email ?? "").trim());
  const subject = encodeURIComponent((params.subject || "Odpowiedz na zapytanie").trim());
  const body = encodeURIComponent(formatReplyForClientDispatch(params.body));
  return `${base}?to=${to}&subject=${subject}&body=${body}`;
}

export function buildPreferredEmailDispatchUrl(params: {
  client: PreferredMailClient;
  email?: string;
  subject: string;
  body: string;
}): string {
  if (params.client === "gmail") return buildGmailComposeUrl(params);
  if (params.client === "outlook_live") {
    return buildOutlookComposeUrl({ ...params, variant: "live" });
  }
  if (params.client === "outlook_office") {
    return buildOutlookComposeUrl({ ...params, variant: "office" });
  }
  return buildMailtoDispatchUrl(params);
}
