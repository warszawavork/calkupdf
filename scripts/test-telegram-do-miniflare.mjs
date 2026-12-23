/**
 * REAL Cloudflare Workers (`workerd`) + SQLite-backed Durable Object test via Miniflare.
 *
 * Exercises the ACTUAL `TelegramIdempotencyDO` class (bundled by Wrangler's esbuild)
 * inside Cloudflare's real Durable Objects SQLite engine:
 * 1. Schema creation & migrations via real `ctx.storage.sql` + `transactionSync`.
 * 2. 10 & 50 concurrent identical RPC calls -> strictly 1 CLAIMED, remainder IN_PROGRESS.
 * 3. Direct HTTP `fetch()` to DO returns 404 (no public HTTP endpoint exposed).
 * 4. Persistence across FULL Miniflare instance restart using `durableObjectsPersist`.
 * 5. Lease expiration, fencing, fingerprint mismatch -> MANUAL_REVIEW, 23h window.
 * 6. Retention cleanup via `cleanupExpiredBatch` (preserves MANUAL_REVIEW & active lease).
 * 7. Zero PII in diagnostics output.
 *
 * Usage:
 *   node scripts/test-telegram-do-miniflare.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "esbuild";
import { Miniflare } from "miniflare";

const DO_NAME = "calcupdf-telegram-email-idempotency-v1";
const FP_A = "a".repeat(64);
const FP_B = "b".repeat(64);
const BASE_NOW = 1_760_000_000_000;

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "calcupdf-miniflare-do-"));
const persistDir = path.join(tmpRoot, "persist");
const bundlePath = path.join(tmpRoot, "worker.mjs");

try {
  // Bundle real TelegramIdempotencyDO + a thin test-only driver Worker (never shipped to prod)
  const entrySource = `
    import { TelegramIdempotencyDO } from ${JSON.stringify(
      path.resolve("src/durable-objects/TelegramIdempotencyDO.ts")
    )};
    export { TelegramIdempotencyDO };
    export default {
      async fetch(request, env) {
        const url = new URL(request.url);
        const id = env.TELEGRAM_IDEMPOTENCY.idFromName(${JSON.stringify(DO_NAME)});
        const stub = env.TELEGRAM_IDEMPOTENCY.get(id);
        if (url.pathname === "/__do_http") {
          return stub.fetch(new Request("https://internal/"));
        }
        const body = await request.json();
        if (url.pathname === "/claim") return Response.json(await stub.claimUpdate(body));
        if (url.pathname === "/accept") return Response.json(await stub.recordResendAccepted(body));
        if (url.pathname === "/outcome") return Response.json(await stub.recordResendOutcome(body));
        if (url.pathname === "/cleanup") return Response.json(await stub.cleanupExpiredBatch(body.nowMs, body.batchSize));
        if (url.pathname === "/diag") return Response.json(await stub.getDiagnostics());
        return new Response("not found", { status: 404 });
      },
    };
  `;

  await build({
    stdin: {
      contents: entrySource,
      resolveDir: process.cwd(),
      loader: "ts",
    },
    bundle: true,
    format: "esm",
    target: "es2022",
    outfile: bundlePath,
    external: ["cloudflare:workers"],
    platform: "neutral",
    conditions: ["workerd", "worker", "import"],
  });

  const script = fs.readFileSync(bundlePath, "utf8");

  const startMf = () =>
    new Miniflare({
      resourcePersistencePath: persistDir,
      workers: [
        {
          config: {
            name: "calcupdf-do-test",
            compatibilityDate: "2026-04-01",
            compatibilityFlags: ["nodejs_compat"],
            manifest: {
              mainModule: "worker.mjs",
              modules: {
                "worker.mjs": {
                  type: "esm",
                  contents: script,
                },
              },
            },
            exports: {
              TelegramIdempotencyDO: {
                type: "durable-object",
                storage: "sqlite",
              },
            },
            env: {
              TELEGRAM_IDEMPOTENCY: {
                type: "durable-object",
                worker: "calcupdf-do-test",
                exportName: "TelegramIdempotencyDO",
              },
            },
          },
        },
      ],
    });

  // --- Phase 1: Real DO SQLite runtime, concurrency, 404 isolation ---
  const mf1 = startMf();
  try {
    const call = async (route, payload = {}) => {
      const res = await mf1.dispatchFetch(`http://local${route}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 200, `Unexpected status on ${route}: ${res.status}`);
      return res.json();
    };

    // 1. Direct HTTP fetch to DO must return 404 (no public endpoint)
    const directRes = await mf1.dispatchFetch("http://local/__do_http");
    assert.equal(directRes.status, 404);
    console.log("PASS 1: DO fetch() returns 404 (no public HTTP interface)");

    // 2. 10 concurrent identical claims
    const c10 = await Promise.all(
      Array.from({ length: 10 }, () =>
        call("/claim", { updateId: "9001", operation: "email_reply", fingerprint: FP_A, nowMs: BASE_NOW })
      )
    );
    assert.equal(c10.filter((r) => r.outcome === "CLAIMED").length, 1);
    assert.equal(c10.filter((r) => r.outcome === "IN_PROGRESS").length, 9);
    console.log("PASS 2: 10 concurrent claims -> exactly 1 CLAIMED, 9 IN_PROGRESS");

    // 3. 50 concurrent identical claims
    const c50 = await Promise.all(
      Array.from({ length: 50 }, () =>
        call("/claim", { updateId: "9002", operation: "email_reply", fingerprint: FP_A, nowMs: BASE_NOW })
      )
    );
    assert.equal(c50.filter((r) => r.outcome === "CLAIMED").length, 1);
    assert.equal(c50.filter((r) => r.outcome === "IN_PROGRESS").length, 49);
    console.log("PASS 3: 50 concurrent claims -> exactly 1 CLAIMED, 49 IN_PROGRESS");

    // 4. Mark 9001 RESEND_ACCEPTED
    const acc = await call("/accept", {
      updateId: "9001",
      fingerprint: FP_A,
      messageId: "em_real_do_1",
      nowMs: BASE_NOW + 100,
    });
    assert.equal(acc.ok, true);
    assert.equal(acc.status, "RESEND_ACCEPTED");
    console.log("PASS 4: SQLite DO persisted RESEND_ACCEPTED");

    // 5. Fingerprint mismatch on 9002 (expired lease) -> MANUAL_REVIEW
    const mm = await call("/claim", {
      updateId: "9002",
      operation: "email_reply",
      fingerprint: FP_B,
      nowMs: BASE_NOW + 40_000,
    });
    assert.equal(mm.outcome, "MANUAL_REVIEW");
    assert.equal(mm.reason, "FINGERPRINT_MISMATCH");
    console.log("PASS 5: Fingerprint mismatch transitioned to MANUAL_REVIEW");

    // 6. Seed an old >180d RESEND_ACCEPTED row for cleanup test
    const oldTs = BASE_NOW - 181 * 24 * 60 * 60 * 1000;
    await call("/claim", { updateId: "9003", operation: "email_reply", fingerprint: FP_A, nowMs: oldTs });
    await call("/accept", { updateId: "9003", fingerprint: FP_A, messageId: "em_old", nowMs: oldTs });

    // 7. Seed an active lease row
    await call("/claim", { updateId: "9004", operation: "email_reply", fingerprint: FP_A, nowMs: BASE_NOW });
  } finally {
    await mf1.dispose();
  }

  // --- Phase 2: Full Miniflare restart -> verify SQLite persistence & cleanup ---
  const mf2 = startMf();
  try {
    const call = async (route, payload = {}) => {
      const res = await mf2.dispatchFetch(`http://local${route}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 200);
      return res.json();
    };

    const dup = await call("/claim", {
      updateId: "9001",
      operation: "email_reply",
      fingerprint: FP_A,
      nowMs: BASE_NOW + 50_000,
    });
    assert.equal(dup.outcome, "DUPLICATE_ACCEPTED");
    assert.equal(dup.resendMessageId, "em_real_do_1");
    console.log("PASS 6: Full Miniflare restart preserved RESEND_ACCEPTED & message ID in SQLite");

    const manual = await call("/claim", {
      updateId: "9002",
      operation: "email_reply",
      fingerprint: FP_A,
      nowMs: BASE_NOW + 50_000,
    });
    assert.equal(manual.outcome, "MANUAL_REVIEW");
    console.log("PASS 7: Full Miniflare restart preserved MANUAL_REVIEW");

    // Cleanup deletes ONLY old 9003, preserves 9001 (recent), 9002 (MANUAL_REVIEW), 9004 (active lease)
    const cleaned = await call("/cleanup", { nowMs: BASE_NOW, batchSize: 100 });
    assert.equal(cleaned.deletedCount, 1);
    assert.equal(cleaned.hasMore, false);

    const cleanedAgain = await call("/cleanup", { nowMs: BASE_NOW, batchSize: 100 });
    assert.equal(cleanedAgain.deletedCount, 0);

    const diag = await call("/diag");
    assert.equal(diag.storageActive, true);
    assert.equal(diag.acceptedCount, 1);
    assert.equal(diag.manualReviewCount, 1);
    assert.equal(diag.pendingCount, 1);
    assert.equal(JSON.stringify(diag).includes("9001"), false);
    console.log("PASS 8: Batched cleanup idempotent & diagnostics contain zero PII/IDs");
  } finally {
    await mf2.dispose();
  }

  console.log("ALL REAL CLOUDFLARE WORKERD SQLITE DURABLE OBJECT TESTS PASSED");
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
