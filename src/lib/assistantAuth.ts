/**
 * Server-side Firebase Auth verification for Assistant Studio user & admin endpoints.
 *
 * Uses existing RS256 JWKS verification in `adminAuth.ts` (never weakens auth,
 * never trusts client-supplied UID, never hardcodes owner emails).
 */

import {
  extractBearerToken,
  parseAdminAllowlist,
  verifyFirebaseIdToken,
  type AdminAuthOptions,
  type VerifiedFirebaseToken,
} from "./adminAuth";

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
      error: "Brak konfiguracji projektu Firebase po stronie serwera.",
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
        error: "Usluga weryfikacji tozsamosci jest chwilowo niedostepna.",
      };
    }
    return {
      ok: false,
      status: 401,
      code: "INVALID_TOKEN",
      error: "Nieprawidlowy lub wygasly token autoryzacyjny.",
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
