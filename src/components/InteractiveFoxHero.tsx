"use client";

import React, { useState } from "react";
import { Clock } from "lucide-react";
import { Lang } from "@/lib/i18n";

interface InteractiveFoxHeroProps {
  lang: Lang;
  title1: string;
  titleAccent: string;
}

/**
 * Luxury seamless Apple/Stripe-style Hero:
 * Borderless 3D Fox sculpture blended directly into the page backdrop
 * via mix-blend-multiply + soft radial edge mask (zero boxed frames).
 */
export function InteractiveFoxHero({
  lang,
  title1,
  titleAccent,
}: InteractiveFoxHeroProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const pl = lang === "pl";

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({ rx: (0.5 - y) * 6, ry: (x - 0.5) * 8 });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      className="mx-auto mb-6 grid max-w-[1440px] grid-cols-1 items-center gap-4 lg:grid-cols-12"
    >
      {/* Left: Ultra-Clean Executive Typography + Time-Saving Slogan */}
      <div className="text-center lg:col-span-7 lg:text-left">
        <h1 className="text-3xl sm:text-5xl xl:text-[54px] font-extrabold tracking-tight text-slate-950 leading-[1.06]">
          {title1}
          <span className="bg-gradient-to-r from-amber-600 via-orange-500 to-amber-500 bg-clip-text text-transparent">
            {titleAccent}
          </span>
        </h1>

        <div className="mt-5 inline-flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-2.5 text-left shadow-xs backdrop-blur-md">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-amber-400 shadow-xs">
            <Clock className="h-4 w-4" />
          </div>
          <p className="text-xs sm:text-sm font-medium text-slate-600 leading-snug">
            {pl ? (
              <>
                Tworząc dokumenty w <strong className="font-bold text-slate-950">CalcuPDF</strong>,
                Lisek oszczędza dziennie <strong className="font-bold text-amber-700">min. 1 godz.</strong> — a Ty?
              </>
            ) : (
              <>
                Creating documents in <strong className="font-bold text-slate-950">CalcuPDF</strong>,
                our Fox saves <strong className="font-bold text-amber-700">at least 1 hour a day</strong> — what about you?
              </>
            )}
          </p>
        </div>
      </div>

      {/* Right: Seamless Borderless 3D Fox Floating Directly on Page Backdrop */}
      <div
        style={{ perspective: "1000px" }}
        className="flex items-center justify-center lg:col-span-5 lg:justify-end"
      >
        <div
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition: "transform 0.22s ease-out",
          }}
          className="relative w-full max-w-[340px] sm:max-w-[380px] select-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/fox-luxury-hero.jpg"
            alt={
              pl
                ? "Lisek 3D CalcuPDF z laptopem i dokumentami A4"
                : "CalcuPDF 3D Fox with laptop and A4 documents"
            }
            width={760}
            height={760}
            className="block w-full h-auto object-contain mix-blend-multiply"
            style={{
              WebkitMaskImage:
                "radial-gradient(ellipse 84% 84% at 50% 50%, #000 68%, transparent 100%)",
              maskImage:
                "radial-gradient(ellipse 84% 84% at 50% 50%, #000 68%, transparent 100%)",
            }}
          />
        </div>
      </div>
    </div>
  );
}
