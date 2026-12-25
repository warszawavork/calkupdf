/**
 * Phase 23 Agent Case Store (Leads, Human Handoffs, Tool Permissions, Notifications,
 * Admin Operations Policy, Quotas & Safe Metadata Audit Log).
 *
 * Persistence note:
 * - This module provides an isolated server-side in-memory store for Phase 23 development,
 *   automated tests, and fail-closed runtime readiness.
 * - Production multi-isolate persistence requires wiring the Firestore REST / Admin repository
 *   after owner approval and Firestore Rules publication (PHASE 23 does NOT modify firestore.rules).
 *
 * Security invariants:
 * - All reads/writes are strictly scoped by `tenantScope` and `assistantId`.
 * - Soft deletes immediately wipe contact PII fields (`email`, `phone`, message/summary text).
 * - Audit log entries store metadata ONLY (zero prompts, zero full chats, zero secrets, zero emails).
 * - `getHandoffStatusForSession` verifies exact `sessionHash` match to prevent cross-session probing.
 */

import { ConfirmationTokenStore } from "./agentConfirmation";
import { createDefaultOwnerToolPermissions } from "./agentToolRegistry";
import {
  DEFAULT_AGENT_ADMIN_POLICY,
  DEFAULT_AGENT_LIMITS,
  HANDOFF_STATUS_VALUES,
  LEAD_STATUS_VALUES,
  PRIVACY_CONSENT_TEXT_VERSION,
  type AgentAdminPolicy,
  type AgentAuditEvent,
  type AgentLimitsConfig,
  type AgentToolId,
  type AgentToolPermissionSettings,
  type CaseNoteRecord,
  type ContactMethod,
  type CustomerLeadRecord,
  type HandoffPriority,
  type HandoffStatus,
  type HumanHandoffRecord,
  type LeadStatus,
  type NotificationChannelConfig,
  type NotificationDeliveryRecord,
} from "./agentTypes";
import { sanitizeMultiLine, sanitizeSingleLine } from "./apiSecurity";

function randomId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `${prefix}_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}`;
}

function dayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function minuteKey(nowMs: number): string {
  return String(Math.floor(nowMs / 60_000));
}

function hourKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 13);
}

function cloneLead(l: CustomerLeadRecord): CustomerLeadRecord {
  return {
    ...l,
    notes: l.notes.map((n) => ({ ...n })),
    statusHistory: l.statusHistory.map((s) => ({ ...s })),
  };
}

function cloneHandoff(h: HumanHandoffRecord): HumanHandoffRecord {
  return {
    ...h,
    notes: h.notes.map((n) => ({ ...n })),
    statusHistory: h.statusHistory.map((s) => ({ ...s })),
  };
}

function clonePolicy(p: AgentAdminPolicy): AgentAdminPolicy {
  return {
    ...p,
    disabledTools: [...p.disabledTools],
    suspendedAssistantIds: [...p.suspendedAssistantIds],
    limits: { ...p.limits },
  };
}

export interface AgentStatsSummary {
  totalLeads: number;
  newLeads: number;
  totalHandoffs: number;
  waitingHandoffs: number;
  inProgressHandoffs: number;
  resolvedHandoffs: number;
  totalToolCalls: number;
  rejectedToolCalls: number;
  timeoutOrErrorCalls: number;
  sentNotifications: number;
  failedNotifications: number;
  deadLetterNotifications: number;
  callsByTool: Record<string, number>;
}

export class AgentCaseStore {
  readonly confirmations = new ConfirmationTokenStore();

  private readonly leads = new Map<string, CustomerLeadRecord>();
  private readonly leadIdempotency = new Map<string, string>();
  private readonly handoffs = new Map<string, HumanHandoffRecord>();
  private readonly handoffIdempotency = new Map<string, string>();

  private readonly toolPermissions = new Map<string, AgentToolPermissionSettings>();
  private readonly notificationConfigs = new Map<string, NotificationChannelConfig>();
  private readonly deliveries = new Map<string, NotificationDeliveryRecord>();
  private readonly deliveryIdempotency = new Map<string, string>();

  private adminPolicy: AgentAdminPolicy = clonePolicy(DEFAULT_AGENT_ADMIN_POLICY);
  private readonly auditLog: AgentAuditEvent[] = [];

