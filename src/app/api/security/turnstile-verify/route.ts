import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface TurnstileVerifyBody {
  token?: string;
}

export async function POST(req: Request) {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim() || "";
  let body: TurnstileVerifyBody = {};
  try {
    body = (await req.json()) as TurnstileVerifyBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  // If TURNSTILE_SECRET_KEY is not yet configured in Cloudflare Workers, allow gracefully
  if (!secret) {
    return NextResponse.json({ ok: true, mode: "unconfigured" });
  }

  const token = (body.token || "").trim();
  if (!token) {
    return NextResponse.json(
      { ok: false, error: "Brak tokenu weryfikacji Cloudflare Turnstile." },
      { status: 400 }
    );
  }

  const ip =
    req.headers.get("CF-Connecting-IP") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "";

  const formData = new URLSearchParams();
  formData.append("secret", secret);
  formData.append("response", token);
  if (ip) formData.append("remoteip", ip);

  try {
    const verifyRes = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: formData,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      }
    );
    const data = (await verifyRes.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };

    if (!data.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Weryfikacja Cloudflare Turnstile odrzuciła żądanie (wykryto bota lub wygasły token).",
          codes: data["error-codes"] ?? [],
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ ok: true, mode: "verified" });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Nie udało się połączyć z serwerem Cloudflare Turnstile." },
      { status: 502 }
    );
  }
}
