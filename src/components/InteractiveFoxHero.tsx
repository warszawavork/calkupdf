"use client";

import React, { useRef, useState } from "react";
import { Clock, Keyboard } from "lucide-react";
import { Lang } from "@/lib/i18n";

interface InteractiveFoxHeroProps {
  lang: Lang;
  title1: string;
  titleAccent: string;
}

type FoxMood = "typing" | "looking" | "clicked" | "guarding";

/**
 * Signature Interactive 3D Fox Hero ("Fiszka CalcuPDF"):
 * - Default: Fox sits at desk rhythmically typing on the laptop
 * - Hover: Fox lifts head & asks "Cześć! Co dzisiaj tworzymy?"
 * - Click on Fox: Playful bounce + witty reply
 * - Click on the A4 documents stack: Fox playfully grabs them back ("Ejejejej, to moje!") and resumes typing
 */
export function InteractiveFoxHero({
  lang,
  title1,
  titleAccent,
}: InteractiveFoxHeroProps) {
  const [mood, setMood] = useState<FoxMood>("typing");
  const [clickCount, setClickCount] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pl = lang === "pl";

  const scheduleBackToTyping = (ms: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setMood("typing"), ms);
  };

  const handleMouseEnterFox = () => {
    if (mood === "typing") setMood("looking");
  };

  const handleMouseLeaveFox = () => {
    if (mood === "looking") setMood("typing");
  };

  const handleClickFox = () => {
    setClickCount((c) => c + 1);
    setMood("clicked");
    scheduleBackToTyping(2600);
  };

  const handleClickDocs = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMood("guarding");
    scheduleBackToTyping(2400);
  };

  const clickRepliesPl = [
    "Zostaw papierologię mnie — ogarnę to w 3 minuty! ⚡",
    "Kliknij w moje dokumenty obok, jeśli się odważysz 😉",
    "Twój styl i logo już na Ciebie czekają w generatorze!",
  ];
  const clickRepliesEn = [
    "Leave the paperwork to me — done in 3 minutes! ⚡",
    "Try clicking my stack of documents next to me 😉",
    "Your brand style and logo are ready in the generator!",
  ];

  const bubbleText =
    mood === "looking"
      ? pl
        ? "Cześć! Co dzisiaj tworzymy? 🦊"
        : "Hey! What are we creating today? 🦊"
      : mood === "guarding"
        ? pl
          ? "Ejejejej, to moje oferty! 😄 Już piszę dalej…"
          : "Hey hey, those are my quotes! 😄 Back to typing…"
        : mood === "clicked"
          ? (pl ? clickRepliesPl : clickRepliesEn)[clickCount % 3]
          : null;

  const imgTransform =
    mood === "looking"
      ? "scale(1.04) translateY(-4px)"
      : mood === "clicked"
        ? "scale(1.07) translateY(-6px) rotate(-1.5deg)"
        : mood === "guarding"
          ? "scale(1.06) translateX(10px) rotate(2.5deg)"
          : undefined;

  return (
    <div className="mx-auto mb-7 grid max-w-[1440px] grid-cols-1 items-center gap-6 lg:grid-cols-12">
      {/* Left: Ultra-Clean Executive Typography + Time-Saving Slogan */}
      <div className="text-center lg:col-span-7 lg:text-left">
        <h1 className="text-3xl sm:text-5xl xl:text-[54px] font-extrabold tracking-tight text-slate-950 leading-[1.06]">
          {title1}
          <span className="bg-gradient-to-r from-amber-600 via-orange-500 to-amber-500 bg-clip-text text-transparent">
            {titleAccent}
          </span>
        </h1>

        <div className="mt-5 inline-flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/85 px-4 py-2.5 text-left shadow-xs backdrop-blur-md">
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

      {/* Right: Interactive 3D Fox Stage */}
      <div className="flex items-center justify-center lg:col-span-5 lg:justify-end">
        <div
          onMouseEnter={handleMouseEnterFox}
          onMouseLeave={handleMouseLeaveFox}
          onClick={handleClickFox}
          className="group relative w-full max-w-[360px] sm:max-w-[420px] cursor-pointer select-none overflow-hidden rounded-3xl bg-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.25)] ring-1 ring-slate-200/80 transition-shadow hover:shadow-[0_28px_70px_-20px_rgba(217,119,6,0.35)]"
        >
          {/* Floating Interactive Speech Bubble */}
          {bubbleText && (
            <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex justify-center animate-fade-in">
              <div className="rounded-2xl border border-amber-400/50 bg-slate-950/92 px-3.5 py-2 text-center text-xs font-bold text-white shadow-xl backdrop-blur-md">
                {bubbleText}
              </div>
            </div>
          )}

          {/* 3D Fox Image with Live Typing / Head-Lift / Guarding Motion */}
          <div
            style={{
              transform: imgTransform,
              transition: "transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className={mood === "typing" ? "animate-fox-typing" : ""}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/fox-luxury-hero.jpg?v=2"
              alt={
                pl
                  ? "Interaktywny Lisek 3D CalcuPDF przy biurku z laptopem i ofertami"
                  : "Interactive CalcuPDF 3D Fox at desk with laptop and A4 offers"
              }
              width={840}
              height={630}
              className="block w-full h-auto object-cover"
            />
          </div>

          {/* Interactive Hotspot on the A4 Document Stack (bottom-right area) */}
          <button
            type="button"
            onClick={handleClickDocs}
            title={pl ? "Dotknij dokumentów Liska!" : "Touch the Fox's documents!"}
            className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-800 shadow-md backdrop-blur transition-transform hover:scale-105 hover:bg-amber-50"
          >
            <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" />
            {pl ? "Dokumenty A4" : "A4 Docs"}
          </button>

          {/* Subtle Live Typing Indicator (bottom-left) */}
          <div className="pointer-events-none absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-2.5 py-1 text-[10px] font-semibold text-slate-200 backdrop-blur">
            <Keyboard className="h-3 w-3 text-amber-400" />
            {mood === "typing"
              ? pl
                ? "Lisek pisze w CalcuPDF…"
                : "Fox is typing in CalcuPDF…"
              : mood === "guarding"
                ? pl
                  ? "Pilnuje ofert!"
                  : "Guarding his quotes!"
                : pl
                  ? "Słucha Cię 🦊"
                  : "Listening 🦊"}
          </div>
        </div>
      </div>
    </div>
  );
}
