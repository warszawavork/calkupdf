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

function formatFieldValue(field: RawTallyField): string {
  const { value, options } = field;
  if (value === null || value === undefined) return "";

  const optionMap = new Map<string, string>();
  if (Array.isArray(options)) {
    for (const opt of options) {
      if (opt?.id && opt?.text) optionMap.set(opt.id, opt.text);
    }
  }

  if (Array.isArray(value)) {
    return value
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

export function parseTallyWebhookPayload(raw: unknown): TallySubmissionRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const payload = raw as RawTallyPayload;
  const data = payload.data;
  if (!data || typeof data !== "object") return null;

  const formId = String(data.formId || "").trim();
  if (!formId) return null;

  const responseId = String(data.responseId || data.submissionId || payload.eventId || `sub-${Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 80);

  const fields = Array.isArray(data.fields) ? data.fields : [];
  let userEmail = "";
  let company = "";
  let cfgSlug = "";
  let clientName = "";
  let clientPhone = "";
  const answers: TallyAnswerField[] = [];

  for (const field of fields) {
    const label = String(field.label || field.key || "").trim();
    const key = String(field.key || "").trim();
    const type = String(field.type || "").trim();
    const formatted = formatFieldValue(field);
    if (!formatted) continue;

    const lowerLabel = label.toLowerCase();
    const isHidden = type.toUpperCase().includes("HIDDEN");

    if (lowerLabel === "user_email" || lowerLabel === "useremail") {
      userEmail = formatted.toLowerCase();
      continue;
    }
    if (lowerLabel === "company" || lowerLabel === "firma_klienta") {
      company = formatted;
      continue;
    }
    if (lowerLabel === "cfg_slug" || lowerLabel === "cfgslug") {
      cfgSlug = formatted.toLowerCase();
      continue;
    }
    if (lowerLabel === "source" && formatted === "calcupdf") {
      continue;
    }

    if (!userEmail && (type === "INPUT_EMAIL" || lowerLabel.includes("e-mail") || lowerLabel.includes("email"))) {
      userEmail = formatted.toLowerCase();
    }
    if (!clientPhone && (type === "INPUT_PHONE_NUMBER" || lowerLabel.includes("telefon") || lowerLabel.includes("phone"))) {
      clientPhone = formatted;
    }
    if (!clientName && (lowerLabel.includes("imię") || lowerLabel.includes("nazwisko") || lowerLabel === "name")) {
      clientName = formatted;
    }

    if (!isHidden) {
      answers.push({
        key: key || `field_${answers.length + 1}`,
        label: label || `Pole ${answers.length + 1}`,
        value: formatted.slice(0, 1000),
        type,
      });
    }
  }

  return {
    id: responseId || `sub-${Date.now()}`,
    eventId: String(payload.eventId || responseId),
    formId,
    formName: String(data.formName || `Formularz Tally ${formId}`).trim().slice(0, 160),
    cfgSlug,
    company: company.slice(0, 140),
    userEmail: userEmail.slice(0, 160),
    clientName: clientName.slice(0, 140),
    clientPhone: clientPhone.slice(0, 60),
    status: "new",
    answers: answers.slice(0, 60),
    submittedAt: String(data.createdAt || payload.createdAt || new Date().toISOString()),
    source: "calcupdf-tally-webhook",
  };
}

/**
 * Verifies Tally webhook HMAC-SHA256 signature using Web Crypto (Cloudflare Workers compatible).
 */
export async function verifyTallySignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): Promise<boolean> {
  if (!secret) return true;
  if (!signatureHeader) return false;
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(rawBody));
    const bytes = new Uint8Array(sigBuffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const expectedBase64 = btoa(binary);
    return expectedBase64 === signatureHeader.trim();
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
