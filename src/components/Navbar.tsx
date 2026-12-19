"use client";

import Link from "next/link";
import { FileText, Calculator, Home, Globe, LayoutDashboard } from "lucide-react";
import { FoxLogo } from "./FoxLogo";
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
  onNavigate: (section: ActiveSection) => void;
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
  const isOffers =
    activeSection === "offers-choice" ||
    activeSection === "offers-editor" ||
    activeSection === "invoices-hub" ||
    activeSection === "invoices-editor" ||
    activeSection === "cmr-editor" ||
    activeSection === "protocol-editor";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-4 sm:px-8">
        {/* Left side: Bigger Brand + Navigation */}
        <div className="flex items-center gap-8">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="flex items-center gap-3 text-left group"
          >
            <FoxLogo className="h-12 w-12" />
            <div className="leading-tight">
              <span className="block text-xl font-extrabold tracking-tight text-slate-900">
                Calcu<span className="text-amber-600">PDF</span>
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.brandSub}
              </span>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1.5" aria-label="Główna nawigacja">
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                activeSection === "home"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Home className="h-4 w-4" />
              <span>{t.navHome}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (activeSection !== "home") onNavigate("home");
                setTimeout(() => {
                  document
                    .getElementById("moje-biurko")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 60);
              }}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-amber-50 hover:text-amber-800"
            >
              <LayoutDashboard className="h-4 w-4 text-amber-600" />
              <span>{lang === "pl" ? "Moje Biurko" : "My Desk"}</span>
            </button>

            <Link
              href="/dokumenty"
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                isOffers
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
                activeSection === "calculators" ||
                activeSection === "calc-paint" ||
                activeSection === "calc-flooring" ||
                activeSection === "calc-margin"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Calculator className="h-4 w-4" />
              <span>{t.navCalculators}</span>
            </Link>
          </nav>
        </div>

        {/* Right side: PL / EN Language Switcher */}
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <Globe className="ml-2 mr-1 h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => onLangChange("pl")}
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
              onClick={() => onLangChange("en")}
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

      {/* Clean Mobile Navigation Bar */}
      <div className="flex md:hidden border-t border-slate-100 bg-white/90 px-3 py-1.5 justify-around gap-1">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
            activeSection === "home"
              ? "bg-slate-900 text-white"
              : "text-slate-600"
          }`}
        >
          <Home className="h-3.5 w-3.5" />
          {t.navHome}
        </button>
        <Link
          href="/dokumenty"
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
            isOffers ? "bg-slate-900 text-white" : "text-slate-600"
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          {t.navGenerators}
        </Link>
        <Link
          href="/kalkulatory"
          className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
            activeSection === "calculators" ||
            activeSection === "calc-paint" ||
            activeSection === "calc-flooring" ||
            activeSection === "calc-margin"
              ? "bg-slate-900 text-white"
              : "text-slate-600"
          }`}
        >
          <Calculator className="h-3.5 w-3.5" />
          {t.navCalculators}
        </Link>
      </div>
    </header>
  );
}
