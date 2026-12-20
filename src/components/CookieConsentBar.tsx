"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Cookie, X } from "lucide-react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

const CONSENT_KEY = "calcupdf_consent_v1";

type InfoModal = "privacy" | "terms" | null;

/**
 * Clean, friendly, unobtrusive bottom consent bar.
 * Respects bottom action docks and syncs live with the PL/EN switcher.
 */
export function CookieConsentBar() {
  const pathname = usePathname();
  const hasFullWidthDock =
    pathname === "/generator-ofert" || pathname === "/generator-faktur";
  const [visible, setVisible] = useState(false);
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
        const saved = localStorage.getItem(CONSENT_KEY);
        if (!saved) setVisible(true);
      } catch {
        setVisible(true);
      }
    }, 0);

    const openConsent = () => {
      setConfirmClear(false);
      setClearedNotice(false);
      setVisible(true);
      setInfoModal("privacy");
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
      {visible && (
        <div
          role="dialog"
          aria-label={pl ? "Ustawienia plików cookies i prywatności" : "Cookie and privacy preferences"}
          className={`fixed left-3 right-3 sm:right-auto sm:max-w-xl lg:left-1/2 lg:right-auto lg:-translate-x-1/2 lg:w-[calc(100%-22rem)] lg:max-w-3xl z-50 rounded-2xl border border-slate-200/95 dark:border-white/12 bg-white/95 dark:bg-[#10141B]/95 px-4 py-2.5 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.25)] dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] backdrop-blur-md ${
            hasFullWidthDock ? "bottom-20 sm:bottom-20" : "bottom-3 sm:bottom-4"
          }`}
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex items-start sm:items-center gap-2.5 text-[11px] leading-snug text-slate-600 dark:text-[#A7B1C2]">
              <Cookie className="mt-0.5 sm:mt-0 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-[#E4AB52]" />
              <p>
                {pl ? (
                  <>
                    Niezbędny zapis lokalny (język, szkice) +{" "}
                    <strong className="dark:text-[#F4F5F7]">wyłącznie za Twoją zgodą</strong> cookies reklamowe i analityczne (Google AdSense).{" "}
                    <button
                      type="button"
                      onClick={() => setInfoModal("privacy")}
                      className="font-semibold text-slate-900 dark:text-[#F4F5F7] underline decoration-slate-300 dark:decoration-white/25 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
                    >
                      Polityka Prywatności
                    </button>{" "}
                    ·{" "}
                    <button
                      type="button"
                      onClick={() => setInfoModal("terms")}
                      className="font-semibold text-slate-900 dark:text-[#F4F5F7] underline decoration-slate-300 dark:decoration-white/25 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
                    >
                      Regulamin
                    </button>
                  </>
                ) : (
                  <>
                    Essential local storage (language, drafts) +{" "}
                    <strong className="dark:text-[#F4F5F7]">only with consent</strong> optional ads & analytics cookies (Google AdSense).{" "}
                    <button
                      type="button"
                      onClick={() => setInfoModal("privacy")}
                      className="font-semibold text-slate-900 dark:text-[#F4F5F7] underline decoration-slate-300 dark:decoration-white/25 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
                    >
                      Privacy Policy
                    </button>{" "}
                    ·{" "}
                    <button
                      type="button"
                      onClick={() => setInfoModal("terms")}
                      className="font-semibold text-slate-900 dark:text-[#F4F5F7] underline decoration-slate-300 dark:decoration-white/25 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
                    >
                      Terms
                    </button>
                  </>
                )}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={() => accept("essential")}
                className="min-h-[44px] sm:min-h-[36px] rounded-lg border border-slate-900 dark:border-white/20 bg-white dark:bg-[#161B26] px-3 py-1.5 text-[11px] font-semibold text-slate-900 dark:text-[#F4F5F7] transition-colors hover:bg-slate-100 dark:hover:bg-[#1F2735] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
              >
                {pl ? "Tylko niezbędne" : "Essential only"}
              </button>
              <button
                type="button"
                onClick={() => accept("all")}
                className="min-h-[44px] sm:min-h-[36px] rounded-lg border border-slate-900 dark:border-[#DFA44C] bg-slate-900 dark:bg-[#DFA44C] px-3 py-1.5 text-[11px] font-semibold text-white dark:text-[#0B0E14] transition-colors hover:bg-slate-800 dark:hover:brightness-105 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
              >
                {pl ? "Akceptuj wszystkie" : "Accept all"}
              </button>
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
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#10141B] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-[#F4F5F7]">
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
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {infoModal === "privacy" ? (
              <div className="space-y-3 text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                <p>
                  {pl ? (
                    <>
                      Generatory i kalkulatory <strong>CalcuPDF</strong> działają
                      lokalnie w Twojej przeglądarce — dokumenty, logo, pieczątki i
                      szkice pozostają wyłącznie na Twoim urządzeniu (
                      <code>localStorage</code>).
                    </>
                  ) : (
                    <>
                      <strong>CalcuPDF</strong> generators and calculators run locally
                      in your browser — documents, logos, stamps, and drafts remain on
                      your device (<code>localStorage</code>).
                    </>
                  )}
                </p>
                <p>
                  {pl ? (
                    <>
                      Wyjątkiem jest dobrowolna rozmowa z pomocnikiem{" "}
                      <strong>Lisek AI</strong> — treść wpisana w czacie trafia do
                      endpointu <code>/api/ai</code> w celu wygenerowania odpowiedzi
                      (nie wysyłaj tam danych osobowych). Niezbędny zapis lokalny
                      zapamiętuje język i wybór zgody; opcjonalne cookies reklamowe
                      (np. Google AdSense) uruchamiają się wyłącznie po Twojej zgodzie.
                    </>
                  ) : (
                    <>
                      The only exception is voluntarily chatting with{" "}
                      <strong>Fox AI</strong> — your chat message is sent to{" "}
                      <code>/api/ai</code> to generate a reply (please do not enter
                      personal data). Essential storage remembers language and
                      consent choice; optional advertising cookies (e.g. Google AdSense)
                      run only with your consent.
                    </>
                  )}
                </p>

                <div className="mt-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800 dark:text-[#F4F5F7]">
                    {pl ? "Zarządzanie prywatnością i danymi lokalnymi" : "Privacy & local data controls"}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => accept("essential")}
                      className="rounded-lg border border-slate-900 dark:border-white/20 bg-white dark:bg-[#181E2A] px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-[#F4F5F7] hover:bg-slate-100 dark:hover:bg-[#222B3B] cursor-pointer"
                    >
                      {pl ? "Tylko niezbędne" : "Essential only"}
                    </button>
                    <button
                      type="button"
                      onClick={() => accept("all")}
                      className="rounded-lg border border-slate-900 dark:border-[#DFA44C] bg-slate-900 dark:bg-[#DFA44C] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:brightness-105 cursor-pointer"
                    >
                      {pl ? "Akceptuj wszystkie" : "Accept all"}
                    </button>
                    {!confirmClear ? (
                      <button
                        type="button"
                        onClick={() => setConfirmClear(true)}
                        className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/12 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/20 cursor-pointer"
                      >
                        {pl ? "Wyczyść dane lokalne" : "Clear local data"}
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/12 px-3 py-2 text-xs text-red-800 dark:text-red-200 w-full">
                        <span className="font-semibold">
                          {pl
                            ? "Usunąć wszystkie zapisane szkice, historię i style calcupdf_*?"
                            : "Delete all saved calcupdf_* drafts, history, and styles?"}
                        </span>
                        <div className="flex gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => setConfirmClear(false)}
                            className="rounded border border-slate-300 dark:border-white/20 bg-white dark:bg-[#141923] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#E5E8EE]"
                          >
                            {pl ? "Anuluj" : "Cancel"}
                          </button>
                          <button
                            type="button"
                            onClick={clearCalcuPdfLocalData}
                            className="rounded bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                          >
                            {pl ? "Tak, wyczyść" : "Yes, clear"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  {clearedNotice && (
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {pl
                        ? "Wyczyszczono wszystkie dane lokalne calcupdf_* z tej przeglądarki."
                        : "All local calcupdf_* data has been cleared from this browser."}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                <p>
                  {pl ? (
                    <>
                      Korzystanie z narzędzi dostępnych w <strong className="text-slate-900 dark:text-[#F4F5F7]">CalcuPDF</strong>{" "}
                      jest bezpłatne i nie wymaga rejestracji.
                    </>
                  ) : (
                    <>
                      Using all tools in <strong className="text-slate-900 dark:text-[#F4F5F7]">CalcuPDF</strong> is free and
                      requires no signup.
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