  // Bounded counters
  private readonly convToolCalls = new Map<string, number>();
  private readonly assistantDailyCalls = new Map<string, number>();
  private readonly assistantMinuteCalls = new Map<string, number>();
  private readonly assistantDailyLeads = new Map<string, number>();
  private readonly assistantDailyHandoffs = new Map<string, number>();
  private readonly sessionSubmissions = new Map<string, number>();
  private readonly assistantHourlyNotifications = new Map<string, number>();

  private scopeKey(tenantScope: string, assistantId: string): string {
    return `${tenantScope}::${assistantId}`;
  }

  private idemKey(tenantScope: string, assistantId: string, key: string): string {
    return `${tenantScope}::${assistantId}::${key}`;
  }

  // --------------------------------------------------------------------------
  // Admin Operations Policy
  // --------------------------------------------------------------------------

  getAdminPolicy(): AgentAdminPolicy {
    return clonePolicy(this.adminPolicy);
  }

  updateAdminPolicy(params: {
    actorUid: string;
    patch: Partial<{
      globalToolKillSwitch: boolean;
      globalSideEffectKillSwitch: boolean;
      leadCaptureKillSwitch: boolean;
      notificationsKillSwitch: boolean;
      disabledTools: AgentToolId[];
      suspendedAssistantIds: string[];
      limits: Partial<AgentLimitsConfig>;
    }>;
  }): AgentAdminPolicy {
    const nextLimits: AgentLimitsConfig = { ...this.adminPolicy.limits };
    if (params.patch.limits) {
      const lim = params.patch.limits;
      if (Number.isInteger(lim.maxToolCallsPerConversation) && lim.maxToolCallsPerConversation! >= 1) {
        nextLimits.maxToolCallsPerConversation = Math.min(50, lim.maxToolCallsPerConversation!);
      }
      if (Number.isInteger(lim.maxToolCallsPerAssistantDaily) && lim.maxToolCallsPerAssistantDaily! >= 1) {
        nextLimits.maxToolCallsPerAssistantDaily = Math.min(5000, lim.maxToolCallsPerAssistantDaily!);
      }
      if (Number.isInteger(lim.maxLeadsPerAssistantDaily) && lim.maxLeadsPerAssistantDaily! >= 1) {
        nextLimits.maxLeadsPerAssistantDaily = Math.min(500, lim.maxLeadsPerAssistantDaily!);
      }
      if (Number.isInteger(lim.maxHandoffsPerAssistantDaily) && lim.maxHandoffsPerAssistantDaily! >= 1) {
        nextLimits.maxHandoffsPerAssistantDaily = Math.min(500, lim.maxHandoffsPerAssistantDaily!);
      }
      if (Number.isInteger(lim.maxSubmissionsPerSession) && lim.maxSubmissionsPerSession! >= 1) {
        nextLimits.maxSubmissionsPerSession = Math.min(20, lim.maxSubmissionsPerSession!);
      }
      if (Number.isInteger(lim.maxRequestsPerMinute) && lim.maxRequestsPerMinute! >= 1) {
        nextLimits.maxRequestsPerMinute = Math.min(120, lim.maxRequestsPerMinute!);
      }
      if (Number.isInteger(lim.maxNotificationsPerHour) && lim.maxNotificationsPerHour! >= 1) {
        nextLimits.maxNotificationsPerHour = Math.min(200, lim.maxNotificationsPerHour!);
      }
    }

    this.adminPolicy = {
      globalToolKillSwitch:
        typeof params.patch.globalToolKillSwitch === "boolean"
          ? params.patch.globalToolKillSwitch
          : this.adminPolicy.globalToolKillSwitch,
      globalSideEffectKillSwitch:
        typeof params.patch.globalSideEffectKillSwitch === "boolean"
          ? params.patch.globalSideEffectKillSwitch
          : this.adminPolicy.globalSideEffectKillSwitch,
      leadCaptureKillSwitch:
        typeof params.patch.leadCaptureKillSwitch === "boolean"
          ? params.patch.leadCaptureKillSwitch
          : this.adminPolicy.leadCaptureKillSwitch,
      notificationsKillSwitch:
        typeof params.patch.notificationsKillSwitch === "boolean"
          ? params.patch.notificationsKillSwitch
          : this.adminPolicy.notificationsKillSwitch,
      disabledTools: Array.isArray(params.patch.disabledTools)
        ? Array.from(new Set(params.patch.disabledTools))
        : [...this.adminPolicy.disabledTools],
      suspendedAssistantIds: Array.isArray(params.patch.suspendedAssistantIds)
        ? Array.from(
            new Set(
              params.patch.suspendedAssistantIds
                .map((id) => sanitizeSingleLine(id, 80))
                .filter(Boolean)
            )
          )
        : [...this.adminPolicy.suspendedAssistantIds],
      limits: nextLimits,
      updatedAt: new Date().toISOString(),
      updatedBy: params.actorUid,
    };

    return clonePolicy(this.adminPolicy);
  }

