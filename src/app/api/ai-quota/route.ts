import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  createRequestId,
  methodNotAllowedResponse,
} from "@/lib/apiSecurity";
import { getSharedDailyAiQuotaStore } from "@/lib/aiDailyQuota";
import { resolveDailyQuotaIdentity } from "@/lib/aiQuotaRequest";

const ALLOWED_METHODS = ["GET"] as const;

/**
 * Lightweight backend endpoint returning the visitor's real daily AI message quota
 * (25/day anonymous or 100/day signed-in, Europe/Warsaw calendar day).
 * Issues the HttpOnly anonymous session cookie if not yet present.
 */
export async function GET(req: Request) {
  const requestId = createRequestId();
  const identity = await resolveDailyQuotaIdentity(req);
  const snapshot = getSharedDailyAiQuotaStore().getSnapshot({
    uid: identity.uid,
    sessionId: identity.sessionId,
    ipKey: identity.ipKey,
  });

  const extraHeaders: Record<string, string> = {
    "Cache-Control": "no-store",
  };
  if (identity.setCookieHeader) {
    extraHeaders["Set-Cookie"] = identity.setCookieHeader;
  }

  return NextResponse.json(
    {
      ok: true,
      quota: snapshot,
      requestId,
    },
    {
      status: 200,
      headers: apiSecurityHeaders(requestId, extraHeaders),
    }
  );
}

export function POST() {
  return methodNotAllowedResponse(ALLOWED_METHODS);
}
