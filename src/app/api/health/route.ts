import { NextResponse } from "next/server";
import { apiSecurityHeaders, createRequestId } from "@/lib/apiSecurity";
import { nbpServerCache, vatServerCache } from "@/lib/serverCache";

const BOOT_TIME = Date.now();

/**
 * Lightweight readiness & diagnostic probe.
 * Exposes boolean capability flags and cache sizes only — never exposes secret values or env keys.
 */
export async function GET() {
  const requestId = createRequestId();
  return NextResponse.json(
    {
      status: "ok",
      service: "calcupdf",
      uptimeSec: Math.max(0, Math.floor((Date.now() - BOOT_TIME) / 1000)),
      timestamp: new Date().toISOString(),
      capabilities: {
        nbpBatchProxy: true,
        vatWhiteListProxy: true,
        ibanDirectory: true,
        ksefValidator: true,
        vectorPdfEngine: true,
        backupValidator: true,
        aiAssistant: Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY),
        mailRelay: Boolean(process.env.RESEND_API_KEY),
      },
      cache: {
        nbp: nbpServerCache.stats(),
        vat: vatServerCache.stats(),
      },
      requestId,
    },
    { status: 200, headers: apiSecurityHeaders(requestId) }
  );
}
