"use client";

import React, { useEffect, useState } from "react";
import { Cookie, X } from "lucide-react";

const CONSENT_KEY = "calkupdf_consent_v1";

type InfoModal = "privacy" | "terms" | null;

/**
 * Clean, friendly, unobtrusive bottom consent bar.
 * Clicking "Tak, akceptuję" confirms acceptance of cookies, Privacy Policy,
 * and Terms of Use (both accessible directly via clickable links).
 */
export function CookieConsentBar() {
  const [visible, setVisible] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModal>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  const accept = (level: "all" | "essential") => {
    try {
      localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({ level, acceptedAt: new Date().toISOString() })
      );
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  };

  if (!visible && !infoModal) return null;

  return (
    <>
      {visible && (
        <div
          role="dialog"
          aria-label="Informacja o cookies"
          className="fixed bottom-3 left-3 right-3 z-50 mx-auto max-w-3xl rounded-xl border border-slate-200/90 bg-white/95 px-4 py-3 shadow-lg backdrop-blur"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-600">
              <Cookie className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                Klikając <strong>„Tak, akceptuję”</strong>, akceptujesz pliki{" "}
                <strong>cookies</strong> oraz naszą{" "}
                <button
                  type="button"
                  onClick={() => setInfoModal("privacy")}
                  className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
                >
                  Politykę Prywatności
                </button>{" "}
                i{" "}
                <button
                  type="button"
                  onClick={() => setInfoModal("terms")}
                  className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
                >
                  Warunki korzystania (Regulamin)
                </button>
                .
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={() => accept("essential")}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Tylko niezbędne
              </button>
              <button
                type="button"
                onClick={() => accept("all")}
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Tak, akceptuję
              </button>
            </div>
          </div>
        </div>
      )}

      {infoModal && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {infoModal === "privacy"
                  ? "Polityka Prywatności — CalkuPDF"
                  : "Warunki korzystania (Regulamin) — CalkuPDF"}
              </h2>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {infoModal === "privacy" ? (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  Serwis <strong>CalkuPDF</strong> działa w 100% po stronie
                  przeglądarki użytkownika. Dane wpisywane do generatorów i
                  kalkulatorów, w tym logo i znak wodny, pozostają wyłącznie na
                  Twoim urządzeniu (<code>localStorage</code>).
                </p>
                <p>
                  Pliki cookies służą wyłącznie do zapamiętania Twoich preferencji
                  (np. języka) oraz — w przyszłości — do wyświetlania reklam
                  zgodnie z zasadami Google AdSense.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  Korzystanie z narzędzi dostępnych w <strong>CalkuPDF</strong>{" "}
                  jest bezpłatne i nie wymaga rejestracji.
                </p>
                <p>
                  Wszystkie generowane oferty, faktury, listy przewozowe,
                  protokoły i kalkulacje mają charakter wyłącznie pomocniczy.
                  Użytkownik zobowiązany jest do ich weryfikacji przed
                  oficjalnym użyciem, wysłaniem do klienta lub rozliczeniem
                  podatkowym.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
