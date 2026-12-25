import React from "react";
import type { Lang } from "@/lib/i18n";

interface FoxLogoProps {
  className?: string;
  lang?: Lang;
}

/**
 * CalcuPDF Iconic Clickable 3D Fox Logo - used in every page header.
 */
export function FoxLogo({ className = "h-11 w-11", lang = "pl" }: FoxLogoProps) {
  return (
    <div className={`relative shrink-0 ${className}`}>
      <div
        aria-hidden="true"
        className="absolute -inset-0.5 rounded-2xl bg-gradient-to-br from-amber-300/35 via-amber-400/20 to-orange-300/15 blur-[2px] opacity-70 transition-opacity group-hover:opacity-100"
      />
      <div className="animate-fox-float motion-reduce:animate-none relative h-full w-full overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/90 shadow-[0_6px_16px_-6px_rgba(15,23,42,0.18)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/fox-logo-clickable.webp"
          alt={lang === "en" ? "CalcuPDF 3D Fox Logo" : "CalcuPDF - maskotka Lisek 3D"}
          width={64}
          height={64}
          decoding="async"
          className="h-full w-full object-cover scale-110 transition-transform duration-300 group-hover:scale-115 motion-reduce:transition-none motion-reduce:group-hover:scale-110"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/0 to-white/30"
        />
      </div>
    </div>
  );
}
