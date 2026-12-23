"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, Lock, Search } from "lucide-react";
import { HeaderAccountMenu } from "./HeaderAccountMenu";
import { FoxLogo } from "./FoxLogo";
import { GlobalSearchModal } from "./GlobalSearchModal";
import { LANG_STORAGE_KEY, Lang, UI_TEXT } from "@/lib/i18n";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";

/**
 * Unified global main navigation bar used across all subpages so the
 * top menu stays 100% consistent everywhere on CalcuPDF.
 */
export function SiteNavbar() {
  const pathname = usePathname() || "/";
  const [lang, setLang] = useState<Lang>("pl");
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState((u) => {
      if (active) setSignedIn(Boolean(u));
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  useEffect(() => {
    const syncLang = () => {
      try {
        if (window.location.pathname.startsWith("/en")) {
          setLang("en");
          return;
        }
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "pl") setLang(saved);
      } catch {
        /* ignore */
      }
    };
    const timer = window.setTimeout(syncLang, 0);
    window.addEventListener("calcupdf-lang-change", syncLang);
    window.addEventListener("storage", syncLang);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("storage", syncLang);
    };
  }, []);

  const handleLangChange = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
      window.dispatchEvent(new Event("calcupdf-lang-change"));
    } catch {
      /* ignore */
    }
  };

  const t = UI_TEXT[lang];
  const isHome = pathname === "/" || pathname === "/en";
  const isDocs =
    pathname.startsWith("/dokumenty") ||
    pathname.startsWith("/generator-") ||
    pathname.startsWith("/protokol-") ||
    pathname.startsWith("/umowa-");
  const isCalcs =
    pathname.startsWith("/kalkulatory") || pathname.startsWith("/kalkulator-");
  const isConfigurators = pathname.startsWith("/konfiguratory");
  const isBlog = pathname.startsWith("/blog");

  const navLinkClass = (active: boolean) =>
    `relative py-2 px-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
      active
        ? "text-[#20252B] dark:text-[#F5E6C8] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[#A94D0E] dark:after:bg-[#DFA44C]"
        : "text-[#20252B]/65 hover:text-[#20252B] dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7] after:absolute after:inset-x-1 after:bottom-0 after:h-[1.5px] after:origin-center after:scale-x-0 after:rounded-full after:bg-[#A94D0E]/45 dark:after:bg-[#DFA44C]/55 after:transition-transform after:duration-200 hover:after:scale-x-100 motion-reduce:after:transition-none"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#20252B]/10 bg-[#F6F3EE]/92 shadow-[0_1px_0_rgba(32,37,43,0.03),0_12px_28px_-24px_rgba(32,37,43,0.18)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0B0E14]/88">
      <div
        aria-hidden="true"
        className="pointer-events-none h-px w-full bg-gradient-to-r from-transparent via-[#E98636]/45 to-transparent dark:via-[#DFA44C]/45"
      />
      <div className="mx-auto flex h-14 sm:h-[72px] max-w-[1440px] items-center justify-between gap-1.5 sm:gap-3 lg:gap-5 px-2.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-1.5 sm:gap-2.5 text-left group shrink-0">
          <FoxLogo className="h-8 w-8 sm:h-10 sm:w-10 transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none" />
          <span className="text-base sm:text-xl font-extrabold tracking-tight text-[#20252B] whitespace-nowrap shrink-0">
            Calcu<span className="text-[#A94D0E]">PDF</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-3.5 lg:gap-5 xl:gap-7" aria-label="Główna nawigacja">
          <Link href="/" aria-current={isHome ? "page" : undefined} className={navLinkClass(isHome)}>
            {t.navHome}
          </Link>

          <Link href="/#moje-biurko" className={navLinkClass(false)}>
            {lang === "pl" ? "Moje Biurko" : "My Desk"}
          </Link>

          <Link href="/#generatory-dokumentow" aria-current={isDocs ? "page" : undefined} className={navLinkClass(isDocs)}>
            {t.navGenerators}
          </Link>

          <Link href="/#kalkulatory-sekcja" aria-current={isCalcs ? "page" : undefined} className={navLinkClass(isCalcs)}>
            {t.navCalculators}
          </Link>

          <Link
            href="/konfiguratory"
            aria-current={isConfigurators ? "page" : undefined}
            title={
              signedIn
                ? lang === "pl"
                  ? "Strefa prywatna B2B — Konfiguratory 3D"
                  : "Private B2B Zone — 3D Configurators"
                : lang === "pl"
                  ? "Strefa prywatna B2B — wymaga logowania"
                  : "Private B2B zone — login required"
            }
            className={`${navLinkClass(isConfigurators)} inline-flex items-center gap-1`}
          >
            <Lock className="h-3.5 w-3.5 text-[#A94D0E] shrink-0" aria-hidden="true" />
            <span>{t.navConfigurators}</span>
          </Link>

          <Link href="/blog" aria-current={isBlog ? "page" : undefined} className={navLinkClass(isBlog)}>
            {lang === "pl" ? "Blog" : "Blog"}
          </Link>
        </nav>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("calcupdf-open-search"))}
            aria-label={lang === "pl" ? "Szukaj narzędzia" : "Search tools"}
            title={lang === "pl" ? "Szukaj narzędzia (Ctrl+K)" : "Search tools (Ctrl+K)"}
            className="group inline-flex h-9 sm:h-10 items-center justify-center gap-2 rounded-xl border border-[#20252B]/12 bg-white px-2 sm:px-3 text-[#20252B] transition-all duration-150 hover:border-[#E98636] hover:bg-[#FAF8F4] hover:shadow-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <Search className="h-4 w-4 shrink-0 text-[#20252B]/70 transition-colors group-hover:text-[#A94D0E]" />
            <span className="hidden sm:inline text-xs font-semibold text-[#20252B]">
              {lang === "pl" ? "Szukaj" : "Search"}
            </span>
            <kbd className="hidden lg:inline-flex items-center rounded border border-[#20252B]/12 bg-[#FAF8F4] px-1.5 py-0.5 text-[10px] font-semibold text-[#20252B]/65">
              Ctrl+K
            </kbd>
          </button>
          <HeaderAccountMenu lang={lang} />
          <div className="inline-flex items-center rounded-xl border border-[#20252B]/12 bg-white/90 p-0.5 dark:border-white/12 dark:bg-[#141923]">
            <Globe className="hidden sm:block ml-2 mr-1 h-3.5 w-3.5 text-[#20252B]/45 dark:text-[#8E98A8]" />
            <button
              type="button"
              onClick={() => handleLangChange("pl")}
              className={`rounded-lg px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                lang === "pl"
                  ? "bg-[#20252B] text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
                  : "text-[#20252B]/65 hover:text-[#20252B] dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7]"
              }`}
            >
              PL
            </button>
            <button
              type="button"
              onClick={() => handleLangChange("en")}
              className={`rounded-lg px-1.5 sm:px-2.5 py-1 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
                lang === "en"
                  ? "bg-[#20252B] text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
                  : "text-[#20252B]/65 hover:text-[#20252B] dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7]"
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Unified Mobile Navigation Bar */}
      <div className="flex md:hidden border-t border-[#20252B]/8 bg-[#FAF8F4]/95 dark:border-white/[0.06] dark:bg-[#0B0E14]/95 px-1.5 py-1.5 items-center gap-0.5 overflow-x-auto no-scrollbar">
        <Link
          href="/"
          className={`inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isHome
              ? "bg-[#20252B] text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-[#20252B]/75 hover:bg-white dark:text-[#A7B1C2]"
          }`}
        >
          {lang === "pl" ? "Start" : "Home"}
        </Link>
        <Link
          href="/#moje-biurko"
          className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold text-[#20252B]/75 hover:bg-white hover:text-[#20252B] dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7] whitespace-nowrap shrink-0 touch-manipulation"
        >
          {lang === "pl" ? "Biurko" : "Desk"}
        </Link>
        <Link
          href="/#generatory-dokumentow"
          className={`inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isDocs
              ? "bg-[#20252B] text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-[#20252B]/75 hover:bg-white dark:text-[#A7B1C2]"
          }`}
        >
          {t.navGenerators}
        </Link>
        <Link
          href="/#kalkulatory-sekcja"
          className={`inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isCalcs
              ? "bg-[#20252B] text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-[#20252B]/75 hover:bg-white dark:text-[#A7B1C2]"
          }`}
        >
          {t.navCalculators}
        </Link>
        <Link
          href="/konfiguratory"
          className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isConfigurators
              ? "bg-[#20252B] text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-[#20252B]/75 hover:bg-white dark:text-[#A7B1C2]"
          }`}
        >
          <Lock className="h-3 w-3 text-[#A94D0E] shrink-0" aria-hidden="true" />
          <span>3D</span>
        </Link>
        <Link
          href="/blog"
          className={`inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isBlog
              ? "bg-[#20252B] text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-[#20252B]/75 hover:bg-white dark:text-[#A7B1C2]"
          }`}
        >
          Blog
        </Link>
      </div>
      <GlobalSearchModal lang={lang} />
    </header>
  );
}
