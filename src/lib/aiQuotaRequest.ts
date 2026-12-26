/**
 * Request identity helper for CalcuPDF's 25 (anonymous) / 100 (signed-in) daily AI quota.
 * - Verifies optional Firebase ID token (RS256) when present -> authenticated tier (100/day).
 * - Otherwise reads or issues a server-managed HttpOnly cookie (`calcupdf_ai_sess`) backed
 *   by the trusted Cloudflare IP ceiling -> anonymous tier (25/day).
 * - Limits never sum. Zero invasive client fingerprinting.
 */

import { getTrustedCloudflareIp } from "@/lib/apiSecurity";
import { verifyFirebaseIdToken } from "@/lib/adminAuth";
import {
  AI_SESSION_COOKIE_NAME,
  buildAnonymousSessionCookieHeader,
} from "@/lib/aiDailyQuota";

export interface DailyQuotaIdentity {
  uid: string | null;
  sessionId: string;
  ipKey: string;
  setCookieHeader: string | null;
}

function readCookieValue(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie");
  if (!raw) return null;
  const parts = raw.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const val = part.slice(idx + 1).trim();
      try {
        const decoded = decodeURIComponent(val);
        if (/^[a-zA-Z0-9_-]{12,96}$/.test(decoded)) {
          return decoded;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

function generateSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `ai_${crypto.randomUUID().replace(/-/g, "")}`;
  }
  return `ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export async function resolveDailyQuotaIdentity(
  req: Request,
  env: NodeJS.ProcessEnv = process.env
): Promise<DailyQuotaIdentity> {
  const ipKey = getTrustedCloudflareIp(req);
  const existingSession = readCookieValue(req, AI_SESSION_COOKIE_NAME);
  const sessionId = existingSession ?? generateSessionId();
  const setCookieHeader = existingSession
    ? null
    : buildAnonymousSessionCookieHeader(sessionId);

  let uid: string | null = null;
  const authHeader = req.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const projectId = (
    env.FIREBASE_PROJECT_ID ||
    env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    ""
  ).trim();

  if (match && match[1] && projectId) {
    try {
      const verified = await verifyFirebaseIdToken(match[1].trim(), projectId);
      if (verified.ok && verified.claims.uid) {
        uid = verified.claims.uid;
      }
    } catch {
      /* invalid token falls back safely to anonymous 25/day tier */
    }
  }

  return {
    uid,
    sessionId,
    ipKey,
    setCookieHeader,
  };
}
