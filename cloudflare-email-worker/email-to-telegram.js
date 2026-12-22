/**
 * Cloudflare Email Worker: kontakt@calcupdf.com -> Telegram Group + Gmail forward.
 * Decodes MIME multipart, quoted-printable (=C4=99 -> ę), and base64 UTF-8 cleanly.
 */

function decodeQuotedPrintableUtf8(str) {
  const unfolded = str.replace(/=\r?\n/g, "");
  const bytes = [];
  for (let i = 0; i < unfolded.length; i++) {
    if (unfolded[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(unfolded.slice(i + 1, i + 3))) {
      bytes.push(parseInt(unfolded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(unfolded.charCodeAt(i) & 0xff);
    }
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes));
}

function decodeBase64Utf8(str) {
  const clean = str.replace(/\s+/g, "");
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function extractCleanText(rawEmail) {
  const headerEnd = rawEmail.search(/\r?\n\r?\n/);
  const headers = headerEnd > -1 ? rawEmail.slice(0, headerEnd) : "";
  const body = headerEnd > -1 ? rawEmail.slice(headerEnd).replace(/^\r?\n\r?\n/, "") : rawEmail;

  const boundaryMatch = headers.match(/boundary="?([^"\r\n;]+)"?/i);
  if (boundaryMatch) {
    const boundary = boundaryMatch[1];
    const parts = body.split(`--${boundary}`).slice(1);
    let plainText = "";
    let htmlText = "";

    for (const part of parts) {
      if (part.trim().startsWith("--")) break;
      const pEnd = part.search(/\r?\n\r?\n/);
      if (pEnd === -1) continue;
      const pHeaders = part.slice(0, pEnd);
      const pBody = part.slice(pEnd).replace(/^\r?\n\r?\n/, "").trim();

      if (/multipart\//i.test(pHeaders)) {
        const nested = extractCleanText(part.trim());
        if (nested) return nested;
      }

      let decoded = pBody;
      if (/content-transfer-encoding:\s*quoted-printable/i.test(pHeaders)) {
        decoded = decodeQuotedPrintableUtf8(pBody);
      } else if (/content-transfer-encoding:\s*base64/i.test(pHeaders)) {
        try {
          decoded = decodeBase64Utf8(pBody);
        } catch {
          decoded = pBody;
        }
      }

      if (/content-type:\s*text\/plain/i.test(pHeaders) && !plainText) {
        plainText = decoded.trim();
      } else if (/content-type:\s*text\/html/i.test(pHeaders) && !htmlText) {
        htmlText = decoded.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      }
    }

    if (plainText) return plainText;
    if (htmlText) return htmlText;
  }

  let decoded = body;
  if (/content-transfer-encoding:\s*quoted-printable/i.test(headers)) {
    decoded = decodeQuotedPrintableUtf8(body);
  } else if (/content-transfer-encoding:\s*base64/i.test(headers)) {
    try {
      decoded = decodeBase64Utf8(body);
    } catch {
      decoded = body;
    }
  }
  return decoded.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export default {
  async email(message, env) {
    const from = message.from || "nieznany@nadawca";
    const subject = message.headers.get("subject") || "(bez tematu)";

    let snippet = "";
    try {
      const rawText = await new Response(message.raw).text();
      snippet = extractCleanText(rawText).slice(0, 1800) || "(pusta wiadomość)";
    } catch {
      snippet = "(brak podglądu treści)";
    }

    if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
      const tgText = [
        "📥 Nowy e-mail na kontakt@calcupdf.com",
        `📧 E-mail: ${from}`,
        `📌 Temat: ${subject}`,
        "",
        snippet,
        "",
        "↩️ Kliknij Odpowiedz (Reply) na tę wiadomość, aby odpisać z kontakt@calcupdf.com",
      ].join("\n");

      await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_CHAT_ID,
          text: tgText.slice(0, 4000),
          disable_web_page_preview: true,
        }),
      }).catch(() => {});
    }

    if (env.FORWARD_TO_GMAIL) {
      await message.forward(env.FORWARD_TO_GMAIL);
    }
  },
};
