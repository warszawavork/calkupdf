"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-7 sm:px-8">
        <div className="flex items-center gap-2.5 text-xs text-slate-500">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 border border-emerald-200/80">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          </div>
          <span>
            <strong className="text-slate-900">CalcuPDF</strong> · 100% lokalnie
            w Twojej przeglądarce (Twoje logo, styl i dokumenty nie trafiają na serwer).
          </span>
        </div>

        <nav
          aria-label="Stopka"
          className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-500"
        >
          <Link
            href="/dokumenty"
            className="hover:text-slate-900 transition-colors"
          >
            Centrum Dokumentów
          </Link>
          <Link
            href="/generator-ofert"
            className="hover:text-slate-900 transition-colors"
          >
            Generator Ofert PDF
          </Link>
          <Link
            href="/generator-faktur"
            className="hover:text-slate-900 transition-colors"
          >
            Generator Faktur VAT
          </Link>
          <Link
            href="/kalkulatory"
            className="hover:text-slate-900 transition-colors"
          >
            Wszystkie Kalkulatory
          </Link>
          <Link
            href="/kalkulator-plytek"
            className="hover:text-slate-900 transition-colors"
          >
            Kalkulator Płytek
          </Link>
          <Link
            href="/generator-cmr"
            className="hover:text-slate-900 transition-colors"
          >
            Generator CMR
          </Link>
          <Link
            href="/umowa-kupna-sprzedazy-samochodu"
            className="hover:text-slate-900 transition-colors"
          >
            Umowa Auta PDF
          </Link>
          <Link
            href="/polityka-prywatnosci"
            className="hover:text-slate-900 transition-colors"
          >
            Polityka Prywatności
          </Link>
          <Link
            href="/regulamin"
            className="hover:text-slate-900 transition-colors"
          >
            Regulamin
          </Link>
          <Link
            href="/kontakt"
            className="hover:text-slate-900 transition-colors"
          >
            Kontakt
          </Link>
          <span className="text-slate-400">© 2026 CalcuPDF</span>
        </nav>
      </div>
    </footer>
  );
}
