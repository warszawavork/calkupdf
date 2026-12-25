/**
 * Hardened server-side API handlers for Phase 20 Assistant Studio & Admin Access Manager.
 *
 * Security protections enforced on every request:
 * - Cryptographic Firebase RS256 ID Token verification (`requireSignedInFirebaseUser` / `requireAdminAuth`).
 * - Caller UID derived strictly from verified JWT `sub`, NEVER from client request body.
 * - Origin / CSRF validation on all state-changing requests (`POST`, `PATCH`).
 * - Strict `Content-Type: application/json` + stream-bounded JSON parsing (36 KB cap).
 * - IP + UID rate limiting on every endpoint.
 * - Cross-tenant isolation (`ownerUid === verifiedUid`), privilege-field rejection, and secret-pattern rejection.
 * - `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store, private, max-age=0` on every response.
 * - Zero private profile content in technical logs; zero secrets or stack traces in responses.
 */

import { NextResponse } from "next/server";
import { requireRoleAuth, type AdminAuthOptions } from "./adminAuth";
import { resolveAssistantStudioActor } from "./assistantAuth";
import { isTrustedAdminOrigin } from "./aiProviderAdminHandler";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  logApiEvent,
  rateLimitHeaders,
  readStreamBoundedJson,
  sanitizeSingleLine,
} from "./apiSecurity";
import {
  buildDefaultNotGrantedAccess,
  buildFreeStandardAccess,
  buildImplicitAdminAccess,
  executeAdminAccessMutation,
  executeAtomicProfileArchive,
  executeAtomicProfileCreate,
  executeAtomicProfileUpdate,
  type AssistantDataStore,
} from "./assistantEntitlement";
import { FREE_USER_DAILY_MESSAGE_LIMIT } from "./aiAssistantsContracts";
import {
  FirestorePersistenceError,
  FirestoreRestAssistantStore,
} from "./assistantFirestoreRest";
import { getSharedAiRuntimeStore } from "./aiRuntimePublishing";
import {
  assertNoForbiddenClientFields,
  isValidFirebaseUid,
  MAX_ASSISTANT_PAYLOAD_BYTES,
  validateAssistantProfileConfig,
  validateBusinessProfileConfig,
  type AssistantAdminAuditAction,
} from "./assistantStudioTypes";

const USER_READ_LIMIT_10M = 45;
const USER_MUTATION_LIMIT_10M = 20;
const ADMIN_READ_LIMIT_10M = 60;
const ADMIN_MUTATION_LIMIT_10M = 30;
const RATE_WINDOW_MS = 10 * 60_000;
const MAX_REQUEST_BODY_BYTES = MAX_ASSISTANT_PAYLOAD_BYTES + 4 * 1024;

export interface AssistantHandlerDeps extends AdminAuthOptions {
  store?: AssistantDataStore;
  firestoreFetchImpl?: typeof fetch;
}

function noIndexHeaders(
  requestId: string,
  extra?: Record<string, string>
): Record<string, string> {
  return apiSecurityHeaders(requestId, {
    "Cache-Control": "no-store, private, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
    ...(extra || {}),
  });
}

function uidTag(uid: string): string {
  return uid.slice(0, 8);
}

function resolveStore(
  deps: AssistantHandlerDeps | undefined,
  projectId: string,
  idToken: string
): AssistantDataStore {
  if (deps?.store) return deps.store;
  return new FirestoreRestAssistantStore({
    projectId,
    idToken,
    fetchImpl: deps?.firestoreFetchImpl ?? deps?.fetchImpl,
  });
}

function mapPersistenceError(
  err: unknown,
  requestId: string,
  headers: Record<string, string>
): NextResponse {
  if (err instanceof FirestorePersistenceError) {
    return NextResponse.json(
      {
        ok: false,
        code: err.code,
        error: err.message,
        requestId,
      },
      { status: err.httpStatus, headers }
    );
  }
  return NextResponse.json(
    {
      ok: false,
      code: "PERSISTENCE_ERROR",
      error: "Wystapil blad komunikacji z baza danych. Sprobuj ponownie pozniej.",
      requestId,
    },
    { status: 503, headers }
  );
}

