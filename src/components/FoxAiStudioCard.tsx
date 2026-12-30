"use client";

import React, { useState } from "react";
import { CheckCircle2, Clock, Tag, Truck } from "lucide-react";

interface FoxAiStudioCardProps {
  lang?: "pl" | "en";
  compact?: boolean;
}

type SampleTopicId = "dostawa" | "cennik" | "termin";

interface PreviewSample {
  id: SampleTopicId;
  chip: string;
  tileTitle: string;
  tileMeta: string;
  sourceLabel: string;
  q: string;
  a: string;
  accent: "teal" | "amber" | "slate";
}

const PREVIEW_SAMPLES: Record<"pl" | "en", readonly PreviewSample[]> = {
  pl: [
    {
      id: "dostawa",
      chip: "Dostawa",
      tileTitle: "Dostawa",
      tileMeta: "15 zł/km · gratis > 5 tys.",
      sourceLabel: "Kafelek: Dostawa",
      q: "Ile wynosi dziś dostawa za kilometr?",
      a: "Aktualna stawka dostawy to 15 zł/km netto (aktualizacja 26.12.2026). Przy zamówieniu powyżej 5 000 zł dostawa jest bezpłatna.",
      accent: "teal",
    },
    {
      id: "cennik",
      chip: "Cennik",
      tileTitle: "Cennik",
      tileMeta: "Montaż 250 zł/h netto",
      sourceLabel: "Kafelek: Cennik",
      q: "Ile kosztuje montaż i dojazd?",
      a: "Montaż podstawowy kosztuje 250 zł/h netto. Dojazd wyliczamy zgodnie z aktualną stawką z kafelka Dostawa.",
      accent: "amber",
    },
    {
      id: "termin",
      chip: "Termin",
      tileTitle: "Termin",
      tileMeta: "7-10 dni · 30% zaliczki",
      sourceLabel: "Kafelek: Termin",
      q: "Jaki jest czas realizacji zamówienia?",
      a: "Standardowy czas realizacji to 7-10 dni roboczych od akceptacji oferty i wpłaty 30% zaliczki.",
      accent: "slate",
    },
  ],
  en: [
    {
      id: "dostawa",
      chip: "Delivery",
      tileTitle: "Delivery",
      tileMeta: "15 PLN/km · free 5k+",
      sourceLabel: "Tile: Delivery",
      q: "What is your current delivery rate per km?",
      a: "Our current delivery rate is 15 PLN/km net (updated Dec 26, 2026). Orders over 5,000 PLN include free delivery.",
      accent: "teal",
    },
    {
      id: "cennik",
      chip: "Pricing",
      tileTitle: "Pricing",
      tileMeta: "Setup 250 PLN/h net",
      sourceLabel: "Tile: Pricing",
      q: "How much is standard installation?",
      a: "Standard installation is 250 PLN/h net. Travel cost is calculated using the live rate in your Delivery tile.",
      accent: "amber",
    },
    {
      id: "termin",
      chip: "Lead time",
      tileTitle: "Lead time",
      tileMeta: "7-10 days · 30% deposit",
      sourceLabel: "Tile: Lead time",
      q: "What is the standard production lead time?",
      a: "Standard lead time is 7-10 business days from quote approval and 30% deposit confirmation.",
      accent: "slate",
    },
  ],
};

function renderTopicIcon(id: SampleTopicId) {
  if (id === "dostawa") return <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  if (id === "cennik") return <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  return <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}

/**
 * CalcuPDF AI Studio Fox Visual Showcase (Chatbase + Zapier trace inspired):
 * Clicking any knowledge tile OR topic chip highlights the exact source rule
 * and shows live attribution inside the Fox reply bubble.
 */
