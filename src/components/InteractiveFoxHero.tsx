"use client";

import React, { useEffect, useRef, useState } from "react";
import { Clock, MousePointerClick, FileStack } from "lucide-react";
import { Lang } from "@/lib/i18n";

interface InteractiveFoxHeroProps {
  lang: Lang;
  title1: string;
  titleAccent: string;
}

type FoxMood = "typing" | "looking" | "clicked" | "guarding";

/**
 * Flagship Interactive 3D Fox Hero ("Fiszka CalcuPDF"):
 * - Seamless alpha-transparent 3D studio render floating directly on the luxury mesh
 * - Grounded velvety CSS ambient shadows (zero dark box, zero card border, zero stickers)
 * - Live animated CalcuPDF highlight & typing pulse inside the actual 3D laptop screen
 * - Hover Fox: warm rim light intensifies, eyeglass glint sweeps, greeting bubble appears
 * - Click Fox: playful spring hop + rotating witty quips
 * - Click A4 offer stack: crisp mini A4 offer sheet peeks up & snaps back ("Ejejejej, to moje!")
 */
export function InteractiveFoxHero({
  lang,
  title1,
  titleAccent,
}: InteractiveFoxHeroProps) {
  const [mood, setMood] = useState<FoxMood>("typing");
  const [clickCount, setClickCount] = useState(0);
  const [guardTick, setGuardTick] = useState(0);
  const [glintTick, setGlintTick] = useState(0);
  const [docsHover, setDocsHover] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [discovered, setDiscovered] = useState({
    fox: false,
    docs: false,
  });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pl = lang === "pl";

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const scheduleBackToTyping = (ms: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setMood("typing"), ms);
  };

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx * 10, y: ny * 8 });
  };

  const handleStageMouseLeave = () => {
    setParallax({ x: 0, y: 0 });
    setDocsHover(false);
    if (mood === "looking") setMood("typing");
  };

  const handleEnterFox = () => {
    if (mood === "typing") {
      setMood("looking");
      setGlintTick((n) => n + 1);
    }
  };

  const handleLeaveFox = () => {
    if (mood === "looking") setMood("typing");
  };

  const handleClickFox = () => {
    setDiscovered((d) => ({ ...d, fox: true }));
    setClickCount((c) => c + 1);
    setGlintTick((n) => n + 1);
    setMood("clicked");
    scheduleBackToTyping(2800);
  };

  const handleClickDocs = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDiscovered((d) => ({ ...d, docs: true }));
    setGuardTick((n) => n + 1);
    setMood("guarding");
    scheduleBackToTyping(2450);
  };

  const clickRepliesPl = [
    "Zostaw papierologię mnie — ogarnę to w 3 minuty! ⚡",
    "Spróbuj dotknąć moich ofert A4 na biurku 😉",
    "Logo, pieczątka i znak wodny czekają w środku!",
  ];
  const clickRepliesEn = [
    "Leave the paperwork to me — ready in 3 minutes! ⚡",
    "Try touching my A4 offers on the desk 😉",
    "Your logo, stamp & watermark are ready inside!",
  ];

  const bubbleText =
    mood === "looking"
      ? pl
        ? "Cześć! Co dzisiaj tworzymy?"
        : "Hey! What are we creating today?"
      : mood === "guarding"
        ? pl
          ? "Ejejejej, to moje oferty! Już piszę dalej…"
          : "Hey hey, hands off my quotes! Back to typing…"
        : mood === "clicked"
          ? (pl ? clickRepliesPl : clickRepliesEn)[(clickCount - 1) % 3]
          : docsHover
            ? pl
              ? "Hej… nie ruszaj moich ofert!"
              : "Hey… don’t touch my quotes!"
            : null;

  const statusText =
    mood === "typing"
      ? pl
        ? "Pisze w CalcuPDF"
        : "Typing in CalcuPDF"
      : mood === "guarding"
        ? pl
          ? "Pilnuje stosu ofert!"
          : "Guarding his quotes!"
        : mood === "clicked"
          ? pl
            ? "Gotowy do pomocy"
            : "Ready to help"
          : pl
            ? "Słucha Cię"
            : "Listening";

  // Subtle physical character reaction — desk stays firmly grounded
  const characterTransform =
    mood === "looking"
      ? "translateY(-4px) scale(1.015)"
      : mood === "clicked"
        ? "translateY(-9px) scale(1.03) rotate(-0.8deg)"
        : mood === "guarding"
          ? "translateX(8px) translateY(-2px) scale(1.02) rotate(1.1deg)"
          : "translateY(0px) scale(1)";

  return (
    <div
      onMouseMove={handleStageMouseMove}
      onMouseLeave={handleStageMouseLeave}
      className="mx-auto mb-6 grid max-w-[1440px] grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-4"
    >
      {/* Left: Crisp Executive Typography + Signature Time-Saving Slogan */}
      <div className="text-center lg:col-span-6 lg:text-left">
        <h1 className="text-balance text-3xl sm:text-5xl xl:text-[50px] font-extrabold tracking-tight text-slate-950 leading-[1.08]">
          {title1}
          <span className="sm:whitespace-nowrap bg-gradient-to-r from-amber-600 via-orange-500 to-amber-500 bg-clip-text text-transparent">
            {titleAccent}
          </span>
        </h1>

        <div className="mt-5 inline-flex items-center gap-3.5 rounded-2xl border border-white/90 bg-white/80 px-4 py-3 text-left shadow-[0_8px_28px_-12px_rgba(15,23,42,0.12)] backdrop-blur-md">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl obsidian-2k27 text-amber-400">
            <Clock className="h-4 w-4" />
          </div>
          <p className="text-xs sm:text-sm font-medium text-slate-600 leading-snug">
            {pl ? (
              <>
                Tworząc dokumenty w{" "}
                <strong className="font-extrabold text-slate-950">
                  CalcuPDF
                </strong>
                , Lisek oszczędza dziennie{" "}
                <strong className="font-extrabold text-amber-700">
                  min. 1 godz.
                </strong>{" "}
                — a Ty?
              </>
            ) : (
              <>
                Creating documents in{" "}
                <strong className="font-extrabold text-slate-950">
                  CalcuPDF
                </strong>
                , our Fox saves{" "}
                <strong className="font-extrabold text-amber-700">
                  at least 1 hour a day
                </strong>{" "}
                — what about you?
              </>
            )}
          </p>
        </div>

        {/* Minimalist Interactive Discovery Cues (tasteful, unobtrusive) */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 lg:justify-start text-[11px] font-semibold text-slate-500">
          <button
            type="button"
            onClick={handleClickFox}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
              discovered.fox
                ? "border-amber-300/80 bg-amber-50/80 text-amber-800"
                : "border-slate-200/80 bg-white/70 hover:border-amber-300 hover:text-slate-900"
            }`}
          >
            <MousePointerClick className="h-3.5 w-3.5 text-amber-600" />
            {pl ? "Kliknij Liska" : "Click the Fox"}
          </button>
          <button
            type="button"
            onClick={handleClickDocs}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-all ${
              discovered.docs
                ? "border-emerald-300/80 bg-emerald-50/80 text-emerald-800"
                : "border-slate-200/80 bg-white/70 hover:border-amber-300 hover:text-slate-900"
            }`}
          >
            <FileStack className="h-3.5 w-3.5 text-amber-600" />
            {pl ? "Dotknij ofert A4" : "Touch A4 offers"}
          </button>
        </div>
      </div>

      {/* Right: Seamless Borderless 3D Fox Studio Vignette */}
      <div className="flex flex-col items-center justify-center lg:col-span-6">
        <div className="relative w-full max-w-[380px] sm:max-w-[440px] lg:max-w-[500px] aspect-[694/686] select-none">
          {/* Dynamic Ambient Studio Rim Halo behind the transparent Fox */}
          <div
            aria-hidden="true"
            style={{
              transform: `translate3d(${parallax.x * -0.9}px, ${parallax.y * -0.9}px, 0)`,
              transition: "transform 0.35s ease-out, background 0.5s ease",
            }}
            className="pointer-events-none absolute inset-[8%] -z-0"
          >
            <div
              className={`h-full w-full rounded-full blur-3xl animate-fox-halo ${
                mood === "guarding"
                  ? "bg-gradient-to-tr from-amber-400/35 via-orange-300/25 to-rose-300/20"
                  : mood === "clicked"
                    ? "bg-gradient-to-tr from-amber-400/40 via-yellow-200/30 to-indigo-300/20"
                    : "bg-gradient-to-tr from-amber-300/30 via-orange-200/20 to-indigo-300/25"
              }`}
            />
          </div>

          {/* Velvety Ground Contact Shadows (anchored under desk legs & chair) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[3.5%] left-[6%] right-[10%] h-[9%] rounded-[100%] bg-slate-900/15 blur-xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[5%] left-[12%] right-[16%] h-[4%] rounded-[100%] bg-slate-900/18 blur-md"
          />

          {/* Floating Minimalist Glass Speech Bubble (positioned cleanly above laptop — NEVER covers fox's face!) */}
          {bubbleText && (
            <div
              style={{
                transform: `translate3d(${parallax.x * 0.4}px, ${parallax.y * 0.3}px, 0)`,
                transition: "transform 0.25s ease-out",
              }}
              className="pointer-events-none absolute left-[1%] top-[6%] z-30 max-w-[215px] animate-fade-in"
            >
              <div className="relative rounded-2xl border border-amber-400/40 bg-slate-950/92 px-3.5 py-2.5 text-left text-xs font-semibold leading-snug text-white shadow-[0_18px_40px_-14px_rgba(2,6,23,0.55)] backdrop-blur-md">
                {bubbleText}
                {/* Clean speech-bubble tail pointing right toward the Fox */}
                <span
                  aria-hidden="true"
                  className="absolute -right-1.5 bottom-3.5 h-3 w-3 rotate-45 border-r border-t border-amber-400/40 bg-slate-950/92"
                />
              </div>
            </div>
          )}

          {/* Grounded Interactive 3D Character Layer */}
          <div
            style={{
              transform: characterTransform,
              transformOrigin: "52% 90%",
              transition: "transform 0.36s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="relative z-10 h-full w-full"
          >
            <div
              className={`relative h-full w-full ${mood === "typing" ? "animate-fox-typing" : ""}`}
            >
              {/* Crisp Seamless Alpha-Transparent 3D Fox WebP (65 KB) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-hero-v3.webp"
                alt={
                  pl
                    ? "Interaktywny Lisek 3D CalcuPDF w okularach za biurkiem z laptopem i ofertami A4"
                    : "Interactive CalcuPDF 3D Fox in glasses at desk with laptop and A4 offers"
                }
                width={694}
                height={686}
                decoding="async"
                className="block h-full w-full object-contain drop-shadow-[0_18px_28px_rgba(15,23,42,0.12)]"
              />

              {/* Live Animated CalcuPDF Highlight & Typing Cursor inside the 3D Laptop Screen */}
              <svg
                aria-hidden="true"
                viewBox="0 0 694 686"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <defs>
                  <clipPath id="laptop-screen-clip">
                    <polygon points="81,226 209,218 232,330 114,342" />
                  </clipPath>
                  <linearGradient id="screen-glow-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.22" />
                    <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
                    <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.1" />
                  </linearGradient>
                </defs>

                {/* Live subtle active-row typing highlight bar inside the white A4 document on screen */}
                {mood === "typing" && (
                  <g clipPath="url(#laptop-screen-clip)">
                    <g transform="rotate(-3.6 155 280) skewX(11)">
                      <rect
                        x="94"
                        y="258"
                        width="110"
                        height="11"
                        rx="2"
                        fill="#F59E0B"
                        fillOpacity="0.2"
                        className="animate-screen-scan"
                      />
                    </g>
                    <polygon
                      points="81,226 209,218 232,330 114,342"
                      fill="url(#screen-glow-grad)"
                    />
                  </g>
                )}
              </svg>

              {/* Subtle warm glint sweeping cleanly across clear designer eyeglasses on hover/click */}
              {glintTick > 0 && (
                <div
                  key={glintTick}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[41.2%] top-[19%] z-20 h-[8.7%] w-[19.9%] overflow-hidden rounded-[18px]"
                >
                  <div className="h-full w-7 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-glass-glint" />
                </div>
              )}

              {/* Soft Amber Hover Glow on the A4 Document Stack */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute left-[55.8%] top-[49.5%] h-[10.5%] w-[26.5%] rounded-full bg-amber-400/40 blur-lg transition-opacity duration-300 ${
                  docsHover || mood === "guarding" ? "opacity-100" : "opacity-0"
                }`}
              />

              {/* Playful Mini CalcuPDF A4 Sheet that lifts up & snaps back when clicked! */}
              {guardTick > 0 && (
                <div
                  key={guardTick}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[60%] top-[44%] z-20 w-[16%] animate-doc-peek"
                >
                  <div className="rounded-md border border-slate-200 bg-white p-1.5 shadow-[0_14px_26px_-8px_rgba(15,23,42,0.35)]">
                    <div className="h-1.5 w-full rounded-[2px] bg-gradient-to-r from-amber-500 to-orange-500" />
                    <div className="mt-1.5 space-y-1">
                      <div className="h-0.5 w-4/5 rounded bg-slate-400" />
                      <div className="h-0.5 w-full rounded bg-slate-200" />
                      <div className="h-0.5 w-3/4 rounded bg-slate-200" />
                      <div className="mt-1 grid grid-cols-3 gap-0.5">
                        <div className="h-1 rounded-[1px] bg-slate-100" />
                        <div className="h-1 rounded-[1px] bg-slate-100" />
                        <div className="h-1 rounded-[1px] bg-amber-100" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Subtle Golden Tap Ripple on Stack when Fox guards it */}
              {guardTick > 0 && (
                <div
                  key={`ripple-${guardTick}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[66%] top-[52%] z-20 h-8 w-8 rounded-full border-2 border-amber-500 animate-paw-ripple"
                />
              )}
            </div>
          </div>

          {/* Invisible Interactive Hotspot #1: The Fox (Hover + Click) */}
          <button
            type="button"
            onMouseEnter={handleEnterFox}
            onMouseLeave={handleLeaveFox}
            onClick={handleClickFox}
            aria-label={
              pl
                ? "Interaktywny Lisek CalcuPDF — najedź lub kliknij"
                : "Interactive CalcuPDF Fox — hover or click"
            }
            className="absolute left-[31%] top-[2%] z-20 h-[56%] w-[45%] cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          />

          {/* Invisible Interactive Hotspot #2: The Stack of A4 Offers on the Desk */}
          <button
            type="button"
            onMouseEnter={() => setDocsHover(true)}
            onMouseLeave={() => setDocsHover(false)}
            onClick={handleClickDocs}
            aria-label={
              pl
                ? "Stos ofert A4 Liska — kliknij, żeby spróbować je wziąć"
                : "Fox's A4 offer stack — click to try grabbing them"
            }
            className="absolute left-[55.8%] top-[49.5%] z-30 h-[10.5%] w-[26.5%] cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          />
        </div>

        {/* Clean, Whisper-Subtle Status Micro-Caption Positioned BELOW the Desk */}
        <div className="mt-1 inline-flex items-center gap-2 rounded-full border border-slate-200/70 bg-white/75 px-3 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs backdrop-blur-sm">
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              mood === "typing"
                ? "bg-emerald-500"
                : mood === "guarding"
                  ? "bg-amber-500"
                  : "bg-sky-500"
            }`}
          />
          <span>{statusText}</span>
          {mood === "typing" && (
            <span aria-hidden="true" className="inline-flex items-center gap-0.5 ml-0.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  style={{
                    animation: `typingDot 1.2s ease-in-out ${i * 0.16}s infinite`,
                  }}
                  className="h-1 w-1 rounded-full bg-slate-400"
                />
              ))}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
