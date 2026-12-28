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
import {
  buildNbpApiUrl,
  NbpCurrency,
  NbpRateResult,
  normalizeNbpCurrency,
  normalizeNbpDate,
  parseNbpBatchCurrencies,
  parseNbpResponse,
  stepBackCalendarDate,
} from "@/lib/nbp";
import { nbpServerCache } from "@/lib/serverCache";
import { fetchWithTimeout } from "@/lib/cloudflareFetch";
import { getMsUntilNextWarsaw9Am, getWarsawDaily9AmSlotKey } from "@/lib/nbpSchedule";

const NBP_CACHE_TTL_MS = 60 * 60_000; // 1 hour for latest rates
const NBP_HISTORICAL_TTL_MS = 24 * 60 * 60_000; // 24 hours for historical tables
const RATE_LIMIT = 45;
const MAX_NBP_RESPONSE_BYTES = 32 * 1024;
const ALLOWED_METHODS = ["GET", "HEAD"] as const;

async function fetchSingleRate(
  currency: NbpCurrency,
  date: string | null,
  allowFallback: boolean
): Promise<
  | { ok: true; data: NbpRateResult; hit: boolean }
  | { ok: false; status: number; error: string }
> {
  const dailySlot = date ? null : getWarsawDaily9AmSlotKey();
  const cacheKey = `${currency}:${date || `latest:${dailySlot}`}:${allowFallback ? "fb" : "exact"}`;
  const cached = nbpServerCache.get(cacheKey) as NbpRateResult | undefined;
  if (cached) {
    return { ok: true, data: cached, hit: true };
  }

  const maxSteps = date && allowFallback ? 5 : 0;
  let lastStatus = 502;

  for (let step = 0; step <= maxSteps; step++) {
    const probeDate = date ? (step === 0 ? date : stepBackCalendarDate(date, step)) : null;
    if (probeDate && probeDate < "2002-01-02") break;

    const upstreamUrl = buildNbpApiUrl(currency, probeDate);
    try {
      const res = await fetchWithTimeout(upstreamUrl, {
        headers: { Accept: "application/json" },
        next: { revalidate: 3600 },
        timeoutMs: 7000,
      });

      if (res.status === 404) {
        lastStatus = 404;
        await res.body?.cancel().catch(() => {});
        continue;
      }

      if (!res.ok) {
        lastStatus = res.status;
        await res.body?.cancel().catch(() => {});
        return { ok: false, status: 502, error: "API NBP jest chwilowo niedostępne." };
      }

      const bounded = await readStreamBoundedResponseJson(res, MAX_NBP_RESPONSE_BYTES);
      if (!bounded.ok) {
        return { ok: false, status: 502, error: "Nie udało się odczytać kursu z odpowiedzi NBP." };
      }
      const parsed = parseNbpResponse(currency, bounded.data);
      if (!parsed) {
        return { ok: false, status: 502, error: "Nie udało się odczytać kursu z odpowiedzi NBP." };
      }

      const enriched: NbpRateResult = {
        ...parsed,
        ...(date ? { requestedDate: date, fallbackUsed: step > 0 } : {}),
      };
      nbpServerCache.set(
        cacheKey,
        enriched,
        date
          ? NBP_HISTORICAL_TTL_MS
          : Math.min(NBP_CACHE_TTL_MS, getMsUntilNextWarsaw9Am())
      );
      return { ok: true, data: enriched, hit: false };
    } catch {
      return {
        ok: false,
        status: 504,
        error: "Nie udało się połączyć z API NBP. Spróbuj ponownie później.",
      };
    }
  }

  if (lastStatus === 404) {
    return {
      ok: false,
      status: 404,
      error:
        "Brak tabeli NBP dla wybranego dnia (np. weekend lub święto). Wybierz poprzedni dzień roboczy.",
    };
  }
  return { ok: false, status: 502, error: "API NBP jest chwilowo niedostępne." };
}

