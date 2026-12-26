"use client";

import React from "react";
import { Lang } from "@/lib/i18n";

interface LivingFoxStageProps {
  lang: Lang;
}

/**
 * CalcuPDF Fox Hero Visual Stage (Static):
 * Preserves the exact original `/assets/fox-hero-exact.webp` illustration 100%
 * unchanged with zero idle sway, zero 3D tilt, and zero click hop animations.
 */
export function LivingFoxStage({ lang }: LivingFoxStageProps) {
  const pl = lang === "pl";

  return (
    <div className="relative mx-auto w-full max-w-[500px] lg:max-w-[580px] select-none">
      <div className="relative aspect-[934/754] w-full mix-blend-multiply">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/fox-hero-exact.webp"
          alt={
            pl
              ? "Lisek CalcuPDF w okularach przy drewnianym biurku z laptopem i stosem dokumentów A4"
              : "CalcuPDF Fox in glasses at his wooden desk with a laptop and a stack of A4 documents"
          }
          width={934}
          height={754}
          fetchPriority="high"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
        />
      </div>
      {/* Single platform-wide BETA badge placed on the main CalcuPDF Fox mascot cap */}
      <span
        title={
          pl
            ? "CalcuPDF jest aktywnie rozwijanym produktem w fazie BETA"
            : "CalcuPDF is an actively developed BETA product"
        }
        className="pointer-events-none absolute top-[5%] left-1/2 -translate-x-1/2 inline-flex items-center rounded-full border border-[#E98636]/70 bg-[#20252B] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#F5D6B8] shadow-sm"
      >
        BETA
      </span>
    </div>
  );
}
