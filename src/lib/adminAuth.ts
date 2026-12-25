/**
 * Server-side Firebase ID Token cryptographic verification & Admin authorization.
 *
 * Designed for Cloudflare Workers (Web Crypto API only, zero Node-only crypto deps)
 * and Node.js 20+. Implements Google's Firebase ID Token verification specification:
 * - Verifies RS256 JWT signature against Google's official JWKS keys
 * - Verifies `alg`, `kid`, `iss`, `aud`, `exp`, `iat`, `auth_time`, `sub`, and `email_verified`
 * - Enforces FAIL-CLOSED admin authorization using server-only `ADMIN_EMAILS` / `ADMIN_UIDS`
 */

import {
  getSharedAccessControlStore,
  hasPermission,
  isAdminRole,
  normalizeEmailAddress,
  ROLE_PERMISSIONS,
  type AccessControlStore,
  type AppPermission,
  type AppRole,
  type InviteStatus,
} from "./accessControl";
import {
  loadUserRoleFromFirestore,
  persistInviteToFirestore,
  persistUserRoleToFirestore,
} from "./aiDurablePersistence";

export const FIREBASE_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

const CLOCK_SKEW_SECONDS = 30;
const MIN_JWKS_CACHE_MS = 60_000;
const DEFAULT_JWKS_CACHE_MS = 60 * 60_000;
const MAX_JWKS_CACHE_MS = 6 * 60 * 60_000;
const FORCE_REFRESH_COOLDOWN_MS = 15_000;
const JWKS_FETCH_TIMEOUT_MS = 6_000;
const MAX_TOKEN_LENGTH = 8_192;

export interface FirebaseJwk extends JsonWebKey {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  issuer: string;
  audience: string;
  issuedAt: number;
  expiresAt: number;
}

export interface VerifiedAdminUser extends VerifiedFirebaseToken {
  matchedBy: "uid" | "email";
}

export type AdminAuthResult =
  | { ok: true; admin: VerifiedAdminUser }
  | {
      ok: false;
      status: 401 | 403 | 503;
      code:
        | "MISSING_TOKEN"
        | "INVALID_TOKEN"
        | "TOKEN_EXPIRED"
        | "EMAIL_NOT_VERIFIED"
        | "FORBIDDEN"
        | "ADMIN_CONFIG_MISSING"
        | "AUTH_SERVICE_UNAVAILABLE";
      detailCode?:
        | "PROJECT_ID_MISSING"
        | "ALLOWLIST_MISSING"
        | "EXPIRED"
        | "WRONG_ISSUER"
        | "WRONG_AUDIENCE"
        | "INVALID_SIGNATURE"
        | "MALFORMED";
      error: string;
    };

export interface AdminAllowlistConfig {
  projectId: string | null;
  emails: ReadonlySet<string>;
  uids: ReadonlySet<string>;
  ownerEmails: ReadonlySet<string>;
  ownerUids: ReadonlySet<string>;
  configured: boolean;
}

export interface AdminAuthOptions {
  env?: Record<string, string | undefined>;
  nowMs?: number;
  fetchImpl?: typeof fetch;
  jwksOverride?: FirebaseJwk[];
  accessStore?: AccessControlStore;
  /** Optional already-verified Firebase ID token claims from the same request lifecycle. */
  verifiedUser?: VerifiedFirebaseToken;
  /**
   * Controls Firestore REST cold-start hydration / write-through for `AccessControlStore`.
   * Defaults to true in real server runtimes (when neither `jwksOverride` nor custom `accessStore` is injected).
   */
  durableSync?: boolean;
}

interface JwksCacheState {
  keysByKid: Map<string, FirebaseJwk>;
  expiresAtMs: number;
  lastForceRefreshMs: number;
}

const SHARED_TEXT_ENCODER = new TextEncoder();
const MAX_IMPORTED_KEY_CACHE = 32;
const importedCryptoKeyCache = new Map<string, CryptoKey>();

let jwksCache: JwksCacheState = {
  keysByKid: new Map(),
  expiresAtMs: 0,
  lastForceRefreshMs: 0,
};

