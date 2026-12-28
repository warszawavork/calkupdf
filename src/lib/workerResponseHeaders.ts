/**
 * Edge HTML/RSC cache-header normalizer for Cloudflare Workers + OpenNext.
 *
 * OpenNext serves prerendered pages with `Cache-Control: s-maxage=31536000, stale-while-revalidate=2592000`.
 * Across deployments, browsers or intermediate caches can hold stale HTML that references
 * deleted hashed `/_next/static/chunks/*.js` or `*.css` assets from a prior build, causing
 * 404 ChunkLoadErrors until a hard reload.
 *
 * Rewriting HTML and RSC payloads to `public, max-age=0, must-revalidate` (while keeping ETag
 * and leaving immutable `/_next/static/*`, `/assets/*`, and `/api/*` untouched) guarantees
 * instant rollout of new builds without sacrificing static asset caching.
 */

export const SAFE_HTML_CACHE_CONTROL = "public, max-age=0, must-revalidate";
export const CANONICAL_HOST = "calcupdf.com";

/**
 * Enforces a single canonical origin (`https://calcupdf.com`) and clean non-trailing-slash
 * paths at the Cloudflare Worker edge with HTTP 301 Moved Permanently.
 * Prevents Google Search Console duplicate-canonical / alternate-page-with-canonical warnings
 * caused by `www.calcupdf.com` serving 200 OK alongside `calcupdf.com`.
 */
export function resolveCanonicalRedirect(requestUrl: string): string | null {
  try {
    const parsed = new URL(requestUrl);
    const host = parsed.hostname.toLowerCase();
    const isWww = host === `www.${CANONICAL_HOST}`;
    const isApex = host === CANONICAL_HOST;
    if (!isWww && !isApex) {
      return null;
    }

    let needsRedirect = false;
    if (isWww) {
      parsed.hostname = CANONICAL_HOST;
      needsRedirect = true;
    }
    if (parsed.protocol !== "https:") {
      parsed.protocol = "https:";
      needsRedirect = true;
    }
    if (
      parsed.pathname.length > 1 &&
      parsed.pathname.endsWith("/") &&
      !parsed.pathname.startsWith("/api/")
    ) {
      parsed.pathname = parsed.pathname.replace(/\/+$/, "");
      needsRedirect = true;
    }

    return needsRedirect ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function shouldRevalidateHtmlResponse(
  pathname: string,
  response: Response
): boolean {
  if (pathname.startsWith("/api/")) return false;
  if (pathname.startsWith("/_next/static/")) return false;
  if (pathname.startsWith("/assets/")) return false;
  if (response.status >= 300 && response.status < 400) return false;

  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  const isHtmlOrRsc =
    contentType.includes("text/html") ||
    contentType.includes("text/x-component");
  if (!isHtmlOrRsc) return false;

  const cc = (response.headers.get("cache-control") || "").toLowerCase();
  if (cc.includes("no-store") || cc.includes("private")) {
    return false;
  }
  return true;
}

export function normalizeEdgeHtmlCacheHeaders(
  pathname: string,
  response: Response
): Response {
  if (!shouldRevalidateHtmlResponse(pathname, response)) {
    return response;
  }

  const nextHeaders = new Headers(response.headers);
  nextHeaders.set("Cache-Control", SAFE_HTML_CACHE_CONTROL);
  nextHeaders.set("CDN-Cache-Control", "no-store");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders,
  });
}
