"use client";

import React from "react";
import { Lang } from "@/lib/i18n";

interface FoxMascotProps {
  lang: Lang;
}

/**
 * Full CalcuPDF 3D Origami-PDF Fox Mascot showcase.
 */
export function FoxMascot({ lang }: FoxMascotProps) {
  return (
    <div className="relative mx-auto flex flex-col items-center">
      {/* Speech bubble */}
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
        {lang === "pl"
          ? "Cześć! Złożę Twoją ofertę lub kalkulację w czysty PDF A4."
          : "Hi! I'll turn your quote or calculation into a crisp A4 PDF."}
      </div>

      {/* 3D Fox Mascot with soft amber studio glow */}
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute -inset-3 rounded-full bg-amber-400/20 blur-2xl"
        />
        <div className="animate-fox-float relative h-36 w-36 sm:h-44 sm:w-44 overflow-hidden rounded-3xl border border-amber-200/80 bg-white shadow-xl ring-1 ring-slate-900/5 transition-transform duration-500 hover:scale-105">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/fox-logo-3d.jpg"
            alt="Maskotka 3D Lisek-Origami CalcuPDF"
            className="h-full w-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}
