import test from "node:test";
import assert from "node:assert/strict";
import {
  handleTelegramWebhookMethodNotAllowed,
  handleTelegramWebhookPost,
  MAX_TELEGRAM_UPDATE_BYTES,
} from "@/lib/telegramWebhookHandler";
import {
  escapeHtml,
  isValidTelegramWebhookSecret,
  timingSafeEqualStrings,
} from "@/lib/telegramSecurity";
import { resetRateLimitBucketsForTest } from "@/lib/apiSecurity";

const BOT_ID = 123456789;
const BOT_TOKEN = `${BOT_ID}:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQRRSST`;
const PRIVATE_CHAT_ID = "512345678";
const GROUP_CHAT_ID = "-1001987654321";
const ALLOWED_ADMIN_UID = 512345678;
const OTHER_USER_UID = 999888777;
const WEBHOOK_SECRET = "WhSec_CalcuPDF_Test_998877665544332211";
const RESEND_SECRET = "re_SUPER_SECRET_RESEND_KEY_999888";
const NOW_MS = 1_750_000_000_000;

const PRIVATE_ENV: Record<string, string | undefined> = {
  TELEGRAM_BOT_TOKEN: BOT_TOKEN,
  TELEGRAM_CHAT_ID: PRIVATE_CHAT_ID,
  TELEGRAM_WEBHOOK_SECRET: WEBHOOK_SECRET,
  RESEND_API_KEY: RESEND_SECRET,
  CONTACT_FROM_EMAIL: "CalcuPDF <kontakt@calcupdf.com>",
};

const GROUP_ENV: Record<string, string | undefined> = {
  ...PRIVATE_ENV,
  TELEGRAM_CHAT_ID: GROUP_CHAT_ID,
  TELEGRAM_ALLOWED_USER_IDS: String(ALLOWED_ADMIN_UID),
};

