/**
 * Phase 23.1 Unified Access Control, Roles, Strict Email Normalization,
 * Email Invitation Manager, and Safe Audit Log.
 *
 * Security invariants:
 * - Firebase UID is the primary immutable account identity after activation.
 * - Email addresses are used strictly for invitations, allowlist matching, and binding
 *   ONLY after cryptographic verification AND `email_verified === true`.
 * - Normalization performs `trim().toLowerCase()` + format check ONLY:
 *   it never strips dots and never collapses `name+tag@example.com` aliases.
 * - Default role for new invitations is `ASSISTANT_USER` (least privilege).
 * - Self-escalation and removing/demoting the last `OWNER_ADMIN` are strictly blocked.
 * - Zero secrets, tokens, or raw unmasked emails leak into technical logs.
 *
 * Persistence note:
 * - `AccessControlStore` runs in server memory in local/dev environments.
 * - Production multi-isolate persistence requires wiring Firestore collections
 *   (`access_invites`, `user_roles`, `access_audit_log`) after owner approval
 *   and publication of the proposed rules diff (PHASE 23.1 does NOT publish rules).
 */

import { isValidEmail, sanitizeSingleLine } from "./apiSecurity";

export type AppRole =
  | "OWNER_ADMIN"
  | "ADMIN"
  | "AI_MANAGER"
  | "ASSISTANT_USER"
  | "USER";

export const APP_ROLES: readonly AppRole[] = [
  "OWNER_ADMIN",
  "ADMIN",
  "AI_MANAGER",
  "ASSISTANT_USER",
  "USER",
];

export const ROLE_RANK: Readonly<Record<AppRole, number>> = {
  USER: 0,
  ASSISTANT_USER: 1,
  AI_MANAGER: 2,
  ADMIN: 3,
  OWNER_ADMIN: 4,
};

export type AppPermission =
  | "admin_panel"
  | "manage_owners"
  | "manage_admins"
  | "manage_ai_managers"
  | "manage_invites"
  | "provider_manager"
  | "ai_runtime"
  | "assistant_access"
  | "ai_keys"
  | "system_settings"
  | "audit_log"
  | "assistant_studio"
  | "knowledge_base";

export const ROLE_PERMISSIONS: Readonly<Record<AppRole, readonly AppPermission[]>> = {
  OWNER_ADMIN: [
    "admin_panel",
    "manage_owners",
    "manage_admins",
    "manage_ai_managers",
    "manage_invites",
    "provider_manager",
    "ai_runtime",
    "assistant_access",
    "ai_keys",
    "system_settings",
    "audit_log",
    "assistant_studio",
    "knowledge_base",
  ],
  ADMIN: [
    "admin_panel",
    "manage_ai_managers",
    "manage_invites",
    "provider_manager",
    "ai_runtime",
    "assistant_access",
    "ai_keys",
    "audit_log",
    "assistant_studio",
    "knowledge_base",
  ],
  AI_MANAGER: [
    "admin_panel",
    "provider_manager",
    "ai_runtime",
    "ai_keys",
    "assistant_studio",
    "knowledge_base",
  ],
  ASSISTANT_USER: ["assistant_studio", "knowledge_base"],
  USER: [],
};

export const ROLE_LABELS_PL: Readonly<Record<AppRole, string>> = {
  OWNER_ADMIN: "Wlasciciel (OWNER_ADMIN)",
  ADMIN: "Administrator (ADMIN)",
  AI_MANAGER: "Operator AI (AI_MANAGER)",
  ASSISTANT_USER: "Uzytkownik Asystenta (ASSISTANT_USER)",
  USER: "Uzytkownik (USER)",
};

export type InviteStatus =
  | "pending"
  | "awaiting_email_verification"
  | "ready_to_activate"
  | "active"
  | "suspended"
  | "revoked"
  | "expired";

export interface AccessInviteRecord {
  inviteId: string;
  emailNormalized: string;
  displayName: string;
  role: AppRole;
  status: InviteStatus;
  boundUid: string | null;
  reason: string;
  expiresAt: string | null;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
  activatedAt: string | null;
}

