import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ANON_DAILY_MESSAGE_LIMIT,
  AUTH_DAILY_MESSAGE_LIMIT,
  buildAnonymousSessionCookieHeader,
  DailyAiQuotaStore,
  formatDailyLimitExhaustedMessage,
  formatDailyUsageLabel,
  formatResponseTimeLabel,
  getWarsawDayKey,
} from "./aiDailyQuota";

test("1 & 2. Anonymous user can send exactly 25 messages and 26th is blocked", () => {
  const store = new DailyAiQuotaStore();
  const nowMs = Date.parse("2026-12-26T10:00:00.000Z");

  for (let i = 1; i <= ANON_DAILY_MESSAGE_LIMIT; i++) {
    const res = store.reserve({
      reservationId: `anon_req_${i}`,
      sessionId: "sess_anon_001",
      ipKey: "203.0.113.10",
      nowMs,
    });
    assert.equal(res.ok, true, `Message ${i} should be allowed`);
    if (res.ok) {
      const committed = store.commit(res.reservationId);
      assert.equal(committed?.used, i);
      assert.equal(committed?.limit, 25);
    }
  }

  const blocked = store.reserve({
    reservationId: "anon_req_26",
    sessionId: "sess_anon_001",
    ipKey: "203.0.113.10",
    nowMs,
  });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.equal(blocked.status, 429);
    assert.equal(blocked.code, "ANON_DAILY_LIMIT_EXCEEDED");
    assert.equal(
      blocked.message,
      "Wykorzystałeś dzienny limit 25 wiadomości. Zaloguj się, aby korzystać z limitu 100 wiadomości dziennie."
    );
  }
});

test("3 & 4. Authenticated user can send exactly 100 messages and 101st is blocked", () => {
  const store = new DailyAiQuotaStore();
  const nowMs = Date.parse("2026-12-26T10:00:00.000Z");

  for (let i = 1; i <= AUTH_DAILY_MESSAGE_LIMIT; i++) {
    const res = store.reserve({
      reservationId: `auth_req_${i}`,
      uid: "uid_user_100",
      nowMs,
    });
    assert.equal(res.ok, true, `Auth message ${i} should be allowed`);
    if (res.ok) {
      store.commit(res.reservationId);
    }
  }

  const blocked = store.reserve({
    reservationId: "auth_req_101",
    uid: "uid_user_100",
    nowMs,
  });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.equal(blocked.status, 429);
    assert.equal(blocked.code, "AUTH_DAILY_LIMIT_EXCEEDED");
    assert.match(blocked.message, /100 wiadomości/);
  }
});

test("5. Logging in does NOT sum limits (cap is 100, never 25 + 100 = 125)", () => {
  const store = new DailyAiQuotaStore();
  const nowMs = Date.parse("2026-12-26T10:00:00.000Z");

  // User exhausts 25 anonymous messages first
  for (let i = 1; i <= 25; i++) {
    const r = store.reserve({
      reservationId: `pre_login_${i}`,
      sessionId: "sess_switch_1",
      ipKey: "198.51.100.7",
      nowMs,
    });
    assert.equal(r.ok, true);
    if (r.ok) store.commit(r.reservationId);
  }

  // Then signs in with Google -> account cap is strictly 100 (NOT 125)
  const snap = store.getSnapshot({ uid: "uid_switched_user", nowMs });
  assert.equal(snap.tier, "authenticated");
  assert.equal(snap.limit, 100);
  assert.equal(snap.remaining, 100);
});

test("6 & 7. Page refresh and browser restart preserve anonymous limit (HttpOnly persistent cookie + IP ceiling)", () => {
  const cookie = buildAnonymousSessionCookieHeader("sess_persist_99");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Max-Age=2592000/);

  const store = new DailyAiQuotaStore();
  const nowMs = Date.parse("2026-12-26T10:00:00.000Z");
  for (let i = 1; i <= 7; i++) {
    const r = store.reserve({
      reservationId: `refresh_${i}`,
      sessionId: "sess_persist_99",
      ipKey: "198.51.100.55",
      nowMs,
    });
    if (r.ok) store.commit(r.reservationId);
  }

  // Same session after page refresh -> still 7 used
  assert.equal(
    store.getSnapshot({ sessionId: "sess_persist_99", ipKey: "198.51.100.55", nowMs }).used,
    7
  );

  // Even if user clears cookie and gets a new sessionId on same IP -> IP ceiling still enforces 7 used
  assert.equal(
    store.getSnapshot({ sessionId: "sess_new_after_clear", ipKey: "198.51.100.55", nowMs }).used,
    7
  );
});

