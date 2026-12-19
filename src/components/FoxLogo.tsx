import React from "react";

interface FoxLogoProps {
  className?: string;
}

/**
 * CalcuPDF 3D Fox mascot badge — used in every page header.
 * Glowing amber halo + glass ring + gentle float + live dot.
 */
export function FoxLogo({ className = "h-11 w-11" }: FoxLogoProps) {
  return (
    <div className={`relative shrink-0 ${className}`}>
      <div
        aria-hidden="true"
        className="absolute -inset-1.5 rounded-2xl bg-gradient-to-br from-amber-400/60 via-orange-500/40 to-fuchsia-500/30 blur-md opacity-80 transition-opacity group-hover:opacity-100"
      />
      <div className="animate-fox-float relative h-full w-full overflow-hidden rounded-2xl bg-white ring-2 ring-white shadow-[0_8px_20px_-6px_rgba(217,119,6,0.55)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/fox-logo-3d.jpg?v=3"
          alt="CalcuPDF — maskotka Lisek 3D"
          width={56}
          height={56}
          decoding="async"
          className="h-full w-full object-cover scale-110 transition-transform duration-300 group-hover:scale-125"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/0 to-white/40" />
      </div>
      <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-white" />
    </div>
  );
}
