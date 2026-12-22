"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Globe, Search } from "lucide-react";
import { HeaderAccountMenu } from "./HeaderAccountMenu";
import { FoxLogo } from "./FoxLogo";
import { GlobalSearchModal } from "./GlobalSearchModal";
import { Lang, UI_TEXT } from "@/lib/i18n";

export type ActiveSection =
  | "home"
  | "offers-choice"
  | "offers-editor"
  | "invoices-hub"
  | "invoices-editor"
  | "cmr-editor"
  | "protocol-editor"
  | "calculators"
  | "calc-paint"
  | "calc-flooring"
  | "calc-margin"
  | "calc-fuel"
  | "calc-house";

interface NavbarProps {
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection, anchorId?: string) => void;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
}

export function Navbar({
  activeSection,
  onNavigate,
  lang,
  onLangChange,
}: NavbarProps) {
  const t = UI_TEXT[lang];
  const [activeAnchor, setActiveAnchor] = useState<string>("");

  useEffect(() => {
    const syncHash = () => {
      const h = typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
      setActiveAnchor(h);
    };
    const timer = window.setTimeout(syncHash, 0);
    window.addEventListener("hashchange", syncHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", syncHash);
    };
  }, []);

  const isDesk = activeSection === "home" && activeAnchor === "moje-biurko";
  const isOffers =
    activeSection === "offers-choice" ||
    activeSection === "offers-editor" ||
    activeSection === "invoices-hub" ||
    activeSection === "invoices-editor" ||
    activeSection === "cmr-editor" ||
    activeSection === "protocol-editor" ||
    (activeSection === "home" && activeAnchor === "generatory-dokumentow");

  const isCalcs =
    activeSection === "calculators" ||
    activeSection === "calc-paint" ||
    activeSection === "calc-flooring" ||
    activeSection === "calc-margin" ||
    activeSection === "calc-fuel" ||
    activeSection === "calc-house" ||
    (activeSection === "home" && activeAnchor === "kalkulatory-sekcja");

  const isHomeOnly = activeSection === "home" && !isDesk && !isOffers && !isCalcs;

  const goHomeTop = () => {
    setActiveAnchor("");
    if (typeof window !== "undefined" && window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    onNavigate("home");
  };

  const scrollToHomeAnchor = (anchorId: string) => {
    setActiveAnchor(anchorId);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${anchorId}`);
    }
    if (activeSection !== "home") {
      onNavigate("home", anchorId);
      return;
    }
    document
      .getElementById(anchorId)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const navLinkClass = (active: boolean) =>
    `relative py-2 px-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      active
        ? "text-slate-950 dark:text-[#F5E6C8] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:rounded-full after:bg-amber-600 dark:after:bg-[#DFA44C]"
        : "text-slate-500 hover:text-slate-950 dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7] after:absolute after:inset-x-1 after:bottom-0 after:h-[1.5px] after:origin-center after:scale-x-0 after:rounded-full after:bg-slate-900/30 dark:after:bg-[#DFA44C]/55 after:transition-transform after:duration-200 hover:after:scale-x-100"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/88 shadow-[0_1px_0_rgba(15,23,42,0.03),0_12px_28px_-24px_rgba(15,23,42,0.22)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0B0E14]/86 dark:shadow-[0_1px_0_rgba(255,255,255,0.03),0_18px_36px_-22px_rgba(0,0,0,0.85)]">
      <div
        aria-hidden="true"
        className="pointer-events-none h-px w-full bg-gradient-to-r from-transparent via-amber-500/40 to-transparent dark:via-[#DFA44C]/45"
      />
      <div className="mx-auto flex h-16 sm:h-[72px] max-w-[1440px] items-center justify-between gap-3 lg:gap-5 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Lockup */}
        <button
          type="button"
          onClick={goHomeTop}
          className="flex items-center gap-2.5 text-left group shrink-0 cursor-pointer"
        >
          <FoxLogo className="h-9 w-9 sm:h-10 sm:w-10 transition-transform duration-200 group-hover:scale-[1.03]" />
          <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
            Calcu<span className="text-amber-600">PDF</span>
          </span>
        </button>

        {/* Zone 2: Minimalist Single-Line Navigation */}
        <nav className="hidden md:flex items-center gap-3.5 lg:gap-5 xl:gap-7" aria-label="Główna nawigacja">
          <button
            type="button"
            onClick={goHomeTop}
            className={navLinkClass(isHomeOnly)}
          >
            {t.navHome}
          </button>

          <button
            type="button"
            onClick={() => scrollToHomeAnchor("moje-biurko")}
            className={navLinkClass(isDesk)}
          >
            {lang === "pl" ? "Moje Biurko" : "My Desk"}
          </button>

          <button
            type="button"
            onClick={() => scrollToHomeAnchor("generatory-dokumentow")}
            className={navLinkClass(isOffers)}
          >
            {t.navGenerators}
          </button>

          <button
            type="button"
            onClick={() => scrollToHomeAnchor("kalkulatory-sekcja")}
            className={navLinkClass(isCalcs)}
          >
            {t.navCalculators}
          </button>

          <button
            type="button"
            onClick={() => scrollToHomeAnchor("konfiguratory")}
            className={navLinkClass(false)}
          >
            {t.navConfigurators}
          </button>

          <Link href="/blog" className={navLinkClass(false)}>
            Blog
          </Link>
        </nav>

        {/* Zone 3: Clean Search Trigger + Minimalist PL / EN Switcher */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("calcupdf-open-search"))}
            aria-label={lang === "pl" ? "Szukaj narzędzia" : "Search tools"}
            title={lang === "pl" ? "Szukaj narzędzia (Ctrl+K)" : "Search tools (Ctrl+K)"}
            className="group inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-slate-700 transition-all duration-150 hover:border-amber-400 hover:bg-white hover:text-slate-950 hover:shadow-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <Search className="h-4 w-4 shrink-0 text-slate-600 transition-colors group-hover:text-amber-600" />
            <span className="hidden sm:inline text-xs font-semibold text-slate-700 group-hover:text-slate-950">
              {lang === "pl" ? "Szukaj" : "Search"}
            </span>
          </button>
          <HeaderAccountMenu lang={lang} />
          <div className="inline-flex items-center rounded-xl border border-slate-200/90 bg-slate-50/80 p-0.5 dark:border-white/12 dark:bg-[#141923]">
            <Globe className="ml-2 mr-1 h-3.5 w-3.5 text-slate-400 dark:text-[#8E98A8]" />
            <button
              type="button"
              onClick={() => onLangChange("pl")}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                lang === "pl"
                  ? "bg-slate-950 text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
                  : "text-slate-600 hover:text-slate-950 dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7]"
              }`}
            >
              PL
            </button>
            <button
              type="button"
              onClick={() => onLangChange("en")}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                lang === "en"
                  ? "bg-slate-950 text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
                  : "text-slate-600 hover:text-slate-950 dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7]"
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Clean Mobile Navigation Bar */}
      <div className="flex md:hidden border-t border-slate-100 bg-white/95 dark:border-white/[0.06] dark:bg-[#0B0E14]/95 px-1.5 py-1.5 justify-between gap-0.5">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className={`flex-1 rounded-lg px-1 py-1.5 text-[9.5px] tracking-tight font-semibold whitespace-nowrap ${
            activeSection === "home"
              ? "bg-slate-950 text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-slate-600 dark:text-[#A7B1C2]"
          }`}
        >
          {lang === "pl" ? "Start" : "Home"}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("moje-biurko")}
          className="flex-1 rounded-lg px-1 py-1.5 text-[9.5px] tracking-tight font-semibold text-slate-600 hover:text-slate-950 dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7] whitespace-nowrap"
        >
          {lang === "pl" ? "Biurko" : "Desk"}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("generatory-dokumentow")}
          className={`flex-1 text-center rounded-lg px-1 py-1.5 text-[9.5px] tracking-tight font-semibold whitespace-nowrap ${
            isOffers
              ? "bg-slate-950 text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-slate-600 dark:text-[#A7B1C2]"
          }`}
        >
          {t.navGenerators}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("kalkulatory-sekcja")}
          className={`flex-1 text-center rounded-lg px-1 py-1.5 text-[9.5px] tracking-tight font-semibold whitespace-nowrap ${
            isCalcs
              ? "bg-slate-950 text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-slate-600 dark:text-[#A7B1C2]"
          }`}
        >
          {t.navCalculators}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("konfiguratory")}
          className="flex-1 text-center rounded-lg px-1 py-1.5 text-[9.5px] tracking-tight font-semibold text-slate-600 hover:text-slate-950 dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7] whitespace-nowrap"
        >
          3D
        </button>
        <Link
          href="/blog"
          className="flex-1 text-center rounded-lg px-1 py-1.5 text-[9.5px] tracking-tight font-semibold text-slate-600 hover:text-slate-950 dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7] whitespace-nowrap"
        >
          Blog
        </Link>
      </div>
      <GlobalSearchModal lang={lang} />
    </header>
  );
}
