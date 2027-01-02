import { NextResponse } from "next/server";
import { extractBearerToken, requireAdminAuth, verifyFirebaseIdToken } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

async function isAuthorized(req: Request): Promise<boolean> {
  const admin = await requireAdminAuth(req);
  if (admin.ok) return true;
  const familyRaw = (process.env.BLN_AGENT_FAMILY_EMAILS || "").trim();
  if (!familyRaw) return false;
  const allowed = new Set(
    familyRaw
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
  const token = extractBearerToken(req);
  if (!token) return false;
  const verified = await verifyFirebaseIdToken(
    token,
    process.env.FIREBASE_PROJECT_ID || "calcupdf-d0a22"
  );
  return Boolean(verified.ok && allowed.has((verified.claims.email || "").toLowerCase()));
}

function isSafePublicUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[::1\])/.test(host)
    ) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  if (!(await isAuthorized(req))) {
    return NextResponse.json({ ok: false, error: "Brak uprawnień." }, { status: 403 });
  }

  let rawUrl = "";
  try {
    const body = (await req.json()) as { url?: string };
    rawUrl = String(body.url || "").trim();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = isSafePublicUrl(rawUrl);
  if (!parsed) {
    return NextResponse.json(
      { ok: false, error: "Podaj poprawny publiczny adres URL (https://...)." },
      { status: 400 }
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": "BLN-Agent-Browser/1.0 (+https://calcupdf.com)",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9",
      },
    });
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `Strona zwróciła HTTP ${res.status}.` },
        { status: 502 }
      );
    }
    const html = (await res.text()).slice(0, 180000);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : parsed.hostname;
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 9000);

    return NextResponse.json({
      ok: true,
      url: parsed.toString(),
      title,
      text,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Nie udało się pobrać strony.",
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
