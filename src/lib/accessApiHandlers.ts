/**
 * Phase 23.1 Hardened API Handlers for Server-Verified Identity (`/api/admin/access/me`)
 * and Email Invitation & Role Management (`/api/admin/access/invites`).
 *
 * Security invariants:
 * - Zero secrets, API keys, raw allowlist env lists, or other users' private emails exposed.
 * - Strict `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, CSRF `Origin` checks,
 *   stream-bounded JSON, and explicit HTTP 405 responses.
 * - Always derives identity & role strictly from verified RS256 Firebase ID Tokens.
 */

import { NextResponse } from "next/server";
import {
  getSharedAccessControlStore,
  isValidAppRole,
  type AccessControlStore,
  type AppRole,
  type InviteStatus,
} from "./accessControl";
import {
  extractBearerToken,
  parseAdminAllowlist,
  requireRoleAuth,
  resolveServerPrincipal,
  type AdminAuthOptions,
} from "./adminAuth";
import {
  loadAccessControlFromFirestore,
  persistInviteToFirestore,
  persistUserRoleToFirestore,
  type DurableSyncContext,
} from "./aiDurablePersistence";
import { isTrustedAdminOrigin } from "./aiProviderAdminHandler";
import {
  apiSecurityHeaders,
  createRequestId,
  isJsonContentType,
  readStreamBoundedJson,
  sanitizeSingleLine,
} from "./apiSecurity";

export interface AccessHandlerDeps extends AdminAuthOptions {
  accessStore?: AccessControlStore;
}

function resolveAccessSyncContext(
  req: Request,
  deps?: AccessHandlerDeps
): DurableSyncContext {
  const allowlist = parseAdminAllowlist(deps?.env ?? process.env);
  const enabled =
    deps?.durableSync === true ||
    (deps?.durableSync !== false && !deps?.jwksOverride && !deps?.accessStore);
  return {
    projectId: allowlist.projectId,
    idToken: extractBearerToken(req),
    fetchImpl: deps?.fetchImpl,
    disabled: !enabled,
  };
}

async function hydrateAccessStore(
  req: Request,
  store: AccessControlStore,
  deps?: AccessHandlerDeps
): Promise<{ hydrated: boolean; reason: string | null }> {
  const syncCtx = resolveAccessSyncContext(req, deps);
  const loaded = await loadAccessControlFromFirestore(syncCtx);
  if (loaded.hydrated) {
    store.hydrateFromFirestore(loaded.data);
  }
  return { hydrated: loaded.hydrated, reason: loaded.reason ?? null };
}

function headers(requestId: string, extra?: Record<string, string>) {
  return apiSecurityHeaders(requestId, {
    "Cache-Control": "no-store, private, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
    ...(extra || {}),
  });
}

export function handleAccessMethodNotAllowed(allowed: string): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obslugiwana.", requestId },
    { status: 405, headers: headers(requestId, { Allow: allowed }) }
  );
}

/**
 * GET /api/admin/access/me
 * Single canonical endpoint for the client UI to verify real server-side role & permissions.
 * Distinguishes 401 (missing/invalid/expired), 403 (unverified/suspended/revoked/expired invite/forbidden),
 * and 503 (missing server auth configuration or JWKS unavailable) WITHOUT leaking secrets or allowlists.
 */
export async function handleAccessMeGet(
  req: Request,
  deps?: AccessHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const allowlist = parseAdminAllowlist(env);
  const res = await resolveServerPrincipal(req, deps);

  if (!res.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: res.code,
        error: res.error,
        tokenState: res.tokenState,
        authDiag: {
          projectConfigured: Boolean(allowlist.projectId),
          allowlistConfigured: allowlist.configured,
          hasOwnerEnv: allowlist.ownerUids.size > 0 || allowlist.ownerEmails.size > 0,
        },
        requestId,
      },
      { status: res.status, headers: headers(requestId) }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      principal: {
        uid: res.principal.uid,
        email: res.principal.email,
        emailVerified: res.principal.emailVerified,
        role: res.principal.role,
        permissions: res.principal.permissions,
        matchedBy: res.principal.matchedBy,
        inviteStatus: res.principal.inviteStatus,
        roleVersion: res.principal.roleVersion,
        isAdmin: res.principal.isAdmin,
        canAccessAdminPanel: res.principal.permissions.includes("admin_panel"),
      },
      authDiag: {
        projectConfigured: res.configStatus.projectConfigured,
        allowlistConfigured: res.configStatus.allowlistConfigured,
        hasOwnerEnv: allowlist.ownerUids.size > 0 || allowlist.ownerEmails.size > 0,
      },
      requestId,
    },
    { status: 200, headers: headers(requestId) }
  );
}