  // --------------------------------------------------------------------------
  // Tool Permission Settings (Owner)
  // --------------------------------------------------------------------------

  getToolPermissions(
    tenantScope: string,
    assistantId: string,
    ownerUid: string
  ): AgentToolPermissionSettings {
    const k = this.scopeKey(tenantScope, assistantId);
    const existing = this.toolPermissions.get(k);
    if (existing) {
      return {
        ...existing,
        enabledTools: { ...existing.enabledTools },
      };
    }
    const created = createDefaultOwnerToolPermissions(assistantId, ownerUid);
    return created;
  }

  saveToolPermissions(
    tenantScope: string,
    settings: AgentToolPermissionSettings
  ): AgentToolPermissionSettings {
    const k = this.scopeKey(tenantScope, settings.assistantId);
    const copy: AgentToolPermissionSettings = {
      assistantId: settings.assistantId,
      ownerUid: settings.ownerUid,
      enabledTools: { ...settings.enabledTools },
      updatedAt: new Date().toISOString(),
    };
    this.toolPermissions.set(k, copy);
    return { ...copy, enabledTools: { ...copy.enabledTools } };
  }

  // --------------------------------------------------------------------------
  // Notification Channel Configuration (Owner - defaults strictly OFF)
  // --------------------------------------------------------------------------

  getNotificationConfig(
    tenantScope: string,
    assistantId: string,
    ownerUid: string
  ): NotificationChannelConfig {
    const k = this.scopeKey(tenantScope, assistantId);
    const existing = this.notificationConfigs.get(k);
    if (existing) return { ...existing };
    return {
      assistantId,
      ownerUid,
      emailEnabled: false,
      emailRecipient: null,
      telegramEnabled: false,
      telegramChatId: null,
      requireOwnerApprovalBeforeSend: false,
      lastDeliveryAt: null,
      lastError: null,
      updatedAt: new Date().toISOString(),
    };
  }

  saveNotificationConfig(
    tenantScope: string,
    config: NotificationChannelConfig
  ): NotificationChannelConfig {
    const k = this.scopeKey(tenantScope, config.assistantId);
    const copy: NotificationChannelConfig = {
      ...config,
      updatedAt: new Date().toISOString(),
    };
    this.notificationConfigs.set(k, copy);
    return { ...copy };
  }

  findDeliveryByIdempotencyKey(
    tenantScope: string,
    assistantId: string,
    idempotencyKey: string
  ): NotificationDeliveryRecord | null {
    const id = this.deliveryIdempotency.get(this.idemKey(tenantScope, assistantId, idempotencyKey));
    if (!id) return null;
    const rec = this.deliveries.get(id);
    return rec ? { ...rec } : null;
  }

  saveDelivery(record: NotificationDeliveryRecord): NotificationDeliveryRecord {
    const copy = { ...record };
    this.deliveries.set(copy.deliveryId, copy);
    this.deliveryIdempotency.set(
      this.idemKey(copy.tenantScope, copy.assistantId, copy.idempotencyKey),
      copy.deliveryId
    );
    return { ...copy };
  }

  listDeliveries(
    tenantScope: string,
    assistantId: string,
    limit = 50
  ): NotificationDeliveryRecord[] {
    return Array.from(this.deliveries.values())
      .filter((d) => d.tenantScope === tenantScope && d.assistantId === assistantId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit)
      .map((d) => ({ ...d }));
  }

  // --------------------------------------------------------------------------
  // Customer Leads CRUD
  // --------------------------------------------------------------------------

