"use client";

import React, { useEffect, useState } from "react";
import { ArrowRightLeft, Check } from "lucide-react";
import { Lang } from "@/lib/i18n";
import { clientApiCache } from "@/lib/clientApiCache";

interface RateRow {
  currency: "EUR" | "USD" | "CHF";
  rate: number;
  effectiveDate: string;
}

const NBP_BATCH_KEY = "nbp:batch:EUR,USD,CHF";
const NBP_CLIENT_TTL_MS = 10 * 60 * 1000;

/**
 * Quiet, unboxed live NBP Table A exchange rate strip backed by a single batched
 * `/api/nbp?batch=EUR,USD,CHF` call (1 HTTP request instead of 3) with client TTL deduplication.
 * Click any currency rate to copy it to the clipboard.
 */
export function LiveNbpTicker({ lang }: { lang: Lang }) {
  const [rates, setRates] = useState<RateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const pl = lang === "pl";

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const valid = await clientApiCache.fetchDeduplicated<RateRow[]>(
          NBP_BATCH_KEY,
          NBP_CLIENT_TTL_MS,
          async () => {
            const res = await fetch("/api/nbp?batch=EUR,USD,CHF");
            if (!res.ok) throw new Error("nbp_fetch_failed");
            const json = (await res.json()) as { rates?: RateRow[] };
            return Array.isArray(json.rates)
              ? json.rates.filter(
                  (r) =>
                    r &&
                    typeof r.rate === "number" &&
                    typeof r.effectiveDate === "string"
                )
              : [];
          }
        );
        if (!active) return;
        if (valid.length > 0) setRates(valid);
      } catch {
        /* silently hide ticker if offline */
      } finally {
        if (active) setLoading(false);
      }
    };
    const timer = window.setTimeout(load, 80);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const handleCopy = async (row: RateRow) => {
    const formatted = row.rate.toFixed(4).replace(".", pl ? "," : ".");
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedCode(row.currency);
      window.setTimeout(() => setCopiedCode(null), 1600);
    } catch {
      /* ignore clipboard error */
    }
  };

  if (loading) {
    return (
      <div
        aria-hidden="true"
        className="mt-4 flex items-center justify-center gap-3 lg:justify-start"
      >
        <span className="h-4 w-28 rounded bg-slate-200/70 dark:bg-white/[0.06] animate-pulse" />
        <span className="h-4 w-20 rounded bg-slate-200/60 dark:bg-white/[0.05] animate-pulse" />
        <span className="h-4 w-20 rounded bg-slate-200/60 dark:bg-white/[0.05] animate-pulse" />
      </div>
    );
  }

  if (rates.length === 0) return null;

  return (
    <div
      aria-label={pl ? "Aktualne średnie kursy walut NBP" : "Live NBP reference exchange rates"}
      className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-[#9CA6B8] lg:justify-start"
    >
      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-[#DFB36B]">
        <ArrowRightLeft className="h-3 w-3 text-amber-700 dark:text-[#E4AB52]" />
        NBP ({rates[0].effectiveDate}):
      </span>
      {rates.map((r, idx) => (
        <React.Fragment key={r.currency}>
          {idx > 0 && (
            <span aria-hidden="true" className="text-slate-300 dark:text-white/20">
              ·
            </span>
          )}
          <button
            type="button"
            onClick={() => handleCopy(r)}
            title={
              pl
                ? `Kliknij, aby skopiować kurs ${r.currency}`
                : `Click to copy ${r.currency} rate`
            }
            className="inline-flex items-center gap-1 rounded px-1 py-0.5 tabular-nums transition-colors hover:bg-slate-100 dark:hover:bg-white/[0.07] cursor-pointer"
          >
            <strong className="font-semibold text-slate-900 dark:text-[#F4F5F7]">
              {r.currency}
            </strong>{" "}
            <span className="font-mono text-slate-700 dark:text-[#C5CCD8]">
              {r.rate.toFixed(4).replace(".", pl ? "," : ".")} zł
            </span>
            {copiedCode === r.currency && (
              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            )}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
}