export interface UserRoleRecord {
  uid: string;
  emailNormalized: string | null;
  displayName: string;
  role: AppRole;
  status: "active" | "suspended" | "revoked";
  roleVersion: number;
  source: "env_bootstrap" | "invite_activated" | "admin_granted";
  grantedByUid: string;
  reason: string;
  createdAt: string;
  updatedAt: string;
}

export type AccessAuditAction =
  | "invite_created"
  | "invite_activated"
  | "invite_awaiting_verification"
  | "invite_expired"
  | "role_changed"
  | "access_suspended"
  | "access_restored"
  | "access_revoked"
  | "owner_action_blocked";

export interface AccessAuditRecord {
  auditId: string;
  action: AccessAuditAction;
  actorUid: string;
  targetUid: string | null;
  targetEmailMasked: string | null;
  previousRole: AppRole | null;
  nextRole: AppRole | null;
  reason: string;
  timestamp: string;
}

function randomId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `${prefix}_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}`;
}

/**
 * Single canonical email normalizer used across server & client.
 * - Trims whitespace and lowercases.
 * - Rejects malformed addresses.
 * - Never strips dots or `+tag` aliases (prevents cross-account alias collisions).
 */
export function normalizeEmailAddress(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned || !isValidEmail(cleaned)) return null;
  return cleaned;
}

/**
 * Masks an email address for safe minimal-PII audit logs (e.g. `ab***@example.com`).
 */
