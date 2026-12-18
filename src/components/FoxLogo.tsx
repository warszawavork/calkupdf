import React from "react";

interface FoxLogoProps {
  className?: string;
}

/**
 * CalcuPDF 3D Origami-PDF Fox Logo.
 */
export function FoxLogo({ className = "h-11 w-11" }: FoxLogoProps) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-amber-200/70 bg-white shadow-sm ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assets/fox-logo-3d.jpg?v=3"
        alt="CalcuPDF 3D Fox Logo"
        width={44}
        height={44}
        decoding="async"
        className="h-full w-full object-cover scale-110"
      />
    </div>
  );
}
