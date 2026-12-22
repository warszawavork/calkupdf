import { NextRequest, NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getClientIp,
  rateLimitHeaders,
} from "@/lib/apiSecurity";
import {
  parseTallyWebhookPayload,
  toFirestoreRestDocument,
  verifyTallySignature,
} from "@/lib/tallyWebhook";

const FIREBASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "calcupdf-d0a22";

const MAX_WEBHOOK_BYTES = 256 * 1024;
const WEBHOOK_LIMIT_PER_MIN = 30;

export async function GET() {
  const requestId = createRequestId();
  return NextResponse.json(
    {
      ok: true,
      requestId,
    },
    { status: 200, headers: apiSecurityHeaders(requestId) }
  );
}

export async function POST(req: NextRequest) {
  const requestId = createRequestId();
  const ip = getClientIp(req);
  const rl = checkRateLimit(`tally:${ip}`, WEBHOOK_LIMIT_PER_MIN, 60_000);
  const headers = apiSecurityHeaders(
    requestId,
    rateLimitHeaders(rl, WEBHOOK_LIMIT_PER_MIN)
  );

  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many webhook requests", requestId },
      { status: 429, headers }
    );
  }

  const signingSecret = process.env.TALLY_WEBHOOK_SECRET || "";
  if (!signingSecret && process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        ok: false,
        error: "Webhook endpoint is disabled until TALLY_WEBHOOK_SECRET is configured.",
        requestId,
      },
      { status: 503, headers }
    );
  }

  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Payload too large", requestId },
      { status: 413, headers }
    );
  }

  let rawBody = "";
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request body", requestId },
      { status: 400, headers }
    );
  }

  if (new TextEncoder().encode(rawBody).byteLength > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Payload too large", requestId },
      { status: 413, headers }
    );
  }

  if (signingSecret) {
    const sig = req.headers.get("tally-signature");
    const valid = await verifyTallySignature(rawBody, sig, signingSecret);
    if (!valid) {
      return NextResponse.json(
        { ok: false, error: "Invalid Tally webhook signature", requestId },
        { status: 401, headers }
      );
    }
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Malformed JSON payload", requestId },
      { status: 400, headers }
    );
  }

  const record = parseTallyWebhookPayload(parsedJson);
  if (!record) {
    return NextResponse.json(
      { ok: false, error: "Unsupported Tally payload (missing data.formId)", requestId },
      { status: 400, headers }
    );
  }

  const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/(default)/documents/tally_submissions?documentId=${encodeURIComponent(
    record.id
  )}`;

  try {
    const fsRes = await fetch(firestoreUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toFirestoreRestDocument(record)),
    });

    if (!fsRes.ok && fsRes.status !== 409) {
      return NextResponse.json(
        {
          ok: false,
          error: `Firestore write failed (${fsRes.status})`,
          requestId,
        },
        { status: 502, headers }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        id: record.id,
        formId: record.formId,
        answersCount: record.answers.length,
        duplicate: fsRes.status === 409,
        requestId,
      },
      { status: 200, headers }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Network error writing to Firestore",
        requestId,
      },
      { status: 502, headers }
    );
  }
}