export function FoxAiStudioCard({ lang = "pl", compact = false }: FoxAiStudioCardProps) {
  const pl = lang === "pl";
  const samples = pl ? PREVIEW_SAMPLES.pl : PREVIEW_SAMPLES.en;
  const [activeSampleId, setActiveSampleId] = useState<SampleTopicId>("dostawa");
  const activeSample = samples.find((s) => s.id === activeSampleId) ?? samples[0];

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 sm:p-6">
      {/* Clean unboxed editorial metadata bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-2.5 text-[11px] font-bold">
        <span className="inline-flex items-center gap-1.5 uppercase tracking-[0.12em] text-[#1F4E4A]">
          <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
          <span>{pl ? "Podgląd na żywo" : "Live preview"}</span>
        </span>
        <span className="text-[#A94D0E] tabular-nums">
          {pl ? "Do 200 kafelków wiedzy" : "Up to 200 knowledge tiles"}
        </span>
      </div>

      {/* Balanced AI Studio Fox artwork seamlessly blended onto warm surface */}
      <div className="mt-2.5 flex flex-col items-center">
        <div
          className={`relative mx-auto w-full select-none ${
            compact ? "max-w-[140px]" : "max-w-[158px] sm:max-w-[176px]"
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

      {/* Interactive Knowledge Tiles - synced directly to active chat topic */}
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {samples.map((tile) => {
          const isActive = tile.id === activeSample.id;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => setActiveSampleId(tile.id)}
              aria-pressed={isActive}
              className={`rounded-2xl border p-2.5 text-left transition-all cursor-pointer ${
                isActive
                  ? "border-[#E98636] bg-[#FFFBF5] ring-2 ring-[#E98636]/20 shadow-xs"
                  : "border-[#20252B]/8 bg-white hover:border-[#20252B]/25"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`flex items-center gap-1 text-[10.5px] font-extrabold ${
                    isActive
                      ? "text-[#9A4B11]"
                      : tile.accent === "teal"
                        ? "text-[#1F4E4A]"
                        : "text-[#4E5866]"
                  }`}
                >
                  {renderTopicIcon(tile.id)}
                  <span>{tile.tileTitle}</span>
                </span>
                {isActive && (
                  <span
                    className="h-2 w-2 rounded-full bg-[#E98636]"
                    aria-hidden="true"
                  />
                )}
              </div>
              <p className="mt-1 whitespace-nowrap text-[10.5px] font-semibold leading-snug text-[#20252B] tabular-nums">
                {tile.tileMeta}
              </p>
            </button>
          );
        })}
      </div>

      {/* Interactive Sample Conversation with Source Rule Attribution */}
      {!compact && (
        <div className="mt-3 space-y-2.5 rounded-2xl border border-[#20252B]/8 bg-white p-3.5 shadow-[0_6px_18px_-14px_rgba(32,37,43,0.18)]">
          <div className="space-y-1.5">
            <span className="block text-[10.5px] font-bold text-[#626C7A]">
              {pl ? "Sprawdź przykładowe pytanie:" : "Try a sample question:"}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {samples.map((item) => {
                const isActive = activeSample.id === item.id;
                return (
                  <button
                    key={`chip-${item.id}`}
                    type="button"
                    onClick={() => setActiveSampleId(item.id)}
                    className={`min-h-[36px] rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? "bg-[#FDF3E8] text-[#9A4B11] ring-1 ring-[#E98636]/55"
                        : "bg-[#FAF8F4] text-[#4E5866] hover:bg-[#EFEBE3] hover:text-[#20252B]"
                    }`}
                  >
                    {item.chip}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end pt-0.5">
            <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-[#20252B] px-3 py-2 text-[11.5px] font-medium text-white">
              {activeSample.q}
            </div>
          </div>

          <div className="flex items-start gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#20252B]/10 bg-[#FAF8F4]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-ai-avatar.webp"
                alt=""
                width={56}
                height={56}
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
            </div>
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="rounded-2xl rounded-tl-sm border border-[#20252B]/8 bg-[#FAF8F4] px-3 py-2 text-[11.5px] leading-relaxed text-[#20252B]">
                {activeSample.a}
              </div>
              <div className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                <CheckCircle2 className="h-3 w-3 text-[#15803D]" aria-hidden="true" />
                <span>
                  {pl ? `Źródło: ${activeSample.sourceLabel}` : `Source: ${activeSample.sourceLabel}`}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
