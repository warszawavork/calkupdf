import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getClientIp,
  rateLimitHeaders,
} from "@/lib/apiSecurity";
import { MAX_BACKUP_BYTES, parseAndValidateBackupPayload } from "@/lib/workspaceBackup";

const BACKUP_VAL_LIMIT = 20;

export async function POST(req: Request) {
  const requestId = createRequestId();
  const ip = getClientIp(req);
  const rl = checkRateLimit(`backup-val:${ip}`, BACKUP_VAL_LIMIT, 60_000);
  const headers = apiSecurityHeaders(requestId, rateLimitHeaders(rl, BACKUP_VAL_LIMIT));

  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Zbyt wiele zapytań. Spróbuj ponownie za minutę.", requestId },
      { status: 429, headers }
    );
  }

  let rawText = "";
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Nie udało się odczytać pliku kopii.", requestId },
      { status: 400, headers }
    );
  }

  const sizeBytes = new TextEncoder().encode(rawText).byteLength;
  if (sizeBytes > MAX_BACKUP_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Plik przekracza limit 5 MB.", requestId },
      { status: 413, headers }
    );
  }

  // Inspect encrypted `.calcupdf` vault envelope without ever touching passwords on the server
  try {
    const maybeObj = JSON.parse(rawText) as Record<string, unknown>;
    if (
      maybeObj &&
      typeof maybeObj === "object" &&
      maybeObj.format === "calcupdf-encrypted-vault" &&
      typeof maybeObj.ciphertext === "string" &&
      typeof maybeObj.iv === "string" &&
      typeof maybeObj.salt === "string"
    ) {
      return NextResponse.json(
        {
          ok: true,
          encrypted: true,
          algorithm: typeof maybeObj.algorithm === "string" ? maybeObj.algorithm : "AES-256-GCM",
          version: typeof maybeObj.version === "number" ? maybeObj.version : 1,
          exportedAt: typeof maybeObj.exportedAt === "string" ? maybeObj.exportedAt : null,
          sizeBytes,
          requestId,
        },
        { status: 200, headers }
      );
    }
  } catch {
    /* fall through to standard validator error */
  }

  const check = parseAndValidateBackupPayload(rawText);
  return NextResponse.json(
    {
      ok: check.ok,
      encrypted: false,
      count: check.count,
      checksumValid: check.checksumValid ?? true,
      schemaVersion: check.schemaVersion ?? 1,
      summary: check.summary ?? null,
      sizeBytes,
      error: check.error,
      keys: Object.keys(check.entries),
      requestId,
    },
    { status: check.ok ? 200 : 400, headers }
  );
}
