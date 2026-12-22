"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, Search } from "lucide-react";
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
        ? "text-slate-950 dark:text-[#F5E6C8] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:rounded-full after:bg-amber-600 dark:after:bg-[#DFA44C]"
        : "text-slate-500 hover:text-slate-950 dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7] after:absolute after:inset-x-1 after:bottom-0 after:h-[1.5px] after:origin-center after:scale-x-0 after:rounded-full after:bg-slate-900/30 dark:after:bg-[#DFA44C]/55 after:transition-transform after:duration-200 hover:after:scale-x-100"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/88 shadow-[0_1px_0_rgba(15,23,42,0.03),0_12px_28px_-24px_rgba(15,23,42,0.22)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0B0E14]/86 dark:shadow-[0_1px_0_rgba(255,255,255,0.03),0_18px_36px_-22px_rgba(0,0,0,0.85)]">
      <div
        aria-hidden="true"
        className="pointer-events-none h-px w-full bg-gradient-to-r from-transparent via-amber-500/40 to-transparent dark:via-[#DFA44C]/45"
      />
      <div className="mx-auto flex h-14 sm:h-[72px] max-w-[1440px] items-center justify-between gap-2 sm:gap-3 lg:gap-5 px-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 text-left group shrink-0">
          <FoxLogo className="h-9 w-9 sm:h-10 sm:w-10 transition-transform duration-200 group-hover:scale-[1.03]" />
          <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
            Calcu<span className="text-amber-600">PDF</span>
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

          {signedIn && (
            <Link href="/konfiguratory" aria-current={isConfigurators ? "page" : undefined} className={navLinkClass(isConfigurators)}>
              {t.navConfigurators}
            </Link>
          )}

          <Link href="/blog" aria-current={isBlog ? "page" : undefined} className={navLinkClass(isBlog)}>
            {lang === "pl" ? "Blog" : "Blog"}
          </Link>
        </nav>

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
              onClick={() => handleLangChange("pl")}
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
              onClick={() => handleLangChange("en")}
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

      {/* Unified Mobile Navigation Bar */}
      <div className="flex md:hidden border-t border-slate-100 bg-white/95 dark:border-white/[0.06] dark:bg-[#0B0E14]/95 px-2 py-1.5 items-center gap-1 overflow-x-auto no-scrollbar">
        <Link
          href="/"
          className={`inline-flex min-h-[36px] flex-1 items-center justify-center rounded-lg px-2 py-1.5 text-[11px] tracking-tight font-semibold whitespace-nowrap touch-manipulation ${
            isHome
              ? "bg-slate-950 text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-slate-600 dark:text-[#A7B1C2]"
          }`}
        >
          {lang === "pl" ? "Start" : "Home"}
        </Link>
        <Link
          href="/#moje-biurko"
          className="inline-flex min-h-[36px] flex-1 items-center justify-center rounded-lg px-2 py-1.5 text-[11px] tracking-tight font-semibold text-slate-600 hover:text-slate-950 dark:text-[#A7B1C2] dark:hover:text-[#F4F5F7] whitespace-nowrap touch-manipulation"
        >
          {lang === "pl" ? "Biurko" : "Desk"}
        </Link>
        <Link
          href="/#generatory-dokumentow"
          className={`inline-flex min-h-[36px] flex-1 items-center justify-center rounded-lg px-2 py-1.5 text-[11px] tracking-tight font-semibold whitespace-nowrap touch-manipulation ${
            isDocs
              ? "bg-slate-950 text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-slate-600 dark:text-[#A7B1C2]"
          }`}
        >
          {t.navGenerators}
        </Link>
        <Link
          href="/#kalkulatory-sekcja"
          className={`inline-flex min-h-[36px] flex-1 items-center justify-center rounded-lg px-2 py-1.5 text-[11px] tracking-tight font-semibold whitespace-nowrap touch-manipulation ${
            isCalcs
              ? "bg-slate-950 text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-slate-600 dark:text-[#A7B1C2]"
          }`}
        >
          {t.navCalculators}
        </Link>
        {signedIn && (
          <Link
            href="/konfiguratory"
            className={`inline-flex min-h-[36px] flex-1 items-center justify-center rounded-lg px-2 py-1.5 text-[11px] tracking-tight font-semibold whitespace-nowrap touch-manipulation ${
              isConfigurators
                ? "bg-slate-950 text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
                : "text-slate-600 dark:text-[#A7B1C2]"
            }`}
          >
            {lang === "pl" ? "3D" : "3D"}
          </Link>
        )}
        <Link
          href="/blog"
          className={`inline-flex min-h-[36px] flex-1 items-center justify-center rounded-lg px-2 py-1.5 text-[11px] tracking-tight font-semibold whitespace-nowrap touch-manipulation ${
            isBlog
              ? "bg-slate-950 text-white dark:bg-[#DFA44C] dark:text-[#0B0E14]"
              : "text-slate-600 dark:text-[#A7B1C2]"
          }`}
        >
          Blog
        </Link>
      </div>
      <GlobalSearchModal lang={lang} />
    </header>
  );
}
