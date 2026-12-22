import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getClientIp,
  isValidEmail,
  logApiEvent,
  rateLimitHeaders,
  readBoundedJson,
  sanitizeMultiLine,
  sanitizeSingleLine,
} from "@/lib/apiSecurity";

const CONTACT_LIMIT = 5;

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
  const ip = getClientIp(req);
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

  const parsed = await readBoundedJson<{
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

  const resendKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.CONTACT_TO_EMAIL || "kontakt@calcupdf.com";
  const fromEmail = process.env.CONTACT_FROM_EMAIL || "onboarding@resend.dev";

  if (resendKey) {
    try {
      const mailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          reply_to: email,
          subject: `[CalcuPDF / ${topic}] ${name}`,
          text: `Temat: ${topic}\nNadawca: ${name} <${email}>\nID: ${requestId}\n\n${message}`,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (!mailRes.ok) {
        logApiEvent("error", "/api/contact", requestId, "Resend send failed", {
          status: mailRes.status,
        });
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

      return NextResponse.json({ ok: true, delivered: true, requestId }, { status: 200, headers });
    } catch {
      logApiEvent("error", "/api/contact", requestId, "Resend request timed out");
      return NextResponse.json(
        {
          error:
            lang === "en"
              ? "Mail service timeout. Please email kontakt@calcupdf.com directly."
              : "Przekroczono czas połączenia z serwerem poczty. Napisz na kontakt@calcupdf.com.",
          requestId,
        },
        { status: 504, headers }
      );
    }
  }

  logApiEvent("warn", "/api/contact", requestId, "Contact submission not delivered (RESEND_API_KEY missing)", {
    topic,
    messageLength: message.length,
  });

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
