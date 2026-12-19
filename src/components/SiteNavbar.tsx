"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, Calculator, Home, Globe, LayoutDashboard } from "lucide-react";
import { FoxLogo } from "./FoxLogo";
import { LANG_STORAGE_KEY, Lang, UI_TEXT } from "@/lib/i18n";

/**
 * Unified global main navigation bar used across all subpages so the
 * top menu stays 100% consistent everywhere on CalcuPDF.
 */
export function SiteNavbar() {
  const pathname = usePathname() || "/";
  const [lang, setLang] = useState<Lang>("pl");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "en" || saved === "pl") setLang(saved);
    } catch {
      /* ignore */
    }
  }, []);

  const handleLangChange = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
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

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-4 sm:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-3 text-left group">
            <FoxLogo className="h-12 w-12" />
            <div className="leading-tight">
              <span className="block text-xl font-extrabold tracking-tight text-slate-900">
                Calcu<span className="text-amber-600">PDF</span>
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.brandSub}
              </span>
            </div>
          </Link>

          <nav
            className="hidden md:flex items-center gap-1.5"
            aria-label="Główna nawigacja"
          >
            <Link
              href="/"
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                isHome
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Home className="h-4 w-4" />
              <span>{t.navHome}</span>
            </Link>

            <Link
              href="/#moje-biurko"
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-amber-50 hover:text-amber-800"
            >
              <LayoutDashboard className="h-4 w-4 text-amber-600" />
              <span>{lang === "pl" ? "Moje Biurko" : "My Desk"}</span>
            </Link>

            <Link
              href="/dokumenty"
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                isDocs
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <FileText className="h-4 w-4" />
              <span>{t.navGenerators}</span>
            </Link>

            <Link
              href="/kalkulatory"
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                isCalcs
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Calculator className="h-4 w-4" />
              <span>{t.navCalculators}</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <Globe className="ml-2 mr-1 h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => handleLangChange("pl")}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                lang === "pl"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              PL
            </button>
            <button
              type="button"
              onClick={() => handleLangChange("en")}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                lang === "en"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Bar */}
      <div className="flex md:hidden border-t border-slate-100 bg-white/90 px-3 py-1.5 justify-around gap-1">
        <Link
          href="/"
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
            isHome ? "bg-slate-900 text-white" : "text-slate-600"
          }`}
        >
          <Home className="h-3.5 w-3.5" />
          {t.navHome}
        </Link>
        <Link
          href="/dokumenty"
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
            isDocs ? "bg-slate-900 text-white" : "text-slate-600"
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          {t.navGenerators}
        </Link>
        <Link
          href="/kalkulatory"
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
            isCalcs ? "bg-slate-900 text-white" : "text-slate-600"
          }`}
        >
          <Calculator className="h-3.5 w-3.5" />
          {t.navCalculators}
        </Link>
      </div>
    </header>
  );
}
