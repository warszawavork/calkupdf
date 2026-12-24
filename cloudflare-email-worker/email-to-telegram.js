/**
 * Hardened Cloudflare Email Worker (P0-07):
 * Forwards incoming mail addressed to kontakt@calcupdf.com to Telegram Admin Chat.
 *
 * Security controls:
 * - Stream-bounded raw email reading (MAX_RAW_EMAIL_BYTES = 256 KB) - prevents OOM/DoS on huge emails.
 * - Recipient allowlist (only kontakt@calcupdf.com by default, overrideable via env.CONTACT_TO_EMAIL).
 * - MIME-aware text extraction: skips non-text/binary attachments and caps decoded body size.
 * - Strips CRLF, control characters, and bidi overrides from headers and snippet.
 * - Plain-text Telegram sendMessage (NO parse_mode) to eliminate HTML/Markdown injection.
 * - Preserves the exact header block parsed by `parseTrustedNotificationReply()` in P0-02/P0-05:
 *     📥 Nowy e-mail na kontakt@calcupdf.com
 *     📧 E-mail: <sender>
 *     📌 Temat: <subject>
 *     (blank line)
 *     <snippet>
 * - Validates Telegram bot token and chat ID formats; uses redirect: "error" + 8 s timeout.
 * - Never logs raw email bodies, attachments, tokens, or secrets.
 */

export const MAX_RAW_EMAIL_BYTES = 256 * 1024;
export const MAX_SNIPPET_CHARS = 1500;
export const MAX_TELEGRAM_TEXT_CHARS = 4000;
export const DEFAULT_ALLOWED_RECIPIENT = "kontakt@calcupdf.com";
const TELEGRAM_TIMEOUT_MS = 8000;

const TELEGRAM_TOKEN_RE = /^\d{6,16}:[A-Za-z0-9_-]{30,64}$/;
const TELEGRAM_CHAT_ID_RE = /^-?\d{4,20}$/;
const EMAIL_HEADER_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}/;

function stripControlChars(value) {
  return String(value ?? "").replace(
    /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g,
    " "
  );
}

export function sanitizeHeaderValue(value, maxLen = 200) {
  return stripControlChars(value)
    .replace(/\s+/g, " ")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLen);
}

export function extractSafeEmailAddress(raw) {
  const cleaned = stripControlChars(raw).replace(/\s+/g, " ").trim();
  const angleMatch = cleaned.match(/<([^<>]+)>/);
  const candidate = (angleMatch ? angleMatch[1] : cleaned).trim();
  const emailMatch = candidate.match(EMAIL_HEADER_RE);
  if (!emailMatch) return "";
  return emailMatch[0].toLowerCase().slice(0, 160);
}

/**
 * Reads at most `maxBytes` from a ReadableStream without buffering the full message into RAM.
 */
export async function readStreamBoundedBytes(stream, maxBytes = MAX_RAW_EMAIL_BYTES) {
  if (!stream || typeof stream.getReader !== "function") {
    return { bytes: new Uint8Array(0), truncated: false };
  }
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  let truncated = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      const remaining = maxBytes - total;
      if (value.byteLength > remaining) {
        if (remaining > 0) {
          chunks.push(value.subarray(0, remaining));
          total += remaining;
        }
        truncated = true;
        await reader.cancel().catch(() => {});
        break;
      }

      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      /* ignore */
    }
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes: out, truncated };
}

function decodeQuotedPrintable(input) {
  const unfolded = String(input || "").replace(/=\r?\n/g, "");
  const bytes = [];
  for (let i = 0; i < unfolded.length; i++) {
    const ch = unfolded[i];
    if (ch === "=" && /^[0-9A-Fa-f]{2}$/.test(unfolded.slice(i + 1, i + 3))) {
      bytes.push(parseInt(unfolded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(ch.charCodeAt(0) & 0xff);
    }
  }
  try {
    return new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes));
  } catch {
    return unfolded;
  }
}

function decodeBase64Limited(input, maxBytes = 16384) {
  const compact = String(input || "").replace(/[^A-Za-z0-9+/=]/g, "");
  const maxChars = Math.ceil((maxBytes * 4) / 3);
  const sliced = compact.slice(0, maxChars - (maxChars % 4));
  if (!sliced) return "";
  try {
    const bin = atob(sliced);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  } catch {
    return "";
  }
}

