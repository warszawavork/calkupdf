import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
// @ts-expect-error @types/node 20 does not include node:sqlite declarations (available at runtime on Node 22+)
import { DatabaseSync } from "node:sqlite";
import {
  buildCanonicalResendReplyPayload,
  buildResendIdempotencyKey,
  classifyResendHttpResponse,
  computeResendPayloadFingerprint,
  IDEMPOTENCY_LEASE_MS,
  parseValidTelegramUpdateId,
  RESEND_RETRY_SAFE_WINDOW_MS,
  RETENTION_TERMINAL_MS,
  TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY,
} from "./telegramIdempotency";
import {
  DurableTelegramIdempotencyStore,
  TelegramIdempotencyCore,
} from "./telegramIdempotencyCore";
import { handleTelegramWebhookPost } from "./telegramWebhookHandler";
import { resetRateLimitBucketsForTest } from "./apiSecurity";

const BOT_ID = 123456789;
const BOT_TOKEN = `${BOT_ID}:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQRRSST`;
const PRIVATE_CHAT_ID = "512345678";
const WEBHOOK_SECRET = "WhSec_CalcuPDF_P005_Test_998877665544";
const RESEND_SECRET = "re_TEST_ONLY_SECRET_P005_000111";
const BASE_NOW = 1_760_000_000_000;

const ENV: Record<string, string | undefined> = {
  TELEGRAM_BOT_TOKEN: BOT_TOKEN,
  TELEGRAM_CHAT_ID: PRIVATE_CHAT_ID,
  TELEGRAM_WEBHOOK_SECRET: WEBHOOK_SECRET,
  RESEND_API_KEY: RESEND_SECRET,
  CONTACT_FROM_EMAIL: "CalcuPDF <kontakt@calcupdf.com>",
};

function createSqliteHarness(filePath = ":memory:"): {
  db: DatabaseSync;
  core: TelegramIdempotencyCore;
  store: DurableTelegramIdempotencyStore;
} {
  const db = new DatabaseSync(filePath);
  const core = new TelegramIdempotencyCore(
    {
      exec: (query, ...bindings) => {
        const rows = db
          .prepare(query)
          .all(...(bindings as Array<string | number | null>)) as Record<string, unknown>[];
        return { toArray: () => rows };
      },
    },
    (fn) => {
      db.exec("BEGIN IMMEDIATE");
      try {
        const res = fn();
        db.exec("COMMIT");
        return res;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    }
  );
  core.ensureSchema();

  const store: DurableTelegramIdempotencyStore = {
    claimUpdate: async (input) => core.claimUpdate(input),
    recordResendAccepted: async (input) => core.recordResendAccepted(input),
    recordResendOutcome: async (input) => core.recordResendOutcome(input),
    getDiagnostics: async () => core.getDiagnostics(),
  };

  return { db, core, store };
}

function makeReplyReq(
  updateId: unknown,
  replyText = "Dziękujemy za zgłoszenie, sprawdzamy sprawę.",
  email = "klient@test-firma.pl",
  ip = "149.154.167.10"
): Request {
  return new Request("https://calcupdf.com/api/telegram-webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Bot-Api-Secret-Token": WEBHOOK_SECRET,
      "cf-connecting-ip": ip,
    },
    body: JSON.stringify({
      update_id: updateId,
      message: {
        message_id: 99,
        chat: { id: Number(PRIVATE_CHAT_ID), type: "private" },
        from: { id: Number(PRIVATE_CHAT_ID), is_bot: false },
        text: replyText,
        reply_to_message: {
          from: { id: BOT_ID, is_bot: true },
          text: [
            "📩 CalcuPDF — Nowa wiadomość (bug)",
            "👤 Od: Test",
            `📧 E-mail: ${email}`,
            "🆔 ID: req-p005test",
            "",
            "Wiadomość testowa.",
          ].join("\n"),
        },
      },
    }),
  });
}

