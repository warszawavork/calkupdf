"use client";

import { useEffect } from "react";
import { HomeClient } from "@/components/HomeClient";
import type { HomeBlogPreviewPayload } from "@/lib/homeBlogPreview";
import { LANG_STORAGE_KEY } from "@/lib/i18n";

export function EnHomeClient({ blogPreview }: { blogPreview: HomeBlogPreviewPayload }) {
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

  return <HomeClient initialLang="en" blogPreview={blogPreview} />;
}
