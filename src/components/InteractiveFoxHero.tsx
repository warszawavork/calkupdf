"use client";

import React, { useState } from "react";
import { Lang } from "@/lib/i18n";

interface InteractiveFoxHeroProps {
  lang: Lang;
  title1: string;
  titleAccent: string;
}

const QUIPS_PL = [
  "Wybierz narzędzie poniżej — PDF A4 w 60 sekund.",
  "Zapisz własny styl i wracaj jak do swojego biura.",
  "Oferty, faktury, umowy i kalkulatory 3D w jednym miejscu.",
];

const QUIPS_EN = [
  "Pick a tool below — crisp A4 PDF in 60 seconds.",
  "Save your brand style and come back anytime.",
  "Quotes, invoices, contracts & 3D calculators in one place.",
];

/**
 * Interactive 3D mouse-tilt Fox Hero showcase.
 * Compact horizontal composition that hooks visitors in the first second
 * without pushing the main tools below the fold.
 */
export function InteractiveFoxHero({
  lang,
  title1,
  titleAccent,
}: InteractiveFoxHeroProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [quipIdx, setQuipIdx] = useState(0);
  const [popping, setPopping] = useState(false);

  const quips = lang === "pl" ? QUIPS_PL : QUIPS_EN;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - y) * 18,
      ry: (x - 0.5) * 20,
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const handleFoxClick = () => {
    setQuipIdx((i) => (i + 1) % quips.length);
    setPopping(true);
    setTimeout(() => setPopping(false), 260);
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="mx-auto mb-7 flex max-w-4xl flex-col items-center justify-center gap-5 sm:flex-row sm:gap-8"
    >
      {/* Interactive 3D Tilt Fox Medallion */}
      <button
        type="button"
        onClick={handleFoxClick}
        title={lang === "pl" ? "Kliknij Liska 3D!" : "Click the 3D Fox!"}
        className="group relative shrink-0 focus:outline-none"
        style={{ perspective: "700px" }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-3 rounded-3xl bg-gradient-to-br from-amber-400/45 via-orange-500/30 to-indigo-500/25 blur-xl transition-opacity duration-300 group-hover:opacity-100 opacity-80"
        />
        <div
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${popping ? 1.08 : 1})`,
            transition: "transform 0.16s ease-out",
          }}
          className="relative h-24 w-24 sm:h-28 sm:w-28 overflow-hidden rounded-3xl border-2 border-amber-400/70 bg-slate-950 shadow-[0_18px_40px_-14px_rgba(217,119,6,0.55)] ring-4 ring-white/80"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/fox-logo-3d.jpg?v=3"
            alt="Interaktywny Lisek 3D CalcuPDF"
            width={112}
            height={112}
            className="h-full w-full object-cover scale-110"
          />
          {/* Dynamic Specular Light Sheen following cursor */}
          <div
            aria-hidden="true"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.38) 0%, transparent 60%)`,
            }}
            className="pointer-events-none absolute inset-0"
          />
        </div>
      </button>

      {/* Clean Brand Headline */}
      <div className="text-center sm:text-left">
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.1]">
          {title1}
          <span className="bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent">
            {titleAccent}
          </span>
        </h1>
        <p className="mt-2.5 text-sm sm:text-base font-medium text-slate-500 max-w-xl leading-relaxed">
          {quips[quipIdx]}
        </p>
      </div>
    </div>
  );
}
