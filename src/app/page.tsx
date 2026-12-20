"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ActiveSection, Navbar } from "@/components/Navbar";
import { ToolLoadingSkeleton } from "@/components/ToolLoadingSkeleton";
import type { OfferMode } from "@/components/OfferGenerator";
import type { InvoiceSubtypeId } from "@/components/InvoiceGenerator";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { FoxMascot } from "@/components/FoxMascot";

const OfferGenerator = dynamic(
  () => import("@/components/OfferGenerator").then((m) => m.OfferGenerator),
  { ssr: false, loading: () => <ToolLoadingSkeleton /> }
);
const TileCalculator = dynamic(
  () => import("@/components/TileCalculator").then((m) => m.TileCalculator),
  { ssr: false, loading: () => <ToolLoadingSkeleton /> }
);
const InvoiceGenerator = dynamic(
  () => import("@/components/InvoiceGenerator").then((m) => m.InvoiceGenerator),
  { ssr: false, loading: () => <ToolLoadingSkeleton /> }
);
const CmrGenerator = dynamic(
  () => import("@/components/CmrGenerator").then((m) => m.CmrGenerator),
  { ssr: false, loading: () => <ToolLoadingSkeleton /> }
);
const ProtocolGenerator = dynamic(
  () => import("@/components/ProtocolGenerator").then((m) => m.ProtocolGenerator),
  { ssr: false, loading: () => <ToolLoadingSkeleton /> }
);
const PaintCalculator = dynamic(
  () => import("@/components/PaintCalculator").then((m) => m.PaintCalculator),
  { ssr: false, loading: () => <ToolLoadingSkeleton /> }
);
const FlooringCalculator = dynamic(
  () => import("@/components/FlooringCalculator").then((m) => m.FlooringCalculator),
  { ssr: false, loading: () => <ToolLoadingSkeleton /> }
);
const MarginVatCalculator = dynamic(
  () => import("@/components/MarginVatCalculator").then((m) => m.MarginVatCalculator),
  { ssr: false, loading: () => <ToolLoadingSkeleton /> }
);
const FuelCalculator = dynamic(
  () => import("@/components/FuelCalculator").then((m) => m.FuelCalculator),
  { ssr: false, loading: () => <ToolLoadingSkeleton /> }
);
const HouseBuildCalculator = dynamic(
  () => import("@/components/HouseBuildCalculator").then((m) => m.HouseBuildCalculator),
  { ssr: false, loading: () => <ToolLoadingSkeleton /> }
);
import { InteractiveFoxHero } from "@/components/InteractiveFoxHero";
import { MyWorkspaceBar } from "@/components/MyWorkspaceBar";
import { ConfiguratorsSection } from "@/components/ConfiguratorsSection";
import { AdSlot } from "@/components/AdSlot";
import { HomeTrustFaqSection } from "@/components/HomeTrustFaqSection";
import { HomeBlogPreviewSection } from "@/components/HomeBlogPreviewSection";
import { HomeBusinessToolsStrip } from "@/components/HomeBusinessToolsStrip";
import { HeroDocPreviewSwitcher } from "@/components/HeroDocPreviewSwitcher";
import { INVOICE_SUBTYPES } from "@/data/siteMap";
import { LANG_STORAGE_KEY, Lang, UI_TEXT } from "@/lib/i18n";
import { OfferItem } from "@/types/offer";
import {
  FileText,
  Receipt,
  Truck,
  ClipboardCheck,
  Calculator,
  Grid2x2,
  PaintBucket,
  Layers,
  Percent,
  Fuel,
  Home as HomeIcon,
  Car,
  Wallet,
  Briefcase,
  Route,
  ArrowRight,
  ArrowLeft,
  Zap,
  Palette,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export default function Home() {
  const [lang, setLang] = useState<Lang>("pl");
  const [section, setSection] = useState<ActiveSection>("home");
  const [offerMode, setOfferMode] = useState<OfferMode>("custom");
  const [invoiceSubtype, setInvoiceSubtype] =
    useState<InvoiceSubtypeId>("vat-invoice");
  const [transferredItems, setTransferredItems] = useState<OfferItem[] | null>(
    null
  );
  const [homeCategory, setHomeCategory] = useState<
    "all" | "popular" | "business" | "transport" | "construction"
  >("all");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (typeof window !== "undefined" && window.location.pathname.startsWith("/en")) {
          setLang("en");
        } else {
          const saved = localStorage.getItem(LANG_STORAGE_KEY);
          if (saved === "en" || saved === "pl") setLang(saved);
        }
        if (typeof window !== "undefined" && window.location.hash) {
          const targetId = window.location.hash.slice(1);
          if (targetId) {
            setTimeout(() => {
              document
                .getElementById(targetId)
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 90);
          }
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleLangChange = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
      window.dispatchEvent(new Event("calcupdf-lang-change"));
    } catch {
      /* ignore */
    }
  };

  const t = UI_TEXT[lang];

  const navigateTo = (next: ActiveSection, anchorId?: string) => {
    setSection(next);
    if (typeof window !== "undefined") {
      if (anchorId && next === "home") {
        setTimeout(() => {
          document
            .getElementById(anchorId)
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 70);
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const openOfferEditor = (mode: OfferMode, items?: OfferItem[]) => {
    setOfferMode(mode);
    setTransferredItems(items ?? null);
    navigateTo("offers-editor");
  };

  const openInvoiceEditor = (subtype: InvoiceSubtypeId) => {
    setInvoiceSubtype(subtype);
    navigateTo("invoices-editor");
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#090B0F] text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <Navbar
        activeSection={section}
        onNavigate={navigateTo}
        lang={lang}
        onLangChange={handleLangChange}
      />

      <main className="flex-1">
        {/* 1. WELCOME PAGE (STRONA GŁÓWNA) — MODERN 3D LUXURY SAAS MESH */}
        {section === "home" && (
          <div className="relative overflow-hidden bg-luxury-mesh">
            <div className="relative mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-9">
            {/* Interactive 3D Fox Hero — clean, zero clutter */}
            <InteractiveFoxHero
              lang={lang}
              title1={t.heroTitle1}
              titleAccent={t.heroTitleAccent}
            />

            {/* Personalized "Twoje Biuro" shortcuts bar (only visible once user saves something) */}
            <MyWorkspaceBar lang={lang} />

            {/* QUICK CATEGORY FILTER TABS (#30) */}
            <div
              role="tablist"
              aria-label={lang === "pl" ? "Filtruj narzędzia według branży" : "Filter tools by category"}
              className="mt-8 sm:mt-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/85 dark:border-white/[0.09] bg-white/95 dark:bg-[#10141B]/95 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_24px_-20px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_16px_32px_-20px_rgba(0,0,0,0.82)]"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: "all",
                      pl: "Wszystkie",
                      en: "All Tools",
                      count: 19,
                    },
                    {
                      id: "popular",
                      pl: "Najczęstsze",
                      en: "Most Popular",
                      count: 5,
                    },
                    {
                      id: "business",
                      pl: "Dla firm",
                      en: "Business",
                      count: 6,
                    },
                    {
                      id: "transport",
                      pl: "Transport",
                      en: "Transport",
                      count: 4,
                    },
                    {
                      id: "construction",
                      pl: "Budowa",
                      en: "Construction",
                      count: 7,
                    },
                  ] as const
                ).map((tab) => {
                  const active = homeCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setHomeCategory(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? "bg-slate-950 dark:bg-gradient-to-r dark:from-[#E9C37E] dark:to-[#C98930] text-white dark:text-[#090B0F] shadow-xs"
                          : "text-slate-600 dark:text-[#A7B1C2] hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-950 dark:hover:text-white"
                      }`}
                    >
                      <span>{lang === "pl" ? tab.pl : tab.en}</span>
                      <span
                        className={`text-[11px] font-semibold tabular-nums ${
                          active
                            ? "text-amber-300/90 dark:text-[#090B0F]/75"
                            : "text-slate-400 dark:text-[#7E899B]"
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
              {homeCategory !== "all" ? (
                <button
                  type="button"
                  onClick={() => setHomeCategory("all")}
                  className="text-xs font-semibold text-amber-700 dark:text-[#E4AB52] hover:underline cursor-pointer"
                >
                  {lang === "pl" ? "Pokaż wszystkie narzędzia →" : "Show all tools →"}
                </button>
              ) : (
                <span className="hidden lg:inline text-xs font-medium text-slate-400 dark:text-[#7E899B]">
                  {lang === "pl"
                    ? "Wybierz branżę lub przeglądaj cały katalog"
                    : "Filter by industry or browse all tools"}
                </span>
              )}
            </div>

            {/* FULL-WIDTH SECTION 2: GENERATORY DOKUMENTÓW A4 */}
            <section
              id="generatory-dokumentow"
              className="mt-5 sm:mt-6 scroll-mt-32 sm:scroll-mt-24 card-3d rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-white/[0.07] pb-5">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 dark:bg-[#DFA44C]/14 dark:ring-1 dark:ring-[#DFA44C]/30 text-amber-400 dark:text-[#E4AB52] shadow-[0_8px_18px_-10px_rgba(15,23,42,0.5)]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span className="text-xs font-bold text-amber-700 dark:text-[#E4AB52] tabular-nums">
                        01.
                      </span>
                      <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
                        {lang === "pl" ? "Generatory Dokumentów A4" : "A4 Document Generators"}
                      </h2>
                      <span className="text-xs font-semibold text-amber-700 dark:text-[#E4AB52] tabular-nums">
                        · {lang === "pl" ? "14 gotowych wzorów · PDF, JPG i XML" : "14 templates · PDF, JPG & XML"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-[#A7B1C2]">
                      {lang === "pl"
                        ? "Wybierz typ dokumentu, wpisz dane firmy i klienta, dodaj własne logo oraz pobierz gotowy plik A4 do wysłania lub druku."
                        : "Pick a document type, fill in your company & client details, upload your logo, and export crisp A4 PDF or JPG."}
                    </p>
                  </div>
                </div>

                <Link
                  href="/dokumenty"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-200/90 dark:border-[#DFA44C]/30 bg-amber-50/70 dark:bg-[#DFA44C]/10 px-4 py-2 text-xs font-bold text-slate-900 dark:text-[#F5DCAB] transition-colors hover:border-amber-400 dark:hover:border-[#E4AB52]/60 hover:bg-amber-100/70 dark:hover:bg-[#DFA44C]/18 whitespace-nowrap shrink-0"
                >
                  <span>
                    {lang === "pl"
                      ? "Centrum Dokumentów (14 wzorów)"
                      : "Browse all 14 templates"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-amber-700 dark:text-[#E4AB52]" />
                </Link>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
                {/* Flagship Spotlight Card: Generator Ofert A4 (5 columns) */}
                {(homeCategory === "all" ||
                  homeCategory === "popular" ||
                  homeCategory === "business" ||
                  homeCategory === "construction") && (
                <div
                  role="group"
                  aria-label={t.offerTitle}
                  onClick={() => setSection("offers-choice")}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-300/85 dark:border-[#DFA44C]/35 bg-gradient-to-br from-white via-white to-[#FFFBF4] dark:from-[#151A24] dark:via-[#141923] dark:to-[#1B1814] p-6 text-left text-slate-900 dark:text-[#F4F5F7] shadow-[0_12px_30px_-22px_rgba(180,83,9,0.28)] dark:shadow-[0_20px_44px_-24px_rgba(0,0,0,0.85)] transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 dark:hover:border-[#E4AB52]/70 lg:col-span-5 cursor-pointer"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 dark:bg-gradient-to-br dark:from-[#E4AB52] dark:to-[#C98B32] text-amber-400 dark:text-[#090B0F]">
                        <FileText className="h-5 w-5" />
                      </div>
                      <span className="text-[11px] font-bold text-amber-700 dark:text-[#E4AB52]">
                        {lang === "pl"
                          ? "Najczęściej wybierany · 2 tryby"
                          : "Most popular · 2 modes"}
                      </span>
                    </div>

                    <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2] group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB]">
                      {t.offerTitle}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {lang === "pl"
                        ? "Szybka biała kartka A4 w 60 sekund albo indywidualny design z logo, znakiem wodnym, podpisem odręcznym i 10 paletami kolorów."
                        : "Quick white A4 sheet in 60 seconds or custom brand design with logo, watermark, handwritten signature, and 10 palettes."}
                    </p>

                    {/* Interactive Mini A4 / KSeF FA(3) XML Spec Switcher */}
                    <HeroDocPreviewSwitcher lang={lang} />
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSection("offers-choice");
                    }}
                    className="mt-5 flex w-full items-center justify-between border-t border-amber-200/60 dark:border-[#DFA44C]/20 pt-3.5 text-left text-xs font-bold text-slate-950 dark:text-[#F5DCAB] group-hover:text-amber-800 dark:group-hover:text-[#F8E5BE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 rounded-md cursor-pointer"
                  >
                    <span>
                      {lang === "pl" ? "Stwórz nową ofertę A4" : "Create A4 Quote"}
                    </span>
                    <ArrowRight className="h-4 w-4 text-amber-700 dark:text-[#E4AB52] transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                </div>
                )}

                {/* Companion 2x2 Document Generators Grid (7 or 12 columns) */}
                <div
                  className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
                    homeCategory === "transport" ? "lg:col-span-12" : "lg:col-span-7"
                  }`}
                >
                  {/* Generator Faktur i Dokumentów (9 typów) */}
                  {(homeCategory === "all" ||
                    homeCategory === "popular" ||
                    homeCategory === "business") && (
                  <button
                    type="button"
                    onClick={() => navigateTo("invoices-hub")}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/80 dark:hover:border-indigo-400/45 hover:shadow-[0_14px_30px_-20px_rgba(67,56,202,0.18)] dark:hover:bg-[#181E2A] cursor-pointer"
                  >
                    <div>
                      <div className="mb-3.5 flex items-center justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200/90 dark:border-indigo-400/25 bg-indigo-50/90 dark:bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 transition-colors group-hover:border-indigo-600 group-hover:bg-indigo-600 group-hover:text-white">
                          <Receipt className="h-5 w-5" />
                        </div>
                        <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                          · {t.invoiceHubBadge}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-indigo-900 dark:group-hover:text-[#F5DCAB]">
                        {t.invoiceHubTitle}
                      </h3>
                      <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                        {t.invoiceHubDesc}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-indigo-800 dark:group-hover:text-[#F5DCAB]">
                      <span>{lang === "pl" ? "Wybierz typ faktury" : "Choose invoice type"}</span>
                      <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-indigo-700 dark:group-hover:text-[#E4AB52]" />
                    </div>
                  </button>
                  )}

                  {/* Generator CMR */}
                  {(homeCategory === "all" || homeCategory === "transport") && (
                  <button
                    type="button"
                    onClick={() => navigateTo("cmr-editor")}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-400/85 dark:hover:border-sky-400/45 hover:shadow-[0_14px_30px_-20px_rgba(3,105,161,0.18)] dark:hover:bg-[#181E2A] cursor-pointer"
                  >
                    <div>
                      <div className="mb-3.5 flex items-center justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 dark:border-sky-400/25 bg-sky-50/90 dark:bg-sky-500/12 text-sky-700 dark:text-sky-300 transition-colors group-hover:border-sky-600 group-hover:bg-sky-700 group-hover:text-white">
                          <Truck className="h-5 w-5" />
                        </div>
                        <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                          · {t.cmrBadge}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-sky-900 dark:group-hover:text-[#F5DCAB]">
                        {t.cmrTitle}
                      </h3>
                      <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                        {t.cmrDesc}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-sky-800 dark:group-hover:text-[#F5DCAB]">
                      <span>{lang === "pl" ? "Wypełnij list CMR" : "Create CMR note"}</span>
                      <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-sky-700 dark:group-hover:text-[#E4AB52]" />
                    </div>
                  </button>
                  )}

                  {/* Protokół Odbioru Prac */}
                  {(homeCategory === "all" ||
                    homeCategory === "business" ||
                    homeCategory === "construction") && (
                  <button
                    type="button"
                    onClick={() => navigateTo("protocol-editor")}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400/85 dark:hover:border-emerald-400/45 hover:shadow-[0_14px_30px_-20px_rgba(4,120,87,0.18)] dark:hover:bg-[#181E2A] cursor-pointer"
                  >
                    <div>
                      <div className="mb-3.5 flex items-center justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200/90 dark:border-emerald-400/25 bg-emerald-50/90 dark:bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 transition-colors group-hover:border-emerald-600 group-hover:bg-emerald-700 group-hover:text-white">
                          <ClipboardCheck className="h-5 w-5" />
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          · {lang === "pl" ? "Odbiór robót" : "Handover A4"}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-emerald-900 dark:group-hover:text-[#F5DCAB]">
                        {t.protocolTitle}
                      </h3>
                      <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                        {t.protocolDesc}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-emerald-800 dark:group-hover:text-[#F5DCAB]">
                      <span>{lang === "pl" ? "Utwórz protokół" : "Create protocol"}</span>
                      <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-emerald-700 dark:group-hover:text-[#E4AB52]" />
                    </div>
                  </button>
                  )}

                  {/* Umowa Kupna-Sprzedaży Samochodu */}
                  {(homeCategory === "all" ||
                    homeCategory === "popular" ||
                    homeCategory === "transport") && (
                  <Link
                    href="/umowa-kupna-sprzedazy-samochodu"
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-400/85 dark:hover:border-sky-400/45 hover:shadow-[0_14px_30px_-20px_rgba(3,105,161,0.18)] dark:hover:bg-[#181E2A]"
                  >
                    <div>
                      <div className="mb-3.5 flex items-center justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 dark:border-sky-400/25 bg-sky-50/90 dark:bg-sky-500/12 text-sky-700 dark:text-sky-300 transition-colors group-hover:border-sky-600 group-hover:bg-sky-700 group-hover:text-white">
                          <Car className="h-5 w-5" />
                        </div>
                        <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                          · {lang === "pl" ? "Druk A4 z VIN" : "VIN & A4 Ready"}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-sky-900 dark:group-hover:text-[#F5DCAB]">
                        {lang === "pl"
                          ? "Umowa Kupna-Sprzedaży Samochodu"
                          : "Car Sale Contract (A4 PDF)"}
                      </h3>
                      <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                        {lang === "pl"
                          ? "Gotowy druk A4 z numerem VIN, przebiegiem, ceną słownie i paragrafami do Wydziału Komunikacji."
                          : "Ready A4 vehicle sale agreement with VIN, mileage, amount in words, and legal clauses."}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-sky-800 dark:group-hover:text-[#F5DCAB]">
                      <span>{lang === "pl" ? "Wypełnij umowę auta" : "Create car contract"}</span>
                      <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-sky-700 dark:group-hover:text-[#E4AB52]" />
                    </div>
                  </Link>
                  )}
                </div>
              </div>
            </section>

            {/* FULL-WIDTH SECTION 3: KALKULATORY BUDOWLANE, KOSZTÓW I WYNAGRODZEŃ -> PDF */}
            <section
              id="kalkulatory-sekcja"
              className="mt-10 sm:mt-12 scroll-mt-32 sm:scroll-mt-24 cv-auto card-3d rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-white/[0.07] pb-5">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 dark:bg-[#DFA44C]/14 dark:ring-1 dark:ring-[#DFA44C]/30 text-amber-400 dark:text-[#E4AB52] shadow-[0_8px_18px_-10px_rgba(15,23,42,0.45)]">
                    <Calculator className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span className="text-xs font-bold text-amber-700 dark:text-[#E4AB52] tabular-nums">
                        02.
                      </span>
                      <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
                        {lang === "pl"
                          ? "Kalkulatory Materiałów, Kosztów i Wynagrodzeń"
                          : "Material, Cost & Salary Calculators"}
                      </h2>
                      <span className="text-xs font-semibold text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                        · {lang === "pl" ? "9 kalkulatorów → PDF i JPG" : "9 PDF calculators"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-[#A7B1C2]">
                      {lang === "pl"
                        ? "Policz dokładne ilości, marżę, budżet budowy lub pensję netto — pobierz gotowy raport A4 albo wyślij pozycje prosto do oferty."
                        : "Calculate exact quantities, margin, build budget, or net pay — export an A4 report or send items straight into a Quote."}
                    </p>
                  </div>
                </div>

                <Link
                  href="/kalkulatory"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-[#DFA44C]/30 bg-slate-50 dark:bg-[#DFA44C]/10 px-4 py-2 text-xs font-bold text-slate-900 dark:text-[#F5DCAB] transition-colors hover:border-amber-400 dark:hover:border-[#E4AB52]/60 hover:bg-amber-50/70 dark:hover:bg-[#DFA44C]/18 whitespace-nowrap shrink-0"
                >
                  <span>
                    {lang === "pl" ? "Wszystkie 9 kalkulatorów" : "Open all 9 calculators"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-amber-700 dark:text-[#E4AB52]" />
                </Link>
              </div>

              {/* Balanced 3x3 Architectural Grid — Zero Orphan Holes */}
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {/* 1. Flagship: Kalkulator Płytek 3D */}
                {(homeCategory === "all" ||
                  homeCategory === "popular" ||
                  homeCategory === "construction") && (
                <button
                  type="button"
                  onClick={() => setSection("calculators")}
                  className="group flex flex-col justify-between rounded-2xl border border-amber-300/85 dark:border-[#DFA44C]/35 bg-gradient-to-br from-white via-white to-[#FFFBF4] dark:from-[#151A24] dark:via-[#141923] dark:to-[#1B1814] p-5 text-left text-slate-900 dark:text-[#F4F5F7] shadow-[0_10px_28px_-22px_rgba(180,83,9,0.28)] dark:shadow-[0_18px_36px_-22px_rgba(0,0,0,0.85)] transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 dark:hover:border-[#E4AB52]/70 cursor-pointer"
                >
                  <div>
                    <div className="mb-3.5 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 dark:bg-gradient-to-br dark:from-[#E4AB52] dark:to-[#C98B32] text-amber-400 dark:text-[#090B0F]">
                        <Grid2x2 className="h-5 w-5" />
                      </div>
                      <span className="text-[11px] font-bold text-amber-700 dark:text-[#E4AB52]">
                        · {lang === "pl" ? "Podgląd 3D" : "3D Preview"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold tracking-tight text-slate-950 dark:text-[#F6F5F2] group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB]">
                      {t.tileTitle}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {t.tileDesc}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-amber-200/60 dark:border-[#DFA44C]/20 pt-3 text-xs font-bold text-slate-950 dark:text-[#F5DCAB] group-hover:text-amber-800 dark:group-hover:text-[#F8E5BE]">
                    <span>{lang === "pl" ? "Otwórz kalkulator 3D" : "Open 3D calculator"}</span>
                    <ArrowRight className="h-4 w-4 text-amber-700 dark:text-[#E4AB52] transition-transform group-hover:translate-x-1" />
                  </div>
                </button>
                )}

                {/* 2. Kalkulator Marży i VAT */}
                {(homeCategory === "all" ||
                  homeCategory === "popular" ||
                  homeCategory === "business") && (
                <button
                  type="button"
                  onClick={() => navigateTo("calc-margin")}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/80 dark:hover:border-indigo-400/45 hover:shadow-[0_14px_30px_-20px_rgba(67,56,202,0.16)] dark:hover:bg-[#181E2A] cursor-pointer"
                >
                  <div>
                    <div className="mb-3.5 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200/90 dark:border-indigo-400/25 bg-indigo-50/90 dark:bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 transition-colors group-hover:border-indigo-600 group-hover:bg-indigo-600 group-hover:text-white">
                        <Percent className="h-4 w-4" />
                      </div>
                      <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                        · {lang === "pl" ? "Handel i B2B" : "Retail & B2B"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-indigo-900 dark:group-hover:text-[#F5DCAB]">
                      {t.marginTitle}
                    </h3>
                    <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {t.marginDesc}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-indigo-800 dark:group-hover:text-[#F5DCAB]">
                    <span>{lang === "pl" ? "Oblicz marżę i VAT" : "Calculate margin"}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-indigo-700 dark:group-hover:text-[#E4AB52]" />
                  </div>
                </button>
                )}

                {/* 3. Kalkulator Farby */}
                {(homeCategory === "all" || homeCategory === "construction") && (
                <button
                  type="button"
                  onClick={() => navigateTo("calc-paint")}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-400/80 dark:hover:border-orange-400/45 hover:shadow-[0_14px_30px_-20px_rgba(194,65,12,0.16)] dark:hover:bg-[#181E2A] cursor-pointer"
                >
                  <div>
                    <div className="mb-3.5 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-200/90 dark:border-orange-400/25 bg-orange-50/90 dark:bg-orange-500/12 text-orange-700 dark:text-orange-300 transition-colors group-hover:border-orange-600 group-hover:bg-orange-600 group-hover:text-white">
                        <PaintBucket className="h-4 w-4" />
                      </div>
                      <span className="text-[11px] font-semibold text-orange-700 dark:text-orange-300">
                        · {lang === "pl" ? "Malowanie" : "Interior"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-orange-900 dark:group-hover:text-[#F5DCAB]">
                      {t.paintTitle}
                    </h3>
                    <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {t.paintDesc}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-orange-800 dark:group-hover:text-[#F5DCAB]">
                    <span>{lang === "pl" ? "Policz litry farby" : "Calculate paint"}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-orange-700 dark:group-hover:text-[#E4AB52]" />
                  </div>
                </button>
                )}

                {/* 4. Kalkulator Paneli */}
                {(homeCategory === "all" || homeCategory === "construction") && (
                <button
                  type="button"
                  onClick={() => navigateTo("calc-flooring")}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/80 dark:hover:border-[#DFA44C]/45 hover:shadow-[0_14px_30px_-20px_rgba(180,83,9,0.16)] dark:hover:bg-[#181E2A] cursor-pointer"
                >
                  <div>
                    <div className="mb-3.5 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200/90 dark:border-[#DFA44C]/25 bg-amber-50/90 dark:bg-[#DFA44C]/12 text-amber-700 dark:text-[#E4AB52] transition-colors group-hover:border-amber-600 group-hover:bg-amber-600 group-hover:text-white">
                        <Layers className="h-4 w-4" />
                      </div>
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-[#E4AB52]">
                        · {lang === "pl" ? "Podłogi" : "Flooring"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-amber-900 dark:group-hover:text-[#F5DCAB]">
                      {t.floorTitle}
                    </h3>
                    <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {t.floorDesc}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB]">
                    <span>{lang === "pl" ? "Policz paczki paneli" : "Calculate flooring"}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-amber-700 dark:group-hover:text-[#E4AB52]" />
                  </div>
                </button>
                )}

                {/* 5. Kalkulator Spalania i Dziennik Tankowań */}
                {(homeCategory === "all" || homeCategory === "transport") && (
                <button
                  type="button"
                  onClick={() => navigateTo("calc-fuel")}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-400/80 dark:hover:border-sky-400/45 hover:shadow-[0_14px_30px_-20px_rgba(3,105,161,0.16)] dark:hover:bg-[#181E2A] cursor-pointer"
                >
                  <div>
                    <div className="mb-3.5 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 dark:border-sky-400/25 bg-sky-50/90 dark:bg-sky-500/12 text-sky-700 dark:text-sky-300 transition-colors group-hover:border-sky-600 group-hover:bg-sky-700 group-hover:text-white">
                        <Fuel className="h-4 w-4" />
                      </div>
                      <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                        · {lang === "pl" ? "Raport miesięczny" : "Monthly PDF"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-sky-900 dark:group-hover:text-[#F5DCAB]">
                      {lang === "pl"
                        ? "Spalanie i Dziennik Tankowań"
                        : "Fuel & EV Consumption Log"}
                    </h3>
                    <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {lang === "pl"
                        ? "Benzyna, Diesel i EV — zapisuj tankowania auta w przeglądarce i raz w miesiącu pobierz raport PDF/JPG."
                        : "Save refuels & EV charges for your car in the browser and export a monthly A4 PDF report."}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-sky-800 dark:group-hover:text-[#F5DCAB]">
                    <span>{lang === "pl" ? "Otwórz dziennik auta" : "Open fuel log"}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-sky-700 dark:group-hover:text-[#E4AB52]" />
                  </div>
                </button>
                )}

                {/* 6. Kalkulator Budowy Domu 2026 */}
                {(homeCategory === "all" || homeCategory === "construction") && (
                <button
                  type="button"
                  onClick={() => navigateTo("calc-house")}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400/80 dark:hover:border-emerald-400/45 hover:shadow-[0_14px_30px_-20px_rgba(4,120,87,0.16)] dark:hover:bg-[#181E2A] cursor-pointer"
                >
                  <div>
                    <div className="mb-3.5 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200/90 dark:border-emerald-400/25 bg-emerald-50/90 dark:bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 transition-colors group-hover:border-emerald-600 group-hover:bg-emerald-700 group-hover:text-white">
                        <HomeIcon className="h-4 w-4" />
                      </div>
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        · {lang === "pl" ? "6 etapów" : "6 stages"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-emerald-900 dark:group-hover:text-[#F5DCAB]">
                      {lang === "pl"
                        ? "Budowa Domu 2026 — Budżet"
                        : "House Construction Budget"}
                    </h3>
                    <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {lang === "pl"
                        ? "Działka, media, fundament, stan surowy, płot i wykończenie z kosztem za m² → raport PDF."
                        : "Full 6-stage home building budget with per-m² cost, reserve %, and A4 PDF export."}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-emerald-800 dark:group-hover:text-[#F5DCAB]">
                    <span>{lang === "pl" ? "Zaplanuj budżet budowy" : "Plan build budget"}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-emerald-700 dark:group-hover:text-[#E4AB52]" />
                  </div>
                </button>
                )}

                {/* 7. Kalkulator Wynagrodzeń PL 2026 */}
                {(homeCategory === "all" ||
                  homeCategory === "popular" ||
                  homeCategory === "business") && (
                <Link
                  href="/kalkulator-wynagrodzen"
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/80 dark:hover:border-indigo-400/45 hover:shadow-[0_14px_30px_-20px_rgba(67,56,202,0.16)] dark:hover:bg-[#181E2A]"
                >
                  <div>
                    <div className="mb-3.5 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200/90 dark:border-indigo-400/25 bg-indigo-50/90 dark:bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 transition-colors group-hover:border-indigo-600 group-hover:bg-indigo-600 group-hover:text-white">
                        <Wallet className="h-4 w-4" />
                      </div>
                      <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                        · {lang === "pl" ? "ZUS i PIT 2026" : "2026 Payroll"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-indigo-900 dark:group-hover:text-[#F5DCAB]">
                      {lang === "pl"
                        ? "Wynagrodzenia (Brutto → Netto)"
                        : "Salary Calculator (Gross → Net)"}
                    </h3>
                    <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {lang === "pl"
                        ? "UoP, Zlecenie i Dzieło — ZUS, zdrowotna 9%, PIT-2, ulga do 26 lat, PPK oraz koszt pracodawcy → PDF."
                        : "Full Polish payroll breakdown with ZUS, 9% health, PIT-2, under-26 relief, and PDF export."}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-indigo-800 dark:group-hover:text-[#F5DCAB]">
                    <span>{lang === "pl" ? "Policz pensję netto" : "Calculate salary"}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-indigo-700 dark:group-hover:text-[#E4AB52]" />
                  </div>
                </Link>
                )}

                {/* 8. Kalkulator Stawki Godzinowej B2B */}
                {(homeCategory === "all" || homeCategory === "business") && (
                <Link
                  href="/kalkulator-stawki-godzinowej"
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/80 dark:hover:border-indigo-400/45 hover:shadow-[0_14px_30px_-20px_rgba(67,56,202,0.16)] dark:hover:bg-[#181E2A]"
                >
                  <div>
                    <div className="mb-3.5 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200/90 dark:border-indigo-400/25 bg-indigo-50/90 dark:bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 transition-colors group-hover:border-indigo-600 group-hover:bg-indigo-600 group-hover:text-white">
                        <Briefcase className="h-4 w-4" />
                      </div>
                      <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                        · {lang === "pl" ? "Freelance i B2B" : "B2B Rate"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-indigo-900 dark:group-hover:text-[#F5DCAB]">
                      {lang === "pl"
                        ? "Stawka Godzinowa B2B / Freelance"
                        : "B2B / Freelance Hourly Rate"}
                    </h3>
                    <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {lang === "pl"
                        ? "Uwzględnij ZUS, podatki, dni wolne, urlop i koszty stałe, aby wyznaczyć minimalną stawkę netto/h."
                        : "Factor in taxes, non-billable days, vacation, and overhead to find your real target hourly rate."}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-indigo-800 dark:group-hover:text-[#F5DCAB]">
                    <span>{lang === "pl" ? "Wyznacz stawkę B2B" : "Calculate rate"}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-indigo-700 dark:group-hover:text-[#E4AB52]" />
                  </div>
                </Link>
                )}

                {/* 9. Kalkulator Kosztów Transportu TSL */}
                {(homeCategory === "all" || homeCategory === "transport") && (
                <Link
                  href="/kalkulator-transportu"
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-400/80 dark:hover:border-sky-400/45 hover:shadow-[0_14px_30px_-20px_rgba(3,105,161,0.16)] dark:hover:bg-[#181E2A]"
                >
                  <div>
                    <div className="mb-3.5 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 dark:border-sky-400/25 bg-sky-50/90 dark:bg-sky-500/12 text-sky-700 dark:text-sky-300 transition-colors group-hover:border-sky-600 group-hover:bg-sky-700 group-hover:text-white">
                        <Route className="h-4 w-4" />
                      </div>
                      <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                        · {lang === "pl" ? "Transport TSL" : "Freight & TSL"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7] group-hover:text-sky-900 dark:group-hover:text-[#F5DCAB]">
                      {lang === "pl"
                        ? "Koszty Transportu i Stawka/km"
                        : "Freight & Per-km Margin"}
                    </h3>
                    <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {lang === "pl"
                        ? "Policz paliwo, myto, kierowcę, leasing i zysk na trasie — idealne przed wystawieniem listu CMR."
                        : "Calculate fuel, road tolls, driver cost, and net route profit before issuing a CMR note."}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] group-hover:text-sky-800 dark:group-hover:text-[#F5DCAB]">
                    <span>{lang === "pl" ? "Policz opłacalność trasy" : "Calculate route"}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#8E98AB] transition-transform group-hover:translate-x-1 group-hover:text-sky-700 dark:group-hover:text-[#E4AB52]" />
                  </div>
                </Link>
                )}
              </div>
            </section>

            {/* FULL-WIDTH SECTION 4: KONFIGURATORY BRANŻOWE -> PDF */}
            {(homeCategory === "all" || homeCategory === "construction") && (
              <ConfiguratorsSection lang={lang} />
            )}

            {/* 3-Step Visual Workflow ("Jak to działa w 3 krokach") */}
            <section className="mt-10 sm:mt-12 cv-auto rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-8 card-3d">
              <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-slate-100 dark:border-white/[0.07] pb-4">
                <div>
                  <p className="text-xs font-semibold text-amber-700 dark:text-[#E4AB52]">
                    {lang === "pl" ? "Proces pracy · 3 minuty" : "Workflow · 3 Minutes"}
                  </p>
                  <h2 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
                    {lang === "pl"
                      ? "Jak działa CalcuPDF w 3 krokach?"
                      : "How CalcuPDF Works in 3 Steps"}
                  </h2>
                </div>
                <p className="text-sm text-slate-600 dark:text-[#A7B1C2]">
                  {lang === "pl"
                    ? "Bez rejestracji, prosto w przeglądarce"
                    : "No registration, directly in your browser"}
                </p>
              </div>
              <div className="grid grid-cols-1 divide-y divide-slate-200/80 dark:divide-white/[0.07] sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
                {[
                  {
                    step: "01",
                    title: lang === "pl" ? "Wybierz dokument lub kalkulator" : "Pick a Tool",
                    desc:
                      lang === "pl"
                        ? "Kliknij Generator Ofert, Fakturę VAT, list CMR, umowę samochodu lub kalkulator powyżej."
                        : "Open Offer Generator, VAT Invoice, CMR Note, Car Contract, or a materials calculator.",
                  },
                  {
                    step: "02",
                    title: lang === "pl" ? "Uzupełnij dane i własne logo" : "Enter Data & Brand",
                    desc:
                      lang === "pl"
                        ? "Wgraj logo, znak wodny i podpis — Twoja praca zapisze się automatycznie w Moim Biurku."
                        : "Upload your logo, watermark, and signature — your work saves automatically on your Desk.",
                  },
                  {
                    step: "03",
                    title: lang === "pl" ? "Pobierz gotowy PDF lub JPG A4" : "Export Crisp A4 PDF or JPG",
                    desc:
                      lang === "pl"
                        ? "Jednym kliknięciem wygeneruj czysty dokument A4 przygotowany do wysłania klientowi albo druku."
                        : "Generate a clean A4 document in one click, ready for client delivery or print.",
                  },
                ].map((s, idx) => (
                  <div
                    key={s.step}
                    className={`py-4 sm:py-1 ${
                      idx === 0
                        ? "sm:pr-7"
                        : idx === 1
                          ? "sm:px-7"
                          : "sm:pl-7"
                    }`}
                  >
                    <div className="mb-3 flex items-center gap-3">
                      <span className="font-mono text-xl font-extrabold tracking-tight text-amber-700 dark:text-[#E4AB52] tabular-nums">
                        {s.step}
                      </span>
                      <span
                        aria-hidden="true"
                        className="h-px flex-1 bg-gradient-to-r from-amber-500/35 to-transparent dark:from-[#DFA44C]/35"
                      />
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7]">{s.title}</h3>
                    <p className="mt-1.5 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {s.desc}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Optional Extra Utility: MF VAT White List & NBP FX Rate Lookup */}
            <HomeBusinessToolsStrip lang={lang} />

            {/* AdSense-ready Horizontal Slot (CLS-safe, generous clearance from CTAs) */}
            <div className="my-10">
              <AdSlot variant="leaderboard" slotId="home-mid-leaderboard" />
            </div>

            {/* Fox Mascot Showcase + 3 Clean Benefit Columns */}
            <div className="mt-8 space-y-5">
              <FoxMascot lang={lang} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-5 sm:p-6 shadow-xs dark:shadow-[0_18px_40px_-24px_rgba(0,0,0,0.8)]">
                  <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100/90 dark:bg-[#DFA44C]/14 text-amber-700 dark:text-[#E4AB52]">
                    <Sparkles className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="text-[15px] sm:text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
                    {lang === "pl"
                      ? "Własny branding na każdym PDF"
                      : "Your Own Brand on Every PDF"}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                    {lang === "pl"
                      ? "Wgraj logo, znak wodny i podpis odręczny raz — Moje Biurko zbierze Twój szablon na kolejne dokumenty."
                      : "Upload your logo, watermark, and handwritten signature once — Moje Biurko collects your template."}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-5 sm:p-6 shadow-xs dark:shadow-[0_18px_40px_-24px_rgba(0,0,0,0.8)]">
                  <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100/90 dark:bg-indigo-500/14 text-indigo-700 dark:text-indigo-300">
                    <Zap className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="text-[15px] sm:text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
                    {lang === "pl"
                      ? "Z kalkulatora prosto do oferty"
                      : "Calculator Straight to Quote"}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                    {lang === "pl"
                      ? "Policz płytki, farbę lub panele i jednym kliknięciem przenieś gotowe pozycje do oferty PDF."
                      : "Calculate tiles, paint, or flooring and transfer the items into a client-ready PDF quote in 1 click."}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-5 sm:p-6 shadow-xs dark:shadow-[0_18px_40px_-24px_rgba(0,0,0,0.8)]">
                  <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100/90 dark:bg-emerald-500/14 text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="text-[15px] sm:text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
                    {lang === "pl"
                      ? "Prywatność Local-First (RODO)"
                      : "Local-First Privacy (GDPR)"}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                    {lang === "pl"
                      ? "Dokumenty i szkice powstają lokalnie w Twojej przeglądarce bez zakładania konta. Wyłącznie dobrowolny czat Lisek AI korzysta z /api/ai."
                      : "Documents and drafts stay locally in your browser with no signup required. Only optional Fox AI chat calls /api/ai."}
                  </p>
                </div>
              </div>
            </div>

            {/* Editorial Blog & Guides Showcase (original high-value content) */}
            <HomeBlogPreviewSection lang={lang} />

            {/* Editorial E-E-A-T Legal Standards, International Scope & FAQ */}
            <HomeTrustFaqSection lang={lang} />
            </div>
          </div>
        )}

        {/* 2. CHOICE SCREEN: SZYBKA OFERTA VS INDYWIDUALNY DESIGN */}
        {section === "offers-choice" && (
          <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
            <button
              type="button"
              onClick={() => setSection("home")}
              className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-[#A7B1C2] hover:text-slate-900 dark:hover:text-[#F5DCAB]"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.backHome}
            </button>

            <div className="text-center mb-10">
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-[#F6F5F2]">
                {t.choiceTitle}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-500 dark:text-[#A7B1C2]">
                {t.choiceSub}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {/* Karta 1: Szybka Oferta PDF */}
              <button
                type="button"
                onClick={() => openOfferEditor("quick")}
                className="group rounded-2xl border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#10141B] p-7 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-slate-900 dark:hover:border-white/30 hover:shadow-md flex flex-col justify-between"
              >
                <div>
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-[#181E2A] text-slate-900 dark:text-[#F4F5F7] group-hover:bg-slate-900 dark:group-hover:bg-[#DFA44C] group-hover:text-white dark:group-hover:text-[#090B0F] transition-colors">
                    <Zap className="h-6 w-6" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#9CA6B8] mb-1.5">
                    {t.quickBadge}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-[#F6F5F2]">
                    {t.quickTitle}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                    {t.quickDesc}
                  </p>
                </div>

                <div className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-[#F4F5F7] group-hover:text-amber-600 dark:group-hover:text-[#E4AB52]">
                  {t.quickCta}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>

              {/* Karta 2: Indywidualny Design */}
              <button
                type="button"
                onClick={() => openOfferEditor("custom")}
                className="group relative overflow-hidden rounded-2xl border border-amber-300/90 dark:border-[#DFA44C]/40 bg-gradient-to-br from-white via-white to-amber-50/70 dark:from-[#151A24] dark:via-[#141923] dark:to-[#1F1A13] p-7 text-left text-slate-900 dark:text-[#F4F5F7] shadow-[0_14px_32px_-20px_rgba(217,119,6,0.35)] dark:shadow-[0_24px_48px_-24px_rgba(0,0,0,0.85)] transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 dark:hover:border-[#E4AB52] hover:shadow-lg flex flex-col justify-between"
              >
                <div className="relative">
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 dark:from-[#E4AB52] dark:to-[#C98B32] text-white dark:text-[#090B0F] shadow-sm">
                    <Palette className="h-6 w-6" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52] mb-1.5">
                    {t.customBadge}
                  </div>
                  <h2 className="text-xl font-bold text-slate-950 dark:text-[#F6F5F2]">
                    {t.customTitle}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                    {t.customDesc}
                  </p>
                </div>

                <div className="relative mt-6 inline-flex items-center gap-2 text-sm font-bold text-amber-700 dark:text-[#F5DCAB]">
                  {t.customCta}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            </div>
          </div>
        )}

        {/* 3. OFFER GENERATOR EDITOR */}
        {section === "offers-editor" && (
          <OfferGenerator
            key={`${offerMode}-${transferredItems ? "transferred" : "default"}`}
            initialMode={offerMode}
            initialItems={transferredItems}
            onBack={() => setSection("offers-choice")}
          />
        )}

        {/* 4. INVOICES HUB (CHOICE OF 9 DOCUMENT TYPES) */}
        {section === "invoices-hub" && (
          <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
            <button
              type="button"
              onClick={() => setSection("home")}
              className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-[#A7B1C2] hover:text-slate-900 dark:hover:text-[#F5DCAB]"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.backHome}
            </button>

            <div className="mb-10">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-[#E4AB52]">
                {t.invHubBadge}
              </p>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-[#F6F5F2]">
                {t.invHubHeading}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-500 dark:text-[#A7B1C2]">
                {t.invHubSub}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {INVOICE_SUBTYPES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    openInvoiceEditor(item.id as InvoiceSubtypeId)
                  }
                  className="group rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-amber-400 dark:hover:border-[#DFA44C]/55 hover:shadow-md flex flex-col justify-between"
                >
                  <div>
                    <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-amber-700 dark:text-[#E4AB52]">
                        {item.badge}
                      </span>
                      <span className="font-mono text-slate-400 dark:text-[#8E98AB]">
                        {item.enTitle}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-[#F4F5F7] group-hover:text-amber-700 dark:group-hover:text-[#F5DCAB]">
                      {lang === "pl" ? item.title : item.enTitle}
                    </h2>
                    <p className="mt-2 text-xs text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/[0.07] flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-[#DCE2EC] group-hover:text-amber-600 dark:group-hover:text-[#E4AB52] inline-flex items-center gap-1">
                      {t.openGenerator}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {t.activeBadge}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4B. LIVE INVOICE / SALES DOCUMENT EDITOR */}
        {section === "invoices-editor" && (
          <InvoiceGenerator
            key={invoiceSubtype}
            subtype={invoiceSubtype}
            onBack={() => setSection("invoices-hub")}
          />
        )}

        {/* 4C. LIVE CMR GENERATOR */}
        {section === "cmr-editor" && (
          <CmrGenerator onBack={() => setSection("home")} />
        )}

        {/* 4D. LIVE PROTOCOL GENERATOR */}
        {section === "protocol-editor" && (
          <ProtocolGenerator onBack={() => setSection("home")} />
        )}

        {/* 5. LIVE TILE CALCULATOR -> PDF/JPG & TRANSFER TO OFFER */}
        {section === "calculators" && (
          <TileCalculator
            onBack={() => setSection("home")}
            onTransferToOffer={(items) => openOfferEditor("custom", items)}
          />
        )}

        {/* 5B. LIVE PAINT CALCULATOR */}
        {section === "calc-paint" && (
          <PaintCalculator
            onBack={() => setSection("home")}
            onTransferToOffer={(items) => openOfferEditor("custom", items)}
          />
        )}

        {/* 5C. LIVE FLOORING CALCULATOR */}
        {section === "calc-flooring" && (
          <FlooringCalculator
            onBack={() => setSection("home")}
            onTransferToOffer={(items) => openOfferEditor("custom", items)}
          />
        )}

        {/* 6. LIVE MARGIN & VAT CALCULATOR */}
        {section === "calc-margin" && (
          <MarginVatCalculator onBack={() => navigateTo("home")} />
        )}

        {/* 7. LIVE FUEL & EV CONSUMPTION CALCULATOR + MONTHLY LOG */}
        {section === "calc-fuel" && (
          <FuelCalculator onBack={() => navigateTo("home")} />
        )}

        {/* 8. LIVE HOUSE CONSTRUCTION COST CALCULATOR (6 STAGES -> PDF) */}
        {section === "calc-house" && (
          <HouseBuildCalculator onBack={() => navigateTo("home")} />
        )}
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
