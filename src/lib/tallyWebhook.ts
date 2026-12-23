import { timingSafeEqualStrings } from "./telegramSecurity";

export type TallySubmissionStatus = "new" | "quoted" | "archived";

export interface TallyAnswerField {
  key: string;
  label: string;
  value: string;
  type: string;
}

export interface TallySubmissionRecord {
  id: string;
  eventId: string;
  formId: string;
  formName: string;
  cfgSlug: string;
  company: string;
  userEmail: string;
  clientName: string;
  clientPhone: string;
  status: TallySubmissionStatus;
  answers: TallyAnswerField[];
  submittedAt: string;
  source: "calcupdf-tally-webhook";
}

interface RawTallyOption {
  id?: string;
  text?: string;
}

interface RawTallyField {
  key?: string;
  label?: string;
  type?: string;
  value?: unknown;
  options?: RawTallyOption[];
}

interface RawTallyPayload {
  eventId?: string;
  eventType?: string;
  createdAt?: string;
  data?: {
    responseId?: string;
    submissionId?: string;
    formId?: string;
    formName?: string;
    createdAt?: string;
    fields?: RawTallyField[];
  };
}

const FORM_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;
const DOC_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function cleanInline(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\r\n\t\0]/g, " ").trim().slice(0, maxLen);
}

function normalizeSubmittedAt(raw: unknown, fallbackIso: string): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.length >= 10 && trimmed.length <= 64 && ISO_TIMESTAMP_RE.test(trimmed)) {
      const ms = Date.parse(trimmed);
      if (Number.isFinite(ms)) return trimmed;
    }
  }
  return fallbackIso;
}

function formatFieldValue(field: RawTallyField): string {
  const { value, options } = field;
  if (value === null || value === undefined) return "";

  const optionMap = new Map<string, string>();
  if (Array.isArray(options)) {
    for (const opt of options) {
      if (typeof opt?.id === "string" && typeof opt?.text === "string" && opt.id && opt.text) {
        optionMap.set(opt.id, opt.text);
      }
    }
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, 50)
      .map((item) => {
        if (typeof item === "string") return optionMap.get(item) || item;
        if (item && typeof item === "object" && "url" in item) {
          return String((item as { url?: unknown }).url || "");
        }
        return String(item ?? "");
      })
      .filter(Boolean)
      .join(", ");
  }

  if (typeof value === "string") {
    return optionMap.get(value) || value.trim();
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

/**
 * Strictly validates and normalizes an incoming Tally webhook payload into the exact
 * 13-field `TallySubmissionRecord` expected by Firestore Security Rules and Admin Dashboard.
 *
 * - Enforces `formId` format (`^[a-zA-Z0-9_-]{4,64}$`).
 * - Always forces `status: "new"` and `source: "calcupdf-tally-webhook"` (cannot be spoofed).
 * - Preserves deterministic submission/response/event ID for duplicate-write protection (HTTP 409).
 */
export function parseTallyWebhookPayload(
  raw: unknown,
  nowIso = new Date().toISOString()
): TallySubmissionRecord | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const payload = raw as RawTallyPayload;
  const data = payload.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;

  const formId = cleanInline(data.formId, 64);
  if (!FORM_ID_RE.test(formId)) return null;

  const rawStableId =
    typeof data.responseId === "string" && data.responseId.trim()
      ? data.responseId
      : typeof data.submissionId === "string" && data.submissionId.trim()
        ? data.submissionId
        : typeof payload.eventId === "string" && payload.eventId.trim()
          ? payload.eventId
          : `sub-${Date.now()}`;

  const responseId = rawStableId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
  if (!DOC_ID_RE.test(responseId)) return null;

  const rawEventId =
    typeof payload.eventId === "string" && payload.eventId.trim()
      ? payload.eventId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80)
      : responseId;
  const eventId = rawEventId || responseId;

  const fields = Array.isArray(data.fields) ? data.fields.slice(0, 120) : [];
  let userEmail = "";
  let company = "";
  let cfgSlug = "";
  let clientName = "";
  let clientPhone = "";
  const answers: TallyAnswerField[] = [];

  for (const field of fields) {
    if (!field || typeof field !== "object") continue;
    const label = cleanInline(field.label ?? field.key, 160);
    const key = cleanInline(field.key, 80);
    const type = cleanInline(field.type, 48);
    const formatted = formatFieldValue(field).replace(/\0/g, "").trim();
    if (!formatted) continue;

    const lowerLabel = label.toLowerCase();
    const isHidden = type.toUpperCase().includes("HIDDEN");

    if (lowerLabel === "user_email" || lowerLabel === "useremail") {
      userEmail = cleanInline(formatted, 160).toLowerCase();
      continue;
    }
    if (lowerLabel === "company" || lowerLabel === "firma_klienta") {
      company = cleanInline(formatted, 140);
      continue;
    }
    if (lowerLabel === "cfg_slug" || lowerLabel === "cfgslug") {
      cfgSlug = cleanInline(formatted, 80).toLowerCase();
      continue;
    }
    if (lowerLabel === "source" && formatted === "calcupdf") {
      continue;
    }

    if (
      !userEmail &&
      (type === "INPUT_EMAIL" || lowerLabel.includes("e-mail") || lowerLabel.includes("email"))
    ) {
      userEmail = cleanInline(formatted, 160).toLowerCase();
    }
    if (
      !clientPhone &&
      (type === "INPUT_PHONE_NUMBER" || lowerLabel.includes("telefon") || lowerLabel.includes("phone"))
    ) {
      clientPhone = cleanInline(formatted, 60);
    }
    if (
      !clientName &&
      (lowerLabel.includes("imię") || lowerLabel.includes("nazwisko") || lowerLabel === "name")
    ) {
      clientName = cleanInline(formatted, 140);
    }

    if (!isHidden && answers.length < 60) {
      answers.push({
        key: key || `field_${answers.length + 1}`,
        label: label || `Pole ${answers.length + 1}`,
        value: formatted.slice(0, 1000),
        type,
      });
    }
  }

  const formName = cleanInline(data.formName, 160) || `Formularz Tally ${formId}`.slice(0, 160);
  const submittedAt = normalizeSubmittedAt(data.createdAt ?? payload.createdAt, nowIso);

  return {
    id: responseId,
    eventId,
    formId,
    formName,
    cfgSlug: cfgSlug.slice(0, 80),
    company: company.slice(0, 140),
    userEmail: userEmail.slice(0, 160),
    clientName: clientName.slice(0, 140),
    clientPhone: clientPhone.slice(0, 60),
    status: "new",
    answers,
    submittedAt,
    source: "calcupdf-tally-webhook",
  };
}

