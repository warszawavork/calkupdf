"use client";

import React from "react";
import { Lang } from "@/lib/i18n";

interface FoxMascotProps {
  lang: Lang;
}

/**
 * Compact horizontal brand showcase featuring the CalcuPDF 3D Origami-PDF Fox
 * as the signature advertising mascot — zero wasted vertical space.
 */
export function FoxMascot({ lang }: FoxMascotProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 px-5 py-4 sm:px-7 sm:py-5 text-white shadow-lg ring-1 ring-inset ring-white/10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-8 top-1/2 -translate-y-1/2 h-36 w-36 rounded-full bg-amber-500/25 blur-2xl"
      />

      <div className="relative flex flex-col sm:flex-row items-center justify-between gap-5">
        <div className="flex items-center gap-4 sm:gap-5">
          {/* Compact 3D Fox Signature Logo */}
          <div className="animate-fox-float relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-2xl border border-amber-400/40 bg-white shadow-lg ring-2 ring-amber-500/20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/fox-logo-3d.jpg?v=3"
              alt="Maskotka 3D Lisek-Origami CalcuPDF"
              width={96}
              height={96}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
              CalcuPDF Mascot
            </div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
              {lang === "pl"
                ? "Poznaj naszego Liska-Origami — Twój sprytny skrót do PDF A4"
                : "Meet our Origami Fox — your smart shortcut to A4 PDFs"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              {lang === "pl"
                ? "Składa oferty, faktury VAT, listy CMR i kalkulacje budowlane w 60 sekund — 100% lokalnie."
                : "Folds quotes, VAT invoices, CMR notes, and calculators in 60 seconds — 100% locally."}
            </p>
          </div>
        </div>

        <div className="hidden lg:flex shrink-0 flex-col items-end gap-1 text-right">
          <span className="text-xs font-extrabold tracking-tight text-amber-400">
            calcupdf.com
          </span>
          <span className="text-[11px] text-slate-400">
            12 narzędzi · PDF &amp; JPG · 0 zł
          </span>
        </div>
      </div>
    </div>
  );
}
