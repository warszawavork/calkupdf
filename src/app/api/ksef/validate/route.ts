import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getClientIp,
  rateLimitHeaders,
  readBoundedJson,
} from "@/lib/apiSecurity";
import { validateKsefFa3Xml } from "@/lib/ksefValidator";

const KSEF_RATE_LIMIT = 30;

export async function POST(req: Request) {
  const requestId = createRequestId();
  const ip = getClientIp(req);
  const rl = checkRateLimit(`ksef-val:${ip}`, KSEF_RATE_LIMIT, 60_000);
  const headers = apiSecurityHeaders(requestId, rateLimitHeaders(rl, KSEF_RATE_LIMIT));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Zbyt wiele walidacji. Spróbuj ponownie za minutę.", requestId },
      { status: 429, headers }
    );
  }

  const parsed = await readBoundedJson<{ xml?: unknown }>(req, 256 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error, requestId }, { status: parsed.status, headers });
  }

  const xml = typeof parsed.data.xml === "string" ? parsed.data.xml : "";
  const result = validateKsefFa3Xml(xml);

  return NextResponse.json(
    {
      ...result,
      requestId,
      disclaimer:
        "Walidacja pomocnicza składni i spójności KSeF FA(3) — nie zastępuje oficjalnej walidacji XSD Ministerstwa Finansów.",
    },
    { status: 200, headers }
  );
}
