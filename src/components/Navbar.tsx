"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Globe, Lock, Search, Sparkles } from "lucide-react";
import { HeaderAccountMenu } from "./HeaderAccountMenu";
import { FoxLogo } from "./FoxLogo";
import { GlobalSearchModal } from "./GlobalSearchModal";
import { Lang, UI_TEXT } from "@/lib/i18n";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";
import { resolveLangSwitchHref } from "@/lib/localeRouting";

export type ActiveSection =
  | "home"
  | "offers-choice"
  | "offers-editor"
  | "invoices-hub"
  | "invoices-editor"
  | "cmr-editor"
  | "protocol-editor"
  | "calculators"
  | "calc-paint"
  | "calc-flooring"
  | "calc-margin"
  | "calc-fuel"
  | "calc-house";

interface NavbarProps {
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection, anchorId?: string) => void;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
}

export function Navbar({
  activeSection,
  onNavigate,
  lang,
  onLangChange,
}: NavbarProps) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const t = UI_TEXT[lang];
  const [activeAnchor, setActiveAnchor] = useState<string>("");
  const [assistantUnlocked, setAssistantUnlocked] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState((u) => {
      if (!active) return;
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
    const syncHash = () => {
      const h = typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
      setActiveAnchor(h);
    };
    const timer = window.setTimeout(syncHash, 0);
    window.addEventListener("hashchange", syncHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", syncHash);
    };
  }, []);

  const handleLangClick = (next: Lang) => {
    onLangChange(next);
    if (activeSection === "home") {
      const targetHref = resolveLangSwitchHref(pathname, next);
      if (targetHref && targetHref !== pathname) {
        router.push(targetHref);
      }
    }
  };

  const isDesk = activeSection === "home" && activeAnchor === "moje-biurko";
  const isOffers =
    activeSection === "offers-choice" ||
    activeSection === "offers-editor" ||
    activeSection === "invoices-hub" ||
    activeSection === "invoices-editor" ||
    activeSection === "cmr-editor" ||
    activeSection === "protocol-editor" ||
    (activeSection === "home" && activeAnchor === "generatory-dokumentow");

  const isCalcs =
    activeSection === "calculators" ||
    activeSection === "calc-paint" ||
    activeSection === "calc-flooring" ||
    activeSection === "calc-margin" ||
    activeSection === "calc-fuel" ||
    activeSection === "calc-house" ||
    (activeSection === "home" && activeAnchor === "kalkulatory-sekcja");

  const isHomeOnly = activeSection === "home" && !isDesk && !isOffers && !isCalcs;

  const goHomeTop = () => {
    setActiveAnchor("");
    if (typeof window !== "undefined" && window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    onNavigate("home");
  };

  const scrollToHomeAnchor = (anchorId: string) => {
    setActiveAnchor(anchorId);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${anchorId}`);
    }
    if (activeSection !== "home") {
      onNavigate("home", anchorId);
      return;
    }
    document
      .getElementById(anchorId)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const navLinkClass = (active: boolean) =>
    `relative py-2 px-0.5 xl:px-1 text-[12px] xl:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      active
        ? "text-[#20252B] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[#A94D0E]"
        : "text-[#20252B]/65 hover:text-[#20252B] after:absolute after:inset-x-1 after:bottom-0 after:h-[1.5px] after:origin-center after:scale-x-0 after:rounded-full after:bg-[#A94D0E]/45 after:transition-transform after:duration-200 hover:after:scale-x-100 motion-reduce:after:transition-none"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#20252B]/10 bg-[#F6F3EE]/94 shadow-[0_1px_0_rgba(32,37,43,0.03),0_12px_28px_-24px_rgba(32,37,43,0.18)] backdrop-blur-xl">
      <div
        aria-hidden="true"
        className="pointer-events-none h-px w-full bg-gradient-to-r from-transparent via-[#E98636]/45 to-transparent"
      />
      <div className="mx-auto flex h-14 sm:h-[72px] max-w-[1440px] items-center justify-between gap-1.5 sm:gap-2 lg:gap-2 xl:gap-5 px-2.5 sm:px-5 lg:px-3 xl:px-8">
        {/* Zone 1: Brand Lockup */}
        <button
          type="button"
          onClick={goHomeTop}
          className="flex items-center gap-1.5 xl:gap-2.5 text-left group shrink-0 cursor-pointer"
        >
          <FoxLogo lang={lang} className="h-8 w-8 xl:h-10 xl:w-10 transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none" />
          <span className="inline-flex items-center gap-1.5 text-base sm:text-lg lg:text-[17px] xl:text-xl font-extrabold tracking-tight text-[#20252B] whitespace-nowrap shrink-0">
            <span>
              Calcu<span className="text-[#A94D0E]">PDF</span>
            </span>
            <span
              title={
                lang === "pl"
                  ? "CalcuPDF jest aktywnie rozwijanym produktem (wersja BETA)"
                  : "CalcuPDF is actively developed (BETA)"
              }
              className="rounded-md border border-[#E98636]/45 bg-[#FDF1E5] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#A94D0E] leading-none"
            >
              BETA
            </span>
          </span>
        </button>

        {/* Zone 2: Minimalist Single-Line Navigation */}
        <nav
          className="hidden lg:flex items-center gap-2 xl:gap-5"
          aria-label={lang === "pl" ? "Główna nawigacja" : "Main navigation"}
        >
          <button
            type="button"
            onClick={goHomeTop}
            className={navLinkClass(isHomeOnly)}
          >
            {t.navHome}
          </button>

          <button
            type="button"
            onClick={() => scrollToHomeAnchor("moje-biurko")}
            className={navLinkClass(isDesk)}
          >
            {lang === "pl" ? "Moje Biurko" : "My Desk"}
          </button>

          <button
            type="button"
            onClick={() => scrollToHomeAnchor("generatory-dokumentow")}
            className={navLinkClass(isOffers)}
          >
            {t.navGenerators}
          </button>

          <button
            type="button"
            onClick={() => scrollToHomeAnchor("kalkulatory-sekcja")}
            className={navLinkClass(isCalcs)}
          >
            {t.navCalculators}
          </button>

          <button
            type="button"
            onClick={() => scrollToHomeAnchor("konfiguratory")}
            title={
              lang === "pl"
                ? "Strefa prywatna B2B - wymaga logowania"
                : "Private B2B zone - login required"
            }
            className={`${navLinkClass(false)} inline-flex items-center gap-1`}
          >
            <Lock className="h-3.5 w-3.5 text-[#A94D0E] shrink-0" aria-hidden="true" />
            <span>{t.navConfigurators}</span>
          </button>

          <Link
            href="/asystenci-ai"
            title={
              lang === "pl"
                ? "Studio Asystentów AI - 1 darmowy asystent i 100 odpowiedzi dziennie"
                : "AI Assistants Studio - 1 free assistant and 100 daily replies"
            }
            className={`${navLinkClass(false)} inline-flex items-center gap-1`}
          >
            <Sparkles
              className={`h-3.5 w-3.5 shrink-0 ${assistantUnlocked ? "text-[#1F4E4A]" : "text-[#A94D0E]"}`}
              aria-hidden="true"
            />
            <span>{t.navAiAssistants}</span>
          </Link>

          <Link href="/blog" className={navLinkClass(false)}>
            Blog
          </Link>
        </nav>

        {/* Zone 3: Clean Search Trigger + Minimalist PL / EN Switcher */}
        <div className="flex items-center gap-1 sm:gap-1.5 xl:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("calcupdf-open-search"))}
            aria-label={lang === "pl" ? "Szukaj narzędzia" : "Search tools"}
            title={lang === "pl" ? "Szukaj narzędzia (Ctrl+K)" : "Search tools (Ctrl+K)"}
            className="group inline-flex h-9 sm:h-10 items-center justify-center gap-2 rounded-xl border border-[#20252B]/12 bg-white px-2 sm:px-3 lg:px-2.5 xl:px-3 text-[#20252B] transition-all duration-150 hover:border-[#E98636] hover:bg-[#FAF8F4] hover:shadow-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <Search className="h-4 w-4 shrink-0 text-[#20252B]/70 transition-colors group-hover:text-[#A94D0E]" />
            <span className="hidden sm:inline lg:hidden xl:inline text-xs font-semibold text-[#20252B]">
              {lang === "pl" ? "Szukaj" : "Search"}
            </span>
            <kbd className="hidden xl:inline-flex items-center rounded border border-[#20252B]/12 bg-[#FAF8F4] px-1.5 py-0.5 text-[10px] font-semibold text-[#20252B]/65">
              Ctrl+K
            </kbd>
          </button>
          <HeaderAccountMenu lang={lang} />
          <div
            role="group"
            aria-label={lang === "pl" ? "Wybierz język" : "Select language"}
            className="inline-flex items-center rounded-xl border border-[#20252B]/12 bg-white/95 p-0.5"
          >
            <Globe className="hidden sm:block lg:hidden xl:block ml-2 mr-1 h-3.5 w-3.5 text-[#20252B]/45" aria-hidden="true" />
            <button
              type="button"
              onClick={() => handleLangClick("pl")}
              aria-pressed={lang === "pl"}
              className={`rounded-lg px-1.5 sm:px-2 lg:px-1.5 xl:px-2.5 py-1 text-[11px] xl:text-xs font-bold transition-colors cursor-pointer ${
                lang === "pl"
                  ? "bg-[#20252B] text-white"
                  : "text-[#20252B]/65 hover:text-[#20252B]"
              }`}
            >
              PL
            </button>
            <button
              type="button"
              onClick={() => handleLangClick("en")}
              aria-pressed={lang === "en"}
              className={`rounded-lg px-1.5 sm:px-2 lg:px-1.5 xl:px-2.5 py-1 text-[11px] xl:text-xs font-bold transition-colors cursor-pointer ${
                lang === "en"
                  ? "bg-[#20252B] text-white"
                  : "text-[#20252B]/65 hover:text-[#20252B]"
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Clean Mobile & Tablet Navigation Bar */}
      <nav
        aria-label={lang === "pl" ? "Nawigacja mobilna" : "Mobile navigation"}
        className="flex lg:hidden border-t border-[#20252B]/8 bg-[#FAF8F4]/95 px-1.5 py-1.5 items-center gap-0.5 overflow-x-auto no-scrollbar"
      >
        <button
          type="button"
          onClick={() => onNavigate("home")}
          aria-current={isHomeOnly ? "page" : undefined}
          className={`inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isHomeOnly
              ? "bg-[#20252B] text-white"
              : "text-[#20252B]/75 hover:bg-white"
          }`}
        >
          {lang === "pl" ? "Start" : "Home"}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("moje-biurko")}
          aria-current={isDesk ? "location" : undefined}
          className={`inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isDesk
              ? "bg-[#20252B] text-white"
              : "text-[#20252B]/75 hover:bg-white"
          }`}
        >
          {lang === "pl" ? "Biurko" : "Desk"}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("generatory-dokumentow")}
          aria-current={isOffers ? "location" : undefined}
          className={`inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isOffers
              ? "bg-[#20252B] text-white"
              : "text-[#20252B]/75 hover:bg-white"
          }`}
        >
          {t.navGenerators}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("kalkulatory-sekcja")}
          aria-current={isCalcs ? "location" : undefined}
          className={`inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isCalcs
              ? "bg-[#20252B] text-white"
              : "text-[#20252B]/75 hover:bg-white"
          }`}
        >
          {t.navCalculators}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("konfiguratory")}
          title={
            lang === "pl"
              ? "Konfiguratory 3D - wymaga logowania"
              : "3D Configurators - login required"
          }
          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold text-[#20252B]/75 hover:bg-white hover:text-[#20252B] whitespace-nowrap shrink-0 touch-manipulation"
        >
          <Lock className="h-3 w-3 text-[#A94D0E] shrink-0" aria-hidden="true" />
          <span>3D</span>
        </button>
        <Link
          href="/asystenci-ai"
          aria-label={t.navAiAssistants}
          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold text-[#20252B]/75 hover:bg-white hover:text-[#20252B] whitespace-nowrap shrink-0 touch-manipulation"
        >
          <Sparkles
            className={`h-3 w-3 shrink-0 ${assistantUnlocked ? "text-[#1F4E4A]" : "text-[#A94D0E]"}`}
            aria-hidden="true"
          />
          <span>AI</span>
        </Link>
        <Link
          href="/blog"
          className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-1.5 py-1.5 text-[10.5px] tracking-tight font-semibold text-[#20252B]/75 hover:bg-white hover:text-[#20252B] whitespace-nowrap shrink-0 touch-manipulation"
        >
          Blog
        </Link>
      </nav>
      <GlobalSearchModal lang={lang} />
    </header>
  );
}