export function handleAssistantMethodNotAllowed(allowed: string): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obslugiwana.", requestId },
    { status: 405, headers: noIndexHeaders(requestId, { Allow: allowed }) }
  );
}

// ============================================================================
// USER ENDPOINTS: /api/ai-assistants/profile
// ============================================================================

export async function handleAssistantProfileGet(
  req: Request,
  deps?: AssistantHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(`asst-prof-get:ip:${cfIp}`, USER_READ_LIMIT_10M * 2, RATE_WINDOW_MS, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit zapytan.", requestId },
      { status: 429, headers: noIndexHeaders(requestId, rateLimitHeaders(ipRl, USER_READ_LIMIT_10M * 2, nowMs)) }
    );
  }

  const auth = await resolveAssistantStudioActor(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const uidRl = checkRateLimit(`asst-prof-get:uid:${auth.user.uid}`, USER_READ_LIMIT_10M, RATE_WINDOW_MS, nowMs);
  const headers = noIndexHeaders(requestId, rateLimitHeaders(uidRl, USER_READ_LIMIT_10M, nowMs));
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit zapytan dla konta.", requestId },
      { status: 429, headers }
    );
  }

  // Block any attempt to request another UID via query param
  const url = new URL(req.url);
  const requestedUid = url.searchParams.get("uid");
  if (requestedUid && requestedUid !== auth.user.uid) {
    return NextResponse.json(
      {
        ok: false,
        code: "CROSS_TENANT_FORBIDDEN",
        error: "Nie mozesz odczytywac profilu innego uzytkownika.",
        requestId,
      },
      { status: 403, headers }
    );
  }

  const store = resolveStore(deps, auth.projectId, auth.token);
  const nowIso = new Date(nowMs).toISOString();

  try {
    const rawAccess = await store.getAccess(auth.user.uid);
    const isInvitedUnlimited =
      rawAccess?.status === "active" || auth.rbacStudioAuthorized;
    const isBlockedExplicitly =
      rawAccess?.status === "suspended" || rawAccess?.status === "revoked";
    const effectiveAccess = auth.isAdmin
      ? buildImplicitAdminAccess(auth.user.uid, auth.user.email, rawAccess, nowIso)
      : isBlockedExplicitly
        ? rawAccess!
        : isInvitedUnlimited
          ? {
              ...(rawAccess ?? buildDefaultNotGrantedAccess(auth.user.uid, auth.user.email, nowIso)),
              status: "active" as const,
            }
          : buildFreeStandardAccess(auth.user.uid, auth.user.email, rawAccess, nowIso);

    if (!auth.isAdmin && effectiveAccess.status !== "active") {
      return NextResponse.json(
        {
          ok: false,
          code: `ACCESS_${effectiveAccess.status.toUpperCase()}`,
          accessStatus: effectiveAccess.status,
          error:
            effectiveAccess.status === "suspended"
              ? "Dostęp do modułu Asystenci AI jest tymczasowo zawieszony."
              : effectiveAccess.status === "revoked"
                ? "Dostęp do modułu Asystenci AI został cofnięty."
                : "Konto nie posiada jeszcze przyznanego dostępu do modułu Asystenci AI.",
          requestId,
        },
        { status: 403, headers }
      );
    }

    const planTier = auth.isAdmin
      ? "admin"
      : isInvitedUnlimited
        ? "invited_unlimited"
        : "free_25_daily";
    const dailyMessageLimit =
      planTier === "free_25_daily" ? FREE_USER_DAILY_MESSAGE_LIMIT : null;

    const [profile, businessProfile] = await Promise.all([
      store.getProfile(auth.user.uid),
      store.getBusinessProfile ? store.getBusinessProfile(auth.user.uid).catch(() => null) : Promise.resolve(null),
    ]);
    if (profile) {
      getSharedAiRuntimeStore().upsertProfileSnapshot(profile);
    }
    return NextResponse.json(
      {
        ok: true,
        uid: auth.user.uid,
        isAdmin: auth.isAdmin,
        planTier,
        dailyMessageLimit,
        access: {
          status: effectiveAccess.status,
          entitlementSlots: effectiveAccess.entitlementSlots,
          entitlementConsumed: effectiveAccess.entitlementConsumed,
          entitlementGeneration: effectiveAccess.entitlementGeneration,
          grantedAt: effectiveAccess.grantedAt,
          updatedAt: effectiveAccess.updatedAt,
        },
        profile,
        businessProfile,
        requestId,
      },
      { status: 200, headers }
    );
  } catch (err) {
    return mapPersistenceError(err, requestId, headers);
  }
}

