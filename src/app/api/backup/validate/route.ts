import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  methodNotAllowedResponse,
  rateLimitHeaders,
  readStreamBoundedText,
} from "@/lib/apiSecurity";
import { DANGEROUS_PROTO_KEYS } from "@/lib/backupSecurity";
import { MAX_BACKUP_BYTES, parseAndValidateBackupPayload } from "@/lib/workspaceBackup";

const BACKUP_VAL_LIMIT = 20;
const MAX_ENCRYPTED_ENVELOPE_BYTES = 8 * 1024 * 1024;
const ALLOWED_METHODS = ["POST"] as const;

function hasOwnDangerousKey(obj: Record<string, unknown>): boolean {
  for (const key of Object.keys(obj)) {
    if (DANGEROUS_PROTO_KEYS.has(key)) return true;
  }
  return false;
}

export async function POST(req: Request) {
  const requestId = createRequestId();
  const ip = getTrustedCloudflareIp(req);
  const rl = checkRateLimit(`backup-val:${ip}`, BACKUP_VAL_LIMIT, 60_000);
  const headers = apiSecurityHeaders(requestId, rateLimitHeaders(rl, BACKUP_VAL_LIMIT));

  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Zbyt wiele zapytań. Spróbuj ponownie za minutę.", requestId },
      { status: 429, headers }
    );
  }

  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, error: "Wymagany nagłówek Content-Type: application/json.", requestId },
      { status: 415, headers }
    );
  }

  const read = await readStreamBoundedText(req, MAX_ENCRYPTED_ENVELOPE_BYTES);
  if (!read.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          read.status === 413
            ? "Plik przekracza maksymalny dozwolony rozmiar."
            : "Nie udało się odczytać pliku kopii.",
        requestId,
      },
      { status: read.status, headers }
    );
  }

  const rawText = read.text;
  const sizeBytes = read.byteLen;

  // Inspect encrypted `.calcupdf` vault envelope without ever touching passwords on the server
  try {
    const maybeObj = JSON.parse(rawText) as unknown;
    if (maybeObj && typeof maybeObj === "object" && !Array.isArray(maybeObj)) {
      const rec = maybeObj as Record<string, unknown>;
      if (hasOwnDangerousKey(rec)) {
        return NextResponse.json(
          { ok: false, error: "Plik kopii zawiera niedozwoloną strukturę.", requestId },
          { status: 400, headers }
        );
      }
      if (
        rec.format === "calcupdf-encrypted-backup" ||
        rec.format === "calcupdf-encrypted-vault"
      ) {
        return NextResponse.json(
          {
            ok: true,
            encrypted: true,
            algorithm:
              typeof rec.algorithm === "string"
                ? rec.algorithm.slice(0, 32)
                : "AES-GCM",
            version:
              typeof rec.version === "number" && Number.isInteger(rec.version)
                ? rec.version
                : 1,
            exportedAt:
              typeof rec.createdAt === "string"
                ? rec.createdAt.slice(0, 64)
                : typeof rec.exportedAt === "string"
                  ? rec.exportedAt.slice(0, 64)
                  : null,
            sizeBytes,
            requestId,
          },
          { status: 200, headers }
        );
      }
    }
  } catch {
    /* fall through to standard validator error */
  }

  if (sizeBytes > MAX_BACKUP_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Plik przekracza limit 5 MB.", requestId },
      { status: 413, headers }
    );
  }

  const check = parseAndValidateBackupPayload(rawText);
  return NextResponse.json(
    {
      ok: check.ok,
      encrypted: false,
      count: check.count,
      checksumValid: check.checksumValid ?? true,
      schemaVersion: check.schemaVersion ?? 1,
      backupType: check.backupType ?? "PLAINTEXT",
      summary: check.summary ?? null,
      skippedDisallowedKeysCount: check.skippedDisallowedKeysCount ?? 0,
      removedSecretsCount: check.removedSecretsCount ?? 0,
      sizeBytes,
      error: check.error,
      requestId,
    },
    { status: check.ok ? 200 : 400, headers }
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