export function maskEmailForAudit(email: string | null | undefined): string | null {
  if (!email) return null;
  const at = email.indexOf("@");
  if (at <= 0) return "***";
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export function isValidAppRole(raw: unknown): raw is AppRole {
  return typeof raw === "string" && (APP_ROLES as readonly string[]).includes(raw);
}

export function hasPermission(role: AppRole, perm: AppPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(perm);
}

export function isAdminRole(role: AppRole): boolean {
  return role === "OWNER_ADMIN" || role === "ADMIN";
}

export function canAccessAdminPanel(role: AppRole): boolean {
  return hasPermission(role, "admin_panel");
}

export function canAssignRole(actorRole: AppRole, targetRole: AppRole): boolean {
  if (actorRole === "OWNER_ADMIN") return true;
  if (actorRole === "ADMIN") {
    return (
      targetRole === "AI_MANAGER" ||
      targetRole === "ASSISTANT_USER" ||
      targetRole === "USER"
    );
  }
  return false;
}

export interface ReconcileIdentityResult {
  role: AppRole;
  status: "active" | "suspended" | "revoked" | "expired" | "unverified_invite" | "none";
  roleVersion: number;
  matchedBy: "role_store_uid" | "invite_bound" | "none";
  inviteStatus: InviteStatus | null;
}

export class AccessControlStore {
  private readonly invitesById = new Map<string, AccessInviteRecord>();
  private readonly inviteIdByEmail = new Map<string, string>();
  private readonly rolesByUid = new Map<string, UserRoleRecord>();
  private readonly auditLog: AccessAuditRecord[] = [];

  private appendAudit(entry: Omit<AccessAuditRecord, "auditId" | "timestamp">): void {
    this.auditLog.push({
      ...entry,
      auditId: randomId("aud"),
      timestamp: new Date().toISOString(),
    });
    if (this.auditLog.length > 1000) {
      this.auditLog.shift();
    }
  }

  private countActiveOwners(excludeUid?: string): number {
    let count = 0;
    for (const r of this.rolesByUid.values()) {
      if (r.role === "OWNER_ADMIN" && r.status === "active" && r.uid !== excludeUid) {
        count++;
      }
    }
    return count;
  }

  /**
   * Registers an env-bootstrapped `OWNER_ADMIN` UID so last-owner protection
   * always counts server-configured owners accurately.
   */
  ensureEnvOwnerUid(uid: string, email?: string | null): UserRoleRecord {
    const existing = this.rolesByUid.get(uid);
    if (existing) return { ...existing };
    const now = new Date().toISOString();
    const rec: UserRoleRecord = {
      uid,
      emailNormalized: normalizeEmailAddress(email ?? null),
      displayName: "Wlasciciel (env)",
      role: "OWNER_ADMIN",
      status: "active",
      roleVersion: 1,
      source: "env_bootstrap",
      grantedByUid: "server_env",
      reason: "Konfiguracja startowa serwera.",
      createdAt: now,
      updatedAt: now,
    };
    this.rolesByUid.set(uid, rec);
    return { ...rec };
  }

  getUserRole(uid: string): UserRoleRecord | null {
    const r = this.rolesByUid.get(uid);
    return r ? { ...r } : null;
  }

  getInviteByEmail(email: string | null | undefined): AccessInviteRecord | null {
    const normalized = normalizeEmailAddress(email ?? null);
    if (!normalized) return null;
    const id = this.inviteIdByEmail.get(normalized);
    if (!id) return null;
    const inv = this.invitesById.get(id);
    return inv ? { ...inv } : null;
  }

  private isIncomingNewerOrEqual(existingIso?: string, incomingIso?: string): boolean {
    if (!existingIso) return true;
    if (!incomingIso) return false;
    const existingMs = Date.parse(existingIso);
    const incomingMs = Date.parse(incomingIso);
    if (Number.isFinite(existingMs) && Number.isFinite(incomingMs)) {
      return incomingMs > existingMs;
    }
    return incomingIso > existingIso;
  }

  /**
   * Safely merges a hydrated `UserRoleRecord` loaded from durable Firestore storage
   * on cold-start isolate boot. Preserves newer timestamps and never lets malformed
   * records corrupt the store.
   */
  hydrateUserRole(record: UserRoleRecord): boolean {
    if (
      !record ||
      typeof record.uid !== "string" ||
      !record.uid.trim() ||
      !isValidAppRole(record.role) ||
      (record.status !== "active" && record.status !== "suspended" && record.status !== "revoked")
    ) {
      return false;
    }
    const existing = this.rolesByUid.get(record.uid);
    if (existing) {
      if (existing.source === "env_bootstrap") return false;
      if (!this.isIncomingNewerOrEqual(existing.updatedAt, record.updatedAt)) {
        return false;
      }
    }
    this.rolesByUid.set(record.uid, {
      ...record,
      emailNormalized: normalizeEmailAddress(record.emailNormalized ?? null),
      roleVersion: Number.isFinite(record.roleVersion) && record.roleVersion > 0 ? record.roleVersion : 1,
    });
    return true;
  }

  /**
   * Safely merges a hydrated `AccessInviteRecord` loaded from durable Firestore storage.
   */
  hydrateInvite(invite: AccessInviteRecord): boolean {
    const validStatuses: ReadonlySet<string> = new Set([
      "pending",
      "awaiting_email_verification",
      "ready_to_activate",
      "active",
      "suspended",
      "revoked",
      "expired",
    ]);
    const emailNormalized = normalizeEmailAddress(invite?.emailNormalized ?? null);
    if (
      !invite ||
      typeof invite.inviteId !== "string" ||
      !invite.inviteId.trim() ||
      !emailNormalized ||
      !isValidAppRole(invite.role) ||
      !validStatuses.has(invite.status)
    ) {
      return false;
    }
    const existing = this.invitesById.get(invite.inviteId);
    if (existing && !this.isIncomingNewerOrEqual(existing.updatedAt, invite.updatedAt)) {
      return false;
    }
    const normalizedRecord: AccessInviteRecord = {
      ...invite,
      emailNormalized,
    };
    this.invitesById.set(normalizedRecord.inviteId, normalizedRecord);
    const prevEmailId = this.inviteIdByEmail.get(emailNormalized);
    const prevEmailRec = prevEmailId ? this.invitesById.get(prevEmailId) : null;
    if (!prevEmailRec || this.isIncomingNewerOrEqual(prevEmailRec.updatedAt, normalizedRecord.updatedAt) || prevEmailRec.inviteId === normalizedRecord.inviteId) {
      this.inviteIdByEmail.set(emailNormalized, normalizedRecord.inviteId);
    }
    return true;
  }

  /**
   * Batch hydration helper for cold-start sync from Firestore collections.
   */
  hydrateFromFirestore(payload: {
    invites?: AccessInviteRecord[];
    roles?: UserRoleRecord[];
  }): { invitesHydrated: number; rolesHydrated: number } {
    let invitesHydrated = 0;
    let rolesHydrated = 0;
    for (const inv of payload.invites ?? []) {
      if (this.hydrateInvite(inv)) invitesHydrated += 1;
    }
    for (const role of payload.roles ?? []) {
      if (this.hydrateUserRole(role)) rolesHydrated += 1;
    }
    return { invitesHydrated, rolesHydrated };
  }

  listRoles(): UserRoleRecord[] {
    return Array.from(this.rolesByUid.values())
      .sort((a, b) => ROLE_RANK[b.role] - ROLE_RANK[a.role] || b.updatedAt.localeCompare(a.updatedAt))
      .map((r) => ({ ...r }));
  }

  listInvites(opts?: { status?: InviteStatus | "all"; search?: string }): AccessInviteRecord[] {
    const q = (opts?.search ?? "").trim().toLowerCase();
    return Array.from(this.invitesById.values())
      .filter((inv) => {
        if (opts?.status && opts.status !== "all" && inv.status !== opts.status) return false;
        if (q) {
          const hay = `${inv.emailNormalized} ${inv.displayName} ${inv.role} ${inv.reason}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((i) => ({ ...i }));
  }

  listAudit(limit = 80): AccessAuditRecord[] {
    return this.auditLog.slice(-Math.max(1, Math.min(200, limit))).reverse().map((a) => ({ ...a }));
  }

  /**
   * Adds a new email invitation with least-privilege default role (`ASSISTANT_USER`).
   */
  createInvite(params: {
    actorUid: string;
    actorRole: AppRole;
    email: string;
    role?: AppRole;
    displayName?: string;
    reason: string;
    expiresAt?: string | null;
    nowMs?: number;
  }):
    | { ok: true; invite: AccessInviteRecord }
    | { ok: false; status: 400 | 403 | 409; code: string; error: string } {
    const emailNormalized = normalizeEmailAddress(params.email);
    if (!emailNormalized) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_EMAIL",
        error: "Podaj poprawny adres e-mail.",
      };
    }

    const role: AppRole = params.role ?? "ASSISTANT_USER";
    if (!isValidAppRole(role) || role === "USER") {
      return {
        ok: false,
        status: 400,
        code: "INVALID_ROLE",
        error: "Wybierz prawidlowa role zaproszenia.",
      };
    }

    if (!canAssignRole(params.actorRole, role)) {
      this.appendAudit({
        action: "owner_action_blocked",
        actorUid: params.actorUid,
        targetUid: null,
        targetEmailMasked: maskEmailForAudit(emailNormalized),
        previousRole: null,
        nextRole: role,
        reason: "Proba przyznania zbyt wysokiej roli.",
      });
      return {
        ok: false,
        status: 403,
        code: "ROLE_ASSIGNMENT_FORBIDDEN",
        error: "Nie masz uprawnien do przyznania tej roli.",
      };
    }

    const reason = sanitizeSingleLine(params.reason, 200);
    if (reason.length < 3) {
      return {
        ok: false,
        status: 400,
        code: "REASON_REQUIRED",
        error: "Podaj krotki powod przyznania dostepu (min. 3 znaki).",
      };
    }

    if (this.inviteIdByEmail.has(emailNormalized)) {
      const existing = this.invitesById.get(this.inviteIdByEmail.get(emailNormalized)!);
      if (existing && existing.status !== "revoked" && existing.status !== "expired") {
        return {
          ok: false,
          status: 409,
          code: "INVITE_DUPLICATE",
          error: "Aktywne lub oczekujace zaproszenie dla tego adresu juz istnieje.",
        };
      }
    }

    const nowMs = params.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();

    let expiresAt: string | null = null;
    if (params.expiresAt) {
      const parsedExp = Date.parse(params.expiresAt);
      if (!Number.isFinite(parsedExp) || parsedExp <= nowMs) {
        return {
          ok: false,
          status: 400,
          code: "INVALID_EXPIRY",
          error: "Data wygasniecia musi byc w przyszlosci.",
        };
      }
      expiresAt = new Date(parsedExp).toISOString();
    }

    const invite: AccessInviteRecord = {
      inviteId: randomId("inv"),
      emailNormalized,
      displayName: sanitizeSingleLine(params.displayName ?? "", 80),
      role,
      status: "pending",
      boundUid: null,
      reason,
      expiresAt,
      createdByUid: params.actorUid,
      createdAt: nowIso,
      updatedAt: nowIso,
      activatedAt: null,
    };

    this.invitesById.set(invite.inviteId, invite);
    this.inviteIdByEmail.set(emailNormalized, invite.inviteId);

    this.appendAudit({
      action: "invite_created",
      actorUid: params.actorUid,
      targetUid: null,
      targetEmailMasked: maskEmailForAudit(emailNormalized),
      previousRole: null,
      nextRole: role,
      reason,
    });

    return { ok: true, invite: { ...invite } };
  }

  /**
   * Reconciles a cryptographically verified Firebase user against UID-bound roles
   * and pending email invitations. Never leaks existence of other users' invites.
   */
  reconcileIdentity(params: {
    uid: string;
    email: string | null;
    emailVerified: boolean;
    nowMs?: number;
  }): ReconcileIdentityResult {
    const nowMs = params.nowMs ?? Date.now();
    const existingRole = this.rolesByUid.get(params.uid);
    if (existingRole) {
      if (existingRole.status === "suspended") {
        return {
          role: "USER",
          status: "suspended",
          roleVersion: existingRole.roleVersion,
          matchedBy: "role_store_uid",
          inviteStatus: "suspended",
        };
      }
      if (existingRole.status === "revoked") {
        return {
          role: "USER",
          status: "revoked",
          roleVersion: existingRole.roleVersion,
          matchedBy: "role_store_uid",
          inviteStatus: "revoked",
        };
      }
      // `env_bootstrap` records exist only for last-owner audit bookkeeping;
      // actual env-based access must still match the live server env allowlist.
      if (existingRole.source !== "env_bootstrap") {
        return {
          role: existingRole.role,
          status: "active",
          roleVersion: existingRole.roleVersion,
          matchedBy: "role_store_uid",
          inviteStatus: "active",
        };
      }
    }

    const emailNormalized = normalizeEmailAddress(params.email);
    if (!emailNormalized) {
      return { role: "USER", status: "none", roleVersion: 0, matchedBy: "none", inviteStatus: null };
    }

    const invId = this.inviteIdByEmail.get(emailNormalized);
    if (!invId) {
      return { role: "USER", status: "none", roleVersion: 0, matchedBy: "none", inviteStatus: null };
    }
    const inv = this.invitesById.get(invId);
    if (!inv) {
      return { role: "USER", status: "none", roleVersion: 0, matchedBy: "none", inviteStatus: null };
    }

    if (inv.status === "revoked") {
      return { role: "USER", status: "revoked", roleVersion: 0, matchedBy: "none", inviteStatus: "revoked" };
    }
    if (inv.status === "suspended") {
      return { role: "USER", status: "suspended", roleVersion: 0, matchedBy: "none", inviteStatus: "suspended" };
    }

    // Check expiry
    if (inv.expiresAt && Date.parse(inv.expiresAt) <= nowMs) {
      if (inv.status !== "expired") {
        inv.status = "expired";
        inv.updatedAt = new Date(nowMs).toISOString();
        this.appendAudit({
          action: "invite_expired",
          actorUid: "system",
          targetUid: params.uid,
          targetEmailMasked: maskEmailForAudit(emailNormalized),
          previousRole: inv.role,
          nextRole: null,
          reason: "Zaproszenie wygaslo.",
        });
      }
      return { role: "USER", status: "expired", roleVersion: 0, matchedBy: "none", inviteStatus: "expired" };
    }

    // Reject binding until Firebase confirms email_verified === true
    if (!params.emailVerified) {
      inv.status = "awaiting_email_verification";
      inv.updatedAt = new Date(nowMs).toISOString();
      this.appendAudit({
        action: "invite_awaiting_verification",
        actorUid: params.uid,
        targetUid: params.uid,
        targetEmailMasked: maskEmailForAudit(emailNormalized),
        previousRole: null,
        nextRole: inv.role,
        reason: "Oczekuje na weryfikacje adresu e-mail.",
      });
      return {
        role: "USER",
        status: "unverified_invite",
        roleVersion: 0,
        matchedBy: "none",
        inviteStatus: "awaiting_email_verification",
      };
    }

    // Bind invite permanently to verified Firebase UID
    const nowIso = new Date(nowMs).toISOString();
    inv.boundUid = params.uid;
    inv.status = "active";
    inv.activatedAt = nowIso;
    inv.updatedAt = nowIso;

    const roleRec: UserRoleRecord = {
      uid: params.uid,
      emailNormalized,
      displayName: inv.displayName,
      role: inv.role,
      status: "active",
      roleVersion: 1,
      source: "invite_activated",
      grantedByUid: inv.createdByUid,
      reason: inv.reason,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.rolesByUid.set(params.uid, roleRec);

    this.appendAudit({
      action: "invite_activated",
      actorUid: params.uid,
      targetUid: params.uid,
      targetEmailMasked: maskEmailForAudit(emailNormalized),
      previousRole: "USER",
      nextRole: inv.role,
      reason: "Powiazano zaproszenie ze zweryfikowanym Firebase UID.",
    });

    return {
      role: inv.role,
      status: "active",
      roleVersion: 1,
      matchedBy: "invite_bound",
      inviteStatus: "active",
    };
  }

  /**
   * Changes an existing user's role or status while preventing self-escalation
   * and protecting the last active `OWNER_ADMIN`.
   */
  updateRoleOrStatus(params: {
    actorUid: string;
    actorRole: AppRole;
    targetUid: string;
    nextRole?: AppRole;
    nextStatus?: "active" | "suspended" | "revoked";
    reason: string;
  }):
    | { ok: true; record: UserRoleRecord }
    | { ok: false; status: 400 | 403 | 404 | 409; code: string; error: string } {
    const reason = sanitizeSingleLine(params.reason, 200);
    if (reason.length < 3) {
      return { ok: false, status: 400, code: "REASON_REQUIRED", error: "Podaj powod zmiany (min. 3 znaki)." };
    }

    const rec = this.rolesByUid.get(params.targetUid);
    if (!rec) {
      return { ok: false, status: 404, code: "USER_ROLE_NOT_FOUND", error: "Nie znaleziono wpisu uprawnien." };
    }

    // Prevent self-escalation
    if (
      params.actorUid === params.targetUid &&
      params.nextRole &&
      ROLE_RANK[params.nextRole] > ROLE_RANK[rec.role]
    ) {
      this.appendAudit({
        action: "owner_action_blocked",
        actorUid: params.actorUid,
        targetUid: params.targetUid,
        targetEmailMasked: maskEmailForAudit(rec.emailNormalized),
        previousRole: rec.role,
        nextRole: params.nextRole,
        reason: "Zablokowana proba samodzielnego podwyzszenia roli.",
      });
      return {
        ok: false,
        status: 403,
        code: "SELF_ESCALATION_FORBIDDEN",
        error: "Nie mozesz samodzielnie podwyzszyc wlasnej roli.",
      };
    }

    // Check actor authority over existing & target role
    if (
      (rec.role === "OWNER_ADMIN" || rec.role === "ADMIN") &&
      params.actorRole !== "OWNER_ADMIN"
    ) {
      return {
        ok: false,
        status: 403,
        code: "OWNER_REQUIRED",
        error: "Zmiana uprawnien administratora wymaga roli OWNER_ADMIN.",
      };
    }
    if (params.nextRole && !canAssignRole(params.actorRole, params.nextRole)) {
      return {
        ok: false,
        status: 403,
        code: "ROLE_ASSIGNMENT_FORBIDDEN",
        error: "Nie masz uprawnien do nadania wskazanej roli.",
      };
    }

    // Protect last active OWNER_ADMIN
    const demotingOwner =
      rec.role === "OWNER_ADMIN" &&
      rec.status === "active" &&
      ((params.nextRole && params.nextRole !== "OWNER_ADMIN") ||
        (params.nextStatus && params.nextStatus !== "active"));
    if (demotingOwner && this.countActiveOwners(rec.uid) === 0) {
      return {
        ok: false,
        status: 409,
        code: "LAST_OWNER_PROTECTED",
        error: "Nie mozna usunac ani zdegradowac ostatniego aktywnego OWNER_ADMIN.",
      };
    }

    const prevRole = rec.role;
    const prevStatus = rec.status;
    if (params.nextRole) rec.role = params.nextRole;
    if (params.nextStatus) rec.status = params.nextStatus;
    rec.roleVersion += 1;
    rec.reason = reason;
    rec.grantedByUid = params.actorUid;
    rec.updatedAt = new Date().toISOString();

    // Sync linked invite status if present
    if (rec.emailNormalized) {
      const invId = this.inviteIdByEmail.get(rec.emailNormalized);
      if (invId) {
        const inv = this.invitesById.get(invId);
        if (inv) {
          inv.role = rec.role;
          inv.status = rec.status;
          inv.updatedAt = rec.updatedAt;
        }
      }
    }

    const action: AccessAuditAction =
      params.nextStatus === "suspended" && prevStatus !== "suspended"
        ? "access_suspended"
        : params.nextStatus === "revoked" && prevStatus !== "revoked"
        ? "access_revoked"
        : params.nextStatus === "active" && prevStatus !== "active"
        ? "access_restored"
        : "role_changed";

    this.appendAudit({
      action,
      actorUid: params.actorUid,
      targetUid: rec.uid,
      targetEmailMasked: maskEmailForAudit(rec.emailNormalized),
      previousRole: prevRole,
      nextRole: rec.role,
      reason,
    });

    return { ok: true, record: { ...rec } };
  }

  /**
   * Revokes a pending or active invitation safely.
   */
  revokeInvite(params: {
    actorUid: string;
    actorRole: AppRole;
    inviteId: string;
    reason: string;
  }):
    | { ok: true; invite: AccessInviteRecord }
    | { ok: false; status: 400 | 403 | 404 | 409; code: string; error: string } {
    const inv = this.invitesById.get(params.inviteId);
    if (!inv) {
      return { ok: false, status: 404, code: "INVITE_NOT_FOUND", error: "Nie znaleziono zaproszenia." };
    }
    if ((inv.role === "OWNER_ADMIN" || inv.role === "ADMIN") && params.actorRole !== "OWNER_ADMIN") {
      return {
        ok: false,
        status: 403,
        code: "OWNER_REQUIRED",
        error: "Cofniecie zaproszenia administratora wymaga roli OWNER_ADMIN.",
      };
    }

    if (inv.boundUid) {
      const upd = this.updateRoleOrStatus({
        actorUid: params.actorUid,
        actorRole: params.actorRole,
        targetUid: inv.boundUid,
        nextStatus: "revoked",
        reason: params.reason,
      });
      if (!upd.ok) return upd;
      return { ok: true, invite: { ...inv } };
    }

    inv.status = "revoked";
    inv.updatedAt = new Date().toISOString();
    this.appendAudit({
      action: "access_revoked",
      actorUid: params.actorUid,
      targetUid: null,
      targetEmailMasked: maskEmailForAudit(inv.emailNormalized),
      previousRole: inv.role,
      nextRole: null,
      reason: sanitizeSingleLine(params.reason, 200) || "Cofnieto zaproszenie.",
    });
    return { ok: true, invite: { ...inv } };
  }
}

let sharedAccessControlStore: AccessControlStore | null = null;

export function getSharedAccessControlStore(): AccessControlStore {
  if (!sharedAccessControlStore) {
    sharedAccessControlStore = new AccessControlStore();
  }
  return sharedAccessControlStore;
}

export function resetSharedAccessControlStoreForTest(): void {
  sharedAccessControlStore = new AccessControlStore();
}