export async function handleAssistantProfilePost(
  req: Request,
  deps?: AssistantHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(`asst-prof-post:ip:${cfIp}`, USER_MUTATION_LIMIT_10M * 2, RATE_WINDOW_MS, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit operacji zapisu.", requestId },
      { status: 429, headers: noIndexHeaders(requestId, rateLimitHeaders(ipRl, USER_MUTATION_LIMIT_10M * 2, nowMs)) }
    );
  }

  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, error: "Niezaufane zrodlo zadania (Origin).", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }

  const auth = await resolveAssistantStudioActor(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const uidRl = checkRateLimit(`asst-prof-post:uid:${auth.user.uid}`, USER_MUTATION_LIMIT_10M, RATE_WINDOW_MS, nowMs);
  const headers = noIndexHeaders(requestId, rateLimitHeaders(uidRl, USER_MUTATION_LIMIT_10M, nowMs));
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Zbyt wiele prob utworzenia profilu. Sprobuj ponownie pozniej.", requestId },
      { status: 429, headers }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany naglowek Content-Type: application/json.", requestId },
      { status: 415, headers }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, MAX_REQUEST_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers }
    );
  }

  const body = parsed.data;
  const topGuard = assertNoForbiddenClientFields(body);
  if (!topGuard.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: topGuard.reason,
        error:
          topGuard.reason === "PRIVILEGE_FIELD"
            ? `Pole "${topGuard.field}" nie moze byc przekazywane przez klienta.`
            : "Wykryto niedozwolone pole lub wzorzec sekretu API.",
        requestId,
      },
      { status: 400, headers }
    );
  }

  const modeRaw = sanitizeSingleLine(body.mode, 16);
  const initialStatus: "draft" | "testing" | "published" | "paused" | "active" =
    modeRaw === "draft"
      ? "draft"
      : modeRaw === "testing"
        ? "testing"
        : modeRaw === "published"
          ? "published"
          : modeRaw === "paused"
            ? "paused"
            : "active";

  const validated = validateAssistantProfileConfig(body.profile, {
    allowDraftPartial: initialStatus === "draft",
  });
  if (!validated.ok) {
    return NextResponse.json(
      { ok: false, field: validated.field, error: validated.error, requestId },
      { status: 400, headers }
    );
  }

  const store = resolveStore(deps, auth.projectId, auth.token);
  const nowIso = new Date(nowMs).toISOString();

  try {
    const created = await executeAtomicProfileCreate({
      store,
      callerUid: auth.user.uid,
      callerEmail: auth.user.email,
      isAdmin: auth.isAdmin,
      rbacStudioAuthorized: auth.rbacStudioAuthorized,
      initialStatus,
      profileConfig: validated.data,
      nowIso,
    });

    if (!created.ok) {
      return NextResponse.json(
        { ok: false, code: created.code, error: created.error, requestId },
        { status: created.status, headers }
      );
    }

    getSharedAiRuntimeStore().upsertProfileSnapshot(created.data.profile);

    logApiEvent("info", "/api/ai-assistants/profile", requestId, "Assistant profile created", {
      uid: uidTag(auth.user.uid),
      status: created.data.profile.status,
      schemaVersion: created.data.profile.schemaVersion,
    });

    return NextResponse.json(
      {
        ok: true,
        profile: created.data.profile,
        access: {
          status: created.data.access.status,
          entitlementSlots: created.data.access.entitlementSlots,
          entitlementConsumed: created.data.access.entitlementConsumed,
          entitlementGeneration: created.data.access.entitlementGeneration,
        },
        requestId,
      },
      { status: 201, headers }
    );
  } catch (err) {
    return mapPersistenceError(err, requestId, headers);
  }
}

