/**
 * Unified Server-Side Daily AI Message Quota Engine (25 anonymous / 100 authenticated).
 *
 * Guarantees:
 * - Anonymous visitors: strictly 25 messages per calendar day in Europe/Warsaw.
 * - Authenticated Google/Firebase users: strictly 100 messages per calendar day in Europe/Warsaw.
 * - Limits NEVER sum (logging in gives a 100/day account cap, never 25 + 100 = 125).
 * - Atomic reserve -> commit | release lifecycle:
 *   - Concurrent requests cannot bypass the 25 or 100 cap.
 *   - Upstream AI / server errors release the reservation so failed generations never consume quota.
 *   - One user message = 1 quota unit (AI reply is never counted separately).
 * - Anonymous sessions use a server-managed HttpOnly cookie (`calcupdf_ai_sess`) so page refreshes
 *   and browser restarts preserve the anonymous quota, backed by a non-invasive IP ceiling.
 */

export const ANON_DAILY_MESSAGE_LIMIT = 25;
export const AUTH_DAILY_MESSAGE_LIMIT = 100;
export const AI_SESSION_COOKIE_NAME = "calcupdf_ai_sess";
export const AI_SESSION_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days
const RESERVATION_TTL_MS = 90_000;

export interface DailyQuotaSnapshot {
  tier: "anonymous" | "authenticated";
  dayKey: string;
  used: number;
  limit: number;
  remaining: number;
  exhausted: boolean;
}

export type DailyQuotaReserveResult =
  | {
      ok: true;
      reservationId: string;
      snapshot: DailyQuotaSnapshot;
    }
  | {
      ok: false;
      status: 429;
      code: "ANON_DAILY_LIMIT_EXCEEDED" | "AUTH_DAILY_LIMIT_EXCEEDED";
      message: string;
      snapshot: DailyQuotaSnapshot;
    };

/**
 * Returns the current calendar day key (`YYYY-MM-DD`) in `Europe/Warsaw` timezone
 * (automatically handles CET/CEST daylight saving transitions).
 */
export function getWarsawDayKey(nowMs: number = Date.now()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(nowMs));
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function formatDailyUsageLabel(
  used: number,
  limit: number,
  isAuthenticated: boolean,
  lang: "pl" | "en" = "pl"
): string {
  const clamped = Math.max(0, Math.min(used, limit));
  if (lang === "en") {
    return `Used ${clamped} of ${limit} messages today`;
  }
  if (isAuthenticated && limit === 100) {
    return `Wykorzystano ${clamped} ze 100 wiadomości dzisiaj`;
  }
  return `Wykorzystano ${clamped} z ${limit} wiadomości dzisiaj`;
}

export function formatDailyLimitExhaustedMessage(
  isAuthenticated: boolean,
  lang: "pl" | "en" = "pl"
): string {
  if (lang === "en") {
    return isAuthenticated
      ? "You have used your daily limit of 100 messages today. The limit resets automatically at midnight (Europe/Warsaw)."
      : "You have used your daily limit of 25 messages. Sign in with Google to use the 100 messages/day limit.";
  }
  return isAuthenticated
    ? "Wykorzystałeś dzienny limit 100 wiadomości dzisiaj. Limit odnowi się automatycznie o północy (czasu polskiego)."
    : "Wykorzystałeś dzienny limit 25 wiadomości. Zaloguj się, aby korzystać z limitu 100 wiadomości dziennie.";
}

export function formatResponseTimeLabel(
  latencyMs: number | null | undefined,
  lang: "pl" | "en" = "pl"
): string | null {
  if (typeof latencyMs !== "number" || !Number.isFinite(latencyMs) || latencyMs < 0) {
    return null;
  }
  const seconds = Math.max(0.1, Math.round(latencyMs / 100) / 10);
  if (lang === "en") {
    return `Response time: ${seconds.toFixed(1)} s`;
  }
  return `Czas odpowiedzi: ${seconds.toFixed(1).replace(".", ",")} s`;
}

export function buildAnonymousSessionCookieHeader(sessionId: string): string {
  return `${AI_SESSION_COOKIE_NAME}=${encodeURIComponent(sessionId)}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${AI_SESSION_COOKIE_MAX_AGE_SECONDS}`;
}

interface PendingReservation {
  id: string;
  dayKey: string;
  primaryKey: string;
  secondaryIpKey: string | null;
  expiresAtMs: number;
}

/**
 * Atomic in-memory daily quota store with `Europe/Warsaw` calendar day reset,
 * TTL-bounded reservations, and dual-key anonymous protection (session + IP ceiling).
 */
export class DailyAiQuotaStore {
  private committed = new Map<string, number>();
  private pending = new Map<string, PendingReservation>();

  private pruneExpired(nowMs: number): void {
    for (const [id, res] of this.pending.entries()) {
      if (res.expiresAtMs <= nowMs) {
        this.pending.delete(id);
      }
    }
  }

  private countPendingForKey(key: string): number {
    let count = 0;
    for (const res of this.pending.values()) {
      if (res.primaryKey === key || res.secondaryIpKey === key) {
        count++;
      }
    }
    return count;
  }

