import { NextResponse } from "next/server";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  logApiEvent,
  methodNotAllowedResponse,
  rateLimitHeaders,
  readStreamBoundedResponseJson,
} from "@/lib/apiSecurity";
import { normalizeNbpDate } from "@/lib/nbp";
import { identifyPolishBank } from "@/lib/polishBanks";
import { vatServerCache } from "@/lib/serverCache";
import { fetchWithTimeout } from "@/lib/cloudflareFetch";
import {
  cleanNipForMf,
  cleanNrbForMf,
  sanitizeMfWhiteListResponse,
} from "@/lib/vatCheck";

const VAT_RATE_LIMIT = 25;
const VAT_CACHE_TTL_MS = 15 * 60_000; // 15 minutes per (nip, account, date)
const MAX_MF_RESPONSE_BYTES = 128 * 1024;
const ALLOWED_METHODS = ["GET", "HEAD"] as const;

/**
 * Verifies Polish VAT taxpayer status and optional bank account (NRB) against
 * the official Ministry of Finance White List API (`wykazpodatnikowvat.mf.gov.pl`).
 * Supports optional historical `date=YYYY-MM-DD`, server-side 15-min caching, and Polish bank detection.
 */
export async function GET(req: Request) {
  const requestId = createRequestId();
  const ip = getTrustedCloudflareIp(req);
  const rl = checkRateLimit(`vat:${ip}`, VAT_RATE_LIMIT, 60_000);
  const headers = apiSecurityHeaders(requestId, rateLimitHeaders(rl, VAT_RATE_LIMIT));

  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Zbyt wiele zapytań. Odczekaj minutę i spróbuj ponownie.", requestId },
      { status: 429, headers }
    );
  }

  const { searchParams } = new URL(req.url);
  const rawNip = (searchParams.get("nip") || "").slice(0, 64);
  const rawAccount = (searchParams.get("account") || "").slice(0, 64);
  const rawDate = searchParams.get("date");

  const parsedDate = normalizeNbpDate(rawDate);
  if (parsedDate === "INVALID") {
    return NextResponse.json(
      { error: "Nieprawidłowy format daty weryfikacji (użyj RRRR-MM-DD).", requestId },
      { status: 400, headers }
    );
  }
  const checkDate = parsedDate || new Date().toISOString().slice(0, 10);

  const nip = rawNip ? cleanNipForMf(rawNip) : null;
  const account = rawAccount ? cleanNrbForMf(rawAccount) : null;

  if (!nip && !account) {
    return NextResponse.json(
      {
        error:
          "Podaj poprawny 10-cyfrowy polski NIP lub 26-cyfrowy numer rachunku bankowego (NRB).",
        requestId,
      },
      { status: 400, headers }
    );
  }

  const cacheKey = `${nip || ""}:${account || ""}:${checkDate}`;
  const cached = vatServerCache.get(cacheKey) as Record<string, unknown> | undefined;
  if (cached) {
    return NextResponse.json(
      { ...cached, requestId },
      { status: 200, headers: { ...headers, "X-Cache": "HIT" } }
    );
  }

  const url =
    nip && account
      ? `https://wykazpodatnikowvat.mf.gov.pl/api/check/nip/${nip}/bank-account/${account}?date=${checkDate}`
      : nip
        ? `https://wykazpodatnikowvat.mf.gov.pl/api/search/nip/${nip}?date=${checkDate}`
        : `https://wykazpodatnikowvat.mf.gov.pl/api/search/bank-account/${account}?date=${checkDate}`;

  try {
    const res = await fetchWithTimeout(url, {
      headers: { Accept: "application/json" },
      timeoutMs: 8000,
    });

    if (res.status === 404 || res.status === 400) {
      await res.body?.cancel().catch(() => {});
      return NextResponse.json(
        {
          ok: false,
          error: "Nie znaleziono podmiotu na Białej Liście VAT dla podanych danych.",
          checkedDate: checkDate,
          requestId,
        },
        { status: 404, headers }
      );
    }

    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      logApiEvent("warn", "/api/vat-check", requestId, "MF API non-OK", { status: res.status });
      return NextResponse.json(
        { error: "Wykaz Podatników VAT (MF) jest chwilowo niedostępny.", requestId },
        { status: 502, headers }
      );
    }

    const bounded = await readStreamBoundedResponseJson(res, MAX_MF_RESPONSE_BYTES);
    if (!bounded.ok) {
      logApiEvent("warn", "/api/vat-check", requestId, "MF API response rejected");
      return NextResponse.json(
        { error: "Wykaz Podatników VAT (MF) zwrócił nieprawidłową odpowiedź.", requestId },
        { status: 502, headers }
      );
    }
    const json = bounded.data;
    const bankInfo = account ? identifyPolishBank(account) : null;

    if (nip && account) {
      const resultObj = (json as { result?: { accountAssigned?: string; requestId?: string } })
        ?.result;
      const body = {
        ok: true,
        mode: "check-pair",
        nip,
        account,
        bankName: bankInfo?.name || null,
        accountAssigned: resultObj?.accountAssigned ?? "NIE",
        checkedDate: checkDate,
        requestIdMf: resultObj?.requestId ?? "",
      };
      vatServerCache.set(cacheKey, body, VAT_CACHE_TTL_MS);
      return NextResponse.json(
        { ...body, requestId },
        { status: 200, headers: { ...headers, "X-Cache": "MISS" } }
      );
    }

    if (!nip && account) {
      const firstSubject = (
        json as { result?: { subjects?: unknown[]; requestId?: string } }
      )?.result?.subjects?.[0];
      const wrapped = {
        result: {
          subject: firstSubject,
          requestId: (json as { result?: { requestId?: string } })?.result?.requestId,
        },
      };
      const normalized = sanitizeMfWhiteListResponse(wrapped, checkDate, account);
      if (!normalized) {
        return NextResponse.json(
          { ok: false, error: "Brak podmiotu przypisanego do tego rachunku.", requestId },
          { status: 404, headers }
        );
      }
      const enriched = { ...normalized, bankName: bankInfo?.name || null };
      vatServerCache.set(cacheKey, enriched, VAT_CACHE_TTL_MS);
      return NextResponse.json(
        { ...enriched, requestId },
        { status: 200, headers: { ...headers, "X-Cache": "MISS" } }
      );
    }

    const normalized = sanitizeMfWhiteListResponse(json, checkDate, account);
    if (!normalized) {
      return NextResponse.json(
        { ok: false, error: "Nie znaleziono danych podmiotu w odpowiedzi MF.", requestId },
        { status: 404, headers }
      );
    }

    const firstAccountBank =
      normalized.accountNumbers.length > 0
        ? identifyPolishBank(normalized.accountNumbers[0])?.shortName || null
        : null;
    const enriched = { ...normalized, primaryBankName: firstAccountBank };
    vatServerCache.set(cacheKey, enriched, VAT_CACHE_TTL_MS);
    return NextResponse.json(
      { ...enriched, requestId },
      { status: 200, headers: { ...headers, "X-Cache": "MISS" } }
    );
  } catch {
    logApiEvent("error", "/api/vat-check", requestId, "MF API timeout or failure");
    return NextResponse.json(
      { error: "Nie udało się połączyć z Białą Listą VAT Ministerstwa Finansów.", requestId },
      { status: 504, headers }
    );
  }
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
