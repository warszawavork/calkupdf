/**
 * Phase 21 Public Assistant Publishing, High-Entropy Bearer Tokens,
 * Visitor Sessions, Conversations & Retention Store.
 *
 * Security & privacy invariants:
 * - Raw public ID tokens (256-bit CSPRNG entropy) are hashed with SHA-256 before storage;
 *   never logged, never sequential, never derived from Firebase UID or email.
 * - Public DTO (`PublicAssistantDto`) NEVER contains `ownerUid`, `assistantId`,
 *   internal email, private company notes, provider config, or secret binding names.
 * - Visitor sessions use opaque random IDs without browser fingerprinting or raw IP storage.
 * - Default retention is short/minimal (`ephemeral` or `limited_24h` or `none`).
 * - Conversations are isolated per `(assistantId, sessionHash)`.
 */

import type { ManagedAiProviderId } from "./aiProviderRegistry";
import {
  DEFAULT_RUNTIME_QUOTA_POLICY,
  InMemoryQuotaStore,
  type RuntimeQuotaPolicy,
} from "./aiRuntimeQuotas";
import type { AssistantProfileRecord } from "./assistantStudioTypes";
import { getRoleLabel } from "./assistantStudioTypes";

export type AssistantPublicationStatus =
  | "draft"
  | "unpublished"
  | "published"
  | "suspended"
  | "revoked";

export type ConversationRetentionMode = "none" | "ephemeral" | "limited_24h";

export interface AssistantPublicationRecord {
  assistantId: string;
  ownerUid: string;
  status: AssistantPublicationStatus;
  publicTokenHash: string | null;
  tokenPrefix: string | null; // non-sensitive 6-char UI hint only
  termsAcceptedAt: string | null;
  retentionMode: ConversationRetentionMode;
  publishedAt: string | null;
  updatedAt: string;
  revokedReason: string | null;
}

/**
 * Strictly sanitized DTO safe to return to unauthenticated customers on `/a/[publicId]`.
 * Zero `ownerUid`, zero `assistantId`, zero provider/secret info, zero internal emails.
 */
export interface PublicAssistantDto {
  displayName: string;
  roleLabel: string;
  shortDescription: string;
  avatarTone: "amber" | "sage" | "graphite" | "slate";
  greeting: string;
  sampleQuestions: string[];
  language: string;
  aiDisclosure: string;
  limitationsNote: string;
  retentionMode: ConversationRetentionMode;
  streamingSupported: boolean;
}

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  provider?: ManagedAiProviderId;
  model?: string;
  inputTokens?: number | null;
  outputTokens?: number | null;
  usageSource?: "provider_reported" | "estimated" | "missing";
}

export interface ConversationRecord {
  conversationId: string;
  assistantId: string;
  ownerUid: string;
  sessionHash: string;
  messages: ConversationMessage[];
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  status: "active" | "closed" | "deleted";
}

export interface RuntimeAdminAuditEvent {
  id: string;
  actorUid: string;
  action:
    | "kill_switch_updated"
    | "provider_kill_switch_updated"
    | "assistant_suspended"
    | "assistant_restored"
    | "limits_updated"
    | "admin_test_executed";
  target: string;
  reason: string;
  createdAt: string;
}

export const AI_DISCLOSURE_TEXT_PL =
  "Rozmawiasz z asystentem AI. Odpowiedzi sa generowane automatycznie i moga wymagac weryfikacji.";

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Generates a 256-bit cryptographically random public assistant bearer token.
 */
export function generateOpaquePublicToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

/**
 * Validates format of an incoming public assistant token (prevents path injection).
 */
export function isValidOpaquePublicToken(raw: string): boolean {
  return /^[A-Za-z0-9_-]{32,64}$/.test(raw);
}

/**
 * Computes SHA-256 hex hash of a public token, session ID, or rotating IP salt value.
 */
export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(digest));
}

