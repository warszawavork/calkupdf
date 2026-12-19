"use client";

import React, { useState } from "react";
import { Clock } from "lucide-react";
import { Lang } from "@/lib/i18n";

interface InteractiveFoxHeroProps {
  lang: Lang;
  title1: string;
  titleAccent: string;
}

/**
 * Photorealistic 3D Pixar/Apple-style Hero featuring the CalcuPDF Fox
 * working at a modern desk with a laptop and a neat stack of A4 offers.
 */
export function InteractiveFoxHero({
  lang,
  title1,
  titleAccent,
}: InteractiveFoxHeroProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const pl = lang === "pl";

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({ rx: (0.5 - y) * 7, ry: (x - 0.5) * 9 });
  };

  return (
    <div className="mx-auto mb-7 grid max-w-[1440px] grid-cols-1 items-center gap-6 lg:grid-cols-12">
      {/* Left: Crisp Headline + Signature Time-Saving Slogan */}
      <div className="text-center lg:col-span-6 lg:text-left">
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.08]">
          {title1}
          <span className="bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent">
            {titleAccent}
          </span>
        </h1>

        <div className="mt-4 inline-flex items-center gap-2.5 rounded-2xl border border-amber-200/80 bg-white/90 px-4 py-2.5 text-left shadow-xs backdrop-blur">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-xs">
            <Clock className="h-4 w-4" />
          </div>
          <p className="text-xs sm:text-sm font-semibold text-slate-700 leading-snug">
            {pl ? (
              <>
                Tworząc dokumenty w <strong className="text-slate-950">CalcuPDF</strong>,
                Lisek oszczędza dziennie <strong className="text-amber-700">min. 1 godz.</strong> — a Ty?
              </>
            ) : (
              <>
                Creating documents in <strong className="text-slate-950">CalcuPDF</strong>,
                our Fox saves <strong className="text-amber-700">at least 1 hour a day</strong> — what about you?
              </>
            )}
          </p>
        </div>
      </div>

      {/* Right: Realistic 3D Fox at Executive Desk (16:9 with subtle 3D mouse tilt) */}
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        style={{ perspective: "1000px" }}
        className="lg:col-span-6"
      >
        <div
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition: "transform 0.22s ease-out",
          }}
          className="relative overflow-hidden rounded-3xl border border-white/80 bg-slate-950 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.45)] ring-1 ring-amber-400/30"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/fox-desk-hero.jpg"
            alt={
              pl
                ? "Lisek CalcuPDF przy biurku z laptopem i stertą ofert A4"
                : "CalcuPDF Fox at a modern desk with a laptop and A4 offers"
            }
            width={1280}
            height={720}
            className="block w-full aspect-[16/9] object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent"
          />
          <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-bold text-white/95">
            <span className="rounded-full bg-slate-950/75 px-3 py-1 backdrop-blur border border-white/15">
              {pl ? "Oferty · Faktury · Umowy · Kalkulatory" : "Quotes · Invoices · Contracts · Calculators"}
            </span>
            <span className="rounded-full bg-amber-500/90 px-2.5 py-1 text-slate-950 font-extrabold shadow-sm">
              -1h / dzień
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
