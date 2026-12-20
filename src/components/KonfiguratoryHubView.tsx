"use client";

import React, { useEffect, useState } from "react";
import { ConfiguratorsSection } from "@/components/ConfiguratorsSection";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

export function KonfiguratoryHubView() {
  const [lang, setLang] = useState<Lang>("pl");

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

  return (
    <>
      <div className="max-w-3xl">
        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
          {pl
            ? "WebGL Studio 3D · Specyfikacja A4 · 1-Click do Oferty"
            : "WebGL 3D Studio · A4 Spec Export · 1-Click to Quote"}
        </div>
        <h1 className="mt-1 text-balance text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950">
          {pl ? "Interaktywne Konfiguratory " : "Interactive 3D Industry "}
          <span className="text-gradient-2k27">
            {pl ? "Branżowe 3D → PDF" : "Configurators → PDF"}
          </span>
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-500 leading-relaxed">
          {pl
            ? "Dobierz warianty produktowe w podglądzie 3D, wyeksportuj czystą specyfikację techniczną A4 PDF/JPG lub jednym kliknięciem przekaż gotowe pozycje do Generatora Ofert."
            : "Configure dimensions, finishes, and options in live 3D, export a crisp A4 technical PDF/JPG spec, or transfer line items straight into your Offer Generator."}
        </p>
      </div>

      <ConfiguratorsSection lang={lang} standalone />
    </>
  );
}
