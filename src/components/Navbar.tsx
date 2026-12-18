"use client";

import { FileText, Receipt, Calculator } from "lucide-react";

export type ActiveTab = "offers" | "invoices" | "calculators";

interface NavbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

export function Navbar({ activeTab, onTabChange }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6">
        {/* Left side: Brand + Navigation */}
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => onTabChange("offers")}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white font-bold text-sm shadow-sm">
              C
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-slate-900">
                Calku<span className="text-amber-600">PDF</span>
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Business Studio
              </span>
            </div>
          </button>

          <nav className="flex items-center gap-1" aria-label="Główna nawigacja">
            <button
              type="button"
              onClick={() => onTabChange("offers")}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === "offers"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <FileText className="h-4 w-4" />
              <span>Generator Ofert</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange("invoices")}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === "invoices"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Receipt className="h-4 w-4" />
              <span className="hidden sm:inline">Generator Faktur</span>
              <span className="sm:hidden">Faktury</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange("calculators")}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === "calculators"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Calculator className="h-4 w-4" />
              <span>Kalkulatory</span>
            </button>
          </nav>
        </div>

        {/* Right side: Reserved space for future controls (e.g. PL/EN switcher, account) */}
        <div className="hidden md:flex items-center gap-3">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-500">
            100% w przeglądarce · Bez rejestracji
          </span>
        </div>
      </div>
    </header>
  );
}