/**
 * GET /api/admin/access/invites
 * Lists email invitations, UID-bound role records, and minimal-PII audit log.
 * Requires `manage_invites` permission (OWNER_ADMIN or ADMIN).
 */
export async function handleAccessInvitesGet(
  req: Request,
  deps?: AccessHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const auth = await requireRoleAuth(req, ["manage_invites"], deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: headers(requestId) }
    );
  }

  const store = deps?.accessStore ?? getSharedAccessControlStore();
  const loaded = await hydrateAccessStore(req, store, deps);

  const url = new URL(req.url);
  const search = sanitizeSingleLine(url.searchParams.get("search") ?? "", 80);
  const statusParam = sanitizeSingleLine(url.searchParams.get("status") ?? "all", 40);
  const validStatuses = new Set<string>([
    "all",
    "pending",
    "awaiting_email_verification",
    "ready_to_activate",
    "active",
    "suspended",
    "revoked",
    "expired",
  ]);
  const status = (validStatuses.has(statusParam) ? statusParam : "all") as InviteStatus | "all";

  return NextResponse.json(
    {
      ok: true,
      actorRole: auth.principal.role,
      invites: store.listInvites({ status, search }),
      roles: store.listRoles(),
      audit: store.listAudit(80),
      durableSync: loaded,
      requestId,
    },
    { status: 200, headers: headers(requestId) }
  );
}

/**
 * POST /api/admin/access/invites
 * Creates a new email invitation (default role: ASSISTANT_USER).
 */
export async function handleAccessInvitesPost(
  req: Request,
  deps?: AccessHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, code: "UNTRUSTED_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers: headers(requestId) }
    );
  }
  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONTENT_TYPE", error: "Wymagany Content-Type: application/json.", requestId },
      { status: 415, headers: headers(requestId) }
    );
  }

  const auth = await requireRoleAuth(req, ["manage_invites"], deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: headers(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 8 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: headers(requestId) }
    );
  }

  const rawRole = parsed.data.role === undefined ? "ASSISTANT_USER" : parsed.data.role;
  const role: AppRole = isValidAppRole(rawRole) ? rawRole : "ASSISTANT_USER";
  if (parsed.data.role !== undefined && !isValidAppRole(parsed.data.role)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ROLE", error: "Nieprawidlowa rola.", requestId },
      { status: 400, headers: headers(requestId) }
    );
  }

  const store = deps?.accessStore ?? getSharedAccessControlStore();
  await hydrateAccessStore(req, store, deps);
  const created = store.createInvite({
    actorUid: auth.principal.uid,
    actorRole: auth.principal.role,
    email: typeof parsed.data.email === "string" ? parsed.data.email : "",
    role,
    displayName: typeof parsed.data.displayName === "string" ? parsed.data.displayName : "",
    reason: typeof parsed.data.reason === "string" ? parsed.data.reason : "",
    expiresAt: typeof parsed.data.expiresAt === "string" && parsed.data.expiresAt.trim() ? parsed.data.expiresAt.trim() : null,
    nowMs: deps?.nowMs,
  });

  if (!created.ok) {
    return NextResponse.json(
      { ok: false, code: created.code, error: created.error, requestId },
      { status: created.status, headers: headers(requestId) }
    );
  }

  const syncCtx = resolveAccessSyncContext(req, deps);
  const syncResult = await persistInviteToFirestore(syncCtx, created.invite);

  return NextResponse.json(
    {
      ok: true,
      invite: created.invite,
      durableSync: syncResult,
      message: "Zaproszenie zostalo zapisane. Uprawnienia zostana aktywowane po zalogowaniu ze zweryfikowanym e-mailem.",
      requestId,
    },
    { status: 201, headers: headers(requestId) }
  );
}

/**
 * PATCH /api/admin/access/invites
 * Updates an activated UID-bound user's role or status (suspend/restore/revoke/change role).
 */
