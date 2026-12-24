/**
 * Phase 23 Cryptographic One-Time Confirmation Token Flow.
 *
 * Security invariants:
 * - A model proposal CANNOT execute an INTERNAL_WRITE or EXTERNAL_SIDE_EFFECT tool directly.
 * - Every confirmation token is bound to:
 *   sessionHash + assistantId + actionId + canonical payloadHash + expiresAt + one-time nonce.
 * - Tokens are single-use (replay returns `TOKEN_ALREADY_USED`).
 * - Any tampering with payload after token issuance fails `PAYLOAD_HASH_MISMATCH`.
 * - Zero secrets exposed in token payloads; comparison uses constant-time check.
 */

import type { AgentToolId } from "./agentTypes";
import { sha256HexString } from "./knowledgeFileSecurity";

export interface PendingConfirmationAction {
  actionId: string;
  toolId: AgentToolId;
  sessionHash: string;
  assistantId: string;
  ownerUid: string;
  conversationId: string;
  payload: Record<string, unknown>;
  payloadHash: string;
  nonce: string;
  summaryTitle: string;
  summaryRecipient: string;
  summaryPurpose: string;
  summaryFields: Array<{ label: string; value: string }>;
  createdAt: string;
  expiresAtMs: number;
  status: "pending" | "consumed" | "expired" | "cancelled";
  consumedAt: string | null;
}

export interface ConfirmationTokenRecord {
  tokenHash: string;
  actionId: string;
  sessionHash: string;
  assistantId: string;
  payloadHash: string;
  nonce: string;
  expiresAtMs: number;
  used: boolean;
}

function randomHex(byteLen = 16): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

export async function hashCanonicalPayload(payload: Record<string, unknown>): Promise<string> {
  return sha256HexString(stableStringify(payload));
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export class ConfirmationTokenStore {
  private readonly actions = new Map<string, PendingConfirmationAction>();
  private readonly tokensByHash = new Map<string, ConfirmationTokenRecord>();

  async issue(params: {
    toolId: AgentToolId;
    sessionHash: string;
    assistantId: string;
    ownerUid: string;
    conversationId: string;
    payload: Record<string, unknown>;
    summaryTitle: string;
    summaryRecipient: string;
    summaryPurpose: string;
    summaryFields: Array<{ label: string; value: string }>;
    ttlMs?: number;
    nowMs?: number;
  }): Promise<{ action: PendingConfirmationAction; confirmationToken: string }> {
    const nowMs = params.nowMs ?? Date.now();
    const ttlMs = Math.max(30_000, Math.min(30 * 60_000, params.ttlMs ?? 10 * 60_000));
    const actionId = `act_${randomHex(8)}`;
    const nonce = randomHex(12);
    const payloadHash = await hashCanonicalPayload(params.payload);
    const rawToken = `cfm_${randomHex(20)}`;
    const tokenHash = await sha256HexString(
      `${rawToken}:${params.sessionHash}:${params.assistantId}:${actionId}:${payloadHash}:${nonce}`
    );

    const action: PendingConfirmationAction = {
      actionId,
      toolId: params.toolId,
      sessionHash: params.sessionHash,
      assistantId: params.assistantId,
      ownerUid: params.ownerUid,
      conversationId: params.conversationId,
      payload: JSON.parse(stableStringify(params.payload)) as Record<string, unknown>,
      payloadHash,
      nonce,
      summaryTitle: params.summaryTitle,
      summaryRecipient: params.summaryRecipient,
      summaryPurpose: params.summaryPurpose,
      summaryFields: params.summaryFields.map((f) => ({ ...f })),
      createdAt: new Date(nowMs).toISOString(),
      expiresAtMs: nowMs + ttlMs,
      status: "pending",
      consumedAt: null,
    };

    const tokenRecord: ConfirmationTokenRecord = {
      tokenHash,
      actionId,
      sessionHash: params.sessionHash,
      assistantId: params.assistantId,
      payloadHash,
      nonce,
      expiresAtMs: action.expiresAtMs,
      used: false,
    };

    this.actions.set(actionId, action);
    this.tokensByHash.set(tokenHash, tokenRecord);

    return { action, confirmationToken: rawToken };
  }

  async verifyAndConsume(params: {
    confirmationToken: string;
    actionId: string;
    sessionHash: string;
    assistantId: string;
    payload: Record<string, unknown>;
    nowMs?: number;
  }): Promise<
    | { ok: true; action: PendingConfirmationAction }
    | {
        ok: false;
        code:
          | "CONFIRMATION_MISSING"
          | "CONFIRMATION_INVALID"
          | "CONFIRMATION_EXPIRED"
          | "CONFIRMATION_REPLAYED"
          | "CONFIRMATION_CROSS_SESSION"
          | "PAYLOAD_HASH_MISMATCH";
        error: string;
      }
  > {
    const nowMs = params.nowMs ?? Date.now();
    if (!params.confirmationToken || !params.actionId) {
      return {
        ok: false,
        code: "CONFIRMATION_MISSING",
        error: "Wymagane jest jawne potwierdzenie akcji przez uzytkownika.",
      };
    }

    const action = this.actions.get(params.actionId);
    if (!action) {
      return {
        ok: false,
        code: "CONFIRMATION_INVALID",
        error: "Nieprawidlowy lub nieistniejacy identyfikator potwierdzenia.",
      };
    }

    if (!constantTimeEquals(action.sessionHash, params.sessionHash)) {
      return {
        ok: false,
        code: "CONFIRMATION_CROSS_SESSION",
        error: "Token potwierdzenia nie nalezy do biezacej sesji.",
      };
    }

    if (!constantTimeEquals(action.assistantId, params.assistantId)) {
      return {
        ok: false,
        code: "CONFIRMATION_INVALID",
        error: "Token potwierdzenia nie nalezy do tego asystenta.",
      };
    }

    if (nowMs > action.expiresAtMs) {
      action.status = "expired";
      return {
        ok: false,
        code: "CONFIRMATION_EXPIRED",
        error: "Potwierdzenie wygaslo. Zatwierdz akcje ponownie.",
      };
    }

    const candidatePayloadHash = await hashCanonicalPayload(params.payload);
    if (!constantTimeEquals(candidatePayloadHash, action.payloadHash)) {
      return {
        ok: false,
        code: "PAYLOAD_HASH_MISMATCH",
        error: "Dane zgloszenia zostaly zmienione po potwierdzeniu. Wymagane jest nowe potwierdzenie.",
      };
    }

    const expectedTokenHash = await sha256HexString(
      `${params.confirmationToken}:${params.sessionHash}:${params.assistantId}:${action.actionId}:${action.payloadHash}:${action.nonce}`
    );

    const record = this.tokensByHash.get(expectedTokenHash);
    if (!record || record.actionId !== action.actionId) {
      return {
        ok: false,
        code: "CONFIRMATION_INVALID",
        error: "Nieprawidlowy token potwierdzenia.",
      };
    }

    if (record.used || action.status === "consumed") {
      return {
        ok: false,
        code: "CONFIRMATION_REPLAYED",
        error: "Ten token potwierdzenia zostal juz wykorzystany.",
      };
    }

    record.used = true;
    action.status = "consumed";
    action.consumedAt = new Date(nowMs).toISOString();

    return { ok: true, action };
  }

  getAction(actionId: string): PendingConfirmationAction | null {
    return this.actions.get(actionId) ?? null;
  }
}
