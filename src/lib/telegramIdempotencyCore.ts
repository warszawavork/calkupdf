/**
 * Pure SQLite state-machine core for durable Telegram webhook idempotency (P0-05).
 *
 * Designed to execute synchronously inside a Cloudflare Durable Object SQLite storage
 * engine (`ctx.storage.sql` + `ctx.storage.transactionSync`) as well as inside Node 22+
 * `node:sqlite` for faithful automated testing.
 *
 * Security invariants:
 * - Zero PII stored (no emails, names, phone numbers, message bodies, or secrets).
 * - All SQL queries are strictly parameterized (`?` bindings).
 * - Transactions only wrap short local SQLite state transitions - NEVER external HTTP calls.
 * - Uses `attempt_count` as a fencing token so a stale worker cannot overwrite a newer lease.
 * - Preserves `RESEND_ACCEPTED`, `MANUAL_REVIEW`, active `PROCESSING` leases, and active
 *   `RETRYABLE_UNCERTAIN` windows during retention cleanup.
 */

import {
  CLEANUP_BATCH_SIZE,
  IDEMPOTENCY_LEASE_MS,
  isValidFingerprint,
  isValidOperation,
  isValidUpdateIdString,
  RESEND_RETRY_SAFE_WINDOW_MS,
  RETENTION_TERMINAL_MS,
  TelegramIdempotencyOperation,
  TelegramIdempotencyStatus,
} from "./telegramIdempotency";

export const TELEGRAM_IDEMPOTENCY_SCHEMA_VERSION = 1;
const RESEND_MESSAGE_ID_RE = /^[A-Za-z0-9._-]{1,128}$/;

export interface SqlCursorLike {
  toArray(): Record<string, unknown>[];
}

export interface SqlStorageLike {
  exec(query: string, ...bindings: unknown[]): SqlCursorLike;
}

export type TransactionSyncFn = <T>(fn: () => T) => T;

export interface IdempotencyRecordRow {
  update_id: string;
  operation: TelegramIdempotencyOperation;
  status: TelegramIdempotencyStatus;
  payload_fingerprint: string;
  first_seen_at: number;
  first_attempt_at: number;
  updated_at: number;
  lease_until: number | null;
  retry_safe_until: number;
  attempt_count: number;
  resend_message_id: string | null;
  schema_version: number;
}

export interface ClaimUpdateInput {
  updateId: string;
  operation: TelegramIdempotencyOperation;
  fingerprint: string;
  nowMs?: number;
  leaseMs?: number;
  retryWindowMs?: number;
}

export type ClaimUpdateResult =
  | {
      outcome: "CLAIMED";
      updateId: string;
      attemptCount: number;
      leaseUntil: number;
      retrySafeUntil: number;
      isRetry: boolean;
    }
  | {
      outcome: "DUPLICATE_ACCEPTED";
      updateId: string;
      resendMessageId: string | null;
    }
  | {
      outcome: "IN_PROGRESS";
      updateId: string;
      leaseUntil: number;
    }
  | {
      outcome: "FAILED_PERMANENT";
      updateId: string;
    }
  | {
      outcome: "MANUAL_REVIEW";
      updateId: string;
      reason: "ALREADY_MANUAL_REVIEW" | "FINGERPRINT_MISMATCH" | "RETRY_WINDOW_EXPIRED";
    }
  | {
      outcome: "INVALID_INPUT";
      error: "INVALID_UPDATE_ID" | "INVALID_OPERATION" | "INVALID_FINGERPRINT";
    };

export interface RecordAcceptedInput {
  updateId: string;
  fingerprint: string;
  messageId: string | null;
  nowMs?: number;
}

export interface RecordOutcomeInput {
  updateId: string;
  fingerprint: string;
  expectedAttempt: number;
  nextStatus: "RETRYABLE_UNCERTAIN" | "FAILED_PERMANENT" | "MANUAL_REVIEW";
  nowMs?: number;
}

export interface RecordTransitionResult {
  ok: boolean;
  status?: TelegramIdempotencyStatus;
  reason?:
    | "UPDATED"
    | "ALREADY_ACCEPTED"
    | "NOT_FOUND"
    | "FINGERPRINT_MISMATCH"
    | "STALE_ATTEMPT"
    | "INVALID_INPUT"
    | "TERMINAL_STATE_LOCKED";
}

