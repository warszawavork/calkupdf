"use client";

import React from "react";
import { Lang } from "@/lib/i18n";

interface LivingFoxStageProps {
  lang: Lang;
}

/**
 * Clean, completely static CalcuPDF Fox Hero visual — exact match in visual style,
 * desk, chair, and proportions (no animations, no hover swaps).
 */
export function LivingFoxStage({ lang }: LivingFoxStageProps) {
  const pl = lang === "pl";

  return (
    <div
      data-testid="living-fox-stage"
      className="relative w-full max-w-[560px] lg:max-w-[660px] select-none fox-dark-frame"
    >
      {/* Static dark-mode studio backlight halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden dark:block absolute -inset-4 -z-10 rounded-[2.5rem] bg-radial from-[#DFA44C]/18 via-[#DFA44C]/6 to-transparent blur-2xl"
      />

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
    </div>
  );
}
