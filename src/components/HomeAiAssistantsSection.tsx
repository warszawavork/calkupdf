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
      className="relative mt-10 sm:mt-12 scroll-mt-32 sm:scroll-mt-24 overflow-hidden rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] p-6 sm:p-8 shadow-[0_18px_40px_-28px_rgba(32,37,43,0.14)]"
    >
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-xs font-bold text-[#4E5866]">
            <span className="font-extrabold text-[#A94D0E] tabular-nums">04.</span>
            <span>
              {pl
                ? "Do 200 kafelków wiedzy · 100 odp./dzień po zalogowaniu"
                : "Up to 200 knowledge tiles · 100 replies/day signed in"}
            </span>
          </div>

          <h2 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
            {pl ? "Studio Asystentów AI" : "AI Assistants Studio"}
          </h2>

          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#4E5866]">
            {pl
              ? "Skonfiguruj własnego Asystenta AI dla swojej firmy (7 presetów branżowych): wklej PDF lub tekst, a system sam wyciągnie kafelki wiedzy z cenami, terminami i regułami do codziennego czatu."
              : "Configure your own business AI Assistant (7 industry presets): paste a PDF or text to extract knowledge tiles with prices, lead times, and rules for daily chat."}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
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
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-[#20252B]/14 bg-white px-4 py-2.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#A94D0E]/60 hover:bg-[#FDFBF7] whitespace-nowrap shrink-0"
            >
              <Inbox className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
              <span>{pl ? "Skrzynka spraw i leadów" : "Cases & Leads Inbox"}</span>
            </Link>
          </div>
        </div>

        {/* Hero-quality static 3D AI Assistant Fox seamlessly blended onto uniform surface */}
        <div className="flex items-center justify-center lg:col-span-5">
          <div className="relative mx-auto w-full max-w-[340px] sm:max-w-[390px] lg:max-w-[430px] select-none">
            <div className="relative aspect-[1200/896] w-full mix-blend-multiply">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-scenes/fox-scene-phone.jpg"
                alt={
                  pl
                    ? "Lisek CalcuPDF w okularach przy drewnianym biurku z laptopem i telefonem - Asystenci AI"
                    : "CalcuPDF Fox in glasses at his wooden desk with laptop and phone - AI Assistants Studio"
                }
                width={1200}
                height={896}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>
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
