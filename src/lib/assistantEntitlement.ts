/**
 * Pure Entitlement, Ownership Isolation, Atomic Create, and Admin Access State Machine
 * for Phase 20 Assistant Studio.
 *
 * Designed to be 100% deterministic, race-safe, and unit-testable with node:test
 * as well as directly backed by Firestore REST atomic preconditions.
 */

import {
  ASSISTANT_SCHEMA_VERSION,
  buildDeterministicAssistantId,
  sanitizePlainText,
  type AssistantAccessRecord,
  type AssistantAccessStatus,
  type AssistantAdminAuditAction,
  type AssistantAdminAuditEntry,
  type AssistantProfileConfig,
  type AssistantProfileRecord,
  type AssistantProfileStatus,
  type BusinessProfileRecord,
} from "./assistantStudioTypes";

export interface AssistantDataStore {
  getAccess(uid: string): Promise<AssistantAccessRecord | null>;
  listAccess(): Promise<AssistantAccessRecord[]>;
  upsertAccess(record: AssistantAccessRecord): Promise<void>;

  getProfile(ownerUid: string): Promise<AssistantProfileRecord | null>;
  listProfiles(): Promise<AssistantProfileRecord[]>;
  /**
   * Atomically creates a profile ONLY when no document exists yet for `record.ownerUid`
   * (or when an explicit admin reset incremented `entitlementGeneration` and cleared the old lock).
   * Returns `{ ok: false, code: "ALREADY_EXISTS" }` on race condition.
   */
  createProfileAtomic(
    record: AssistantProfileRecord,
    allowOverwriteArchivedGeneration?: number
  ): Promise<{ ok: true } | { ok: false; code: "ALREADY_EXISTS" }>;
  updateProfile(record: AssistantProfileRecord): Promise<void>;

  appendAudit(entry: AssistantAdminAuditEntry): Promise<void>;
  listAudit(limitCount?: number): Promise<AssistantAdminAuditEntry[]>;

  getBusinessProfile?(ownerUid: string): Promise<BusinessProfileRecord | null>;
  upsertBusinessProfile?(record: BusinessProfileRecord): Promise<void>;
}

/**
 * Thread-safe / concurrency-safe in-memory store for deterministic unit testing
 * (simulates Firestore `currentDocument.exists: false` atomic create precondition).
 */
export class InMemoryAssistantStore implements AssistantDataStore {
  private readonly accessMap = new Map<string, AssistantAccessRecord>();
  private readonly profileMap = new Map<string, AssistantProfileRecord>();
  private readonly businessProfileMap = new Map<string, BusinessProfileRecord>();
  private readonly auditLog: AssistantAdminAuditEntry[] = [];

  async getAccess(uid: string): Promise<AssistantAccessRecord | null> {
    const r = this.accessMap.get(uid);
    return r ? structuredClone(r) : null;
  }

  async listAccess(): Promise<AssistantAccessRecord[]> {
    return Array.from(this.accessMap.values()).map((r) => structuredClone(r));
  }

  async upsertAccess(record: AssistantAccessRecord): Promise<void> {
    this.accessMap.set(record.uid, structuredClone(record));
  }

  async getProfile(ownerUid: string): Promise<AssistantProfileRecord | null> {
    const r = this.profileMap.get(ownerUid);
    return r ? structuredClone(r) : null;
  }

  async listProfiles(): Promise<AssistantProfileRecord[]> {
    return Array.from(this.profileMap.values()).map((r) => structuredClone(r));
  }

  async createProfileAtomic(
    record: AssistantProfileRecord,
    allowOverwriteArchivedGeneration?: number
  ): Promise<{ ok: true } | { ok: false; code: "ALREADY_EXISTS" }> {
    const existing = this.profileMap.get(record.ownerUid);
    if (existing) {
      const canReplaceAfterAdminReset =
        typeof allowOverwriteArchivedGeneration === "number" &&
        record.entitlementGeneration > existing.entitlementGeneration &&
        allowOverwriteArchivedGeneration === record.entitlementGeneration;
      if (!canReplaceAfterAdminReset) {
        return { ok: false, code: "ALREADY_EXISTS" };
      }
    }
    this.profileMap.set(record.ownerUid, structuredClone(record));
    return { ok: true };
  }

