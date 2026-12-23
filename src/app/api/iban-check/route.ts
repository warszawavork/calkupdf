import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  methodNotAllowedResponse,
  rateLimitHeaders,
} from "@/lib/apiSecurity";
import { inspectPolishIban } from "@/lib/polishBanks";

const IBAN_LIMIT = 60;
const ALLOWED_METHODS = ["GET", "HEAD"] as const;

/**
 * Pure server-side Polish NRB/IBAN checksum & bank directory lookup.
 * Zero external network calls — instant MOD-97 verification and KNR bank identification.
 */
export async function GET(req: Request) {
  const requestId = createRequestId();
  const ip = getTrustedCloudflareIp(req);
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
  const status = inspection.isPlaceholder
    ? "PLACEHOLDER"
    : inspection.valid
      ? "VALID_FORMAT_AND_CHECKSUM"
      : /^\d{26}$/.test(inspection.digits)
        ? "INVALID_CHECKSUM"
        : "INVALID_FORMAT";

  return NextResponse.json(
    {
      ...inspection,
      status,
      scope: "PL_NRB_MOD97_ONLY",
      disclaimer:
        "Lokalna kontrola matematyczna (MOD-97) sprawdza wyłącznie format i sumę kontrolną polskiego NRB/IBAN — nie potwierdza istnienia rachunku ani jego właściciela.",
      requestId,
    },
    { status: 200, headers }
  );
}

export function POST() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}

export function PUT() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}

export function PATCH() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}

export function DELETE() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}
