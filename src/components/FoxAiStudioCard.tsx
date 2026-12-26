"use client";

import React, { useState } from "react";
import { CheckCircle2, FileText, Sparkles, Tag, Truck } from "lucide-react";

interface FoxAiStudioCardProps {
  lang?: "pl" | "en";
  compact?: boolean;
}

const PREVIEW_SAMPLES = {
  pl: [
    {
      id: "dostawa",
      chip: "Dostawa",
      q: "Ile wynosi dziś dostawa za kilometr?",
      a: "Aktualna stawka dostawy to 15 zł/km netto (zgodnie z aktualizacją z 26.12.2026). Przy zamówieniu powyżej 5 000 zł dostawa jest bezpłatna.",
    },
    {
      id: "cennik",
      chip: "Cennik",
      q: "Ile kosztuje montaż i dojazd serwisowy?",
      a: "Montaż podstawowy kosztuje 250 zł/h netto, a dojazd serwisowy 150 zł netto. Pełną wycenę przygotujemy po podaniu zakresu prac.",
    },
    {
      id: "termin",
      chip: "Termin",
      q: "Jaki jest czas realizacji zamówienia?",
      a: "Standardowy czas realizacji to 7-10 dni roboczych od akceptacji oferty i wpłaty 30% zaliczki.",
    },
  ],
  en: [
    {
      id: "dostawa",
      chip: "Delivery",
      q: "What is your current delivery rate per km?",
      a: "Our current delivery rate is 15 PLN/km net (updated Dec 26, 2026). Orders over 5,000 PLN include free delivery.",
    },
    {
      id: "cennik",
      chip: "Pricing",
      q: "How much is installation and service callout?",
      a: "Standard installation is 250 PLN/h net and service callout is 150 PLN net. Share your scope for an exact quote.",
    },
    {
      id: "termin",
      chip: "Lead time",
      q: "What is the standard production lead time?",
      a: "Standard lead time is 7-10 business days from quote approval and 30% deposit confirmation.",
    },
  ],
} as const;

/**
 * CalcuPDF AI Studio Fox Visual Showcase:
 * Blends the signature 3D Fox portrait (`fox-logo-3d.jpg`) seamlessly via `mix-blend-multiply`
 * into a warm Scandinavian studio frame surrounded by floating live Knowledge Tiles
 * and an interactive clickable Q&A preview.
 */
