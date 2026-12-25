/**
 * Phase 23 AI Agent Capabilities & Human Handoff - Core Types, Fail-Closed Feature Flags,
 * Conservative Server Limits, Tool Registry Metadata, Lead & Handoff Models.
 *
 * Security invariants:
 * - All 5 agent feature flags default strictly to `false` (fail-closed).
 * - Flags are read strictly from server environment variables (never localStorage/query/body).
 * - Side-effect tools require explicit confirmation and server-side allowlist checks.
 * - Zero secrets, API keys, raw session tokens, or full private chats in audit events.
 */

import type { ManagedAiProviderId } from "./aiProviderRegistry";

export type AgentToolCategory =
  | "knowledge"
  | "business_info"
  | "customer_support"
  | "lead_capture"
  | "human_handoff"
  | "notifications"
  | "integrations";

export type AgentSideEffectLevel =
  | "READ_ONLY"
  | "INTERNAL_WRITE"
  | "EXTERNAL_SIDE_EFFECT";

export type AgentToolId =
  | "search_knowledge_base"
  | "get_business_information"
  | "search_products_and_services"
  | "get_faq_answer"
  | "create_customer_lead"
  | "request_human_handoff"
  | "get_handoff_status";

export type AgentFeatureFlags = {
  AI_AGENT_TOOLS_ENABLED: boolean;
  AI_LEAD_CAPTURE_ENABLED: boolean;
  AI_HUMAN_HANDOFF_ENABLED: boolean;
  AI_NOTIFICATIONS_ENABLED: boolean;
  AI_AUTOMATIONS_ENABLED: boolean;
};

export const DEFAULT_AGENT_FLAGS: Readonly<AgentFeatureFlags> = {
  AI_AGENT_TOOLS_ENABLED: false,
  AI_LEAD_CAPTURE_ENABLED: false,
  AI_HUMAN_HANDOFF_ENABLED: false,
  AI_NOTIFICATIONS_ENABLED: false,
  AI_AUTOMATIONS_ENABLED: false,
};

function parseStrictBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  const n = raw.trim().toLowerCase();
  if (n === "true" || n === "1") return true;
  if (n === "false" || n === "0") return false;
  return fallback;
}

export function readAgentFeatureFlags(
  env: Record<string, string | undefined> = process.env
): AgentFeatureFlags {
  return {
    AI_AGENT_TOOLS_ENABLED: parseStrictBool(
      env.AI_AGENT_TOOLS_ENABLED,
      DEFAULT_AGENT_FLAGS.AI_AGENT_TOOLS_ENABLED
    ),
    AI_LEAD_CAPTURE_ENABLED: parseStrictBool(
      env.AI_LEAD_CAPTURE_ENABLED,
      DEFAULT_AGENT_FLAGS.AI_LEAD_CAPTURE_ENABLED
    ),
    AI_HUMAN_HANDOFF_ENABLED: parseStrictBool(
      env.AI_HUMAN_HANDOFF_ENABLED,
      DEFAULT_AGENT_FLAGS.AI_HUMAN_HANDOFF_ENABLED
    ),
    AI_NOTIFICATIONS_ENABLED: parseStrictBool(
      env.AI_NOTIFICATIONS_ENABLED,
      DEFAULT_AGENT_FLAGS.AI_NOTIFICATIONS_ENABLED
    ),
    AI_AUTOMATIONS_ENABLED: parseStrictBool(
      env.AI_AUTOMATIONS_ENABLED,
      DEFAULT_AGENT_FLAGS.AI_AUTOMATIONS_ENABLED
    ),
  };
}

export interface AgentLimitsConfig {
  maxToolCallsPerConversation: number;
  maxToolCallsPerAssistantDaily: number;
  maxLeadsPerAssistantDaily: number;
  maxHandoffsPerAssistantDaily: number;
  maxSubmissionsPerSession: number;
  maxRequestsPerMinute: number;
  maxArgumentBytes: number;
  maxNotificationsPerHour: number;
  confirmationTtlMs: number;
}

export const DEFAULT_AGENT_LIMITS: Readonly<AgentLimitsConfig> = {
  maxToolCallsPerConversation: 12,
  maxToolCallsPerAssistantDaily: 250,
  maxLeadsPerAssistantDaily: 50,
  maxHandoffsPerAssistantDaily: 30,
  maxSubmissionsPerSession: 5,
  maxRequestsPerMinute: 12,
  maxArgumentBytes: 8 * 1024,
  maxNotificationsPerHour: 20,
  confirmationTtlMs: 10 * 60_000, // 10 minutes
};

export interface JsonSchemaFieldSpec {
  type: "string" | "number" | "boolean";
  required?: boolean;
  maxLength?: number;
  minLength?: number;
  enumValues?: readonly string[];
  description: string;
}

export interface AgentToolDefinition {
  toolId: AgentToolId;
  displayName: string;
  description: string;
  category: AgentToolCategory;
  inputSchema: Record<string, JsonSchemaFieldSpec>;
  outputSchema: Record<string, string>;
  permissionScope: "public_session" | "owner_only" | "admin_only";
  executionMode: "sync_read" | "confirmed_write";
  sideEffectLevel: AgentSideEffectLevel;
  confirmationRequired: boolean;
  enabled: boolean;
  allowedProviders: readonly ManagedAiProviderId[];
  timeoutMs: number;
  maxRetries: number;
  rateLimitPerMinute: number;
  auditPolicy: "metadata_only" | "lead_minimal";
  requiredFlag: keyof AgentFeatureFlags;
}

