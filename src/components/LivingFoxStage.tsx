"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Lang } from "@/lib/i18n";
import {
  computeDocsProximity,
  DocsProximityZone,
  FoxMood,
  FoxPose,
  getFoxBubblePayload,
  getFoxStatusLabel,
  getNextFoxPose,
  stepSpringValue,
} from "@/lib/foxHeroState";

interface LivingFoxStageProps {
  lang: Lang;
}

/**
 * CalcuPDF Fox Hero Visual Stage:
 * Preserves the exact original `/assets/fox-hero-exact.webp` illustration 100%
 * unchanged (zero redraw, zero recolor, zero CSS filters, zero overlaid face parts).
 * Adds strictly whole-asset compositor-only motion:
 * - gentle breathing and sway when idle
 * - damped spring 3D perspective tilt following the pointer (desktop / motion-safe)
 * - playful elastic hop and editorial bubble on click or document-stack proximity
 * - full `prefers-reduced-motion` compliance
 */
export function LivingFoxStage({ lang }: LivingFoxStageProps) {
  const pl = lang === "pl";
  const stageRef = useRef<HTMLDivElement>(null);
  const tiltLayerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const springActiveRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const targetsRef = useRef({ rx: 0, ry: 0, tx: 0, ty: 0 });
  const springsRef = useRef({
    rx: { value: 0, velocity: 0 },
    ry: { value: 0, velocity: 0 },
    tx: { value: 0, velocity: 0 },
    ty: { value: 0, velocity: 0 },
  });

  const [mood, setMood] = useState<FoxMood>("typing");
  const [pose, setPose] = useState<FoxPose>("wave");
  const [proximity, setProximity] = useState<DocsProximityZone>("far");
  const [stealAttempts, setStealAttempts] = useState(0);
  const [hopTick, setHopTick] = useState(0);
  const [showBubble, setShowBubble] = useState(false);

  const applyTiltTransform = () => {
    const el = tiltLayerRef.current;
    if (!el) return;
    const { rx, ry, tx, ty } = springsRef.current;
    el.style.transform = `perspective(1100px) rotateX(${rx.value.toFixed(2)}deg) rotateY(${ry.value.toFixed(2)}deg) translate3d(${tx.value.toFixed(2)}px, ${ty.value.toFixed(2)}px, 0px)`;
  };

  const startSpringLoop = () => {
    if (springActiveRef.current || reducedMotionRef.current) return;
    springActiveRef.current = true;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const t = targetsRef.current;
      const s = springsRef.current;
      s.rx = stepSpringValue(s.rx, t.rx, 150, 19, dt);
      s.ry = stepSpringValue(s.ry, t.ry, 150, 19, dt);
      s.tx = stepSpringValue(s.tx, t.tx, 150, 19, dt);
      s.ty = stepSpringValue(s.ty, t.ty, 150, 19, dt);

      applyTiltTransform();

      const settled =
        Math.abs(s.rx.value - t.rx) < 0.015 &&
        Math.abs(s.ry.value - t.ry) < 0.015 &&
        Math.abs(s.tx.value - t.tx) < 0.02 &&
        Math.abs(s.ty.value - t.ty) < 0.02 &&
        Math.abs(s.rx.velocity) < 0.02 &&
        Math.abs(s.ry.velocity) < 0.02 &&
        Math.abs(s.tx.velocity) < 0.02 &&
        Math.abs(s.ty.velocity) < 0.02;

      if (settled) {
        s.rx = { value: t.rx, velocity: 0 };
        s.ry = { value: t.ry, velocity: 0 };
        s.tx = { value: t.tx, velocity: 0 };
        s.ty = { value: t.ty, velocity: 0 };
        applyTiltTransform();
        springActiveRef.current = false;
        rafRef.current = null;
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      reducedMotionRef.current = mq.matches;
      if (mq.matches && tiltLayerRef.current) {
        targetsRef.current = { rx: 0, ry: 0, tx: 0, ty: 0 };
        springsRef.current = {
          rx: { value: 0, velocity: 0 },
          ry: { value: 0, velocity: 0 },
          tx: { value: 0, velocity: 0 },
          ty: { value: 0, velocity: 0 },
        };
        tiltLayerRef.current.style.transform = "";
      }
    };
    syncMotion();
    mq.addEventListener("change", syncMotion);
    return () => {
      mq.removeEventListener("change", syncMotion);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    };
  }, []);

  const scheduleBubbleHide = (ms = 5200) => {
    if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => {
      setShowBubble(false);
      setMood("typing");
      setProximity("far");
    }, ms);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || reducedMotionRef.current) return;
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5));
    const ny = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5));

    const zone = computeDocsProximity(e.clientX, e.clientY, rect);
    if (zone !== proximity) {
      setProximity(zone);
      if (zone === "touching") {
        setStealAttempts((n) => n + 1);
        setMood("guarding");
        setShowBubble(true);
        scheduleBubbleHide(4800);
      } else if (zone === "approaching") {
        setMood("reaching");
        setShowBubble(true);
        scheduleBubbleHide(4200);
      } else if (zone === "alert" && !showBubble) {
        setMood("alert");
      } else if (!showBubble) {
        setMood("looking");
      }
    }

    const leanBoostX = zone === "touching" ? 4.5 : zone === "approaching" ? 2.5 : 0;
    targetsRef.current = {
      rx: -ny * 5.2,
      ry: nx * 6.4,
      tx: nx * 6 + leanBoostX,
      ty: ny * 4.5,
    };
    startSpringLoop();
  };

  const handlePointerLeave = () => {
    targetsRef.current = { rx: 0, ry: 0, tx: 0, ty: 0 };
    startSpringLoop();
    setProximity("far");
    if (!showBubble) {
      setMood("typing");
    }
  };

  const handleFoxClick = () => {
    if (proximity === "touching") {
      setStealAttempts((n) => n + 1);
      setMood("guarding");
    } else {
      const next = getNextFoxPose(pose);
      setPose(next);
      setMood("clicked");
    }
    setHopTick((n) => n + 1);
    setShowBubble(true);
    scheduleBubbleHide(5600);
  };

  const bubble = showBubble
    ? getFoxBubblePayload({
        mood,
        pose,
        docsHover: proximity === "touching",
        docsProximity: proximity,
        stealAttempts,
        lang,
      })
    : null;

  const statusLabel = getFoxStatusLabel({
    mood,
    pose,
    docsHover: proximity === "touching",
    docsProximity: proximity,
    lang,
  });

  const isInteracting = showBubble || proximity !== "far" || mood !== "typing";

  return (
    <div
      ref={stageRef}
      data-testid="living-fox-stage"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="group relative w-full max-w-[600px] lg:max-w-[700px] select-none fox-dark-frame"
    >
      {/* Subtle warm editorial halo behind Lisek (compositor-only, reduced-motion safe) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 -z-10 rounded-[2.5rem] bg-radial from-[#E98636]/14 via-[#DCE8E6]/12 to-transparent blur-2xl motion-safe:animate-[pulse_8s_ease-in-out_infinite] motion-reduce:animate-none dark:from-[#DFA44C]/20 dark:via-[#DFA44C]/6"
      />

      {/* Editorial speech bubble placed cleanly above the desk corner, never covering Lisek's face */}
      {bubble && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-fox-speech-pop motion-reduce:animate-none absolute right-2 top-2 z-20 max-w-[260px] rounded-2xl border px-3.5 py-2.5 text-left text-xs shadow-[0_14px_30px_-14px_rgba(32,37,43,0.28)] sm:right-4 sm:top-3 sm:max-w-[280px] ${
            bubble.tone === "guard"
              ? "border-[#E98636]/45 bg-[#FDF2E7] text-[#20252B]"
              : bubble.tone === "cheer"
                ? "border-[#1F4E4A]/25 bg-[#DCE8E6] text-[#1F4E4A]"
                : "border-[#20252B]/12 bg-white text-[#20252B]"
          }`}
        >
          {bubble.badge && (
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#A94D0E]">
              {bubble.badge}
            </span>
          )}
          <p className="font-semibold leading-snug">{bubble.text}</p>
          {bubble.ctaLabel && bubble.ctaHref && (
            <Link
              href={bubble.ctaHref}
              className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#20252B] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#323A44]"
            >
              <span>{bubble.ctaLabel}</span>
              <ArrowRight className="h-3 w-3 text-[#E98636]" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      {/* Interactive whole-scene wrapper: damped spring 3D perspective tilt */}
      <button
        type="button"
        onClick={handleFoxClick}
        aria-label={
          pl
            ? "Lisek CalcuPDF przy biurku - kliknij, żeby przywitać się z Liskiem"
            : "CalcuPDF Fox at his desk - click to say hello to the Fox"
        }
        className="block w-full cursor-pointer rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E98636] focus-visible:ring-offset-4 focus-visible:ring-offset-[#F6F3EE]"
      >
        <div
          ref={tiltLayerRef}
          className="relative aspect-[934/754] w-full will-change-transform motion-reduce:!transform-none"
        >
          <div
            className={`relative h-full w-full mix-blend-multiply motion-reduce:animate-none ${
              hopTick > 0
                ? hopTick % 2 === 1
                  ? "animate-fox-click-hop"
                  : "animate-fox-click-hop-alt"
                : "animate-fox-idle-sway"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/fox-hero-exact.webp"
              alt={
                pl
                  ? "Lisek CalcuPDF w okularach przy drewnianym biurku z laptopem i stosem dokumentów A4"
                  : "CalcuPDF Fox in glasses at his wooden desk with a laptop and a stack of A4 documents"
              }
              width={934}
              height={754}
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain drop-shadow-[0_18px_28px_rgba(32,37,43,0.08)]"
            />
          </div>
        </div>
      </button>

      {/* Quiet status caption only while interacting */}
      <p
        aria-live="polite"
        className={`mt-1.5 text-center text-[11px] font-medium text-[#626C7A] transition-opacity duration-200 motion-reduce:transition-none ${
          isInteracting ? "opacity-100" : "opacity-0"
        }`}
      >
        {statusLabel}
      </p>
    </div>
  );
}
