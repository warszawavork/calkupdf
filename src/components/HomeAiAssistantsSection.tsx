"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Bot, Inbox, Lock, Sparkles } from "lucide-react";
import type { Lang } from "@/lib/i18n";

export function HomeAiAssistantsSection({ lang = "pl" }: { lang?: Lang }) {
  const pl = lang === "pl";

  return (
    <section
      id="asystenci-ai"
      className="mt-10 sm:mt-12 scroll-mt-32 sm:scroll-mt-24 rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm transition-shadow hover:shadow-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-amber-400 shadow-[0_8px_18px_-10px_rgba(15,23,42,0.45)]">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="text-xs font-bold text-amber-700 tabular-nums">04.</span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950">
                {pl ? "Studio Asystentów AI" : "AI Assistants Studio"}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                <Sparkles className="h-3 w-3 text-amber-700" />
                {pl
                  ? "Darmowe z Google · 200 kafelków wiedzy · 100 odp./dzień"
                  : "Free with Google · 200 knowledge tiles · 100 replies/day"}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {pl
                ? "Utwórz własnego Asystenta AI dla swojej firmy (7 presetów branżowych): baza wiedzy RAG PDF/TXT, czat 24/7 i skrzynka spraw."
                : "Create your own company AI Assistant (7 industry presets): PDF/TXT RAG knowledge base, 24/7 customer chat and cases inbox."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/asystenci-ai/sprawy"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
          >
            <Inbox className="h-3.5 w-3.5 text-slate-600" />
            <span>{pl ? "Skrzynka spraw" : "Cases Inbox"}</span>
          </Link>
          <Link
            href="/asystenci-ai"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-600 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>{pl ? "Otwórz Studio Asystenta AI" : "Open AI Assistant Studio"}</span>
            <ArrowRight className="h-3.5 w-3.5 text-amber-400" />
          </Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href="/asystenci-ai"
          className="group rounded-2xl border border-slate-200/85 bg-slate-50/60 p-4 transition-all hover:border-amber-300 hover:bg-white"
        >
          <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100/80 text-amber-800">
            <Bot className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-extrabold text-slate-950">
            {pl ? "1. Kreator Asystenta AI" : "1. AI Assistant Wizard"}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {pl
              ? "Ustaw nazwę bota, opis firmy, zasady odpowiedzi i opublikuj własny link czatu dla klientów."
              : "Set bot name, company profile, reply rules and publish a public chat link."}
          </p>
        </Link>

        <Link
          href="/asystenci-ai"
          className="group rounded-2xl border border-slate-200/85 bg-slate-50/60 p-4 transition-all hover:border-amber-300 hover:bg-white"
        >
          <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100/80 text-sky-800">
            <BookOpen className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-extrabold text-slate-950">
            {pl ? "2. Baza Wiedzy (RAG)" : "2. Knowledge Base (RAG)"}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {pl
              ? "Wgraj cenniki, oferty i regulaminy - asystent będzie odpowiadał klientom na podstawie Twoich dokumentów."
              : "Upload price lists, offers and terms - your assistant answers using your own docs."}
          </p>
        </Link>

        <Link
          href="/asystenci-ai/sprawy"
          className="group rounded-2xl border border-slate-200/85 bg-slate-50/60 p-4 transition-all hover:border-amber-300 hover:bg-white"
        >
          <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-800">
            <Inbox className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-extrabold text-slate-950">
            {pl ? "3. Publiczny Czat i Sprawy" : "3. Public Chat & Leads"}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {pl
              ? "Klient rozmawia z botem przez link /a/... i zostawia zgłoszenie prosto do Twojej skrzynki spraw."
              : "Customers chat via /a/... link and submit leads directly into your inbox."}
          </p>
        </Link>
      </div>
    </section>
  );
}