export function resetAdminAuthCacheForTest(): void {
  jwksCache = {
    keysByKid: new Map(),
    expiresAtMs: 0,
    lastForceRefreshMs: 0,
  };
  importedCryptoKeyCache.clear();
}

function base64UrlToUint8Array(input: string): Uint8Array | null {
  if (!input || !/^[A-Za-z0-9_-]+$/.test(input)) return null;
  const padLen = (4 - (input.length % 4)) % 4;
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  const bytes = base64UrlToUint8Array(segment);
  if (!bytes) return null;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

function parseCacheMaxAgeMs(cacheControl: string | null): number {
  if (!cacheControl) return DEFAULT_JWKS_CACHE_MS;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return DEFAULT_JWKS_CACHE_MS;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds) || seconds <= 0) return DEFAULT_JWKS_CACHE_MS;
  const ms = seconds * 1000;
  return Math.max(MIN_JWKS_CACHE_MS, Math.min(MAX_JWKS_CACHE_MS, ms));
}

async function fetchGoogleJwks(
  fetchImpl: typeof fetch,
  nowMs: number,
  forceRefresh: boolean
): Promise<Map<string, FirebaseJwk>> {
  if (!forceRefresh && jwksCache.keysByKid.size > 0 && nowMs < jwksCache.expiresAtMs) {
    return jwksCache.keysByKid;
  }

  if (
    forceRefresh &&
    jwksCache.keysByKid.size > 0 &&
    nowMs - jwksCache.lastForceRefreshMs < FORCE_REFRESH_COOLDOWN_MS
  ) {
    return jwksCache.keysByKid;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), JWKS_FETCH_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetchImpl(FIREBASE_JWKS_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "follow",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!res.ok) {
    throw new Error(`JWKS_HTTP_${res.status}`);
  }

  const body = (await res.json()) as { keys?: unknown };
  if (!Array.isArray(body?.keys)) {
    throw new Error("JWKS_INVALID_SHAPE");
  }

  const nextMap = new Map<string, FirebaseJwk>();
  for (const item of body.keys) {
    if (!item || typeof item !== "object") continue;
    const jwk = item as FirebaseJwk;
    if (
      typeof jwk.kid === "string" &&
      jwk.kid.length > 0 &&
      jwk.kty === "RSA" &&
      typeof jwk.n === "string" &&
      typeof jwk.e === "string"
    ) {
      nextMap.set(jwk.kid, jwk);
    }
  }

  if (nextMap.size === 0) {
    throw new Error("JWKS_EMPTY");
  }

  const ttlMs = parseCacheMaxAgeMs(res.headers.get("cache-control"));
  jwksCache = {
    keysByKid: nextMap,
    expiresAtMs: nowMs + ttlMs,
    lastForceRefreshMs: forceRefresh ? nowMs : jwksCache.lastForceRefreshMs,
  };
  return nextMap;
}

async function resolveSigningKey(
  kid: string,
  options: { nowMs: number; fetchImpl: typeof fetch; jwksOverride?: FirebaseJwk[] }
): Promise<FirebaseJwk | null> {
  if (options.jwksOverride) {
    return (
      options.jwksOverride.find(
        (k) => k.kid === kid && k.kty === "RSA" && typeof k.n === "string" && typeof k.e === "string"
      ) ?? null
    );
  }

  const keys = await fetchGoogleJwks(options.fetchImpl, options.nowMs, false);
  const found = keys.get(kid);
  if (found) return found;

  // Handle Google key rotation with throttled single refresh
  const refreshed = await fetchGoogleJwks(options.fetchImpl, options.nowMs, true);
  return refreshed.get(kid) ?? null;
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get("authorization");
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+([^\s]+)\s*$/i);
  if (!match) return null;
  const token = match[1];
  if (!token || token.length > MAX_TOKEN_LENGTH) return null;
  return token;
}

