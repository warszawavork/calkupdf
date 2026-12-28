import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { apiSecurityHeaders, createRequestId } from "@/lib/apiSecurity";

const CANONICAL_ORIGIN = "https://calcupdf.com";
const WWW_ORIGIN = "https://www.calcupdf.com";

const KEY_PUBLIC_ROUTES = [
  "/",
  "/en",
  "/generator-ofert",
  "/generator-faktur",
  "/kalkulator-plytek",
  "/dokumenty",
  "/blog",
  "/asystenci-ai",
] as const;

interface SeoCheckItem {
  id: string;
  label: string;
  ok: boolean;
  status: number;
  detail: string;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 7000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: Request) {
  const requestId = createRequestId();
  const headers = apiSecurityHeaders(requestId, {
    "Cache-Control": "no-store, private, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
  });

  const auth = await requireAdminAuth(req);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers }
    );
  }

  const checks: SeoCheckItem[] = [];

  // 1. Canonical 301 redirect check: www.calcupdf.com -> calcupdf.com
  try {
    const res = await fetchWithTimeout(`${WWW_ORIGIN}/`, { redirect: "manual" });
    const loc = res.headers.get("location") || "";
    const is301ToApex =
      (res.status === 301 || res.status === 308) &&
      loc.toLowerCase().startsWith(CANONICAL_ORIGIN);
    checks.push({
      id: "www-redirect",
      label: "Przekierowanie 301 (www -> apex)",
      ok: is301ToApex,
      status: res.status,
      detail: is301ToApex
        ? `HTTP ${res.status} -> ${loc}`
        : `HTTP ${res.status}${loc ? ` -> ${loc}` : " (brak przekierowania 301)"}`,
    });
  } catch {
    checks.push({
      id: "www-redirect",
      label: "Przekierowanie 301 (www -> apex)",
      ok: false,
      status: 0,
      detail: "Nie udalo sie polaczyc z www.calcupdf.com",
    });
  }

  // 2. robots.txt check
  try {
    const res = await fetchWithTimeout(`${CANONICAL_ORIGIN}/robots.txt`);
    const body = res.ok ? await res.text() : "";
    const hasSitemap = body.toLowerCase().includes("sitemap:");
    const blocksApi = body.toLowerCase().includes("disallow: /api/");
    checks.push({
      id: "robots",
      label: "Plik robots.txt",
      ok: res.ok && hasSitemap && blocksApi,
      status: res.status,
      detail: res.ok
        ? hasSitemap && blocksApi
          ? "HTTP 200 · Sitemap obecny · /api/ zablokowane"
          : "HTTP 200 · Sprawdz reguly Disallow/Sitemap"
        : `HTTP ${res.status}`,
    });
  } catch {
    checks.push({
      id: "robots",
      label: "Plik robots.txt",
      ok: false,
      status: 0,
      detail: "Blad pobierania robots.txt",
    });
  }

  // 3. sitemap.xml check
  let sitemapUrlCount = 0;
  try {
    const res = await fetchWithTimeout(`${CANONICAL_ORIGIN}/sitemap.xml`);
    const xml = res.ok ? await res.text() : "";
    sitemapUrlCount = (xml.match(/<loc>/g) || []).length;
    checks.push({
      id: "sitemap",
      label: "Mapa strony sitemap.xml",
      ok: res.ok && sitemapUrlCount >= 50,
      status: res.status,
      detail: res.ok
        ? `HTTP 200 · ${sitemapUrlCount} publicznych adresow URL`
        : `HTTP ${res.status}`,
    });
  } catch {
    checks.push({
      id: "sitemap",
      label: "Mapa strony sitemap.xml",
      ok: false,
      status: 0,
      detail: "Blad pobierania sitemap.xml",
    });
  }

  // 4. Key public routes 200 OK / zero 5xx check
  const routeResults = await Promise.all(
    KEY_PUBLIC_ROUTES.map(async (route) => {
      try {
        const res = await fetchWithTimeout(`${CANONICAL_ORIGIN}${route}`, {
          method: "HEAD",
          redirect: "manual",
        });
        return { route, status: res.status, ok: res.status === 200 };
      } catch {
        return { route, status: 0, ok: false };
      }
    })
  );

  const failingRoutes = routeResults.filter((r) => !r.ok);
  const server5xxCount = routeResults.filter((r) => r.status >= 500).length;
  checks.push({
    id: "public-routes",
    label: `Kluczowe podstrony (${KEY_PUBLIC_ROUTES.length})`,
    ok: failingRoutes.length === 0,
    status: failingRoutes.length === 0 ? 200 : failingRoutes[0].status,
    detail:
      failingRoutes.length === 0
        ? `Wszystkie ${KEY_PUBLIC_ROUTES.length}/${KEY_PUBLIC_ROUTES.length} zwracaja HTTP 200 (0 bledow 5xx)`
        : `Problemy (${failingRoutes.length}): ${failingRoutes
            .map((r) => `${r.route} (${r.status})`)
            .join(", ")}`,
  });

  const allOk = checks.every((c) => c.ok);

  return NextResponse.json(
    {
      ok: true,
      allOk,
      checkedAt: new Date().toISOString(),
      sitemapUrlCount,
      server5xxCount,
      checks,
      requestId,
    },
    { status: 200, headers }
  );
}
