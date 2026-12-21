"use client";

import React, { useEffect, useState } from "react";
import { ArrowRightLeft, Check } from "lucide-react";
import { Lang } from "@/lib/i18n";
import { clientApiCache } from "@/lib/clientApiCache";

interface RateRow {
  currency: "EUR" | "USD" | "CHF" | "GBP";
  rate: number;
  effectiveDate: string;
}

const NBP_BATCH_KEY = "nbp:batch:EUR,USD,CHF,GBP";
const NBP_CLIENT_TTL_MS = 10 * 60 * 1000;

/**
 * High-contrast, executive live NBP Table A exchange rate bar backed by a single batched
 * `/api/nbp?batch=EUR,USD,CHF,GBP` call with client TTL deduplication.
 * Click any currency chip to copy its official rate straight to the clipboard.
 */
export function LiveNbpTicker({ lang }: { lang: Lang }) {
  const [rates, setRates] = useState<RateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [checkedTime, setCheckedTime] = useState<string>("");
  const pl = lang === "pl";

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const valid = await clientApiCache.fetchDeduplicated<RateRow[]>(
          NBP_BATCH_KEY,
          NBP_CLIENT_TTL_MS,
          async () => {
            const res = await fetch("/api/nbp?batch=EUR,USD,CHF,GBP");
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
          const now = new Date();
          const hh = String(now.getHours()).padStart(2, "0");
          const mm = String(now.getMinutes()).padStart(2, "0");
          setCheckedTime(`${hh}:${mm}`);
        }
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
        className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-200/80 bg-white/90 px-3.5 py-2.5 shadow-xs lg:justify-start"
      >
        <span className="h-5 w-24 rounded-lg bg-slate-200/80 animate-pulse" />
        <span className="h-6 w-24 rounded-lg bg-amber-100/70 animate-pulse" />
        <span className="h-6 w-24 rounded-lg bg-amber-100/70 animate-pulse" />
        <span className="h-6 w-24 rounded-lg bg-amber-100/70 animate-pulse" />
      </div>
    );
  }

  if (rates.length === 0) return null;

  return (
    <div
      aria-label={pl ? "Aktualne średnie kursy walut NBP" : "Live NBP reference exchange rates"}
      className="mt-5 inline-flex max-w-full flex-col gap-2 rounded-2xl border border-amber-300/85 bg-gradient-to-r from-white via-[#FFFDF8] to-amber-50/60 px-3.5 py-2.5 text-left shadow-[0_10px_26px_-18px_rgba(180,83,9,0.28)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-950 text-amber-400">
            <ArrowRightLeft className="h-3 w-3" />
          </span>
          <span>{pl ? "Kursy walut NBP" : "NBP FX Rates"}</span>
          <span className="rounded-md bg-amber-100/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-900 tabular-nums">
            {rates[0].effectiveDate}
            {checkedTime ? ` · ${checkedTime}` : ""}
          </span>
        </span>
        <span className="text-[10.5px] font-medium text-slate-500">
          {pl ? "Kliknij kurs, aby skopiować" : "Click rate to copy"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
        {rates.map((r) => {
          const isCopied = copiedCode === r.currency;
          return (
            <button
              key={r.currency}
              type="button"
              onClick={() => handleCopy(r)}
              title={
                pl
                  ? `Kliknij, aby skopiować kurs ${r.currency}`
                  : `Click to copy ${r.currency} rate`
              }
              className={`inline-flex items-center justify-center sm:justify-start gap-1.5 rounded-xl border px-2.5 py-1.5 sm:py-1 text-xs tabular-nums transition-all cursor-pointer ${
                isCopied
                  ? "border-emerald-400 bg-emerald-50 text-emerald-900 shadow-2xs"
                  : "border-slate-200/90 bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-amber-400 hover:bg-amber-50/70"
              }`}
            >
              <strong className="font-extrabold text-amber-700">{r.currency}</strong>
              <span className="font-mono font-bold text-slate-950">
                {r.rate.toFixed(4).replace(".", pl ? "," : ".")} zł
              </span>
              {isCopied && <Check className="h-3.5 w-3.5 text-emerald-600" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