  async updateProfile(record: AssistantProfileRecord): Promise<void> {
    this.profileMap.set(record.ownerUid, structuredClone(record));
  }

  async appendAudit(entry: AssistantAdminAuditEntry): Promise<void> {
    this.auditLog.unshift(structuredClone(entry));
  }

  async listAudit(limitCount = 50): Promise<AssistantAdminAuditEntry[]> {
    return this.auditLog.slice(0, limitCount).map((e) => structuredClone(e));
  }

  async getBusinessProfile(ownerUid: string): Promise<BusinessProfileRecord | null> {
    const r = this.businessProfileMap.get(ownerUid);
    return r ? structuredClone(r) : null;
  }

  async upsertBusinessProfile(record: BusinessProfileRecord): Promise<void> {
    this.businessProfileMap.set(record.ownerUid, structuredClone(record));
  }
}

export function buildDefaultNotGrantedAccess(
  uid: string,
  email: string | null = null,
  nowIso = new Date().toISOString()
): AssistantAccessRecord {
  return {
    uid,
    email,
    status: "not_granted",
    entitlementSlots: 1,
    entitlementConsumed: false,
    entitlementGeneration: 1,
    grantedAt: null,
    grantedBy: null,
    updatedAt: nowIso,
    updatedBy: null,
    reason: "",
    entitlementResetAt: null,
    entitlementResetBy: null,
    entitlementResetReason: null,
  };
}

export function buildImplicitAdminAccess(
  uid: string,
  email: string | null,
  existing: AssistantAccessRecord | null,
  nowIso = new Date().toISOString()
): AssistantAccessRecord {
  if (existing) {
    return {
      ...existing,
      email: existing.email ?? email,
      status: "active",
    };
  }
  return {
    uid,
    email,
    status: "active",
    entitlementSlots: 1,
    entitlementConsumed: false,
    entitlementGeneration: 1,
    grantedAt: nowIso,
    grantedBy: uid,
    updatedAt: nowIso,
    updatedBy: uid,
    reason: "Dostep administratora",
    entitlementResetAt: null,
    entitlementResetBy: null,
    entitlementResetReason: null,
  };
}

export type EntitlementOpResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: 400 | 403 | 404 | 409;
      code:
        | "ACCESS_NOT_GRANTED"
        | "ACCESS_SUSPENDED"
        | "ACCESS_REVOKED"
        | "ENTITLEMENT_ALREADY_CONSUMED"
        | "PROFILE_NOT_FOUND"
        | "PROFILE_ARCHIVED"
        | "CROSS_TENANT_FORBIDDEN"
        | "INVALID_STATE"
        | "REASON_REQUIRED";
      error: string;
    };

export function buildFreeStandardAccess(
  uid: string,
  email: string | null,
  existing: AssistantAccessRecord | null,
  nowIso = new Date().toISOString()
): AssistantAccessRecord {
  if (existing && (existing.status === "suspended" || existing.status === "revoked")) {
    return existing;
  }
  return {
    ...(existing ?? buildDefaultNotGrantedAccess(uid, email, nowIso)),
    uid: existing?.uid || uid,
    email: existing?.email ?? email,
    status: "active",
    entitlementSlots: 1,
    reason:
      existing?.reason ||
      "Darmowy dostęp dla zalogowanych (1 asystent, 100 odpowiedzi AI dziennie)",
  };
}