export function FoxAiStudioCard({ lang = "pl", compact = false }: FoxAiStudioCardProps) {
  const pl = lang === "pl";
  const samples = pl ? PREVIEW_SAMPLES.pl : PREVIEW_SAMPLES.en;
  const [activeSampleId, setActiveSampleId] = useState<string>(samples[0].id);
  const activeSample = samples.find((s) => s.id === activeSampleId) ?? samples[0];

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#20252B]/10 bg-gradient-to-br from-[#FAF8F4] via-[#FDF5EC] to-[#F3EDE2] p-5 sm:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
      {/* Subtle architectural warm glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-[#E98636]/14 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -left-10 h-36 w-36 rounded-full bg-[#1F4E4A]/10 blur-2xl"
      />

      {/* Top micro-header - clean contrast on both mobile 390px and desktop */}
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1F4E4A]/25 bg-[#DCE8E6] px-2.5 py-1 text-[10.5px] font-extrabold text-[#1F4E4A]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#1F4E4A]" aria-hidden="true" />
          <span>{pl ? "Podgląd Asystenta AI" : "AI Assistant Preview"}</span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#20252B] px-2.5 py-1 text-[10px] font-bold text-[#F5D6B8]">
          <Sparkles className="h-3 w-3 text-[#E98636]" aria-hidden="true" />
          <span>{pl ? "Do 200 kafelków wiedzy" : "Up to 200 knowledge tiles"}</span>
        </span>
      </div>

      {/* Center Stage: Super-Natural 3D Fox + Floating Knowledge Cards */}
      <div className={`relative mt-4 grid grid-cols-1 items-center gap-4 ${compact ? "sm:grid-cols-[140px_1fr]" : "sm:grid-cols-[185px_1fr]"}`}>
        {/* Seamless Blended 3D Fox Character (zero sticker borders, grounded studio shadow) */}
        <div className="group relative mx-auto flex flex-col items-center">
          <div
            className={`relative flex items-center justify-center ${
              compact ? "h-32 w-32" : "h-40 w-40 sm:h-48 sm:w-48"
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-full bg-[#E98636]/14 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 left-1/2 h-3.5 w-3/4 -translate-x-1/2 rounded-full bg-[#20252B]/14 blur-md"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/fox-scenes/fox-scene-phone.jpg"
              alt={
                pl
                  ? "Lisek CalcuPDF - mentor Studia Asystentów AI rozmawiający z klientem"
                  : "CalcuPDF Fox - AI Assistants Studio mentor talking with a client"
              }
              width={512}
              height={512}
              decoding="async"
              className="relative h-full w-full object-contain mix-blend-multiply fox-scene-seamless animate-fox-scene-float transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
            />
          </div>
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold text-[#20252B] shadow-sm border border-[#20252B]/10">
            <CheckCircle2 className="h-3 w-3 text-[#1F4E4A]" aria-hidden="true" />
            {pl ? "Uczy się z Twoich kafelków" : "Learns from your tiles"}
          </span>
        </div>

        {/* Floating Knowledge Tiles Stack */}
        <div className="space-y-2">
          <div className="rounded-2xl border border-[#20252B]/10 bg-white/92 p-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#DCE8E6] px-2 py-0.5 text-[10px] font-extrabold text-[#1F4E4A]">
                <Truck className="h-3 w-3" aria-hidden="true" />
                {pl ? "Dostawa" : "Delivery"}
              </span>
              <span className="text-[10px] font-semibold text-[#626C7A]">2026-12-26</span>
            </div>
            <p className="mt-1.5 text-xs font-bold text-[#20252B]">
              {pl
                ? "Koszt dostawy: 15 zł/km · darmowa od 5 000 zł"
                : "Delivery rate: 15 PLN/km · free over 5,000 PLN"}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-[#20252B]/10 bg-white/88 p-2.5 shadow-sm">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#A94D0E]">
                <Tag className="h-3 w-3" aria-hidden="true" />
                {pl ? "Cennik" : "Pricing"}
              </span>
              <p className="mt-1 text-[11px] font-semibold text-[#20252B] leading-snug">
                {pl ? "Montaż 250 zł/h netto" : "Setup 250 PLN/h net"}
              </p>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-white/88 p-2.5 shadow-sm">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#1F4E4A]">
                <FileText className="h-3 w-3" aria-hidden="true" />
                {pl ? "PDF na kafelki" : "PDF to tiles"}
              </span>
              <p className="mt-1 text-[11px] font-semibold text-[#20252B] leading-snug">
                {pl ? "Auto-reguły w 1 klik" : "Auto-rules in 1 click"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Clickable Sample Conversation Preview */}
      {!compact && (
        <div className="relative mt-4 space-y-2.5 rounded-2xl border border-[#20252B]/10 bg-white/95 p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#626C7A]">
              {pl ? "Kliknij temat:" : "Try topic:"}
            </span>
            {samples.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSampleId(item.id)}
                className={`rounded-lg px-2 py-0.5 text-[10.5px] font-extrabold transition-colors cursor-pointer ${
                  activeSample.id === item.id
                    ? "bg-[#20252B] text-white"
                    : "bg-[#FAF8F4] text-[#4E5866] hover:bg-[#EFEBE3] hover:text-[#20252B]"
                }`}
              >
                {item.chip}
              </button>
            ))}
          </div>

          <div className="flex justify-end">
            <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#20252B] px-3 py-2 text-[11.5px] font-medium text-white">
              {activeSample.q}
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FDF1E5] text-[#A94D0E] border border-[#E98636]/30">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div className="rounded-2xl rounded-tl-md bg-[#FAF8F4] border border-[#20252B]/8 px-3 py-2 text-[11.5px] leading-relaxed text-[#20252B]">
              {activeSample.a}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
