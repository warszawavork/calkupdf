import type { Lang } from "./i18n";

export interface LocalizedRoutePair {
  pl: string;
  en: string;
}

/**
 * Routes that have distinct PL and EN canonical URLs.
 * Shared single-URL tool routes (e.g. /blog, /kalkulator-plytek, /dokumenty)
 * switch language reactively via localStorage without redirecting.
 */
export const LOCALIZED_ROUTE_PAIRS: readonly LocalizedRoutePair[] = [
  { pl: "/", en: "/en" },
  { pl: "/kontakt", en: "/en/contact" },
  { pl: "/polityka-prywatnosci", en: "/en/privacy" },
  { pl: "/regulamin", en: "/en/terms" },
] as const;

export function normalizePathname(pathname: string): string {
  const clean = (pathname || "/").split("?")[0]?.split("#")[0] || "/";
  if (clean.length > 1 && clean.endsWith("/")) {
    return clean.slice(0, -1);
  }
  return clean || "/";
}

/**
 * Resolves the target href when a user toggles PL <-> EN on the current pathname.
 * Returns `null` when the route uses a single URL for both languages (no navigation needed).
 */
export function resolveLangSwitchHref(
  pathname: string,
  targetLang: Lang
): string | null {
  const normalized = normalizePathname(pathname);
  for (const pair of LOCALIZED_ROUTE_PAIRS) {
    if (targetLang === "en" && normalized === pair.pl) {
      return pair.en;
    }
    if (targetLang === "pl" && normalized === pair.en) {
      return pair.pl;
    }
  }
  if (targetLang === "pl" && normalized.startsWith("/en/")) {
    return "/";
  }
  return null;
}

export interface LocalizedRouteSet {
  home: string;
  deskAnchor: string;
  generatorsAnchor: string;
  calculatorsAnchor: string;
  contact: string;
  privacy: string;
  terms: string;
}

export function getLocalizedRouteSet(lang: Lang): LocalizedRouteSet {
  const home = lang === "en" ? "/en" : "/";
  return {
    home,
    deskAnchor: `${home}#moje-biurko`,
    generatorsAnchor: `${home}#generatory-dokumentow`,
    calculatorsAnchor: `${home}#kalkulatory-sekcja`,
    contact: lang === "en" ? "/en/contact" : "/kontakt",
    privacy: lang === "en" ? "/en/privacy" : "/polityka-prywatnosci",
    terms: lang === "en" ? "/en/terms" : "/regulamin",
  };
}

export interface ContactFormInput {
  name: string;
  email: string;
  message: string;
}

export interface ContactFieldErrors {
  name?: string;
  email?: string;
  message?: string;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Pure client-side validation matching /api/contact constraints (name >= 2, valid email, message >= 15..3000).
 */
export function validateContactFormInput(
  input: ContactFormInput,
  lang: Lang
): { isValid: boolean; fieldErrors: ContactFieldErrors } {
  const pl = lang === "pl";
  const fieldErrors: ContactFieldErrors = {};

  const trimmedName = input.name.trim();
  const trimmedEmail = input.email.trim();
  const trimmedMessage = input.message.trim();

  if (trimmedName.length < 2) {
    fieldErrors.name = pl
      ? "Wpisz imię lub nazwę firmy (min. 2 znaki)."
      : "Enter your name or company (at least 2 characters).";
  } else if (trimmedName.length > 80) {
    fieldErrors.name = pl
      ? "Imię lub nazwa firmy może mieć maks. 80 znaków."
      : "Name or company cannot exceed 80 characters.";
  }

  if (!trimmedEmail || !SIMPLE_EMAIL_RE.test(trimmedEmail) || trimmedEmail.length > 160) {
    fieldErrors.email = pl
      ? "Podaj poprawny adres e-mail, np. jan@firma.pl."
      : "Enter a valid email address, e.g. alex@company.com.";
  }

  if (trimmedMessage.length < 15) {
    fieldErrors.message = pl
      ? "Wiadomość powinna mieć co najmniej 15 znaków."
      : "Message must be at least 15 characters long.";
  } else if (trimmedMessage.length > 3000) {
    fieldErrors.message = pl
      ? "Wiadomość może mieć maksymalnie 3000 znaków."
      : "Message cannot exceed 3000 characters.";
  }

  return {
    isValid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}
