import { NextResponse } from "next/server";
import { apiSecurityHeaders, createRequestId } from "@/lib/apiSecurity";

/**
 * Lightweight readiness probe.
 * Exposes minimal status only — never leaks internal env flags or cache counts.
 */
export async function GET() {
  const requestId = createRequestId();
  return NextResponse.json(
    {
      status: "ok",
      service: "calcupdf",
      timestamp: new Date().toISOString(),
      requestId,
    },
    { status: 200, headers: apiSecurityHeaders(requestId) }
  );
}
