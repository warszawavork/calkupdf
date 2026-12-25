/**
 * Cloudflare Workers-compatible outbound fetch helper with explicit AbortController timeout.
 *
 * Why this helper exists:
 * - Cloudflare Workers rejects `redirect: "error"` on valid HTTPS endpoints in several
 *   runtime paths (causing live 502/503/504 failures on NBP, MF VAT, Resend, Telegram, and AI APIs).
 * - `AbortSignal.timeout()` has inconsistent behavior across Workers/undici runtimes, whereas
 *   an explicit `AbortController` with guaranteed `clearTimeout` works reliably everywhere.
 *
 * Security note:
 * - Callers MUST still enforce strict HTTPS host allowlists (e.g. `validateTrustedHttpsUrl`)
 *   and bounded response readers (`readStreamBoundedResponseJson`) before/after calling this helper.
 */

export type CloudflareFetchInit = Omit<RequestInit, "signal" | "redirect"> & {
  timeoutMs: number;
  next?: {
    revalidate?: number | false;
    tags?: string[];
  };
};

export async function fetchWithTimeout(
  url: string,
  init: CloudflareFetchInit,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  const { timeoutMs, ...rest } = init;
  const controller = new AbortController();
  const safeTimeoutMs = Number.isFinite(timeoutMs) ? Math.max(250, Math.floor(timeoutMs)) : 8000;
  const timer = setTimeout(() => controller.abort(), safeTimeoutMs);
  try {
    return await fetchImpl(url, {
      ...rest,
      redirect: "follow",
      signal: controller.signal,
    } as RequestInit);
  } finally {
    clearTimeout(timer);
  }
}
