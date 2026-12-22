"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { FoxLogo } from "@/components/FoxLogo";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";

export function SiteFooter() {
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
    const sync = () => {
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
    const timer = window.setTimeout(sync, 0);
    window.addEventListener("calcupdf-lang-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-lang-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const pl = lang === "pl";

  const linkClass =
    "text-xs sm:text-[13px] text-slate-600 dark:text-[#9CA6B8] hover:text-slate-950 dark:hover:text-[#F5DCAB] transition-colors";

  return (
    <footer className="mt-auto border-t border-slate-200/85 dark:border-white/[0.08] bg-white/95 dark:bg-[#0A0D12]/96 backdrop-blur-md">
      <div
        aria-hidden="true"
        className="h-px w-full bg-gradient-to-r from-transparent via-amber-500/35 to-transparent dark:via-[#DFA44C]/35"
      />
      <div className="mx-auto max-w-[1440px] px-4 pt-10 pb-22 sm:px-8 sm:pt-12 sm:pb-14 lg:pb-10">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand & Local-First Promise */}
          <div className="lg:col-span-4 space-y-3.5">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <FoxLogo className="h-9 w-9" />
              <span className="text-lg font-extrabold tracking-tight text-slate-950 dark:text-[#F4F5F7]">
                Calcu<span className="text-amber-600 dark:text-[#E4AB52]">PDF</span>
              </span>
            </Link>
            <p className="max-w-sm text-xs sm:text-[13px] leading-relaxed text-slate-600 dark:text-[#9CA6B8]">
              {pl
                ? "Generatory dokumentów A4, faktur VAT (KSeF FA(3) XML) oraz kalkulatory budowlane i biznesowe w modelu Local-First (z dobrowolną chmurą Google i funkcjami API)."
                : "A4 document generators, VAT invoices (KSeF FA(3) XML), and business or construction calculators built Local-First (with optional Google cloud & API tools)."}
            </p>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-300/90">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                {pl
                  ? "Prywatność Local-First · Bez rejestracji"
                  : "Local-First Privacy · No signup required"}
              </span>
            </div>
          </div>

          {/* Column 2: Dokumenty A4 */}
          <nav aria-label={pl ? "Dokumenty A4" : "A4 Documents"} className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-950 dark:text-[#F5DCAB]">
              {pl ? "Dokumenty A4" : "A4 Documents"}
            </h3>
            <ul className="space-y-2">
              <li>
                <Link href="/dokumenty" className={linkClass}>
                  {pl ? "Centrum Dokumentów (14 wzorów)" : "Document Center (14 templates)"}
                </Link>
              </li>
              <li>
                <Link href="/generator-ofert" className={linkClass}>
                  {pl ? "Generator Ofert PDF" : "Offer Generator"}
                </Link>
              </li>
              <li>
                <Link href="/generator-faktur" className={linkClass}>
                  {pl ? "Generator Faktur VAT + KSeF" : "VAT Invoice + KSeF"}
                </Link>
              </li>
              <li>
                <Link href="/generator-cmr" className={linkClass}>
                  {pl ? "Generator CMR (TSL)" : "CMR Freight Generator"}
                </Link>
              </li>
              <li>
                <Link href="/umowa-kupna-sprzedazy-samochodu" className={linkClass}>
                  {pl ? "Umowa Kupna-Sprzedaży Auta" : "Car Sale Agreement"}
                </Link>
              </li>
            </ul>
          </nav>

          {/* Column 3: Kalkulatory & 3D */}
          <nav aria-label={pl ? "Kalkulatory i 3D" : "Calculators & 3D"} className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-950 dark:text-[#F5DCAB]">
              {pl ? "Kalkulatory i 3D" : "Calculators & 3D"}
            </h3>
            <ul className="space-y-2">
              <li>
                <Link href="/kalkulatory" className={linkClass}>
                  {pl ? "Wszystkie Kalkulatory" : "All Calculators"}
                </Link>
              </li>
              {signedIn && (
                <li>
                  <Link href="/konfiguratory" className={linkClass}>
                    {pl ? "Konfiguratory Branżowe 3D" : "3D Industry Configurators"}
                  </Link>
                </li>
              )}
              <li>
                <Link href="/kalkulator-plytek" className={linkClass}>
                  {pl ? "Kalkulator Płytek 3D" : "3D Tile Calculator"}
                </Link>
              </li>
              <li>
                <Link href="/kalkulator-wynagrodzen" className={linkClass}>
                  {pl ? "Kalkulator Wynagrodzeń 2026" : "Poland 2026 Salary Calculator"}
                </Link>
              </li>
              <li>
                <Link
                  href="/blog"
                  className="text-xs sm:text-[13px] font-semibold text-amber-800 dark:text-[#E4AB52] hover:text-amber-600 dark:hover:text-[#F5DCAB] transition-colors"
                >
                  {pl ? "Blog i Poradniki" : "Blog & Guides"}
                </Link>
              </li>
            </ul>
          </nav>

          {/* Column 4: Informacje i Prywatność */}
          <nav aria-label={pl ? "Informacje prawne" : "Legal & Info"} className="lg:col-span-2 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-950 dark:text-[#F5DCAB]">
              {pl ? "Informacje" : "Information"}
            </h3>
            <ul className="space-y-2">
              <li>
                <Link href={pl ? "/polityka-prywatnosci" : "/en/privacy"} className={linkClass}>
                  {pl ? "Polityka Prywatności" : "Privacy Policy"}
                </Link>
              </li>
              <li>
                <Link href={pl ? "/regulamin" : "/en/terms"} className={linkClass}>
                  {pl ? "Regulamin" : "Terms of Use"}
                </Link>
              </li>
              <li>
                <Link href={pl ? "/kontakt" : "/en/contact"} className={linkClass}>
                  {pl ? "Kontakt" : "Contact"}
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("calcupdf-open-shortcuts"))}
                  className={`${linkClass} cursor-pointer`}
                >
                  {pl ? "Skróty klawiszowe (?)" : "Keyboard shortcuts (?)"}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("calcupdf-open-consent"))}
                  className={`${linkClass} underline decoration-slate-300 dark:decoration-white/20 underline-offset-2 cursor-pointer`}
                >
                  {pl ? "Ustawienia Cookies" : "Privacy & Cookie Choices"}
                </button>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/75 dark:border-white/[0.07] pt-5 text-xs text-slate-500 dark:text-[#7E899B] lg:pr-40">
          <span>© 2026 CalcuPDF · {pl ? "Dokumenty A4 i kalkulatory w przeglądarce" : "Browser-native A4 documents & calculators"}</span>
          <span className="tabular-nums">kontakt@calcupdf.com</span>
        </div>
      </div>
    </footer>
  );
}