function checkActiveAccess(
  access: AssistantAccessRecord | null,
  isAdmin: boolean,
  rbacStudioAuthorized = false,
  callerUid = "",
  callerEmail: string | null = null,
  allowFreeSelfServe = true
):
  | { ok: true; effective: AssistantAccessRecord }
  | Extract<EntitlementOpResult<never>, { ok: false }> {
  if (isAdmin) {
    return {
      ok: true,
      effective: buildImplicitAdminAccess(
        access?.uid ?? callerUid,
        access?.email ?? callerEmail,
        access
      ),
    };
  }
  if (access?.status === "suspended") {
    return {
      ok: false,
      status: 403,
      code: "ACCESS_SUSPENDED",
      error: "Dostęp do modułu Asystenci AI jest tymczasowo zawieszony. Dane profilu pozostają zachowane.",
    };
  }
  if (access?.status === "revoked") {
    return {
      ok: false,
      status: 403,
      code: "ACCESS_REVOKED",
      error: "Dostęp do modułu Asystenci AI został cofnięty przez administratora.",
    };
  }
  if ((!access || access.status === "not_granted") && rbacStudioAuthorized) {
    const base = access ?? buildDefaultNotGrantedAccess(callerUid, callerEmail);
    return {
      ok: true,
      effective: {
        ...base,
        uid: base.uid || callerUid,
        email: base.email ?? callerEmail,
        status: "active",
        reason: base.reason || "Dostęp nadany przez rolę RBAC",
      },
    };
  }
  if ((!access || access.status === "not_granted") && allowFreeSelfServe && callerUid) {
    return {
      ok: true,
      effective: buildFreeStandardAccess(callerUid, callerEmail, access),
    };
  }
  if (!access || access.status === "not_granted") {
    return {
      ok: false,
      status: 403,
      code: "ACCESS_NOT_GRANTED",
      error: "Konto nie posiada aktywnego dostępu do modułu Asystenci AI.",
    };
  }
  return { ok: true, effective: access };
}

/**
 * Atomically creates the single free assistant profile for the verified caller UID.
 * Enforces:
 * - Active access status (`active` or verified admin).
 * - Maximum 1 free assistant per Firebase UID (`entitlementConsumed` + atomic create lock).
 * - Archive/delete never restores the slot unless admin performed an audited reset.
 */
export async function executeAtomicProfileCreate(params: {
  store: AssistantDataStore;
  callerUid: string;
  callerEmail: string | null;
  isAdmin: boolean;
  rbacStudioAuthorized?: boolean;
  initialStatus: "draft" | "testing" | "published" | "paused" | "active";
  profileConfig: AssistantProfileConfig;
  nowIso?: string;
}): Promise<EntitlementOpResult<{ profile: AssistantProfileRecord; access: AssistantAccessRecord }>> {
  const {
    store,
    callerUid,
    callerEmail,
    isAdmin,
    rbacStudioAuthorized = false,
    initialStatus,
    profileConfig,
  } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();

  const existingAccess = await store.getAccess(callerUid);
  const accessCheck = checkActiveAccess(
    existingAccess ?? (isAdmin ? buildImplicitAdminAccess(callerUid, callerEmail, null, nowIso) : null),
    isAdmin,
    rbacStudioAuthorized,
    callerUid,
    callerEmail
  );
  if (!accessCheck.ok) return accessCheck;

  const access = accessCheck.effective;

  if (access.entitlementConsumed) {
    return {
      ok: false,
      status: 409,
      code: "ENTITLEMENT_ALREADY_CONSUMED",
      error:
        "Wykorzystano juz jedyny darmowy slot asystenta dla tego konta. Mozesz edytowac istniejacy profil lub poprosic administratora o reset limitu.",
    };
  }

  const existingProfile = await store.getProfile(callerUid);
  if (existingProfile && existingProfile.entitlementGeneration >= access.entitlementGeneration) {
    return {
      ok: false,
      status: 409,
      code: "ENTITLEMENT_ALREADY_CONSUMED",
      error:
        "To konto posiada juz przypisany profil asystenta. Edytuj istniejacy profil zamiast tworzyc drugi.",
    };
  }

  const derivedRuntimeStatus: AssistantProfileRecord["runtimeStatus"] =
    initialStatus === "testing"
      ? "testing"
      : initialStatus === "published"
        ? "published"
        : initialStatus === "paused"
          ? "paused"
          : "profile_saved_runtime_pending";

  const record: AssistantProfileRecord = {
    ownerUid: callerUid,
    assistantId: buildDeterministicAssistantId(callerUid, access.entitlementGeneration),
    schemaVersion: ASSISTANT_SCHEMA_VERSION,
    entitlementGeneration: access.entitlementGeneration,
    status: initialStatus,
    runtimeStatus: derivedRuntimeStatus,
    profile: profileConfig,
    createdAt: nowIso,
    updatedAt: nowIso,
    archivedAt: null,
  };

  const allowOverwriteGen =
    existingProfile && access.entitlementGeneration > existingProfile.entitlementGeneration
      ? access.entitlementGeneration
      : undefined;

  const created = await store.createProfileAtomic(record, allowOverwriteGen);
  if (!created.ok) {
    return {
      ok: false,
      status: 409,
      code: "ENTITLEMENT_ALREADY_CONSUMED",
      error:
        "Wykryto rownoczesna probe utworzenia asystenta. Dla tego konta istnieje juz profil.",
    };
  }

  const nextAccess: AssistantAccessRecord = {
    ...access,
    uid: callerUid,
    email: access.email ?? callerEmail,
    entitlementConsumed: true,
    updatedAt: nowIso,
  };
  await store.upsertAccess(nextAccess);

  return { ok: true, data: { profile: record, access: nextAccess } };
}

