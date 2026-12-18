"use client";

import React from "react";

interface AdSlotProps {
  variant?: "leaderboard" | "rectangle";
  slotId?: string;
  className?: string;
}

/**
 * CLS-safe Google AdSense slot container.
 * Reserves exact height so Google Core Web Vitals (CLS = 0) stay green.
 * Replace inner placeholder with <ins className="adsbygoogle" ... /> once AdSense is approved.
 */
export function AdSlot({
  variant = "leaderboard",
  slotId = "auto",
  className = "",
}: AdSlotProps) {
  const heightClass =
    variant === "leaderboard" ? "min-h-[90px]" : "min-h-[250px]";

  return (
    <div
      data-ad-slot={slotId}
      aria-label="Reklama"
      className={`flex w-full items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-100/60 px-4 py-3 text-center ${heightClass} ${className}`}
    >
      <div className="space-y-0.5">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          Reklama · Google AdSense
        </div>
        <div className="text-[11px] text-slate-400">
          {variant === "leaderboard"
            ? "Responsywny baner poziomy (728×90 / Auto)"
            : "Responsywny boks reklamowy (300×250 / Auto)"}
        </div>
      </div>
    </div>
  );
}
