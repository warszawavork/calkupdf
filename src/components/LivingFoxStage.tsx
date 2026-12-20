"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  computeDocsProximity,
  DocsProximityZone,
  FoxBubblePayload,
  FoxCtaTarget,
  FoxMood,
  FoxPose,
} from "@/lib/foxHeroState";
import { Lang } from "@/lib/i18n";

interface LivingFoxStageProps {
  mood: FoxMood;
  pose: FoxPose;
  docsHover: boolean;
  docsProximity: DocsProximityZone;
  stealAttempts: number;
  ctaTarget: FoxCtaTarget;
  glintTick: number;
  guardTick: number;
  popTick: number;
  bubble: FoxBubblePayload | null;
  lang: Lang;
  onEnterFox: () => void;
  onLeaveFox: () => void;
  onClickFox: () => void;
  onEnterDocs: () => void;
  onLeaveDocs: () => void;
  onClickDocs: (e: React.MouseEvent) => void;
  onDocsProximityChange: (zone: DocsProximityZone) => void;
  onBubbleHoverChange: (hovered: boolean) => void;
}

type FrameKey =
  | "typing"
  | "looking"
  | "reaching"
  | "guarding"
  | "smirk"
  | "glasses"
  | "wave";

const STUDIO_FRAMES: Record<
  FrameKey,
  {
    src: string;
    altPl: string;
    altEn: string;
  }
> = {
  typing: {
    src: "/assets/fox-v6-typing.webp",
    altPl: "Fotorealistyczny Lisek CalcuPDF w skórzanym fotelu przy biurku piszący na laptopie",
    altEn: "Photorealistic CalcuPDF Fox in a leather executive chair at his desk typing on a laptop",
  },
  looking: {
    src: "/assets/fox-v6-looking.webp",
    altPl: "Fotorealistyczny Lisek CalcuPDF spoglądający serdecznie na Ciebie znad laptopa",
    altEn: "Photorealistic CalcuPDF Fox looking warmly at you from behind his laptop",
  },
  reaching: {
    src: "/assets/fox-v6-reaching.webp",
    altPl: "Lisek CalcuPDF wyciąga łapkę po swój stos ofert i dokumentów A4 na biurku",
    altEn: "CalcuPDF Fox reaching his paw out across the desk to grab his stack of A4 documents",
  },
  guarding: {
    src: "/assets/fox-v6-guarding.webp",
    altPl: "Lisek CalcuPDF pilnuje swoich dokumentów A4 obiema łapkami",
    altEn: "CalcuPDF Fox guarding his stack of A4 documents under both paws",
  },
  smirk: {
    src: "/assets/fox-v6-smirk.webp",
    altPl: "Lisek CalcuPDF z figlarnym uśmiechem przytrzymuje swoje oferty A4 przed użytkownikiem",
    altEn: "CalcuPDF Fox with a cheeky smirk holding tight to his stack of A4 quotes",
  },
  glasses: {
    src: "/assets/fox-v6-glasses.webp",
    altPl: "Lisek CalcuPDF spokojnie poprawia okulary przy biurku",
    altEn: "CalcuPDF Fox calmly adjusting his eyeglasses at his desk",
  },
  wave: {
    src: "/assets/fox-v6-wave.webp",
    altPl: "Lisek CalcuPDF macha łapką z uśmiechem zza biurka",
    altEn: "CalcuPDF Fox warmly waving at you from behind his desk",
  },
};

const IDLE_SEQUENCE: ReadonlyArray<{ frame: FrameKey; ms: number }> = [
  { frame: "typing", ms: 5600 },
  { frame: "looking", ms: 2100 },
  { frame: "typing", ms: 6200 },
  { frame: "glasses", ms: 2000 },
  { frame: "typing", ms: 5400 },
  { frame: "wave", ms: 1700 },
];

