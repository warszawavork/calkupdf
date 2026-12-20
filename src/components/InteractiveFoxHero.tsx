"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, Clock, Search, Zap } from "lucide-react";
import { Lang } from "@/lib/i18n";
import {
  DocsProximityZone,
  FoxCtaTarget,
  FoxMood,
  FoxPose,
  getFoxBubblePayload,
  getNextFoxPose,
} from "@/lib/foxHeroState";
import { LivingFoxStage } from "@/components/LivingFoxStage";
import { LiveNbpTicker } from "@/components/LiveNbpTicker";

interface InteractiveFoxHeroProps {
  lang: Lang;
  title1: string;
  titleAccent: string;
}

/**
 * CalcuPDF Quiet-Luxury Minimalist Hero:
 * - Left: editorial headline, 2-metric Chronograph card, focused primary CTA + quick launcher.
 * - Right: frameless hyper-realistic LivingFoxStage with proximity paw-reach & document defense.
 */
export function InteractiveFoxHero({
  lang,
  title1,
  titleAccent,
}: InteractiveFoxHeroProps) {
  const [mood, setMood] = useState<FoxMood>("typing");
  const [pose, setPose] = useState<FoxPose>("wave");
  const [hasClickedFox, setHasClickedFox] = useState(false);
  const [guardTick, setGuardTick] = useState(0);
  const [glintTick, setGlintTick] = useState(0);
  const [popTick, setPopTick] = useState(0);
  const [docsHover, setDocsHover] = useState(false);
  const [docsProximity, setDocsProximity] = useState<DocsProximityZone>("far");
  const [stealAttempts, setStealAttempts] = useState(0);
  const [ctaTarget, setCtaTarget] = useState<FoxCtaTarget>(null);
  const [bubbleHovered, setBubbleHovered] = useState(false);
  const [hasSavedWork, setHasSavedWork] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageTwoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastApproachBumpRef = useRef<number>(0);
  const pl = lang === "pl";

  useEffect(() => {
    const syncSavedWork = () => {
      try {
        let found = false;
        const ignoredKeys = new Set([
          "calcupdf_consent_v1",
          "calcupdf_lang",
          "calcupdf_theme_v1",
          "calcupdf_workspace_config_v1",
        ]);
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith("calcupdf_") && !ignoredKeys.has(key)) {
            found = true;
            break;
          }
        }
        setHasSavedWork(found);
      } catch {
        setHasSavedWork(false);
      }
    };

    const t = window.setTimeout(syncSavedWork, 0);
    window.addEventListener("calcupdf-consent-change", syncSavedWork);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("calcupdf-consent-change", syncSavedWork);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (stageTwoTimerRef.current) clearTimeout(stageTwoTimerRef.current);
    };
  }, [pl]);

  const scheduleBackToTyping = useCallback((ms: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setMood((prev) => (prev === "cta-cheer" ? prev : "typing"));
    }, ms);
  }, []);

  const handleEnterFox = useCallback(() => {
    if (mood === "typing") {
      setMood("looking");
      setGlintTick((n) => n + 1);
    }
  }, [mood]);

  const handleLeaveFox = useCallback(() => {
    if (mood === "looking") setMood("typing");
  }, [mood]);

  const handleClickFox = useCallback(() => {
    const nextPose = hasClickedFox ? getNextFoxPose(pose) : "wave";
    setHasClickedFox(true);
    setPose(nextPose);
    setGlintTick((n) => n + 1);
    setPopTick((n) => n + 1);
    setMood("clicked");
    scheduleBackToTyping(4200);
  }, [hasClickedFox, pose, scheduleBackToTyping]);

  const handleDocsProximityChange = useCallback(
    (zone: DocsProximityZone) => {
      setDocsProximity(zone);
      if (zone === "approaching") {
        if (timerRef.current) clearTimeout(timerRef.current);
        setGlintTick((n) => n + 1);
        setMood((prev) => (prev === "guarding" ? prev : "reaching"));
      } else if (zone === "touching") {
        if (timerRef.current) clearTimeout(timerRef.current);
        const now = Date.now();
        if (now - lastApproachBumpRef.current > 900) {
          lastApproachBumpRef.current = now;
          setStealAttempts((n) => n + 1);
        }
        setGuardTick((n) => n + 1);
        setGlintTick((n) => n + 1);
        setMood("guarding");
      } else if (zone === "far") {
        setMood((prev) => {
          if (prev === "reaching" || prev === "guarding") {
            // Give the user a calm grace window to read the bubble or click "Stwórz swoje"
            scheduleBackToTyping(bubbleHovered ? 3800 : 1450);
          }
          return prev;
        });
      }
    },
    [bubbleHovered, scheduleBackToTyping]
  );

  const handleEnterDocs = useCallback(() => {
    setDocsHover(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    const now = Date.now();
    if (now - lastApproachBumpRef.current > 900) {
      lastApproachBumpRef.current = now;
      setStealAttempts((n) => n + 1);
    }
    setGuardTick((n) => n + 1);
    setGlintTick((n) => n + 1);
    setMood("guarding");
  }, []);

  const handleLeaveDocs = useCallback(() => {
    setDocsHover(false);
    scheduleBackToTyping(bubbleHovered ? 3800 : 1500);
  }, [bubbleHovered, scheduleBackToTyping]);

  // Click / mobile tap: plays crisp 2-stage choreography (reaching paw -> snatching stack)
  const handleClickDocs = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (stageTwoTimerRef.current) clearTimeout(stageTwoTimerRef.current);
      if (timerRef.current) clearTimeout(timerRef.current);

      const alreadyGuarding = mood === "guarding" || docsHover;
      setStealAttempts((n) => n + 1);
      setGlintTick((n) => n + 1);

      if (alreadyGuarding) {
        setGuardTick((n) => n + 1);
        setMood("guarding");
        scheduleBackToTyping(4400);
        return;
      }

      // First flash the reaching paw (340ms), then snatch the stack under his paws
      setMood("reaching");
      stageTwoTimerRef.current = setTimeout(() => {
        setGuardTick((n) => n + 1);
        setMood("guarding");
        scheduleBackToTyping(4600);
      }, 340);
    },
    [mood, docsHover, scheduleBackToTyping]
  );

  const handleBubbleHoverChange = useCallback(
    (hovered: boolean) => {
      setBubbleHovered(hovered);
      if (hovered) {
        if (timerRef.current) clearTimeout(timerRef.current);
      } else if (
        docsProximity === "far" &&
        !docsHover &&
        (mood === "reaching" || mood === "guarding")
      ) {
        scheduleBackToTyping(1000);
      }
    },
    [docsProximity, docsHover, mood, scheduleBackToTyping]
  );

  const handleCtaEnter = useCallback((target: "offer" | "docs") => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setCtaTarget(target);
    setGlintTick((n) => n + 1);
    setMood("cta-cheer");
  }, []);

  const handleCtaLeave = useCallback(() => {
    setCtaTarget(null);
    setMood((prev) => (prev === "cta-cheer" ? "typing" : prev));
  }, []);

  const bubble = getFoxBubblePayload({
    mood,
    pose,
    docsHover,
    docsProximity,
    stealAttempts,
    ctaTarget,
    lang,
  });

  return (
    <div className="relative mx-auto mb-6 sm:mb-8 grid max-w-[1440px] grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-10">
      {/* Left: Quiet Luxury Editorial Column */}
      <div className="relative text-center lg:col-span-6 lg:text-left">
        <div className="mb-3 inline-flex items-center justify-center lg:justify-start gap-2.5 text-xs sm:text-[13px] font-semibold text-amber-800 dark:text-[#DFB36B]">
          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-px w-6 bg-gradient-to-r from-amber-600/80 to-amber-400/20 dark:from-[#E4AB52] dark:to-[#E4AB52]/20"
          />
          <span>
            {pl
              ? "Dokumenty A4 · KSeF FA(3) XML · Kalkulatory dla firm"
              : "A4 Documents · KSeF FA(3) XML · Business Calculators"}
          </span>
        </div>

        <h1 className="text-balance text-[34px] sm:text-5xl xl:text-[56px] font-extrabold tracking-[-0.038em] text-slate-950 dark:text-[#F6F5F2] leading-[1.06]">
          {title1}
          <span className="block mt-1 sm:mt-1.5 text-gradient-2k27 sm:whitespace-nowrap">
            {titleAccent}
          </span>
        </h1>

        {/* Ultra-Compact Minimalist 2-Metric Chronograph Plate */}
        <div className="mt-5 sm:mt-6 inline-flex items-center justify-center lg:justify-start divide-x divide-slate-200/90 dark:divide-white/10 rounded-2xl border border-slate-200/90 dark:border-[#DFA44C]/22 bg-white/95 dark:bg-[#111620]/95 px-4 py-2.5 sm:px-5 sm:py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_30px_-20px_rgba(15,23,42,0.16)] dark:shadow-[inset_0_1px_0_rgba(245,220,171,0.1),0_20px_40px_-22px_rgba(0,0,0,0.88)] max-w-full">
          <div className="flex items-center gap-2 pr-3.5 sm:pr-4">
            <Clock className="h-4 w-4 text-slate-900 dark:text-[#E5C17B] shrink-0" />
            <span className="text-[13px] sm:text-base font-extrabold tracking-tight text-slate-950 dark:text-[#F4F5F7] tabular-nums whitespace-nowrap">
              {pl ? "−1 godz." : "−1 hr"}
            </span>
            <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-[#9CA6B8] whitespace-nowrap">
              {pl ? "dziennie" : "daily"}
            </span>
          </div>

          <div className="flex items-center gap-2 pl-3.5 sm:pl-4">
            <Zap className="h-4 w-4 text-amber-600 dark:text-[#E4AB52] shrink-0" />
            <span className="text-[13px] sm:text-base font-extrabold tracking-tight text-slate-950 dark:text-[#F4F5F7] tabular-nums whitespace-nowrap">
              3 min
            </span>
            <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-[#9CA6B8] whitespace-nowrap">
              {pl ? "gotowy dokument" : "ready A4 doc"}
            </span>
          </div>
        </div>

        {/* Focused CTA Strip — hovering makes the Fox cheer from his desk */}
        <div className="mt-5 sm:mt-6 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
          <Link
            href="/generator-ofert"
            onMouseEnter={() => handleCtaEnter("offer")}
            onMouseLeave={handleCtaLeave}
            className="premium-cta group inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E9C37E] dark:via-[#DFA44C] dark:to-[#C98930] px-5 sm:px-6 py-3 text-xs sm:text-sm font-bold text-white dark:text-[#090B0F] shadow-[0_18px_36px_-14px_rgba(15,23,42,0.52)] dark:shadow-[0_18px_40px_-14px_rgba(223,164,76,0.48)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-900 dark:hover:brightness-105 whitespace-nowrap shrink-0"
          >
            <span>{pl ? "Stwórz ofertę A4" : "Create A4 quote"}</span>
            <ArrowRight className="h-4 w-4 text-amber-400 dark:text-[#090B0F] transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>

          <button
            type="button"
            onMouseEnter={() => handleCtaEnter("docs")}
            onMouseLeave={handleCtaLeave}
            onClick={() => {
              document
                .getElementById("generatory-dokumentow")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl border border-slate-200/95 dark:border-white/14 bg-white/95 dark:bg-[#121721] px-4 sm:px-5 py-3 text-xs sm:text-sm font-semibold text-slate-700 dark:text-[#E5E8EE] shadow-[0_4px_14px_-10px_rgba(15,23,42,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-300 dark:hover:border-[#DFA44C]/55 hover:bg-white dark:hover:bg-[#181F2C] hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{pl ? "Dokumenty i wzory A4" : "A4 Documents"}</span>
            <ArrowDown className="h-3.5 w-3.5 text-amber-700 dark:text-[#E4AB52]" />
          </button>

          {hasSavedWork && (
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById("moje-biurko")
                  ?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 underline decoration-emerald-300 dark:decoration-emerald-500/40 underline-offset-4 transition-colors hover:text-emerald-950 dark:hover:text-emerald-200 cursor-pointer"
            >
              <span>{pl ? "Wróć do zapisanych prac" : "Resume saved work"}</span>
              <ArrowDown className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Quiet Quick-Launcher & Live NBP Strip */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8] lg:justify-start">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("calcupdf-open-search"))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/12 bg-white/90 dark:bg-[#131822] px-2.5 py-1 font-semibold text-slate-700 dark:text-[#E4E7EC] hover:border-amber-400 dark:hover:border-[#DFA44C]/55 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
          >
            <Search className="h-3 w-3 text-amber-700 dark:text-[#E4AB52]" />
            <span>{pl ? "Szukaj narzędzia" : "Quick search"}</span>
            <kbd className="rounded bg-slate-100 dark:bg-white/10 px-1 py-0.5 font-mono text-[10px] text-slate-500 dark:text-[#C5CCD8]">
              Ctrl+K
            </kbd>
          </button>
          <Link href="/generator-faktur" className="hover:text-slate-950 dark:hover:text-[#F5E6C8] underline-offset-2 hover:underline">
            {pl ? "Faktura VAT" : "VAT Invoice"}
          </Link>
          <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>
          <Link href="/generator-cmr" className="hover:text-slate-950 dark:hover:text-[#F5E6C8] underline-offset-2 hover:underline">
            CMR
          </Link>
          <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>
          <Link href="/kalkulator-wynagrodzen" className="hover:text-slate-950 dark:hover:text-[#F5E6C8] underline-offset-2 hover:underline">
            {pl ? "Wynagrodzenia" : "Salary"}
          </Link>
          <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>
          <Link href="/protokol-odbioru" className="hover:text-slate-950 dark:hover:text-[#F5E6C8] underline-offset-2 hover:underline">
            {pl ? "Protokół" : "Protocol"}
          </Link>
        </div>

        <LiveNbpTicker lang={lang} />
      </div>

      {/* Right: Pure Frameless Photorealistic 3D Fox Stage — no z-index isolation so multiply blends seamlessly */}
      <div className="relative flex flex-col items-center justify-center lg:col-span-6">
        <LivingFoxStage
          mood={mood}
          pose={pose}
          docsHover={docsHover}
          docsProximity={docsProximity}
          stealAttempts={stealAttempts}
          ctaTarget={ctaTarget}
          glintTick={glintTick}
          guardTick={guardTick}
          popTick={popTick}
          bubble={bubble}
          lang={lang}
          onEnterFox={handleEnterFox}
          onLeaveFox={handleLeaveFox}
          onClickFox={handleClickFox}
          onEnterDocs={handleEnterDocs}
          onLeaveDocs={handleLeaveDocs}
          onClickDocs={handleClickDocs}
          onDocsProximityChange={handleDocsProximityChange}
          onBubbleHoverChange={handleBubbleHoverChange}
        />
      </div>
    </div>
  );
}
