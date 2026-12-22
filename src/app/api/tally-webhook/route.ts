import { NextRequest, NextResponse } from "next/server";
import { apiSecurityHeaders, createRequestId } from "@/lib/apiSecurity";
import {
  parseTallyWebhookPayload,
  toFirestoreRestDocument,
  verifyTallySignature,
} from "@/lib/tallyWebhook";

const FIREBASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "calcupdf-d0a22";

export async function GET() {
  const requestId = createRequestId();
  return NextResponse.json(
    {
      ok: true,
      endpoint: "/api/tally-webhook",
      project: FIREBASE_PROJECT_ID,
      signatureVerification: Boolean(process.env.TALLY_WEBHOOK_SECRET),
      requestId,
    },
    { status: 200, headers: apiSecurityHeaders(requestId) }
  );
}

export async function POST(req: NextRequest) {
  const requestId = createRequestId();
  const headers = apiSecurityHeaders(requestId);

  let rawBody = "";
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request body" },
      { status: 400, headers }
    );
  }

  const signingSecret = process.env.TALLY_WEBHOOK_SECRET || "";
  if (signingSecret) {
    const sig = req.headers.get("tally-signature");
    const valid = await verifyTallySignature(rawBody, sig, signingSecret);
    if (!valid) {
      return NextResponse.json(
        { ok: false, error: "Invalid Tally webhook signature" },
        { status: 401, headers }
      );
    }
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Malformed JSON payload" },
      { status: 400, headers }
    );
  }

  const record = parseTallyWebhookPayload(parsedJson);
  if (!record) {
    return NextResponse.json(
      { ok: false, error: "Unsupported Tally payload (missing data.formId)" },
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
      const errText = await fsRes.text().catch(() => "");
      return NextResponse.json(
        {
          ok: false,
          error: `Firestore write failed (${fsRes.status})`,
          details: errText.slice(0, 300),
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
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Network error writing to Firestore",
      },
      { status: 502, headers }
    );
  }
}