  createLead(params: {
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
    nowMs?: number;
  }): { lead: CustomerLeadRecord; deduplicated: boolean } {
    const ik = this.idemKey(params.tenantScope, params.assistantId, params.idempotencyKey);
    const existingId = this.leadIdempotency.get(ik);
    if (existingId) {
      const existing = this.leads.get(existingId);
      if (existing) {
        return { lead: cloneLead(existing), deduplicated: true };
      }
    }

    const nowIso = new Date(params.nowMs ?? Date.now()).toISOString();
    const lead: CustomerLeadRecord = {
      leadId: randomId("lead"),
      idempotencyKey: params.idempotencyKey,
      ownerUid: params.ownerUid,
      assistantId: params.assistantId,
      tenantScope: params.tenantScope,
      conversationId: params.conversationId,
      sessionHash: params.sessionHash,
      name: sanitizeSingleLine(params.name, 100),
      email: params.email ? sanitizeSingleLine(params.email, 160) : null,
      phone: params.phone ? sanitizeSingleLine(params.phone, 32) : null,
      subject: sanitizeSingleLine(params.subject, 140),
      message: sanitizeMultiLine(params.message, 2000),
      preferredContactMethod: params.preferredContactMethod,
      consentGranted: true,
      consentTextVersion: PRIVACY_CONSENT_TEXT_VERSION,
      consentGrantedAt: nowIso,
      marketingConsent: false,
      status: "new",
      assignedTo: null,
      unreadByOwner: true,
      notes: [],
      statusHistory: [
        {
          fromStatus: "none",
          toStatus: "new",
          actorUid: "customer_confirmed",
          reason: "Jawnie potwierdzone zapytanie klienta.",
          changedAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
    };

    this.leads.set(lead.leadId, lead);
    this.leadIdempotency.set(ik, lead.leadId);
    return { lead: cloneLead(lead), deduplicated: false };
  }

  listLeads(
    tenantScope: string,
    assistantId: string,
    opts?: { status?: LeadStatus | "all"; search?: string }
  ): CustomerLeadRecord[] {
    const q = (opts?.search ?? "").trim().toLowerCase();
    return Array.from(this.leads.values())
      .filter((l) => {
        if (l.tenantScope !== tenantScope || l.assistantId !== assistantId) return false;
        if (l.deletedAt) return false;
        if (opts?.status && opts.status !== "all" && l.status !== opts.status) return false;
        if (q) {
          const hay = `${l.name} ${l.subject} ${l.email ?? ""} ${l.phone ?? ""} ${l.message}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(cloneLead);
  }

  getLead(tenantScope: string, assistantId: string, leadId: string): CustomerLeadRecord | null {
    const lead = this.leads.get(leadId);
    if (!lead || lead.tenantScope !== tenantScope || lead.assistantId !== assistantId || lead.deletedAt) {
      return null;
    }
    return cloneLead(lead);
  }

  updateLeadStatus(params: {
    tenantScope: string;
    assistantId: string;
    leadId: string;
    nextStatus: LeadStatus;
    actorUid: string;
    reason?: string;
    assignedTo?: string | null;
  }): CustomerLeadRecord | null {
    if (!LEAD_STATUS_VALUES.includes(params.nextStatus)) return null;
    const lead = this.leads.get(params.leadId);
    if (!lead || lead.tenantScope !== params.tenantScope || lead.assistantId !== params.assistantId || lead.deletedAt) {
      return null;
    }
    const nowIso = new Date().toISOString();
    const prevStatus = lead.status;
    lead.status = params.nextStatus;
    lead.unreadByOwner = false;
    if (params.assignedTo !== undefined) {
      lead.assignedTo = params.assignedTo ? sanitizeSingleLine(params.assignedTo, 80) : null;
    }
    lead.updatedAt = nowIso;
    lead.statusHistory.push({
      fromStatus: prevStatus,
      toStatus: params.nextStatus,
      actorUid: params.actorUid,
      reason: sanitizeSingleLine(params.reason ?? "Zmiana statusu w panelu spraw.", 180),
      changedAt: nowIso,
    });
    return cloneLead(lead);
  }

  markLeadRead(tenantScope: string, assistantId: string, leadId: string): CustomerLeadRecord | null {
    const lead = this.leads.get(leadId);
    if (!lead || lead.tenantScope !== tenantScope || lead.assistantId !== assistantId || lead.deletedAt) {
      return null;
    }
    lead.unreadByOwner = false;
    return cloneLead(lead);
  }

  addLeadNote(params: {
    tenantScope: string;
    assistantId: string;
    leadId: string;
    authorUid: string;
    text: string;
  }): CustomerLeadRecord | null {
    const lead = this.leads.get(params.leadId);
    if (!lead || lead.tenantScope !== params.tenantScope || lead.assistantId !== params.assistantId || lead.deletedAt) {
      return null;
    }
    const clean = sanitizeMultiLine(params.text, 800);
    if (!clean) return null;
    const nowIso = new Date().toISOString();
    const note: CaseNoteRecord = {
      noteId: randomId("note"),
      authorUid: params.authorUid,
      text: clean,
      createdAt: nowIso,
    };
    lead.notes.push(note);
    lead.unreadByOwner = false;
    lead.updatedAt = nowIso;
    return cloneLead(lead);
  }

  softDeleteLead(tenantScope: string, assistantId: string, leadId: string): boolean {
    const lead = this.leads.get(leadId);
    if (!lead || lead.tenantScope !== tenantScope || lead.assistantId !== assistantId) {
      return false;
    }
    const nowIso = new Date().toISOString();
    lead.name = "[usuniete]";
    lead.email = null;
    lead.phone = null;
    lead.subject = "[usuniete]";
    lead.message = "";
    lead.notes = [];
    lead.deletedAt = nowIso;
    lead.updatedAt = nowIso;
    return true;
  }

  // --------------------------------------------------------------------------
  // Human Handoffs CRUD
  // --------------------------------------------------------------------------

  createHandoff(params: {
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
    requestedContactMethod: ContactMethod;
    contactEmail: string | null;
    contactPhone: string | null;
    nowMs?: number;
  }): { handoff: HumanHandoffRecord; deduplicated: boolean } {
    const ik = this.idemKey(params.tenantScope, params.assistantId, params.idempotencyKey);
    const existingId = this.handoffIdempotency.get(ik);
    if (existingId) {
      const existing = this.handoffs.get(existingId);
      if (existing) {
        return { handoff: cloneHandoff(existing), deduplicated: true };
      }
    }

    const nowIso = new Date(params.nowMs ?? Date.now()).toISOString();
    const handoff: HumanHandoffRecord = {
      handoffId: randomId("hof"),
      idempotencyKey: params.idempotencyKey,
      ownerUid: params.ownerUid,
      assistantId: params.assistantId,
      tenantScope: params.tenantScope,
      conversationId: params.conversationId,
      sessionHash: params.sessionHash,
      reason: sanitizeSingleLine(params.reason, 300),
      priority: params.priority,
      subject: sanitizeSingleLine(params.subject || params.reason, 140),
      aiSummary: sanitizeMultiLine(params.aiSummary, 1200),
      aiSummaryVerified: false,
      requestedContactMethod: params.requestedContactMethod,
      contactEmail: params.contactEmail ? sanitizeSingleLine(params.contactEmail, 160) : null,
      contactPhone: params.contactPhone ? sanitizeSingleLine(params.contactPhone, 32) : null,
      consentGranted: true,
      consentTextVersion: PRIVACY_CONSENT_TEXT_VERSION,
      consentGrantedAt: nowIso,
      status: "waiting_for_human",
      assignedTo: null,
      unreadByOwner: true,
      notes: [],
      statusHistory: [
        {
          fromStatus: "none",
          toStatus: "waiting_for_human",
          actorUid: "customer_confirmed",
          reason: "Klient potwierdzil przekazanie sprawy czlowiekowi.",
          changedAt: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
    };

    this.handoffs.set(handoff.handoffId, handoff);
    this.handoffIdempotency.set(ik, handoff.handoffId);
    return { handoff: cloneHandoff(handoff), deduplicated: false };
  }

  listHandoffs(
    tenantScope: string,
    assistantId: string,
    opts?: { status?: HandoffStatus | "all"; search?: string }
  ): HumanHandoffRecord[] {
    const q = (opts?.search ?? "").trim().toLowerCase();
    return Array.from(this.handoffs.values())
      .filter((h) => {
        if (h.tenantScope !== tenantScope || h.assistantId !== assistantId) return false;
        if (h.deletedAt) return false;
        if (opts?.status && opts.status !== "all" && h.status !== opts.status) return false;
        if (q) {
          const hay = `${h.subject} ${h.reason} ${h.aiSummary} ${h.contactEmail ?? ""} ${h.contactPhone ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(cloneHandoff);
  }

  getHandoff(tenantScope: string, assistantId: string, handoffId: string): HumanHandoffRecord | null {
    const h = this.handoffs.get(handoffId);
    if (!h || h.tenantScope !== tenantScope || h.assistantId !== assistantId || h.deletedAt) {
      return null;
    }
    return cloneHandoff(h);
  }

  /**
   * Session-isolated status lookup so public session A can NEVER read session B's handoff status.
   */
  getHandoffStatusForSession(params: {
    tenantScope: string;
    assistantId: string;
    handoffId: string;
    sessionHash: string;
  }): { found: true; status: HandoffStatus; updatedAt: string } | { found: false; status: null; updatedAt: null } {
    const h = this.handoffs.get(params.handoffId);
    if (
      !h ||
      h.tenantScope !== params.tenantScope ||
      h.assistantId !== params.assistantId ||
      h.deletedAt ||
      h.sessionHash !== params.sessionHash
    ) {
      return { found: false, status: null, updatedAt: null };
    }
    return { found: true, status: h.status, updatedAt: h.updatedAt };
  }

  updateHandoffStatus(params: {
    tenantScope: string;
    assistantId: string;
    handoffId: string;
    nextStatus: HandoffStatus;
    actorUid: string;
    reason?: string;
    assignedTo?: string | null;
  }): HumanHandoffRecord | null {
    if (!HANDOFF_STATUS_VALUES.includes(params.nextStatus)) return null;
    const h = this.handoffs.get(params.handoffId);
    if (!h || h.tenantScope !== params.tenantScope || h.assistantId !== params.assistantId || h.deletedAt) {
      return null;
    }
    const nowIso = new Date().toISOString();
    const prev = h.status;
    h.status = params.nextStatus;
    h.unreadByOwner = false;
    if (params.assignedTo !== undefined) {
      h.assignedTo = params.assignedTo ? sanitizeSingleLine(params.assignedTo, 80) : null;
    }
    h.updatedAt = nowIso;
    h.statusHistory.push({
      fromStatus: prev,
      toStatus: params.nextStatus,
      actorUid: params.actorUid,
      reason: sanitizeSingleLine(params.reason ?? "Aktualizacja statusu handoff.", 180),
      changedAt: nowIso,
    });
    return cloneHandoff(h);
  }

  markHandoffRead(tenantScope: string, assistantId: string, handoffId: string): HumanHandoffRecord | null {
    const h = this.handoffs.get(handoffId);
    if (!h || h.tenantScope !== tenantScope || h.assistantId !== assistantId || h.deletedAt) {
      return null;
    }
    h.unreadByOwner = false;
    return cloneHandoff(h);
  }

  addHandoffNote(params: {
    tenantScope: string;
    assistantId: string;
    handoffId: string;
    authorUid: string;
    text: string;
  }): HumanHandoffRecord | null {
    const h = this.handoffs.get(params.handoffId);
    if (!h || h.tenantScope !== params.tenantScope || h.assistantId !== params.assistantId || h.deletedAt) {
      return null;
    }
    const clean = sanitizeMultiLine(params.text, 800);
    if (!clean) return null;
    const nowIso = new Date().toISOString();
    h.notes.push({
      noteId: randomId("note"),
      authorUid: params.authorUid,
      text: clean,
      createdAt: nowIso,
    });
    h.unreadByOwner = false;
    h.updatedAt = nowIso;
    return cloneHandoff(h);
  }

  softDeleteHandoff(tenantScope: string, assistantId: string, handoffId: string): boolean {
    const h = this.handoffs.get(handoffId);
    if (!h || h.tenantScope !== tenantScope || h.assistantId !== assistantId) {
      return false;
    }
    const nowIso = new Date().toISOString();
    h.reason = "[usuniete]";
    h.subject = "[usuniete]";
    h.aiSummary = "";
    h.contactEmail = null;
    h.contactPhone = null;
    h.notes = [];
    h.deletedAt = nowIso;
    h.updatedAt = nowIso;
    return true;
  }

  // --------------------------------------------------------------------------
  // Audit Log (metadata ONLY - zero PII/secrets/prompts)
  // --------------------------------------------------------------------------

  appendAudit(entry: Omit<AgentAuditEvent, "eventId" | "timestamp">): AgentAuditEvent {
    const event: AgentAuditEvent = {
      ...entry,
      eventId: randomId("aevt"),
      timestamp: new Date().toISOString(),
    };
    this.auditLog.push(event);
    if (this.auditLog.length > 1000) {
      this.auditLog.shift();
    }
    return { ...event };
  }

  listAudit(opts?: {
    assistantId?: string;
    ownerUid?: string;
    limit?: number;
  }): AgentAuditEvent[] {
    const limit = Math.max(1, Math.min(200, opts?.limit ?? 80));
    return this.auditLog
      .filter((e) => {
        if (opts?.assistantId && e.assistantId !== opts.assistantId) return false;
        if (opts?.ownerUid && e.ownerUid !== opts.ownerUid) return false;
        return true;
      })
      .slice(-limit)
      .reverse()
      .map((e) => ({ ...e }));
  }

  // --------------------------------------------------------------------------
  // Rate Limits & Daily Quotas
  // --------------------------------------------------------------------------

  checkAndRecordToolCall(params: {
    assistantId: string;
    conversationId: string;
    toolRateLimitPerMinute: number;
    toolId: string;
    nowMs?: number;
  }): { allowed: boolean; reasonCode: string | null } {
    const nowMs = params.nowMs ?? Date.now();
    const limits = this.adminPolicy.limits ?? DEFAULT_AGENT_LIMITS;

    const convKey = `${params.assistantId}::${params.conversationId}`;
    const convCount = this.convToolCalls.get(convKey) ?? 0;
    if (convCount >= limits.maxToolCallsPerConversation) {
      return { allowed: false, reasonCode: "CONVERSATION_TOOL_LIMIT_EXCEEDED" };
    }

    const dKey = `${params.assistantId}::${dayKey(nowMs)}`;
    const dailyCount = this.assistantDailyCalls.get(dKey) ?? 0;
    if (dailyCount >= limits.maxToolCallsPerAssistantDaily) {
      return { allowed: false, reasonCode: "DAILY_TOOL_LIMIT_EXCEEDED" };
    }

    const mKey = `${params.assistantId}::${params.toolId}::${minuteKey(nowMs)}`;
    const minCount = this.assistantMinuteCalls.get(mKey) ?? 0;
    const effectiveRpm = Math.min(params.toolRateLimitPerMinute, limits.maxRequestsPerMinute);
    if (minCount >= effectiveRpm) {
      return { allowed: false, reasonCode: "TOOL_RATE_LIMIT_EXCEEDED" };
    }

    this.convToolCalls.set(convKey, convCount + 1);
    this.assistantDailyCalls.set(dKey, dailyCount + 1);
    this.assistantMinuteCalls.set(mKey, minCount + 1);
    return { allowed: true, reasonCode: null };
  }

  checkLeadQuota(assistantId: string, sessionHash: string, nowMs = Date.now()): { allowed: boolean; reasonCode: string | null } {
    const limits = this.adminPolicy.limits;
    const dKey = `${assistantId}::${dayKey(nowMs)}`;
    if ((this.assistantDailyLeads.get(dKey) ?? 0) >= limits.maxLeadsPerAssistantDaily) {
      return { allowed: false, reasonCode: "DAILY_LEAD_LIMIT_EXCEEDED" };
    }
    const sKey = `${assistantId}::${sessionHash}`;
    if ((this.sessionSubmissions.get(sKey) ?? 0) >= limits.maxSubmissionsPerSession) {
      return { allowed: false, reasonCode: "SESSION_SUBMISSION_LIMIT_EXCEEDED" };
    }
    return { allowed: true, reasonCode: null };
  }

  recordLeadCreated(assistantId: string, sessionHash: string, nowMs = Date.now()): void {
    const dKey = `${assistantId}::${dayKey(nowMs)}`;
    this.assistantDailyLeads.set(dKey, (this.assistantDailyLeads.get(dKey) ?? 0) + 1);
    const sKey = `${assistantId}::${sessionHash}`;
    this.sessionSubmissions.set(sKey, (this.sessionSubmissions.get(sKey) ?? 0) + 1);
  }

  checkHandoffQuota(assistantId: string, sessionHash: string, nowMs = Date.now()): { allowed: boolean; reasonCode: string | null } {
    const limits = this.adminPolicy.limits;
    const dKey = `${assistantId}::${dayKey(nowMs)}`;
    if ((this.assistantDailyHandoffs.get(dKey) ?? 0) >= limits.maxHandoffsPerAssistantDaily) {
      return { allowed: false, reasonCode: "DAILY_HANDOFF_LIMIT_EXCEEDED" };
    }
    const sKey = `${assistantId}::${sessionHash}`;
    if ((this.sessionSubmissions.get(sKey) ?? 0) >= limits.maxSubmissionsPerSession) {
      return { allowed: false, reasonCode: "SESSION_SUBMISSION_LIMIT_EXCEEDED" };
    }
    return { allowed: true, reasonCode: null };
  }

  recordHandoffCreated(assistantId: string, sessionHash: string, nowMs = Date.now()): void {
    const dKey = `${assistantId}::${dayKey(nowMs)}`;
    this.assistantDailyHandoffs.set(dKey, (this.assistantDailyHandoffs.get(dKey) ?? 0) + 1);
    const sKey = `${assistantId}::${sessionHash}`;
    this.sessionSubmissions.set(sKey, (this.sessionSubmissions.get(sKey) ?? 0) + 1);
  }

  consumeNotificationHourlySlot(assistantId: string, nowMs = Date.now()): boolean {
    const limits = this.adminPolicy.limits;
    const hKey = `${assistantId}::${hourKey(nowMs)}`;
    const count = this.assistantHourlyNotifications.get(hKey) ?? 0;
    if (count >= limits.maxNotificationsPerHour) return false;
    this.assistantHourlyNotifications.set(hKey, count + 1);
    return true;
  }

  // --------------------------------------------------------------------------
  // Aggregated Statistics (Admin gets counts only - zero private lead text)
  // --------------------------------------------------------------------------

  getStatsSummary(scope?: { tenantScope?: string; assistantId?: string }): AgentStatsSummary {
    const leads = Array.from(this.leads.values()).filter((l) => {
      if (l.deletedAt) return false;
      if (scope?.tenantScope && l.tenantScope !== scope.tenantScope) return false;
      if (scope?.assistantId && l.assistantId !== scope.assistantId) return false;
      return true;
    });
    const handoffs = Array.from(this.handoffs.values()).filter((h) => {
      if (h.deletedAt) return false;
      if (scope?.tenantScope && h.tenantScope !== scope.tenantScope) return false;
      if (scope?.assistantId && h.assistantId !== scope.assistantId) return false;
      return true;
    });
    const audits = this.auditLog.filter((a) => {
      if (scope?.assistantId && a.assistantId !== scope.assistantId) return false;
      return true;
    });
    const delivs = Array.from(this.deliveries.values()).filter((d) => {
      if (scope?.tenantScope && d.tenantScope !== scope.tenantScope) return false;
      if (scope?.assistantId && d.assistantId !== scope.assistantId) return false;
      return true;
    });

    const callsByTool: Record<string, number> = {};
    let rejectedToolCalls = 0;
    let timeoutOrErrorCalls = 0;
    for (const a of audits) {
      callsByTool[a.toolId] = (callsByTool[a.toolId] ?? 0) + 1;
      if (a.executionStatus.startsWith("rejected_")) rejectedToolCalls++;
      if (a.executionStatus === "timeout" || a.executionStatus === "error") timeoutOrErrorCalls++;
    }

    return {
      totalLeads: leads.length,
      newLeads: leads.filter((l) => l.status === "new").length,
      totalHandoffs: handoffs.length,
      waitingHandoffs: handoffs.filter(
        (h) => h.status === "waiting_for_human" || h.status === "requested" || h.status === "new"
      ).length,
      inProgressHandoffs: handoffs.filter(
        (h) => h.status === "in_progress" || h.status === "accepted"
      ).length,
      resolvedHandoffs: handoffs.filter((h) => h.status === "resolved" || h.status === "closed").length,
      totalToolCalls: audits.length,
      rejectedToolCalls,
      timeoutOrErrorCalls,
      sentNotifications: delivs.filter((d) => d.status === "sent").length,
      failedNotifications: delivs.filter((d) => d.status === "failed").length,
      deadLetterNotifications: delivs.filter((d) => d.status === "dead_letter").length,
      callsByTool,
    };
  }
}

let sharedAgentCaseStore: AgentCaseStore | null = null;

export function getSharedAgentCaseStore(): AgentCaseStore {
  if (!sharedAgentCaseStore) {
    sharedAgentCaseStore = new AgentCaseStore();
  }
  return sharedAgentCaseStore;
}

export function resetSharedAgentCaseStoreForTest(): void {
  sharedAgentCaseStore = new AgentCaseStore();
}