export type LeadStatus =
  | "new"
  | "reviewed"
  | "assigned"
  | "contacted"
  | "pending"
  | "resolved"
  | "rejected"
  | "spam";

export const LEAD_STATUS_VALUES: readonly LeadStatus[] = [
  "new",
  "reviewed",
  "assigned",
  "contacted",
  "pending",
  "resolved",
  "rejected",
  "spam",
];

export type ContactMethod = "email" | "phone" | "either";

export interface CustomerLeadRecord {
  leadId: string;
  idempotencyKey: string;
  ownerUid: string;
  assistantId: string;
  tenantScope: string;
  conversationId: string;
  sessionHash: string;
  name: string;
  email: string | null;
  phone: string | null;
  subject: string;
  message: string;
  preferredContactMethod: ContactMethod;
  consentGranted: true;
  consentTextVersion: string;
  consentGrantedAt: string;
  marketingConsent: false;
  status: LeadStatus;
  assignedTo: string | null;
  unreadByOwner?: boolean;
  notes: CaseNoteRecord[];
  statusHistory: CaseStatusChangeRecord[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type HandoffStatus =
  | "new"
  | "requested"
  | "waiting_for_human"
  | "accepted"
  | "in_progress"
  | "pending"
  | "resolved"
  | "closed";

export const HANDOFF_STATUS_VALUES: readonly HandoffStatus[] = [
  "new",
  "requested",
  "waiting_for_human",
  "accepted",
  "in_progress",
  "pending",
  "resolved",
  "closed",
];

export type HandoffPriority = "low" | "normal" | "high" | "urgent";

export interface CaseNoteRecord {
  noteId: string;
  authorUid: string;
  text: string;
  createdAt: string;
}

export interface CaseStatusChangeRecord {
  fromStatus: string;
  toStatus: string;
  actorUid: string;
  reason: string;
  changedAt: string;
}

export interface HumanHandoffRecord {
  handoffId: string;
  idempotencyKey: string;
  ownerUid: string;
  assistantId: string;
  tenantScope: string;
  conversationId: string;
  sessionHash: string;
  reason: string;
  priority: HandoffPriority;
  subject: string;
  aiSummary: string;
  aiSummaryVerified: false;
  requestedContactMethod: ContactMethod;
  contactEmail: string | null;
  contactPhone: string | null;
  consentGranted: true;
  consentTextVersion: string;
  consentGrantedAt: string;
  status: HandoffStatus;
  assignedTo: string | null;
  unreadByOwner?: boolean;
  notes: CaseNoteRecord[];
  statusHistory: CaseStatusChangeRecord[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface AgentToolPermissionSettings {
  assistantId: string;
  ownerUid: string;
  enabledTools: Record<AgentToolId, boolean>;
  updatedAt: string;
}

export interface NotificationChannelConfig {
  assistantId: string;
  ownerUid: string;
  emailEnabled: boolean;
  emailRecipient: string | null;
  telegramEnabled: boolean;
  telegramChatId: string | null;
  requireOwnerApprovalBeforeSend: boolean;
  lastDeliveryAt: string | null;
  lastError: string | null;
  updatedAt: string;
}

export interface NotificationDeliveryRecord {
  deliveryId: string;
  idempotencyKey: string;
  assistantId: string;
  tenantScope: string;
  channel: "email_resend" | "telegram" | "internal_inbox";
  eventType: "lead_created" | "handoff_created";
  targetRefId: string;
  status: "queued" | "pending_approval" | "sent" | "failed" | "dead_letter" | "skipped_unconfigured";
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgentAuditEvent {
  eventId: string;
  toolId: string;
  operationId: string;
  assistantId: string;
  ownerUid: string;
  conversationId: string;
  sessionHash: string;
  executionStatus:
    | "ok"
    | "rejected_schema"
    | "rejected_permission"
    | "rejected_confirmation"
    | "rejected_limit"
    | "rejected_kill_switch"
    | "timeout"
    | "error";
  approvalStatus: "not_required" | "pending" | "confirmed" | "denied" | "replayed";
  latencyMs: number;
  errorCode: string | null;
  timestamp: string;
}

export interface AgentAdminPolicy {
  globalToolKillSwitch: boolean;
  globalSideEffectKillSwitch: boolean;
  leadCaptureKillSwitch: boolean;
  notificationsKillSwitch: boolean;
  disabledTools: AgentToolId[];
  suspendedAssistantIds: string[];
  limits: AgentLimitsConfig;
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_AGENT_ADMIN_POLICY: Readonly<AgentAdminPolicy> = {
  globalToolKillSwitch: false,
  globalSideEffectKillSwitch: false,
  leadCaptureKillSwitch: false,
  notificationsKillSwitch: false,
  disabledTools: [],
  suspendedAssistantIds: [],
  limits: { ...DEFAULT_AGENT_LIMITS },
  updatedAt: "2026-12-24T00:00:00.000Z",
  updatedBy: "system_default",
};

export const PRIVACY_CONSENT_TEXT_VERSION = "2026-12-lead-v1";

export const PROPOSED_LEAD_CONSENT_COPY_PL =
  "Wyrazam zgode na przekazanie powyzszych danych kontaktowych i tresci zapytania wylacznie wlascicielowi tego asystenta w celu udzielenia odpowiedzi. Zgoda nie obejmuje marketingu.";