/**
 * Verifies Tally webhook HMAC-SHA256 signature on exact raw bytes using Web Crypto API
 * with constant-time comparison (Cloudflare Workers compatible, FAIL CLOSED).
 */
export async function verifyTallySignature(
  rawBody: Uint8Array | string,
  signatureHeader: string | null,
  secret: string
): Promise<boolean> {
  if (!secret || !secret.trim()) return false;
  if (!signatureHeader || !signatureHeader.trim()) return false;
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const bodyBytes =
      typeof rawBody === "string"
        ? enc.encode(rawBody)
        : new Uint8Array(rawBody.buffer, rawBody.byteOffset, rawBody.byteLength);
    const sigBuffer = await crypto.subtle.sign(
      "HMAC",
      key,
      new Uint8Array(bodyBytes).buffer
    );
    const bytes = new Uint8Array(sigBuffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const expectedBase64 = btoa(binary);
    return timingSafeEqualStrings(expectedBase64, signatureHeader.trim());
  } catch {
    return false;
  }
}

export function toFirestoreRestDocument(record: TallySubmissionRecord) {
  return {
    fields: {
      id: { stringValue: record.id },
      eventId: { stringValue: record.eventId },
      formId: { stringValue: record.formId },
      formName: { stringValue: record.formName },
      cfgSlug: { stringValue: record.cfgSlug },
      company: { stringValue: record.company },
      userEmail: { stringValue: record.userEmail },
      clientName: { stringValue: record.clientName },
      clientPhone: { stringValue: record.clientPhone },
      status: { stringValue: record.status },
      submittedAt: { stringValue: record.submittedAt },
      source: { stringValue: record.source },
      answers: {
        arrayValue: {
          values: record.answers.map((a) => ({
            mapValue: {
              fields: {
                key: { stringValue: a.key },
                label: { stringValue: a.label },
                value: { stringValue: a.value },
                type: { stringValue: a.type },
              },
            },
          })),
        },
      },
    },
  };
}