function stripHtmlTagsSafely(html) {
  return String(html || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function splitHeadersAndBody(section) {
  const crlfIdx = section.indexOf("\r\n\r\n");
  if (crlfIdx !== -1) {
    return {
      headers: section.slice(0, crlfIdx),
      body: section.slice(crlfIdx + 4),
    };
  }
  const lfIdx = section.indexOf("\n\n");
  if (lfIdx !== -1) {
    return {
      headers: section.slice(0, lfIdx),
      body: section.slice(lfIdx + 2),
    };
  }
  return { headers: "", body: section };
}

function getHeaderField(rawHeaders, name) {
  const unfolded = rawHeaders.replace(/\r?\n[ \t]+/g, " ");
  const re = new RegExp(`^${name}:\\s*(.+)$`, "im");
  const match = unfolded.match(re);
  return match ? match[1].trim() : "";
}

function extractTextFromMime(rawHeaders, rawBody, depth = 0) {
  if (depth > 4) return { text: "", skippedAttachments: 0 };

  const contentType = getHeaderField(rawHeaders, "Content-Type").toLowerCase();
  const disposition = getHeaderField(rawHeaders, "Content-Disposition").toLowerCase();
  const encoding = getHeaderField(rawHeaders, "Content-Transfer-Encoding").toLowerCase();

  if (disposition.includes("attachment")) {
    return { text: "", skippedAttachments: 1 };
  }

  if (contentType.includes("multipart/")) {
    const boundaryMatch = getHeaderField(rawHeaders, "Content-Type").match(
      /boundary=(?:"([^"]+)"|([^;\s]+))/i
    );
    const boundary = boundaryMatch ? (boundaryMatch[1] || boundaryMatch[2] || "").trim() : "";
    if (!boundary || boundary.length > 120) {
      return { text: "", skippedAttachments: 0 };
    }

    const parts = rawBody.split(`--${boundary}`).slice(1, 25);
    let plainText = "";
    let htmlText = "";
    let skippedAttachments = 0;

    for (const part of parts) {
      if (part.startsWith("--")) break;
      const trimmed = part.replace(/^\r?\n/, "");
      const { headers: partHeaders, body: partBody } = splitHeadersAndBody(trimmed);
      const partResult = extractTextFromMime(partHeaders, partBody, depth + 1);
      skippedAttachments += partResult.skippedAttachments;
      if (partResult.text) {
        const partCt = getHeaderField(partHeaders, "Content-Type").toLowerCase();
        if (partCt.includes("text/html") && !htmlText) {
          htmlText = partResult.text;
        } else if (!plainText) {
          plainText = partResult.text;
        }
      }
    }

    return {
      text: plainText || htmlText,
      skippedAttachments,
    };
  }

  if (
    contentType &&
    !contentType.startsWith("text/plain") &&
    !contentType.startsWith("text/html")
  ) {
    return { text: "", skippedAttachments: 1 };
  }

  let decoded = rawBody.slice(0, 32768);
  if (encoding.includes("quoted-printable")) {
    decoded = decodeQuotedPrintable(decoded);
  } else if (encoding.includes("base64")) {
    decoded = decodeBase64Limited(decoded, 16384);
  }

  if (contentType.includes("text/html")) {
    decoded = stripHtmlTagsSafely(decoded);
  }

  return { text: decoded, skippedAttachments: 0 };
}

/**
 * Extracts a safe, plain-text snippet from a raw RFC 822 email payload.
 */
export function extractEmailSnippet(rawText, options = {}) {
  const maxChars = options.maxChars ?? MAX_SNIPPET_CHARS;
  const rawTruncated = Boolean(options.rawTruncated);
  const { headers, body } = splitHeadersAndBody(String(rawText || ""));
  const mimeResult = extractTextFromMime(headers, body, 0);

  const normalized = mimeResult.text
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  let snippet = normalized;
  let wasTruncated = rawTruncated;

  if (snippet.length > maxChars) {
    snippet = snippet.slice(0, maxChars).trimEnd();
    wasTruncated = true;
  }

  if (!snippet) {
    snippet = mimeResult.skippedAttachments > 0
      ? "[Wiadomość zawiera wyłącznie załączniki - podgląd pominięty]"
      : "[Brak treści tekstowej]";
  }

  if (wasTruncated) {
    snippet = `${snippet} … [skrócono]`;
  }

  return {
    snippet,
    truncated: wasTruncated,
    skippedAttachments: mimeResult.skippedAttachments,
  };
}

/**
 * Builds the exact plain-text Telegram notification parsed by
 * `parseTrustedNotificationReply()` in `/api/telegram-webhook`.
 */
export function buildTelegramNotificationText({
  recipient,
  fromEmail,
  subject,
  snippet,
  truncated = false,
  skippedAttachments = 0,
}) {
  const safeRecipient = sanitizeHeaderValue(recipient || DEFAULT_ALLOWED_RECIPIENT, 160);
  const safeFrom = extractSafeEmailAddress(fromEmail) || "nieznany@nadawca.invalid";
  const safeSubject = sanitizeHeaderValue(subject || "(Bez tematu)", 200) || "(Bez tematu)";

  const notes = [];
  if (skippedAttachments > 0) {
    notes.push(`Pominięte załączniki: ${skippedAttachments}`);
  }
  if (truncated && !String(snippet || "").includes("[skrócono]")) {
    notes.push("Treść została skrócona ze względów bezpieczeństwa.");
  }

  const headerLines = [
    `📥 Nowy e-mail na ${safeRecipient}`,
    `📧 E-mail: ${safeFrom}`,
    `📌 Temat: ${safeSubject}`,
  ];

  const footer = notes.length > 0 ? `\n\n[${notes.join(" · ")}]` : "";
  const headerText = `${headerLines.join("\n")}\n\n`;
  const availableForBody = Math.max(
    64,
    MAX_TELEGRAM_TEXT_CHARS - headerText.length - footer.length
  );

  let safeBody = String(snippet || "").trim() || "[Brak treści tekstowej]";
  if (safeBody.length > availableForBody) {
    const marker = " … [skrócono]";
    safeBody = safeBody.slice(0, Math.max(0, availableForBody - marker.length)).trimEnd() + marker;
  }

  return `${headerText}${safeBody}${footer}`.slice(0, MAX_TELEGRAM_TEXT_CHARS);
}

/**
 * Core testable email processing pipeline for the Cloudflare Email Worker.
 */
export async function processIncomingEmail(message, env, fetchImpl = fetch) {
  const allowedRecipient = sanitizeHeaderValue(
    env?.CONTACT_TO_EMAIL || DEFAULT_ALLOWED_RECIPIENT,
    160
  ).toLowerCase();

  const messageTo = extractSafeEmailAddress(message?.to || "");
  if (!messageTo || messageTo !== allowedRecipient) {
    return { ok: false, skipped: true, reason: "recipient_not_allowed" };
  }

  const tgToken = typeof env?.TELEGRAM_BOT_TOKEN === "string" ? env.TELEGRAM_BOT_TOKEN.trim() : "";
  const tgChatId = typeof env?.TELEGRAM_CHAT_ID === "string" ? env.TELEGRAM_CHAT_ID.trim() : "";
  if (!TELEGRAM_TOKEN_RE.test(tgToken) || !TELEGRAM_CHAT_ID_RE.test(tgChatId)) {
    return { ok: false, skipped: true, reason: "telegram_not_configured" };
  }

  const { bytes, truncated } = await readStreamBoundedBytes(
    message?.raw,
    MAX_RAW_EMAIL_BYTES
  );
  const rawText = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const { snippet, truncated: bodyTruncated, skippedAttachments } = extractEmailSnippet(rawText, {
    rawTruncated: truncated,
  });

  const fromRaw = message?.from || "";
  const subjectRaw =
    typeof message?.headers?.get === "function"
      ? message.headers.get("subject") || "(Bez tematu)"
      : "(Bez tematu)";

  const notificationText = buildTelegramNotificationText({
    recipient: allowedRecipient,
    fromEmail: fromRaw,
    subject: subjectRaw,
    snippet,
    truncated: truncated || bodyTruncated,
    skippedAttachments,
  });

  const res = await fetchImpl(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: tgChatId,
      text: notificationText,
      disable_web_page_preview: true,
    }),
    redirect: "error",
    signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
  });

  if (!res.ok) {
    return { ok: false, skipped: false, reason: "telegram_http_error", status: res.status };
  }

  return {
    ok: true,
    skipped: false,
    bytesRead: bytes.byteLength,
    truncated: truncated || bodyTruncated,
    skippedAttachments,
  };
}

const emailToTelegramWorker = {
  async email(message, env) {
    try {
      const result = await processIncomingEmail(message, env);
      if (!result.ok && !result.skipped) {
        console.error("Email-to-Telegram worker failed", { reason: result.reason, status: result.status });
      }
    } catch {
      console.error("Email-to-Telegram worker encountered an unexpected error");
    }
  },
};

export default emailToTelegramWorker;