export interface IdempotencyDiagnostics {
  storageActive: true;
  schemaVersion: number;
  acceptedCount: number;
  pendingCount: number;
  manualReviewCount: number;
  failedPermanentCount: number;
  lastAcceptedAt: number | null;
}

export interface DurableTelegramIdempotencyStore {
  claimUpdate(input: ClaimUpdateInput): Promise<ClaimUpdateResult>;
  recordResendAccepted(input: RecordAcceptedInput): Promise<RecordTransitionResult>;
  recordResendOutcome(input: RecordOutcomeInput): Promise<RecordTransitionResult>;
  getDiagnostics(): Promise<IdempotencyDiagnostics>;
}

const SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS telegram_idempotency (
    update_id TEXT PRIMARY KEY,
    operation TEXT NOT NULL CHECK (operation IN ('email_reply')),
    status TEXT NOT NULL CHECK (status IN ('PROCESSING', 'RESEND_ACCEPTED', 'RETRYABLE_UNCERTAIN', 'FAILED_PERMANENT', 'MANUAL_REVIEW')),
    payload_fingerprint TEXT NOT NULL,
    first_seen_at INTEGER NOT NULL,
    first_attempt_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    lease_until INTEGER,
    retry_safe_until INTEGER NOT NULL,
    attempt_count INTEGER NOT NULL CHECK (attempt_count >= 1),
    resend_message_id TEXT,
    schema_version INTEGER NOT NULL DEFAULT 1 CHECK (schema_version >= 1)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tg_idem_status_updated ON telegram_idempotency (status, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_tg_idem_lease ON telegram_idempotency (status, lease_until)`,
];

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function asRow(raw: Record<string, unknown> | undefined): IdempotencyRecordRow | null {
  if (!raw) return null;
  return {
    update_id: String(raw.update_id),
    operation: String(raw.operation) as TelegramIdempotencyOperation,
    status: String(raw.status) as TelegramIdempotencyStatus,
    payload_fingerprint: String(raw.payload_fingerprint),
    first_seen_at: Number(raw.first_seen_at),
    first_attempt_at: Number(raw.first_attempt_at),
    updated_at: Number(raw.updated_at),
    lease_until: raw.lease_until === null || raw.lease_until === undefined ? null : Number(raw.lease_until),
    retry_safe_until: Number(raw.retry_safe_until),
    attempt_count: Number(raw.attempt_count),
    resend_message_id:
      raw.resend_message_id === null || raw.resend_message_id === undefined
        ? null
        : String(raw.resend_message_id),
    schema_version: Number(raw.schema_version),
  };
}

function sanitizeMessageId(messageId: string | null | undefined): string | null {
  if (typeof messageId !== "string") return null;
  const trimmed = messageId.trim();
  return RESEND_MESSAGE_ID_RE.test(trimmed) ? trimmed : null;
}

export class TelegramIdempotencyCore {
  private readonly sql: SqlStorageLike;
  private readonly tx: TransactionSyncFn;

  constructor(sql: SqlStorageLike, transactionSync?: TransactionSyncFn) {
    this.sql = sql;
    this.tx = transactionSync ?? ((fn) => fn());
  }

  ensureSchema(): void {
    this.tx(() => {
      for (const stmt of SCHEMA_STATEMENTS) {
        this.sql.exec(stmt);
      }
    });
  }

  getRecord(updateId: string): IdempotencyRecordRow | null {
    if (!isValidUpdateIdString(updateId)) return null;
    const rows = this.sql
      .exec(
        `SELECT update_id, operation, status, payload_fingerprint, first_seen_at, first_attempt_at,
                updated_at, lease_until, retry_safe_until, attempt_count, resend_message_id, schema_version
         FROM telegram_idempotency
         WHERE update_id = ?`,
        updateId
      )
      .toArray();
    return asRow(rows[0]);
  }

  claimUpdate(input: ClaimUpdateInput): ClaimUpdateResult {
    if (!isValidUpdateIdString(input.updateId)) {
      return { outcome: "INVALID_INPUT", error: "INVALID_UPDATE_ID" };
    }
    if (!isValidOperation(input.operation)) {
      return { outcome: "INVALID_INPUT", error: "INVALID_OPERATION" };
    }
    if (!isValidFingerprint(input.fingerprint)) {
      return { outcome: "INVALID_INPUT", error: "INVALID_FINGERPRINT" };
    }

    const nowMs = typeof input.nowMs === "number" && Number.isFinite(input.nowMs) ? Math.floor(input.nowMs) : Date.now();
    const leaseMs =
      typeof input.leaseMs === "number" && Number.isFinite(input.leaseMs) && input.leaseMs >= 1_000
        ? Math.floor(input.leaseMs)
        : IDEMPOTENCY_LEASE_MS;
    const retryWindowMs =
      typeof input.retryWindowMs === "number" &&
      Number.isFinite(input.retryWindowMs) &&
      input.retryWindowMs >= 1_000 &&
      input.retryWindowMs <= RESEND_RETRY_SAFE_WINDOW_MS
        ? Math.floor(input.retryWindowMs)
        : RESEND_RETRY_SAFE_WINDOW_MS;

    return this.tx<ClaimUpdateResult>(() => {
      const existing = this.getRecord(input.updateId);

      // Scenario 1: New update -> atomic insert as PROCESSING
      if (!existing) {
        const leaseUntil = nowMs + leaseMs;
        const retrySafeUntil = nowMs + retryWindowMs;
        this.sql.exec(
          `INSERT INTO telegram_idempotency (
            update_id, operation, status, payload_fingerprint,
            first_seen_at, first_attempt_at, updated_at,
            lease_until, retry_safe_until, attempt_count,
            resend_message_id, schema_version
          ) VALUES (?, ?, 'PROCESSING', ?, ?, ?, ?, ?, ?, 1, NULL, ?)`,
          input.updateId,
          input.operation,
          input.fingerprint,
          nowMs,
          nowMs,
          nowMs,
          leaseUntil,
          retrySafeUntil,
          TELEGRAM_IDEMPOTENCY_SCHEMA_VERSION
        );
        return {
          outcome: "CLAIMED",
          updateId: input.updateId,
          attemptCount: 1,
          leaseUntil,
          retrySafeUntil,
          isRetry: false,
        };
      }

      const fpMatch =
        existing.operation === input.operation &&
        constantTimeHexEqual(existing.payload_fingerprint, input.fingerprint);

      // Fingerprint mismatch: NEVER send email and NEVER rotate idempotency key
      if (!fpMatch) {
        if (existing.status === "PROCESSING" || existing.status === "RETRYABLE_UNCERTAIN") {
          this.sql.exec(
            `UPDATE telegram_idempotency
             SET status = 'MANUAL_REVIEW', updated_at = ?, lease_until = NULL
             WHERE update_id = ?`,
            nowMs,
            input.updateId
          );
        }
        return {
          outcome: "MANUAL_REVIEW",
          updateId: input.updateId,
          reason: "FINGERPRINT_MISMATCH",
        };
      }

      // Scenario 2: Already accepted by Resend -> idempotent 200 duplicate
      if (existing.status === "RESEND_ACCEPTED") {
        return {
          outcome: "DUPLICATE_ACCEPTED",
          updateId: input.updateId,
          resendMessageId: existing.resend_message_id,
        };
      }

      // Scenario 6: Permanent failure -> never auto-retry
      if (existing.status === "FAILED_PERMANENT") {
        return {
          outcome: "FAILED_PERMANENT",
          updateId: input.updateId,
        };
      }

      // Scenario 7: Manual review -> never auto-send or auto-unlock
      if (existing.status === "MANUAL_REVIEW") {
        return {
          outcome: "MANUAL_REVIEW",
          updateId: input.updateId,
          reason: "ALREADY_MANUAL_REVIEW",
        };
      }

      // Scenario 3: PROCESSING with active lease -> do not steal lease or call Resend
      if (existing.status === "PROCESSING" && existing.lease_until !== null && existing.lease_until > nowMs) {
        return {
          outcome: "IN_PROGRESS",
          updateId: input.updateId,
          leaseUntil: existing.lease_until,
        };
      }

      // Scenarios 4 & 5: Expired PROCESSING lease OR RETRYABLE_UNCERTAIN
      // Check 23-hour safe retry window strictly before allowing retry
      if (nowMs >= existing.retry_safe_until) {
        this.sql.exec(
          `UPDATE telegram_idempotency
           SET status = 'MANUAL_REVIEW', updated_at = ?, lease_until = NULL
           WHERE update_id = ?`,
          nowMs,
          input.updateId
        );
        return {
          outcome: "MANUAL_REVIEW",
          updateId: input.updateId,
          reason: "RETRY_WINDOW_EXPIRED",
        };
      }

      const nextAttempt = existing.attempt_count + 1;
      const nextLeaseUntil = nowMs + leaseMs;
      this.sql.exec(
        `UPDATE telegram_idempotency
         SET status = 'PROCESSING', updated_at = ?, lease_until = ?, attempt_count = ?
         WHERE update_id = ?`,
        nowMs,
        nextLeaseUntil,
        nextAttempt,
        input.updateId
      );
      return {
        outcome: "CLAIMED",
        updateId: input.updateId,
        attemptCount: nextAttempt,
        leaseUntil: nextLeaseUntil,
        retrySafeUntil: existing.retry_safe_until,
        isRetry: true,
      };
    });
  }

  recordResendAccepted(input: RecordAcceptedInput): RecordTransitionResult {
    if (!isValidUpdateIdString(input.updateId) || !isValidFingerprint(input.fingerprint)) {
      return { ok: false, reason: "INVALID_INPUT" };
    }
    const nowMs = typeof input.nowMs === "number" && Number.isFinite(input.nowMs) ? Math.floor(input.nowMs) : Date.now();
    const safeMsgId = sanitizeMessageId(input.messageId);

    return this.tx<RecordTransitionResult>(() => {
      const existing = this.getRecord(input.updateId);
      if (!existing) {
        return { ok: false, reason: "NOT_FOUND" };
      }
      if (!constantTimeHexEqual(existing.payload_fingerprint, input.fingerprint)) {
        return { ok: false, status: existing.status, reason: "FINGERPRINT_MISMATCH" };
      }
      if (existing.status === "RESEND_ACCEPTED") {
        return { ok: true, status: "RESEND_ACCEPTED", reason: "ALREADY_ACCEPTED" };
      }

      this.sql.exec(
        `UPDATE telegram_idempotency
         SET status = 'RESEND_ACCEPTED',
             updated_at = ?,
             lease_until = NULL,
             resend_message_id = COALESCE(?, resend_message_id)
         WHERE update_id = ?`,
        nowMs,
        safeMsgId,
        input.updateId
      );
      return { ok: true, status: "RESEND_ACCEPTED", reason: "UPDATED" };
    });
  }

  recordResendOutcome(input: RecordOutcomeInput): RecordTransitionResult {
    if (
      !isValidUpdateIdString(input.updateId) ||
      !isValidFingerprint(input.fingerprint) ||
      !Number.isSafeInteger(input.expectedAttempt) ||
      input.expectedAttempt < 1
    ) {
      return { ok: false, reason: "INVALID_INPUT" };
    }
    const allowedTargets = new Set(["RETRYABLE_UNCERTAIN", "FAILED_PERMANENT", "MANUAL_REVIEW"]);
    if (!allowedTargets.has(input.nextStatus)) {
      return { ok: false, reason: "INVALID_INPUT" };
    }
    const nowMs = typeof input.nowMs === "number" && Number.isFinite(input.nowMs) ? Math.floor(input.nowMs) : Date.now();

    return this.tx<RecordTransitionResult>(() => {
      const existing = this.getRecord(input.updateId);
      if (!existing) {
        return { ok: false, reason: "NOT_FOUND" };
      }
      if (!constantTimeHexEqual(existing.payload_fingerprint, input.fingerprint)) {
        return { ok: false, status: existing.status, reason: "FINGERPRINT_MISMATCH" };
      }
      if (existing.status === "RESEND_ACCEPTED" || existing.status === "FAILED_PERMANENT" || existing.status === "MANUAL_REVIEW") {
        return { ok: false, status: existing.status, reason: "TERMINAL_STATE_LOCKED" };
      }
      if (existing.attempt_count !== input.expectedAttempt) {
        return { ok: false, status: existing.status, reason: "STALE_ATTEMPT" };
      }

      // If retry window has already expired when recording RETRYABLE_UNCERTAIN, promote straight to MANUAL_REVIEW
      const finalStatus: TelegramIdempotencyStatus =
        input.nextStatus === "RETRYABLE_UNCERTAIN" && nowMs >= existing.retry_safe_until
          ? "MANUAL_REVIEW"
          : input.nextStatus;

      this.sql.exec(
        `UPDATE telegram_idempotency
         SET status = ?, updated_at = ?, lease_until = NULL
         WHERE update_id = ?`,
        finalStatus,
        nowMs,
        input.updateId
      );
      return { ok: true, status: finalStatus, reason: "UPDATED" };
    });
  }

  /**
   * Idempotent batch cleanup obeying strict retention rules:
   * - Deletes ONLY `RESEND_ACCEPTED` and `FAILED_PERMANENT` older than 180 days.
   * - NEVER deletes `MANUAL_REVIEW`, active `PROCESSING` leases, or `RETRYABLE_UNCERTAIN`.
   */
  cleanupExpiredBatch(nowMs = Date.now(), batchSize = CLEANUP_BATCH_SIZE): {
    deletedCount: number;
    hasMore: boolean;
  } {
    const safeNow = Math.floor(nowMs);
    const safeBatch = Math.max(1, Math.min(500, Math.floor(batchSize)));
    const cutoff = safeNow - RETENTION_TERMINAL_MS;

    return this.tx(() => {
      const candidates = this.sql
        .exec(
          `SELECT update_id FROM telegram_idempotency
           WHERE status IN ('RESEND_ACCEPTED', 'FAILED_PERMANENT')
             AND updated_at < ?
           ORDER BY updated_at ASC
           LIMIT ?`,
          cutoff,
          safeBatch
        )
        .toArray();

      if (candidates.length === 0) {
        return { deletedCount: 0, hasMore: false };
      }

      let deletedCount = 0;
      for (const row of candidates) {
        const id = String(row.update_id);
        this.sql.exec(
          `DELETE FROM telegram_idempotency
           WHERE update_id = ?
             AND status IN ('RESEND_ACCEPTED', 'FAILED_PERMANENT')
             AND updated_at < ?`,
          id,
          cutoff
        );
        deletedCount++;
      }

      return {
        deletedCount,
        hasMore: candidates.length === safeBatch,
      };
    });
  }

  /**
   * Returns aggregate operational counts containing ZERO PII, ZERO emails, and ZERO update IDs.
   */
  getDiagnostics(): IdempotencyDiagnostics {
    const statusRows = this.sql
      .exec(`SELECT status, COUNT(*) AS cnt FROM telegram_idempotency GROUP BY status`)
      .toArray();

    let acceptedCount = 0;
    let pendingCount = 0;
    let manualReviewCount = 0;
    let failedPermanentCount = 0;

    for (const r of statusRows) {
      const status = String(r.status);
      const cnt = Number(r.cnt) || 0;
      if (status === "RESEND_ACCEPTED") acceptedCount += cnt;
      else if (status === "PROCESSING" || status === "RETRYABLE_UNCERTAIN") pendingCount += cnt;
      else if (status === "MANUAL_REVIEW") manualReviewCount += cnt;
      else if (status === "FAILED_PERMANENT") failedPermanentCount += cnt;
    }

    const lastRows = this.sql
      .exec(
        `SELECT MAX(updated_at) AS last_at FROM telegram_idempotency WHERE status = 'RESEND_ACCEPTED'`
      )
      .toArray();
    const rawLast = lastRows[0]?.last_at;
    const lastAcceptedAt =
      rawLast === null || rawLast === undefined ? null : Number(rawLast);

    return {
      storageActive: true,
      schemaVersion: TELEGRAM_IDEMPOTENCY_SCHEMA_VERSION,
      acceptedCount,
      pendingCount,
      manualReviewCount,
      failedPermanentCount,
      lastAcceptedAt: lastAcceptedAt !== null && Number.isFinite(lastAcceptedAt) ? lastAcceptedAt : null,
    };
  }
}
