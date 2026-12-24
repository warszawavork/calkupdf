"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Cookie, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";
import {
  CONSENT_STORAGE_KEY,
  isGlobalPrivacyControlEnabled,
  pushGtagConsentUpdate,
  readStoredConsent,
} from "@/lib/consent";

type InfoModal = "privacy" | "terms" | null;

/**
 * Centered GDPR / PKE Art. 399 / UK GDPR / CH nDSG / CCPA-GPC / Google Consent Mode v2 modal.
 * - Mounted once in RootLayout so it covers every route (including /en, generators, calculators, blog, /admin).
 * - Equal-weight "Essential only" & "Accept all" buttons + granular Advertising / Analytics toggles.
 * - Automatically honors browser Global Privacy Control (GPC) signal (US state privacy laws).
 * - Automatically defers if Google's certified IAB TCF Privacy & Messaging CMP (window.__tcfapi) is active.
 */
export function CookieConsentBar() {
  const [visible, setVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [lang, setLang] = useState<Lang>("pl");
  const [infoModal, setInfoModal] = useState<InfoModal>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedNotice, setClearedNotice] = useState(false);
  const [adsEnabled, setAdsEnabled] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [gpcActive, setGpcActive] = useState(false);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const dialogPanelRef = useRef<HTMLDivElement>(null);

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
      const gpc = isGlobalPrivacyControlEnabled();
      setGpcActive(gpc);
      try {
        const stored = readStoredConsent();
        if (stored) {
          setAdsEnabled(gpc ? false : stored.ads);
          setAnalyticsEnabled(gpc ? false : stored.analytics);
        }
        const hasGoogleCmp = typeof (window as { __tcfapi?: unknown }).__tcfapi === "function";
        if (hasGoogleCmp) return;
        if (gpc && !stored) {
          const record = {
            level: "essential" as const,
            ads: false,
            analytics: false,
            gpcApplied: true,
            acceptedAt: new Date().toISOString(),
          };
          localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
          pushGtagConsentUpdate({ ads: false, analytics: false });
          return;
        }
        if (!stored) {
          lastFocusedRef.current = document.activeElement as HTMLElement | null;
          setVisible(true);
        }
      } catch {
        setVisible(true);
      }
    }, 180);

    const openConsent = () => {
      lastFocusedRef.current = document.activeElement as HTMLElement | null;
      const stored = readStoredConsent();
      const gpc = isGlobalPrivacyControlEnabled();
      setGpcActive(gpc);
      setAdsEnabled(gpc ? false : Boolean(stored?.ads));
      setAnalyticsEnabled(gpc ? false : Boolean(stored?.analytics));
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
    if (!visible && !infoModal) return;
    if (visible && !infoModal) {
      dialogPanelRef.current?.focus();
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (infoModal) {
        setInfoModal(null);
        return;
      }
      // Allow Escape dismissal once the user already has a saved choice (reopened settings)
      if (readStoredConsent() !== null) {
        setVisible(false);
        const prev = lastFocusedRef.current;
        if (prev && typeof prev.focus === "function") {
          window.setTimeout(() => prev.focus(), 0);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, infoModal]);

  const restoreFocus = () => {
    const prev = lastFocusedRef.current;
    if (prev && typeof prev.focus === "function") {
      window.setTimeout(() => prev.focus(), 0);
    }
  };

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
    setAdsEnabled(false);
    setAnalyticsEnabled(false);
    pushGtagConsentUpdate({ ads: false, analytics: false });
    setConfirmClear(false);
    setClearedNotice(true);
    setVisible(false);
    window.dispatchEvent(new Event("calcupdf-consent-change"));
    restoreFocus();
  };

  const savePrefs = (prefs: { ads: boolean; analytics: boolean }) => {
    const gpc = isGlobalPrivacyControlEnabled();
    const effectiveAds = gpc ? false : prefs.ads;
    const effectiveAnalytics = gpc ? false : prefs.analytics;
    const level: "all" | "essential" | "custom" =
      effectiveAds && effectiveAnalytics
        ? "all"
        : !effectiveAds && !effectiveAnalytics
          ? "essential"
          : "custom";
    try {
      localStorage.setItem(
        CONSENT_STORAGE_KEY,
        JSON.stringify({
          level,
          ads: effectiveAds,
          analytics: effectiveAnalytics,
          gpcApplied: gpc,
          acceptedAt: new Date().toISOString(),
        })
      );
      setAdsEnabled(effectiveAds);
      setAnalyticsEnabled(effectiveAnalytics);
      pushGtagConsentUpdate({ ads: effectiveAds, analytics: effectiveAnalytics });
      window.dispatchEvent(
        new CustomEvent("calcupdf-consent-change", {
          detail: { level, ads: effectiveAds, analytics: effectiveAnalytics },
        })
      );
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
    restoreFocus();
  };

  if (!visible && !infoModal) return null;

  const pl = lang === "pl";
  const privacyHref = pl ? "/polityka-prywatnosci" : "/en/privacy";
  const termsHref = pl ? "/regulamin" : "/en/terms";
  const hasSavedConsent = readStoredConsent() !== null;

  return (
    <>
      {visible && !infoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-consent-title"
          aria-label={
            pl
              ? "Ustawienia prywatności i cookies (RODO)"
              : "Privacy & cookie preferences (GDPR / CCPA)"
          }
          className="fixed inset-0 z-[75] flex items-center justify-center bg-[#20252B]/60 p-3 sm:p-5 backdrop-blur-xs print:hidden"
        >
          <div
            ref={dialogPanelRef}
            tabIndex={-1}
            className="studio-panel-reveal w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl border border-[#20252B]/14 bg-white shadow-[0_28px_70px_-18px_rgba(32,37,43,0.42)] focus:outline-none focus-visible:outline-none"
          >
            {/* Studio Warm Canvas + Graphite header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#20252B]/10 bg-[#FAF8F4] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
                  <Cookie className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="cookie-consent-title"
                    className="text-sm sm:text-base font-extrabold tracking-tight text-[#20252B]"
                  >
                    {pl ? "Prywatność i pliki cookies w CalcuPDF" : "Privacy & Cookies at CalcuPDF"}
                  </h2>
                  <p className="text-[11px] font-medium text-[#626C7A]">
                    {pl
                      ? "RODO, PKE (art. 399), UK GDPR, CCPA/GPC i Google Consent Mode v2"
                      : "GDPR, ePrivacy, UK GDPR, CCPA/GPC & Google Consent Mode v2"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DCE8E6] text-[#1F4E4A]"
                >
                  <ShieldCheck className="h-4 w-4" />
                </span>
                {hasSavedConsent && (
                  <button
                    type="button"
                    onClick={() => {
                      setVisible(false);
                      restoreFocus();
                    }}
                    aria-label={pl ? "Zamknij ustawienia prywatności" : "Close privacy settings"}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#20252B]/12 bg-white text-[#4E5866] hover:bg-[#EFEBE3] hover:text-[#20252B] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-xs sm:text-[13px] leading-relaxed text-[#4E5866]">
              <p>
                {pl ? (
                  <>
                    W trybie gościa Twoje szkice, logo, kalkulacje oraz eksport PDF/JPG działają{" "}
                    <strong className="text-[#20252B]">lokalnie w przeglądarce</strong> (z
                    wyjątkiem dobrowolnych funkcji sieciowych, takich jak Konto Google/chmura,
                    czat Lisek AI czy formularze Tally B2B). Opcjonalne cookies reklamowe ({" "}
                    <strong className="text-[#20252B]">Google AdSense</strong>) i analityczne
                    uruchamiamy <strong className="text-[#20252B]">wyłącznie za Twoją zgodą</strong>.
                  </>
                ) : (
                  <>
                    In guest mode your drafts, logo, calculations, and PDF/JPG export stay{" "}
                    <strong className="text-[#20252B]">local in your browser</strong> (except
                    optional server features like Google Cloud sync, Fox AI chat, or Tally B2B
                    forms). Optional advertising (
                    <strong className="text-[#20252B]">Google AdSense</strong>) and analytics
                    cookies remain off <strong className="text-[#20252B]">unless you consent</strong>.
                  </>
                )}
              </p>

              {gpcActive && (
                <div className="rounded-xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/65 px-3.5 py-2 text-[11.5px] font-semibold text-[#1F4E4A]">
                  {pl
                    ? "Wykryliśmy sygnał przeglądarki Global Privacy Control (GPC) - opcjonalne cookies reklamowe i analityczne pozostają zablokowane."
                    : "Global Privacy Control (GPC) browser signal detected - optional advertising and analytics cookies stay disabled."}
                </div>
              )}

              {/* Toggleable granular category details */}
              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowDetails((v) => !v)}
                  aria-expanded={showDetails}
                  className="flex w-full min-h-[42px] items-center justify-between px-4 py-2.5 text-left text-xs font-extrabold text-[#20252B] hover:bg-[#EFEBE3]/70 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                    {pl ? "Dostosuj kategorie zgód (Consent Mode v2)" : "Customize consent categories"}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#626C7A] transition-transform duration-150 ${
                      showDetails ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {showDetails && (
                  <div className="space-y-2.5 border-t border-[#20252B]/10 bg-white px-4 py-3 text-[11.5px]">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-[#20252B]">
                          {pl ? "1. Niezbędne i pamięć lokalna" : "1. Essential & local storage"}
                        </div>
                        <p className="text-[#626C7A]">
                          {pl
                            ? "Język PL/EN, szkice w localStorage, bezpieczeństwo sesji i zapis tej decyzji."
                            : "PL/EN language, localStorage drafts, session security, and saving this preference."}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-[#1F4E4A] whitespace-nowrap">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        {pl ? "Zawsze aktywne" : "Always on"}
                      </span>
                    </div>

                    <label className="flex items-start justify-between gap-3 border-t border-[#20252B]/8 pt-2.5 cursor-pointer">
                      <div>
                        <div className="font-bold text-[#20252B]">
                          {pl ? "2. Reklamowe (Google AdSense)" : "2. Advertising (Google AdSense)"}
                        </div>
                        <p className="text-[#626C7A]">
                          {pl
                            ? "Sygnały ad_storage, ad_user_data oraz ad_personalization (reklamy spersonalizowane)."
                            : "ad_storage, ad_user_data and ad_personalization signals (personalized ads)."}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={adsEnabled}
                        disabled={gpcActive}
                        onChange={(e) => setAdsEnabled(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#20252B]/25 disabled:opacity-40"
                      />
                    </label>

                    <label className="flex items-start justify-between gap-3 border-t border-[#20252B]/8 pt-2.5 cursor-pointer">
                      <div>
                        <div className="font-bold text-[#20252B]">
                          {pl ? "3. Analityczne i statystyka" : "3. Analytics & measurement"}
                        </div>
                        <p className="text-[#626C7A]">
                          {pl
                            ? "Sygnał analytics_storage do pomiaru wydajności i popularności narzędzi."
                            : "analytics_storage signal for aggregate performance and feature measurement."}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={analyticsEnabled}
                        disabled={gpcActive}
                        onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#20252B]/25 disabled:opacity-40"
                      />
                    </label>

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => savePrefs({ ads: adsEnabled, analytics: analyticsEnabled })}
                        className="min-h-[36px] rounded-xl border border-[#20252B]/20 bg-[#FAF8F4] px-3.5 py-1.5 text-[11.5px] font-bold text-[#20252B] hover:border-[#E98636] hover:bg-[#FDF1E5] transition-colors cursor-pointer"
                      >
                        {pl ? "Zapisz wybrane" : "Save selection"}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Equal-weight compliant buttons */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 pt-1">
                <button
                  type="button"
                  onClick={() => savePrefs({ ads: false, analytics: false })}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#20252B]/25 bg-white px-4 py-2.5 text-xs sm:text-[13px] font-extrabold text-[#20252B] transition-colors hover:border-[#20252B] hover:bg-[#FAF8F4] cursor-pointer"
                >
                  {pl ? "Tylko niezbędne" : "Essential only"}
                </button>
                <button
                  type="button"
                  disabled={gpcActive}
                  onClick={() => savePrefs({ ads: true, analytics: true })}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#20252B] px-4 py-2.5 text-xs sm:text-[13px] font-extrabold text-white transition-colors hover:bg-[#2E353E] disabled:opacity-45 cursor-pointer"
                >
                  {pl ? "Akceptuję wszystkie" : "Accept all"}
                </button>
              </div>

              {/* Legal links */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#20252B]/8 pt-3 text-[11px] text-[#626C7A]">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={privacyHref}
                    onClick={() => setVisible(false)}
                    className="font-bold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
                  >
                    {pl ? "Polityka Prywatności" : "Privacy Policy"}
                  </Link>
                  <Link
                    href={termsHref}
                    onClick={() => setVisible(false)}
                    className="font-bold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
                  >
                    {pl ? "Regulamin" : "Terms of Use"}
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoModal("privacy")}
                  className="font-bold text-[#20252B] hover:text-[#A94D0E] underline decoration-[#20252B]/25 underline-offset-2 cursor-pointer"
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
                ? "Polityka Prywatności - CalcuPDF"
                : "Privacy Policy - CalcuPDF"
              : pl
                ? "Warunki korzystania - CalcuPDF"
                : "Terms of Use - CalcuPDF"
          }
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#20252B]/60 p-4 backdrop-blur-xs print:hidden"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="studio-panel-reveal w-full max-w-lg rounded-3xl border border-[#20252B]/14 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#20252B]/8 pb-3">
              <h2 className="text-lg font-extrabold text-[#20252B]">
                {infoModal === "privacy"
                  ? pl
                    ? "Zarządzanie prywatnością - CalcuPDF"
                    : "Privacy controls - CalcuPDF"
                  : pl
                    ? "Warunki korzystania - CalcuPDF"
                    : "Terms of Use - CalcuPDF"}
              </h2>
              <button
                type="button"
                aria-label={pl ? "Zamknij okno" : "Close dialog"}
                onClick={() => setInfoModal(null)}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#626C7A] hover:bg-[#FAF8F4] hover:text-[#20252B] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {infoModal === "privacy" ? (
              <div className="space-y-3 text-sm text-[#4E5866] leading-relaxed">
                <p>
                  {pl ? (
                    <>
                      W trybie gościa szkice dokumentów, logo, pieczątki oraz eksport PDF/JPG
                      działają lokalnie w Twojej przeglądarce (<code>localStorage</code>).
                      Dobrowolne funkcje sieciowe (Konto Google, Lisek AI, Tally) opisuje{" "}
                      <Link
                        href={privacyHref}
                        onClick={() => setInfoModal(null)}
                        className="font-semibold text-[#A94D0E] underline"
                      >
                        Polityka Prywatności
                      </Link>
                      .
                    </>
                  ) : (
                    <>
                      In guest mode drafts, logos, stamps, and PDF/JPG export remain locally in
                      your browser (<code>localStorage</code>). Optional network features (Google
                      Account, Fox AI, Tally) are detailed in our{" "}
                      <Link
                        href={privacyHref}
                        onClick={() => setInfoModal(null)}
                        className="font-semibold text-[#A94D0E] underline"
                      >
                        Privacy Policy
                      </Link>
                      .
                    </>
                  )}
                </p>

                <div className="mt-4 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#20252B]">
                    {pl ? "Szybkie działania RODO / CCPA" : "Quick GDPR / CCPA actions"}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => savePrefs({ ads: false, analytics: false })}
                      className="min-h-[36px] rounded-xl border border-[#20252B]/20 bg-white px-3 py-1.5 text-xs font-bold text-[#20252B] hover:bg-[#EFEBE3] cursor-pointer"
                    >
                      {pl ? "Tylko niezbędne" : "Essential only"}
                    </button>
                    <button
                      type="button"
                      disabled={gpcActive}
                      onClick={() => savePrefs({ ads: true, analytics: true })}
                      className="min-h-[36px] rounded-xl bg-[#20252B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2E353E] disabled:opacity-45 cursor-pointer"
                    >
                      {pl ? "Akceptuję wszystkie" : "Accept all"}
                    </button>
                    {!confirmClear ? (
                      <button
                        type="button"
                        onClick={() => setConfirmClear(true)}
                        className="min-h-[36px] rounded-xl border border-[#9A2C22]/25 bg-[#FEF2F1] px-3 py-1.5 text-xs font-bold text-[#9A2C22] hover:bg-[#FDE2DF] cursor-pointer"
                      >
                        {pl ? "Wyczyść dane lokalne" : "Clear local data"}
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#9A2C22]/30 bg-[#FEF2F1] px-3 py-2 text-xs text-[#9A2C22] w-full">
                        <span className="font-semibold">
                          {pl
                            ? "Usunąć wszystkie zapisane szkice, historię i style calcupdf_*?"
                            : "Delete all saved calcupdf_* drafts, history, and styles?"}
                        </span>
                        <div className="flex gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => setConfirmClear(false)}
                            className="rounded-lg border border-[#20252B]/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#20252B] cursor-pointer"
                          >
                            {pl ? "Anuluj" : "Cancel"}
                          </button>
                          <button
                            type="button"
                            onClick={clearCalcuPdfLocalData}
                            className="rounded-lg bg-[#9A2C22] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#7F231B] cursor-pointer"
                          >
                            {pl ? "Tak, wyczyść" : "Yes, clear"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  {clearedNotice && (
                    <p className="text-xs font-semibold text-[#1F4E4A]">
                      {pl
                        ? "Wyczyszczono wszystkie dane lokalne calcupdf_* z tej przeglądarki."
                        : "All local calcupdf_* data has been cleared from this browser."}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-[#4E5866] leading-relaxed">
                <p>
                  {pl
                    ? "Wszystkie generowane oferty, faktury, listy przewozowe, protokoły i kalkulacje mają charakter wyłącznie pomocniczy. Użytkownik zobowiązany jest do ich weryfikacji przed oficjalnym użyciem lub rozliczeniem podatkowym."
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
