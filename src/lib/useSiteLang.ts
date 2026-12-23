"use client";

import { useEffect, useState } from "react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

/**
 * Reactive site-wide PL/EN language hook synchronized with SiteNavbar / Navbar
 * via `localStorage` and the `calcupdf-lang-change` custom event.
 */
export function useSiteLang(initialLang?: Lang): Lang {
  const [lang, setLang] = useState<Lang>(initialLang ?? "pl");

  useEffect(() => {
    const sync = () => {
      try {
        if (window.location.pathname.startsWith("/en")) {
          setLang("en");
          return;
        }
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "pl") {
          setLang(saved);
        } else if (initialLang) {
          setLang(initialLang);
        }
      } catch {
        /* ignore storage errors */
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
  }, [initialLang]);

  return lang;
}
