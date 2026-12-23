import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  createRequestId,
  methodNotAllowedResponse,
} from "@/lib/apiSecurity";

const ALLOWED_METHODS = ["GET", "HEAD"] as const;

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
