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
 * with warm Graphite Studio framing, playful portrait glint/quip, and direct action.
 */
export function FoxMascot({ lang }: FoxMascotProps) {
  const pl = lang === "pl";
  const [glintTick, setGlintTick] = useState(0);
  const [hopTick, setHopTick] = useState(0);
  const [quipIdx, setQuipIdx] = useState<number | null>(null);

  const quips = pl ? SHOWCASE_QUIPS_PL : SHOWCASE_QUIPS_EN;

  const triggerDelight = () => {
    setGlintTick((n) => n + 1);
    setHopTick((n) => n + 1);
    setQuipIdx((prev) => (prev === null ? 0 : (prev + 1) % quips.length));
  };

  return (
    <div className="relative overflow-hidden rounded-3xl bg-[#20252B] px-6 py-6 sm:px-9 sm:py-8 text-white shadow-[0_24px_52px_-26px_rgba(32,37,43,0.45)] ring-1 ring-inset ring-white/10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E98636]/75 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-12 top-1/2 -translate-y-1/2 h-52 w-52 rounded-full bg-[#E98636]/14 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -bottom-10 h-44 w-44 rounded-full bg-[#DCE8E6]/10 blur-3xl"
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
                ? "Portret 3D Liska CalcuPDF - kliknij, żeby wywołać komentarz Liska"
                : "3D CalcuPDF Fox portrait - click for a playful comment"
            }
            className={`group relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-2xl border border-[#E98636]/50 bg-[#FAF8F4] p-1 shadow-[0_14px_30px_-14px_rgba(233,134,54,0.45)] transition-transform duration-200 hover:scale-105 motion-reduce:animate-none motion-reduce:transition-none motion-reduce:hover:scale-100 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E98636] ${
              hopTick > 0
                ? hopTick % 2 === 1
                  ? "animate-fox-click-hop"
                  : "animate-fox-click-hop-alt"
                : "animate-fox-float"
            }`}
          >
            <div className="relative h-full w-full overflow-hidden rounded-[12px] bg-[#FAF8F4]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-logo-clickable.webp"
                alt={pl ? "Logo 3D Lisek CalcuPDF" : "CalcuPDF 3D Fox Logo"}
                width={96}
                height={96}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover scale-110 transition-transform duration-300 group-hover:scale-115 motion-reduce:transition-none motion-reduce:group-hover:scale-110"
              />
              {glintTick > 0 && (
                <span
                  key={`portrait-glint-${glintTick}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-transparent via-white/75 to-transparent animate-glass-glint motion-reduce:hidden"
                />
              )}
            </div>
          </button>

          <div className="text-left">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5D6B8] mb-1.5">
              <span aria-hidden="true" className="h-px w-4 bg-[#E98636]" />
              <span>
                {quipIdx !== null ? quips[quipIdx] : "CalcuPDF Studio"}
              </span>
            </div>
            <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white text-balance">
              {pl
                ? "Poznaj naszego Liska - Twój sprytny skrót do dokumentów A4"
                : "Meet our Fox - your smart shortcut to A4 PDFs"}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-white/78 max-w-2xl leading-relaxed">
              {pl
                ? "Składa oferty, faktury VAT (z KSeF XML), listy CMR i wyceny budowlane w 3 minuty - bez zakładania konta, lokalnie na Twoim urządzeniu."
                : "Builds quotes, VAT invoices (with KSeF XML), CMR freight notes, and estimates in 3 minutes - no signup, stored locally on your device."}
            </p>
          </div>
        </div>

        <div className="flex w-full lg:w-auto shrink-0 flex-row lg:flex-col items-center lg:items-end justify-between gap-2.5">
          <Link
            href="/generator-ofert"
            className="group inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#E98636] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-[#20252B] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#F19A53] motion-reduce:hover:translate-y-0 whitespace-nowrap"
          >
            <span>{pl ? "Stwórz pierwszą ofertę" : "Create first quote"}</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <div className="flex items-center gap-2 text-xs font-medium text-white/72 tabular-nums">
            <span>{pl ? "PDF, JPG i KSeF XML · Local-First" : "PDF, JPG & KSeF XML · Local-First"}</span>
            <span aria-hidden="true">·</span>
            <Link
              href="/dokumenty"
              className="text-[#F5D6B8] underline decoration-[#E98636]/55 underline-offset-2 hover:text-white transition-colors"
            >
              {pl ? "Wszystkie wzory" : "All templates"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
