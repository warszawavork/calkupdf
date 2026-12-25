/**
 * Server-side Firebase Authentication REST client for the dedicated Tally webhook account.
 *
 * Security invariants:
 * - Authenticates via Firebase Auth REST API (`accounts:signInWithPassword`) using server-only
 *   `TALLY_WEBHOOK_EMAIL` and `TALLY_WEBHOOK_PASSWORD`, producing a standard Firebase ID Token
 *   so Cloud Firestore Security Rules remain 100% enforced (NO Service Account OAuth bypass!).
 * - Verifies `localId === TALLY_WEBHOOK_UID` on every login and token refresh (FAIL CLOSED).
 * - Rejects placeholder UID (`REPLACE_WITH_TALLY_WEBHOOK_UID`) and missing config (FAIL CLOSED).
 * - Keeps tokens strictly in ephemeral Worker isolate memory with single-flight locking
 *   (never persisted to localStorage, Firestore, disk, or logs).
 */

import { isValidEmail } from "./apiSecurity";
import { fetchWithTimeout } from "./cloudflareFetch";

export const TALLY_UID_PLACEHOLDER = "REPLACE_WITH_TALLY_WEBHOOK_UID";

const SIGN_IN_URL = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword";
const REFRESH_TOKEN_URL = "https://securetoken.googleapis.com/v1/token";
const AUTH_TIMEOUT_MS = 8_000;
const EXPIRY_SAFETY_BUFFER_MS = 60_000;
const MAX_TTL_MS = 55 * 60_000;
const UID_RE = /^[A-Za-z0-9_-]{6,128}$/;
const PROJECT_ID_RE = /^[a-z0-9-]{4,64}$/i;

export interface TallyFirebaseConfig {
  apiKey: string;
  projectId: string;
  email: string;
  password: string;
  expectedUid: string;
}

export type TallyAuthTokenResult =
  | {
      ok: true;
      idToken: string;
      uid: string;
      projectId: string;
      fromCache: boolean;
    }
  | {
      ok: false;
      status: 502 | 503;
      code:
        | "AUTH_CONFIG_MISSING"
        | "AUTH_INVALID_CREDENTIALS"
        | "AUTH_UID_MISMATCH"
        | "AUTH_UNAVAILABLE";
      error: string;
    };

export interface TallyFirebaseAuthOptions {
  env?: Record<string, string | undefined>;
  nowMs?: number;
  fetchImpl?: typeof fetch;
  forceRefresh?: boolean;
}

interface CachedTokenEntry {
  cacheKey: string;
  idToken: string;
  refreshToken: string | null;
  uid: string;
  expiresAtMs: number;
}

let cachedEntry: CachedTokenEntry | null = null;
let inFlightAuth: Promise<TallyAuthTokenResult> | null = null;
let inFlightCacheKey: string | null = null;

export function resetTallyFirebaseAuthCacheForTest(): void {
  cachedEntry = null;
  inFlightAuth = null;
  inFlightCacheKey = null;
}

export function invalidateTallyFirebaseTokenCache(): void {
  cachedEntry = null;
}

/**
 * Parses and validates dedicated Tally Firebase Auth server configuration.
 * FAIL CLOSED if any required variable is absent, malformed, or still set to the placeholder UID.
 */
export function parseTallyFirebaseConfig(
  env: Record<string, string | undefined> = process.env
): TallyFirebaseConfig | null {
  const apiKey = (env.FIREBASE_API_KEY || env.NEXT_PUBLIC_FIREBASE_API_KEY || "").trim();
  const projectId = (env.FIREBASE_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "").trim();
  const email = (env.TALLY_WEBHOOK_EMAIL || "").trim().toLowerCase();
  const password = (env.TALLY_WEBHOOK_PASSWORD || "").trim();
  const expectedUid = (env.TALLY_WEBHOOK_UID || "").trim();

  if (!apiKey || apiKey.length < 16 || apiKey.length > 256) return null;
  if (!projectId || !PROJECT_ID_RE.test(projectId)) return null;
  if (!email || !isValidEmail(email)) return null;
  if (!password || password.length < 8) return null;
  if (!expectedUid || expectedUid === TALLY_UID_PLACEHOLDER || !UID_RE.test(expectedUid)) {
    return null;
  }

  return {
    apiKey,
    projectId,
    email,
    password,
    expectedUid,
  };
}

function parseExpiresInMs(rawExpiresIn: unknown): number {
  const seconds = Number(rawExpiresIn);
  if (!Number.isFinite(seconds) || seconds <= 60) {
    return 5 * 60_000;
  }
  return Math.min(seconds * 1000, MAX_TTL_MS);
}

async function tryRefreshIdToken(
  config: TallyFirebaseConfig,
  refreshToken: string,
  fetchImpl: typeof fetch,
  nowMs: number
): Promise<CachedTokenEntry | null> {
  try {
    const res = await fetchWithTimeout(
      REFRESH_TOKEN_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "x-goog-api-key": config.apiKey,
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: refreshToken,
        }).toString(),
        timeoutMs: AUTH_TIMEOUT_MS,
      },
      fetchImpl
    );

    if (!res.ok) return null;
    const data = (await res.json()) as {
      id_token?: unknown;
      refresh_token?: unknown;
      user_id?: unknown;
      expires_in?: unknown;
    };

    if (
      typeof data.id_token !== "string" ||
      !data.id_token ||
      typeof data.user_id !== "string" ||
      data.user_id !== config.expectedUid
    ) {
      return null;
    }

    const ttlMs = parseExpiresInMs(data.expires_in);
    return {
      cacheKey: `${config.projectId}:${config.expectedUid}`,
      idToken: data.id_token,
      refreshToken:
        typeof data.refresh_token === "string" && data.refresh_token
          ? data.refresh_token
          : refreshToken,
      uid: data.user_id,
      expiresAtMs: nowMs + ttlMs,
    };
  } catch {
    return null;
  }
}

