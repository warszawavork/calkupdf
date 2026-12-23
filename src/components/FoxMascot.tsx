"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Lang } from "@/lib/i18n";

interface FoxMascotProps {
  lang: Lang;
}

const SHOWCASE_QUIPS_PL = [
  "Po co Ci moje oferty? Stwórz swoje!",
  "Gotowy PDF A4 z logo w 3 minuty.",
  "Twoje dokumenty zostają tylko u Ciebie.",
] as const;

const SHOWCASE_QUIPS_EN = [
  "Why peek at my quotes? Create your own!",
  "Branded A4 PDF ready in 3 minutes.",
  "Your documents stay strictly on your device.",
] as const;

/**
 * Architectural horizontal brand showcase featuring the CalcuPDF 3D Fox
 * with warm studio framing, playful portrait glint/quip, and direct action.
 */
export function FoxMascot({ lang }: FoxMascotProps) {
  const pl = lang === "pl";
  const [glintTick, setGlintTick] = useState(0);
  const [quipIdx, setQuipIdx] = useState<number | null>(null);

  const quips = pl ? SHOWCASE_QUIPS_PL : SHOWCASE_QUIPS_EN;

  const triggerDelight = () => {
    setGlintTick((n) => n + 1);
    setQuipIdx((prev) => (prev === null ? 0 : (prev + 1) % quips.length));
  };

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A0E17] via-[#111827] to-[#1A1612] dark:from-[#111621] dark:via-[#121722] dark:to-[#1B1711] px-6 py-6 sm:px-9 sm:py-8 text-white shadow-[0_28px_64px_-26px_rgba(15,23,42,0.62)] dark:shadow-[0_32px_72px_-26px_rgba(0,0,0,0.92)] ring-1 ring-inset ring-white/12 dark:ring-[#DFA44C]/28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E4AB52]/70 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-12 top-1/2 -translate-y-1/2 h-52 w-52 rounded-full bg-amber-500/18 dark:bg-[#DFA44C]/16 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -bottom-10 h-44 w-44 rounded-full bg-amber-400/10 dark:bg-[#E4AB52]/10 blur-3xl"
      />

      <div className="relative flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4 sm:gap-6">
          {/* Interactive Framed Iconic 3D Fox Portrait (keeps original character 100%) */}
          <button
            type="button"
            onMouseEnter={() => {
              setGlintTick((n) => n + 1);
              if (quipIdx === null) setQuipIdx(0);
            }}
            onMouseLeave={() => setQuipIdx(null)}
            onClick={triggerDelight}
            aria-label={
              pl
                ? "Portret 3D Liska CalcuPDF — kliknij, żeby wywołać komentarz Liska"
                : "3D CalcuPDF Fox portrait — click for a playful comment"
            }
            className="group animate-fox-float relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-2xl border border-amber-300/45 dark:border-[#DFA44C]/55 bg-[#FBF8F1] p-1 shadow-[0_16px_34px_-12px_rgba(223,164,76,0.45)] transition-transform duration-200 hover:scale-105 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <div className="relative h-full w-full overflow-hidden rounded-[12px] bg-[#FBF8F1]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-logo-clickable.webp"
                alt="Logo 3D Lisek CalcuPDF"
                width={96}
                height={96}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover scale-110 transition-transform duration-300 group-hover:scale-115"
              />
              {glintTick > 0 && (
                <span
                  key={`portrait-glint-${glintTick}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-transparent via-white/75 to-transparent animate-glass-glint"
                />
              )}
            </div>
          </button>

          <div className="text-left">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 dark:text-[#E4AB52] mb-1.5">
              <span aria-hidden="true" className="h-px w-4 bg-amber-300/70 dark:bg-[#E4AB52]/70" />
              <span>
                {quipIdx !== null ? quips[quipIdx] : "CalcuPDF Studio"}
              </span>
            </div>
            <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white dark:text-[#F6F5F2] text-balance">
              {pl
                ? "Poznaj naszego Liska — Twój sprytny skrót do dokumentów A4"
                : "Meet our Fox — your smart shortcut to A4 PDFs"}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-300 dark:text-[#A7B1C2] max-w-2xl leading-relaxed">
              {pl
                ? "Składa oferty, faktury VAT (z KSeF XML), listy CMR i wyceny budowlane w 3 minuty — bez zakładania konta, lokalnie na Twoim urządzeniu."
                : "Builds quotes, VAT invoices (with KSeF XML), CMR freight notes, and estimates in 3 minutes — no signup, stored locally on your device."}
            </p>
          </div>
        </div>

        <div className="flex w-full lg:w-auto shrink-0 flex-row lg:flex-col items-center lg:items-end justify-between gap-2.5">
          <Link
            href="/generator-ofert"
            className="premium-cta group inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#EBC580] via-[#DFA44C] to-[#C98930] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-[#090B0F] shadow-[0_14px_30px_-10px_rgba(223,164,76,0.55)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 whitespace-nowrap"
          >
            <span>{pl ? "Stwórz pierwszą ofertę" : "Create first quote"}</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300/90 dark:text-[#9CA6B8] tabular-nums">
            <span>{pl ? "PDF, JPG i KSeF XML · Local-First" : "PDF, JPG & KSeF XML · Local-First"}</span>
            <span aria-hidden="true">·</span>
            <Link
              href="/dokumenty"
              className="text-amber-300 dark:text-[#F5DCAB] underline decoration-amber-300/40 dark:decoration-[#DFA44C]/40 underline-offset-2 hover:text-amber-200 transition-colors"
            >
              {pl ? "Wszystkie wzory" : "All templates"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