function makeWebhookReq(
  body: unknown,
  headers: Record<string, string> = {},
  method = "POST"
): Request {
  return new Request("https://calcupdf.com/api/telegram-webhook", {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Bot-Api-Secret-Token": WEBHOOK_SECRET,
      "cf-connecting-ip": "149.154.167.200",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function makeContactReplyUpdate(overrides: Record<string, unknown> = {}) {
  return {
    update_id: 700001,
    message: {
      message_id: 42,
      chat: { id: Number(PRIVATE_CHAT_ID), type: "private" },
      from: { id: ALLOWED_ADMIN_UID, is_bot: false },
      text: "Dzień dobry, <script>alert(1)</script> dziękujemy za wiadomość!",
      reply_to_message: {
        from: { id: BOT_ID, is_bot: true },
        text: [
          "📩 CalcuPDF — Nowa wiadomość (bug)",
          "👤 Od: Jan Kowalski",
          "📧 E-mail: jan.kowalski@firma-klienta.pl",
          "🆔 ID: req-abc12345",
          "",
          "Proszę o pomoc z ofertą. Mój kolega: inny@attacker.com",
        ].join("\n"),
      },
      ...overrides,
    },
  };
}

function makeIncomingEmailReplyUpdate(chatId: number, chatType: "private" | "supergroup") {
  return {
    update_id: 700002,
    message: {
      message_id: 55,
      chat: { id: chatId, type: chatType },
      from: { id: ALLOWED_ADMIN_UID, is_bot: false },
      text: "Potwierdzam otrzymanie wiadomości, wracam dziś z wyceną.",
      reply_to_message: {
        from: { id: BOT_ID, is_bot: true },
        text: [
          "📥 Nowy e-mail na kontakt@calcupdf.com",
          "📧 E-mail: anna.nowak@klient-b2b.pl",
          "📌 Temat: Zapytanie o fakturę VAT",
          "",
          "Treść wiadomości od klienta.",
          "",
          "↩️ Kliknij Odpowiedz (Reply) na tę wiadomość, aby odpisać z kontakt@calcupdf.com",
        ].join("\n"),
      },
    },
  };
}

test("1. Missing TELEGRAM_WEBHOOK_SECRET fails closed with 503 and executes zero side effects", async () => {
  resetRateLimitBucketsForTest();
  let fetchCalls = 0;
  const req = makeWebhookReq(makeContactReplyUpdate());

  const res = await handleTelegramWebhookPost(req, {
    env: { ...PRIVATE_ENV, TELEGRAM_WEBHOOK_SECRET: "" },
    nowMs: NOW_MS,
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
  });

  assert.equal(res.status, 503);
  assert.equal(fetchCalls, 0);

  // Invalid characters in secret (Telegram allows only A-Z a-z 0-9 _ -) also fail closed with 503
  assert.equal(isValidTelegramWebhookSecret("bad secret!@#"), false);
  const badSecretRes = await handleTelegramWebhookPost(makeWebhookReq(makeContactReplyUpdate()), {
    env: { ...PRIVATE_ENV, TELEGRAM_WEBHOOK_SECRET: "invalid secret!" },
    nowMs: NOW_MS,
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
  });
  assert.equal(badSecretRes.status, 503);
  assert.equal(fetchCalls, 0);
});

test("2 & 16. Missing secret token header is rejected with 401 and zero side effects", async () => {
  resetRateLimitBucketsForTest();
  let fetchCalls = 0;
  const req = new Request("https://calcupdf.com/api/telegram-webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "cf-connecting-ip": "149.154.167.201",
    },
    body: JSON.stringify(makeContactReplyUpdate()),
  });

  const res = await handleTelegramWebhookPost(req, {
    env: PRIVATE_ENV,
    nowMs: NOW_MS,
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
  });

  assert.equal(res.status, 401);
  assert.equal(fetchCalls, 0);
});

test("3 & 16. Wrong secret token header is rejected with 401 (constant-time comparison, zero side effects)", async () => {
  resetRateLimitBucketsForTest();
  assert.equal(await timingSafeEqualStrings("abc_123", "abc_123"), true);
  assert.equal(await timingSafeEqualStrings("abc_123", "abc_124"), false);
  assert.equal(await timingSafeEqualStrings("short", "much_longer_secret"), false);

  let fetchCalls = 0;
  const req = makeWebhookReq(makeContactReplyUpdate(), {
    "X-Telegram-Bot-Api-Secret-Token": "WrongSecret_0000",
  });

  const res = await handleTelegramWebhookPost(req, {
    env: PRIVATE_ENV,
    nowMs: NOW_MS,
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
  });

  assert.equal(res.status, 401);
  assert.equal(fetchCalls, 0);
});

test("4. Valid secret token passes authentication and handles /status command cleanly", async () => {
  resetRateLimitBucketsForTest();
  const calls: Array<{ url: string; body: string }> = [];
  const req = makeWebhookReq({
    update_id: 700010,
    message: {
      message_id: 10,
      chat: { id: Number(PRIVATE_CHAT_ID), type: "private" },
      from: { id: ALLOWED_ADMIN_UID, is_bot: false },
      text: "/status",
    },
  });

  const res = await handleTelegramWebhookPost(req, {
    env: PRIVATE_ENV,
    nowMs: NOW_MS,
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), body: String(init?.body || "") });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });

  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.includes("/sendMessage"));
  assert.equal(calls[0].body.includes(WEBHOOK_SECRET), false);
  assert.equal(calls[0].body.includes(RESEND_SECRET), false);
});

test("5. Unauthorized chat ID is rejected with 403 and zero outbound calls", async () => {
  resetRateLimitBucketsForTest();
  let fetchCalls = 0;
  const req = makeWebhookReq(
    makeContactReplyUpdate({
      chat: { id: 999000111, type: "private" },
    })
  );

  const res = await handleTelegramWebhookPost(req, {
    env: PRIVATE_ENV,
    nowMs: NOW_MS,
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
  });

  assert.equal(res.status, 403);
  assert.equal(fetchCalls, 0);
});