/**
 * Parses server-only admin authorization config.
 * FAIL CLOSED: requires Firebase project ID AND at least one valid entry
 * in `ADMIN_EMAILS` or `ADMIN_UIDS`. Never falls back to hardcoded defaults.
 */
export function parseAdminAllowlist(
  env: Record<string, string | undefined> = process.env
): AdminAllowlistConfig {
  const projectIdRaw = (
    env.FIREBASE_PROJECT_ID ||
    env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    ""
  ).trim();
  const projectId = /^[a-z0-9-]{4,64}$/i.test(projectIdRaw) ? projectIdRaw : null;

  const parseEmailSet = (raw: string | undefined): Set<string> => {
    const out = new Set<string>();
    for (const part of (raw || "").split(/[\s,;]+/)) {
      const cleaned = normalizeEmailAddress(part);
      if (cleaned) out.add(cleaned);
    }
    return out;
  };

  const parseUidSet = (raw: string | undefined): Set<string> => {
    const out = new Set<string>();
    for (const part of (raw || "").split(/[\s,;]+/)) {
      const cleaned = part.trim();
      if (cleaned && /^[A-Za-z0-9_-]{6,128}$/.test(cleaned)) {
        out.add(cleaned);
      }
    }
    return out;
  };

  const ownerEmails = parseEmailSet(env.OWNER_ADMIN_EMAILS);
  for (const e of parseEmailSet(env.OWNER_ADMIN_EMAIL)) {
    ownerEmails.add(e);
  }
  const ownerUids = parseUidSet(env.OWNER_ADMIN_UIDS);
  const emails = parseEmailSet(env.ADMIN_EMAILS);
  const uids = parseUidSet(env.ADMIN_UIDS);

  // Ensure explicit owner entries are always recognized in admin allowlists too
  for (const e of ownerEmails) emails.add(e);
  for (const u of ownerUids) uids.add(u);

  return {
    projectId,
    emails,
    uids,
    ownerEmails,
    ownerUids,
    configured: Boolean(projectId && (emails.size > 0 || uids.size > 0)),
  };
}

interface JwtHeader {
  alg?: unknown;
  kid?: unknown;
  typ?: unknown;
}

interface FirebaseJwtPayload {
  iss?: unknown;
  aud?: unknown;
  sub?: unknown;
  exp?: unknown;
  iat?: unknown;
  auth_time?: unknown;
  email?: unknown;
  email_verified?: unknown;
}

/**
 * Cryptographically verifies a Firebase ID Token (RS256) using Web Crypto API.
 */
export async function verifyFirebaseIdToken(
  token: string,
  projectId: string,
  options?: {
    nowMs?: number;
    fetchImpl?: typeof fetch;
    jwksOverride?: FirebaseJwk[];
  }
): Promise<
  | { ok: true; claims: VerifiedFirebaseToken }
  | {
      ok: false;
      code: "INVALID_TOKEN" | "AUTH_SERVICE_UNAVAILABLE";
      detailCode?: "EXPIRED" | "WRONG_ISSUER" | "WRONG_AUDIENCE" | "INVALID_SIGNATURE" | "MALFORMED";
    }
