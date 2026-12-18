"use client";

import { FileText, Calculator, Home } from "lucide-react";
import { FoxLogo } from "./FoxLogo";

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
  | "calc-margin";

interface NavbarProps {
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection) => void;
}

export function Navbar({ activeSection, onNavigate }: NavbarProps) {
  const isOffers =
    activeSection === "offers-choice" ||
    activeSection === "offers-editor" ||
    activeSection === "invoices-hub" ||
    activeSection === "invoices-editor";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur shadow-xs">
      <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-4 sm:px-8">
        {/* Left side: Bigger Brand + Navigation */}
        <div className="flex items-center gap-8">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="flex items-center gap-3 text-left group"
          >
            <FoxLogo className="h-11 w-11 shadow-sm transition-transform group-hover:scale-105" />
            <div className="leading-tight">
              <span className="block text-xl font-extrabold tracking-tight text-slate-900">
                Calku<span className="text-amber-600">PDF</span>
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Dokumenty i Kalkulatory PDF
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
              <span>Start</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("offers-choice")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                isOffers
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <FileText className="h-4 w-4" />
              <span>Generatory PDF</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("calculators")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                activeSection === "calculators"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Calculator className="h-4 w-4" />
              <span>Kalkulatory</span>
            </button>
          </nav>
        </div>

        {/* Right side: Reserved space for future items (e.g. PL/EN switcher) */}
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-500">
            100% w przeglądarce · Bez rejestracji
          </span>
        </div>
      </div>
    </header>
  );
}