/**
 * Proxies official National Bank of Poland (NBP) Table A exchange rates (`api.nbp.pl`).
 * Supports:
 * - Single lookup: `/api/nbp?currency=EUR&date=2026-12-19&fallback=1`
 * - Multi-currency batch lookup: `/api/nbp?batch=EUR,USD,CHF`
 * Backed by bounded server-side TTL cache and strict currency/date allowlisting.
 */
export async function GET(req: Request) {
  const requestId = createRequestId();
  const ip = getTrustedCloudflareIp(req);
  const rl = checkRateLimit(`nbp:${ip}`, RATE_LIMIT, 60_000);
  const rlHeaders = rateLimitHeaders(rl, RATE_LIMIT);
  const errorHeaders = apiSecurityHeaders(requestId, rlHeaders);

  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Zbyt wiele zapytań o kurs NBP. Spróbuj ponownie za minutę.", requestId },
      { status: 429, headers: errorHeaders }
    );
  }

  const { searchParams } = new URL(req.url);
  const batchParam = searchParams.get("batch");
  const date = normalizeNbpDate(searchParams.get("date"));
  const allowFallback = searchParams.get("fallback") === "1" || searchParams.get("fallback") === "true";

  if (date === "INVALID") {
    return NextResponse.json(
      { error: "Nieprawidłowy format daty (użyj RRRR-MM-DD).", requestId },
      { status: 400, headers: errorHeaders }
    );
  }

  // Batch mode: fetch up to 4 allowlisted currencies in 1 client HTTP request
  if (batchParam) {
    const currencies = parseNbpBatchCurrencies(batchParam);
    if (currencies.length === 0) {
      return NextResponse.json(
        { error: "Nieobsługiwana waluta w batch. Dozwolone: EUR, USD, GBP, CHF.", requestId },
        { status: 400, headers: errorHeaders }
      );
    }

    const settled = await Promise.all(
      currencies.map((cur) => fetchSingleRate(cur, date, allowFallback))
    );
    const rates: NbpRateResult[] = [];
    let allHit = true;
    for (const item of settled) {
      if (item.ok) {
        rates.push(item.data);
        if (!item.hit) allHit = false;
      }
    }

    if (rates.length === 0) {
      logApiEvent("warn", "/api/nbp", requestId, "Batch lookup returned 0 rates");
      return NextResponse.json(
        { error: "API NBP jest chwilowo niedostępne.", requestId },
        { status: 502, headers: errorHeaders }
      );
    }

    return NextResponse.json(
      {
        rates,
        effectiveDate: rates[0].effectiveDate,
        requestId,
      },
      {
        status: 200,
        headers: {
          "X-Request-Id": requestId,
          "X-Content-Type-Options": "nosniff",
          "X-Cache": allHit ? "HIT" : "MISS",
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
          ...rlHeaders,
        },
      }
    );
  }

  const currency = normalizeNbpCurrency(searchParams.get("currency"));
  if (!currency) {
    return NextResponse.json(
      { error: "Nieobsługiwana waluta. Dozwolone: EUR, USD, GBP, CHF.", requestId },
      { status: 400, headers: errorHeaders }
    );
  }

  const outcome = await fetchSingleRate(currency, date, allowFallback);
  if (!outcome.ok) {
    logApiEvent("warn", "/api/nbp", requestId, "Single NBP lookup failed", {
      status: outcome.status,
      currency,
    });
    return NextResponse.json(
      { error: outcome.error, requestId },
      { status: outcome.status, headers: errorHeaders }
    );
  }

  return NextResponse.json(
    { ...outcome.data, requestId },
    {
      status: 200,
      headers: {
        "X-Request-Id": requestId,
        "X-Content-Type-Options": "nosniff",
        "X-Cache": outcome.hit ? "HIT" : "MISS",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
        ...rlHeaders,
      },
    }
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
