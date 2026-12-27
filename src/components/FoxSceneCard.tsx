"use client";

import React from "react";

export type FoxSceneVariant = "documents" | "calculators" | "phone" | "blog";

const SCENE_ASSETS: Record<
  FoxSceneVariant,
  { src: string; altPl: string; altEn: string }
> = {
  documents: {
    src: "/assets/fox-scenes/fox-scene-documents.jpg",
    altPl: "Lisek CalcuPDF sprawdzający dokument A4",
    altEn: "CalcuPDF Fox reviewing an A4 document",
  },
  calculators: {
    src: "/assets/fox-scenes/fox-scene-calculators.jpg",
    altPl: "Lisek CalcuPDF w okularach oparty o ścianę z kalkulatorem",
    altEn: "CalcuPDF Fox in glasses leaning against the wall with a calculator",
  },
  phone: {
    src: "/assets/fox-scenes/fox-scene-phone.jpg",
    altPl: "Lisek CalcuPDF stojący z telefonem i kawą",
    altEn: "CalcuPDF Fox standing with smartphone and coffee",
  },
  blog: {
    src: "/assets/fox-scenes/fox-scene-blog.jpg",
    altPl: "Lisek CalcuPDF w fotelu czytający poradnik przy kawie",
    altEn: "CalcuPDF Fox reading a business guide in an armchair with coffee",
  },
};

interface FoxSceneCardProps {
  variant: FoxSceneVariant;
  lang?: "pl" | "en";
  eyebrow: string;
  caption: string;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Shared full-body 3D Fox scene vignette on a uniform warm editorial surface
 * with seamless `mix-blend-multiply` integration.
 */
export function FoxSceneCard({
  variant,
  lang = "pl",
  eyebrow,
  caption,
  size = "md",
  className = "",
}: FoxSceneCardProps) {
  const asset = SCENE_ASSETS[variant];
  const isLeaningCalculators = variant === "calculators";
  const imgSize =
    size === "sm"
      ? isLeaningCalculators
        ? "h-28 w-[84px] sm:h-32 sm:w-[96px]"
        : "h-28 w-28 sm:h-32 sm:w-32"
      : isLeaningCalculators
        ? "h-36 w-[108px] sm:h-40 sm:w-[120px]"
        : "h-32 w-32 sm:h-40 sm:w-40";

  return (
    <div
      className={`group relative overflow-hidden flex items-center gap-4 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] ${
        isLeaningCalculators ? "pl-0 pr-4 py-2.5" : "px-4 py-3"
      } ${className}`}
    >
      <div
        className={`relative shrink-0 flex items-center justify-center ${imgSize}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={asset.src}
          alt={lang === "pl" ? asset.altPl : asset.altEn}
          width={isLeaningCalculators ? 808 : 896}
          height={1200}
          loading="lazy"
          decoding="async"
          className={`relative h-full w-full object-contain mix-blend-multiply ${
            isLeaningCalculators ? "object-left" : ""
          }`}
        />
      </div>
      <div className="relative min-w-0 max-w-[240px]">
        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
          {eyebrow}
        </p>
        <p className="mt-1 text-xs sm:text-[13px] leading-relaxed font-medium text-[#3C4552]">
          {caption}
        </p>
      </div>
    </div>
  );
}