/**
 * Updates caller's own existing assistant profile without consuming an extra slot.
 * Preserves immutable `ownerUid`, `assistantId`, `createdAt`, `entitlementGeneration`.
 */
export async function executeAtomicProfileUpdate(params: {
  store: AssistantDataStore;
  callerUid: string;
  targetOwnerUid?: string;
  isAdmin: boolean;
  rbacStudioAuthorized?: boolean;
  nextStatus?: "draft" | "testing" | "published" | "paused" | "active";
  profileConfig: AssistantProfileConfig;
  nowIso?: string;
}): Promise<EntitlementOpResult<AssistantProfileRecord>> {
  const {
    store,
    callerUid,
    targetOwnerUid,
    isAdmin,
    rbacStudioAuthorized = false,
    nextStatus,
    profileConfig,
  } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();

  if (targetOwnerUid && targetOwnerUid !== callerUid) {
    return {
      ok: false,
      status: 403,
      code: "CROSS_TENANT_FORBIDDEN",
      error: "Nie mozesz modyfikowac profilu asystenta nalezacego do innego konta.",
    };
  }

  const existingAccess = await store.getAccess(callerUid);
  const accessCheck = checkActiveAccess(
    existingAccess,
    isAdmin,
    rbacStudioAuthorized,
    callerUid,
    null
  );
  if (!accessCheck.ok) return accessCheck;

  const existing = await store.getProfile(callerUid);
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: "PROFILE_NOT_FOUND",
      error: "Nie znaleziono profilu asystenta dla tego konta.",
    };
  }

  if (existing.ownerUid !== callerUid) {
    return {
      ok: false,
      status: 403,
      code: "CROSS_TENANT_FORBIDDEN",
      error: "Brak uprawnien do edycji tego profilu.",
    };
  }

  if (existing.status === "archived") {
    return {
      ok: false,
      status: 409,
      code: "PROFILE_ARCHIVED",
      error:
        "Zarchiwizowanego profilu nie mozna edytowac. Skontaktuj sie z administratorem w sprawie resetu limitu.",
    };
  }

  const resolvedStatus = nextStatus ?? existing.status;
  const derivedRuntimeStatus: AssistantProfileRecord["runtimeStatus"] =
    resolvedStatus === "testing"
      ? "testing"
      : resolvedStatus === "published"
        ? "published"
        : resolvedStatus === "paused"
          ? "paused"
          : existing.runtimeStatus;

  const mergedProfileConfig: AssistantProfileConfig = {
    ...profileConfig,
    knowledgeBooks:
      profileConfig.knowledgeBooks !== undefined
        ? profileConfig.knowledgeBooks
        : existing.profile.knowledgeBooks ?? [],
  };

  const updated: AssistantProfileRecord = {
    ...existing,
    schemaVersion: ASSISTANT_SCHEMA_VERSION,
    status: resolvedStatus,
    runtimeStatus: derivedRuntimeStatus,
    profile: mergedProfileConfig,
    updatedAt: nowIso,
  };

  await store.updateProfile(updated);
  return { ok: true, data: updated };
}

/**
 * Archives caller's own profile. Explicitly does NOT restore the free assistant slot!
 */
