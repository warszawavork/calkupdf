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

function sanitizeIpHeader(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 64) return null;
  if (!/^[0-9a-fA-F:.,\s]+$/.test(cleaned)) return null;
  return cleaned;
}

/**
 * Extracts client IP preferring Cloudflare's trusted `cf-connecting-ip` header.
 * For security-sensitive endpoints on Cloudflare Workers, prefer `getTrustedCloudflareIp()`.
 */
export function getClientIp(req: Request): string {
  const cfIp = sanitizeIpHeader(req.headers.get("cf-connecting-ip"));
  if (cfIp) return cfIp;

  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = sanitizeIpHeader(fwd.split(",")[0] ?? null);
    if (first) return first;
  }
  const realIp = sanitizeIpHeader(req.headers.get("x-real-ip"));
  if (realIp) return realIp;
  return "anon";
}

/**
 * Strictly extracts client IP ONLY from Cloudflare's edge-set `cf-connecting-ip` header.
 * Never trusts client-spoofable `x-forwarded-for` or `x-real-ip` headers.
 */
export function getTrustedCloudflareIp(req: Request): string {
  const cfIp = sanitizeIpHeader(req.headers.get("cf-connecting-ip"));
  return cfIp ?? "no-cf-ip";
}

/**
 * Validates that a request declares `Content-Type: application/json` (optionally with charset).
 */
export function isJsonContentType(req: Request): boolean {
  const ct = req.headers.get("content-type");
  if (!ct) return false;
  const mediaType = ct.split(";")[0]?.trim().toLowerCase();
  return mediaType === "application/json";
}

/**
 * Fixed-window per-route rate limiter with bounded memory cleanup.
 *
 * NOTE (Cloudflare Workers): This limiter stores counters in Worker isolate memory
 * (best-effort per-isolate protection, NOT global across PoPs or cold restarts).
 * For global enforcement, pair with Cloudflare WAF Rate Limiting Rules or Durable Objects.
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

/**
 * Reads raw UTF-8 text from a Request while enforcing a hard byte limit directly
 * on the underlying ReadableStream (does NOT trust `Content-Length` alone).
 */
export async function readStreamBoundedText(
  req: Request,
  maxBytes = 64 * 1024
): Promise<{ ok: true; text: string; byteLen: number } | { ok: false; status: 400 | 413; error: string }> {
  const lenHeader = req.headers.get("content-length");
  if (lenHeader !== null) {
    const declared = Number(lenHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large" };
    }
  }

  let rawBytes: Uint8Array;
  if (req.body) {
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, status: 413, error: "Payload too large" };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, status: 400, error: "Unable to read request body" };
    } finally {
      reader.releaseLock();
    }

    rawBytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      rawBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    let text: string;
    try {
      text = await req.text();
    } catch {
      return { ok: false, status: 400, error: "Unable to read request body" };
    }
    rawBytes = new TextEncoder().encode(text);
    if (rawBytes.byteLength > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large" };
    }
  }

  let rawText: string;
  try {
    rawText = new TextDecoder("utf-8", { fatal: true }).decode(rawBytes);
  } catch {
    return { ok: false, status: 400, error: "Invalid UTF-8 payload" };
  }

  return { ok: true, text: rawText, byteLen: rawBytes.byteLength };
}

/**
 * Reads and parses a JSON object from `Request` using a stream-bounded byte limit.
 */
export async function readStreamBoundedJson<T = Record<string, unknown>>(
  req: Request,
  maxBytes = 64 * 1024
): Promise<{ ok: true; data: T } | { ok: false; status: 400 | 413; error: string }> {
  const read = await readStreamBoundedText(req, maxBytes);
  if (!read.ok) return read;

  if (!read.text.trim()) {
    return { ok: false, status: 400, error: "Empty request body" };
  }

  try {
    const parsed: unknown = JSON.parse(read.text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: "Expected JSON object" };
    }
    return { ok: true, data: parsed as T };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON" };
  }
}

/**
 * Reads and parses JSON from an upstream `Response` while enforcing a hard byte cap
 * directly on the stream to protect Worker RAM against oversized upstream payloads.
 */
export async function readStreamBoundedResponseJson<T = unknown>(
  res: Response,
  maxBytes: number
): Promise<{ ok: true; data: T } | { ok: false; error: "TOO_LARGE" | "READ_ERROR" | "INVALID_JSON" }> {
  const lenHeader = res.headers.get("content-length");
  if (lenHeader !== null) {
    const declared = Number(lenHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      await res.body?.cancel().catch(() => {});
      return { ok: false, error: "TOO_LARGE" };
    }
  }

  let rawBytes: Uint8Array;
  if (res.body) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, error: "TOO_LARGE" };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, error: "READ_ERROR" };
    } finally {
      reader.releaseLock();
    }

    rawBytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      rawBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    try {
      const text = await res.text();
      rawBytes = new TextEncoder().encode(text);
      if (rawBytes.byteLength > maxBytes) {
        return { ok: false, error: "TOO_LARGE" };
      }
    } catch {
      return { ok: false, error: "READ_ERROR" };
    }
  }

  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(rawBytes);
    const parsed = JSON.parse(text) as T;
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, error: "INVALID_JSON" };
  }
}

/**
 * Standard HTTP 405 Method Not Allowed response with explicit `Allow` and security headers.
 */
export function methodNotAllowedResponse(allowedMethods: readonly string[]): Response {
  const requestId = createRequestId();
  const allowValue = allowedMethods.join(", ");
  return new Response(
    JSON.stringify({
      error: "Method Not Allowed",
      allowed: allowedMethods,
      requestId,
    }),
    {
      status: 405,
      headers: apiSecurityHeaders(requestId, {
        "Content-Type": "application/json; charset=utf-8",
        Allow: allowValue,
      }),
    }
  );
}

export function resetRateLimitBucketsForTest(): void {
  buckets.clear();
}