test("8. API / server errors release reservation and do NOT consume user quota", () => {
  const store = new DailyAiQuotaStore();
  const nowMs = Date.parse("2026-12-26T10:00:00.000Z");

  const r = store.reserve({
    reservationId: "failed_req_1",
    sessionId: "sess_err_1",
    ipKey: "203.0.113.99",
    nowMs,
  });
  assert.equal(r.ok, true);
  // Upstream AI fails -> release
  store.release("failed_req_1");

  const snap = store.getSnapshot({ sessionId: "sess_err_1", ipKey: "203.0.113.99", nowMs });
  assert.equal(snap.used, 0);
  assert.equal(snap.remaining, 25);
});

test("9. Concurrent requests cannot bypass the 25 or 100 limit", async () => {
  const store = new DailyAiQuotaStore();
  const nowMs = Date.parse("2026-12-26T10:00:00.000Z");

  // 40 simultaneous anonymous requests -> strictly 25 succeed, 15 are rejected
  const results = await Promise.all(
    Array.from({ length: 40 }, (_, idx) =>
      Promise.resolve(
        store.reserve({
          reservationId: `conc_${idx}`,
          sessionId: "sess_conc_1",
          ipKey: "203.0.113.77",
          nowMs,
        })
      )
    )
  );
  const allowed = results.filter((r) => r.ok);
  const denied = results.filter((r) => !r.ok);
  assert.equal(allowed.length, 25);
  assert.equal(denied.length, 15);
});

test("10. Daily quota resets accurately on calendar day change in Europe/Warsaw (CET & CEST)", () => {
  // Winter CET (UTC+1): 2026-12-26 22:59:00 UTC == 2026-12-26 23:59:00 Warsaw
  const beforeMidnightWinter = Date.parse("2026-12-26T22:59:00.000Z");
  // 2026-12-26 23:01:00 UTC == 2026-12-27 00:01:00 Warsaw
  const afterMidnightWinter = Date.parse("2026-12-26T23:01:00.000Z");
  assert.equal(getWarsawDayKey(beforeMidnightWinter), "2026-12-26");
  assert.equal(getWarsawDayKey(afterMidnightWinter), "2026-12-27");

  // Summer CEST (UTC+2): 2026-07-10 21:59:00 UTC == 2026-07-10 23:59:00 Warsaw
  const beforeMidnightSummer = Date.parse("2026-07-10T21:59:00.000Z");
  // 2026-07-10 22:01:00 UTC == 2026-07-11 00:01:00 Warsaw
  const afterMidnightSummer = Date.parse("2026-07-10T22:01:00.000Z");
  assert.equal(getWarsawDayKey(beforeMidnightSummer), "2026-07-10");
  assert.equal(getWarsawDayKey(afterMidnightSummer), "2026-07-11");

  const store = new DailyAiQuotaStore();
  for (let i = 1; i <= 25; i++) {
    const r = store.reserve({
      reservationId: `w_${i}`,
      sessionId: "sess_warsaw",
      nowMs: beforeMidnightWinter,
    });
    if (r.ok) store.commit(r.reservationId);
  }
  assert.equal(store.getSnapshot({ sessionId: "sess_warsaw", nowMs: beforeMidnightWinter }).exhausted, true);
  assert.equal(store.getSnapshot({ sessionId: "sess_warsaw", nowMs: afterMidnightWinter }).used, 0);
  assert.equal(store.getSnapshot({ sessionId: "sess_warsaw", nowMs: afterMidnightWinter }).remaining, 25);
});

test("UI formatting helpers match required Polish copy and never expose provider/model names", () => {
  assert.equal(formatDailyUsageLabel(7, 25, false, "pl"), "Wykorzystano 7 z 25 wiadomości dzisiaj");
  assert.equal(formatDailyUsageLabel(30, 100, true, "pl"), "Wykorzystano 30 ze 100 wiadomości dzisiaj");
  assert.equal(
    formatDailyLimitExhaustedMessage(false, "pl"),
    "Wykorzystałeś dzienny limit 25 wiadomości. Zaloguj się, aby korzystać z limitu 100 wiadomości dziennie."
  );
  assert.equal(formatResponseTimeLabel(1240, "pl"), "Czas odpowiedzi: 1,2 s");

  // Regression guard: AssistantWorkspaceView must not render provider/model names under chat bubbles
  const workspaceSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/AssistantWorkspaceView.tsx"),
    "utf8"
  );
  assert.equal(workspaceSrc.includes("${data.meta.provider"), false);
  assert.equal(workspaceSrc.includes("${data.meta.model"), false);
});
