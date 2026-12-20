import test from "node:test";
import assert from "node:assert/strict";
import {
  checkRateLimit,
  isValidEmail,
  readBoundedJson,
  resetRateLimitBucketsForTest,
  sanitizeSingleLine,
} from "./apiSecurity";

test("checkRateLimit enforces fixed-window limits and resets cleanly", () => {
  resetRateLimitBucketsForTest();
  const r1 = checkRateLimit("ip:test", 2, 10_000, 1000);
  const r2 = checkRateLimit("ip:test", 2, 10_000, 2000);
  const r3 = checkRateLimit("ip:test", 2, 10_000, 3000);
  const r4 = checkRateLimit("ip:test", 2, 10_000, 12_000);

  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);
  assert.equal(r3.allowed, false);
  assert.equal(r4.allowed, true);
});

test("readBoundedJson rejects oversized bodies and accepts valid JSON objects", async () => {
  const okReq = new Request("http://localhost/api/test", {
    method: "POST",
    body: JSON.stringify({ hello: "world" }),
  });
  const ok = await readBoundedJson<{ hello: string }>(okReq, 1024);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.data.hello, "world");

  const bigReq = new Request("http://localhost/api/test", {
    method: "POST",
    body: JSON.stringify({ pad: "x".repeat(500) }),
  });
  const tooBig = await readBoundedJson(bigReq, 100);
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) assert.equal(tooBig.status, 413);
});

test("sanitizers and email validator work accurately", () => {
  assert.equal(sanitizeSingleLine("a\r\nb\tc", 20), "a  b c");
  assert.equal(isValidEmail("kontakt@calcupdf.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidEmail("bad@domain"), false);
});