async function performSignInOrRefresh(
  config: TallyFirebaseConfig,
  existing: CachedTokenEntry | null,
  fetchImpl: typeof fetch,
  nowMs: number
): Promise<TallyAuthTokenResult> {
  const cacheKey = `${config.projectId}:${config.expectedUid}`;

  // Attempt refresh first if we have a valid refreshToken for the same account
  if (existing && existing.cacheKey === cacheKey && existing.refreshToken) {
    const refreshed = await tryRefreshIdToken(config, existing.refreshToken, fetchImpl, nowMs);
    if (refreshed) {
      cachedEntry = refreshed;
      return {
        ok: true,
        idToken: refreshed.idToken,
        uid: refreshed.uid,
        projectId: config.projectId,
        fromCache: false,
      };
    }
  }

  // Full signInWithPassword via Firebase Authentication REST API
  let res: Response;
  try {
    res = await fetchWithTimeout(
      SIGN_IN_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": config.apiKey,
        },
        body: JSON.stringify({
          email: config.email,
          password: config.password,
          returnSecureToken: true,
        }),
        timeoutMs: AUTH_TIMEOUT_MS,
      },
      fetchImpl
    );
  } catch {
    return {
      ok: false,
      status: 503,
      code: "AUTH_UNAVAILABLE",
      error: "Usługa uwierzytelniania Firebase jest chwilowo niedostępna.",
    };
  }

  if (res.status === 400 || res.status === 401 || res.status === 403) {
    cachedEntry = null;
    return {
      ok: false,
      status: 503,
      code: "AUTH_INVALID_CREDENTIALS",
      error: "Błąd uwierzytelniania konta technicznego Firebase.",
    };
  }

  if (!res.ok) {
    return {
      ok: false,
      status: 503,
      code: "AUTH_UNAVAILABLE",
      error: "Usługa uwierzytelniania Firebase zwróciła błąd.",
    };
  }

  let data: {
    localId?: unknown;
    idToken?: unknown;
    refreshToken?: unknown;
    expiresIn?: unknown;
  };
  try {
    data = (await res.json()) as typeof data;
  } catch {
    return {
      ok: false,
      status: 502,
      code: "AUTH_UNAVAILABLE",
      error: "Nieprawidłowa odpowiedź usługi uwierzytelniania Firebase.",
    };
  }

  if (typeof data.localId !== "string" || typeof data.idToken !== "string" || !data.idToken) {
    cachedEntry = null;
    return {
      ok: false,
      status: 502,
      code: "AUTH_UNAVAILABLE",
      error: "Brak wymaganych pól tokenu z usługi uwierzytelniania Firebase.",
    };
  }

  // Mandatory strict UID verification against server-side TALLY_WEBHOOK_UID
  if (data.localId !== config.expectedUid) {
    cachedEntry = null;
    return {
      ok: false,
      status: 503,
      code: "AUTH_UID_MISMATCH",
      error: "Niezgodność identyfikatora UID konta technicznego Tally.",
    };
  }

  const ttlMs = parseExpiresInMs(data.expiresIn);
  cachedEntry = {
    cacheKey,
    idToken: data.idToken,
    refreshToken: typeof data.refreshToken === "string" ? data.refreshToken : null,
    uid: data.localId,
    expiresAtMs: nowMs + ttlMs,
  };

  return {
    ok: true,
    idToken: data.idToken,
    uid: data.localId,
    projectId: config.projectId,
    fromCache: false,
  };
}

/**
 * Obtains a verified Firebase ID Token for the dedicated Tally webhook account.
 * Uses isolate-local caching with single-flight deduplication to avoid concurrent logins.
 */
export async function getTallyFirebaseIdToken(
  options?: TallyFirebaseAuthOptions
): Promise<TallyAuthTokenResult> {
  const config = parseTallyFirebaseConfig(options?.env);
  if (!config) {
    return {
      ok: false,
      status: 503,
      code: "AUTH_CONFIG_MISSING",
      error: "Brak pełnej konfiguracji konta technicznego Firebase dla webhooka Tally.",
    };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const fetchImpl = options?.fetchImpl ?? fetch;
  const cacheKey = `${config.projectId}:${config.expectedUid}`;

  if (
    !options?.forceRefresh &&
    cachedEntry &&
    cachedEntry.cacheKey === cacheKey &&
    nowMs < cachedEntry.expiresAtMs - EXPIRY_SAFETY_BUFFER_MS
  ) {
    return {
      ok: true,
      idToken: cachedEntry.idToken,
      uid: cachedEntry.uid,
      projectId: config.projectId,
      fromCache: true,
    };
  }

  // Single-flight deduplication within the same Worker isolate
  if (inFlightAuth && inFlightCacheKey === cacheKey) {
    return inFlightAuth;
  }

  const existingForRefresh =
    cachedEntry && cachedEntry.cacheKey === cacheKey ? cachedEntry : null;

  const authPromise = performSignInOrRefresh(config, existingForRefresh, fetchImpl, nowMs).finally(
    () => {
      if (inFlightAuth === authPromise) {
        inFlightAuth = null;
        inFlightCacheKey = null;
      }
    }
  );

  inFlightAuth = authPromise;
  inFlightCacheKey = cacheKey;
  return authPromise;
}
