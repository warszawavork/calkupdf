"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Cookie, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

const CONSENT_KEY = "calcupdf_consent_v2";

type InfoModal = "privacy" | "terms" | null;

function pushGtagConsent(level: "all" | "essential") {
  if (typeof window === "undefined") return;
  const w = window as Window & {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  };
  const state = level === "all" ? "granted" : "denied";
  const payload = {
    ad_storage: state,
    ad_user_data: state,
    ad_personalization: state,
    analytics_storage: state,
  };
  try {
    if (typeof w.gtag === "function") {
      w.gtag("consent", "update", payload);
    } else {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push(["consent", "update", payload]);
    }
  } catch {
    /* ignore */
  }
}

/**
 * Centered, impossible-to-miss GDPR / PKE Art. 399 / Google Consent Mode v2 modal.
 * - Complies with UODO & Google EU User Consent Policy: equal-weight "Essential only" & "Accept all" buttons.
 * - Automatically defers if Google's own Privacy & Messaging IAB TCF CMP (window.googlefc) is active.
 */
export function CookieConsentBar() {
  const [visible, setVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [lang, setLang] = useState<Lang>("pl");
  const [infoModal, setInfoModal] = useState<InfoModal>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedNotice, setClearedNotice] = useState(false);

  useEffect(() => {
    const syncLang = () => {
      try {
        if (window.location.pathname.startsWith("/en")) {
          setLang("en");
          return;
        }
        const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
        if (savedLang === "en" || savedLang === "pl") setLang(savedLang);
      } catch {
        /* ignore */
      }
    };

    const timer = window.setTimeout(() => {
      syncLang();
      try {
        // Respect Google's built-in IAB TCF Privacy & Messaging CMP only when __tcfapi is actually active
        const hasGoogleCmp = typeof (window as { __tcfapi?: unknown }).__tcfapi === "function";
        if (hasGoogleCmp) return;
        const saved = localStorage.getItem(CONSENT_KEY);
        if (!saved) setVisible(true);
      } catch {
        setVisible(true);
      }
    }, 180);

    const openConsent = () => {
      setConfirmClear(false);
      setClearedNotice(false);
      setVisible(true);
      setInfoModal(null);
    };

    window.addEventListener("calcupdf-lang-change", syncLang);
    window.addEventListener("storage", syncLang);
    window.addEventListener("calcupdf-open-consent", openConsent);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("storage", syncLang);
      window.removeEventListener("calcupdf-open-consent", openConsent);
    };
  }, []);

  useEffect(() => {
    if (!infoModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInfoModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [infoModal]);

  const clearCalcuPdfLocalData = () => {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith("calcupdf_")) {
          toRemove.push(key);
        }
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    pushGtagConsent("essential");
    setConfirmClear(false);
    setClearedNotice(true);
    setVisible(false);
    window.dispatchEvent(new Event("calcupdf-consent-change"));
  };

  const accept = (level: "all" | "essential") => {
    try {
      localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({ level, acceptedAt: new Date().toISOString() })
      );
      pushGtagConsent(level);
      window.dispatchEvent(
        new CustomEvent("calcupdf-consent-change", { detail: { level } })
      );
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  };

  if (!visible && !infoModal) return null;

  const pl = lang === "pl";

  return (
    <>
      {visible && !infoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pl ? "Ustawienia prywatności i cookies (RODO)" : "Privacy & cookie preferences (GDPR)"}
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/55 p-3 sm:p-5 backdrop-blur-xs print:hidden"
        >
          <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-amber-300/80 bg-white shadow-[0_28px_70px_-18px_rgba(15,23,42,0.45)]">
            {/* Dark obsidian header strip */}
            <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 px-5 py-4 text-white sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-400">
                  <Cookie className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold tracking-tight">
                    {pl ? "Prywatność i pliki cookies w CalcuPDF" : "Privacy & Cookies at CalcuPDF"}
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    {pl
                      ? "Zgodność z RODO, PKE (art. 399) i Google Consent Mode v2"
                      : "GDPR, ePrivacy & Google Consent Mode v2"}
                  </p>
                </div>
              </div>
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-xs sm:text-[13px] leading-relaxed text-slate-600">
              <p>
                {pl ? (
                  <>
                    Twoje dokumenty, logo, pieczątki i kalkulacje powstają{" "}
                    <strong className="text-slate-950">lokalnie w przeglądarce</strong> (lub na
                    Twoim dobrowolnym Koncie Google w chmurze). Aby serwis pozostał bezpłatny,{" "}
                    <strong className="text-slate-950">wyłącznie za Twoją zgodą</strong> używamy
                    plików cookies partnerów reklamowych (w tym{" "}
                    <strong className="text-slate-950">Google AdSense</strong>) oraz analityki.
                  </>
                ) : (
                  <>
                    Your documents, logos, stamps, and calculations run{" "}
                    <strong className="text-slate-950">locally in your browser</strong> (or in your
                    voluntary Google cloud profile). To keep tools free,{" "}
                    <strong className="text-slate-950">only with your consent</strong> we use
                    advertising and analytics cookies (including{" "}
                    <strong className="text-slate-950">Google AdSense</strong>).
                  </>
                )}
              </p>

              {/* Toggleable category details */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowDetails((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-extrabold text-slate-900 hover:bg-slate-100/80 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600" />
                    {pl ? "Szczegóły kategorii zgód (Consent Mode v2)" : "Consent categories details"}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform ${
                      showDetails ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {showDetails && (
                  <div className="space-y-2 border-t border-slate-200 bg-white px-4 py-3 text-[11.5px]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900">
                          {pl ? "1. Niezbędne i pamięć lokalna" : "1. Essential & local storage"}
                        </div>
                        <p className="text-slate-500">
                          {pl
                            ? "Język PL/EN, szkice dokumentów w localStorage, bezpieczeństwo sesji."
                            : "PL/EN language, localStorage drafts, session security."}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800">
                        <Check className="h-3 w-3" />
                        {pl ? "Zawsze aktywne" : "Always on"}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-2 border-t border-slate-100 pt-2">
                      <div>
                        <div className="font-bold text-slate-900">
                          {pl ? "2. Reklamowe i analityczne (Google AdSense)" : "2. Advertising & Analytics (Google AdSense)"}
                        </div>
                        <p className="text-slate-500">
                          {pl
                            ? "Sygnały ad_storage, ad_user_data, ad_personalization i analytics_storage."
                            : "ad_storage, ad_user_data, ad_personalization and analytics_storage signals."}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-bold text-slate-700">
                        {pl ? "Wymaga zgody" : "Consent based"}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Equal-weight compliant buttons */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 pt-1">
                <button
                  type="button"
                  onClick={() => accept("essential")}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border-2 border-slate-900 bg-white px-4 py-2.5 text-xs sm:text-[13px] font-extrabold text-slate-950 transition-colors hover:bg-slate-100 cursor-pointer"
                >
                  {pl ? "Tylko niezbędne" : "Essential only"}
                </button>
                <button
                  type="button"
                  onClick={() => accept("all")}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border-2 border-slate-950 bg-slate-950 px-4 py-2.5 text-xs sm:text-[13px] font-extrabold text-white transition-colors hover:bg-amber-600 hover:border-amber-600 cursor-pointer"
                >
                  {pl ? "Akceptuję wszystkie" : "Accept all"}
                </button>
              </div>

              {/* Legal links */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/polityka-prywatnosci"
                    onClick={() => setVisible(false)}
                    className="font-bold text-slate-800 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
                  >
                    {pl ? "Polityka Prywatności" : "Privacy Policy"}
                  </Link>
                  <Link
                    href="/regulamin"
                    onClick={() => setVisible(false)}
                    className="font-bold text-slate-800 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
                  >
                    {pl ? "Regulamin" : "Terms of Use"}
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoModal("privacy")}
                  className="font-bold text-slate-700 hover:text-slate-950 underline underline-offset-2 cursor-pointer"
                >
                  {pl ? "Zarządzaj danymi lokalnymi" : "Manage local data"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {infoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            infoModal === "privacy"
              ? pl
                ? "Polityka Prywatności — CalcuPDF"
                : "Privacy Policy — CalcuPDF"
              : pl
                ? "Warunki korzystania — CalcuPDF"
                : "Terms of Use — CalcuPDF"
          }
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {infoModal === "privacy"
                  ? pl
                    ? "Polityka Prywatności — CalcuPDF"
                    : "Privacy Policy — CalcuPDF"
                  : pl
                    ? "Warunki korzystania (Regulamin) — CalcuPDF"
                    : "Terms of Use — CalcuPDF"}
              </h2>
              <button
                type="button"
                aria-label={pl ? "Zamknij okno" : "Close dialog"}
                onClick={() => setInfoModal(null)}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {infoModal === "privacy" ? (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  {pl ? (
                    <>
                      Generatory i kalkulatory <strong>CalcuPDF</strong> działają lokalnie w Twojej
                      przeglądarce — dokumenty, logo, pieczątki i szkice pozostają wyłącznie na Twoim
                      urządzeniu (<code>localStorage</code>).
                    </>
                  ) : (
                    <>
                      <strong>CalcuPDF</strong> generators and calculators run locally in your
                      browser — documents, logos, stamps, and drafts remain on your device (
                      <code>localStorage</code>).
                    </>
                  )}
                </p>
                <p>
                  {pl ? (
                    <>
                      Opcjonalne cookies reklamowe i analityczne (Google AdSense) działają w EOG
                      wyłącznie po Twojej zgodzie zgodnie z RODO, PKE art. 399 oraz Google Consent
                      Mode v2. Możesz w każdej chwili wycofać zgodę tutaj lub w stopce strony.
                    </>
                  ) : (
                    <>
                      Optional advertising and analytics cookies (Google AdSense) operate in the EEA
                      only with your consent under GDPR and Google Consent Mode v2. You can update
                      or withdraw consent anytime here or in the footer.
                    </>
                  )}
                </p>

                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800">
                    {pl ? "Zarządzanie prywatnością i danymi lokalnymi" : "Privacy & local data controls"}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => accept("essential")}
                      className="rounded-lg border border-slate-900 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer"
                    >
                      {pl ? "Tylko niezbędne" : "Essential only"}
                    </button>
                    <button
                      type="button"
                      onClick={() => accept("all")}
                      className="rounded-lg border border-slate-900 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      {pl ? "Akceptuję wszystkie" : "Accept all"}
                    </button>
                    {!confirmClear ? (
                      <button
                        type="button"
                        onClick={() => setConfirmClear(true)}
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        {pl ? "Wyczyść dane lokalne" : "Clear local data"}
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 w-full">
                        <span className="font-semibold">
                          {pl
                            ? "Usunąć wszystkie zapisane szkice, historię i style calcupdf_*?"
                            : "Delete all saved calcupdf_* drafts, history, and styles?"}
                        </span>
                        <div className="flex gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => setConfirmClear(false)}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            {pl ? "Anuluj" : "Cancel"}
                          </button>
                          <button
                            type="button"
                            onClick={clearCalcuPdfLocalData}
                            className="rounded bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
                          >
                            {pl ? "Tak, wyczyść" : "Yes, clear"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  {clearedNotice && (
                    <p className="text-xs font-semibold text-emerald-700">
                      {pl
                        ? "Wyczyszczono wszystkie dane lokalne calcupdf_* z tej przeglądarki."
                        : "All local calcupdf_* data has been cleared from this browser."}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  {pl ? (
                    <>
                      Korzystanie z narzędzi dostępnych w{" "}
                      <strong className="text-slate-900">CalcuPDF</strong> jest bezpłatne i nie
                      wymaga rejestracji.
                    </>
                  ) : (
                    <>
                      Using all tools in <strong className="text-slate-900">CalcuPDF</strong> is
                      free and requires no signup.
                    </>
                  )}
                </p>
                <p>
                  {pl
                    ? "Wszystkie generowane oferty, faktury, listy przewozowe, protokoły i kalkulacje mają charakter wyłącznie pomocniczy. Użytkownik zobowiązany jest do ich weryfikacji przed oficjalnym użyciem, wysłaniem do klienta lub rozliczeniem podatkowym."
                    : "All generated quotes, invoices, CMR notes, protocols, and estimates are provided as drafting aids. Please verify all figures and legal terms before client delivery or tax filing."}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
