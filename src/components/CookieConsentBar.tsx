"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";

const CONSENT_KEY = "calkupdf_consent_v1";

/**
 * Minimal, unobtrusive bottom consent & legal disclaimer bar.
 * Covers EU cookies/AdSense consent, Privacy Policy, Terms, and a clear
 * liability disclaimer stating all generated documents & calculations
 * are auxiliary and require user verification before official use.
 */
export function CookieConsentBar() {
  const [visible, setVisible] = useState(false);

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

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Zgoda na pliki cookies i zastrzeżenie prawne"
      className="fixed bottom-3 left-3 right-3 z-50 mx-auto max-w-4xl rounded-xl border border-slate-200/90 bg-white/95 px-4 py-3 shadow-lg backdrop-blur"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-[11px] leading-relaxed text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p>
            Korzystając z <strong>CalkuPDF</strong>, akceptujesz{" "}
            <strong>pliki cookies</strong>,{" "}
            <strong>Politykę Prywatności</strong> oraz{" "}
            <strong>Regulamin</strong>. Wszystkie generowane dokumenty, oferty,
            faktury i kalkulacje mają charakter wyłącznie pomocniczy —{" "}
            <strong>wymagają sprawdzenia przez użytkownika</strong> przed
            użyciem lub rozliczeniem.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            onClick={() => accept("essential")}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
          >
            Tylko niezbędne
          </button>
          <button
            type="button"
            onClick={() => accept("all")}
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
          >
            Akceptuję
          </button>
        </div>
      </div>
    </div>
  );
}