export async function handleAccessInvitesPatch(
  req: Request,
  deps?: AccessHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, code: "UNTRUSTED_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers: headers(requestId) }
    );
  }
  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONTENT_TYPE", error: "Wymagany Content-Type: application/json.", requestId },
      { status: 415, headers: headers(requestId) }
    );
  }

  const auth = await requireRoleAuth(req, ["manage_invites"], deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: headers(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 8 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: headers(requestId) }
    );
  }

  const targetUid = sanitizeSingleLine(parsed.data.targetUid, 128);
  if (!targetUid) {
    return NextResponse.json(
      { ok: false, code: "TARGET_UID_REQUIRED", error: "Wymagany identyfikator targetUid.", requestId },
      { status: 400, headers: headers(requestId) }
    );
  }

  const nextRole =
    parsed.data.nextRole !== undefined
      ? isValidAppRole(parsed.data.nextRole)
        ? parsed.data.nextRole
        : undefined
      : undefined;
  if (parsed.data.nextRole !== undefined && !nextRole) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ROLE", error: "Nieprawidlowa rola docelowa.", requestId },
      { status: 400, headers: headers(requestId) }
    );
  }

  const rawStatus = parsed.data.nextStatus;
  const nextStatus =
    rawStatus === "active" || rawStatus === "suspended" || rawStatus === "revoked"
      ? rawStatus
      : undefined;
  if (rawStatus !== undefined && !nextStatus) {
    return NextResponse.json(
      { ok: false, code: "INVALID_STATUS", error: "Nieprawidlowy status docelowy.", requestId },
      { status: 400, headers: headers(requestId) }
    );
  }

  const store = deps?.accessStore ?? getSharedAccessControlStore();
  await hydrateAccessStore(req, store, deps);
  const updated = store.updateRoleOrStatus({
    actorUid: auth.principal.uid,
    actorRole: auth.principal.role,
    targetUid,
    nextRole,
    nextStatus,
    reason: typeof parsed.data.reason === "string" ? parsed.data.reason : "",
  });

  if (!updated.ok) {
    return NextResponse.json(
      { ok: false, code: updated.code, error: updated.error, requestId },
      { status: updated.status, headers: headers(requestId) }
    );
  }

  const syncCtx = resolveAccessSyncContext(req, deps);
  const roleSync = await persistUserRoleToFirestore(syncCtx, updated.record);
  const linkedInvite = store.getInviteByEmail(updated.record.emailNormalized);
  if (linkedInvite) {
    await persistInviteToFirestore(syncCtx, linkedInvite);
  }

  return NextResponse.json(
    {
      ok: true,
      record: updated.record,
      durableSync: roleSync,
      message: "Uprawnienia zostaly zaktualizowane. Odswiezono sesje lub wymagane jest ponowne zalogowanie.",
      requestId,
    },
    { status: 200, headers: headers(requestId) }
  );
}

/**
 * DELETE /api/admin/access/invites?inviteId=...&reason=...
 * Revokes a pending or active invitation safely.
 */
export async function handleAccessInvitesDelete(
  req: Request,
  deps?: AccessHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, code: "UNTRUSTED_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers: headers(requestId) }
    );
  }

  const auth = await requireRoleAuth(req, ["manage_invites"], deps);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: headers(requestId) }
    );
  }

  const url = new URL(req.url);
  const inviteId = sanitizeSingleLine(url.searchParams.get("inviteId") ?? "", 64);
  const reason = sanitizeSingleLine(url.searchParams.get("reason") ?? "Cofniecie zaproszenia w panelu.", 200);
  if (!inviteId) {
    return NextResponse.json(
      { ok: false, code: "INVITE_ID_REQUIRED", error: "Wymagany parametr inviteId.", requestId },
      { status: 400, headers: headers(requestId) }
    );
  }

  const store = deps?.accessStore ?? getSharedAccessControlStore();
  await hydrateAccessStore(req, store, deps);
  const revoked = store.revokeInvite({
    actorUid: auth.principal.uid,
    actorRole: auth.principal.role,
    inviteId,
    reason,
  });

  if (!revoked.ok) {
    return NextResponse.json(
      { ok: false, code: revoked.code, error: revoked.error, requestId },
      { status: revoked.status, headers: headers(requestId) }
    );
  }

  const syncCtx = resolveAccessSyncContext(req, deps);
  const inviteSync = await persistInviteToFirestore(syncCtx, revoked.invite);
  if (revoked.invite.boundUid) {
    const updatedRole = store.getUserRole(revoked.invite.boundUid);
    if (updatedRole) {
      await persistUserRoleToFirestore(syncCtx, updatedRole);
    }
  }

  return NextResponse.json(
    {
      ok: true,
      invite: revoked.invite,
      durableSync: inviteSync,
      message: "Zaproszenie zostalo cofniete.",
      requestId,
    },
    { status: 200, headers: headers(requestId) }
  );
}