export function generateOpaqueSessionId(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return `sess_${bytesToBase64Url(bytes)}`;
}

export function isValidOpaqueSessionId(raw: string): boolean {
  return /^sess_[A-Za-z0-9_-]{24,48}$/.test(raw);
}

export function generateConversationId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `conv_${bytesToBase64Url(bytes)}`;
}

/**
 * Computes conversation expiry based on owner's retention setting.
 */
export function computeConversationExpiryIso(
  mode: ConversationRetentionMode,
  nowMs = Date.now()
): string {
  if (mode === "none") return new Date(nowMs).toISOString();
  if (mode === "limited_24h") return new Date(nowMs + 24 * 60 * 60_000).toISOString();
  // ephemeral: 2 hours
  return new Date(nowMs + 2 * 60 * 60_000).toISOString();
}

/**
 * Projects a saved Phase 20 AssistantProfileRecord into a strictly sanitized public DTO.
 */
export function toPublicAssistantDto(
  record: AssistantProfileRecord,
  retentionMode: ConversationRetentionMode,
  streamingSupported: boolean
): PublicAssistantDto {
  const { profile } = record;
  const sampleQuestions = profile.faq
    .slice(0, 4)
    .map((f) => f.question.trim())
    .filter(Boolean);

  return {
    displayName: profile.name.trim(),
    roleLabel: getRoleLabel(profile.roleCategory, profile.customRoleTitle),
    shortDescription: profile.roleDescription.trim().slice(0, 260),
    avatarTone: profile.avatarTone,
    greeting:
      profile.greeting.trim() ||
      "Dzien dobry! W czym moge dzis pomoc? Pamietaj, ze rozmawiasz z asystentem AI.",
    sampleQuestions,
    language: profile.language,
    aiDisclosure: AI_DISCLOSURE_TEXT_PL,
    limitationsNote:
      profile.fallbackBehavior.trim().slice(0, 220) ||
      "Asystent odpowiada wylacznie na podstawie przekazanych informacji i nie zastepuje porady specjalisty.",
    retentionMode,
    streamingSupported,
  };
}

/**
 * Process-local runtime state store (publications, conversations, quota policy, audit).
 * Used deterministically in tests and fail-closed preview mode.
 * Production multi-isolate deployment must back this with Durable Objects SQLite or
 * verified Firestore rules before enabling AI_PUBLIC_CHAT_ENABLED.
 */
export class AiRuntimeStateStore {
  readonly quotaStore = new InMemoryQuotaStore();
  private policy: RuntimeQuotaPolicy = { ...DEFAULT_RUNTIME_QUOTA_POLICY };
  private readonly publications = new Map<string, AssistantPublicationRecord>();
  private readonly assistantIdByTokenHash = new Map<string, string>();
  private readonly profilesCache = new Map<string, AssistantProfileRecord>();
  private readonly conversations = new Map<string, ConversationRecord>();
  private readonly adminAudit: RuntimeAdminAuditEvent[] = [];

  getPolicy(): RuntimeQuotaPolicy {
    return {
      ...this.policy,
      providerKillSwitches: { ...this.policy.providerKillSwitches },
      providerDailyMessages: { ...this.policy.providerDailyMessages },
      quotaGroupDailyMessages: { ...this.policy.quotaGroupDailyMessages },
      keyDailyMessages: { ...this.policy.keyDailyMessages },
      suspendedAssistantIds: [...this.policy.suspendedAssistantIds],
    };
  }

  updatePolicy(next: RuntimeQuotaPolicy): void {
    this.policy = {
      ...next,
      providerKillSwitches: { ...next.providerKillSwitches },
      providerDailyMessages: { ...next.providerDailyMessages },
      quotaGroupDailyMessages: { ...next.quotaGroupDailyMessages },
      keyDailyMessages: { ...next.keyDailyMessages },
      suspendedAssistantIds: [...next.suspendedAssistantIds],
    };
  }