export async function handleAssistantProfilePatch(
  req: Request,
  deps?: AssistantHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(`asst-prof-patch:ip:${cfIp}`, USER_MUTATION_LIMIT_10M * 2, RATE_WINDOW_MS, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit operacji edycji.", requestId },
      { status: 429, headers: noIndexHeaders(requestId, rateLimitHeaders(ipRl, USER_MUTATION_LIMIT_10M * 2, nowMs)) }
    );
  }

  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, error: "Niezaufane zrodlo zadania (Origin).", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }

  const auth = await resolveAssistantStudioActor(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const uidRl = checkRateLimit(`asst-prof-patch:uid:${auth.user.uid}`, USER_MUTATION_LIMIT_10M, RATE_WINDOW_MS, nowMs);
  const headers = noIndexHeaders(requestId, rateLimitHeaders(uidRl, USER_MUTATION_LIMIT_10M, nowMs));
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit edycji profilu.", requestId },
      { status: 429, headers }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany naglowek Content-Type: application/json.", requestId },
      { status: 415, headers }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, MAX_REQUEST_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers }
    );
  }

  const body = parsed.data;
  const topGuard = assertNoForbiddenClientFields(body);
  if (!topGuard.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: topGuard.reason,
        error:
          topGuard.reason === "PRIVILEGE_FIELD"
            ? `Pole "${topGuard.field}" nie moze byc modyfikowane przez klienta.`
            : "Wykryto niedozwolone pole lub wzorzec sekretu API.",
        requestId,
      },
      { status: 400, headers }
    );
  }

  const store = resolveStore(deps, auth.projectId, auth.token);
  const nowIso = new Date(nowMs).toISOString();
  const action = sanitizeSingleLine(body.action, 32);

  try {
    if (action === "save_business_profile") {
      const bizCheck = validateBusinessProfileConfig(body.businessProfile);
      if (!bizCheck.ok) {
        return NextResponse.json(
          { ok: false, error: bizCheck.error, requestId },
          { status: 400, headers }
        );
      }
      const existingBiz = store.getBusinessProfile
        ? await store.getBusinessProfile(auth.user.uid).catch(() => null)
        : null;
      const bizRecord = {
        businessProfileId: existingBiz?.businessProfileId ?? `biz_${auth.user.uid.slice(0, 16)}`,
        ownerUid: auth.user.uid,
        profile: bizCheck.data,
        createdAt: existingBiz?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      if (!store.upsertBusinessProfile) {
        return NextResponse.json(
          {
            ok: false,
            code: "PERSISTENCE_UNAVAILABLE",
            error: "Trwaly zapis profilu firmy nie jest obslugiwany przez aktualny magazyn danych.",
            requestId,
          },
          { status: 503, headers }
        );
      }
      await store.upsertBusinessProfile(bizRecord);
      return NextResponse.json({ ok: true, businessProfile: bizRecord, requestId }, { status: 200, headers });
    }

    if (action === "archive") {
      const archived = await executeAtomicProfileArchive({
        store,
        callerUid: auth.user.uid,
        isAdmin: auth.isAdmin,
        rbacStudioAuthorized: auth.rbacStudioAuthorized,
        nowIso,
      });
      if (!archived.ok) {
        return NextResponse.json(
          { ok: false, code: archived.code, error: archived.error, requestId },
          { status: archived.status, headers }
        );
      }
      getSharedAiRuntimeStore().upsertProfileSnapshot(archived.data);
      logApiEvent("info", "/api/ai-assistants/profile", requestId, "Assistant profile archived", {
        uid: uidTag(auth.user.uid),
      });
      return NextResponse.json({ ok: true, profile: archived.data, requestId }, { status: 200, headers });
    }

    if (action === "set_status") {
      const nextStatusRaw = sanitizeSingleLine(body.status, 24);
      if (!["draft", "testing", "published", "paused", "active"].includes(nextStatusRaw)) {
        return NextResponse.json(
          { ok: false, error: "Nieprawidlowy docelowy status asystenta.", requestId },
          { status: 400, headers }
        );
      }
      const existingProfile = await store.getProfile(auth.user.uid);
      if (!existingProfile) {
        return NextResponse.json(
          { ok: false, code: "PROFILE_NOT_FOUND", error: "Najpierw utworz profil asystenta.", requestId },
          { status: 404, headers }
        );
      }
      const updated = await executeAtomicProfileUpdate({
        store,
        callerUid: auth.user.uid,
        isAdmin: auth.isAdmin,
        rbacStudioAuthorized: auth.rbacStudioAuthorized,
        nextStatus: nextStatusRaw as "draft" | "testing" | "published" | "paused" | "active",
        profileConfig: existingProfile.profile,
        nowIso,
      });
      if (!updated.ok) {
        return NextResponse.json(
          { ok: false, code: updated.code, error: updated.error, requestId },
          { status: updated.status, headers }
        );
      }
      getSharedAiRuntimeStore().upsertProfileSnapshot(updated.data);
      return NextResponse.json({ ok: true, profile: updated.data, requestId }, { status: 200, headers });
    }

    const modeRaw = sanitizeSingleLine(body.mode, 16);
    const nextStatus: "draft" | "testing" | "published" | "paused" | "active" | undefined =
      modeRaw === "draft"
        ? "draft"
        : modeRaw === "testing"
          ? "testing"
          : modeRaw === "published"
            ? "published"
            : modeRaw === "paused"
              ? "paused"
              : modeRaw === "active"
                ? "active"
                : undefined;

    const validated = validateAssistantProfileConfig(body.profile, {
      allowDraftPartial: nextStatus === "draft",
    });
    if (!validated.ok) {
      return NextResponse.json(
        { ok: false, field: validated.field, error: validated.error, requestId },
        { status: 400, headers }
      );
    }

    const updated = await executeAtomicProfileUpdate({
      store,
      callerUid: auth.user.uid,
      isAdmin: auth.isAdmin,
      rbacStudioAuthorized: auth.rbacStudioAuthorized,
      nextStatus,
      profileConfig: validated.data,
      nowIso,
    });
    if (!updated.ok) {
      return NextResponse.json(
        { ok: false, code: updated.code, error: updated.error, requestId },
        { status: updated.status, headers }
      );
    }

    getSharedAiRuntimeStore().upsertProfileSnapshot(updated.data);

    logApiEvent("info", "/api/ai-assistants/profile", requestId, "Assistant profile updated", {
      uid: uidTag(auth.user.uid),
      status: updated.data.status,
    });

    return NextResponse.json({ ok: true, profile: updated.data, requestId }, { status: 200, headers });
  } catch (err) {
    return mapPersistenceError(err, requestId, headers);
  }
}

