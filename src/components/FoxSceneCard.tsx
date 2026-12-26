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
    src: "/assets/fox-scenes/fox-scene-documents.jpg",
    altPl: "Lisek CalcuPDF sprawdzający poradniki i dokumenty",
    altEn: "CalcuPDF Fox reviewing business guides and documents",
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
      ? "h-24 w-24 sm:h-28 sm:w-28"
      : "h-28 w-28 sm:h-36 sm:w-36";

  return (
    <div
      className={`flex items-center gap-3.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] px-3.5 py-2.5 shadow-[0_8px_22px_-18px_rgba(32,37,43,0.18)] ${className}`}
    >
      <div
        className={`relative shrink-0 overflow-hidden rounded-xl bg-[#FAF8F4] ${imgSize}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={asset.src}
          alt={lang === "pl" ? asset.altPl : asset.altEn}
          width={144}
          height={144}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain mix-blend-multiply animate-fox-scene-float"
        />
      </div>
      <div className="min-w-0 max-w-[230px]">
        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[#A94D0E]">
          {eyebrow}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-[#4E5866]">
          {caption}
        </p>
      </div>
    </div>
  );
}
