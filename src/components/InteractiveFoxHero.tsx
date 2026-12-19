"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  FileStack,
  MousePointerClick,
  Zap,
} from "lucide-react";
import { Lang } from "@/lib/i18n";

interface InteractiveFoxHeroProps {
  lang: Lang;
  title1: string;
  titleAccent: string;
}

type FoxMood = "typing" | "looking" | "clicked" | "guarding";

/**
 * Flagship 2027 Interactive 3D Fox Hero ("Fiszka CalcuPDF"):
 * - Ultra-refined editorial typography with living metallic-amber gradient
 * - Executive frosted time-saving Bento strip (-1h/day · 3 min A4 PDF)
 * - Seamless alpha-transparent 3D Fox vignette floating directly on the luxury mesh
 * - Multi-layered 2027 animations: orbital studio halo, live CalcuPDF screen scanline,
 *   delicate rising keystroke glints, eyeglass shimmer, elastic click reactions,
 *   hover peek + spring grab-back A4 offer card ("Ejejejej, to moje oferty!")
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
  const [popTick, setPopTick] = useState(0);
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
    setParallax({ x: nx * 12, y: ny * 9 });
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
    setPopTick((n) => n + 1);
    setMood("clicked");
    scheduleBackToTyping(2900);
  };

  const handleClickDocs = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDiscovered((d) => ({ ...d, docs: true }));
    setGuardTick((n) => n + 1);
    setMood("guarding");
    scheduleBackToTyping(2550);
  };

  const clickRepliesPl = [
    "Zostaw papierologię mnie — ogarnę to w 3 minuty!",
    "Spróbuj dotknąć moich ofert A4 na biurku 😉",
    "Logo, pieczątka i znak wodny czekają w środku!",
  ];
  const clickRepliesEn = [
    "Leave the paperwork to me — ready in 3 minutes!",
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

  const characterTransform =
    mood === "looking"
      ? "translateY(-5px) scale(1.018)"
      : mood === "clicked"
        ? "translateY(-10px) scale(1.032) rotate(-0.9deg)"
        : mood === "guarding"
          ? "translateX(9px) translateY(-2px) scale(1.022) rotate(1.15deg)"
          : "translateY(0px) scale(1)";

  return (
    <div
      onMouseMove={handleStageMouseMove}
      onMouseLeave={handleStageMouseLeave}
      className="mx-auto mb-7 grid max-w-[1440px] grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-6"
    >
      {/* Left: 2k27 Executive Editorial Column */}
      <div className="text-center lg:col-span-6 lg:text-left">
        {/* Refined Studio Eyebrow */}
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/75 px-3.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-600 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.08)] backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.85)]" />
          {pl ? "CalcuPDF · Studio Dokumentów A4" : "CalcuPDF · A4 Document Studio"}
        </div>

        {/* Sculpted 2k27 Headline */}
        <h1 className="text-balance text-[34px] sm:text-5xl xl:text-[54px] font-extrabold tracking-[-0.038em] text-slate-950 leading-[1.04]">
          {title1}
          <span className="block mt-0.5 text-gradient-2k27 sm:whitespace-nowrap">
            {titleAccent}
          </span>
        </h1>

        {/* 2k27 Glass Bento Time-Savings Card */}
        <div className="mt-6 mx-auto lg:mx-0 max-w-lg overflow-hidden rounded-3xl border border-white/90 bg-white/75 p-4 shadow-[0_14px_40px_-18px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl">
          <div className="flex items-center gap-4 border-b border-slate-200/60 pb-3.5">
            <div className="flex flex-1 items-center gap-3 text-left">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl obsidian-2k27 text-amber-400">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xl font-extrabold tracking-tight text-slate-950 leading-none">
                  −1 godz.
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                  {pl ? "oszczędności dziennie" : "saved every day"}
                </div>
              </div>
            </div>

            <div className="h-9 w-px bg-slate-200/80" aria-hidden="true" />

            <div className="flex flex-1 items-center gap-3 text-left">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm">
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xl font-extrabold tracking-tight text-slate-950 leading-none">
                  3 min
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                  {pl ? "gotowy dokument A4" : "ready A4 document"}
                </div>
              </div>
            </div>
          </div>

          <p className="pt-3 text-left text-xs sm:text-[13px] font-medium text-slate-600 leading-relaxed">
            {pl ? (
              <>
                Tworząc dokumenty w{" "}
                <strong className="font-bold text-slate-950">CalcuPDF</strong>,
                Lisek oszczędza dziennie{" "}
                <strong className="font-bold text-amber-700">min. 1 godz.</strong>
                {" —\u00A0a\u00A0Ty?"}
              </>
            ) : (
              <>
                Creating documents in{" "}
                <strong className="font-bold text-slate-950">CalcuPDF</strong>,
                our Fox saves{" "}
                <strong className="font-bold text-amber-700">at least 1 hour a day</strong>{" "}
                — what about you?
              </>
            )}
          </p>
        </div>

        {/* Clean 2k27 CTA + Interactive Discovery Pills */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
          <Link
            href="/generator-ofert"
            className="group obsidian-2k27 inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-bold text-white ring-1 ring-inset ring-white/15 transition-all hover:-translate-y-0.5 hover:shadow-xl"
          >
            {pl ? "Stwórz ofertę A4" : "Create A4 quote"}
            <ArrowRight className="h-4 w-4 text-amber-400 transition-transform group-hover:translate-x-0.5" />
          </Link>

          <button
            type="button"
            onClick={handleClickFox}
            className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold backdrop-blur-md transition-all hover:-translate-y-0.5 ${
              discovered.fox
                ? "border-amber-300/90 bg-amber-50/85 text-amber-900 shadow-xs"
                : "border-slate-200/80 bg-white/75 text-slate-700 hover:border-amber-300 hover:bg-white"
            }`}
          >
            <MousePointerClick className="h-3.5 w-3.5 text-amber-600" />
            {pl ? "Kliknij Liska" : "Click Fox"}
          </button>

          <button
            type="button"
            onClick={handleClickDocs}
            className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold backdrop-blur-md transition-all hover:-translate-y-0.5 ${
              discovered.docs
                ? "border-emerald-300/90 bg-emerald-50/85 text-emerald-900 shadow-xs"
                : "border-slate-200/80 bg-white/75 text-slate-700 hover:border-amber-300 hover:bg-white"
            }`}
          >
            <FileStack className="h-3.5 w-3.5 text-amber-600" />
            {pl ? "Dotknij ofert A4" : "Touch A4 offers"}
          </button>
        </div>
      </div>

      {/* Right: Seamless Borderless 3D Fox Studio Vignette */}
      <div className="flex flex-col items-center justify-center lg:col-span-6">
        <div className="relative w-full max-w-[390px] sm:max-w-[450px] lg:max-w-[500px] aspect-[694/686] select-none">
          {/* Multi-layered Ambient Orbital Studio Glow */}
          <div
            aria-hidden="true"
            style={{
              transform: `translate3d(${parallax.x * -1.0}px, ${parallax.y * -0.9}px, 0)`,
              transition: "transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="pointer-events-none absolute inset-[6%] -z-0"
          >
            <div
              className={`h-full w-full rounded-full blur-3xl animate-fox-halo transition-colors duration-500 ${
                mood === "guarding"
                  ? "bg-gradient-to-tr from-amber-400/40 via-orange-300/30 to-rose-300/20"
                  : mood === "clicked"
                    ? "bg-gradient-to-tr from-amber-400/45 via-yellow-200/30 to-indigo-300/25"
                    : "bg-gradient-to-tr from-amber-300/35 via-orange-200/20 to-indigo-300/28"
              }`}
            />
          </div>

          {/* Velvety Ground Contact Shadows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[3.5%] left-[6%] right-[10%] h-[9%] rounded-[100%] bg-slate-900/14 blur-xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[5%] left-[12%] right-[16%] h-[4%] rounded-[100%] bg-slate-900/18 blur-md"
          />

          {/* Floating Minimalist Glass Speech Bubble (cleanly beside fox ear) */}
          {bubbleText && (
            <div
              style={{
                transform: `translate3d(${parallax.x * 0.45}px, ${parallax.y * 0.35}px, 0)`,
                transition: "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none absolute left-[1%] top-[6%] z-30 max-w-[225px] animate-fade-in"
            >
              <div className="relative rounded-2xl border border-amber-400/45 bg-slate-950/92 px-3.5 py-2.5 text-left text-xs font-semibold leading-snug text-white shadow-[0_18px_40px_-14px_rgba(2,6,23,0.58)] backdrop-blur-md">
                {bubbleText}
                <span
                  aria-hidden="true"
                  className="absolute -right-1.5 bottom-3.5 h-3 w-3 rotate-45 border-r border-t border-amber-400/45 bg-slate-950/92"
                />
              </div>
            </div>
          )}

          {/* Grounded Interactive 3D Character Layer */}
          <div
            style={{
              transform: characterTransform,
              transformOrigin: "52% 90%",
              transition: "transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="relative z-10 h-full w-full"
          >
            <div
              className={`relative h-full w-full ${mood === "typing" ? "animate-fox-typing" : ""}`}
            >
              {/* Crisp Seamless Alpha-Transparent 3D Fox WebP */}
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

              {/* Live Animated CalcuPDF Highlight inside the 3D Laptop Screen */}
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
                        fillOpacity="0.24"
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

              {/* Delicate Rising Keystroke Glints above the keyboard while typing */}
              {mood === "typing" && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[30%] top-[44%] h-8 w-16"
                >
                  {[
                    { left: "12%", delay: "0s", sx: "-6px" },
                    { left: "48%", delay: "0.75s", sx: "5px" },
                    { left: "78%", delay: "1.45s", sx: "10px" },
                  ].map((sp, i) => (
                    <span
                      key={i}
                      style={
                        {
                          left: sp.left,
                          bottom: 0,
                          animationDelay: sp.delay,
                          "--spark-x": sp.sx,
                        } as React.CSSProperties
                      }
                      className="absolute h-1.5 w-1.5 rounded-full bg-amber-400/90 shadow-[0_0_8px_rgba(245,158,11,0.9)] animate-key-spark"
                    />
                  ))}
                </div>
              )}

              {/* Subtle warm glint sweeping cleanly across eyeglasses on hover/click */}
              {glintTick > 0 && (
                <div
                  key={glintTick}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[41.2%] top-[19%] z-20 h-[8.7%] w-[19.9%] overflow-hidden rounded-[18px]"
                >
                  <div className="h-full w-7 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-glass-glint" />
                </div>
              )}

              {/* Floating "+1h" micro-toast popping on Fox click */}
              {popTick > 0 && (
                <div
                  key={`pop-${popTick}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[12%] top-[10%] z-30 rounded-full obsidian-2k27 px-2.5 py-1 text-[11px] font-extrabold text-amber-300 ring-1 ring-amber-400/40 animate-stat-pop"
                >
                  −1h / dzień
                </div>
              )}

              {/* Soft Amber Hover Glow on the A4 Document Stack */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute left-[55.8%] top-[49.5%] h-[10.5%] w-[26.5%] rounded-full bg-amber-400/45 blur-lg transition-opacity duration-300 ${
                  docsHover || mood === "guarding" ? "opacity-100" : "opacity-0"
                }`}
              />

              {/* Subtle corner peek on hover BEFORE clicking */}
              {docsHover && mood !== "guarding" && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[61%] top-[46.2%] z-20 w-[14%] -rotate-6 transition-all duration-200"
                >
                  <div className="rounded-sm border border-amber-300/80 bg-white p-1 shadow-md">
                    <div className="h-1 w-full rounded-[1px] bg-gradient-to-r from-amber-500 to-orange-500" />
                    <div className="mt-1 h-0.5 w-3/4 rounded bg-slate-300" />
                  </div>
                </div>
              )}

              {/* Playful Mini CalcuPDF A4 Sheet that lifts up & snaps back when clicked */}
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

          {/* Invisible Interactive Hotspot #1: The Fox */}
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

        {/* Clean Status Micro-Capsule Positioned BELOW the Desk */}
        <div
          className={`mt-1 inline-flex items-center gap-2 rounded-full border bg-white/80 px-3 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs backdrop-blur-md transition-colors ${
            mood === "guarding"
              ? "border-amber-300 text-amber-800"
              : "border-slate-200/80"
          }`}
        >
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
