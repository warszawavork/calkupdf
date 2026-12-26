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
      className="relative mt-10 sm:mt-12 scroll-mt-32 sm:scroll-mt-24 overflow-hidden rounded-3xl border border-[#20252B]/10 bg-gradient-to-br from-white via-[#FDFBF7] to-[#FAF4E9] p-6 sm:p-8 shadow-[0_20px_50px_-30px_rgba(32,37,43,0.18)]"
    >
      {/* Subtle architectural warm glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-[#E98636]/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-[#1F4E4A]/8 blur-3xl"
      />

      <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-[#A94D0E] tabular-nums">04.</span>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#20252B]">
              {pl ? "Studio Asystentów AI" : "AI Assistants Studio"}
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E98636]/35 bg-[#FDF1E5] px-2.5 py-0.5 text-[11px] font-extrabold text-[#A94D0E]">
              <Sparkles className="h-3 w-3 text-[#E98636]" aria-hidden="true" />
              {pl
                ? "Do 200 kafelków wiedzy · 100 odp./dzień po zalogowaniu"
                : "Up to 200 knowledge tiles · 100 replies/day signed in"}
            </span>
          </div>

          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4E5866]">
            {pl
              ? "Skonfiguruj własnego Asystenta AI dla swojej firmy (7 presetów branżowych): wklej PDF lub tekst, a system sam wyciągnie kafelki wiedzy z cenami, terminami i regułami do codziennego czatu."
              : "Configure your own business AI Assistant (7 industry presets): paste a PDF or text to extract knowledge tiles with prices, lead times, and rules for daily chat."}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <Link
              href="/asystenci-ai"
              className="group inline-flex min-h-[42px] items-center gap-2 rounded-2xl bg-[#20252B] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-[0_12px_24px_-12px_rgba(32,37,43,0.45)] transition-all hover:-translate-y-0.5 hover:bg-[#2F3640] whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>{pl ? "Otwórz Studio Asystentów AI" : "Open AI Assistants Studio"}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#E98636] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              href="/asystenci-ai/sprawy"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-[#20252B]/14 bg-white px-4 py-2.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] whitespace-nowrap"
            >
              <Inbox className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
              <span>{pl ? "Skrzynka spraw i leadów" : "Cases & Leads Inbox"}</span>
            </Link>
          </div>
        </div>

        {/* Super-Natural Full-Body 3D Phone Fox Showcase */}
        <div className="group relative mx-auto flex flex-col items-center justify-center">
          <div className="relative flex h-44 w-44 sm:h-48 sm:w-48 items-center justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-3 rounded-full bg-[#E98636]/16 blur-2xl"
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
                  ? "Lisek CalcuPDF rozmawiający przez telefon - Asystenci AI"
                  : "CalcuPDF Fox talking on the phone - AI Assistants Studio"
              }
              width={512}
              height={512}
              loading="lazy"
              decoding="async"
              className="relative h-full w-full object-contain mix-blend-multiply fox-scene-seamless animate-fox-scene-float transition-transform duration-300 group-hover:scale-[1.035] motion-reduce:transition-none"
            />
          </div>
        </div>
      </div>

      <div className="relative mt-5 grid grid-cols-1 gap-3.5 border-t border-[#20252B]/8 pt-5 sm:grid-cols-3">
        <Link
          href="/asystenci-ai"
          className="group rounded-2xl border border-[#20252B]/10 bg-white/90 p-4 transition-all hover:-translate-y-0.5 hover:border-[#E98636]/75 hover:bg-white hover:shadow-sm"
        >
          <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF1E5] text-[#A94D0E]">
            <Bot className="h-4 w-4" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-extrabold text-[#20252B]">
            {pl ? "1. Kreator Asystenta AI" : "1. AI Assistant Wizard"}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
            {pl
              ? "Wybierz gotowy profil branżowy lub ustaw nazwę, styl odpowiedzi i zasady pracy w kilka minut."
              : "Pick an industry preset or customize role, communication style, and company rules in minutes."}
          </p>
        </Link>

        <Link
          href="/asystenci-ai"
          className="group rounded-2xl border border-[#20252B]/10 bg-white/90 p-4 transition-all hover:-translate-y-0.5 hover:border-[#1F4E4A]/55 hover:bg-white hover:shadow-sm"
        >
          <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-[#DCE8E6] text-[#1F4E4A]">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-extrabold text-[#20252B]">
            {pl ? "2. Baza Wiedzy (200 kafelków)" : "2. Knowledge Base (200 tiles)"}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
            {pl
              ? "Dodawaj i edytuj kafelki cennika, dostawy i ofert lub wyciągaj je automatycznie z PDF i tekstu."
              : "Add and edit pricing, delivery, and offer tiles or auto-extract them from PDF and text."}
          </p>
        </Link>

        <Link
          href="/asystenci-ai/sprawy"
          className="group rounded-2xl border border-[#20252B]/10 bg-white/90 p-4 transition-all hover:-translate-y-0.5 hover:border-[#E98636]/75 hover:bg-white hover:shadow-sm"
        >
          <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
            <Inbox className="h-4 w-4" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-extrabold text-[#20252B]">
            {pl ? "3. Czat z Wiedzą i Sprawy" : "3. Knowledge Chat & Inbox"}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
            {pl
              ? "Rozmawiaj ze swoim asystentem na podstawie aktualnej bazy wiedzy i porządkuj sprawy w jednym miejscu."
              : "Chat with your assistant grounded in live knowledge tiles and manage cases in one workspace."}
          </p>
        </Link>
      </div>
    </section>
  );
}