> {
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    return { ok: false, code: "INVALID_TOKEN" };
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, code: "INVALID_TOKEN" };
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<JwtHeader>(headerB64);
  const payload = decodeBase64UrlJson<FirebaseJwtPayload>(payloadB64);
  const signatureBytes = base64UrlToUint8Array(signatureB64);

  if (!header || !payload || !signatureBytes || signatureBytes.byteLength === 0) {
    return { ok: false, code: "INVALID_TOKEN" };
  }

  if (header.alg !== "RS256") {
    return { ok: false, code: "INVALID_TOKEN" };
  }
  if (typeof header.kid !== "string" || header.kid.length === 0 || header.kid.length > 128) {
    return { ok: false, code: "INVALID_TOKEN" };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1000);

  // Validate claims strictly before/alongside crypto verification
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (payload.iss !== expectedIssuer) {
    return { ok: false, code: "INVALID_TOKEN", detailCode: "WRONG_ISSUER" };
  }
  if (payload.aud !== projectId) {
    return { ok: false, code: "INVALID_TOKEN", detailCode: "WRONG_AUDIENCE" };
  }
  if (typeof payload.sub !== "string" || payload.sub.trim().length === 0 || payload.sub.length > 128) {
    return { ok: false, code: "INVALID_TOKEN", detailCode: "MALFORMED" };
  }
  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
    return { ok: false, code: "INVALID_TOKEN", detailCode: "MALFORMED" };
  }
  if (typeof payload.iat !== "number" || !Number.isFinite(payload.iat)) {
    return { ok: false, code: "INVALID_TOKEN", detailCode: "MALFORMED" };
  }
  if (payload.exp <= nowSec - CLOCK_SKEW_SECONDS) {
    return { ok: false, code: "INVALID_TOKEN", detailCode: "EXPIRED" };
  }
  if (payload.iat > nowSec + CLOCK_SKEW_SECONDS) {
    return { ok: false, code: "INVALID_TOKEN", detailCode: "MALFORMED" };
  }
  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== "number" ||
      !Number.isFinite(payload.auth_time) ||
      payload.auth_time > nowSec + CLOCK_SKEW_SECONDS)
  ) {
    return { ok: false, code: "INVALID_TOKEN" };
  }

  let jwk: FirebaseJwk | null;
  try {
    jwk = await resolveSigningKey(header.kid, {
      nowMs,
      fetchImpl: options?.fetchImpl ?? fetch,
      jwksOverride: options?.jwksOverride,
    });
  } catch {
    return { ok: false, code: "AUTH_SERVICE_UNAVAILABLE" };
  }

  if (!jwk) {
    return { ok: false, code: "INVALID_TOKEN" };
  }

  try {
    const keyCacheId = `${jwk.kid}:${jwk.n}:${jwk.e}`;
    let cryptoKey = importedCryptoKeyCache.get(keyCacheId);
    if (!cryptoKey) {
      cryptoKey = await crypto.subtle.importKey(
        "jwk",
        {
          kty: jwk.kty,
          n: jwk.n,
          e: jwk.e,
          alg: "RS256",
          ext: true,
        },
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"]
      );
      if (importedCryptoKeyCache.size >= MAX_IMPORTED_KEY_CACHE) {
        const oldest = importedCryptoKeyCache.keys().next().value;
        if (oldest) importedCryptoKeyCache.delete(oldest);
      }
      importedCryptoKeyCache.set(keyCacheId, cryptoKey);
    }

    const signingInput = SHARED_TEXT_ENCODER.encode(`${headerB64}.${payloadB64}`);
    const sigBuffer = new Uint8Array(signatureBytes).buffer;
    const valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      cryptoKey,
      sigBuffer,
      signingInput
    );

    if (!valid) {
      return { ok: false, code: "INVALID_TOKEN", detailCode: "INVALID_SIGNATURE" };
    }
  } catch {
    return { ok: false, code: "INVALID_TOKEN", detailCode: "INVALID_SIGNATURE" };
  }

  const email = normalizeEmailAddress(payload.email);

  return {
    ok: true,
    claims: {
      uid: payload.sub.trim(),
      email,
      emailVerified: payload.email_verified === true,
      issuer: expectedIssuer,
      audience: projectId,
      issuedAt: payload.iat,
      expiresAt: payload.exp,
    },
  };
}

/**
 * Full fail-closed server-side admin guard for protected `/api/admin/*` routes.
 *
 * Order of checks:
 * 1. Extract Bearer token -> 401 if absent.
 * 2. Verify server admin config (`FIREBASE_PROJECT_ID`/`NEXT_PUBLIC_FIREBASE_PROJECT_ID`
 *    + non-empty `ADMIN_EMAILS` or `ADMIN_UIDS`) -> 503 FAIL CLOSED if missing.
 * 3. Cryptographically verify Firebase ID Token (RS256 + claims) -> 401 if invalid, 503 if JWKS unreachable.
 * 4. Require `email_verified === true` -> 403 if unverified.
 * 5. Match UID against `ADMIN_UIDS` or verified email against `ADMIN_EMAILS` -> 403 otherwise.
 */
