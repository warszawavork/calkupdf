/**
 * Hardened server-side handler for `/api/telegram-webhook`.
 *
 * Security invariants:
 * - Mandatory FAIL-CLOSED verification of `TELEGRAM_WEBHOOK_SECRET` (HTTP 503 if missing/invalid).
 * - Mandatory constant-time verification of `X-Telegram-Bot-Api-Secret-Token` (HTTP 401 before body read).
 * - POST-only (HTTP 405 for other methods), `Content-Type: application/json` (HTTP 415).
 * - Stream-bounded request body limit (64 KB, HTTP 413) - never trusts `Content-Length` alone.
 * - Strict `TELEGRAM_CHAT_ID` check + sender (`from.id`) check with mandatory `TELEGRAM_ALLOWED_USER_IDS`
 *   in group/supergroup chats (FAIL CLOSED) and bot-sender rejection.
 * - Outbound emails via Resend allowed ONLY when replying to an authentic notification sent by our bot
 *   (`/kontakt` or `email-to-telegram.js`), with validated recipient email, ticket ID, sanitized subject,
 *   escaped HTML body, and isolate-scoped send rate limit.
 * - Durable SQLite-backed idempotency via Cloudflare Durable Object (`TELEGRAM_IDEMPOTENCY`):
 *   FAIL CLOSED (HTTP 503) if durable store is unavailable for email replies; zero RAM Map fallback.
 * - Deterministic HKDF-SHA256 -> HMAC-SHA256 payload fingerprint + Resend `Idempotency-Key`
 *   with 23-hour safe retry window, lease fencing, and `MANUAL_REVIEW` protection.
 * - Pluggable `UpdateIdStore` interface retained for legacy non-email commands (`/start`, `/status`).
 * - Zero secrets, tokens, customer emails, or message bodies written to logs or returned in responses.
 */

import { NextResponse } from "next/server";
import { fetchWithTimeout } from "./cloudflareFetch";
import {
  isValidTelegramBotToken,
  isValidTelegramChatId,
  TRUSTED_PROVIDER_HOSTS,
  validateTrustedHttpsUrl,
} from "./aiProviderGuard";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  logApiEvent,
  rateLimitHeaders,
  sanitizeMultiLine,
} from "./apiSecurity";
import {
  buildCanonicalResendReplyPayload,
  buildResendIdempotencyKey,
  classifyResendHttpResponse,
  computeResendPayloadFingerprint,
  parseValidTelegramUpdateId,
  TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY,
} from "./telegramIdempotency";
import type { DurableTelegramIdempotencyStore } from "./telegramIdempotencyCore";
import {
  escapeHtml,
  isTelegramGroupChat,
  isValidTelegramWebhookSecret,
  parseAllowedTelegramUserIds,
  parseTrustedNotificationReply,
  readStreamBoundedJson,
  TelegramReplySourceMessage,
  timingSafeEqualStrings,
} from "./telegramSecurity";

const ROUTE_NAME = "/api/telegram-webhook";
export const MAX_TELEGRAM_UPDATE_BYTES = 64 * 1024; // 64 KB
const MAX_REPLY_TEXT_CHARS = 4_000;
const WEBHOOK_IP_LIMIT_PER_MIN = 120; // Generous so legitimate Telegram bursts are not dropped
const EMAIL_SEND_LIMIT_PER_10_MIN = 15; // Per-chat outbound Resend reply cap (isolate-scoped)
const EMAIL_WINDOW_MS = 10 * 60_000;
const UPSTREAM_TIMEOUT_MS = 8_000;
const RESEND_API_URL = "https://api.resend.com/emails";

export interface UpdateIdStore {
  has(updateId: number): Promise<boolean> | boolean;
  mark(updateId: number): Promise<void> | void;
}

export interface TelegramWebhookDeps {
  env?: Record<string, string | undefined>;
  nowMs?: number;
  fetchImpl?: typeof fetch;
  /** Durable SQLite-backed idempotency store (REQUIRED for outbound Resend email replies). */
  durableStore?: DurableTelegramIdempotencyStore | null;
  /** Legacy pluggable store retained strictly for non-email commands (`/start`, `/status`). */
  idempotencyStore?: UpdateIdStore;
}

