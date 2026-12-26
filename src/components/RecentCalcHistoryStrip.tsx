"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Calculator, Clock, Trash2 } from "lucide-react";
import {
  CALC_HISTORY_EVENT,
  CalcHistoryEntry,
  CalculatorKind,
  loadCalcHistory,
  removeCalcHistoryEntry,
} from "@/lib/calcHistory";
import type { Lang } from "@/lib/i18n";

export const CALCULATOR_ROUTE_META: Record<
  CalculatorKind,
  { href: string; labelPl: string; labelEn: string; accentClass: string }
> = {
  margin: {
    href: "/kalkulator-marzy-vat",
    labelPl: "Marża i VAT",
    labelEn: "Margin & VAT",
    accentClass: "bg-[#FDF1E5] text-[#A94D0E] border-[#E98636]/30",
  },
  tiles: {
    href: "/kalkulator-plytek",
    labelPl: "Płytki 3D",
    labelEn: "3D Tiles",
    accentClass: "bg-[#DCE8E6] text-[#1F4E4A] border-[#1F4E4A]/25",
  },
  paint: {
    href: "/kalkulator-farby",
    labelPl: "Farba i Grunt",
    labelEn: "Paint & Primer",
    accentClass: "bg-[#FDF1E5] text-[#A94D0E] border-[#E98636]/30",
  },
  flooring: {
    href: "/kalkulator-paneli",
    labelPl: "Panele i Deski",
    labelEn: "Flooring",
    accentClass: "bg-[#EFEBE3] text-[#20252B] border-[#20252B]/15",
  },
  transport: {
    href: "/kalkulator-transportu",
    labelPl: "Transport i LDM",
    labelEn: "Transport & LDM",
    accentClass: "bg-[#DCE8E6] text-[#1F4E4A] border-[#1F4E4A]/25",
  },
  fuel: {
    href: "/kalkulator-spalania",
    labelPl: "Spalanie i EV",
    labelEn: "Fuel & EV",
    accentClass: "bg-[#FDF1E5] text-[#A94D0E] border-[#E98636]/30",
  },
  house: {
    href: "/kalkulator-budowy-domu",
    labelPl: "Budowa Domu",
    labelEn: "House Build",
    accentClass: "bg-[#EFEBE3] text-[#20252B] border-[#20252B]/15",
  },
  salary: {
    href: "/kalkulator-wynagrodzen",
    labelPl: "Wynagrodzenia",
    labelEn: "Salary PL",
    accentClass: "bg-[#DCE8E6] text-[#1F4E4A] border-[#1F4E4A]/25",
  },
  b2b: {
    href: "/kalkulator-stawki-godzinowej",
    labelPl: "Stawka B2B",
    labelEn: "B2B Rate",
    accentClass: "bg-[#FDF1E5] text-[#A94D0E] border-[#E98636]/30",
  },
};

const QUICK_CALC_SHORTCUTS: CalculatorKind[] = ["margin", "tiles", "fuel", "salary"];

interface RecentCalcHistoryStripProps {
  lang: Lang;
}

export function RecentCalcHistoryStrip({ lang }: RecentCalcHistoryStripProps) {
  const pl = lang === "pl";
  const [entries, setEntries] = useState<CalcHistoryEntry[]>([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const sync = () => setEntries(loadCalcHistory());
    const timer = window.setTimeout(sync, 0);
    window.addEventListener(CALC_HISTORY_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(CALC_HISTORY_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const visibleEntries = showAll ? entries : entries.slice(0, 6);

  const handleDelete = (id: string) => {
    removeCalcHistoryEntry(id);
    setEntries(loadCalcHistory());
  };

  return (
    <div className="border-b border-[#20252B]/8 dark:border-white/[0.07] bg-white/80 dark:bg-[#111621] px-5 py-3.5 sm:px-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FDF1E5] border border-[#E98636]/30 text-[#A94D0E]">
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-[13px] font-extrabold tracking-tight text-[#20252B] dark:text-white">
              {pl
                ? `Ostatnie kalkulacje (wszystkie 9 kalkulatorów${entries.length > 0 ? ` · ${entries.length}` : ""})`
                : `Recent calculations (all 9 calculators${entries.length > 0 ? ` · ${entries.length}` : ""})`}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {entries.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="rounded-lg border border-[#20252B]/12 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
            >
              {showAll
                ? pl
                  ? "Pokaż mniej"
                  : "Show less"
                : pl
                  ? `Pokaż wszystkie (${entries.length})`
                  : `Show all (${entries.length})`}
            </button>
          )}
          <Link
            href="/kalkulatory"
            className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-[#A94D0E] hover:text-[#20252B] transition-colors whitespace-nowrap"
          >
            <span>{pl ? "Wszystkie 9 kalkulatorów" : "All 9 calculators"}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-dashed border-[#20252B]/14 bg-[#FAF8F4]/75 px-3.5 py-2.5">
          <p className="text-[11.5px] text-[#4E5866]">
            {pl
              ? "Zapisz wynik w dowolnym z 9 kalkulatorów, a pojawi się tutaj do szybkiego powrotu i porównania:"
              : "Save a run in any of the 9 calculators and it will appear here for 1-click reopening:"}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_CALC_SHORTCUTS.map((kind) => {
              const meta = CALCULATOR_ROUTE_META[kind];
              return (
                <Link
                  key={kind}
                  href={meta.href}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] hover:text-[#A94D0E] transition-colors"
                >
                  <span>{pl ? meta.labelPl : meta.labelEn}</span>
                  <ArrowUpRight className="h-3 w-3 opacity-60" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {visibleEntries.map((entry) => {
            const meta = CALCULATOR_ROUTE_META[entry.calculator] ?? CALCULATOR_ROUTE_META.margin;
            const dateLabel = new Date(entry.createdAt).toLocaleDateString(
              pl ? "pl-PL" : "en-GB",
              { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }
            );
            return (
              <div
                key={entry.id}
                className="group flex flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/70 p-3 transition-all hover:border-[#E98636]/75 hover:bg-white hover:shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${meta.accentClass}`}
                  >
                    {pl ? meta.labelPl : meta.labelEn}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#6B7482] tabular-nums">
                      <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                      {dateLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(entry.id)}
                      aria-label={pl ? `Usuń kalkulację ${entry.title}` : `Remove ${entry.title}`}
                      title={pl ? "Usuń z historii" : "Delete from history"}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#6B7482] hover:bg-[#FEF3F2] hover:text-[#B42318] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <Link
                  href={meta.href}
                  className="mt-2 flex items-end justify-between gap-2 group/link"
                >
                  <div className="min-w-0">
                    <p
                      className="truncate text-xs font-extrabold text-[#20252B] group-hover/link:text-[#A94D0E] transition-colors"
                      title={entry.title}
                    >
                      {entry.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#4E5866]">
                      {entry.primaryLabel}:{" "}
                      <strong className="font-extrabold text-[#1F4E4A] tabular-nums">
                        {entry.primaryValue}
                      </strong>
                    </p>
                  </div>
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#20252B]/10 bg-white text-[#20252B] transition-colors group-hover/link:border-[#E98636] group-hover/link:bg-[#E98636] group-hover/link:text-[#20252B]">
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
