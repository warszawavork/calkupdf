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
