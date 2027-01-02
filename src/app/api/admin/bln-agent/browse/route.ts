import { NextResponse } from "next/server";
import { isBlockedHostnameOrIp } from "@/lib/aiProviderGuard";
import { authorizeBlnAgentRequest } from "@/lib/blnAgentAuth";
import { fetchWithTimeout } from "@/lib/cloudflareFetch";

export const dynamic = "force-dynamic";

function isSafePublicUrl(raw: string): URL | null {
  try {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (u.username || u.password) return null;
    if (isBlockedHostnameOrIp(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

export async function POST(req: Request) {
  const auth = await authorizeBlnAgentRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  let rawUrl = "";
  try {
    const body = (await req.json()) as { url?: string };
    rawUrl = String(body.url || "").trim();
  } catch {
    return NextResponse.json({ ok: false, error: "Nieprawidłowy format JSON." }, { status: 400 });
  }

  const parsed = isSafePublicUrl(rawUrl);
  if (!parsed) {
    return NextResponse.json(
      { ok: false, error: "Podaj poprawny publiczny adres URL (https://...)." },
      { status: 400 }
    );
  }

  try {
    const res = await fetchWithTimeout(parsed.toString(), {
      timeoutMs: 10_000,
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

    // Defense-in-depth: validate final URL after redirects against SSRF
    const finalUrl = isSafePublicUrl(res.url || parsed.toString());
    if (!finalUrl) {
      return NextResponse.json(
        { ok: false, error: "Przekierowanie prowadzi na niedozwolony adres." },
        { status: 400 }
      );
    }

    const html = (await res.text()).slice(0, 180_000);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch
      ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, " ").trim())
      : finalUrl.hostname;
    const text = decodeHtmlEntities(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
        .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
        .replace(/<[^>]+>/g, " ")
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 9_000);

    return NextResponse.json({
      ok: true,
      url: finalUrl.toString(),
      title,
      text,
    });
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Przekroczono czas pobierania strony (10s)."
        : err instanceof Error
          ? err.message
          : "Nie udało się pobrać strony.";
    return NextResponse.json({ ok: false, error: msg }, { status: 502 });
  }
}
