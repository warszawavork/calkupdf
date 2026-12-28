"use client";

import React, { useEffect, useState } from "react";
import { ArrowRightLeft, Check } from "lucide-react";
import { Lang } from "@/lib/i18n";
import { clientApiCache } from "@/lib/clientApiCache";
import { getMsUntilNextWarsaw9Am, getWarsawDaily9AmSlotKey } from "@/lib/nbpSchedule";

interface RateRow {
  currency: "EUR" | "USD" | "CHF" | "GBP";
  rate: number;
  effectiveDate: string;
}

const NBP_BATCH_KEY = "nbp:batch:EUR,USD,CHF,GBP";
const NBP_CLIENT_TTL_MS = 10 * 60 * 1000;

/**
 * Clean, structured executive NBP Table A exchange rate strip backed by a single batched
 * `/api/nbp?batch=EUR,USD,CHF,GBP` call with client TTL deduplication.
 * Click any currency cell to copy its official rate straight to the clipboard.
 */
export function LiveNbpTicker({ lang }: { lang: Lang }) {
  const [rates, setRates] = useState<RateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const pl = lang === "pl";

  useEffect(() => {
    let active = true;
    let nextSyncTimer: number | null = null;

    const load = async (forceRefresh = false) => {
      try {
        const slotKey = getWarsawDaily9AmSlotKey();
        const cacheKey = `${NBP_BATCH_KEY}:${slotKey}`;
        const valid = await clientApiCache.fetchDeduplicated<RateRow[]>(
          cacheKey,
          forceRefresh ? 0 : NBP_CLIENT_TTL_MS,
          async () => {
            const res = await fetch("/api/nbp?batch=EUR,USD,CHF,GBP", {
              cache: forceRefresh ? "no-store" : "default",
            });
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
        if (valid.length > 0) {
          setRates(valid);
        }
      } catch {
        /* silently hide ticker if offline */
      } finally {
        if (active) setLoading(false);
      }
    };

    const scheduleDaily9AmSync = () => {
      const waitMs = getMsUntilNextWarsaw9Am();
      nextSyncTimer = window.setTimeout(() => {
        if (!active) return;
        void load(true).finally(() => {
          if (active) scheduleDaily9AmSync();
        });
      }, waitMs);
    };

    const timer = window.setTimeout(() => {
      void load(false);
      scheduleDaily9AmSync();
    }, 80);

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (nextSyncTimer !== null) window.clearTimeout(nextSyncTimer);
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
        className="mt-5 w-full max-w-[492px] mx-auto lg:mx-0 overflow-hidden rounded-2xl border border-[#20252B]/10 bg-white"
      >
        <div className="flex items-center justify-between border-b border-[#20252B]/8 bg-[#FAF8F4] px-3.5 py-2">
          <span className="h-3.5 w-36 rounded bg-[#EFEBE3] animate-pulse motion-reduce:animate-none" />
          <span className="h-3 w-24 rounded bg-[#EFEBE3]/80 animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-[#20252B]/8">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="px-3 py-2.5 space-y-1.5">
              <span className="block h-3 w-8 rounded bg-[#EFEBE3] animate-pulse motion-reduce:animate-none" />
              <span className="block h-4 w-16 rounded bg-[#EFEBE3] animate-pulse motion-reduce:animate-none" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (rates.length === 0) return null;

  return (
    <div
      aria-label={pl ? "Aktualne średnie kursy walut NBP" : "Live NBP reference exchange rates"}
      className="mt-5 w-full max-w-[492px] mx-auto lg:mx-0 overflow-hidden rounded-2xl border border-[#20252B]/10 bg-white text-left shadow-[0_1px_2px_rgba(32,37,43,0.03),0_10px_24px_-20px_rgba(32,37,43,0.16)]"
    >
      {/* Quiet hairline metadata header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#20252B]/8 bg-[#FAF8F4] px-3.5 py-2">
        <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold text-[#4E5866]">
          <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
          <span className="font-bold text-[#20252B] whitespace-nowrap">
            {pl ? "Kursy NBP" : "NBP Table A"}
          </span>
          <span className="text-[#20252B]/25" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] text-[#626C7A] tabular-nums truncate">
            {rates[0].effectiveDate}
          </span>
        </div>

        <span
          role="status"
          aria-live="polite"
          className={`text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
            copiedCode ? "text-[#1F4E4A] font-bold" : "text-[#626C7A]"
          }`}
        >
          {copiedCode
            ? pl
              ? `Skopiowano ${copiedCode}`
              : `Copied ${copiedCode}`
            : pl
              ? "Kliknij kurs, aby skopiować"
              : "Click rate to copy"}
        </span>
      </div>

      {/* Aligned 4-column tabular FX grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-[#20252B]/8">
        {rates.map((r) => {
          const isCopied = copiedCode === r.currency;
          return (
            <button
              key={r.currency}
              type="button"
              onClick={() => handleCopy(r)}
              title={
                pl
                  ? `Kliknij, aby skopiować średni kurs ${r.currency} NBP`
                  : `Click to copy official NBP ${r.currency} rate`
              }
              className={`group flex flex-col justify-center px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                isCopied
                  ? "bg-[#DCE8E6]/65"
                  : "bg-white hover:bg-[#FAF8F4]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10.5px] font-bold tracking-wider text-[#A94D0E]">
                  1 {r.currency}
                </span>
                {isCopied && <Check className="h-3 w-3 text-[#1F4E4A] shrink-0" aria-hidden="true" />}
              </div>
              <span className="mt-0.5 font-mono text-[13px] font-bold tracking-tight text-[#20252B] tabular-nums whitespace-nowrap">
                {r.rate.toFixed(4).replace(".", pl ? "," : ".")}{" "}
                <span className="font-sans text-[11px] font-semibold text-[#626C7A]">
                  {pl ? "zł" : "PLN"}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
