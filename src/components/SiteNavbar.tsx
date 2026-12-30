"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Lock, Sparkles } from "lucide-react";
import { HeaderAccountMenu } from "./HeaderAccountMenu";
import { FoxLogo } from "./FoxLogo";
import { GlobalSearchModal } from "./GlobalSearchModal";
import { LANG_STORAGE_KEY, Lang, UI_TEXT } from "@/lib/i18n";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";
import { getLocalizedRouteSet, resolveLangSwitchHref } from "@/lib/localeRouting";

/**
 * Unified global main navigation bar used across all subpages so the
 * top menu stays 100% consistent everywhere on CalcuPDF.
 */
export function SiteNavbar() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [lang, setLang] = useState<Lang>(() => (pathname.startsWith("/en") ? "en" : "pl"));
  const [signedIn, setSignedIn] = useState(false);
  const [assistantUnlocked, setAssistantUnlocked] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState((u) => {
      if (!active) return;
      setSignedIn(Boolean(u));
      if (!u) {
        setAssistantUnlocked(false);
        return;
      }
      void u
        .getIdToken()
        .then((idToken) =>
          fetch("/api/ai-assistants/access", {
            method: "GET",
            headers: { Authorization: `Bearer ${idToken}` },
            cache: "no-store",
          })
        )
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { ok?: boolean } | null) => {
          if (active) setAssistantUnlocked(Boolean(data?.ok));
        })
        .catch(() => {
          if (active) setAssistantUnlocked(false);
        });
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  useEffect(() => {
    const syncLang = () => {
      try {
        if (pathname.startsWith("/en") || window.location.pathname.startsWith("/en")) {
          setLang("en");
          return;
        }
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "pl") {
          setLang(saved);
        } else {
          setLang("pl");
        }
      } catch {
        /* ignore */
      }
    };
    const timer = window.setTimeout(syncLang, 0);
    window.addEventListener("calcupdf-lang-change", syncLang);
    window.addEventListener("storage", syncLang);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("storage", syncLang);
    };
  }, [pathname]);

  const handleLangChange = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
      window.dispatchEvent(new Event("calcupdf-lang-change"));
    } catch {
      /* ignore */
    }
    const targetHref = resolveLangSwitchHref(pathname, next);
    if (targetHref && targetHref !== pathname) {
      router.push(targetHref);
    }
  };

  const t = UI_TEXT[lang];
  const routes = getLocalizedRouteSet(lang);
  const isHome = pathname === "/" || pathname === "/en";
  const isDocs =
    pathname.startsWith("/dokumenty") ||
    pathname.startsWith("/generator-") ||
    pathname.startsWith("/protokol-") ||
    pathname.startsWith("/umowa-");
  const isCalcs =
    pathname.startsWith("/kalkulatory") || pathname.startsWith("/kalkulator-");
  const isConfigurators = pathname.startsWith("/konfiguratory");
  const isAiAssistants = pathname.startsWith("/asystenci-ai");
  const isContractFiller = pathname.startsWith("/wypelniacz-umow");
  const isBlog = pathname.startsWith("/blog");

  const navLinkClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-2.5 xl:px-3.5 py-1.5 text-[12px] xl:text-[13px] transition-all duration-150 whitespace-nowrap shrink-0 ${
      active
        ? "bg-[#20252B] font-bold text-white shadow-[0_4px_12px_-4px_rgba(32,37,43,0.45)]"
        : "font-semibold text-[#4E5866] hover:bg-[#F6F3EE] hover:text-[#20252B]"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#20252B]/10 bg-[#F6F3EE]/92 shadow-[0_1px_0_rgba(255,255,255,0.65),0_14px_32px_-26px_rgba(32,37,43,0.22)] backdrop-blur-xl">
      <div
        aria-hidden="true"
        className="pointer-events-none h-[1.5px] w-full bg-gradient-to-r from-transparent via-[#E98636]/55 to-transparent"
      />
      <div className="mx-auto flex h-15 sm:h-[74px] max-w-[1440px] items-center justify-between gap-2 lg:gap-3 xl:gap-6 px-3 sm:px-6 lg:px-5 xl:px-8">
        <Link href={routes.home} className="flex items-center gap-2 sm:gap-2.5 text-left group shrink-0">
          <FoxLogo lang={lang} className="h-9 w-9 sm:h-10 sm:w-10 transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none" />
          <span className="inline-flex items-center gap-1.5 text-[17px] sm:text-xl font-extrabold tracking-[-0.025em] text-[#20252B] whitespace-nowrap shrink-0">
            <span>
              Calcu<span className="text-[#A94D0E]">PDF</span>
            </span>
            <span
              title={
                lang === "pl"
                  ? "CalcuPDF jest aktywnie rozwijanym produktem (wersja BETA)"
                  : "CalcuPDF is actively developed (BETA)"
              }
              className="rounded-full border border-[#E98636]/40 bg-[#FDF1E5] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E] leading-none"
            >
              BETA
            </span>
          </span>
        </Link>

        <nav
          className="hidden lg:flex items-center gap-0.5 xl:gap-1 rounded-full border border-[#20252B]/10 bg-white/85 p-1 shadow-[0_6px_20px_-14px_rgba(32,37,43,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md"
          aria-label={lang === "pl" ? "Główna nawigacja" : "Main navigation"}
        >
          <Link href={routes.home} aria-current={isHome ? "page" : undefined} className={navLinkClass(isHome)}>
            {t.navHome}
          </Link>

          <Link href={routes.deskAnchor} className={navLinkClass(false)}>
            {lang === "pl" ? "Moje Biurko" : "My Desk"}
          </Link>

          <Link href={routes.generatorsAnchor} aria-current={isDocs ? "page" : undefined} className={navLinkClass(isDocs)}>
            {t.navGenerators}
          </Link>

          <Link href={routes.calculatorsAnchor} aria-current={isCalcs ? "page" : undefined} className={navLinkClass(isCalcs)}>
            {t.navCalculators}
          </Link>

          <Link
            href="/konfiguratory"
            aria-current={isConfigurators ? "page" : undefined}
            title={
              signedIn
                ? lang === "pl"
                  ? "Strefa prywatna B2B - Konfiguratory 3D"
                  : "Private B2B Zone - 3D Configurators"
                : lang === "pl"
                  ? "Strefa prywatna B2B - wymaga logowania"
                  : "Private B2B zone - login required"
            }
            className={navLinkClass(isConfigurators)}
          >
            <Lock
              className={`h-3.5 w-3.5 shrink-0 ${isConfigurators ? "text-[#E98636]" : "text-[#A94D0E]"}`}
              aria-hidden="true"
            />
            <span>{t.navConfigurators}</span>
          </Link>

          <Link
            href="/asystenci-ai"
            aria-current={isAiAssistants ? "page" : undefined}
            title={
              lang === "pl"
                ? "Studio Asystentów AI - 1 darmowy asystent i 100 odpowiedzi dziennie"
                : "AI Assistants Studio - 1 free assistant and 100 daily replies"
            }
            className={navLinkClass(isAiAssistants)}
          >
            <Sparkles
              className={`h-3.5 w-3.5 shrink-0 ${
                isAiAssistants ? "text-[#E98636]" : assistantUnlocked ? "text-[#1F4E4A]" : "text-[#A94D0E]"
              }`}
              aria-hidden="true"
            />
            <span>{t.navAiAssistants}</span>
          </Link>

          <Link
            href="/wypelniacz-umow"
            aria-current={isContractFiller ? "page" : undefined}
            title={
              lang === "pl"
                ? "Inteligentny Wypełniacz Umów (Ankieta -> PDF)"
                : "Smart Contract Filler (Q&A -> PDF)"
            }
            className={navLinkClass(isContractFiller)}
          >
            <span>{lang === "pl" ? "Wypełniacz Umów" : "Contract Filler"}</span>
          </Link>

          <Link href="/blog" aria-current={isBlog ? "page" : undefined} className={navLinkClass(isBlog)}>
            Blog
          </Link>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <HeaderAccountMenu lang={lang} />
          <div
            role="group"
            aria-label={lang === "pl" ? "Wybierz język" : "Select language"}
            className="inline-flex items-center rounded-full border border-[#20252B]/10 bg-white/85 p-0.5 shadow-[0_2px_8px_-6px_rgba(32,37,43,0.16)]"
          >
            <button
              type="button"
              onClick={() => handleLangChange("pl")}
              aria-pressed={lang === "pl"}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                lang === "pl"
                  ? "bg-[#20252B] text-white"
                  : "text-[#4E5866] hover:text-[#20252B]"
              }`}
            >
              PL
            </button>
            <button
              type="button"
              onClick={() => handleLangChange("en")}
              aria-pressed={lang === "en"}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                lang === "en"
                  ? "bg-[#20252B] text-white"
                  : "text-[#4E5866] hover:text-[#20252B]"
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Unified Mobile & Tablet Navigation Bar */}
      <nav
        aria-label={lang === "pl" ? "Nawigacja mobilna" : "Mobile navigation"}
        className="flex lg:hidden border-t border-[#20252B]/8 bg-[#FAF8F4]/95 pl-2 pr-3 py-1.5 items-center gap-0.5 overflow-x-auto no-scrollbar"
      >
        <Link
          href={routes.home}
          aria-current={isHome ? "page" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isHome
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
          }`}
        >
          {lang === "pl" ? "Start" : "Home"}
        </Link>
        <Link
          href={routes.deskAnchor}
          className="inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold text-[#4E5866] hover:bg-white hover:text-[#20252B] whitespace-nowrap shrink-0 touch-manipulation"
        >
          {lang === "pl" ? "Biurko" : "Desk"}
        </Link>
        <Link
          href={routes.generatorsAnchor}
          aria-current={isDocs ? "page" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isDocs
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
          }`}
        >
          {t.navGenerators}
        </Link>
        <Link
          href={routes.calculatorsAnchor}
          aria-current={isCalcs ? "page" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isCalcs
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
          }`}
        >
          {t.navCalculators}
        </Link>
        <Link
          href="/konfiguratory"
          aria-current={isConfigurators ? "page" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-0.5 rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isConfigurators
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
          }`}
        >
          <Lock
            className={`h-3 w-3 shrink-0 ${isConfigurators ? "text-[#E98636]" : "text-[#A94D0E]"}`}
            aria-hidden="true"
          />
          <span>3D</span>
        </Link>
        <Link
          href="/asystenci-ai"
          aria-label={t.navAiAssistants}
          aria-current={isAiAssistants ? "page" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-0.5 rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isAiAssistants
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
          }`}
        >
          <Sparkles
            className={`h-3 w-3 shrink-0 ${
              isAiAssistants ? "text-[#E98636]" : assistantUnlocked ? "text-[#1F4E4A]" : "text-[#A94D0E]"
            }`}
            aria-hidden="true"
          />
          <span>AI</span>
        </Link>
        <Link
          href="/wypelniacz-umow"
          aria-label={lang === "pl" ? "Wypełniacz Umów" : "Contract Filler"}
          aria-current={isContractFiller ? "page" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isContractFiller
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
          }`}
        >
          <span>{lang === "pl" ? "Umowy" : "Fill"}</span>
        </Link>
        <Link
          href="/blog"
          aria-current={isBlog ? "page" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isBlog
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
          }`}
        >
          Blog
        </Link>
      </nav>
      <GlobalSearchModal lang={lang} />
    </header>
  );
}