interface TelegramFrom {
  id?: number | string;
  is_bot?: boolean;
}

interface TelegramChat {
  id?: number | string;
  type?: string;
}

interface TelegramMessage {
  message_id?: number;
  chat?: TelegramChat;
  from?: TelegramFrom;
  text?: string;
  reply_to_message?: TelegramReplySourceMessage;
}

interface TelegramUpdate {
  update_id?: unknown;
  message?: TelegramMessage;
}

export function handleTelegramWebhookMethodNotAllowed(): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obsługiwana.", requestId },
    {
      status: 405,
      headers: apiSecurityHeaders(requestId, { Allow: "POST" }),
    }
  );
}

async function sendTelegramReply(
  fetchImpl: typeof fetch,
  token: string,
  chatId: string,
  text: string,
  replyToId?: number
): Promise<void> {
  const urlCheck = validateTrustedHttpsUrl(
    `https://api.telegram.org/bot${token}/sendMessage`,
    TRUSTED_PROVIDER_HOSTS.telegram
  );
  if (!urlCheck.ok) return;

  await fetchWithTimeout(
    urlCheck.url.toString(),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: text.slice(0, 4000),
        reply_to_message_id: typeof replyToId === "number" ? replyToId : undefined,
        disable_web_page_preview: true,
      }),
      timeoutMs: UPSTREAM_TIMEOUT_MS,
    },
    fetchImpl
  ).catch(() => {
    /* non-fatal notification reply error */
  });
}

function buildSafeHtmlReply(plainReply: string): string {
  const escapedBody = escapeHtml(plainReply).replace(/\n/g, "<br />");
  return [
    '<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:14px;line-height:1.6;color:#0f172a;">',
    `<p style="margin:0 0 16px 0;">${escapedBody}</p>`,
    '<hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;" />',
    '<p style="margin:0;font-size:12px;color:#64748b;">CalcuPDF &middot; <a href="https://calcupdf.com" style="color:#0f172a;">https://calcupdf.com</a></p>',
    "</div>",
  ].join("");
}