test("6. Unauthorized sender in group chat is rejected (403); group without TELEGRAM_ALLOWED_USER_IDS fails closed (503)", async () => {
  resetRateLimitBucketsForTest();
  let fetchCalls = 0;

  // Group chat without TELEGRAM_ALLOWED_USER_IDS -> FAIL CLOSED 503
  const noAllowlistRes = await handleTelegramWebhookPost(
    makeWebhookReq(makeIncomingEmailReplyUpdate(Number(GROUP_CHAT_ID), "supergroup")),
    {
      env: { ...PRIVATE_ENV, TELEGRAM_CHAT_ID: GROUP_CHAT_ID, TELEGRAM_ALLOWED_USER_IDS: "" },
      nowMs: NOW_MS,
      fetchImpl: async () => {
        fetchCalls++;
        return new Response("{}", { status: 200 });
      },
    }
  );
  assert.equal(noAllowlistRes.status, 503);
  assert.equal(fetchCalls, 0);

  // Group chat with unauthorized group member -> 403
  const groupUpdate = makeIncomingEmailReplyUpdate(Number(GROUP_CHAT_ID), "supergroup");
  groupUpdate.message.from = { id: OTHER_USER_UID, is_bot: false };
  const unauthMemberRes = await handleTelegramWebhookPost(makeWebhookReq(groupUpdate), {
    env: GROUP_ENV,
    nowMs: NOW_MS,
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
  });
  assert.equal(unauthMemberRes.status, 403);
  assert.equal(fetchCalls, 0);

  // Bot sender -> 403
  const botUpdate = makeIncomingEmailReplyUpdate(Number(GROUP_CHAT_ID), "supergroup");
  botUpdate.message.from = { id: ALLOWED_ADMIN_UID, is_bot: true };
  const botRes = await handleTelegramWebhookPost(makeWebhookReq(botUpdate), {
    env: GROUP_ENV,
    nowMs: NOW_MS,
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
  });
  assert.equal(botRes.status, 403);
  assert.equal(fetchCalls, 0);
});

test("7. Unsupported HTTP method returns 405 with Allow: POST", () => {
  const res = handleTelegramWebhookMethodNotAllowed();
  assert.equal(res.status, 405);
  assert.equal(res.headers.get("allow"), "POST");
});

test("8. Invalid Content-Type returns 415", async () => {
  resetRateLimitBucketsForTest();
  const req = makeWebhookReq(makeContactReplyUpdate(), {
    "Content-Type": "text/plain",
  });
  const res = await handleTelegramWebhookPost(req, { env: PRIVATE_ENV, nowMs: NOW_MS });
  assert.equal(res.status, 415);
});

test("9. Oversized request body (>64 KB) is rejected with 413 even when Content-Length is spoofed/absent (stream check)", async () => {
  resetRateLimitBucketsForTest();
  const oversizedText = "A".repeat(MAX_TELEGRAM_UPDATE_BYTES + 2048);
  const payloadBytes = new TextEncoder().encode(
    JSON.stringify({ update_id: 1, message: { text: oversizedText } })
  );

  // Create a ReadableStream without a Content-Length header to verify real stream byte counting
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const chunkSize = 8192;
      for (let i = 0; i < payloadBytes.byteLength; i += chunkSize) {
        controller.enqueue(payloadBytes.slice(i, i + chunkSize));
      }
      controller.close();
    },
  });

  const req = new Request("https://calcupdf.com/api/telegram-webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Bot-Api-Secret-Token": WEBHOOK_SECRET,
      "cf-connecting-ip": "149.154.167.202",
    },
    body: stream,
    // @ts-expect-error Node fetch requires duplex for stream Request bodies
    duplex: "half",
  });

  const res = await handleTelegramWebhookPost(req, { env: PRIVATE_ENV, nowMs: NOW_MS });
  assert.equal(res.status, 413);
});