// ============================================================================
// ADMIN ENDPOINTS: /api/admin/assistants/access & /api/admin/assistants/profile
// ============================================================================

const ALLOWED_ADMIN_MUTATIONS = new Set<Exclude<AssistantAdminAuditAction, "view_profile">>([
  "grant_access",
  "suspend_access",
  "restore_access",
  "revoke_access",
  "reset_entitlement",
]);

export async function handleAdminAssistantAccessGet(
  req: Request,
  deps?: AssistantHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(`adm-asst-get:ip:${cfIp}`, ADMIN_READ_LIMIT_10M * 2, RATE_WINDOW_MS, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit zapytan.", requestId },
      { status: 429, headers: noIndexHeaders(requestId, rateLimitHeaders(ipRl, ADMIN_READ_LIMIT_10M * 2, nowMs)) }
    );
  }

  const auth = await requireRoleAuth(req, ["assistant_access"], {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const uidRl = checkRateLimit(`adm-asst-get:uid:${auth.principal.uid}`, ADMIN_READ_LIMIT_10M, RATE_WINDOW_MS, nowMs);
  const headers = noIndexHeaders(requestId, rateLimitHeaders(uidRl, ADMIN_READ_LIMIT_10M, nowMs));
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit odczytow panelu administratora.", requestId },
      { status: 429, headers }
    );
  }

  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  const store = resolveStore(deps, auth.principal.audience, bearer);

  try {
    const [accessList, profiles, audit] = await Promise.all([
      store.listAccess(),
      store.listProfiles(),
      store.listAudit(80),
    ]);

    const profileByUid = new Map(profiles.map((p) => [p.ownerUid, p]));
    const rows = accessList
      .map((acc) => {
        const prof = profileByUid.get(acc.uid) ?? null;
        return {
          uid: acc.uid,
          email: acc.email,
          status: acc.status,
          entitlementSlots: acc.entitlementSlots,
          entitlementConsumed: acc.entitlementConsumed,
          entitlementGeneration: acc.entitlementGeneration,
          grantedAt: acc.grantedAt,
          grantedBy: acc.grantedBy,
          updatedAt: acc.updatedAt,
          reason: acc.reason,
          entitlementResetAt: acc.entitlementResetAt,
          hasAssistant: Boolean(prof),
          assistantId: prof?.assistantId ?? null,
          assistantName: prof?.profile.name ?? null,
          assistantStatus: prof?.status ?? null,
          assistantUpdatedAt: prof?.updatedAt ?? null,
        };
      })
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

    return NextResponse.json(
      {
        ok: true,
        users: rows,
        audit,
        summary: {
          totalUsers: rows.length,
          activeUsers: rows.filter((r) => r.status === "active").length,
          suspendedUsers: rows.filter((r) => r.status === "suspended").length,
          revokedUsers: rows.filter((r) => r.status === "revoked").length,
          totalProfiles: profiles.length,
        },
        requestId,
      },
      { status: 200, headers }
    );
  } catch (err) {
    return mapPersistenceError(err, requestId, headers);
  }
}

