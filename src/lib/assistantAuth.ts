/**
 * Server-side Firebase Auth verification for Assistant Studio user & admin endpoints.
 *
 * Uses existing RS256 JWKS verification in `adminAuth.ts` (never weakens auth,
 * never trusts client-supplied UID, never hardcodes owner emails).
 */

import {
  extractBearerToken,
  parseAdminAllowlist,
  resolveServerPrincipal,
  verifyFirebaseIdToken,
  type AdminAuthOptions,
  type VerifiedFirebaseToken,
} from "./adminAuth";
import { hasPermission, type AppRole } from "./accessControl";

export type SignedInUserAuthResult =
  | {
      ok: true;
      token: string;
      user: VerifiedFirebaseToken;
      isAdmin: boolean;
      matchedAdminBy: "uid" | "email" | null;
      projectId: string;
    }
  | {
      ok: false;
      status: 401 | 403 | 503;
      code:
        | "MISSING_TOKEN"
        | "INVALID_TOKEN"
        | "TOKEN_EXPIRED"
        | "EMAIL_NOT_VERIFIED"
        | "AUTH_CONFIG_MISSING"
        | "AUTH_SERVICE_UNAVAILABLE";
      error: string;
    };

/**
 * Cryptographically verifies any signed-in Firebase user's RS256 ID Token
 * and derives `isAdmin` strictly from server-side `ADMIN_UIDS` / `ADMIN_EMAILS`.
 */
export async function requireSignedInFirebaseUser(
  req: Request,
  options?: AdminAuthOptions
): Promise<SignedInUserAuthResult> {
  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: "MISSING_TOKEN",
      error: "Wymagane zalogowanie przez Firebase Auth.",
    };
  }

  const allowlist = parseAdminAllowlist(options?.env);
  if (!allowlist.projectId) {
    return {
      ok: false,
      status: 503,
      code: "AUTH_CONFIG_MISSING",
      error:
        "Brak zmiennej FIREBASE_PROJECT_ID (lub NEXT_PUBLIC_FIREBASE_PROJECT_ID) po stronie serwera.",
    };
  }

  const verified = await verifyFirebaseIdToken(token, allowlist.projectId, {
    nowMs: options?.nowMs,
    fetchImpl: options?.fetchImpl,
    jwksOverride: options?.jwksOverride,
  });

  if (!verified.ok) {
    if (verified.code === "AUTH_SERVICE_UNAVAILABLE") {
      return {
        ok: false,
        status: 503,
        code: "AUTH_SERVICE_UNAVAILABLE",
        error: "Usluga weryfikacji tozsamosci (Google JWKS) jest chwilowo niedostepna.",
      };
    }
    const expired = verified.detailCode === "EXPIRED";
    return {
      ok: false,
      status: 401,
      code: expired ? "TOKEN_EXPIRED" : "INVALID_TOKEN",
      error: expired
        ? "Token sesji Firebase wygasl. Odswiez sesje lub zaloguj sie ponownie."
        : "Nieprawidlowy token autoryzacyjny Firebase.",
    };
  }

  const { claims } = verified;
  if (!claims.emailVerified) {
    return {
      ok: false,
      status: 403,
      code: "EMAIL_NOT_VERIFIED",
      error: "Konto wymaga zweryfikowanego adresu e-mail.",
    };
  }

  let isAdmin = false;
  let matchedAdminBy: "uid" | "email" | null = null;
  if (allowlist.configured) {
    if (allowlist.uids.has(claims.uid)) {
      isAdmin = true;
      matchedAdminBy = "uid";
    } else if (claims.email && allowlist.emails.has(claims.email)) {
      isAdmin = true;
      matchedAdminBy = "email";
    }
  }

  return {
    ok: true,
    token,
    user: claims,
    isAdmin,
    matchedAdminBy,
    projectId: allowlist.projectId,
  };
}

export type AssistantStudioActorResult =
  | {
      ok: true;
      token: string;
      user: VerifiedFirebaseToken;
      isAdmin: boolean;
      rbacStudioAuthorized: boolean;
      role: AppRole;
      matchedAdminBy: "uid" | "email" | null;
      projectId: string;
    }
  | {
      ok: false;
      status: 401 | 403 | 503;
      code:
        | "MISSING_TOKEN"
        | "INVALID_TOKEN"
        | "TOKEN_EXPIRED"
        | "EMAIL_NOT_VERIFIED"
        | "AUTH_CONFIG_MISSING"
        | "AUTH_SERVICE_UNAVAILABLE"
        | "ACCESS_SUSPENDED"
        | "ACCESS_REVOKED"
        | "ACCESS_EXPIRED";
      error: string;
    };

/**
 * Resolves a verified Firebase user together with unified RBAC role/revocation checks
 * (`resolveServerPrincipal`) without breaking env-less user entitlement tests.
 */
export async function resolveAssistantStudioActor(
  req: Request,
  options?: AdminAuthOptions
): Promise<AssistantStudioActorResult> {
  const auth = await requireSignedInFirebaseUser(req, options);
  if (!auth.ok) return auth;

  const principalRes = await resolveServerPrincipal(req, {
    env: options?.env,
    nowMs: options?.nowMs,
    fetchImpl: options?.fetchImpl,
    jwksOverride: options?.jwksOverride,
    accessStore: options?.accessStore,
    verifiedUser: auth.user,
  });

  if (!principalRes.ok) {
    if (principalRes.code === "ACCOUNT_SUSPENDED") {
      return {
        ok: false,
        status: 403,
        code: "ACCESS_SUSPENDED",
        error: principalRes.error,
      };
    }
    if (principalRes.code === "INVITE_REVOKED") {
      return {
        ok: false,
        status: 403,
        code: "ACCESS_REVOKED",
        error: principalRes.error,
      };
    }
    if (principalRes.code === "INVITE_EXPIRED") {
      return {
        ok: false,
        status: 403,
        code: "ACCESS_EXPIRED",
        error: principalRes.error,
      };
    }
    return {
      ...auth,
      rbacStudioAuthorized: false,
      role: auth.isAdmin ? "ADMIN" : "USER",
    };
  }

  const role = principalRes.principal.role;
  const isPrivilegedAdmin =
    auth.isAdmin || role === "OWNER_ADMIN" || role === "ADMIN";
  const rbacStudioAuthorized = hasPermission(role, "assistant_studio");

  return {
    ok: true,
    token: auth.token,
    user: auth.user,
    isAdmin: isPrivilegedAdmin,
    rbacStudioAuthorized,
    role,
    matchedAdminBy:
      auth.matchedAdminBy ??
      (isPrivilegedAdmin
        ? principalRes.principal.matchedBy.includes("email")
          ? "email"
          : "uid"
        : null),
    projectId: auth.projectId,
  };
}