function subscribeReducedMotion(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getReducedMotionSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Frameless Hyper-Realistic 3D Fox Stage:
 * - Preserves 100% of the exact 3D fox character across all 7 studio frames.
 * - Real-time 3-zone proximity radar triggers paw-reach (`reaching`) as cursor approaches
 *   the A4 document stack, escalating to snatch (`guarding`) and cheeky clamp (`smirk`).
 */
export function LivingFoxStage({
  mood,
  pose,
  docsHover,
  docsProximity,
  stealAttempts,
  ctaTarget,
  glintTick,
  guardTick,
  popTick,
  bubble,
  lang,
  onEnterFox,
  onLeaveFox,
  onClickFox,
  onEnterDocs,
  onLeaveDocs,
  onClickDocs,
  onDocsProximityChange,
  onBubbleHoverChange,
}: LivingFoxStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const tiltLayerRef = useRef<HTMLDivElement>(null);
  const pointerTiltRef = useRef({ x: 0, y: 0 });
  const lastProximityRef = useRef<DocsProximityZone>("far");
  const proximityCbRef = useRef(onDocsProximityChange);
  const [idleIndex, setIdleIndex] = useState(0);
  const [hydrateAllFrames, setHydrateAllFrames] = useState(false);
  const [isActiveView, setIsActiveView] = useState(true);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const pl = lang === "pl";

  useEffect(() => {
    proximityCbRef.current = onDocsProximityChange;
  }, [onDocsProximityChange]);

  // Pause idle pose cycling when stage is scrolled offscreen or tab is hidden
  useEffect(() => {
    const el = stageRef.current;
    let inView = true;
    const syncActive = () => setIsActiveView(inView && !document.hidden);

    const observer =
      el && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              inView = Boolean(entry?.isIntersecting);
              syncActive();
            },
            { threshold: 0.05 }
          )
        : null;
    if (el && observer) observer.observe(el);
    document.addEventListener("visibilitychange", syncActive);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", syncActive);
    };
  }, []);

  // Preload secondary studio poses quickly after initial paint so transitions are instant
  useEffect(() => {
    const timer = window.setTimeout(() => setHydrateAllFrames(true), 150);
    return () => window.clearTimeout(timer);
  }, []);

  const isReaching =
    (mood === "reaching" || docsProximity === "approaching") &&
    mood !== "guarding" &&
    !docsHover &&
    docsProximity !== "touching";

  const isGuarding =
    mood === "guarding" || docsHover || docsProximity === "touching";

  const isCtaCheer = mood === "cta-cheer" || ctaTarget !== null;

  // Calm organic living idle sequence while typing and visible
  useEffect(() => {
    if (
      mood !== "typing" ||
      docsHover ||
      docsProximity !== "far" ||
      isCtaCheer ||
      reducedMotion ||
      !isActiveView
    ) {
      return;
    }
    let idx = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      timer = setTimeout(() => {
        idx = (idx + 1) % IDLE_SEQUENCE.length;
        setIdleIndex(idx);
        step();
      }, IDLE_SEQUENCE[idx].ms);
    };
    step();
    return () => clearTimeout(timer);
  }, [mood, docsHover, docsProximity, isCtaCheer, reducedMotion, isActiveView]);

  const activeFrame: FrameKey = isGuarding
    ? stealAttempts >= 2
      ? "smirk"
      : "guarding"
    : isReaching
      ? "reaching"
      : isCtaCheer
        ? ctaTarget === "docs"
          ? "glasses"
          : "wave"
        : mood === "looking"
          ? "looking"
          : mood === "clicked"
            ? pose === "glasses" || pose === "think"
              ? "glasses"
              : "wave"
            : IDLE_SEQUENCE[idleIndex]?.frame ?? "typing";

  const isFastReaction = isReaching || isGuarding || isCtaCheer;
  const crossfadeDuration = isFastReaction ? "duration-200" : "duration-450";

  const microScale =
    mood === "clicked" && pose === "celebrate"
      ? 1.014
      : isGuarding
        ? 1.012
        : isReaching
          ? 1.008
          : isCtaCheer || mood === "looking"
            ? 1.006
            : 1;

  // Smooth cursor perspective tilt + 3-zone docs proximity radar via RAF
  useEffect(() => {
    const applyTransform = () => {
      const layer = tiltLayerRef.current;
      if (!layer) return;
      const tx = reducedMotion ? 0 : pointerTiltRef.current.y * -1.7;
      const ty = reducedMotion ? 0 : pointerTiltRef.current.x * 2.1;
      layer.style.transform = `perspective(1200px) rotateX(${tx}deg) rotateY(${ty}deg) scale(${microScale})`;
    };

    applyTransform();
    if (!isActiveView) return;

    let rafId = 0;
    const handleMove = (e: PointerEvent) => {
      // Touch taps are handled explicitly by click/tap handlers
      if (e.pointerType === "touch") return;
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();

      const nextZone = computeDocsProximity(e.clientX, e.clientY, rect);
      if (nextZone !== lastProximityRef.current) {
        lastProximityRef.current = nextZone;
        proximityCbRef.current(nextZone);
      }

      if (reducedMotion) return;

      pointerTiltRef.current.x = Math.max(
        -0.5,
        Math.min(0.5, (e.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width, 400))
      );
      pointerTiltRef.current.y = Math.max(
        -0.5,
        Math.min(0.5, (e.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height, 360))
      );
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          applyTransform();
        });
      }
    };

    const handleLeaveWindow = () => {
      if (lastProximityRef.current !== "far") {
        lastProximityRef.current = "far";
        proximityCbRef.current("far");
      }
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("blur", handleLeaveWindow);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("blur", handleLeaveWindow);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, isActiveView, microScale]);

  const reactionClass = reducedMotion
    ? ""
    : isGuarding
      ? guardTick % 2 === 0
        ? "animate-fox-guard-jolt"
        : "animate-fox-guard-jolt-alt"
      : isReaching
        ? "animate-fox-reach-lean"
        : isCtaCheer
          ? "animate-fox-cta-perk"
          : popTick > 0 && mood === "clicked"
            ? popTick % 2 === 0
              ? "animate-fox-pop-bounce"
              : "animate-fox-pop-bounce-alt"
            : activeFrame === "typing"
              ? "animate-fox-typing"
              : "";

  const keysToRender: FrameKey[] =
    hydrateAllFrames || activeFrame !== "typing"
      ? (Object.keys(STUDIO_FRAMES) as FrameKey[])
      : ["typing"];

  const isGuardBubble = bubble?.tone === "guard";

  return (
    <div
      ref={stageRef}
      data-testid="living-fox-stage"
      data-mood={mood}
      data-pose={pose}
      data-frame={activeFrame}
      data-proximity={docsProximity}
      data-guarding={isGuarding ? "true" : "false"}
      data-reaching={isReaching ? "true" : "false"}
      data-attempts={stealAttempts}
      className="relative w-full max-w-[560px] lg:max-w-[650px] select-none fox-dark-frame"
    >
      {/* Ambient dark-mode museum backlight halo (purely decorative, pointer-events-none) */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden dark:block absolute -inset-4 -z-10 rounded-[2.5rem] bg-radial from-[#DFA44C]/18 via-[#DFA44C]/6 to-transparent blur-2xl"
      />

      {/* Minimalist Editorial Speech Bubble */}
      {bubble && (
        <div
          key={`${bubble.text}-${bubble.badge ?? ""}`}
          role="status"
          aria-live="polite"
          data-testid="fox-speech-bubble"
          onMouseEnter={() => onBubbleHoverChange(true)}
          onMouseLeave={() => onBubbleHoverChange(false)}
          className={`${
            bubble.ctaHref ? "pointer-events-auto" : "pointer-events-none"
          } absolute left-[1.5%] top-[2.5%] sm:top-[3.5%] z-40 max-w-[184px] sm:max-w-[196px] animate-fox-speech-pop`}
        >
          <div
            className={`relative rounded-2xl border px-3 py-2 text-left backdrop-blur-md transition-colors ${
              isGuardBubble
                ? "border-amber-300/95 dark:border-[#E4AB52]/65 bg-white/98 dark:bg-[#11151D]/98 text-slate-900 dark:text-[#F6F5F2] shadow-[0_18px_38px_-14px_rgba(180,83,9,0.28)] dark:shadow-[0_20px_42px_-14px_rgba(0,0,0,0.92),0_0_0_1px_rgba(228,171,82,0.18)]"
                : "border-slate-200/90 dark:border-[#DFA44C]/40 bg-white/96 dark:bg-[#11151D]/96 text-slate-900 dark:text-[#F4F5F7] shadow-[0_14px_32px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_36px_-14px_rgba(0,0,0,0.85)]"
            }`}
          >
            {bubble.badge && (
              <div className="mb-1 text-[10px] font-bold tracking-wide text-amber-700 dark:text-[#E4AB52]">
                {bubble.badge}
              </div>
            )}
            <p className="text-[12px] sm:text-[12.5px] font-semibold leading-snug">
              {bubble.text}
            </p>
            {bubble.ctaHref && bubble.ctaLabel && (
              <Link
                href={bubble.ctaHref}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-[#E8BC73] hover:text-amber-900 dark:hover:text-[#F8E2B8] underline decoration-amber-400/60 underline-offset-3 transition-colors"
              >
                <span>{bubble.ctaLabel}</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}
            <span
              aria-hidden="true"
              className={`absolute -right-1.5 bottom-4 h-3 w-3 rotate-45 border-r border-t ${
                isGuardBubble
                  ? "border-amber-300/95 dark:border-[#E4AB52]/65 bg-white/98 dark:bg-[#11151D]/98"
                  : "border-slate-200/90 dark:border-[#DFA44C]/40 bg-white/96 dark:bg-[#11151D]/96"
              }`}
            />
          </div>
        </div>
      )}

      {/* Frameless 4:3 Studio Stack: mix-blend-multiply sits directly on the transformed stage */}
      <div
        ref={tiltLayerRef}
        style={{
          transform: `perspective(1200px) rotateX(0deg) rotateY(0deg) scale(${microScale})`,
          transition: "transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)",
          willChange: isActiveView && !reducedMotion ? "transform" : "auto",
        }}
        className={`relative aspect-[4/3] w-full mix-blend-multiply ${reactionClass}`}
      >
        {keysToRender.map((key) => {
          const frame = STUDIO_FRAMES[key];
          const isActive = key === activeFrame;
          return (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              key={key}
              src={frame.src}
              alt={pl ? frame.altPl : frame.altEn}
              width={1024}
              height={768}
              decoding="async"
              fetchPriority={key === "typing" ? "high" : "low"}
              aria-hidden={!isActive}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 h-full w-full object-contain transition-opacity ease-out ${crossfadeDuration} ${
                isActive ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
            />
          );
        })}

        {/* Subtle warm typing micro-sparks rising gently above the keyboard while working */}
        {activeFrame === "typing" && isActiveView && !reducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[46%] top-[44%] z-10 h-10 w-14"
          >
            <span
              className="animate-key-spark absolute left-2 bottom-0 h-1 w-1 rounded-full bg-amber-500/60"
              style={{ ["--spark-x" as string]: "-6px", animationDelay: "0s" }}
            />
            <span
              className="animate-key-spark absolute left-7 bottom-1 h-1.5 w-1.5 rounded-full bg-amber-400/50"
              style={{ ["--spark-x" as string]: "7px", animationDelay: "0.95s" }}
            />
            <span
              className="animate-key-spark absolute left-10 bottom-0 h-1 w-1 rounded-full bg-slate-500/40"
              style={{ ["--spark-x" as string]: "4px", animationDelay: "1.65s" }}
            />
          </div>
        )}

        {/* Crisp optical eyeglass lens glint when hovering, approaching docs, or clicking */}
        {glintTick > 0 && !reducedMotion && (
          <div
            key={`glint-${glintTick}`}
            aria-hidden="true"
            className="pointer-events-none absolute left-[29%] top-[17%] z-20 h-[11%] w-[25%] overflow-hidden rounded-[22px]"
          >
            <div className="h-full w-8 bg-gradient-to-r from-transparent via-white/75 to-transparent animate-glass-glint" />
          </div>
        )}

        {/* Subtle alert glow on the A4 stack while cursor is approaching */}
        {isReaching && !reducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[66%] top-[40%] z-15 h-[14%] w-[21%] rounded-full bg-amber-400/20 blur-md transition-opacity duration-200"
          />
        )}

        {/* Tactile paper draft swoosh gliding left toward the fox as he snatches the A4 stack */}
        {isGuarding && guardTick > 0 && !reducedMotion && (
          <div
            key={`swoosh-${guardTick}`}
            aria-hidden="true"
            className="pointer-events-none absolute left-[69%] top-[42%] z-20 h-7 w-11 rounded-[3px] border border-amber-500/45 bg-white/85 shadow-sm animate-doc-swoosh"
          >
            <div className="mx-1.5 mt-1.5 h-[2px] w-6 rounded bg-slate-300" />
            <div className="mx-1.5 mt-1 h-[2px] w-4 rounded bg-amber-400/70" />
          </div>
        )}

        {/* Subtle calm tap ripple directly over the A4 document stack */}
        {guardTick > 0 && !reducedMotion && (
          <div
            key={`ripple-${guardTick}`}
            aria-hidden="true"
            className="pointer-events-none absolute left-[73%] top-[44%] z-20 h-11 w-11 rounded-full border-2 border-amber-500/75 animate-paw-ripple"
          />
        )}
      </div>

      {/* Interactive Hotspot #1: The 3D Fox */}
      <button
        type="button"
        data-testid="fox-hotspot"
        onMouseEnter={onEnterFox}
        onMouseLeave={onLeaveFox}
        onClick={onClickFox}
        aria-label={
          pl
            ? "Interaktywny Lisek CalcuPDF — najedź, żeby spojrzał na Ciebie, lub kliknij, żeby zareagował"
            : "Interactive CalcuPDF Fox — hover to make him look at you, or click to trigger a reaction"
        }
        className="absolute left-[24%] top-[2%] z-20 h-[54%] w-[31%] cursor-pointer rounded-[42%] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
      />

      {/* Interactive Hotspot #2: The Stack of White A4 Documents on right side of desk */}
      <button
        type="button"
        data-testid="fox-docs-hotspot"
        onMouseEnter={onEnterDocs}
        onMouseLeave={onLeaveDocs}
        onClick={onClickDocs}
        aria-label={
          pl
            ? "Stos ofert i dokumentów A4 Liska — podejdź kursorem lub kliknij, żeby zobaczyć reakcję"
            : "Fox's A4 quotes & document stack — move cursor near or click to see his reaction"
        }
        className="absolute left-[64%] top-[37%] z-30 h-[19%] w-[24%] cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
      />
    </div>
  );
}