  private getEffectiveUsed(primaryKey: string, secondaryIpKey: string | null, nowMs: number): number {
    this.pruneExpired(nowMs);
    const primaryTotal = (this.committed.get(primaryKey) ?? 0) + this.countPendingForKey(primaryKey);
    if (!secondaryIpKey) return primaryTotal;
    const ipTotal =
      (this.committed.get(secondaryIpKey) ?? 0) + this.countPendingForKey(secondaryIpKey);
    return Math.max(primaryTotal, ipTotal);
  }

  getSnapshot(input: {
    uid?: string | null;
    sessionId?: string | null;
    ipKey?: string | null;
    nowMs?: number;
  }): DailyQuotaSnapshot {
    const nowMs = input.nowMs ?? Date.now();
    const dayKey = getWarsawDayKey(nowMs);
    const isAuth = Boolean(input.uid && input.uid.trim());
    const limit = isAuth ? AUTH_DAILY_MESSAGE_LIMIT : ANON_DAILY_MESSAGE_LIMIT;
    const primaryKey = isAuth
      ? `auth:${dayKey}:${input.uid!.trim()}`
      : `anon:${dayKey}:sess:${(input.sessionId || "unknown").trim()}`;
    const secondaryIpKey =
      !isAuth && input.ipKey && input.ipKey.trim()
        ? `anon:${dayKey}:ip:${input.ipKey.trim()}`
        : null;

    const used = Math.min(limit, this.getEffectiveUsed(primaryKey, secondaryIpKey, nowMs));
    return {
      tier: isAuth ? "authenticated" : "anonymous",
      dayKey,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      exhausted: used >= limit,
    };
  }

  reserve(input: {
    reservationId: string;
    uid?: string | null;
    sessionId?: string | null;
    ipKey?: string | null;
    lang?: "pl" | "en";
    nowMs?: number;
  }): DailyQuotaReserveResult {
    const nowMs = input.nowMs ?? Date.now();
    const dayKey = getWarsawDayKey(nowMs);
    const isAuth = Boolean(input.uid && input.uid.trim());
    const limit = isAuth ? AUTH_DAILY_MESSAGE_LIMIT : ANON_DAILY_MESSAGE_LIMIT;
    const primaryKey = isAuth
      ? `auth:${dayKey}:${input.uid!.trim()}`
      : `anon:${dayKey}:sess:${(input.sessionId || "unknown").trim()}`;
    const secondaryIpKey =
      !isAuth && input.ipKey && input.ipKey.trim()
        ? `anon:${dayKey}:ip:${input.ipKey.trim()}`
        : null;

    const currentUsed = this.getEffectiveUsed(primaryKey, secondaryIpKey, nowMs);
    if (currentUsed >= limit) {
      const snapshot: DailyQuotaSnapshot = {
        tier: isAuth ? "authenticated" : "anonymous",
        dayKey,
        used: limit,
        limit,
        remaining: 0,
        exhausted: true,
      };
      return {
        ok: false,
        status: 429,
        code: isAuth ? "AUTH_DAILY_LIMIT_EXCEEDED" : "ANON_DAILY_LIMIT_EXCEEDED",
        message: formatDailyLimitExhaustedMessage(isAuth, input.lang ?? "pl"),
        snapshot,
      };
    }

    this.pending.set(input.reservationId, {
      id: input.reservationId,
      dayKey,
      primaryKey,
      secondaryIpKey,
      expiresAtMs: nowMs + RESERVATION_TTL_MS,
    });

    const nextUsed = Math.min(limit, currentUsed + 1);
    return {
      ok: true,
      reservationId: input.reservationId,
      snapshot: {
        tier: isAuth ? "authenticated" : "anonymous",
        dayKey,
        used: nextUsed,
        limit,
        remaining: Math.max(0, limit - nextUsed),
        exhausted: nextUsed >= limit,
      },
    };
  }

  commit(reservationId: string): DailyQuotaSnapshot | null {
    const res = this.pending.get(reservationId);
    if (!res) return null;
    this.pending.delete(reservationId);

    const nextPrimary = (this.committed.get(res.primaryKey) ?? 0) + 1;
    this.committed.set(res.primaryKey, nextPrimary);

    let effective = nextPrimary;
    if (res.secondaryIpKey) {
      const nextIp = (this.committed.get(res.secondaryIpKey) ?? 0) + 1;
      this.committed.set(res.secondaryIpKey, nextIp);
      effective = Math.max(nextPrimary, nextIp);
    }

    const isAuth = res.primaryKey.startsWith("auth:");
    const limit = isAuth ? AUTH_DAILY_MESSAGE_LIMIT : ANON_DAILY_MESSAGE_LIMIT;
    const used = Math.min(limit, effective);
    return {
      tier: isAuth ? "authenticated" : "anonymous",
      dayKey: res.dayKey,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      exhausted: used >= limit,
    };
  }

  release(reservationId: string): void {
    this.pending.delete(reservationId);
  }

  resetAll(): void {
    this.committed.clear();
    this.pending.clear();
  }
}

const sharedDailyAiQuotaStore = new DailyAiQuotaStore();

export function getSharedDailyAiQuotaStore(): DailyAiQuotaStore {
  return sharedDailyAiQuotaStore;
}