export async function handleTelegramWebhookPost(
  req: Request,
  deps?: TelegramWebhookDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const baseHeaders = apiSecurityHeaders(requestId);
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const fetchImpl = deps?.fetchImpl ?? fetch;

  // 1. MANDATORY FAIL-CLOSED: TELEGRAM_WEBHOOK_SECRET must be configured and valid BEFORE reading body
  const webhookSecret = env.TELEGRAM_WEBHOOK_SECRET?.trim() || "";
  if (!webhookSecret || !isValidTelegramWebhookSecret(webhookSecret)) {
    logApiEvent("error", ROUTE_NAME, requestId, "Webhook disabled: TELEGRAM_WEBHOOK_SECRET missing or invalid");
    return NextResponse.json(
      { ok: false, error: "Webhook nie jest skonfigurowany.", requestId },
      { status: 503, headers: baseHeaders }
    );
  }

  // 2. Verify X-Telegram-Bot-Api-Secret-Token BEFORE reading body (constant-time comparison)
  const incomingSecret = req.headers.get("x-telegram-bot-api-secret-token");
  if (!incomingSecret || !(await timingSafeEqualStrings(incomingSecret, webhookSecret))) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Rejected request: missing or invalid webhook secret token");
    return NextResponse.json(
      { ok: false, error: "Brak autoryzacji.", requestId },
      { status: 401, headers: baseHeaders }
    );
  }

  // 3. Verify bot token and allowed chat ID are validly configured (FAIL CLOSED)
  const tgToken = env.TELEGRAM_BOT_TOKEN?.trim() || "";
  const allowedChatId = env.TELEGRAM_CHAT_ID?.trim() || "";
  if (!tgToken || !isValidTelegramBotToken(tgToken) || !allowedChatId || !isValidTelegramChatId(allowedChatId)) {
    logApiEvent("error", ROUTE_NAME, requestId, "Webhook disabled: Telegram bot/chat configuration missing");
    return NextResponse.json(
      { ok: false, error: "Konfiguracja bota Telegram jest niekompletna.", requestId },
      { status: 503, headers: baseHeaders }
    );
  }

  // 4. Enforce Content-Type: application/json
  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany nagłówek Content-Type: application/json.", requestId },
      { status: 415, headers: baseHeaders }
    );
  }

  // 5. Generous per-IP rate limit via Cloudflare cf-connecting-ip (isolate-scoped; avoids blocking normal bursts)
  const cfIp = getTrustedCloudflareIp(req);
  const ipRl = checkRateLimit(
    `tg-webhook:ip:${cfIp}`,
    WEBHOOK_IP_LIMIT_PER_MIN,
    60_000,
    nowMs
  );
  const headers = apiSecurityHeaders(
    requestId,
    rateLimitHeaders(ipRl, WEBHOOK_IP_LIMIT_PER_MIN, nowMs)
  );
  if (!ipRl.allowed) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Webhook IP rate limit exceeded");
    return NextResponse.json(
      { ok: false, error: "Zbyt wiele żądań.", requestId },
      { status: 429, headers }
    );
  }

  // 6. Stream-bounded JSON read (64 KB hard cap; does not trust Content-Length alone)
  const parsed = await readStreamBoundedJson<TelegramUpdate>(req, MAX_TELEGRAM_UPDATE_BYTES);
  if (!parsed.ok) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Rejected malformed or oversized webhook body", {
      status: parsed.status,
    });
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers }
    );
  }

  const update = parsed.data;

  // 7. Strictly validate update_id (safe non-negative integer, no silent precision loss)
  const updateIdStr = parseValidTelegramUpdateId(update.update_id);
  const updateId = updateIdStr !== null ? Number(updateIdStr) : null;

  const msg = update.message;
  if (!msg || typeof msg !== "object" || typeof msg.text !== "string" || msg.chat?.id === undefined) {
    return NextResponse.json({ ok: true, ignored: true, requestId }, { status: 200, headers });
  }

  // 8. Strict Chat ID check
  const incomingChatId = String(msg.chat.id);
  if (incomingChatId !== allowedChatId) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Rejected webhook update from unauthorized chat");
    return NextResponse.json(
      { ok: false, error: "Nieuprawniony czat.", requestId },
      { status: 403, headers }
    );
  }

  // 9. Strict Sender verification (especially mandatory for group/supergroup chats -> FAIL CLOSED)
  const sender = msg.from;
  if (!sender || sender.is_bot === true || sender.id === undefined || sender.id === null) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Rejected webhook update with missing or bot sender");
    return NextResponse.json(
      { ok: false, error: "Nieuprawniony nadawca wiadomości.", requestId },
      { status: 403, headers }
    );
  }

  const senderId = String(sender.id);
  const allowedUserIds = parseAllowedTelegramUserIds(env.TELEGRAM_ALLOWED_USER_IDS);
  const isGroup = isTelegramGroupChat(allowedChatId, msg.chat.type);

  if (isGroup) {
    if (allowedUserIds.size === 0) {
      logApiEvent(
        "error",
        ROUTE_NAME,
        requestId,
        "Group chat webhook denied (FAIL CLOSED): TELEGRAM_ALLOWED_USER_IDS not configured"
      );
      return NextResponse.json(
        {
          ok: false,
          error: "Brak konfiguracji listy uprawnionych użytkowników grupy (TELEGRAM_ALLOWED_USER_IDS).",
          requestId,
        },
        { status: 503, headers }
      );
    }
    if (!allowedUserIds.has(senderId)) {
      logApiEvent("warn", ROUTE_NAME, requestId, "Rejected group message from unauthorized sender");
      return NextResponse.json(
        { ok: false, error: "Brak uprawnień nadawcy w grupie.", requestId },
        { status: 403, headers }
      );
    }
  } else {
    // Private 1-on-1 chat: if TELEGRAM_ALLOWED_USER_IDS is set, enforce it; otherwise sender must equal chat owner
    if (allowedUserIds.size > 0) {
      if (!allowedUserIds.has(senderId)) {
        logApiEvent("warn", ROUTE_NAME, requestId, "Rejected private message from unauthorized sender");
        return NextResponse.json(
          { ok: false, error: "Brak uprawnień nadawcy.", requestId },
          { status: 403, headers }
        );
      }
    } else if (senderId !== allowedChatId) {
      logApiEvent("warn", ROUTE_NAME, requestId, "Rejected private message with mismatched sender ID");
      return NextResponse.json(
        { ok: false, error: "Niezgodny identyfikator nadawcy.", requestId },
        { status: 403, headers }
      );
    }
  }

  const resendKey = env.RESEND_API_KEY?.trim() || "";
  const fromEmail = env.CONTACT_FROM_EMAIL?.trim() || "CalcuPDF <kontakt@calcupdf.com>";
  const replyText = sanitizeMultiLine(msg.text, MAX_REPLY_TEXT_CHARS);

  if (!replyText) {
    return NextResponse.json({ ok: true, ignored: true, requestId }, { status: 200, headers });
  }

  // 10. Authorized admin commands (/start, /status)
  if (replyText === "/start" || replyText === "/start@CALCUPDFEMAILBOT") {
    if (updateId !== null && deps?.idempotencyStore && (await deps.idempotencyStore.has(updateId))) {
      return NextResponse.json({ ok: true, duplicate: true, requestId }, { status: 200, headers });
    }
    await sendTelegramReply(
      fetchImpl,
      tgToken,
      allowedChatId,
      "✅ Bot CalcuPDF jest gotowy!\nKliknij „Odpowiedz” (Reply) na powiadomienie bota z e-mailem klienta, aby wysłać odpowiedź z kontakt@calcupdf.com.\nWpisz /status aby sprawdzić stan usług.",
      msg.message_id
    );
    if (updateId !== null && deps?.idempotencyStore) {
      await deps.idempotencyStore.mark(updateId);
    }
    logApiEvent("info", ROUTE_NAME, requestId, "Handled /start command");
    return NextResponse.json({ ok: true, requestId }, { status: 200, headers });
  }

  if (replyText === "/status" || replyText === "/status@CALCUPDFEMAILBOT") {
    if (updateId !== null && deps?.idempotencyStore && (await deps.idempotencyStore.has(updateId))) {
      return NextResponse.json({ ok: true, duplicate: true, requestId }, { status: 200, headers });
    }
    const statusLines = [
      "📊 Status CalcuPDF (calcupdf.com)",
      "• Telegram Webhook: ✅ aktywny (zweryfikowany sekret)",
      `• Trwała idempotencja (DO): ${deps?.durableStore ? "✅ aktywna" : "⚠️ niedostępna"}`,
      `• Resend (poczta): ${resendKey ? "✅ aktywny" : "❌ brak konfiguracji"}`,
      `• Gemini AI (Lisek): ${env.GEMINI_API_KEY?.trim() ? "✅ aktywny" : "⚠️ brak"}`,
      `• Groq AI (Lisek): ${env.GROQ_API_KEY?.trim() ? "✅ aktywny" : "⚠️ brak"}`,
    ].join("\n");
    await sendTelegramReply(fetchImpl, tgToken, allowedChatId, statusLines, msg.message_id);
    if (updateId !== null && deps?.idempotencyStore) {
      await deps.idempotencyStore.mark(updateId);
    }
    logApiEvent("info", ROUTE_NAME, requestId, "Handled /status command");
    return NextResponse.json({ ok: true, requestId }, { status: 200, headers });
  }

  // 11. Strictly verify reply target belongs to an authentic CalcuPDF bot notification
  const expectedBotId = tgToken.split(":")[0];
  const parsedTarget = parseTrustedNotificationReply(msg.reply_to_message, expectedBotId);

  if (!parsedTarget.ok) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Blocked email reply to non-trusted target", {
      code: parsedTarget.code,
    });
    await sendTelegramReply(
      fetchImpl,
      tgToken,
      allowedChatId,
      parsedTarget.userMessage,
      msg.message_id
    );
    return NextResponse.json(
      { ok: false, code: parsedTarget.code, requestId },
      { status: 400, headers }
    );
  }

  // 12. Check Resend configuration before rate-limiting/sending
  if (!resendKey) {
    logApiEvent("error", ROUTE_NAME, requestId, "Resend API key missing for email reply");
    await sendTelegramReply(
      fetchImpl,
      tgToken,
      allowedChatId,
      "⚠️ Usługa wysyłki poczty (Resend) nie jest obecnie skonfigurowana po stronie serwera.",
      msg.message_id
    );
    return NextResponse.json(
      { ok: false, error: "Usługa wysyłki e-mail nie jest skonfigurowana.", requestId },
      { status: 503, headers }
    );
  }

  // 13. Require valid safe integer update_id for idempotent outbound email replies
  if (!updateIdStr) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Rejected email reply with missing or unsafe update_id");
    return NextResponse.json(
      { ok: false, error: "Brak poprawnego identyfikatora aktualizacji Telegram.", requestId },
      { status: 400, headers }
    );
  }

  // 14. MANDATORY FAIL-CLOSED: Durable Object idempotency store MUST be available (no RAM Map fallback)
  const durableStore = deps?.durableStore ?? null;
  if (!durableStore) {
    logApiEvent("error", ROUTE_NAME, requestId, "Email reply blocked (FAIL CLOSED): durable idempotency store unavailable");
    await sendTelegramReply(
      fetchImpl,
      tgToken,
      allowedChatId,
      "⚠️ Trwały rejestr ochrony przed duplikatami jest chwilowo niedostępny. Wiadomość nie została wysłana - Telegram ponowi próbę automatycznie.",
      msg.message_id
    );
    return NextResponse.json(
      { ok: false, error: "Usługa idempotencji jest chwilowo niedostępna.", requestId },
      { status: 503, headers: apiSecurityHeaders(requestId, { "Retry-After": "10" }) }
    );
  }

  // 15. Per-chat outbound email send limit (isolate-scoped protection against accidental loops/cost spikes)
  const mailRl = checkRateLimit(
    `tg-webhook:mail:${allowedChatId}`,
    EMAIL_SEND_LIMIT_PER_10_MIN,
    EMAIL_WINDOW_MS,
    nowMs
  );
  if (!mailRl.allowed) {
    logApiEvent("warn", ROUTE_NAME, requestId, "Outbound email reply rate limit reached");
    await sendTelegramReply(
      fetchImpl,
      tgToken,
      allowedChatId,
      "⚠️ Osiągnięto limit wysyłek odpowiedzi e-mail (15 / 10 min). Spróbuj ponownie za chwilę.",
      msg.message_id
    );
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit wysyłek e-mail.", requestId },
      { status: 429, headers: apiSecurityHeaders(requestId, rateLimitHeaders(mailRl, EMAIL_SEND_LIMIT_PER_10_MIN, nowMs)) }
    );
  }

  // 16. Build deterministic canonical Resend payload, HKDF+HMAC fingerprint, and Idempotency-Key
  const canonicalPayload = buildCanonicalResendReplyPayload({
    from: fromEmail,
    toEmail: parsedTarget.email,
    replyTo: "kontakt@calcupdf.com",
    subject: parsedTarget.subject,
    text: `${replyText}\n\n--\nCalcuPDF · https://calcupdf.com`,
    html: buildSafeHtmlReply(replyText),
  });

  const payloadFingerprint = await computeResendPayloadFingerprint(
    webhookSecret,
    updateIdStr,
    TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY,
    canonicalPayload
  );
  const idempotencyKey = buildResendIdempotencyKey(updateIdStr);

  // 17. Atomic claim in SQLite Durable Object BEFORE any outbound Resend request
  let claimResult;
  try {
    claimResult = await durableStore.claimUpdate({
      updateId: updateIdStr,
      operation: TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY,
      fingerprint: payloadFingerprint,
      nowMs,
    });
  } catch {
    logApiEvent("error", ROUTE_NAME, requestId, "Durable idempotency claim failed (FAIL CLOSED)");
    return NextResponse.json(
      { ok: false, error: "Usługa idempotencji jest chwilowo niedostępna.", requestId },
      { status: 503, headers: apiSecurityHeaders(requestId, { "Retry-After": "10" }) }
    );
  }

  if (claimResult.outcome === "INVALID_INPUT") {
    return NextResponse.json(
      { ok: false, error: "Nieprawidłowe dane aktualizacji.", requestId },
      { status: 400, headers }
    );
  }

  if (claimResult.outcome === "DUPLICATE_ACCEPTED") {
    logApiEvent("info", ROUTE_NAME, requestId, "Skipped duplicate accepted email reply");
    return NextResponse.json(
      { ok: true, duplicate: true, status: "RESEND_ACCEPTED", requestId },
      { status: 200, headers }
    );
  }

  if (claimResult.outcome === "IN_PROGRESS") {
    logApiEvent("info", ROUTE_NAME, requestId, "Email reply already in progress (active lease)");
    return NextResponse.json(
      { ok: false, status: "IN_PROGRESS", retryable: true, requestId },
      { status: 503, headers: apiSecurityHeaders(requestId, { "Retry-After": "5" }) }
    );
  }

  if (claimResult.outcome === "FAILED_PERMANENT") {
    logApiEvent("info", ROUTE_NAME, requestId, "Skipped previously permanently failed email reply");
    return NextResponse.json(
      { ok: false, duplicate: true, status: "FAILED_PERMANENT", requestId },
      { status: 200, headers }
    );
  }

  if (claimResult.outcome === "MANUAL_REVIEW") {
    logApiEvent("warn", ROUTE_NAME, requestId, "Blocked email reply requiring manual review", {
      reason: claimResult.reason,
    });
    const reviewMsg =
      claimResult.reason === "FINGERPRINT_MISMATCH"
        ? "⛔ Wykryto rozbieżność treści dla tego samego zgłoszenia Telegram. Automatyczna wysyłka została zablokowana (MANUAL_REVIEW)."
        : claimResult.reason === "RETRY_WINDOW_EXPIRED"
          ? "⚠️ Minęło bezpieczne 23-godzinne okno automatycznych ponowień. Aby uniknąć duplikatu, sprawdź status wysyłki ręcznie (MANUAL_REVIEW)."
          : "⚠️ Ta odpowiedź wymaga ręcznej weryfikacji przed ponowną wysyłką (MANUAL_REVIEW).";
    await sendTelegramReply(fetchImpl, tgToken, allowedChatId, reviewMsg, msg.message_id);
    return NextResponse.json(
      { ok: false, status: "MANUAL_REVIEW", requestId },
      { status: 200, headers }
    );
  }

  // 18. Send email via Resend OUTSIDE any SQLite transaction using deterministic Idempotency-Key
  const expectedAttempt = claimResult.attemptCount;
  try {
    const res = await fetchWithTimeout(
      RESEND_API_URL,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(canonicalPayload),
        timeoutMs: UPSTREAM_TIMEOUT_MS,
      },
      fetchImpl
    );

    let parsedBody: unknown = null;
    try {
      const rawBodyText = await res.text();
      if (rawBodyText && rawBodyText.length <= 16_384) {
        parsedBody = JSON.parse(rawBodyText);
      }
    } catch {
      parsedBody = null;
    }

    const classification = classifyResendHttpResponse(
      res.status,
      parsedBody,
      res.headers.get("retry-after")
    );

    if (classification.kind === "RESEND_ACCEPTED") {
      try {
        const persisted = await durableStore.recordResendAccepted({
          updateId: updateIdStr,
          fingerprint: payloadFingerprint,
          messageId: classification.messageId,
          nowMs,
        });
        if (!persisted.ok) {
          logApiEvent("error", ROUTE_NAME, requestId, "Failed to persist RESEND_ACCEPTED state", {
            reason: persisted.reason ?? "unknown",
          });
          return NextResponse.json(
            { ok: false, error: "Błąd zapisu potwierdzenia wysyłki.", requestId },
            { status: 503, headers: apiSecurityHeaders(requestId, { "Retry-After": "5" }) }
          );
        }
      } catch {
        logApiEvent("error", ROUTE_NAME, requestId, "Durable store error while persisting RESEND_ACCEPTED");
        return NextResponse.json(
          { ok: false, error: "Błąd zapisu potwierdzenia wysyłki.", requestId },
          { status: 503, headers: apiSecurityHeaders(requestId, { "Retry-After": "5" }) }
        );
      }

      logApiEvent("info", ROUTE_NAME, requestId, "Email reply accepted by Resend", {
        sourceType: parsedTarget.sourceType,
        attempt: expectedAttempt,
      });

      await sendTelegramReply(
        fetchImpl,
        tgToken,
        allowedChatId,
        `✅ Wysłano odpowiedź z kontakt@calcupdf.com (temat: ${parsedTarget.subject}).`,
        msg.message_id
      );
      return NextResponse.json(
        { ok: true, delivered: true, status: "RESEND_ACCEPTED", requestId },
        { status: 200, headers }
      );
    }

    if (classification.kind === "MANUAL_REVIEW") {
      await durableStore
        .recordResendOutcome({
          updateId: updateIdStr,
          fingerprint: payloadFingerprint,
          expectedAttempt,
          nextStatus: "MANUAL_REVIEW",
          nowMs,
        })
        .catch(() => {});
      logApiEvent("warn", ROUTE_NAME, requestId, "Resend returned conflict requiring manual review", {
        status: res.status,
        reason: classification.reason,
      });
      await sendTelegramReply(
        fetchImpl,
        tgToken,
        allowedChatId,
        "⚠️ Dostawca poczty zgłosił konflikt klucza idempotencji (HTTP 409). Ponowna automatyczna wysyłka została wstrzymana (MANUAL_REVIEW).",
        msg.message_id
      );
      return NextResponse.json(
        { ok: false, status: "MANUAL_REVIEW", requestId },
        { status: 200, headers }
      );
    }

    if (classification.kind === "FAILED_PERMANENT") {
      await durableStore
        .recordResendOutcome({
          updateId: updateIdStr,
          fingerprint: payloadFingerprint,
          expectedAttempt,
          nextStatus: "FAILED_PERMANENT",
          nowMs,
        })
        .catch(() => {});
      logApiEvent("error", ROUTE_NAME, requestId, "Resend rejected email permanently", {
        status: res.status,
        sourceType: parsedTarget.sourceType,
      });
      await sendTelegramReply(
        fetchImpl,
        tgToken,
        allowedChatId,
        `❌ Nie udało się wysłać odpowiedzi e-mail (błąd trwały HTTP ${res.status}).`,
        msg.message_id
      );
      return NextResponse.json(
        { ok: false, status: "FAILED_PERMANENT", error: "Błąd dostawcy poczty podczas wysyłki.", requestId },
        { status: 200, headers }
      );
    }

    // RETRYABLE_UNCERTAIN (409 concurrent, 429, 5xx)
    const outcomeRes = await durableStore
      .recordResendOutcome({
        updateId: updateIdStr,
        fingerprint: payloadFingerprint,
        expectedAttempt,
        nextStatus: "RETRYABLE_UNCERTAIN",
        nowMs,
      })
      .catch(() => ({ ok: false as const, status: undefined }));

    if (outcomeRes.ok && outcomeRes.status === "MANUAL_REVIEW") {
      return NextResponse.json(
        { ok: false, status: "MANUAL_REVIEW", requestId },
        { status: 200, headers }
      );
    }

    logApiEvent("warn", ROUTE_NAME, requestId, "Resend returned retryable uncertain response", {
      status: res.status,
      reason: classification.reason,
      attempt: expectedAttempt,
    });
    const retryHeaders = classification.retryAfterSec
      ? apiSecurityHeaders(requestId, { "Retry-After": String(classification.retryAfterSec) })
      : headers;
    return NextResponse.json(
      { ok: false, status: "RETRYABLE_UNCERTAIN", retryable: true, requestId },
      { status: 503, headers: retryHeaders }
    );
  } catch {
    const outcomeRes = await durableStore
      .recordResendOutcome({
        updateId: updateIdStr,
        fingerprint: payloadFingerprint,
        expectedAttempt,
        nextStatus: "RETRYABLE_UNCERTAIN",
        nowMs,
      })
      .catch(() => ({ ok: false as const, status: undefined }));

    if (outcomeRes.ok && outcomeRes.status === "MANUAL_REVIEW") {
      return NextResponse.json(
        { ok: false, status: "MANUAL_REVIEW", requestId },
        { status: 200, headers }
      );
    }

    logApiEvent("error", ROUTE_NAME, requestId, "Resend connection failed or timed out (marked RETRYABLE_UNCERTAIN)", {
      attempt: expectedAttempt,
    });
    return NextResponse.json(
      { ok: false, status: "RETRYABLE_UNCERTAIN", retryable: true, requestId },
      { status: 503, headers: apiSecurityHeaders(requestId, { "Retry-After": "10" }) }
    );
  }
}
