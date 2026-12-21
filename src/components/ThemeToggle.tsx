"use client";

import { useEffect } from "react";
import { applyThemeToDom, THEME_STORAGE_KEY } from "@/lib/theme";
import { Lang } from "@/lib/i18n";

/**
 * Dark mode is intentionally disabled for the current release.
 * Keeps any existing import compiling cleanly while ensuring light mode stays enforced.
 */
export function ThemeToggle({ lang: _lang = "pl" }: { lang?: Lang }) {
  useEffect(() => {
    applyThemeToDom("light");
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);
  return null;
}
