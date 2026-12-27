"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Bot, Inbox, Sparkles } from "lucide-react";
import type { Lang } from "@/lib/i18n";

export function HomeAiAssistantsSection({ lang = "pl" }: { lang?: Lang }) {
  const pl = lang === "pl";

  return (
    <section
      id="asystenci-ai"
      className="relative mt-7 sm:mt-8 scroll-mt-32 sm:scroll-mt-24 overflow-hidden rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 sm:p-5 lg:px-6 lg:py-5 shadow-[0_14px_32px_-24px_rgba(32,37,43,0.14)]"
    >
      <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-8">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[11.5px] font-bold text-[#4E5866]">
            <span className="font-extrabold text-[#A94D0E] tabular-nums">04.</span>
            <span>
              {pl
                ? "Do 200 kafelków wiedzy · 100 odp./dzień po zalogowaniu"
                : "Up to 200 knowledge tiles · 100 replies/day signed in"}
            </span>
          </div>

          <h2 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-[#20252B]">
            {pl ? "Studio Asystentów AI" : "AI Assistants Studio"}
          </h2>

          <p className="mt-1.5 max-w-2xl text-xs sm:text-[13.5px] leading-relaxed text-[#4E5866]">
            {pl
              ? "Skonfiguruj własnego Asystenta AI dla swojej firmy (7 presetów branżowych): wklej PDF lub tekst, a system sam wyciągnie kafelki wiedzy z cenami, terminami i regułami do codziennego czatu."
              : "Configure your own business AI Assistant (7 industry presets): paste a PDF or text to extract knowledge tiles with prices, lead times, and rules for daily chat."}
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <Link
              href="/asystenci-ai"
              className="group inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white shadow-[0_10px_20px_-12px_rgba(32,37,43,0.45)] transition-all hover:-translate-y-0.5 hover:bg-[#2F3640] whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>{pl ? "Otwórz Studio Asystentów AI" : "Open AI Assistants Studio"}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#E98636] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              href="/asystenci-ai/sprawy"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#A94D0E]/60 hover:bg-[#FDFBF7] whitespace-nowrap shrink-0"
            >
              <Inbox className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
              <span>{pl ? "Skrzynka spraw i leadów" : "Cases & Leads Inbox"}</span>
            </Link>
          </div>
        </div>

        {/* Distinct seated AI Studio Fox with minimalist headset & tablet seamlessly blended onto #FAF8F4 */}
        <div className="flex items-center justify-center lg:col-span-4 lg:justify-end lg:pr-8 xl:pr-12">
          <div className="relative w-full max-w-[156px] sm:max-w-[172px] lg:max-w-[184px] select-none">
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
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="relative mt-3 grid grid-cols-1 gap-2.5 border-t border-[#20252B]/8 pt-3.5 sm:grid-cols-3">
        <Link
          href="/asystenci-ai"
          className="group flex items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-white/90 p-3 transition-all hover:-translate-y-0.5 hover:border-[#E98636]/75 hover:bg-white hover:shadow-sm"
        >
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FDF1E5] text-[#A94D0E]">
            <Bot className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[13px] font-extrabold text-[#20252B]">
              {pl ? "1. Kreator Asystenta AI" : "1. AI Assistant Wizard"}
            </h3>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[#4E5866]">
              {pl
                ? "Wybierz gotowy profil branżowy lub ustaw nazwę, styl odpowiedzi i zasady pracy w kilka minut."
                : "Pick an industry preset or customize role, communication style, and company rules in minutes."}
            </p>
          </div>
        </Link>

        <Link
          href="/asystenci-ai"
          className="group flex items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-white/90 p-3 transition-all hover:-translate-y-0.5 hover:border-[#1F4E4A]/55 hover:bg-white hover:shadow-sm"
        >
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DCE8E6] text-[#1F4E4A]">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[13px] font-extrabold text-[#20252B]">
              {pl ? "2. Baza Wiedzy (200 kafelków)" : "2. Knowledge Base (200 tiles)"}
            </h3>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[#4E5866]">
              {pl
                ? "Dodawaj i edytuj kafelki cennika, dostawy i ofert lub wyciągaj je automatycznie z PDF i tekstu."
                : "Add and edit pricing, delivery, and offer tiles or auto-extract them from PDF and text."}
            </p>
          </div>
        </Link>

        <Link
          href="/asystenci-ai/sprawy"
          className="group flex items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-white/90 p-3 transition-all hover:-translate-y-0.5 hover:border-[#E98636]/75 hover:bg-white hover:shadow-sm"
        >
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
            <Inbox className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[13px] font-extrabold text-[#20252B]">
              {pl ? "3. Czat z Wiedzą i Sprawy" : "3. Knowledge Chat & Inbox"}
            </h3>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[#4E5866]">
              {pl
                ? "Rozmawiaj ze swoim asystentem na podstawie aktualnej bazy wiedzy i porządkuj sprawy w jednym miejscu."
                : "Chat with your assistant grounded in live knowledge tiles and manage cases in one workspace."}
            </p>
          </div>
        </Link>
      </div>
    </section>
  );
}
