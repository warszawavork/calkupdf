"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { FoxLogo } from "@/components/FoxLogo";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";
import { getLocalizedRouteSet } from "@/lib/localeRouting";

export function SiteFooter() {
  const pathname = usePathname() || "/";
  const [lang, setLang] = useState<Lang>(() => (pathname.startsWith("/en") ? "en" : "pl"));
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
        if (pathname.startsWith("/en") || window.location.pathname.startsWith("/en")) {
          setLang("en");
          return;
        }
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "pl") {
          setLang(saved);
        } else {
          setLang("pl");
        }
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
  }, [pathname]);

  const pl = lang === "pl";
  const routes = getLocalizedRouteSet(lang);

  const linkClass =
    "text-xs sm:text-[13px] text-[#4E5866] hover:text-[#20252B] hover:underline hover:decoration-[#E98636]/55 underline-offset-2 transition-colors";

  return (
    <footer className="mt-auto border-t border-[#20252B]/10 bg-white">
      <div
        aria-hidden="true"
        className="h-px w-full bg-gradient-to-r from-transparent via-[#E98636]/45 to-transparent"
      />
      <div className="mx-auto max-w-[1440px] px-4 pt-10 pb-22 sm:px-8 sm:pt-12 sm:pb-14 lg:pb-10">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand & Local-First Promise */}
          <div className="lg:col-span-4 space-y-3.5">
            <Link href={routes.home} prefetch={false} className="inline-flex items-center gap-2.5">
              <FoxLogo lang={lang} className="h-9 w-9" />
              <span className="text-lg font-extrabold tracking-tight text-[#20252B]">
                Calcu<span className="text-[#A94D0E]">PDF</span>
              </span>
            </Link>
            <p className="max-w-sm text-xs sm:text-[13px] leading-relaxed text-[#4E5866]">
              {pl
                ? "Generatory dokumentów A4, faktur VAT (KSeF FA(3) XML) oraz kalkulatory budowlane i biznesowe w modelu Local-First (z dobrowolną chmurą Google i funkcjami API)."
                : "A4 document generators, VAT invoices (KSeF FA(3) XML), and business or construction calculators built Local-First (with optional Google cloud & API tools)."}
            </p>
            <div className="inline-flex items-center gap-2 rounded-xl bg-[#DCE8E6]/65 px-3 py-1.5 text-xs font-semibold text-[#1F4E4A]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#1F4E4A]" />
              <span>
                {pl
                  ? "Prywatność Local-First · Bez rejestracji"
                  : "Local-First Privacy · No signup required"}
              </span>
            </div>
          </div>

          {/* Column 2: Dokumenty A4 */}
          <nav aria-label={pl ? "Dokumenty A4" : "A4 Documents"} className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[#20252B]">
              {pl ? "Dokumenty A4" : "A4 Documents"}
            </h3>
            <ul className="space-y-2">
              <li>
                <Link href="/dokumenty" prefetch={false} className={linkClass}>
                  {pl ? "Centrum Dokumentów (14 wzorów)" : "Document Center (14 templates)"}
                </Link>
              </li>
              <li>
                <Link href="/generator-ofert" prefetch={false} className={linkClass}>
                  {pl ? "Generator Ofert PDF" : "Offer Generator"}
                </Link>
              </li>
              <li>
                <Link href="/generator-faktur" prefetch={false} className={linkClass}>
                  {pl ? "Generator Faktur VAT + KSeF" : "VAT Invoice + KSeF"}
                </Link>
              </li>
              <li>
                <Link href="/generator-cmr" prefetch={false} className={linkClass}>
                  {pl ? "Generator CMR (TSL)" : "CMR Freight Generator"}
                </Link>
              </li>
              <li>
                <Link href="/protokol-odbioru" prefetch={false} className={linkClass}>
                  {pl ? "Protokół Odbioru Prac" : "Work Handover Protocol"}
                </Link>
              </li>
              <li>
                <Link href="/umowa-kupna-sprzedazy-samochodu" prefetch={false} className={linkClass}>
                  {pl ? "Umowa Kupna-Sprzedaży Auta" : "Car Sale Agreement"}
                </Link>
              </li>
            </ul>
          </nav>

          {/* Column 3: Kalkulatory & Blog */}
          <nav aria-label={pl ? "Kalkulatory i Poradniki" : "Calculators & Guides"} className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[#20252B]">
              {pl ? "Kalkulatory, AI i Blog" : "Calculators, AI & Guides"}
            </h3>
            <ul className="space-y-2">
              <li>
                <Link href="/kalkulatory" prefetch={false} className={linkClass}>
                  {pl ? "Wszystkie Kalkulatory" : "All Calculators"}
                </Link>
              </li>
              {signedIn && (
                <li>
                  <Link href="/konfiguratory" prefetch={false} className={linkClass}>
                    {pl ? "Konfiguratory Branżowe 3D" : "3D Industry Configurators"}
                  </Link>
                </li>
              )}
              <li>
                <Link href="/kalkulator-plytek" prefetch={false} className={linkClass}>
                  {pl ? "Kalkulator Płytek 3D" : "3D Tile Calculator"}
                </Link>
              </li>
              <li>
                <Link href="/kalkulator-wynagrodzen" prefetch={false} className={linkClass}>
                  {pl ? "Kalkulator Wynagrodzeń 2026" : "Poland 2026 Salary Calculator"}
                </Link>
              </li>
              <li>
                <Link href="/asystenci-ai" prefetch={false} className={linkClass}>
                  {pl ? "Studio Asystentów AI" : "AI Assistants Studio"}
                </Link>
              </li>
              <li>
                <Link
                  href="/blog"
                  prefetch={false}
                  className="text-xs sm:text-[13px] font-semibold text-[#A94D0E] hover:text-[#20252B] transition-colors"
                >
                  {pl ? "Blog i Poradniki" : "Blog & Guides"}
                </Link>
              </li>
            </ul>
          </nav>

          {/* Column 4: Informacje i Prywatność */}
          <nav aria-label={pl ? "Informacje prawne" : "Legal & Info"} className="lg:col-span-2 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[#20252B]">
              {pl ? "Informacje" : "Information"}
            </h3>
            <ul className="space-y-2">
              <li>
                <Link href={routes.privacy} prefetch={false} className={linkClass}>
                  {pl ? "Polityka Prywatności" : "Privacy Policy"}
                </Link>
              </li>
              <li>
                <Link href={routes.terms} prefetch={false} className={linkClass}>
                  {pl ? "Regulamin" : "Terms of Use"}
                </Link>
              </li>
              <li>
                <Link href={routes.contact} prefetch={false} className={linkClass}>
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
                  className={`${linkClass} underline decoration-[#20252B]/25 underline-offset-2 cursor-pointer`}
                >
                  {pl ? "Ustawienia Cookies" : "Privacy & Cookie Choices"}
                </button>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#20252B]/10 pt-5 text-xs text-[#6B7482] lg:pr-40">
          <span>
            © 2026 CalcuPDF ·{" "}
            {pl ? "Dokumenty A4 i kalkulatory w przeglądarce" : "Browser-native A4 documents & calculators"}
          </span>
          <a
            href="mailto:kontakt@calcupdf.com"
            className="tabular-nums font-medium text-[#20252B] hover:text-[#A94D0E] transition-colors"
          >
            kontakt@calcupdf.com
          </a>
        </div>
      </div>
    </footer>
  );
}
