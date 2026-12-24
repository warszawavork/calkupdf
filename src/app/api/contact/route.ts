import { NextResponse } from "next/server";
import { isValidTelegramBotToken, isValidTelegramChatId } from "@/lib/aiProviderGuard";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  isValidEmail,
  logApiEvent,
  methodNotAllowedResponse,
  rateLimitHeaders,
  readStreamBoundedJson,
  sanitizeMultiLine,
  sanitizeSingleLine,
} from "@/lib/apiSecurity";

const CONTACT_LIMIT = 5;
const ALLOWED_METHODS = ["POST"] as const;

const ALLOWED_TOPICS = new Set([
  "bug",
  "feature",
  "editorial",
  "partnership",
  "privacy",
  "other",
]);

/**
 * Validated contact form endpoint with honeypot spam protection and rate limiting.
 * Sends email via Resend when `RESEND_API_KEY` + `CONTACT_TO_EMAIL` are configured in server env.
 */
export async function POST(req: Request) {
  const requestId = createRequestId();
  const ip = getTrustedCloudflareIp(req);
  const rl = checkRateLimit(`contact:${ip}`, CONTACT_LIMIT, 10 * 60_000);
  const headers = apiSecurityHeaders(requestId, rateLimitHeaders(rl, CONTACT_LIMIT));
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: "Osiągnięto limit wysyłek formularza. Spróbuj ponownie za kilka minut.",
        requestId,
      },
      { status: 429, headers }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { error: "Wymagany nagłówek Content-Type: application/json.", requestId },
      { status: 415, headers }
    );
  }

  const parsed = await readStreamBoundedJson<{
    name?: unknown;
    email?: unknown;
    topic?: unknown;
    message?: unknown;
    website?: unknown; // Honeypot field
    lang?: unknown;
  }>(req, 32 * 1024);

  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error, requestId },
      { status: parsed.status, headers }
    );
  }

  const lang = parsed.data.lang === "en" ? "en" : "pl";

  // Silent honeypot success so bots do not retry
  if (typeof parsed.data.website === "string" && parsed.data.website.trim().length > 0) {
    return NextResponse.json({ ok: true, delivered: false, requestId }, { status: 200, headers });
  }

  const name = sanitizeSingleLine(parsed.data.name, 80);
  const email = sanitizeSingleLine(parsed.data.email, 160);
  const rawTopic = sanitizeSingleLine(parsed.data.topic, 32).toLowerCase();
  const topic = ALLOWED_TOPICS.has(rawTopic) ? rawTopic : "other";
  const message = sanitizeMultiLine(parsed.data.message, 3000);

  if (name.length < 2) {
    return NextResponse.json(
      {
        error: lang === "en" ? "Please enter your name." : "Podaj swoje imię lub nazwę firmy.",
        requestId,
      },
      { status: 400, headers }
    );
  }
  if (!isValidEmail(email)) {
    return NextResponse.json(
      {
        error:
          lang === "en"
            ? "Please enter a valid email address."
            : "Podaj poprawny adres e-mail.",
        requestId,
      },
      { status: 400, headers }
    );
  }
  if (message.length < 15) {
    return NextResponse.json(
      {
        error:
          lang === "en"
            ? "Message must be at least 15 characters long."
            : "Wiadomość powinna mieć co najmniej 15 znaków.",
        requestId,
      },
      { status: 400, headers }
    );
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const toEmail = (process.env.CONTACT_TO_EMAIL || "kontakt@calcupdf.com").trim();
  const rawFromEmail = process.env.CONTACT_FROM_EMAIL?.trim() || "";
  const isProd = process.env.NODE_ENV === "production";
  const fromEmail =
    rawFromEmail || (isProd ? "" : "onboarding@resend.dev");
  const fromEmailValid = Boolean(fromEmail && isValidEmail(fromEmail));
  const resendConfigured = Boolean(resendKey && fromEmailValid);
  const tgToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const tgChatId = process.env.TELEGRAM_CHAT_ID?.trim();
  const tgConfigured = Boolean(
    tgToken && tgChatId && isValidTelegramBotToken(tgToken) && isValidTelegramChatId(tgChatId)
  );

  let deliveredTelegram = false;
  let deliveredEmail = false;

  if (tgConfigured && tgToken && tgChatId) {
    try {
      const tgText = [
        `📩 CalcuPDF - Nowa wiadomość (${topic})`,
        `👤 Od: ${name}`,
        `📧 E-mail: ${email}`,
        `🆔 ID: ${requestId}`,
        "",
        message,
      ].join("\n");

      const tgRes = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: tgChatId,
          text: tgText.slice(0, 4000),
          disable_web_page_preview: true,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });

      if (tgRes.ok) {
        deliveredTelegram = true;
      } else {
        logApiEvent("error", "/api/contact", requestId, "Telegram send failed", {
          status: tgRes.status,
        });
      }
      await tgRes.body?.cancel().catch(() => {});
    } catch {
      logApiEvent("error", "/api/contact", requestId, "Telegram request timed out");
    }
  } else if (tgToken || tgChatId) {
    logApiEvent("error", "/api/contact", requestId, "Invalid Telegram env format");
  }

  if (resendKey && !fromEmailValid) {
    logApiEvent(
      "error",
      "/api/contact",
      requestId,
      "CONTACT_FROM_EMAIL missing or invalid in production - Resend send blocked (fail-closed)"
    );
  }

  if (resendConfigured && resendKey) {
    try {
      const mailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `contact-${requestId}`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          reply_to: email,
          subject: `[CalcuPDF / ${topic}] ${name}`,
          text: `Temat: ${topic}\nNadawca: ${name} <${email}>\nID: ${requestId}\n\n${message}`,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });

      if (mailRes.ok) {
        deliveredEmail = true;
      } else {
        logApiEvent("error", "/api/contact", requestId, "Resend send failed", {
          status: mailRes.status,
        });
      }
      await mailRes.body?.cancel().catch(() => {});
    } catch {
      logApiEvent("error", "/api/contact", requestId, "Resend request timed out");
    }
  }

  if (deliveredTelegram || deliveredEmail) {
    return NextResponse.json(
      {
        ok: true,
        delivered: true,
        channels: { telegram: deliveredTelegram, email: deliveredEmail },
        requestId,
      },
      { status: 200, headers }
    );
  }

  if (resendConfigured || tgConfigured) {
    return NextResponse.json(
      {
        error:
          lang === "en"
            ? "Could not deliver message right now. Please email kontakt@calcupdf.com directly."
            : "Nie udało się wysłać wiadomości. Napisz bezpośrednio na kontakt@calcupdf.com.",
        requestId,
      },
      { status: 502, headers }
    );
  }

  logApiEvent(
    "warn",
    "/api/contact",
    requestId,
    "Contact submission not delivered (RESEND_API_KEY and TELEGRAM_BOT_TOKEN missing)",
    {
      topic,
      messageLength: message.length,
    }
  );

  return NextResponse.json(
    {
      ok: false,
      delivered: false,
      requestId,
      error:
        lang === "en"
          ? "Web form mail relay is not active right now. To make sure your request (including GDPR or DSA notices) reaches us, please email kontakt@calcupdf.com directly."
          : "Wysyłka przez formularz nie jest obecnie aktywna w tym środowisku. Aby Twoje zgłoszenie (w tym RODO lub DSA) na pewno do nas dotarło, napisz bezpośrednio na kontakt@calcupdf.com.",
    },
    { status: 503, headers }
  );
}

export function GET() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}

export function PUT() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}

export function PATCH() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}

export function DELETE() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}
