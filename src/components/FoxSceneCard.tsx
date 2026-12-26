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
    altPl: "Lisek CalcuPDF z kalkulatorem i planem",
    altEn: "CalcuPDF Fox with calculator and blueprint",
  },
  phone: {
    src: "/assets/fox-scenes/fox-scene-phone.jpg",
    altPl: "Lisek CalcuPDF rozmawiający przez telefon z klientem",
    altEn: "CalcuPDF Fox chatting with a client on the phone",
  },
  blog: {
    src: "/assets/fox-scenes/fox-scene-blog.jpg",
    altPl: "Lisek CalcuPDF czytający poradnik przy kawie",
    altEn: "CalcuPDF Fox reading a business guide with coffee",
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
 * Shared full-body 3D Fox scene vignette with gentle GPU-only micro-motion
 * (`animate-fox-scene-float`) and seamless `mix-blend-multiply` integration.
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
  const imgSize =
    size === "sm"
      ? "h-28 w-28 sm:h-36 sm:w-36"
      : "h-32 w-32 sm:h-44 sm:w-44";

  return (
    <div
      className={`group relative overflow-hidden flex items-center gap-4 rounded-3xl border border-[#20252B]/10 bg-gradient-to-br from-[#FDFBF7] via-[#FAF6EE] to-[#F3ECE0] px-4 py-3 shadow-[0_14px_32px_-22px_rgba(32,37,43,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] transition-shadow hover:shadow-[0_18px_38px_-20px_rgba(32,37,43,0.28)] ${className}`}
    >
      {/* Subtle architectural warm studio rim-light behind the 3D Fox */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-6 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-[#E98636]/14 blur-2xl"
      />
      <div
        className={`relative shrink-0 flex items-center justify-center ${imgSize}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-1/2 h-3 w-3/4 -translate-x-1/2 rounded-full bg-[#20252B]/14 blur-md"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={asset.src}
          alt={lang === "pl" ? asset.altPl : asset.altEn}
          width={512}
          height={512}
          loading="lazy"
          decoding="async"
          className="relative h-full w-full object-contain mix-blend-multiply fox-scene-seamless animate-fox-scene-float transition-transform duration-300 group-hover:scale-[1.035] motion-reduce:transition-none"
        />
      </div>
      <div className="relative min-w-0 max-w-[240px]">
        <p className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#E98636]" aria-hidden="true" />
          <span>{eyebrow}</span>
        </p>
        <p className="mt-1 text-xs sm:text-[13px] leading-relaxed font-medium text-[#3C4552]">
          {caption}
        </p>
      </div>
    </div>
  );
}
