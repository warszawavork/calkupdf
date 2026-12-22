"use client";

import { useEffect } from "react";
import Home from "@/app/page";
import { LANG_STORAGE_KEY } from "@/lib/i18n";

export function EnHomeClient() {
  useEffect(() => {
    const prevLang = document.documentElement.lang;
    document.documentElement.lang = "en";
    try {
      localStorage.setItem(LANG_STORAGE_KEY, "en");
      window.dispatchEvent(new Event("calcupdf-lang-change"));
    } catch {
      // Ignore
    }
    return () => {
      document.documentElement.lang = prevLang || "pl";
    };
  }, []);

  return <Home />;
}
