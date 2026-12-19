"use client";

import React, { useEffect, useState } from "react";
import { Clock, Sparkles, CheckCircle2, FileSpreadsheet, FileWarning, FileText } from "lucide-react";
import { Lang } from "@/lib/i18n";

interface InteractiveFoxHeroProps {
  lang: Lang;
  title1: string;
  titleAccent: string;
}

/**
 * 3-Scene Animated 3D Mini-Story Hero:
 * Scene 0: Chaos of manual paperwork (24h wasted)
 * Scene 1: 3D Fox with CalcuPDF organizes everything automatically
 * Scene 2: Crisp A4 PDF ready in 3 minutes (24h -> 3 min!)
 */
export function InteractiveFoxHero({
  lang,
  title1,
  titleAccent,
}: InteractiveFoxHeroProps) {
  const [scene, setScene] = useState<0 | 1 | 2>(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  useEffect(() => {
    const timer = setInterval(() => {
      setScene((s) => ((s + 1) % 3) as 0 | 1 | 2);
    }, 3600);
    return () => clearInterval(timer);
  }, []);

  const pl = lang === "pl";
  const scenes = [
    {
      badge: pl ? "01 · Chaos ręcznej pracy" : "01 · Manual Paperwork Chaos",
      time: "24h",
      timeColor: "text-rose-400",
      caption: pl
        ? "Ręczne przepisywanie tabelek, cen i danych zabiera cały dzień…"
        : "Manual typing across spreadsheets and docs wastes your whole day…",
    },
    {
      badge: pl ? "02 · Lisek CalcuPDF porządkuje" : "02 · CalcuPDF Fox Organizes",
      time: "⚡ Auto",
      timeColor: "text-amber-400",
      caption: pl
        ? "Lisek 3D składa logo, VAT, obliczenia i układ A4 w jedną całość."
        : "3D Fox aligns your logo, VAT, totals, and A4 layout automatically.",
    },
    {
      badge: pl ? "03 · Gotowy PDF A4" : "03 · Crisp A4 PDF Ready",
      time: "3 min",
      timeColor: "text-emerald-400",
      caption: pl
        ? "Zamiast 24 godzin — profesjonalny dokument gotowy w 3 minuty."
        : "Instead of 24 hours — a client-ready A4 PDF in 3 minutes.",
    },
  ];

  const current = scenes[scene];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({ rx: (0.5 - y) * 10, ry: (x - 0.5) * 12 });
  };

  return (
    <div className="mx-auto mb-7 grid max-w-[1440px] grid-cols-1 items-center gap-6 lg:grid-cols-12">
      {/* Left: Clean Premium Headline */}
      <div className="text-center lg:col-span-6 lg:text-left">
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.08]">
          {title1}
          <span className="bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent">
            {titleAccent}
          </span>
        </h1>
        <p className="mt-3 text-sm sm:text-base font-medium text-slate-500 max-w-xl mx-auto lg:mx-0 leading-relaxed">
          {pl
            ? "Przestań tracić godziny na ręczne tabelki. Lisek CalcuPDF układa oferty, faktury, umowy i kosztorysy A4 w kilka minut."
            : "Stop wasting hours on manual formatting. CalcuPDF Fox turns quotes, invoices, contracts, and estimates into crisp A4 PDFs in minutes."}
        </p>

        {/* Interactive Scene Switcher Pills */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
          {[
            { idx: 0 as const, label: pl ? "1. Chaos (24h)" : "1. Chaos (24h)" },
            { idx: 1 as const, label: pl ? "2. Lisek 3D" : "2. 3D Fox" },
            { idx: 2 as const, label: pl ? "3. Gotowy PDF (3 min)" : "3. Ready PDF (3 min)" },
          ].map((btn) => (
            <button
              key={btn.idx}
              type="button"
              onClick={() => setScene(btn.idx)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition-all ${
                scene === btn.idx
                  ? "bg-slate-900 text-amber-300 shadow-sm"
                  : "border border-slate-200 bg-white/80 text-slate-600 hover:bg-white"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Right: 3D Animated Mini-Story Stage */}
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        style={{ perspective: "900px" }}
        className="lg:col-span-6"
      >
        <div
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition: "transform 0.2s ease-out",
          }}
          className="obsidian-2k27 relative overflow-hidden rounded-3xl p-5 sm:p-6 text-white ring-1 ring-inset ring-white/15"
        >
          {/* Ambient 3D Glow */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full blur-3xl transition-colors duration-700 ${
              scene === 0
                ? "bg-rose-500/25"
                : scene === 1
                  ? "bg-amber-500/35"
                  : "bg-emerald-500/30"
            }`}
          />

          {/* Top Status Bar */}
          <div className="relative mb-4 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-200">
              <Sparkles className="h-3 w-3 text-amber-400" />
              {current.badge}
            </span>
            <span
              className={`inline-flex items-center gap-1 font-mono text-sm font-extrabold ${current.timeColor}`}
            >
              <Clock className="h-3.5 w-3.5" />
              {current.time}
            </span>
          </div>

          {/* 3D Animated Visual Stage */}
          <div className="relative flex h-36 items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-950/60 px-4 sm:px-6 overflow-hidden">
            {/* Left: Scattered Chaos Cards (collapse into Fox in Scene 1 & 2) */}
            <div
              className={`flex flex-col gap-1.5 transition-all duration-700 ${
                scene === 0
                  ? "opacity-100 translate-x-0"
                  : "opacity-25 translate-x-6 scale-90"
              }`}
            >
              <div className="-rotate-6 rounded-lg border border-rose-400/30 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-200 flex items-center gap-1.5">
                <FileWarning className="h-3 w-3" />
                Excel_v7_final.xlsx
              </div>
              <div className="rotate-3 rounded-lg border border-slate-500/30 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-slate-300 flex items-center gap-1.5">
                <FileSpreadsheet className="h-3 w-3" />
                Ręczne VAT &amp; ceny
              </div>
            </div>

            {/* Center: 3D Fox Medallion */}
            <div className="relative z-10 flex flex-col items-center">
              <div
                className={`relative h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-2xl border-2 bg-white shadow-xl transition-all duration-500 ${
                  scene === 1
                    ? "scale-110 border-amber-400 ring-4 ring-amber-400/30"
                    : scene === 2
                      ? "scale-105 border-emerald-400 ring-4 ring-emerald-400/20"
                      : "scale-95 border-white/30"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-logo-3d.jpg?v=3"
                  alt="Lisek 3D CalcuPDF"
                  width={96}
                  height={96}
                  className="h-full w-full object-cover scale-110"
                />
              </div>
            </div>

            {/* Right: Clean Finished A4 PDF Card (lights up in Scene 2!) */}
            <div
              className={`transition-all duration-700 ${
                scene === 2
                  ? "opacity-100 scale-105 translate-x-0"
                  : "opacity-30 scale-90 -translate-x-4"
              }`}
            >
              <div className="w-24 sm:w-28 rounded-xl border border-emerald-400/50 bg-white p-2.5 text-slate-900 shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                  <FileText className="h-3.5 w-3.5 text-amber-600" />
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[8px] font-extrabold text-emerald-700">
                    PDF A4
                  </span>
                </div>
                <div className="mt-1.5 space-y-1">
                  <div className="h-1.5 w-3/4 rounded bg-slate-800" />
                  <div className="h-1 w-full rounded bg-slate-200" />
                  <div className="h-1 w-5/6 rounded bg-slate-200" />
                </div>
                <div className="mt-2 flex items-center gap-1 text-[9px] font-extrabold text-emerald-600">
                  <CheckCircle2 className="h-3 w-3" />
                  Gotowe · 3 min
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Story Caption + Progress Bar */}
          <div className="relative mt-3 flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-slate-300">
              {current.caption}
            </p>
            <div className="flex shrink-0 items-center gap-1">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    scene === i ? "w-5 bg-amber-400" : "w-1.5 bg-white/25"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