test("10. Malformed JSON body returns 400", async () => {
  resetRateLimitBucketsForTest();
  const req = makeWebhookReq("{invalid json");
  const res = await handleTelegramWebhookPost(req, { env: PRIVATE_ENV, nowMs: NOW_MS });
  assert.equal(res.status, 400);
});

test("11. Missing RESEND_API_KEY returns safe 503 error without leaking any secrets", async () => {
  resetRateLimitBucketsForTest();
  const tgCalls: string[] = [];
  const req = makeWebhookReq(makeContactReplyUpdate());

  const res = await handleTelegramWebhookPost(req, {
    env: { ...PRIVATE_ENV, RESEND_API_KEY: "" },
    nowMs: NOW_MS,
    fetchImpl: async (url, init) => {
      const u = String(url);
      assert.equal(u.includes("api.resend.com"), false);
      tgCalls.push(String(init?.body || ""));
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });

  assert.equal(res.status, 503);
  const body = await res.text();
  assert.equal(body.includes(BOT_TOKEN), false);
  assert.equal(body.includes(WEBHOOK_SECRET), false);
  assert.equal(tgCalls.length, 1);
});

test("12. Invalid or forbidden recipient email in notification is rejected (zero Resend calls)", async () => {
  resetRateLimitBucketsForTest();
  let resendCalls = 0;

  const badEmails = [
    "not-an-email",
    "kontakt@calcupdf.com", // self-loop blocked
    "admin@localhost",
    "user@internal.local",
  ];

  for (const badEmail of badEmails) {
    const update = makeContactReplyUpdate({
      reply_to_message: {
        from: { id: BOT_ID, is_bot: true },
        text: [
          "📩 CalcuPDF — Nowa wiadomość (bug)",
          "👤 Od: Test",
          `📧 E-mail: ${badEmail}`,
          "🆔 ID: req-abc12345",
          "",
          "Wiadomość",
        ].join("\n"),
      },
    });
    const res = await handleTelegramWebhookPost(makeWebhookReq(update), {
      env: PRIVATE_ENV,
      nowMs: NOW_MS,
      fetchImpl: async (url) => {
        if (String(url).includes("api.resend.com")) resendCalls++;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    });
    assert.equal(res.status, 400);
  }
  assert.equal(resendCalls, 0);
});

test("13. Attempting to send email to an arbitrary address (non-bot reply or body-injected email) is blocked", async () => {
  resetRateLimitBucketsForTest();
  let resendCalls = 0;

  // Case A: Replying to a regular user message containing an arbitrary email address
  const nonBotReply = makeContactReplyUpdate({
    reply_to_message: {
      from: { id: ALLOWED_ADMIN_UID, is_bot: false },
      text: [
        "📩 CalcuPDF — Nowa wiadomość (bug)",
        "📧 E-mail: victim@target-company.com",
        "🆔 ID: req-forged99",
      ].join("\n"),
    },
  });
  const resA = await handleTelegramWebhookPost(makeWebhookReq(nonBotReply), {
    env: PRIVATE_ENV,
    nowMs: NOW_MS,
    fetchImpl: async (url) => {
      if (String(url).includes("api.resend.com")) resendCalls++;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.equal(resA.status, 400);

  // Case B: Replying to an unrecognized bot message (e.g. /status output or random text)
  const nonNotificationReply = makeContactReplyUpdate({
    reply_to_message: {
      from: { id: BOT_ID, is_bot: true },
      text: "Wyślij proszę ofertę na victim@target-company.com",
    },
  });
  const resB = await handleTelegramWebhookPost(makeWebhookReq(nonNotificationReply), {
    env: PRIVATE_ENV,
    nowMs: NOW_MS,
    fetchImpl: async (url) => {
      if (String(url).includes("api.resend.com")) resendCalls++;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.equal(resB.status, 400);

  // Case C: Invalid ticket ID format in contact notification
  const badTicketReply = makeContactReplyUpdate({
    reply_to_message: {
      from: { id: BOT_ID, is_bot: true },
      text: [
        "📩 CalcuPDF — Nowa wiadomość (bug)",
        "📧 E-mail: jan@firma.pl",
        "🆔 ID: ../../evil<script>",
      ].join("\n"),
    },
  });
  const resC = await handleTelegramWebhookPost(makeWebhookReq(badTicketReply), {
    env: PRIVATE_ENV,
    nowMs: NOW_MS,
    fetchImpl: async (url) => {
      if (String(url).includes("api.resend.com")) resendCalls++;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.equal(resC.status, 400);

  assert.equal(resendCalls, 0);
});

test("14. Duplicate update_id is deduplicated when durable store is connected (no duplicate Resend email)", async () => {
  resetRateLimitBucketsForTest();
  // @ts-expect-error @types/node 20 does not include node:sqlite declarations (available at runtime on Node 22+)
  const { DatabaseSync } = await import("node:sqlite");
  const { TelegramIdempotencyCore } = await import("@/lib/telegramIdempotencyCore");
  const db = new DatabaseSync(":memory:");
  try {
    const core = new TelegramIdempotencyCore({
      exec: (q, ...args) => {
        const rows = db.prepare(q).all(...(args as Array<string | number | null>)) as Record<string, unknown>[];
        return { toArray: () => rows };
      },
    });
    core.ensureSchema();
    const durableStore = {
      claimUpdate: async (input: Parameters<typeof core.claimUpdate>[0]) => core.claimUpdate(input),
      recordResendAccepted: async (input: Parameters<typeof core.recordResendAccepted>[0]) =>
        core.recordResendAccepted(input),
      recordResendOutcome: async (input: Parameters<typeof core.recordResendOutcome>[0]) =>
        core.recordResendOutcome(input),
      getDiagnostics: async () => core.getDiagnostics(),
    };

    let resendCalls = 0;
    const mockFetch: typeof fetch = async (url) => {
      if (String(url).includes("api.resend.com")) resendCalls++;
      return new Response(JSON.stringify({ id: "email_123" }), { status: 200 });
    };

    const first = await handleTelegramWebhookPost(makeWebhookReq(makeContactReplyUpdate()), {
      env: PRIVATE_ENV,
      nowMs: NOW_MS,
      fetchImpl: mockFetch,
      durableStore,
    });
    assert.equal(first.status, 200);
    assert.equal(resendCalls, 1);

    const duplicate = await handleTelegramWebhookPost(makeWebhookReq(makeContactReplyUpdate()), {
      env: PRIVATE_ENV,
      nowMs: NOW_MS,
      fetchImpl: mockFetch,
      durableStore,
    });
    assert.equal(duplicate.status, 200);
    const dupJson = (await duplicate.json()) as { duplicate?: boolean };
    assert.equal(dupJson.duplicate, true);
    assert.equal(resendCalls, 1);
  } finally {
    db.close();
  }
});

test("15. Valid customer reply (contact form & group email) sends escaped HTML via Resend and leaks zero PII/secrets to logs or response", async () => {
  resetRateLimitBucketsForTest();
  // @ts-expect-error @types/node 20 does not include node:sqlite declarations (available at runtime on Node 22+)
  const { DatabaseSync } = await import("node:sqlite");
  const { TelegramIdempotencyCore } = await import("@/lib/telegramIdempotencyCore");
  const db = new DatabaseSync(":memory:");
  const core = new TelegramIdempotencyCore({
    exec: (q, ...args) => {
      const rows = db.prepare(q).all(...(args as Array<string | number | null>)) as Record<string, unknown>[];
      return { toArray: () => rows };
    },
  });
  core.ensureSchema();
  const durableStore = {
    claimUpdate: async (input: Parameters<typeof core.claimUpdate>[0]) => core.claimUpdate(input),
    recordResendAccepted: async (input: Parameters<typeof core.recordResendAccepted>[0]) =>
      core.recordResendAccepted(input),
    recordResendOutcome: async (input: Parameters<typeof core.recordResendOutcome>[0]) =>
      core.recordResendOutcome(input),
    getDiagnostics: async () => core.getDiagnostics(),
  };

  const capturedLogs: string[] = [];
  const origInfo = console.info;
  const origWarn = console.warn;
  const origError = console.error;
  console.info = (...a: unknown[]) => capturedLogs.push(a.map(String).join(" "));
  console.warn = (...a: unknown[]) => capturedLogs.push(a.map(String).join(" "));
  console.error = (...a: unknown[]) => capturedLogs.push(a.map(String).join(" "));

  try {
    let sentResendPayload: Record<string, unknown> | null = null;
    let resendRedirectMode: RequestRedirect | undefined;
    let resendIdempotencyHeader: string | null = null;

    const res = await handleTelegramWebhookPost(makeWebhookReq(makeContactReplyUpdate()), {
      env: PRIVATE_ENV,
      nowMs: NOW_MS,
      durableStore,
      fetchImpl: async (url, init) => {
        if (String(url) === "https://api.resend.com/emails") {
          resendRedirectMode = init?.redirect;
          resendIdempotencyHeader = new Headers(init?.headers).get("idempotency-key");
          sentResendPayload = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
          return new Response(JSON.stringify({ id: "em_ok_1" }), { status: 200 });
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    });

    assert.equal(res.status, 200);
    assert.equal(resendRedirectMode, "follow");
    assert.equal(resendIdempotencyHeader, "calcupdf:telegram-reply:v1:700001");
    assert.ok(sentResendPayload);
    const payload = sentResendPayload as Record<string, unknown>;
    // Must send ONLY to header email, NOT email inside customer body
    assert.deepEqual(payload.to, ["jan.kowalski@firma-klienta.pl"]);
    assert.equal(payload.subject, "Re: Zgłoszenie CalcuPDF [req-abc12345]");
    // HTML must be escaped against injection
    assert.equal(escapeHtml("<b>&\"'</b>"), "&lt;b&gt;&amp;&quot;&#39;&lt;/b&gt;");
    assert.ok(String(payload.html).includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
    assert.equal(String(payload.html).includes("<script>"), false);

    // HTTP response must NOT expose customer email or secrets
    const rawRes = await res.text();
    assert.equal(rawRes.includes("jan.kowalski@firma-klienta.pl"), false);
    assert.equal(rawRes.includes(WEBHOOK_SECRET), false);
    assert.equal(rawRes.includes(RESEND_SECRET), false);

    // Authorized group admin replying to email-to-telegram notification also succeeds
    let groupResendTo: unknown = null;
    const groupRes = await handleTelegramWebhookPost(
      makeWebhookReq(makeIncomingEmailReplyUpdate(Number(GROUP_CHAT_ID), "supergroup")),
      {
        env: GROUP_ENV,
        nowMs: NOW_MS,
        durableStore,
        fetchImpl: async (url, init) => {
          if (String(url) === "https://api.resend.com/emails") {
            const p = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
            groupResendTo = p.to;
            assert.equal(p.subject, "Re: Zapytanie o fakturę VAT");
          }
          return new Response(JSON.stringify({ id: "em_ok_2" }), { status: 200 });
        },
      }
    );
    assert.equal(groupRes.status, 200);
    assert.deepEqual(groupResendTo, ["anna.nowak@klient-b2b.pl"]);

    // Logs must NEVER contain secrets, customer email, or customer message text
    const allLogs = capturedLogs.join("\n");
    assert.equal(allLogs.includes(BOT_TOKEN), false);
    assert.equal(allLogs.includes(WEBHOOK_SECRET), false);
    assert.equal(allLogs.includes(RESEND_SECRET), false);
    assert.equal(allLogs.includes("jan.kowalski@firma-klienta.pl"), false);
    assert.equal(allLogs.includes("anna.nowak@klient-b2b.pl"), false);
    assert.equal(allLogs.includes("dziękujemy za wiadomość"), false);
  } finally {
    db.close();
    console.info = origInfo;
    console.warn = origWarn;
    console.error = origError;
  }
});