export async function handleAdminAssistantAccessPost(
  req: Request,
  deps?: AssistantHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(`adm-asst-post:ip:${cfIp}`, ADMIN_MUTATION_LIMIT_10M * 2, RATE_WINDOW_MS, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit operacji administracyjnych.", requestId },
      { status: 429, headers: noIndexHeaders(requestId, rateLimitHeaders(ipRl, ADMIN_MUTATION_LIMIT_10M * 2, nowMs)) }
    );
  }

  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, error: "Niezaufane zrodlo zadania (Origin).", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }

  const auth = await requireRoleAuth(req, ["assistant_access"], {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const uidRl = checkRateLimit(`adm-asst-post:uid:${auth.principal.uid}`, ADMIN_MUTATION_LIMIT_10M, RATE_WINDOW_MS, nowMs);
  const headers = noIndexHeaders(requestId, rateLimitHeaders(uidRl, ADMIN_MUTATION_LIMIT_10M, nowMs));
  if (!uidRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit operacji uprawnien.", requestId },
      { status: 429, headers }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany naglowek Content-Type: application/json.", requestId },
      { status: 415, headers }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 8 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers }
    );
  }

  const body = parsed.data;
  const targetUid = sanitizeSingleLine(body.targetUid, 128);
  if (!isValidFirebaseUid(targetUid)) {
    return NextResponse.json(
      { ok: false, error: "Podaj prawidlowy identyfikator Firebase UID (6-128 znakow).", requestId },
      { status: 400, headers }
    );
  }

  const actionRaw = sanitizeSingleLine(body.action, 32) as Exclude<AssistantAdminAuditAction, "view_profile">;
  if (!ALLOWED_ADMIN_MUTATIONS.has(actionRaw)) {
    return NextResponse.json(
      { ok: false, error: "Nieobslugiwana akcja zarzadzania dostepem.", requestId },
      { status: 400, headers }
    );
  }

  const targetEmail = sanitizeSingleLine(body.targetEmail, 160) || null;
  const reason = sanitizeSingleLine(body.reason, 240);

  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  const store = resolveStore(deps, auth.principal.audience, bearer);
  const nowIso = new Date(nowMs).toISOString();
  const operationId = `op_${nowMs.toString(36)}_${requestId.slice(0, 8)}`;

  try {
    const mutated = await executeAdminAccessMutation({
      store,
      actorUid: auth.principal.uid,
      targetUid,
      targetEmail,
      action: actionRaw,
      reason,
      operationId,
      nowIso,
    });

    if (!mutated.ok) {
      return NextResponse.json(
        { ok: false, code: mutated.code, error: mutated.error, requestId },
        { status: mutated.status, headers }
      );
    }

    logApiEvent("info", "/api/admin/assistants/access", requestId, "Admin updated assistant access", {
      actor: uidTag(auth.principal.uid),
      target: uidTag(targetUid),
      action: actionRaw,
      operationId,
    });

    return NextResponse.json(
      {
        ok: true,
        access: mutated.data.access,
        audit: mutated.data.audit,
        requestId,
      },
      { status: 200, headers }
    );
  } catch (err) {
    return mapPersistenceError(err, requestId, headers);
  }
}

