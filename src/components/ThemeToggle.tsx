"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import {
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  ThemeMode,
  applyThemeToDom,
  readStoredTheme,
  setThemeMode,
} from "@/lib/theme";
import { Lang } from "@/lib/i18n";

export function ThemeToggle({ lang = "pl" }: { lang?: Lang }) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const sync = () => {
      const next = readStoredTheme();
      setTheme(next);
      applyThemeToDom(next);
    };
    const t = window.setTimeout(() => {
      sync();
      setMounted(true);
    }, 0);
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) sync();
    };
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<ThemeMode>).detail;
      if (detail === "dark" || detail === "light") {
        setTheme(detail);
      } else {
        sync();
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(THEME_CHANGE_EVENT, onCustom);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(THEME_CHANGE_EVENT, onCustom);
    };
  }, []);

  const isDark = mounted && theme === "dark";
  const nextLabel =
    lang === "pl"
      ? isDark
        ? "Przełącz na tryb jasny"
        : "Przełącz na tryb ciemny"
      : isDark
        ? "Switch to light mode"
        : "Switch to dark mode";

  const handleToggle = () => {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setThemeMode(next);
  };

  return (
    <button
      type="button"
      data-testid="theme-toggle"
      onClick={handleToggle}
      aria-label={nextLabel}
      aria-pressed={isDark}
      title={nextLabel}
      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50/80 text-slate-600 transition-all duration-200 hover:border-amber-400/80 hover:bg-white hover:text-slate-950 dark:border-white/12 dark:bg-[#141923] dark:text-[#D8B474] dark:hover:border-[#D4953A]/60 dark:hover:bg-[#1B2230] dark:hover:text-[#F5DCAB] cursor-pointer shrink-0"
    >
      <Sun className="hidden dark:block h-4 w-4 transition-transform duration-200" />
      <Moon className="block dark:hidden h-4 w-4 transition-transform duration-200" />
    </button>
  );
}
