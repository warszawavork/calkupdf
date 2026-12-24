import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  createRequestId,
  methodNotAllowedResponse,
} from "@/lib/apiSecurity";

const ALLOWED_METHODS = ["POST"] as const;

/**
 * Retired server-side PDF endpoint (Phase 08 - Local-First Privacy Decision).
 * All PDF and JPG exports in CalcuPDF are generated 100% client-side in the browser
 * (`exportElementToPdf` / `exportElementToJpg` / `exportElementsToMultiPagePdf`)
 * so document content never leaves the user's device.
 */
export async function POST() {
  const requestId = createRequestId();
  return NextResponse.json(
    {
      ok: false,
      retired: true,
      requestId,
      error:
        "Serwerowy endpoint /api/pdf został wycofany ze względów prywatności (Local-First). Wszystkie pliki PDF i JPG są generowane wyłącznie lokalnie w Twojej przeglądarce.",
    },
    { status: 410, headers: apiSecurityHeaders(requestId) }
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