export async function requireAdminAuth(
  req: Request,
  options?: AdminAuthOptions
): Promise<AdminAuthResult> {
  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: "MISSING_TOKEN",
      error: "Wymagana autoryzacja administratora.",
    };
  }

  const allowlist = parseAdminAllowlist(options?.env);
  if (!allowlist.projectId) {
    return {
      ok: false,
      status: 503,
      code: "ADMIN_CONFIG_MISSING",
      detailCode: "PROJECT_ID_MISSING",
      error:
        "Brak zmiennej FIREBASE_PROJECT_ID (lub NEXT_PUBLIC_FIREBASE_PROJECT_ID) po stronie serwera.",
    };
  }
  if (!allowlist.configured) {
    return {
      ok: false,
      status: 503,
      code: "ADMIN_CONFIG_MISSING",
      detailCode: "ALLOWLIST_MISSING",
      error:
        "Brak listy uprawnionych administratorow po stronie serwera (ustaw OWNER_ADMIN_EMAIL, OWNER_ADMIN_EMAILS, ADMIN_EMAILS, OWNER_ADMIN_UIDS lub ADMIN_UIDS).",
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
      detailCode: verified.detailCode,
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

  if (allowlist.uids.has(claims.uid)) {
    return {
      ok: true,
      admin: { ...claims, matchedBy: "uid" },
    };
  }

  if (claims.email && allowlist.emails.has(claims.email)) {
    return {
      ok: true,
      admin: { ...claims, matchedBy: "email" },
    };
  }

  return {
    ok: false,
    status: 403,
    code: "FORBIDDEN",
    error: "Brak uprawnień administratora.",
  };
}

// ============================================================================
// Phase 23.1 Unified Server Principal & Role-Based Authorization
// ============================================================================

export interface ServerPrincipal extends VerifiedFirebaseToken {
  role: AppRole;
  permissions: readonly AppPermission[];
  matchedBy:
    | "env_owner_uid"
    | "env_owner_email"
    | "env_admin_uid"
    | "env_admin_email"
    | "role_store_uid"
    | "invite_bound"
    | "none";
  inviteStatus: InviteStatus | null;
  roleVersion: number;
  isAdmin: boolean;
  tokenState: "valid";
}

export type ServerPrincipalResult =
  | { ok: true; principal: ServerPrincipal; configStatus: { projectConfigured: boolean; allowlistConfigured: boolean } }
  | {
      ok: false;
      status: 401 | 403 | 503;
      code:
        | "MISSING_TOKEN"
        | "INVALID_TOKEN"
        | "TOKEN_EXPIRED"
        | "EMAIL_NOT_VERIFIED"
        | "ACCOUNT_SUSPENDED"
        | "INVITE_REVOKED"
        | "INVITE_EXPIRED"
        | "INSUFFICIENT_ROLE"
        | "FORBIDDEN"
        | "ADMIN_CONFIG_MISSING"
        | "AUTH_SERVICE_UNAVAILABLE";
      error: string;
      tokenState: "missing" | "invalid" | "expired" | "valid";
    };

/**
 * Single canonical server-side identity + role resolution contract used by
 * `/api/admin/access/me`, `/api/admin/access/invites`, and role-protected endpoints.
 *
 * Security invariants:
 * - Always verifies RS256 Firebase ID Token against Google JWKS.
 * - Never trusts client-supplied `email`, `uid`, `role`, or `isAdmin`.
 * - Enforces `email_verified === true` before matching email allowlists or binding invites.
 * - Checks live UID-bound store status (`suspended`, `revoked`) even when token is still valid.
 */
export async function resolveServerPrincipal(
  req: Request,
  options?: AdminAuthOptions
): Promise<ServerPrincipalResult> {
  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: "MISSING_TOKEN",
      error: "Wymagane zalogowanie przez Firebase Auth.",
      tokenState: "missing",
    };
  }

  const allowlist = parseAdminAllowlist(options?.env);
  if (!allowlist.projectId) {
    return {
      ok: false,
      status: 503,
      code: "ADMIN_CONFIG_MISSING",
      error: "Brak konfiguracji projektu Firebase (FIREBASE_PROJECT_ID) po stronie serwera.",
      tokenState: "invalid",
    };
  }

  const expectedIssuer = `https://securetoken.google.com/${allowlist.projectId}`;
  let claims: VerifiedFirebaseToken;

  if (
    options?.verifiedUser &&
    options.verifiedUser.audience === allowlist.projectId &&
    options.verifiedUser.issuer === expectedIssuer
  ) {
    claims = options.verifiedUser;
  } else {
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
          tokenState: "invalid",
        };
      }
      const expired = verified.detailCode === "EXPIRED";
      return {
        ok: false,
        status: 401,
        code: expired ? "TOKEN_EXPIRED" : "INVALID_TOKEN",
        error: expired
          ? "Token sesji wygasl. Odswiez sesje lub zaloguj sie ponownie."
          : "Nieprawidlowy token autoryzacyjny.",
        tokenState: expired ? "expired" : "invalid",
      };
    }

    claims = verified.claims;
  }
  const store = options?.accessStore ?? getSharedAccessControlStore();
  const shouldUseDurableSync =
    options?.durableSync === true ||
    (options?.durableSync !== false && !options?.jwksOverride && !options?.accessStore);

  // Cold-start isolate hydration: load caller's own UID-bound role from Firestore when absent in RAM.
  if (shouldUseDurableSync && !store.getUserRole(claims.uid)) {
    const loaded = await loadUserRoleFromFirestore(
      {
        projectId: allowlist.projectId,
        idToken: token,
        fetchImpl: options?.fetchImpl,
      },
      claims.uid
    );
    if (loaded.hydrated && loaded.data) {
      store.hydrateUserRole(loaded.data);
    }
  }

  // Check store reconciliation even if token is valid (handles pending invites & suspensions)
  const reconciled = store.reconcileIdentity({
    uid: claims.uid,
    email: claims.email,
    emailVerified: claims.emailVerified,
    nowMs: options?.nowMs,
  });

  // If a pending invite was just bound to this verified UID, attempt best-effort write-through.
  // Note: `firestore.rules` restricts writes on `user_roles`/`access_invites` to `isAdmin()`,
  // so non-admin caller tokens receive HTTP 403 (`firestore_rules_pending`) without relaxing rules.
  if (shouldUseDurableSync && reconciled.matchedBy === "invite_bound") {
    const boundRole = store.getUserRole(claims.uid);
    const boundInvite = store.getInviteByEmail(claims.email);
    const syncCtx = {
      projectId: allowlist.projectId,
      idToken: token,
      fetchImpl: options?.fetchImpl,
    };
    if (boundRole) {
      await persistUserRoleToFirestore(syncCtx, boundRole);
    }
    if (boundInvite) {
      await persistInviteToFirestore(syncCtx, boundInvite);
    }
  }

  if (!claims.emailVerified) {
    return {
      ok: false,
      status: 403,
      code: "EMAIL_NOT_VERIFIED",
      error: "Konto wymaga zweryfikowanego adresu e-mail.",
      tokenState: "valid",
    };
  }

  // Env-bootstrapped OWNER_ADMIN / ADMIN check (never locks out verified owner UID)
  const envOwnerByUid = allowlist.ownerUids.has(claims.uid);
  const envOwnerByEmail = Boolean(claims.email && allowlist.ownerEmails.has(claims.email));
  const envAdminByUid = allowlist.uids.has(claims.uid);
  const envAdminByEmail = Boolean(claims.email && allowlist.emails.has(claims.email));

  // If no explicit OWNER_ADMIN_* env vars exist, treat configured ADMIN_UIDS/ADMIN_EMAILS
  // as OWNER_ADMIN so single-owner deployments retain full management capabilities.
  const hasExplicitOwnerEnv = allowlist.ownerUids.size > 0 || allowlist.ownerEmails.size > 0;

  if (envOwnerByUid || envOwnerByEmail) {
    const rec = store.ensureEnvOwnerUid(claims.uid, claims.email);
    return {
      ok: true,
      configStatus: { projectConfigured: true, allowlistConfigured: allowlist.configured },
      principal: {
        ...claims,
        role: "OWNER_ADMIN",
        permissions: ROLE_PERMISSIONS.OWNER_ADMIN,
        matchedBy: envOwnerByUid ? "env_owner_uid" : "env_owner_email",
        inviteStatus: "active",
        roleVersion: rec.roleVersion,
        isAdmin: true,
        tokenState: "valid",
      },
    };
  }

  if (envAdminByUid || envAdminByEmail) {
    const role: AppRole = hasExplicitOwnerEnv ? "ADMIN" : "OWNER_ADMIN";
    const rec =
      role === "OWNER_ADMIN" ? store.ensureEnvOwnerUid(claims.uid, claims.email) : null;
    return {
      ok: true,
      configStatus: { projectConfigured: true, allowlistConfigured: allowlist.configured },
      principal: {
        ...claims,
        role,
        permissions: ROLE_PERMISSIONS[role],
        matchedBy: envAdminByUid ? "env_admin_uid" : "env_admin_email",
        inviteStatus: "active",
        roleVersion: rec?.roleVersion ?? 1,
        isAdmin: true,
        tokenState: "valid",
      },
    };
  }

  if (reconciled.status === "suspended") {
    return {
      ok: false,
      status: 403,
      code: "ACCOUNT_SUSPENDED",
      error: "Dostep dla tego konta zostal zawieszony przez administratora.",
      tokenState: "valid",
    };
  }
  if (reconciled.status === "revoked") {
    return {
      ok: false,
      status: 403,
      code: "INVITE_REVOKED",
      error: "Zaproszenie lub rola dla tego konta zostaly cofniete.",
      tokenState: "valid",
    };
  }
  if (reconciled.status === "expired") {
    return {
      ok: false,
      status: 403,
      code: "INVITE_EXPIRED",
      error: "Zaproszenie wygaslo. Popros administratora o nowe zaproszenie.",
      tokenState: "valid",
    };
  }

  // Fail closed with 503 if NO env admin allowlist AND NO store role exist at all
  if (!allowlist.configured && reconciled.status === "none") {
    return {
      ok: false,
      status: 503,
      code: "ADMIN_CONFIG_MISSING",
      error:
        "Brak listy uprawnionych administratorow po stronie serwera (ustaw OWNER_ADMIN_EMAIL, OWNER_ADMIN_EMAILS, ADMIN_EMAILS, OWNER_ADMIN_UIDS lub ADMIN_UIDS).",
      tokenState: "valid",
    };
  }

  return {
    ok: true,
    configStatus: { projectConfigured: true, allowlistConfigured: allowlist.configured },
    principal: {
      ...claims,
      role: reconciled.role,
      permissions: ROLE_PERMISSIONS[reconciled.role],
      matchedBy: reconciled.matchedBy,
      inviteStatus: reconciled.inviteStatus,
      roleVersion: reconciled.roleVersion,
      isAdmin: isAdminRole(reconciled.role),
      tokenState: "valid",
    },
  };
}

/**
 * Enforces exact permission requirements on top of `resolveServerPrincipal`.
 */
export async function requireRoleAuth(
  req: Request,
  requiredPermissions: readonly AppPermission[],
  options?: AdminAuthOptions
): Promise<ServerPrincipalResult> {
  const res = await resolveServerPrincipal(req, options);
  if (!res.ok) return res;
  const missing = requiredPermissions.find((p) => !hasPermission(res.principal.role, p));
  if (missing) {
    return {
      ok: false,
      status: 403,
      code: "INSUFFICIENT_ROLE",
      error: "Twoja rola nie posiada wystarczajacych uprawnien do tej operacji.",
      tokenState: "valid",
    };
  }
  return res;
}

