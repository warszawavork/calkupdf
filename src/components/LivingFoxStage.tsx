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
    <div className="relative mx-auto w-full max-w-[440px] lg:max-w-[490px] xl:max-w-[520px] select-none">
      <div className="relative aspect-[934/754] w-full max-h-[400px] xl:max-h-[430px] mix-blend-multiply">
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
