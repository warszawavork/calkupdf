"use client";

import React, { useState } from "react";
import { ShieldCheck, X } from "lucide-react";

type LegalModal = "privacy" | "terms" | "contact" | null;

export function SiteFooter() {
  const [modal, setModal] = useState<LegalModal>(null);

  return (
    <>
      <footer className="mt-auto border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-8">
          <div className="flex items-center gap-2.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              <strong className="text-slate-800">CalcuPDF</strong> · 100%
              lokalnie w Twojej przeglądarce (Twoje logo i oferty nie trafiają
              na serwer).
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-500">
            <button
              type="button"
              onClick={() => setModal("privacy")}
              className="hover:text-slate-900 transition-colors"
            >
              Polityka Prywatności
            </button>
            <button
              type="button"
              onClick={() => setModal("terms")}
              className="hover:text-slate-900 transition-colors"
            >
              Regulamin
            </button>
            <button
              type="button"
              onClick={() => setModal("contact")}
              className="hover:text-slate-900 transition-colors"
            >
              Kontakt
            </button>
            <span className="text-slate-400">
              © 2026 CalcuPDF
            </span>
          </div>
        </div>
      </footer>

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {modal === "privacy" && "Polityka Prywatności (Local-First)"}
                {modal === "terms" && "Regulamin serwisu CalcuPDF"}
                {modal === "contact" && "Kontakt — CalcuPDF"}
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modal === "privacy" && (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  Serwis <strong>CalcuPDF</strong> działa w architekturze{" "}
                  <strong>100% client-side</strong>. Wszystkie dane wpisywane
                  do generatorów ofert, faktur i kalkulatorów, w tym wgrywane
                  logo firmy i znak wodny, są przetwarzane wyłącznie w pamięci
                  Twojej przeglądarki.
                </p>
                <p>
                  Funkcja zapisu stylu oraz historii ofert korzysta wyłącznie z
                  lokalnej pamięci przeglądarki (<code>localStorage</code>) na
                  Twoim urządzeniu. Możesz ją w każdej chwili wyczyścić.
                </p>
                <p>
                  W przyszłości serwis może wyświetlać reklamy (np. Google
                  AdSense) po wcześniejszym uzyskaniu zgody użytkownika na
                  pliki cookies.
                </p>
              </div>
            )}

            {modal === "terms" && (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  Korzystanie z narzędzi dostępnych w serwisie{" "}
                  <strong>CalcuPDF</strong> jest bezpłatne i nie wymaga
                  rejestracji.
                </p>
                <p>
                  Użytkownik ponosi pełną odpowiedzialność za poprawność
                  merytoryczną, rachunkową oraz podatkową wygenerowanych
                  dokumentów PDF/JPG i kalkulacji.
                </p>
                <p>
                  Serwis jest udostępniany w stanie „tak jak jest” (as-is) i
                  jest stale rozwijany o nowe generatory oraz kalkulatory.
                </p>
              </div>
            )}

            {modal === "contact" && (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  Masz pomysł na nowy kalkulator, generator dokumentów lub
                  zauważyłeś błąd w <strong>CalcuPDF</strong>?
                </p>
                <p>
                  Napisz do nas — chętnie dodamy narzędzie, które oszczędzi Twój
                  czas w codziennej pracy.
                </p>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                  E-mail kontaktowy: <strong>kontakt@calcupdf.com</strong>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
