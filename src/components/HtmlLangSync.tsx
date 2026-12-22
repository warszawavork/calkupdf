"use client";

import { useEffect } from "react";
import { LANG_STORAGE_KEY } from "@/lib/i18n";

export function HtmlLangSync({ lang }: { lang: "pl" | "en" }) {
  useEffect(() => {
    const prevLang = document.documentElement.lang;
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
      window.dispatchEvent(new Event("calcupdf-lang-change"));
    } catch {
      /* ignore */
    }
    return () => {
      document.documentElement.lang = prevLang || "pl";
    };
  }, [lang]);

  return null;
}
