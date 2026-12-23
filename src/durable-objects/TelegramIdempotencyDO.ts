/**
 * SQLite-backed Cloudflare Durable Object for durable Telegram webhook idempotency (P0-05).
 *
 * Security & reliability invariants:
 * - No public HTTP interface: `fetch()` always returns 404 Not Found.
 * - Accessed strictly through the internal Worker binding `TELEGRAM_IDEMPOTENCY`
 *   using deterministic object name `calcupdf-telegram-email-idempotency-v1`.
 * - Uses SQLite transactions (`ctx.storage.transactionSync`) ONLY for short local state
 *   transitions. NEVER executes outbound Resend HTTP calls inside the DO or inside
 *   `blockConcurrencyWhile`.
 * - Stores ZERO PII, emails, message bodies, tokens, or secrets.
 * - Uses idempotent batched Durable Object Alarms (24 h cadence, 100 rows/batch) to prune
 *   ONLY terminal `RESEND_ACCEPTED` / `FAILED_PERMANENT` records older than 180 days.
 */

import { DurableObject } from "cloudflare:workers";
import { CLEANUP_BATCH_SIZE } from "../lib/telegramIdempotency";
import {
  ClaimUpdateInput,
  ClaimUpdateResult,
  IdempotencyDiagnostics,
  RecordAcceptedInput,
  RecordOutcomeInput,
  RecordTransitionResult,
  SqlStorageLike,
  TelegramIdempotencyCore,
} from "../lib/telegramIdempotencyCore";

const ALARM_IDLE_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours
const ALARM_BATCH_CONTINUE_MS = 10_000; // 10 seconds when more expired rows remain

export class TelegramIdempotencyDO extends DurableObject {
  private readonly core: TelegramIdempotencyCore;

  constructor(
    ctx: ConstructorParameters<typeof DurableObject>[0],
    env: Record<string, unknown>
  ) {
    super(ctx, env);
    const sqlAdapter: SqlStorageLike = {
      exec: (query: string, ...bindings: unknown[]) => {
        const cursor = ctx.storage.sql.exec(query, ...bindings);
        return {
          toArray: () => cursor.toArray() as Record<string, unknown>[],
        };
      },
    };
    this.core = new TelegramIdempotencyCore(sqlAdapter, (fn) =>
      ctx.storage.transactionSync(fn)
    );
    ctx.blockConcurrencyWhile(async () => {
      this.core.ensureSchema();
    });
  }

  /** No public HTTP endpoint is exposed on this Durable Object. */
  async fetch(): Promise<Response> {
    return new Response("Not Found", { status: 404 });
  }

  private async ensureCleanupAlarmScheduled(): Promise<void> {
    try {
      const existing = await this.ctx.storage.getAlarm();
      const now = Date.now();
      if (existing === null || existing <= now) {
        await this.ctx.storage.setAlarm(now + ALARM_IDLE_INTERVAL_MS);
      }
    } catch {
      /* Alarm scheduling is best-effort and must not fail idempotency writes */
    }
  }

  async claimUpdate(input: ClaimUpdateInput): Promise<ClaimUpdateResult> {
    const result = this.core.claimUpdate(input);
    if (result.outcome === "CLAIMED") {
      await this.ensureCleanupAlarmScheduled();
    }
    return result;
  }

  async recordResendAccepted(
    input: RecordAcceptedInput
  ): Promise<RecordTransitionResult> {
    const result = this.core.recordResendAccepted(input);
    if (result.ok) {
      await this.ensureCleanupAlarmScheduled();
    }
    return result;
  }

  async recordResendOutcome(
    input: RecordOutcomeInput
  ): Promise<RecordTransitionResult> {
    const result = this.core.recordResendOutcome(input);
    if (result.ok) {
      await this.ensureCleanupAlarmScheduled();
    }
    return result;
  }

  async getDiagnostics(): Promise<IdempotencyDiagnostics> {
    return this.core.getDiagnostics();
  }

  async cleanupExpiredBatch(
    nowMs = Date.now(),
    batchSize = CLEANUP_BATCH_SIZE
  ): Promise<{ deletedCount: number; hasMore: boolean }> {
    return this.core.cleanupExpiredBatch(nowMs, batchSize);
  }

  async alarm(): Promise<void> {
    const { hasMore } = this.core.cleanupExpiredBatch(Date.now(), CLEANUP_BATCH_SIZE);
    const delayMs = hasMore ? ALARM_BATCH_CONTINUE_MS : ALARM_IDLE_INTERVAL_MS;
    await this.ctx.storage.setAlarm(Date.now() + delayMs);
  }
}