  upsertProfileSnapshot(record: AssistantProfileRecord): void {
    this.profilesCache.set(record.assistantId, record);
  }

  getProfileByAssistantId(assistantId: string): AssistantProfileRecord | null {
    return this.profilesCache.get(assistantId) ?? null;
  }

  getPublication(assistantId: string): AssistantPublicationRecord | null {
    return this.publications.get(assistantId) ?? null;
  }

  getPublicationByTokenHash(tokenHash: string): {
    publication: AssistantPublicationRecord;
    profile: AssistantProfileRecord;
  } | null {
    const assistantId = this.assistantIdByTokenHash.get(tokenHash);
    if (!assistantId) return null;
    const publication = this.publications.get(assistantId);
    const profile = this.profilesCache.get(assistantId);
    if (!publication || !profile) return null;
    return { publication, profile };
  }

  savePublication(pub: AssistantPublicationRecord, previousTokenHash?: string | null): void {
    if (previousTokenHash && previousTokenHash !== pub.publicTokenHash) {
      this.assistantIdByTokenHash.delete(previousTokenHash);
    }
    this.publications.set(pub.assistantId, pub);
    if (pub.publicTokenHash) {
      this.assistantIdByTokenHash.set(pub.publicTokenHash, pub.assistantId);
    }
  }

  listPublications(): AssistantPublicationRecord[] {
    return Array.from(this.publications.values());
  }

  isConversationOwnedByOtherSession(
    conversationId: string,
    assistantId: string,
    sessionHash: string,
    nowMs = Date.now()
  ): boolean {
    const existing = this.conversations.get(conversationId);
    if (!existing || existing.status === "deleted") return false;
    if (Date.parse(existing.expiresAt) <= nowMs) {
      this.conversations.delete(conversationId);
      return false;
    }
    return existing.assistantId !== assistantId || existing.sessionHash !== sessionHash;
  }

  saveConversation(conv: ConversationRecord, retentionMode: ConversationRetentionMode): boolean {
    if (retentionMode === "none") return false;
    const nowMs = Date.now();
    if (
      this.isConversationOwnedByOtherSession(
        conv.conversationId,
        conv.assistantId,
        conv.sessionHash,
        nowMs
      )
    ) {
      return false;
    }
    this.conversations.set(conv.conversationId, conv);
    // Prune expired records opportunistically
    for (const [id, item] of this.conversations.entries()) {
      if (item.status === "deleted" || Date.parse(item.expiresAt) <= nowMs) {
        this.conversations.delete(id);
      }
    }
    return true;
  }

  getConversationForSession(
    conversationId: string,
    assistantId: string,
    sessionHash: string
  ): ConversationRecord | null {
    const conv = this.conversations.get(conversationId);
    if (!conv || conv.status === "deleted") return null;
    if (conv.assistantId !== assistantId || conv.sessionHash !== sessionHash) return null;
    if (Date.parse(conv.expiresAt) <= Date.now()) {
      this.conversations.delete(conversationId);
      return null;
    }
    return conv;
  }

  deleteConversationForSession(
    conversationId: string,
    assistantId: string,
    sessionHash: string
  ): boolean {
    const conv = this.getConversationForSession(conversationId, assistantId, sessionHash);
    if (!conv) return false;
    this.conversations.delete(conversationId);
    return true;
  }

  appendAdminAudit(entry: RuntimeAdminAuditEvent): void {
    this.adminAudit.unshift(entry);
    if (this.adminAudit.length > 100) this.adminAudit.length = 100;
  }

  listAdminAudit(limit = 50): RuntimeAdminAuditEvent[] {
    return this.adminAudit.slice(0, limit);
  }
}

let sharedStore: AiRuntimeStateStore | null = null;

export function getSharedAiRuntimeStore(): AiRuntimeStateStore {
  if (!sharedStore) {
    sharedStore = new AiRuntimeStateStore();
  }
  return sharedStore;
}
