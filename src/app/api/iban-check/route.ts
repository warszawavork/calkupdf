import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getClientIp,
  rateLimitHeaders,
} from "@/lib/apiSecurity";
import { inspectPolishIban } from "@/lib/polishBanks";

const IBAN_LIMIT = 60;

/**
 * Pure server-side Polish NRB/IBAN checksum & bank directory lookup.
 * Zero external network calls — instant MOD-97 verification and KNR bank identification.
 */
export async function GET(req: Request) {
  const requestId = createRequestId();
  const ip = getClientIp(req);
  const rl = checkRateLimit(`iban:${ip}`, IBAN_LIMIT, 60_000);
  const headers = apiSecurityHeaders(requestId, rateLimitHeaders(rl, IBAN_LIMIT));

  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Zbyt wiele zapytań. Spróbuj ponownie za minutę.", requestId },
      { status: 429, headers }
    );
  }

  const { searchParams } = new URL(req.url);
  const raw = (searchParams.get("account") || searchParams.get("iban") || "").slice(0, 64);

  if (!raw.trim()) {
    return NextResponse.json(
      { error: "Podaj numer rachunku NRB/IBAN (26 cyfr).", requestId },
      { status: 400, headers }
    );
  }

  const inspection = inspectPolishIban(raw);
  return NextResponse.json(
    {
      ...inspection,
      requestId,
    },
    { status: 200, headers }
  );
}
