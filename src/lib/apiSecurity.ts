/**
 * Shared security, rate-limiting, request-ID, and validation utilities for `/api/*` routes.
 * Keeps all API responses uniform, safe (no stack traces leaked), and bounded in memory.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface BucketRecord {
  count: number;
  windowStart: number;
}

const MAX_BUCKETS = 4000;
const buckets = new Map<string, BucketRecord>();

export function createRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().slice(0, 12);
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first && first.length <= 64) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) return realIp;
  return "anon";
}

/**
 * Fixed-window per-route rate limiter with bounded memory cleanup.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs = Date.now()
): RateLimitResult {
  if (buckets.size > MAX_BUCKETS) {
    for (const [k, rec] of buckets.entries()) {
      if (nowMs - rec.windowStart >= windowMs) {
        buckets.delete(k);
      }
    }
    if (buckets.size > MAX_BUCKETS) {
      buckets.clear();
    }
  }

  const existing = buckets.get(key);
  if (!existing || nowMs - existing.windowStart >= windowMs) {
    buckets.set(key, { count: 1, windowStart: nowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      resetAt: nowMs + windowMs,
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: existing.windowStart + windowMs,
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.windowStart + windowMs,
  };
}

/**
 * Safely reads and parses JSON body with a hard byte-size limit.
 */
export async function readBoundedJson<T = Record<string, unknown>>(
  req: Request,
  maxBytes = 64 * 1024
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const lenHeader = req.headers.get("content-length");
  if (lenHeader) {
    const declared = Number(lenHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large" };
    }
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return { ok: false, status: 400, error: "Unable to read request body" };
  }

  const byteLen = new TextEncoder().encode(rawText).byteLength;
  if (byteLen > maxBytes) {
    return { ok: false, status: 413, error: "Payload too large" };
  }

  if (!rawText.trim()) {
    return { ok: false, status: 400, error: "Empty request body" };
  }

  try {
    const parsed = JSON.parse(rawText) as T;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: "Expected JSON object" };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON" };
  }
}

export function sanitizeSingleLine(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\r\n\t\0]/g, " ").trim().slice(0, maxLen);
}

export function sanitizeMultiLine(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\0/g, "").replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}

export function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function logApiEvent(
  level: "info" | "warn" | "error",
  route: string,
  requestId: string,
  message: string,
  meta?: Record<string, string | number | boolean>
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    route,
    requestId,
    message,
    ...(meta ? { meta } : {}),
  };
  if (level === "error") {
    console.error(JSON.stringify(payload));
  } else if (level === "warn") {
    console.warn(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}

export function apiSecurityHeaders(
  requestId: string,
  extra?: Record<string, string>
): Record<string, string> {
  return {
    "X-Request-Id": requestId,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    ...(extra || {}),
  };
}

export function rateLimitHeaders(
  rl: RateLimitResult,
  limit: number,
  nowMs = Date.now()
): Record<string, string> {
  const retryAfterSec = Math.max(1, Math.ceil((rl.resetAt - nowMs) / 1000));
  return {
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": String(rl.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rl.resetAt / 1000)),
    ...(!rl.allowed ? { "Retry-After": String(retryAfterSec) } : {}),
  };
}

export function resetRateLimitBucketsForTest(): void {
  buckets.clear();
}
