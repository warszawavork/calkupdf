/**
 * Cloudflare Email Worker: kontakt@calcupdf.com -> Telegram Bot + Gmail forward.
 *
 * Setup in Cloudflare Dashboard:
 * 1. Email -> Email Routing -> Email Workers -> Create Email Worker (e.g. "calcupdf-mail-to-telegram")
 * 2. Paste this file into the Worker editor & Deploy.
 * 3. In Worker Settings -> Variables and Secrets add:
 *    - TELEGRAM_BOT_TOKEN (Secret) = token from @BotFather
 *    - TELEGRAM_CHAT_ID (Text) = 459682304
 *    - FORWARD_TO_GMAIL (Text) = your verified Gmail address (optional)
 * 4. In Email Routing -> Routing rules -> Edit kontakt@calcupdf.com -> Action: Send to a Worker -> calcupdf-mail-to-telegram.
 */
export default {
  async email(message, env) {
    const from = message.from || "nieznany@nadawca";
    const subject = message.headers.get("subject") || "(bez tematu)";

    let snippet = "";
    try {
      const rawText = await new Response(message.raw).text();
      const bodyStart = rawText.indexOf("\r\n\r\n");
      const rawBody = bodyStart > -1 ? rawText.slice(bodyStart + 4) : rawText;
      snippet = rawBody
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1500);
    } catch {
      snippet = "(nie udało się odczytać treści wiadomości)";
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