export async function executeAtomicProfileArchive(params: {
  store: AssistantDataStore;
  callerUid: string;
  targetOwnerUid?: string;
  isAdmin: boolean;
  rbacStudioAuthorized?: boolean;
  nowIso?: string;
}): Promise<EntitlementOpResult<AssistantProfileRecord>> {
  const {
    store,
    callerUid,
    targetOwnerUid,
    isAdmin,
    rbacStudioAuthorized = false,
  } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();

  if (targetOwnerUid && targetOwnerUid !== callerUid) {
    return {
      ok: false,
      status: 403,
      code: "CROSS_TENANT_FORBIDDEN",
      error: "Nie mozesz archiwizowac profilu nalezacego do innego konta.",
    };
  }

  const existingAccess = await store.getAccess(callerUid);
  const accessCheck = checkActiveAccess(
    existingAccess,
    isAdmin,
    rbacStudioAuthorized,
    callerUid,
    null
  );
  if (!accessCheck.ok) return accessCheck;

  const existing = await store.getProfile(callerUid);
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: "PROFILE_NOT_FOUND",
      error: "Nie znaleziono profilu asystenta do archiwizacji.",
    };
  }

  const archived: AssistantProfileRecord = {
    ...existing,
    status: "archived" as AssistantProfileStatus,
    archivedAt: nowIso,
    updatedAt: nowIso,
  };

  await store.updateProfile(archived);
  return { ok: true, data: archived };
}

/**
 * Executes an audited administrator action on a target Firebase UID's access & entitlement.
 * - Preserves user's assistant profile data on `suspend` and `revoke`.
 * - Requires a clear reason for audit trail.
 * - On `reset_entitlement`, clears `entitlementConsumed` and increments `entitlementGeneration`.
 */
export async function executeAdminAccessMutation(params: {
  store: AssistantDataStore;
  actorUid: string;
  targetUid: string;
  targetEmail?: string | null;
  action: Exclude<AssistantAdminAuditAction, "view_profile">;
  reason: string;
  operationId: string;
  nowIso?: string;
}): Promise<EntitlementOpResult<{ access: AssistantAccessRecord; audit: AssistantAdminAuditEntry }>> {
  const { store, actorUid, targetUid, targetEmail, action, operationId } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();
  const cleanReason = sanitizePlainText(params.reason, 240);

  if (cleanReason.length < 3) {
    return {
      ok: false,
      status: 400,
      code: "REASON_REQUIRED",
      error: "Podaj powod operacji administracyjnej (minimum 3 znaki) dla rejestru audytowego.",
    };
  }

  const current =
    (await store.getAccess(targetUid)) ??
    buildDefaultNotGrantedAccess(targetUid, targetEmail ?? null, nowIso);
  const oldStatus: AssistantAccessStatus = current.status;
  let nextRecord: AssistantAccessRecord = {
    ...current,
    uid: targetUid,
    email: sanitizePlainText(targetEmail, 160) || current.email,
    updatedAt: nowIso,
    updatedBy: actorUid,
    reason: cleanReason,
  };

  if (action === "grant_access") {
    nextRecord = {
      ...nextRecord,
      status: "active",
      grantedAt: current.grantedAt ?? nowIso,
      grantedBy: current.grantedBy ?? actorUid,
    };
  } else if (action === "suspend_access") {
    nextRecord = {
      ...nextRecord,
      status: "suspended",
    };
  } else if (action === "restore_access") {
    nextRecord = {
      ...nextRecord,
      status: "active",
      grantedAt: current.grantedAt ?? nowIso,
      grantedBy: current.grantedBy ?? actorUid,
    };
  } else if (action === "revoke_access") {
    nextRecord = {
      ...nextRecord,
      status: "revoked",
    };
  } else if (action === "reset_entitlement") {
    nextRecord = {
      ...nextRecord,
      entitlementConsumed: false,
      entitlementGeneration: Math.max(1, current.entitlementGeneration) + 1,
      entitlementResetAt: nowIso,
      entitlementResetBy: actorUid,
      entitlementResetReason: cleanReason,
    };
  }

  await store.upsertAccess(nextRecord);

  const audit: AssistantAdminAuditEntry = {
    operationId,
    actorUid,
    targetUid,
    action,
    oldStatus,
    newStatus: nextRecord.status,
    reason: cleanReason,
    timestamp: nowIso,
  };
  await store.appendAudit(audit);

  return { ok: true, data: { access: nextRecord, audit } };
}
