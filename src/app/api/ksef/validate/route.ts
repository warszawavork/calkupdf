import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  methodNotAllowedResponse,
  rateLimitHeaders,
  readStreamBoundedJson,
} from "@/lib/apiSecurity";
import { validateKsefFa3Xml } from "@/lib/ksefValidator";

const KSEF_RATE_LIMIT = 30;
const ALLOWED_METHODS = ["POST"] as const;

export async function POST(req: Request) {
  const requestId = createRequestId();
  const ip = getTrustedCloudflareIp(req);
  const rl = checkRateLimit(`ksef-val:${ip}`, KSEF_RATE_LIMIT, 60_000);
  const headers = apiSecurityHeaders(requestId, rateLimitHeaders(rl, KSEF_RATE_LIMIT));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Zbyt wiele walidacji. Spróbuj ponownie za minutę.", requestId },
      { status: 429, headers }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { error: "Wymagany nagłówek Content-Type: application/json.", requestId },
      { status: 415, headers }
    );
  }

  const parsed = await readStreamBoundedJson<{ xml?: unknown }>(req, 256 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error, requestId }, { status: parsed.status, headers });
  }

  const xml = typeof parsed.data.xml === "string" ? parsed.data.xml : "";
  const result = validateKsefFa3Xml(xml);

  return NextResponse.json(
    {
      ...result,
      validationScope: "LOCAL_STRUCTURAL_ONLY",
      xsdValidated: false,
      acceptedByKsef: false,
      requestId,
      disclaimer:
        "Walidacja pomocnicza składni i spójności KSeF FA(3) - nie zastępuje oficjalnej walidacji XSD Ministerstwa Finansów i nie oznacza przyjęcia faktury przez KSeF.",
    },
    { status: 200, headers }
  );
}

export function GET() {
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
