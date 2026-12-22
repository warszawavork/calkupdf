import { NextResponse } from "next/server";
import { apiSecurityHeaders, createRequestId, logApiEvent } from "@/lib/apiSecurity";

interface TelegramMessage {
  message_id?: number;
  chat?: { id?: number | string };
  text?: string;
  reply_to_message?: {
    text?: string;
    caption?: string;
  };
}

interface TelegramUpdate {
  message?: TelegramMessage;
}

const EMAIL_EXTRACT_RE = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/;

function extractReplyTarget(originalText: string): { email: string | null; subject: string } {
  const lines = originalText.split(/\r?\n/);
  let email: string | null = null;
  let subject = "Odpowiedź z CalcuPDF";

  for (const line of lines) {
    if (!email && /(?:e-?mail|od|from)\s*:/i.test(line)) {
      const m = line.match(EMAIL_EXTRACT_RE);
      if (m) email = m[1];
    }
    if (/(?:temat|subject)\s*:/i.test(line)) {
      const cleaned = line.replace(/^.*?(?:temat|subject)\s*:\s*/i, "").trim();
      if (cleaned) subject = cleaned.startsWith("Re:") ? cleaned : `Re: ${cleaned}`;
    }
  }

  if (!email) {
    const fallback = originalText.match(EMAIL_EXTRACT_RE);
    if (fallback) email = fallback[1];
  }

  return { email, subject };
}

async function sendTelegramReply(token: string, chatId: string, text: string, replyToId?: number) {
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      reply_to_message_id: replyToId,
      disable_web_page_preview: true,
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => {
    /* ignore */
  });
}

/**
 * Telegram Bot Webhook:
 * Reply to any incoming email/contact notification in Telegram -> sends a real email via Resend.
 */
export async function POST(req: Request) {
  const requestId = createRequestId();
  const headers = apiSecurityHeaders(requestId);

  const tgToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const allowedChatId = process.env.TELEGRAM_CHAT_ID?.trim();
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.CONTACT_FROM_EMAIL?.trim() || "CalcuPDF <kontakt@calcupdf.com>";

  if (webhookSecret) {
    const incomingSecret = req.headers.get("x-telegram-bot-api-secret-token");
    if (incomingSecret !== webhookSecret) {
      return NextResponse.json({ ok: false }, { status: 401, headers });
    }
  }

  if (!tgToken || !allowedChatId) {
    return NextResponse.json({ ok: true, skipped: "telegram_not_configured" }, { status: 200, headers });
  }

  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: true }, { status: 200, headers });
  }

  const msg = update.message;
  if (!msg || !msg.text || !msg.chat?.id) {
    return NextResponse.json({ ok: true }, { status: 200, headers });
  }

  // Strictly accept commands/replies ONLY from the owner's private chat ID
  if (String(msg.chat.id) !== allowedChatId) {
    return NextResponse.json({ ok: true, ignored: true }, { status: 200, headers });
  }

  const replyText = msg.text.trim();
  if (replyText === "/start" || replyText === "/start@CALCUPDFEMAILBOT") {
    await sendTelegramReply(
      tgToken,
      allowedChatId,
      "✅ Bot CalcuPDF jest gotowy!\nKliknij „Odpowiedz” (Reply) na dowolną wiadomość z e-mailem, aby wysłać odpowiedź prosto z kontakt@calcupdf.com.\nWpisz /status aby sprawdzić stan usług.",
      msg.message_id
    );
    return NextResponse.json({ ok: true }, { status: 200, headers });
  }

  if (replyText === "/status" || replyText === "/status@CALCUPDFEMAILBOT") {
    const statusLines = [
      "📊 Status CalcuPDF (calcupdf.com)",
      `• Telegram Bot: ✅ aktywny (chat ${allowedChatId})`,
      `• Resend (poczta): ${resendKey ? "✅ aktywny" : "❌ brak RESEND_API_KEY"}`,
      `• Gemini AI (Lisek): ${process.env.GEMINI_API_KEY ? "✅ aktywny" : "⚠️ brak"}`,
      `• Groq AI (Lisek): ${process.env.GROQ_API_KEY ? "✅ aktywny" : "⚠️ brak"}`,
      `• Nadawca: ${fromEmail}`,
    ].join("\n");
    await sendTelegramReply(tgToken, allowedChatId, statusLines, msg.message_id);
    return NextResponse.json({ ok: true }, { status: 200, headers });
  }

  const original = msg.reply_to_message?.text || msg.reply_to_message?.caption || "";
  if (!original) {
    await sendTelegramReply(
      tgToken,
      allowedChatId,
      "ℹ️ Aby wysłać odpowiedź e-mail, kliknij „Odpowiedz” (Reply) na wiadomość od klienta.",
      msg.message_id
    );
    return NextResponse.json({ ok: true }, { status: 200, headers });
  }

  const { email: targetEmail, subject } = extractReplyTarget(original);
  if (!targetEmail) {
    await sendTelegramReply(
      tgToken,
      allowedChatId,
      "⚠️ Nie znalazłem adresu e-mail w wiadomości, na którą odpowiadasz.",
      msg.message_id
    );
    return NextResponse.json({ ok: true }, { status: 200, headers });
  }

  if (!resendKey) {
    await sendTelegramReply(
      tgToken,
      allowedChatId,
      "⚠️ Brak klucza RESEND_API_KEY w Cloudflare Workers — nie można wysłać e-maila.",
      msg.message_id
    );
    return NextResponse.json({ ok: true }, { status: 200, headers });
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [targetEmail],
        reply_to: "kontakt@calcupdf.com",
        subject,
        text: `${replyText}\n\n--\nCalcuPDF · https://calcupdf.com`,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const errBody = (await res.text().catch(() => "")).slice(0, 180);
      logApiEvent("error", "/api/telegram-webhook", requestId, "Resend reply failed", {
        status: res.status,
      });
      await sendTelegramReply(
        tgToken,
        allowedChatId,
        `❌ Błąd wysyłki Resend (HTTP ${res.status}): ${errBody}`,
        msg.message_id
      );
      return NextResponse.json({ ok: true }, { status: 200, headers });
    }

    await sendTelegramReply(
      tgToken,
      allowedChatId,
      `✅ Wysłano odpowiedź z kontakt@calcupdf.com do: ${targetEmail}`,
      msg.message_id
    );
    return NextResponse.json({ ok: true, sentTo: targetEmail }, { status: 200, headers });
  } catch (err) {
    await sendTelegramReply(
      tgToken,
      allowedChatId,
      `❌ Błąd połączenia z Resend: ${err instanceof Error ? err.message : "timeout"}`,
      msg.message_id
    );
    return NextResponse.json({ ok: true }, { status: 200, headers });
  }
}