test("P0-05 A: update_id validation, key generation, HKDF+HMAC fingerprint determinism & zero PII", async () => {
  assert.equal(parseValidTelegramUpdateId(0), "0");
  assert.equal(parseValidTelegramUpdateId(90012345), "90012345");
  assert.equal(parseValidTelegramUpdateId(-1), null);
  assert.equal(parseValidTelegramUpdateId(12.34), null);
  assert.equal(parseValidTelegramUpdateId("90012345"), null);
  assert.equal(parseValidTelegramUpdateId(Number.MAX_SAFE_INTEGER + 1), null);

  const key = buildResendIdempotencyKey("90012345");
  assert.equal(key, "calcupdf:telegram-reply:v1:90012345");
  assert.ok(key.length <= 256);
  assert.throws(() => buildResendIdempotencyKey("-5"));
  assert.throws(() => buildResendIdempotencyKey("abc"));

  const payload = buildCanonicalResendReplyPayload({
    from: "CalcuPDF <kontakt@calcupdf.com>",
    toEmail: "Klient@Example.PL",
    subject: "Re: Zgłoszenie CalcuPDF [req-1]",
    text: "Treść",
    html: "<p>Treść</p>",
  });
  assert.deepEqual(payload.to, ["klient@example.pl"]);

  const fp1 = await computeResendPayloadFingerprint(
    WEBHOOK_SECRET,
    "101",
    TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY,
    payload
  );
  const fp2 = await computeResendPayloadFingerprint(
    WEBHOOK_SECRET,
    "101",
    TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY,
    payload
  );
  assert.equal(fp1, fp2);
  assert.match(fp1, /^[0-9a-f]{64}$/);
  assert.equal(fp1.includes("klient"), false);

  const differentPayload = { ...payload, text: "Zmieniona treść" };
  const fp3 = await computeResendPayloadFingerprint(
    WEBHOOK_SECRET,
    "101",
    TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY,
    differentPayload
  );
  assert.notEqual(fp1, fp3);

  const fpOtherSecret = await computeResendPayloadFingerprint(
    "Different_Secret_1234567890",
    "101",
    TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY,
    payload
  );
  assert.notEqual(fp1, fpOtherSecret);
});

test("P0-05 A/B: claim state machine, 10 & 50 concurrent identical requests, independent update_ids, invalid inputs", async () => {
  const { db, core } = createSqliteHarness();
  try {
    const fp = "a".repeat(64);
    const fpOther = "b".repeat(64);

    // Invalid inputs rejected
    assert.equal(
      core.claimUpdate({ updateId: "-1", operation: "email_reply", fingerprint: fp, nowMs: BASE_NOW }).outcome,
      "INVALID_INPUT"
    );
    assert.equal(
      core.claimUpdate({
        updateId: "1",
        operation: "unknown_op" as typeof TELEGRAM_IDEMPOTENCY_OPERATION_EMAIL_REPLY,
        fingerprint: fp,
        nowMs: BASE_NOW,
      }).outcome,
      "INVALID_INPUT"
    );
    assert.equal(
      core.claimUpdate({ updateId: "1", operation: "email_reply", fingerprint: "not-hex", nowMs: BASE_NOW }).outcome,
      "INVALID_INPUT"
    );

    // 10 concurrent claims -> exactly 1 CLAIMED, 9 IN_PROGRESS
    const batch10 = await Promise.all(
      Array.from({ length: 10 }, () =>
        Promise.resolve(
          core.claimUpdate({ updateId: "1001", operation: "email_reply", fingerprint: fp, nowMs: BASE_NOW })
        )
      )
    );
    assert.equal(batch10.filter((r) => r.outcome === "CLAIMED").length, 1);
    assert.equal(batch10.filter((r) => r.outcome === "IN_PROGRESS").length, 9);

    // 50 concurrent claims on another update -> exactly 1 CLAIMED, 49 IN_PROGRESS
    const batch50 = await Promise.all(
      Array.from({ length: 50 }, () =>
        Promise.resolve(
          core.claimUpdate({ updateId: "1002", operation: "email_reply", fingerprint: fp, nowMs: BASE_NOW })
        )
      )
    );
    assert.equal(batch50.filter((r) => r.outcome === "CLAIMED").length, 1);
    assert.equal(batch50.filter((r) => r.outcome === "IN_PROGRESS").length, 49);

    // Different update_id runs independently
    const independent = core.claimUpdate({
      updateId: "1003",
      operation: "email_reply",
      fingerprint: fpOther,
      nowMs: BASE_NOW,
    });
    assert.equal(independent.outcome, "CLAIMED");

    // Mark 1001 accepted -> replay returns DUPLICATE_ACCEPTED
    assert.equal(
      core.recordResendAccepted({ updateId: "1001", fingerprint: fp, messageId: "re_msg_1", nowMs: BASE_NOW + 100 }).ok,
      true
    );
    const dup = core.claimUpdate({
      updateId: "1001",
      operation: "email_reply",
      fingerprint: fp,
      nowMs: BASE_NOW + 200,
    });
    assert.equal(dup.outcome, "DUPLICATE_ACCEPTED");

    // Fingerprint mismatch on accepted record -> MANUAL_REVIEW, preserves RESEND_ACCEPTED row
    const mismatch = core.claimUpdate({
      updateId: "1001",
      operation: "email_reply",
      fingerprint: fpOther,
      nowMs: BASE_NOW + 300,
    });
    assert.equal(mismatch.outcome, "MANUAL_REVIEW");
    assert.equal(mismatch.outcome === "MANUAL_REVIEW" && mismatch.reason, "FINGERPRINT_MISMATCH");
    assert.equal(core.getRecord("1001")?.status, "RESEND_ACCEPTED");
  } finally {
    db.close();
  }
});

