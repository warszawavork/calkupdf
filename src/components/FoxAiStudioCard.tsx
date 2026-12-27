"use client";

import React, { useState } from "react";
import { FileText, Tag, Truck } from "lucide-react";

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
 * Uniform warm editorial surface matching the Start screen Fox aesthetic
 * (`mix-blend-multiply` on pure solid white artwork, zero glow blobs or clipping)
 * paired with structured knowledge tiles and an interactive Q&A preview.
 */
export function FoxAiStudioCard({ lang = "pl", compact = false }: FoxAiStudioCardProps) {
  const pl = lang === "pl";
  const samples = pl ? PREVIEW_SAMPLES.pl : PREVIEW_SAMPLES.en;
  const [activeSampleId, setActiveSampleId] = useState<string>(samples[0].id);
  const activeSample = samples.find((s) => s.id === activeSampleId) ?? samples[0];

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] p-5 sm:p-6">
      {/* Clean unboxed editorial metadata bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3 text-[11px] font-bold">
        <span className="uppercase tracking-[0.12em] text-[#1F4E4A]">
          {pl ? "Podgląd Asystenta AI" : "AI Assistant Preview"}
        </span>
        <span className="text-[#A94D0E] tabular-nums">
          {pl ? "Do 200 kafelków wiedzy" : "Up to 200 knowledge tiles"}
        </span>
      </div>

      {/* Hero-style Seated AI Studio Fox seamlessly blended onto uniform warm surface */}
      <div className="mt-3 flex flex-col items-center">
        <div
          className={`relative mx-auto w-full select-none ${
            compact ? "max-w-[155px]" : "max-w-[188px] sm:max-w-[205px]"
          }`}
        >
          <div className="relative aspect-[705/833] w-full mix-blend-multiply">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/fox-scenes/fox-scene-ai-studio.jpg"
              alt={
                pl
                  ? "Lisek CalcuPDF w słuchawce AI siedzący na pufie z tabletem - Studio Asystentów AI"
                  : "CalcuPDF Fox wearing a minimalist AI headset sitting on a studio pouf with a tablet"
              }
              width={705}
              height={833}
              decoding="async"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          </div>
        </div>
      </div>

      {/* Structured Knowledge Tiles Summary */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#20252B]/8 bg-white p-2.5">
          <div className="flex items-center gap-1 text-[10.5px] font-extrabold text-[#1F4E4A]">
            <Truck className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{pl ? "Dostawa" : "Delivery"}</span>
          </div>
          <p className="mt-1 text-[11px] font-semibold leading-snug text-[#20252B]">
            {pl ? "15 zł/km · gratis od 5 tys." : "15 PLN/km · free 5k+"}
          </p>
        </div>
        <div className="rounded-2xl border border-[#20252B]/8 bg-white p-2.5">
          <div className="flex items-center gap-1 text-[10.5px] font-extrabold text-[#A94D0E]">
            <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{pl ? "Cennik" : "Pricing"}</span>
          </div>
          <p className="mt-1 text-[11px] font-semibold leading-snug text-[#20252B]">
            {pl ? "Montaż 250 zł/h netto" : "Setup 250 PLN/h net"}
          </p>
        </div>
        <div className="rounded-2xl border border-[#20252B]/8 bg-white p-2.5">
          <div className="flex items-center gap-1 text-[10.5px] font-extrabold text-[#1F4E4A]">
            <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{pl ? "PDF na kafelki" : "PDF to tiles"}</span>
          </div>
          <p className="mt-1 text-[11px] font-semibold leading-snug text-[#20252B]">
            {pl ? "Auto-reguły w 1 klik" : "Auto-rules in 1 click"}
          </p>
        </div>
      </div>

      {/* Interactive Clickable Sample Conversation Preview */}
      {!compact && (
        <div className="mt-3.5 space-y-2.5 rounded-2xl border border-[#20252B]/8 bg-white p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10.5px] font-bold text-[#626C7A]">
              {pl ? "Przykładowy temat:" : "Try topic:"}
            </span>
            {samples.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSampleId(item.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
            <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#20252B] px-3 py-2 text-[11.5px] font-medium text-white">
              {activeSample.q}
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#20252B]/10 bg-[#FAF8F4]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-scenes/fox-scene-ai-studio.jpg"
                alt=""
                width={56}
                height={66}
                decoding="async"
                className="h-full w-full object-cover object-[34%_10%] origin-[34%_16%] scale-[1.85] mix-blend-multiply"
              />
            </div>
            <div className="rounded-2xl rounded-tl-sm border border-[#20252B]/8 bg-[#FAF8F4] px-3 py-2 text-[11.5px] leading-relaxed text-[#20252B]">
              {activeSample.a}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
