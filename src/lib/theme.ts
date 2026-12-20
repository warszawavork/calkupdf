export type ThemeMode = "light" | "dark";

export const THEME_STORAGE_KEY = "calcupdf_theme_v1";
export const THEME_CHANGE_EVENT = "calcupdf-theme-change";

export function normalizeTheme(value: unknown): ThemeMode {
  return value === "dark" ? "dark" : "light";
}

export function resolveInitialTheme(
  stored: string | null | undefined,
  prefersDark = false
): ThemeMode {
  if (stored === "dark") return "dark";
  if (stored === "light") return "light";
  return prefersDark ? "dark" : "light";
}

export function readStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "dark" || raw === "light") return raw;
    return "light";
  } catch {
    return "light";
  }
}

export function applyThemeToDom(mode: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (mode === "dark") {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }
}

export function setThemeMode(mode: ThemeMode): void {
  applyThemeToDom(mode);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: mode }));
  } catch {
    /* ignore storage restrictions */
  }
}
