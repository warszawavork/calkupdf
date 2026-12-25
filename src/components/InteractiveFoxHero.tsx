"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, Bot, Calculator, FileText, Receipt, Search, Truck } from "lucide-react";
import { Lang } from "@/lib/i18n";
import { LivingFoxStage } from "@/components/LivingFoxStage";
import { LiveNbpTicker } from "@/components/LiveNbpTicker";

interface InteractiveFoxHeroProps {
  lang: Lang;
  title1: string;
  titleAccent: string;
}

/**
 * CalcuPDF Studio Hero Workspace Entry:
 * Warm editorial canvas, clear value proposition, 6 Quick Action tiles
 * (including AI Assistants Studio), Ctrl+K Command Palette trigger, and larger Fox desk stage.
 */
export function InteractiveFoxHero({
  lang,
  title1,
  titleAccent,
}: InteractiveFoxHeroProps) {
  const [hasSavedWork, setHasSavedWork] = useState(false);
  const pl = lang === "pl";

  useEffect(() => {
    const syncSavedWork = () => {
      try {
        let found = false;
        const ignoredKeys = new Set([
          "calcupdf_consent_v1",
          "calcupdf_consent_v2",
          "calcupdf_lang",
          "calcupdf_lang_v1",
          "calcupdf_theme_v1",
          "calcupdf_workspace_config_v1",
        ]);
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith("calcupdf_") && !ignoredKeys.has(key)) {
            found = true;
            break;
          }
        }
        setHasSavedWork(found);
      } catch {
        setHasSavedWork(false);
      }
    };

    const t = window.setTimeout(syncSavedWork, 0);
    window.addEventListener("calcupdf-consent-change", syncSavedWork);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("calcupdf-consent-change", syncSavedWork);
    };
  }, [pl]);

  const quickActions = pl
    ? [
        { href: "/generator-ofert", label: "Nowa oferta", sub: "PDF i JPG A4", icon: FileText },
        { href: "/generator-faktur", label: "Nowa faktura", sub: "VAT i KSeF XML", icon: Receipt },
        { href: "/dokumenty", label: "Dokumenty A4", sub: "14 wzorów PDF", icon: FileText },
        { href: "/kalkulatory", label: "Kalkulatory", sub: "Koszty i płace", icon: Calculator },
        { href: "/generator-cmr", label: "List CMR", sub: "4 kopie PDF", icon: Truck },
        { href: "/asystenci-ai", label: "Asystenci AI", sub: "Studio firmowe", icon: Bot },
      ]
    : [
        { href: "/generator-ofert", label: "New quote", sub: "A4 PDF & JPG", icon: FileText },
        { href: "/generator-faktur", label: "New invoice", sub: "VAT & KSeF XML", icon: Receipt },
        { href: "/dokumenty", label: "A4 Documents", sub: "14 PDF templates", icon: FileText },
        { href: "/kalkulatory", label: "Calculators", sub: "Costs & payroll", icon: Calculator },
        { href: "/generator-cmr", label: "CMR Note", sub: "4-copy PDF", icon: Truck },
        { href: "/asystenci-ai", label: "AI Assistants", sub: "Business Studio", icon: Bot },
      ];

  return (
    <section className="relative mx-auto mb-8 sm:mb-10 grid max-w-[1440px] grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-8">
      {/* Left: Warm Studio Greeting & Primary Actions */}
      <div className="relative text-center lg:col-span-6 lg:text-left">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E]">
          {pl
            ? "CalcuPDF Studio - Dokumenty A4, Kalkulatory i Asystenci AI"
            : "CalcuPDF Studio - A4 Documents, Calculators & AI Assistants"}
        </p>

        <h1 className="mt-2.5 text-balance text-[34px] sm:text-5xl xl:text-[50px] font-extrabold tracking-[-0.032em] text-[#20252B] leading-[1.08]">
          {pl ? "Dzień dobry! Co dziś przygotujemy?" : `${title1} `}
          <span className="mt-1.5 block text-[#A94D0E] text-2xl sm:text-3xl xl:text-[31px] font-bold tracking-[-0.02em]">
            {pl ? `${title1} ${titleAccent}` : titleAccent}
          </span>
        </h1>

        <p className="mt-3.5 mx-auto lg:mx-0 max-w-xl text-sm sm:text-[15px] leading-relaxed text-[#4E5866]">
          {pl
            ? "Twórz oferty, faktury VAT, listy CMR i kalkulacje lokalnie w przeglądarce oraz buduj firmowych Asystentów AI z własną bazą wiedzy."
            : "Create quotes, VAT invoices, CMR notes, and estimates locally in your browser, or build custom business AI Assistants with your own knowledge base."}
        </p>

        {/* Primary CTA + Command Palette */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
          <Link
            href="/generator-ofert"
            className="group inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#20252B] px-5 sm:px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-[0_14px_28px_-14px_rgba(32,37,43,0.5)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#2C333B] whitespace-nowrap shrink-0"
          >
            <span>{pl ? "Stwórz ofertę A4" : "Create A4 quote"}</span>
            <ArrowRight className="h-4 w-4 text-[#E98636] transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("calcupdf-open-search"))}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl border border-[#20252B]/14 bg-white px-4 py-3 text-xs sm:text-sm font-semibold text-[#20252B] shadow-[0_2px_10px_-6px_rgba(32,37,43,0.12)] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
            <span>{pl ? "Szukaj narzędzia" : "Search tools"}</span>
            <kbd className="rounded bg-[#EFEBE3] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#4E5866]">
              Ctrl+K
            </kbd>
          </button>

          {hasSavedWork && (
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById("moje-biurko")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-bold text-[#1F4E4A] underline decoration-[#1F4E4A]/40 underline-offset-4 hover:text-[#20252B] cursor-pointer"
            >
              <span>{pl ? "Moje Biurko" : "Open My Desk"}</span>
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* 6 Quick Action Tiles */}
        <div
          aria-label={pl ? "Szybkie akcje" : "Quick actions"}
          className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 text-left"
        >
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="group flex items-center gap-2 sm:gap-3 rounded-2xl border border-[#20252B]/10 bg-white px-2.5 sm:px-3.5 py-2.5 sm:py-3 shadow-[0_1px_2px_rgba(32,37,43,0.03)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/75 hover:bg-[#FAF8F4]"
              >
                <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDF1E5] text-[#A94D0E] transition-colors group-hover:bg-[#E98636] group-hover:text-[#20252B]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[11.5px] sm:text-[13px] font-bold text-[#20252B]">
                    {action.label}
                  </span>
                  <span className="block truncate text-[10.5px] sm:text-[11px] text-[#626C7A]">
                    {action.sub}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        <LiveNbpTicker lang={lang} />
      </div>

      {/* Right: Bigger, Sharper Frameless Fox Desk Stage */}
      <div className="relative flex flex-col items-center justify-center lg:col-span-6">
        <LivingFoxStage lang={lang} />
      </div>
    </section>
  );
}
