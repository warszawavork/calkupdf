"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Lock, Sparkles } from "lucide-react";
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
    `inline-flex items-center gap-1.5 rounded-full px-2.5 xl:px-3.5 py-1.5 text-[12px] xl:text-[13px] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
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
        {/* Zone 1: Signature Brand Lockup */}
        <button
          type="button"
          onClick={goHomeTop}
          className="flex items-center gap-2 sm:gap-2.5 text-left group shrink-0 cursor-pointer"
        >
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
        </button>

        {/* Zone 2: Floating Editorial Pill Navigation */}
        <nav
          className="hidden lg:flex items-center gap-0.5 xl:gap-1 rounded-full border border-[#20252B]/10 bg-white/85 p-1 shadow-[0_6px_20px_-14px_rgba(32,37,43,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md"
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
            className={navLinkClass(false)}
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
            className={navLinkClass(false)}
          >
            <Sparkles
              className={`h-3.5 w-3.5 shrink-0 ${assistantUnlocked ? "text-[#1F4E4A]" : "text-[#A94D0E]"}`}
              aria-hidden="true"
            />
            <span>{t.navAiAssistants}</span>
          </Link>

          <Link
            href="/wypelniacz-umow"
            title={
              lang === "pl"
                ? "Inteligentny Wypełniacz Umów (Ankieta -> PDF)"
                : "Smart Contract Filler (Q&A -> PDF)"
            }
            className={navLinkClass(false)}
          >
            <span>{lang === "pl" ? "Wypełniacz Umów" : "Contract Filler"}</span>
          </Link>

          <Link href="/blog" className={navLinkClass(false)}>
            Blog
          </Link>
        </nav>

        {/* Zone 3: Minimalist Account + PL / EN Pill */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <HeaderAccountMenu lang={lang} />
          <div
            role="group"
            aria-label={lang === "pl" ? "Wybierz język" : "Select language"}
            className="inline-flex items-center rounded-full border border-[#20252B]/10 bg-white/85 p-0.5 shadow-[0_2px_8px_-6px_rgba(32,37,43,0.16)]"
          >
            <button
              type="button"
              onClick={() => handleLangClick("pl")}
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
              onClick={() => handleLangClick("en")}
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

      {/* Clean Mobile & Tablet Navigation Bar */}
      <nav
        aria-label={lang === "pl" ? "Nawigacja mobilna" : "Mobile navigation"}
        className="flex lg:hidden border-t border-[#20252B]/8 bg-[#FAF8F4]/95 px-2 py-1.5 items-center gap-1 overflow-x-auto no-scrollbar"
      >
        <button
          type="button"
          onClick={() => onNavigate("home")}
          aria-current={isHomeOnly ? "page" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isHomeOnly
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
          }`}
        >
          {lang === "pl" ? "Start" : "Home"}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("moje-biurko")}
          aria-current={isDesk ? "location" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isDesk
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
          }`}
        >
          {lang === "pl" ? "Biurko" : "Desk"}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("generatory-dokumentow")}
          aria-current={isOffers ? "location" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isOffers
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
          }`}
        >
          {t.navGenerators}
        </button>
        <button
          type="button"
          onClick={() => scrollToHomeAnchor("kalkulatory-sekcja")}
          aria-current={isCalcs ? "location" : undefined}
          className={`inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
            isCalcs
              ? "bg-[#20252B] text-white shadow-xs"
              : "text-[#4E5866] hover:bg-white hover:text-[#20252B]"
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
          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-0.5 rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold text-[#4E5866] hover:bg-white hover:text-[#20252B] whitespace-nowrap shrink-0 touch-manipulation"
        >
          <Lock className="h-3 w-3 text-[#A94D0E] shrink-0" aria-hidden="true" />
          <span>3D</span>
        </button>
        <Link
          href="/asystenci-ai"
          aria-label={t.navAiAssistants}
          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-0.5 rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold text-[#4E5866] hover:bg-white hover:text-[#20252B] whitespace-nowrap shrink-0 touch-manipulation"
        >
          <Sparkles
            className={`h-3 w-3 shrink-0 ${assistantUnlocked ? "text-[#1F4E4A]" : "text-[#A94D0E]"}`}
            aria-hidden="true"
          />
          <span>AI</span>
        </Link>
        <Link
          href="/wypelniacz-umow"
          aria-label={lang === "pl" ? "Wypełniacz Umów" : "Contract Filler"}
          className="inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold text-[#4E5866] hover:bg-white hover:text-[#20252B] whitespace-nowrap shrink-0 touch-manipulation"
        >
          <span>{lang === "pl" ? "Umowy" : "Fill"}</span>
        </Link>
        <Link
          href="/blog"
          className="inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-2 py-1.5 text-[10.5px] tracking-tight font-semibold text-[#4E5866] hover:bg-white hover:text-[#20252B] whitespace-nowrap shrink-0 touch-manipulation"
        >
          Blog
        </Link>
      </nav>
      <GlobalSearchModal lang={lang} />
    </header>
  );
}
