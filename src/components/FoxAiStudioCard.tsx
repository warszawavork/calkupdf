"use client";

import React from "react";
import { CheckCircle2, FileText, Sparkles, Tag, Truck } from "lucide-react";

interface FoxAiStudioCardProps {
  lang?: "pl" | "en";
  compact?: boolean;
}

/**
 * CalcuPDF AI Studio Fox Visual Showcase:
 * Reuses the exact signature 3D Fox portrait (`fox-logo-3d.jpg`) blended seamlessly
 * into a warm Scandinavian studio frame surrounded by floating live Knowledge Tiles
 * and a sample customer Q&A exchange. Communicates the entire product value in < 2 seconds.
 */
export function FoxAiStudioCard({ lang = "pl", compact = false }: FoxAiStudioCardProps) {
  const pl = lang === "pl";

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

      {/* Top micro-header */}
      <div className="relative flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1F4E4A]/20 bg-white/85 px-2.5 py-1 text-[10.5px] font-extrabold text-[#1F4E4A] backdrop-blur-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-[#1F4E4A]" aria-hidden="true" />
          {pl ? "Podgląd Twojego Asystenta AI" : "Your AI Assistant Preview"}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#20252B] px-2.5 py-1 text-[10px] font-bold text-[#F5D6B8]">
          <Sparkles className="h-3 w-3 text-[#E98636]" aria-hidden="true" />
          {pl ? "Do 200 kafelków wiedzy" : "Up to 200 knowledge tiles"}
        </span>
      </div>

      {/* Center Stage: Signature 3D Fox + Floating Knowledge Cards */}
      <div className={`relative mt-4 grid grid-cols-1 items-center gap-4 ${compact ? "sm:grid-cols-[120px_1fr]" : "sm:grid-cols-[155px_1fr]"}`}>
        {/* Fox Portrait in Warm Arch Frame */}
        <div className="relative mx-auto flex flex-col items-center">
          <div
            className={`relative overflow-hidden rounded-3xl border border-[#E98636]/25 bg-white shadow-[0_14px_30px_-18px_rgba(32,37,43,0.28)] ${
              compact ? "h-28 w-28" : "h-36 w-36 sm:h-40 sm:w-40"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/fox-logo-3d.jpg"
              alt={
                pl
                  ? "Lisek CalcuPDF - mentor Studia Asystentów AI"
                  : "CalcuPDF Fox - AI Assistants Studio mentor"
              }
              width={512}
              height={512}
              decoding="async"
              className="h-full w-full object-cover object-top scale-105"
            />
          </div>
          <span className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white/90 px-2 py-0.5 text-[10px] font-extrabold text-[#20252B] shadow-sm border border-[#20252B]/8">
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
                {pl ? "PDF -> AI" : "PDF -> AI"}
              </span>
              <p className="mt-1 text-[11px] font-semibold text-[#20252B] leading-snug">
                {pl ? "Auto-reguły w 1 klik" : "Auto-rules in 1 click"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Realistic Sample Conversation Preview */}
      {!compact && (
        <div className="relative mt-4 space-y-2 rounded-2xl border border-[#20252B]/10 bg-white/95 p-3.5 shadow-sm">
          <div className="flex justify-end">
            <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#20252B] px-3 py-2 text-[11.5px] font-medium text-white">
              {pl
                ? "Ile wynosi dziś dostawa za kilometr?"
                : "What is your current delivery rate per km?"}
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FDF1E5] text-[#A94D0E] border border-[#E98636]/30">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div className="rounded-2xl rounded-tl-md bg-[#FAF8F4] border border-[#20252B]/8 px-3 py-2 text-[11.5px] leading-relaxed text-[#20252B]">
              {pl ? (
                <>
                  Aktualna stawka dostawy to <strong>15 zł/km netto</strong> (zgodnie z aktualizacją
                  z 26.12.2026). Przy zamówieniu powyżej <strong>5 000 zł</strong> dostawa jest bezpłatna.
                </>
              ) : (
                <>
                  Our current delivery rate is <strong>15 PLN/km net</strong> (updated Dec 26, 2026).
                  Orders over <strong>5,000 PLN</strong> include free delivery.
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
