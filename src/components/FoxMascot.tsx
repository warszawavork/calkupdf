"use client";

import React from "react";
import { Lang } from "@/lib/i18n";

interface FoxMascotProps {
  lang: Lang;
}

/**
 * Full CalkuPDF Origami-PDF Fox Mascot for the Hero Display.
 * Clever geometric fox peeking over a crisp A4 PDF sheet with subtle floating animation.
 */
export function FoxMascot({ lang }: FoxMascotProps) {
  return (
    <div className="relative mx-auto flex flex-col items-center">
      {/* Speech bubble */}
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
        {lang === "pl"
          ? "Cześć! Złożę Twoją ofertę lub kalkulację w czysty PDF A4."
          : "Hi! I'll turn your quote or calculation into a crisp A4 PDF."}
      </div>

      {/* Animated SVG Mascot */}
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute -inset-4 rounded-full bg-amber-400/15 blur-2xl"
        />
        <svg
          viewBox="0 0 180 140"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="animate-fox-float relative h-32 w-44 sm:h-36 sm:w-48 drop-shadow-md transition-transform duration-500 hover:scale-105"
          aria-label="Maskotka Lisek-Origami CalkuPDF"
        >
          <defs>
            <linearGradient id="mAmber" x1="50" y1="18" x2="130" y2="100" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id="mSheet" x1="28" y1="74" x2="152" y2="134" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#F8FAFC" />
            </linearGradient>
          </defs>

          {/* Crisp A4 PDF Card held by the Fox */}
          <rect x="28" y="74" width="124" height="58" rx="10" fill="url(#mSheet)" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="28" y="74" width="124" height="7" rx="3" fill="#D97706" />
          {/* Mini document lines */}
          <rect x="42" y="92" width="52" height="5" rx="2.5" fill="#0F172A" />
          <rect x="42" y="103" width="84" height="3.5" rx="1.75" fill="#CBD5E1" />
          <rect x="42" y="112" width="66" height="3.5" rx="1.75" fill="#CBD5E1" />
          {/* Mini PDF badge */}
          <rect x="114" y="89" width="28" height="14" rx="4" fill="#0F172A" />
          <text x="128" y="99" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="800" fontFamily="sans-serif">
            PDF
          </text>

          {/* Fox Left Ear */}
          <path d="M56 14L81 36L63 54L56 14Z" fill="#D97706" />
          <path d="M56 14L72 36L63 54L56 14Z" fill="#FBBF24" />

          {/* Fox Right Ear with A4 folded corner */}
          <path d="M124 14L99 36L117 54L124 14Z" fill="#B45309" />
          <path d="M124 14L108 36L117 54L124 14Z" fill="#F59E0B" />
          <path d="M124 14L114 22L118 31L124 14Z" fill="#FFFFFF" fillOpacity="0.92" />

          {/* Fox Head */}
          <path d="M81 36H99L117 54L90 86L63 54L81 36Z" fill="url(#mAmber)" />
          {/* White Cheeks */}
          <path d="M63 54L90 86L74 75L63 54Z" fill="#FFFFFF" />
          <path d="M117 54L90 86L106 75L117 54Z" fill="#F1F5F9" />
          {/* Center Origami Crease */}
          <path d="M90 36L104 54L90 86L76 54L90 36Z" fill="#B45309" fillOpacity="0.18" />

          {/* Clever Eyes */}
          <circle cx="78" cy="56" r="3.6" fill="#0F172A" />
          <circle cx="76.8" cy="54.8" r="1.1" fill="#FFFFFF" />
          <circle cx="102" cy="56" r="3.6" fill="#0F172A" />
          <circle cx="100.8" cy="54.8" r="1.1" fill="#FFFFFF" />

          {/* Nose */}
          <path d="M85 80L90 86L95 80L90 77.5L85 80Z" fill="#0F172A" />

          {/* Paws resting on the A4 PDF card */}
          <ellipse cx="52" cy="76" rx="9" ry="5.5" fill="#0F172A" />
          <ellipse cx="128" cy="76" rx="9" ry="5.5" fill="#0F172A" />
        </svg>
      </div>
    </div>
  );
}