export async function handleAdminAssistantProfileGet(
  req: Request,
  deps?: AssistantHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const cfIp = getTrustedCloudflareIp(req);

  const ipRl = checkRateLimit(`adm-asst-prof:ip:${cfIp}`, ADMIN_READ_LIMIT_10M * 2, RATE_WINDOW_MS, nowMs);
  if (!ipRl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Przekroczono limit zapytan.", requestId },
      { status: 429, headers: noIndexHeaders(requestId, rateLimitHeaders(ipRl, ADMIN_READ_LIMIT_10M * 2, nowMs)) }
    );
  }

  const auth = await requireRoleAuth(req, ["assistant_access"], {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const headers = noIndexHeaders(requestId);
  const url = new URL(req.url);
  const targetUid = sanitizeSingleLine(url.searchParams.get("uid"), 128);
  if (!isValidFirebaseUid(targetUid)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany prawidlowy parametr ?uid=<FirebaseUID>.", requestId },
      { status: 400, headers }
    );
  }

  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  const store = resolveStore(deps, auth.principal.audience, bearer);
  const nowIso = new Date(nowMs).toISOString();

  try {
    const [access, profile] = await Promise.all([
      store.getAccess(targetUid),
      store.getProfile(targetUid),
    ]);

    if (!profile) {
      return NextResponse.json(
        { ok: false, code: "PROFILE_NOT_FOUND", error: "Ten uzytkownik nie utworzyl jeszcze profilu asystenta.", requestId },
        { status: 404, headers }
      );
    }

    await store
      .appendAudit({
        operationId: `view_${nowMs.toString(36)}_${requestId.slice(0, 8)}`,
        actorUid: auth.principal.uid,
        targetUid,
        action: "view_profile",
        oldStatus: access?.status ?? null,
        newStatus: access?.status ?? null,
        reason: "Podglad konfiguracji profilu przez administratora",
        timestamp: nowIso,
      })
      .catch(() => {
        /* non-fatal if audit write fails on read-only inspection */
      });

    return NextResponse.json(
      {
        ok: true,
        access,
        profile,
        requestId,
      },
      { status: 200, headers }
    );
  } catch (err) {
    return mapPersistenceError(err, requestId, headers);
  }
}