test("P0-05 C/E: persistence across restart, lease expiration, fencing token, 23h window expiration, zero PII in SQLite", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "calcupdf-p005-"));
  const dbPath = path.join(tmpDir, "idem.sqlite");
  const fp = "c".repeat(64);
  const fpTampered = "d".repeat(64);

  try {
    // First "isolate" claims and marks accepted
    const h1 = createSqliteHarness(dbPath);
    assert.equal(
      h1.core.claimUpdate({ updateId: "2001", operation: "email_reply", fingerprint: fp, nowMs: BASE_NOW }).outcome,
      "CLAIMED"
    );
    assert.equal(
      h1.core.recordResendAccepted({ updateId: "2001", fingerprint: fp, messageId: "em_persist_1", nowMs: BASE_NOW + 50 }).ok,
      true
    );

    // Second update crashes after claim (lease left active)
    const firstClaim = h1.core.claimUpdate({
      updateId: "2002",
      operation: "email_reply",
      fingerprint: fp,
      nowMs: BASE_NOW,
    });
    assert.equal(firstClaim.outcome, "CLAIMED");
    assert.equal(firstClaim.outcome === "CLAIMED" && firstClaim.attemptCount, 1);
    h1.db.close();

    // Restart: new "isolate" reads exact durable state from disk
    const h2 = createSqliteHarness(dbPath);
    assert.equal(
      h2.core.claimUpdate({ updateId: "2001", operation: "email_reply", fingerprint: fp, nowMs: BASE_NOW + 10_000 }).outcome,
      "DUPLICATE_ACCEPTED"
    );

    // Before lease expires -> IN_PROGRESS
    assert.equal(
      h2.core.claimUpdate({ updateId: "2002", operation: "email_reply", fingerprint: fp, nowMs: BASE_NOW + 5_000 }).outcome,
      "IN_PROGRESS"
    );

    // After lease expires (inside 23h window) -> re-claims with attemptCount = 2
    const reclaimed = h2.core.claimUpdate({
      updateId: "2002",
      operation: "email_reply",
      fingerprint: fp,
      nowMs: BASE_NOW + IDEMPOTENCY_LEASE_MS + 1_000,
    });
    assert.equal(reclaimed.outcome, "CLAIMED");
    assert.equal(reclaimed.outcome === "CLAIMED" && reclaimed.attemptCount, 2);
    assert.equal(reclaimed.outcome === "CLAIMED" && reclaimed.isRetry, true);

    // Fencing: stale worker (attempt 1) CANNOT overwrite worker 2's state
    const staleWrite = h2.core.recordResendOutcome({
      updateId: "2002",
      fingerprint: fp,
      expectedAttempt: 1,
      nextStatus: "FAILED_PERMANENT",
      nowMs: BASE_NOW + IDEMPOTENCY_LEASE_MS + 2_000,
    });
    assert.equal(staleWrite.ok, false);
    assert.equal(staleWrite.reason, "STALE_ATTEMPT");
    assert.equal(h2.core.getRecord("2002")?.status, "PROCESSING");

    // Tampered fingerprint on active/retryable record -> permanently flips to MANUAL_REVIEW
    const tamper = h2.core.claimUpdate({
      updateId: "2002",
      operation: "email_reply",
      fingerprint: fpTampered,
      nowMs: BASE_NOW + IDEMPOTENCY_LEASE_MS + 3_000,
    });
    assert.equal(tamper.outcome, "MANUAL_REVIEW");
    assert.equal(h2.core.getRecord("2002")?.status, "MANUAL_REVIEW");

    // 23-hour window expiration promotes RETRYABLE_UNCERTAIN -> MANUAL_REVIEW (no auto send)
    h2.core.claimUpdate({ updateId: "2003", operation: "email_reply", fingerprint: fp, nowMs: BASE_NOW });
    h2.core.recordResendOutcome({
      updateId: "2003",
      fingerprint: fp,
      expectedAttempt: 1,
      nextStatus: "RETRYABLE_UNCERTAIN",
      nowMs: BASE_NOW + 1_000,
    });
    const afterWindow = h2.core.claimUpdate({
      updateId: "2003",
      operation: "email_reply",
      fingerprint: fp,
      nowMs: BASE_NOW + RESEND_RETRY_SAFE_WINDOW_MS + 1,
    });
    assert.equal(afterWindow.outcome, "MANUAL_REVIEW");
    assert.equal(afterWindow.outcome === "MANUAL_REVIEW" && afterWindow.reason, "RETRY_WINDOW_EXPIRED");
    assert.equal(h2.core.getRecord("2003")?.status, "MANUAL_REVIEW");

    // Verify SQLite schema has ZERO PII columns
    const cols = h2.db.prepare("PRAGMA table_info(telegram_idempotency)").all() as Array<{ name: string }>;
    const colNames = cols.map((c) => c.name);
    for (const forbidden of ["email", "to", "recipient", "body", "text", "html", "payload", "token", "secret", "name"]) {
      assert.equal(colNames.includes(forbidden), false);
    }

    h2.db.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("P0-05 D: Resend HTTP classification covers 2xx, 409 concurrent, 409 invalid, 429, 5xx, 4xx", () => {
  assert.deepEqual(classifyResendHttpResponse(200, { id: "em_123" }, null), {
    kind: "RESEND_ACCEPTED",
    messageId: "em_123",
  });
  assert.equal(
    classifyResendHttpResponse(409, { name: "concurrent_idempotent_requests" }, null).kind,
    "RETRYABLE_UNCERTAIN"
  );
  assert.deepEqual(
    classifyResendHttpResponse(409, { name: "invalid_idempotent_request" }, null),
    { kind: "MANUAL_REVIEW", reason: "INVALID_IDEMPOTENT_REQUEST" }
  );
  assert.deepEqual(
    classifyResendHttpResponse(409, { name: "unexpected" }, null),
    { kind: "MANUAL_REVIEW", reason: "UNKNOWN_CONFLICT_409" }
  );
  assert.deepEqual(classifyResendHttpResponse(429, {}, "9999"), {
    kind: "RETRYABLE_UNCERTAIN",
    reason: "RATE_LIMITED",
    retryAfterSec: 120,
  });
  assert.equal(classifyResendHttpResponse(503, {}, null).kind, "RETRYABLE_UNCERTAIN");
  assert.equal(classifyResendHttpResponse(422, { message: "bad" }, null).kind, "FAILED_PERMANENT");
});

test("P0-05 E: End-to-end webhook FAIL CLOSED when DO missing, retries with identical Idempotency-Key, handles crash after Resend 2xx", async () => {
  resetRateLimitBucketsForTest();
  let resendCalls = 0;

  // Missing durableStore -> 503 FAIL CLOSED, zero Resend calls
  const noStoreRes = await handleTelegramWebhookPost(makeReplyReq(3001), {
    env: ENV,
    nowMs: BASE_NOW,
    durableStore: null,
    fetchImpl: async (url) => {
      if (String(url).includes("api.resend.com")) resendCalls++;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.equal(noStoreRes.status, 503);
  assert.equal(resendCalls, 0);

  // Unsafe/missing update_id on email reply -> 400 FAIL CLOSED
  const badIdRes = await handleTelegramWebhookPost(makeReplyReq("not-a-number"), {
    env: ENV,
    nowMs: BASE_NOW,
    durableStore: createSqliteHarness().store,
    fetchImpl: async (url) => {
      if (String(url).includes("api.resend.com")) resendCalls++;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.equal(badIdRes.status, 400);
  assert.equal(resendCalls, 0);

  const { db, core, store } = createSqliteHarness();
  try {
    // 1. 409 concurrent_idempotent_requests -> 503 retryable, keeps same key
    const seenKeys: string[] = [];
    const seenBodies: string[] = [];
    let mode: "concurrent" | "invalid409" | "timeout" | "429" | "500" | "422" | "ok" = "concurrent";

    const mockFetch: typeof fetch = async (url, init) => {
      if (String(url) === "https://api.resend.com/emails") {
        resendCalls++;
        seenKeys.push(new Headers(init?.headers).get("idempotency-key") || "");
        seenBodies.push(String(init?.body || ""));
        if (mode === "concurrent") {
          return new Response(JSON.stringify({ name: "concurrent_idempotent_requests" }), { status: 409 });
        }
        if (mode === "invalid409") {
          return new Response(JSON.stringify({ name: "invalid_idempotent_request" }), { status: 409 });
        }
        if (mode === "timeout") {
          throw new Error("ETIMEDOUT");
        }
        if (mode === "429") {
          return new Response("{}", { status: 429, headers: { "Retry-After": "12" } });
        }
        if (mode === "500") {
          return new Response("{}", { status: 500 });
        }
        if (mode === "422") {
          return new Response(JSON.stringify({ message: "raw error must not leak" }), { status: 422 });
        }
        return new Response(JSON.stringify({ id: "em_final_1" }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const r1 = await handleTelegramWebhookPost(makeReplyReq(3002), { env: ENV, nowMs: BASE_NOW, durableStore: store, fetchImpl: mockFetch });
    assert.equal(r1.status, 503);
    assert.equal(core.getRecord("3002")?.status, "RETRYABLE_UNCERTAIN");

    mode = "429";
    const r2 = await handleTelegramWebhookPost(makeReplyReq(3002), { env: ENV, nowMs: BASE_NOW + 1000, durableStore: store, fetchImpl: mockFetch });
    assert.equal(r2.status, 503);
    assert.equal(r2.headers.get("retry-after"), "12");

    mode = "timeout";
    const r3 = await handleTelegramWebhookPost(makeReplyReq(3002), { env: ENV, nowMs: BASE_NOW + 2000, durableStore: store, fetchImpl: mockFetch });
    assert.equal(r3.status, 503);

    mode = "500";
    const r4 = await handleTelegramWebhookPost(makeReplyReq(3002), { env: ENV, nowMs: BASE_NOW + 3000, durableStore: store, fetchImpl: mockFetch });
    assert.equal(r4.status, 503);

    mode = "ok";
    const r5 = await handleTelegramWebhookPost(makeReplyReq(3002), { env: ENV, nowMs: BASE_NOW + 4000, durableStore: store, fetchImpl: mockFetch });
    assert.equal(r5.status, 200);
    assert.equal(core.getRecord("3002")?.status, "RESEND_ACCEPTED");
    // Every retry sent the EXACT same Idempotency-Key and EXACT same payload bytes!
    assert.equal(new Set(seenKeys).size, 1);
    assert.equal(seenKeys[0], "calcupdf:telegram-reply:v1:3002");
    assert.equal(new Set(seenBodies).size, 1);

    // 2. Crash after Resend 2xx BEFORE recordResendAccepted succeeds -> returns 503, retry reconciles
    let failAcceptedOnce = true;
    const flakyStore: DurableTelegramIdempotencyStore = {
      claimUpdate: (i) => store.claimUpdate(i),
      recordResendOutcome: (i) => store.recordResendOutcome(i),
      getDiagnostics: () => store.getDiagnostics(),
      recordResendAccepted: async (i) => {
        if (failAcceptedOnce) {
          failAcceptedOnce = false;
          throw new Error("Simulated DO write failure");
        }
        return store.recordResendAccepted(i);
      },
    };
    const crashRes = await handleTelegramWebhookPost(makeReplyReq(3003), {
      env: ENV,
      nowMs: BASE_NOW,
      durableStore: flakyStore,
      fetchImpl: mockFetch,
    });
    assert.equal(crashRes.status, 503);
    assert.equal(core.getRecord("3003")?.status, "PROCESSING");

    // Telegram retries after lease expires -> same Idempotency-Key -> reconciles cleanly to RESEND_ACCEPTED
    const healRes = await handleTelegramWebhookPost(makeReplyReq(3003), {
      env: ENV,
      nowMs: BASE_NOW + IDEMPOTENCY_LEASE_MS + 1000,
      durableStore: flakyStore,
      fetchImpl: mockFetch,
    });
    assert.equal(healRes.status, 200);
    assert.equal(core.getRecord("3003")?.status, "RESEND_ACCEPTED");

    // 3. 409 invalid_idempotent_request -> MANUAL_REVIEW, no auto retry
    mode = "invalid409";
    const inv409 = await handleTelegramWebhookPost(makeReplyReq(3004), {
      env: ENV,
      nowMs: BASE_NOW,
      durableStore: store,
      fetchImpl: mockFetch,
    });
    assert.equal(inv409.status, 200);
    assert.equal(core.getRecord("3004")?.status, "MANUAL_REVIEW");
    const callsBefore = resendCalls;
    const inv409Retry = await handleTelegramWebhookPost(makeReplyReq(3004), {
      env: ENV,
      nowMs: BASE_NOW + 5000,
      durableStore: store,
      fetchImpl: mockFetch,
    });
    assert.equal(inv409Retry.status, 200);
    assert.equal(resendCalls, callsBefore);

    // 4. Permanent 4xx -> FAILED_PERMANENT, no auto retry, no raw error leaked
    mode = "422";
    const permRes = await handleTelegramWebhookPost(makeReplyReq(3005), {
      env: ENV,
      nowMs: BASE_NOW,
      durableStore: store,
      fetchImpl: mockFetch,
    });
    assert.equal(permRes.status, 200);
    assert.equal((await permRes.text()).includes("raw error must not leak"), false);
    assert.equal(core.getRecord("3005")?.status, "FAILED_PERMANENT");
    const permCallsBefore = resendCalls;
    await handleTelegramWebhookPost(makeReplyReq(3005), {
      env: ENV,
      nowMs: BASE_NOW + 5000,
      durableStore: store,
      fetchImpl: mockFetch,
    });
    assert.equal(resendCalls, permCallsBefore);

    // 5. Modified reply text for the same update_id -> MANUAL_REVIEW, zero Resend call
    const callsBeforeTamper = resendCalls;
    const tamperRes = await handleTelegramWebhookPost(makeReplyReq(3002, "INNA TREŚĆ!"), {
      env: ENV,
      nowMs: BASE_NOW + 5000,
      durableStore: store,
      fetchImpl: mockFetch,
    });
    assert.equal(tamperRes.status, 200);
    const tamperBody = (await tamperRes.json()) as { status?: string };
    assert.equal(tamperBody.status, "MANUAL_REVIEW");
    assert.equal(resendCalls, callsBeforeTamper);
  } finally {
    db.close();
  }
});

test("P0-05 F: retention cleanup preserves MANUAL_REVIEW, active leases, and active retries; deletes only >180d terminal rows", () => {
  const { db, core } = createSqliteHarness();
  try {
    const fp = "e".repeat(64);
    const oldTime = BASE_NOW - RETENTION_TERMINAL_MS - 10_000;

    // Old RESEND_ACCEPTED (>180d) -> MUST delete
    core.claimUpdate({ updateId: "4001", operation: "email_reply", fingerprint: fp, nowMs: oldTime });
    core.recordResendAccepted({ updateId: "4001", fingerprint: fp, messageId: "old_1", nowMs: oldTime });

    // Old FAILED_PERMANENT (>180d) -> MUST delete
    core.claimUpdate({ updateId: "4002", operation: "email_reply", fingerprint: fp, nowMs: oldTime });
    core.recordResendOutcome({ updateId: "4002", fingerprint: fp, expectedAttempt: 1, nextStatus: "FAILED_PERMANENT", nowMs: oldTime });

    // Old MANUAL_REVIEW (>180d) -> MUST KEEP
    core.claimUpdate({ updateId: "4003", operation: "email_reply", fingerprint: fp, nowMs: oldTime });
    core.recordResendOutcome({ updateId: "4003", fingerprint: fp, expectedAttempt: 1, nextStatus: "MANUAL_REVIEW", nowMs: oldTime });

    // Recent RESEND_ACCEPTED -> MUST KEEP
    core.claimUpdate({ updateId: "4004", operation: "email_reply", fingerprint: fp, nowMs: BASE_NOW - 1000 });
    core.recordResendAccepted({ updateId: "4004", fingerprint: fp, messageId: "new_1", nowMs: BASE_NOW - 1000 });

    // Active PROCESSING lease -> MUST KEEP
    core.claimUpdate({ updateId: "4005", operation: "email_reply", fingerprint: fp, nowMs: BASE_NOW });

    // Active RETRYABLE_UNCERTAIN -> MUST KEEP
    core.claimUpdate({ updateId: "4006", operation: "email_reply", fingerprint: fp, nowMs: BASE_NOW });
    core.recordResendOutcome({ updateId: "4006", fingerprint: fp, expectedAttempt: 1, nextStatus: "RETRYABLE_UNCERTAIN", nowMs: BASE_NOW });

    const run1 = core.cleanupExpiredBatch(BASE_NOW, 100);
    assert.equal(run1.deletedCount, 2);
    assert.equal(run1.hasMore, false);

    // Idempotent second run
    const run2 = core.cleanupExpiredBatch(BASE_NOW, 100);
    assert.equal(run2.deletedCount, 0);

    assert.equal(core.getRecord("4001"), null);
    assert.equal(core.getRecord("4002"), null);
    assert.ok(core.getRecord("4003"));
    assert.ok(core.getRecord("4004"));
    assert.ok(core.getRecord("4005"));
    assert.ok(core.getRecord("4006"));

    // Diagnostics return aggregate counts ONLY (zero PII / zero update IDs)
    const diag = core.getDiagnostics();
    assert.deepEqual(
      {
        storageActive: diag.storageActive,
        acceptedCount: diag.acceptedCount,
        pendingCount: diag.pendingCount,
        manualReviewCount: diag.manualReviewCount,
        failedPermanentCount: diag.failedPermanentCount,
      },
      {
        storageActive: true,
        acceptedCount: 1,
        pendingCount: 2,
        manualReviewCount: 1,
        failedPermanentCount: 0,
      }
    );
    const diagStr = JSON.stringify(diag);
    assert.equal(diagStr.includes("4003"), false);
    assert.equal(diagStr.includes("4004"), false);
  } finally {
    db.close();
  }
});

test("P0-05 G: /start and /status commands continue working even without durableStore", async () => {
  resetRateLimitBucketsForTest();
  const sent: string[] = [];
  const fetchMock: typeof fetch = async (_url, init) => {
    sent.push(String(init?.body || ""));
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  for (const cmd of ["/start", "/status"]) {
    const req = new Request("https://calcupdf.com/api/telegram-webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Telegram-Bot-Api-Secret-Token": WEBHOOK_SECRET,
        "cf-connecting-ip": "149.154.167.25",
      },
      body: JSON.stringify({
        update_id: cmd === "/start" ? 5001 : 5002,
        message: {
          message_id: 1,
          chat: { id: Number(PRIVATE_CHAT_ID), type: "private" },
          from: { id: Number(PRIVATE_CHAT_ID), is_bot: false },
          text: cmd,
        },
      }),
    });
    const res = await handleTelegramWebhookPost(req, { env: ENV, nowMs: BASE_NOW, fetchImpl: fetchMock });
    assert.equal(res.status, 200);
  }
  assert.equal(sent.length, 2);
});
