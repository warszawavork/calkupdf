"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ActiveSection, Navbar } from "@/components/Navbar";
import { ToolLoadingSkeleton } from "@/components/ToolLoadingSkeleton";
import type { OfferMode } from "@/components/OfferGenerator";
import type { InvoiceSubtypeId } from "@/components/InvoiceGenerator";
import { SiteFooter } from "@/components/SiteFooter";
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
import { HomeRetentionStrip } from "@/components/HomeRetentionStrip";
import { MyWorkspaceBar } from "@/components/MyWorkspaceBar";
import { ConfiguratorsSection } from "@/components/ConfiguratorsSection";
import { HomeAiAssistantsSection } from "@/components/HomeAiAssistantsSection";
import { AdSlot } from "@/components/AdSlot";
import { HomeTrustFaqSection } from "@/components/HomeTrustFaqSection";
import { HomeBlogPreviewSection } from "@/components/HomeBlogPreviewSection";
import type { HomeBlogPreviewPayload } from "@/lib/homeBlogPreview";
import { HomeBusinessToolsStrip } from "@/components/HomeBusinessToolsStrip";
import { INVOICE_SUBTYPES } from "@/data/siteMap";
import { LANG_STORAGE_KEY, Lang, UI_TEXT } from "@/lib/i18n";
import {
  DEFAULT_TOOL_PREFERENCES,
  loadToolPreferences,
  recordToolUsageInState,
  saveToolPreferences,
  toggleFavoriteToolInState,
  TOOL_BY_ID,
  TOOL_PREFS_EVENT,
  ToolPreferencesState,
} from "@/lib/toolPreferences";
import { recordRecentToolVisit } from "@/lib/recentTools";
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
  Star,
  CheckCircle2,
} from "lucide-react";

export function HomeClient({
  initialLang = "pl",
  blogPreview,
}: {
  initialLang?: Lang;
  blogPreview: HomeBlogPreviewPayload;
}) {
  const [lang, setLang] = useState<Lang>(initialLang);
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
  const [toolPrefs, setToolPrefs] = useState<ToolPreferencesState>(
    DEFAULT_TOOL_PREFERENCES
  );

  useEffect(() => {
    const syncPrefs = () => setToolPrefs(loadToolPreferences());
    syncPrefs();
    window.addEventListener(TOOL_PREFS_EVENT, syncPrefs);
    window.addEventListener("storage", syncPrefs);
    return () => {
      window.removeEventListener(TOOL_PREFS_EVENT, syncPrefs);
      window.removeEventListener("storage", syncPrefs);
    };
  }, []);

  const handleToggleFav = (toolId: string) => {
    const next = toggleFavoriteToolInState(toolPrefs, toolId);
    setToolPrefs(next);
    saveToolPreferences(next);
  };

  const trackToolOpen = (toolId: string) => {
    const meta = TOOL_BY_ID[toolId];
    if (!meta) return;
    const next = recordToolUsageInState(toolPrefs, toolId);
    setToolPrefs(next);
    saveToolPreferences(next);
    if (meta.category === "generator" || meta.category === "calculator") {
      recordRecentToolVisit({
        id: meta.id,
        href: meta.href,
        titlePl: meta.titlePl,
        titleEn: meta.titleEn,
        category: meta.category,
      });
    }
  };

  const renderFavStar = (toolId: string, label: string) => {
    const active = toolPrefs.favoriteToolIds.includes(toolId);
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleToggleFav(toolId);
        }}
        aria-pressed={active}
        aria-label={
          lang === "pl"
            ? `${active ? "Usuń z" : "Dodaj do"} ulubionych: ${label}`
            : `${active ? "Remove from" : "Add to"} favorites: ${label}`
        }
        title={
          lang === "pl"
            ? active
              ? "Usuń z ulubionych"
              : "Dodaj do ulubionych"
            : active
              ? "Remove favorite"
              : "Add to favorites"
        }
        className={`absolute top-2.5 right-2.5 z-10 inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
          active
            ? "border-[#E98636]/50 bg-[#FDF5EC] text-[#E98636]"
            : "border-[#20252B]/10 bg-white/90 text-[#6B7482] opacity-80 hover:opacity-100 hover:border-[#E98636]/50 hover:text-[#E98636]"
        }`}
      >
        <Star className={`h-3.5 w-3.5 ${active ? "fill-current" : ""}`} />
      </button>
    );
  };

  useEffect(() => {
    const syncLang = () => {
      try {
        if (typeof window !== "undefined" && window.location.pathname.startsWith("/en")) {
          setLang("en");
        } else {
          const saved = localStorage.getItem(LANG_STORAGE_KEY);
          if (saved === "en" || saved === "pl") setLang(saved);
        }
      } catch {
        /* ignore */
      }
    };

    const timer = window.setTimeout(() => {
      syncLang();
      try {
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
    window.addEventListener("calcupdf-lang-change", syncLang);
    window.addEventListener("storage", syncLang);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("storage", syncLang);
    };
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
    <div className="min-h-screen bg-[#F6F3EE] dark:bg-[#090B0F] text-[#20252B] dark:text-[#F4F5F7] flex flex-col">
      <Navbar
        activeSection={section}
        onNavigate={navigateTo}
        lang={lang}
        onLangChange={handleLangChange}
      />

      <main className="flex-1">
        {/* 1. WELCOME PAGE (STRONA GŁÓWNA) - MODERN 3D LUXURY SAAS MESH */}
        {section === "home" && (
          <div className="relative overflow-hidden bg-luxury-mesh">
            <div className="relative mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-9">
            {/* Interactive 3D Fox Hero - clean, zero clutter */}
            <InteractiveFoxHero
              lang={lang}
              title1={t.heroTitle1}
              titleAccent={t.heroTitleAccent}
            />

            {/* Local-First Retention Strip: Fox Guide + Favorites + Recently Used */}
            <HomeRetentionStrip
              lang={lang}
              onJumpToAnchor={(anchorId) => navigateTo("home", anchorId)}
              onOpenSection={(target) => navigateTo(target as ActiveSection)}
            />

            {/* Personalized "Twoje Biuro" shortcuts bar */}
            <MyWorkspaceBar lang={lang} />

            {/* QUICK CATEGORY FILTER TABS (#30) */}
            <div
              role="tablist"
              aria-label={lang === "pl" ? "Filtruj narzędzia według branży" : "Filter tools by category"}
              className="mt-8 sm:mt-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 dark:border-white/[0.09] bg-white/95 dark:bg-[#10141B]/95 px-4 py-3 shadow-[0_8px_24px_-20px_rgba(32,37,43,0.12)]"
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
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? "bg-[#20252B] dark:bg-gradient-to-r dark:from-[#E9C37E] dark:to-[#C98930] text-white dark:text-[#090B0F] shadow-xs"
                          : "text-[#20252B]/70 dark:text-[#A7B1C2] hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] hover:text-[#20252B] dark:hover:text-white"
                      }`}
                    >
                      <span>{lang === "pl" ? tab.pl : tab.en}</span>
                      <span
                        className={`text-[11px] font-semibold tabular-nums ${
                          active
                            ? "text-[#E98636] dark:text-[#090B0F]/75"
                            : "text-[#20252B]/45 dark:text-[#7E899B]"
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
                  className="text-xs font-semibold text-[#A94D0E] dark:text-[#E4AB52] hover:underline cursor-pointer"
                >
                  {lang === "pl" ? "Pokaż wszystkie narzędzia →" : "Show all tools →"}
                </button>
              ) : (
                <span className="hidden lg:inline text-xs font-medium text-[#20252B]/55 dark:text-[#7E899B]">
                  {lang === "pl"
                    ? "Wybierz branżę lub przeglądaj cały katalog"
                    : "Filter by industry or browse all tools"}
                </span>
              )}
            </div>

            {/* FULL-WIDTH SECTION 2: GENERATORY DOKUMENTÓW A4 (Left Documentation Fox Wing + Right 3x2 Grid) */}
            <section
              id="generatory-dokumentow"
              className="mt-5 scroll-mt-32 sm:scroll-mt-24 overflow-hidden rounded-3xl border border-[#20252B]/10 bg-white shadow-[0_12px_32px_-24px_rgba(32,37,43,0.14)]"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left Column: Uniform #FAF8F4 Architectural Wing with Documentation Mascot Fox facing right */}
                <div className="relative flex items-end justify-center border-b border-[#20252B]/10 bg-[#FAF8F4] px-4 pt-3.5 pb-3 lg:col-span-3 lg:border-b-0 lg:border-r lg:border-[#20252B]/12 lg:px-4 lg:pt-3 lg:pb-2.5">
                  <div className="flex w-full items-center gap-4 lg:flex-col lg:items-center lg:justify-end">
                    <div className="w-[146px] shrink-0 select-none sm:w-[168px] lg:w-full lg:max-w-[266px] xl:max-w-[282px]">
                      <div className="relative aspect-[829/1113] w-full mix-blend-multiply">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/assets/fox-scenes/fox-scene-documents.jpg"
                          alt={
                            lang === "pl"
                              ? "Lisek CalcuPDF z podkładką A4, piórem i stosem teczek z pieczątką - Dokumentacja A4"
                              : "CalcuPDF Fox mascot with an A4 clipboard, fountain pen, folders and wooden office stamp"
                          }
                          width={829}
                          height={1113}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain object-bottom"
                        />
                      </div>
                    </div>
                    <div className="pr-1 lg:hidden">
                      <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                        {lang === "pl" ? "Dokumentacja A4 · PDF i XML" : "A4 Documents · PDF & XML"}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
                        {lang === "pl"
                          ? "Gotowe druki z Twoim logo, pieczątką i podpisem - bez rejestracji."
                          : "Ready-to-send A4 templates with your logo, stamp, and signature."}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right Column: Header + Symmetrical 3x2 Document Generators Grid */}
                <div className="p-3.5 sm:p-4 lg:col-span-9 lg:px-5 lg:py-4">
                  <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 border-b border-[#20252B]/8 pb-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636] shadow-[0_6px_14px_-8px_rgba(32,37,43,0.4)]">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-xs font-bold text-[#A94D0E] tabular-nums">
                            01.
                          </span>
                          <h2 className="text-[17px] sm:text-[18.5px] font-extrabold tracking-tight text-[#20252B]">
                            {lang === "pl" ? "Generatory Dokumentów A4" : "A4 Document Generators"}
                          </h2>
                          <span className="text-xs font-semibold text-[#1F4E4A] tabular-nums">
                            · {lang === "pl" ? "14 wzorów · PDF, JPG i XML" : "14 templates · PDF, JPG & XML"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#20252B]/68">
                          {lang === "pl"
                            ? "Wybierz typ dokumentu, dodaj dane i własne logo oraz pobierz gotowy plik A4."
                            : "Pick a document type, add company & client details, upload your logo, and export A4 PDF or JPG."}
                        </p>
                      </div>
                    </div>

                    <Link
                      href="/dokumenty"
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-white whitespace-nowrap shrink-0"
                    >
                      <span>
                        {lang === "pl"
                          ? "Centrum Dokumentów (14)"
                          : "All 14 templates"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#A94D0E]" />
                    </Link>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {/* 1. Generator Ofert PDF / JPG */}
                    {(homeCategory === "all" ||
                      homeCategory === "popular" ||
                      homeCategory === "business" ||
                      homeCategory === "construction") && (
                    <div className="relative flex">
                      {renderFavStar("gen-offers", t.offerTitle)}
                      <button
                        type="button"
                        onClick={() => {
                          trackToolOpen("gen-offers");
                          setSection("offers-choice");
                        }}
                        className="group flex w-full flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none cursor-pointer"
                      >
                        <div>
                          <div className="mb-2 flex items-center gap-2 pr-8">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
                              <FileText className="h-3.5 w-3.5" />
                            </div>
                            <span className="text-[10.5px] font-semibold text-[#A94D0E]">
                              {lang === "pl" ? "2 tryby" : "2 modes"}
                            </span>
                          </div>
                          <h3 className="text-[13.5px] font-bold tracking-tight text-[#20252B] leading-snug">
                            {t.offerTitle}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {lang === "pl"
                              ? "Szybka oferta A4 lub indywidualny design z logo, pieczątką i podpisem."
                              : "Quick A4 quote or custom brand design with logo, stamp & signature."}
                          </p>
                          <p className="mt-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            {lang === "pl" ? "Rezultat: gotowa oferta PDF / JPG" : "Result: branded PDF / JPG quote"}
                          </p>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-[#20252B]/8 pt-2 text-[11.5px] font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                          <span>{lang === "pl" ? "Stwórz ofertę A4" : "Create A4 Quote"}</span>
                          <ArrowRight className="h-3 w-3 text-[#A94D0E] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        </div>
                      </button>
                    </div>
                    )}

                    {/* 2. Generator Faktur i Dokumentów */}
                    {(homeCategory === "all" ||
                      homeCategory === "popular" ||
                      homeCategory === "business") && (
                    <div className="relative flex">
                      {renderFavStar("gen-invoices", t.invoiceHubTitle)}
                      <button
                        type="button"
                        onClick={() => {
                          trackToolOpen("gen-invoices");
                          navigateTo("invoices-hub");
                        }}
                        className="group flex w-full flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none cursor-pointer"
                      >
                        <div>
                          <div className="mb-2 flex items-center gap-2 pr-8">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#A94D0E] transition-colors group-hover:bg-[#20252B] group-hover:text-[#E98636]">
                              <Receipt className="h-3.5 w-3.5" />
                            </div>
                            <span className="text-[10.5px] font-semibold text-[#1F4E4A]">
                              {t.invoiceHubBadge}
                            </span>
                          </div>
                          <h3 className="text-[13.5px] font-bold tracking-tight text-[#20252B] leading-snug">
                            {t.invoiceHubTitle}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {t.invoiceHubDesc}
                          </p>
                          <p className="mt-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            {lang === "pl" ? "Rezultat: faktura PDF + KSeF XML" : "Result: VAT PDF + KSeF XML"}
                          </p>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-[#20252B]/8 pt-2 text-[11.5px] font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                          <span>{lang === "pl" ? "Wybierz typ faktury" : "Choose invoice type"}</span>
                          <ArrowRight className="h-3 w-3 text-[#A94D0E] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        </div>
                      </button>
                    </div>
                    )}

                    {/* 3. Generator CMR */}
                    {(homeCategory === "all" || homeCategory === "transport") && (
                    <div className="relative flex">
                      {renderFavStar("gen-cmr", t.cmrTitle)}
                      <button
                        type="button"
                        onClick={() => {
                          trackToolOpen("gen-cmr");
                          navigateTo("cmr-editor");
                        }}
                        className="group flex w-full flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none cursor-pointer"
                      >
                        <div>
                          <div className="mb-2 flex items-center gap-2 pr-8">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#1F4E4A] transition-colors group-hover:bg-[#1F4E4A] group-hover:text-white">
                              <Truck className="h-3.5 w-3.5" />
                            </div>
                            <span className="text-[10.5px] font-semibold text-[#1F4E4A]">
                              {t.cmrBadge}
                            </span>
                          </div>
                          <h3 className="text-[13.5px] font-bold tracking-tight text-[#20252B] leading-snug">
                            {t.cmrTitle}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {t.cmrDesc}
                          </p>
                          <p className="mt-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            {lang === "pl" ? "Rezultat: 4 kolorowe kopie CMR PDF" : "Result: 4-copy CMR PDF"}
                          </p>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-[#20252B]/8 pt-2 text-[11.5px] font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                          <span>{lang === "pl" ? "Wypełnij list CMR" : "Create CMR note"}</span>
                          <ArrowRight className="h-3 w-3 text-[#A94D0E] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        </div>
                      </button>
                    </div>
                    )}

                    {/* 4. Protokół Odbioru Prac */}
                    {(homeCategory === "all" ||
                      homeCategory === "business" ||
                      homeCategory === "construction") && (
                    <div className="relative flex">
                      {renderFavStar("gen-protocol", t.protocolTitle)}
                      <button
                        type="button"
                        onClick={() => {
                          trackToolOpen("gen-protocol");
                          navigateTo("protocol-editor");
                        }}
                        className="group flex w-full flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none cursor-pointer"
                      >
                        <div>
                          <div className="mb-2 flex items-center gap-2 pr-8">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#1F4E4A] transition-colors group-hover:bg-[#1F4E4A] group-hover:text-white">
                              <ClipboardCheck className="h-3.5 w-3.5" />
                            </div>
                            <span className="text-[10.5px] font-semibold text-[#1F4E4A]">
                              {lang === "pl" ? "Odbiór robót" : "Handover A4"}
                            </span>
                          </div>
                          <h3 className="text-[13.5px] font-bold tracking-tight text-[#20252B] leading-snug">
                            {t.protocolTitle}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {t.protocolDesc}
                          </p>
                          <p className="mt-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            {lang === "pl" ? "Rezultat: protokół A4 + załącznik foto" : "Result: A4 protocol + photo sheet"}
                          </p>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-[#20252B]/8 pt-2 text-[11.5px] font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                          <span>{lang === "pl" ? "Utwórz protokół" : "Create protocol"}</span>
                          <ArrowRight className="h-3 w-3 text-[#A94D0E] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        </div>
                      </button>
                    </div>
                    )}

                    {/* 5. Umowa Kupna-Sprzedaży Samochodu */}
                    {(homeCategory === "all" ||
                      homeCategory === "popular" ||
                      homeCategory === "transport") && (
                    <div className="relative flex">
                      {renderFavStar("gen-car", lang === "pl" ? "Umowa Kupna-Sprzedaży Samochodu" : "Car Sale Contract")}
                      <Link
                        href="/umowa-kupna-sprzedazy-samochodu"
                        onClick={() => trackToolOpen("gen-car")}
                        className="group flex w-full flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
                      >
                        <div>
                          <div className="mb-2 flex items-center gap-2 pr-8">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#A94D0E] transition-colors group-hover:bg-[#20252B] group-hover:text-[#E98636]">
                              <Car className="h-3.5 w-3.5" />
                            </div>
                            <span className="text-[10.5px] font-semibold text-[#A94D0E]">
                              {lang === "pl" ? "Druk A4 z VIN" : "VIN & A4 Ready"}
                            </span>
                          </div>
                          <h3 className="text-[13.5px] font-bold tracking-tight text-[#20252B] leading-snug">
                            {lang === "pl"
                              ? "Umowa Kupna-Sprzedaży Samochodu"
                              : "Car Sale Contract (A4 PDF)"}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {lang === "pl"
                              ? "Gotowy druk A4 z numerem VIN, przebiegiem, ceną słownie i paragrafami do Wydziału Komunikacji."
                              : "Ready A4 vehicle sale agreement with VIN, mileage, amount in words, and legal clauses."}
                          </p>
                          <p className="mt-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            {lang === "pl" ? "Rezultat: umowa A4 + zgłoszenie zbycia" : "Result: A4 contract + sale notice"}
                          </p>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-[#20252B]/8 pt-2 text-[11.5px] font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                          <span>{lang === "pl" ? "Wypełnij umowę auta" : "Create car contract"}</span>
                          <ArrowRight className="h-3 w-3 text-[#A94D0E] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        </div>
                      </Link>
                    </div>
                    )}

                    {/* 6. Symmetrical 6th Slot: Centrum Dokumentów (+9 pozostałych wzorów A4) */}
                    {homeCategory === "all" && (
                    <div className="relative flex">
                      <Link
                        href="/dokumenty"
                        className="group flex w-full flex-col justify-between rounded-2xl border border-dashed border-[#20252B]/18 bg-[#FAF8F4] p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636] hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
                      >
                        <div>
                          <div className="mb-2 flex items-center gap-2">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#20252B] transition-colors group-hover:bg-[#20252B] group-hover:text-[#E98636]">
                              <Layers className="h-3.5 w-3.5" />
                            </div>
                            <span className="text-[10.5px] font-semibold text-[#A94D0E]">
                              {lang === "pl" ? "+9 wzorów A4" : "+9 A4 templates"}
                            </span>
                          </div>
                          <h3 className="text-[13.5px] font-bold tracking-tight text-[#20252B] leading-snug">
                            {lang === "pl"
                              ? "Pozostałe wzory i umowy A4"
                              : "More A4 Contracts & Forms"}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {lang === "pl"
                              ? "Umowa najmu, zlecenie, dzieło, pełnomocnictwo, wezwanie do zapłaty, reklamacja i protokół."
                              : "Rental agreement, service contract, power of attorney, payment demand, and handover forms."}
                          </p>
                          <p className="mt-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            {lang === "pl" ? "Katalog: 14 gotowych druków PDF" : "Catalog: 14 ready PDF forms"}
                          </p>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-[#20252B]/8 pt-2 text-[11.5px] font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                          <span>{lang === "pl" ? "Otwórz Centrum Dokumentów" : "Open Documents Hub"}</span>
                          <ArrowRight className="h-3 w-3 text-[#A94D0E] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        </div>
                      </Link>
                    </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* FULL-WIDTH SECTION 3: KALKULATORY (Left 3x3 Grid + Right Leaning Fox Wing) */}
            <section
              id="kalkulatory-sekcja"
              className="mt-7 sm:mt-8 scroll-mt-32 sm:scroll-mt-24 cv-auto overflow-hidden rounded-3xl border border-[#20252B]/10 bg-white shadow-[0_12px_32px_-24px_rgba(32,37,43,0.14)]"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left Column: Header + Proportionally Compact 3x3 Calculator Tiles */}
                <div className="p-3.5 sm:p-4 lg:col-span-9 lg:px-5 lg:py-4">
                  <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 border-b border-[#20252B]/8 pb-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636] shadow-[0_6px_14px_-8px_rgba(32,37,43,0.4)]">
                        <Calculator className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-xs font-bold text-[#A94D0E] tabular-nums">
                            02.
                          </span>
                          <h2 className="text-[17px] sm:text-[18.5px] font-extrabold tracking-tight text-[#20252B]">
                            {lang === "pl"
                              ? "Kalkulatory Materiałów, Kosztów i Wynagrodzeń"
                              : "Material, Cost & Salary Calculators"}
                          </h2>
                          <span className="text-xs font-semibold text-[#1F4E4A] tabular-nums">
                            · {lang === "pl" ? "9 kalkulatorów → PDF i JPG" : "9 PDF calculators"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#20252B]/68">
                          {lang === "pl"
                            ? "Policz dokładne ilości, marżę, budżet budowy lub pensję netto - pobierz raport A4 lub przenieś prosto do oferty."
                            : "Calculate exact quantities, margin, build budget, or net pay - export an A4 report or send straight to a Quote."}
                        </p>
                      </div>
                    </div>

                    <Link
                      href="/kalkulatory"
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-white whitespace-nowrap shrink-0"
                    >
                      <span>
                        {lang === "pl" ? "Wszystkie 9 kalkulatorów" : "Open all 9 calculators"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#A94D0E]" />
                    </Link>
                  </div>

                  {/* Proportionally Tightened 3x3 CalcuPDF Studio Grid */}
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {/* 1. Flagship: Kalkulator Płytek 3D */}
                    {(homeCategory === "all" ||
                      homeCategory === "popular" ||
                      homeCategory === "construction") && (
                    <div className="relative flex">
                      {renderFavStar("calc-tiles", t.tileTitle)}
                      <button
                        type="button"
                        onClick={() => {
                          trackToolOpen("calc-tiles");
                          setSection("calculators");
                        }}
                        className="group flex w-full items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-2.5 pr-9 text-left text-[#20252B] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none cursor-pointer"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
                          <Grid2x2 className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[13px] font-bold tracking-tight text-[#20252B]">
                            {t.tileTitle}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {t.tileDesc}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold text-[#A94D0E]">
                            <span>{lang === "pl" ? "Podgląd 3D · Paczki i odpad" : "3D Preview · Boxes & waste"}</span>
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </button>
                    </div>
                    )}

                    {/* 2. Kalkulator Marży i VAT */}
                    {(homeCategory === "all" ||
                      homeCategory === "popular" ||
                      homeCategory === "business") && (
                    <div className="relative flex">
                      {renderFavStar("calc-margin", t.marginTitle)}
                      <button
                        type="button"
                        onClick={() => {
                          trackToolOpen("calc-margin");
                          navigateTo("calc-margin");
                        }}
                        className="group flex w-full items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-2.5 pr-9 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none cursor-pointer"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#A94D0E] transition-colors group-hover:bg-[#20252B] group-hover:text-[#E98636]">
                          <Percent className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[13px] font-bold text-[#20252B]">
                            {t.marginTitle}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {t.marginDesc}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            <span>{lang === "pl" ? "Zysk, narzut i VAT" : "Profit, markup & VAT"}</span>
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </button>
                    </div>
                    )}

                    {/* 3. Kalkulator Farby */}
                    {(homeCategory === "all" || homeCategory === "construction") && (
                    <div className="relative flex">
                      {renderFavStar("calc-paint", t.paintTitle)}
                      <button
                        type="button"
                        onClick={() => {
                          trackToolOpen("calc-paint");
                          navigateTo("calc-paint");
                        }}
                        className="group flex w-full items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-2.5 pr-9 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none cursor-pointer"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#A94D0E] transition-colors group-hover:bg-[#20252B] group-hover:text-[#E98636]">
                          <PaintBucket className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[13px] font-bold text-[#20252B]">
                            {t.paintTitle}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {t.paintDesc}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            <span>{lang === "pl" ? "Litry i liczba puszek" : "Liters & cans"}</span>
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </button>
                    </div>
                    )}

                    {/* 4. Kalkulator Paneli */}
                    {(homeCategory === "all" || homeCategory === "construction") && (
                    <div className="relative flex">
                      {renderFavStar("calc-floor", t.floorTitle)}
                      <button
                        type="button"
                        onClick={() => {
                          trackToolOpen("calc-floor");
                          navigateTo("calc-flooring");
                        }}
                        className="group flex w-full items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-2.5 pr-9 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none cursor-pointer"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#A94D0E] transition-colors group-hover:bg-[#20252B] group-hover:text-[#E98636]">
                          <Layers className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[13px] font-bold text-[#20252B]">
                            {t.floorTitle}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {t.floorDesc}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            <span>{lang === "pl" ? "Paczki + zapas docinek" : "Boxes + waste"}</span>
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </button>
                    </div>
                    )}

                    {/* 5. Kalkulator Spalania i Dziennik Tankowań */}
                    {(homeCategory === "all" || homeCategory === "transport") && (
                    <div className="relative flex">
                      {renderFavStar("calc-fuel", lang === "pl" ? "Spalanie i Dziennik Tankowań" : "Fuel Log")}
                      <button
                        type="button"
                        onClick={() => {
                          trackToolOpen("calc-fuel");
                          navigateTo("calc-fuel");
                        }}
                        className="group flex w-full items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-2.5 pr-9 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none cursor-pointer"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#1F4E4A] transition-colors group-hover:bg-[#1F4E4A] group-hover:text-white">
                          <Fuel className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[13px] font-bold text-[#20252B]">
                            {lang === "pl"
                              ? "Spalanie i Dziennik Tankowań"
                              : "Fuel & EV Consumption Log"}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {lang === "pl"
                              ? "Benzyna, Diesel i EV - zapisuj tankowania i pobierz miesięczny raport PDF."
                              : "Save refuels & EV charges in your browser and export a monthly A4 PDF report."}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            <span>{lang === "pl" ? "Raport miesięczny PDF" : "Monthly PDF"}</span>
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </button>
                    </div>
                    )}

                    {/* 6. Kalkulator Budowy Domu 2026 */}
                    {(homeCategory === "all" || homeCategory === "construction") && (
                    <div className="relative flex">
                      {renderFavStar("calc-house", lang === "pl" ? "Budowa Domu - Budżet" : "House Build Budget")}
                      <button
                        type="button"
                        onClick={() => {
                          trackToolOpen("calc-house");
                          navigateTo("calc-house");
                        }}
                        className="group flex w-full items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-2.5 pr-9 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none cursor-pointer"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#1F4E4A] transition-colors group-hover:bg-[#1F4E4A] group-hover:text-white">
                          <HomeIcon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[13px] font-bold text-[#20252B]">
                            {lang === "pl"
                              ? "Budowa Domu 2026 - Budżet"
                              : "House Construction Budget"}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {lang === "pl"
                              ? "Działka, media, fundament, stan surowy, płot i wykończenie z kosztem za m²."
                              : "Full 6-stage home building budget with per-m² cost, reserve %, and PDF export."}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            <span>{lang === "pl" ? "6 etapów budowy + PDF" : "6 build stages + PDF"}</span>
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </button>
                    </div>
                    )}

                    {/* 7. Kalkulator Wynagrodzeń PL 2026/2027 */}
                    {(homeCategory === "all" ||
                      homeCategory === "popular" ||
                      homeCategory === "business") && (
                    <div className="relative flex">
                      {renderFavStar("calc-salary", lang === "pl" ? "Wynagrodzenia (Brutto -> Netto)" : "Salary Calculator")}
                      <Link
                        href="/kalkulator-wynagrodzen"
                        onClick={() => trackToolOpen("calc-salary")}
                        className="group flex w-full items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-2.5 pr-9 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#A94D0E] transition-colors group-hover:bg-[#20252B] group-hover:text-[#E98636]">
                          <Wallet className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[13px] font-bold text-[#20252B]">
                            {lang === "pl"
                              ? "Wynagrodzenia (Brutto → Netto)"
                              : "Salary Calculator (Gross → Net)"}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {lang === "pl"
                              ? "UoP, Zlecenie i Dzieło - ZUS, zdrowotna 9%, PIT-2, ulga do 26 lat i PPK."
                              : "Full Polish payroll breakdown with ZUS, 9% health, PIT-2, under-26 relief, and PDF."}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#A94D0E]">
                            <span>{lang === "pl" ? "ZUS i PIT 2026 / 2027" : "2026 / 2027 Payroll"}</span>
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </Link>
                    </div>
                    )}

                    {/* 8. Kalkulator Stawki Godzinowej B2B */}
                    {(homeCategory === "all" || homeCategory === "business") && (
                    <div className="relative flex">
                      {renderFavStar("calc-b2b", lang === "pl" ? "Stawka Godzinowa B2B" : "B2B Hourly Rate")}
                      <Link
                        href="/kalkulator-stawki-godzinowej"
                        onClick={() => trackToolOpen("calc-b2b")}
                        className="group flex w-full items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-2.5 pr-9 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#A94D0E] transition-colors group-hover:bg-[#20252B] group-hover:text-[#E98636]">
                          <Briefcase className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[13px] font-bold text-[#20252B]">
                            {lang === "pl"
                              ? "Stawka Godzinowa B2B / Freelance"
                              : "B2B / Freelance Hourly Rate"}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {lang === "pl"
                              ? "Uwzględnij ZUS, podatki, urlop i koszty stałe, aby wyznaczyć stawkę netto/h."
                              : "Factor in taxes, non-billable days, vacation, and overhead for your hourly rate."}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            <span>{lang === "pl" ? "Stawka netto/h" : "Net hourly rate"}</span>
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </Link>
                    </div>
                    )}

                    {/* 9. Kalkulator Kosztów Transportu TSL */}
                    {(homeCategory === "all" || homeCategory === "transport") && (
                    <div className="relative flex">
                      {renderFavStar("calc-tsl", lang === "pl" ? "Koszty Transportu TSL" : "Freight & Per-km Margin")}
                      <Link
                        href="/kalkulator-transportu"
                        onClick={() => trackToolOpen("calc-tsl")}
                        className="group flex w-full items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/65 p-2.5 pr-9 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/80 hover:bg-white hover:shadow-[0_10px_22px_-16px_rgba(32,37,43,0.16)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-white text-[#1F4E4A] transition-colors group-hover:bg-[#1F4E4A] group-hover:text-white">
                          <Route className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[13px] font-bold text-[#20252B]">
                            {lang === "pl"
                              ? "Koszty Transportu i Stawka/km"
                              : "Freight & Per-km Margin"}
                          </h3>
                          <p className="mt-0.5 text-[11.5px] text-[#20252B]/68 leading-snug line-clamp-2">
                            {lang === "pl"
                              ? "Policz paliwo, myto, kierowcę, leasing i zysk na trasie przed listem CMR."
                              : "Calculate fuel, road tolls, driver cost, and net route profit before a CMR note."}
                          </p>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#1F4E4A]">
                            <span>{lang === "pl" ? "Stawka/km i marża trasy" : "Per-km rate & profit"}</span>
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </Link>
                    </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Uniform #FAF8F4 Architectural Wing with Fox Leaning Flush Against the Wall */}
                <div className="relative flex items-end justify-start border-t border-[#20252B]/10 bg-[#FAF8F4] pt-3.5 pr-4 pb-2.5 pl-0 lg:col-span-3 lg:border-t-0 lg:border-l lg:border-[#20252B]/12 lg:pt-2 lg:pr-4 lg:pb-1.5 lg:pl-0">
                  <div className="flex w-full items-center gap-4 lg:flex-col lg:items-start lg:justify-end">
                    <div className="w-[144px] shrink-0 select-none sm:w-[168px] lg:w-full lg:max-w-[260px] xl:max-w-[272px]">
                      <div className="relative aspect-[808/1200] w-full mix-blend-multiply">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/assets/fox-scenes/fox-scene-calculators.jpg"
                          alt={
                            lang === "pl"
                              ? "Lisek CalcuPDF w okularach oparty o ścianę z kalkulatorem"
                              : "CalcuPDF Fox in glasses leaning casually against the wall with a calculator"
                          }
                          width={808}
                          height={1200}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain object-left-bottom"
                        />
                      </div>
                    </div>
                    <div className="pr-2 lg:hidden">
                      <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                        {lang === "pl" ? "Szybkie wyliczenia A4" : "Fast A4 Estimates"}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
                        {lang === "pl"
                          ? "Każdy wynik zapiszesz jako gotowy raport PDF/JPG albo przeniesiesz do oferty."
                          : "Export every estimate to a clean A4 PDF/JPG report or send straight to a Quote."}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* FULL-WIDTH SECTION 4: KONFIGURATORY BRANŻOWE -> PDF */}
            {(homeCategory === "all" || homeCategory === "construction") && (
              <ConfiguratorsSection lang={lang} />
            )}

            {/* FULL-WIDTH SECTION 5: ASYSTENCI AI - STUDIO BOTA FIRMOWEGO */}
            <HomeAiAssistantsSection lang={lang} />

            {/* 3-Step Visual Workflow ("Jak to działa w 3 krokach") */}
            <section className="mt-10 sm:mt-12 cv-auto rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-8 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)]">
              <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-[#20252B]/8 pb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#A94D0E]">
                    {lang === "pl" ? "Proces pracy · 3 minuty" : "Workflow · 3 Minutes"}
                  </p>
                  <h2 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-[#20252B]">
                    {lang === "pl"
                      ? "Jak działa CalcuPDF w 3 krokach?"
                      : "How CalcuPDF Works in 3 Steps"}
                  </h2>
                </div>
                <p className="text-sm text-[#4E5866]">
                  {lang === "pl"
                    ? "Bez rejestracji, prosto w przeglądarce"
                    : "No registration, directly in your browser"}
                </p>
              </div>
              <div className="grid grid-cols-1 divide-y divide-[#20252B]/8 sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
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
                        ? "Wgraj logo, znak wodny i podpis - Twoja praca zapisze się automatycznie w Moim Biurku."
                        : "Upload your logo, watermark, and signature - your work saves automatically on My Desk.",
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
                      <span className="font-mono text-xl font-extrabold tracking-tight text-[#A94D0E] tabular-nums">
                        {s.step}
                      </span>
                      <span
                        aria-hidden="true"
                        className="h-px flex-1 bg-gradient-to-r from-[#E98636]/40 to-transparent"
                      />
                    </div>
                    <h3 className="text-base font-bold text-[#20252B]">{s.title}</h3>
                    <p className="mt-1.5 text-[13.5px] sm:text-sm text-[#4E5866] leading-relaxed">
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

            {/* Fox Mascot Showcase + Honest Trust & Platform Pillars */}
            <div className="mt-8 space-y-5">
              <FoxMascot lang={lang} />
              <section
                aria-label={lang === "pl" ? "Przewagi i przejrzyste zasady CalcuPDF" : "CalcuPDF trust principles"}
                className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-7 shadow-[0_12px_30px_-24px_rgba(32,37,43,0.14)]"
              >
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#20252B]/8 pb-3.5">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#A94D0E]">
                      {lang === "pl" ? "Zaufanie i przejrzyste zasady" : "Trust & Clear Rules"}
                    </p>
                    <h2 className="mt-0.5 text-lg sm:text-xl font-extrabold tracking-tight text-[#20252B]">
                      {lang === "pl"
                        ? "Dlaczego firmy wracają do CalcuPDF?"
                        : "Why businesses rely on CalcuPDF"}
                    </h2>
                  </div>
                  <span className="text-xs font-semibold text-[#1F4E4A]">
                    {lang === "pl"
                      ? "Architektura Local-First · Jasne limity AI"
                      : "Local-First Architecture · Clear AI Limits"}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {(
                    [
                      {
                        title: lang === "pl" ? "Start bez obowiązkowego konta" : "Start without mandatory signup",
                        desc:
                          lang === "pl"
                            ? "Podstawowe generatory dokumentów i kalkulatory działają od razu w przeglądarce bez rejestracji."
                            : "Core document generators and calculators work immediately in your browser.",
                      },
                      {
                        title: lang === "pl" ? "Lokalne generowanie dokumentów" : "Local document generation",
                        desc:
                          lang === "pl"
                            ? "Dane firmy, logo, podpisy i eksport A4 PDF / JPG powstają lokalnie na Twoim urządzeniu."
                            : "Company data, logo, signatures, and A4 PDF / JPG export stay on your device.",
                      },
                      {
                        title: lang === "pl" ? "Wygodna praca z PDF i DEMO" : "Crisp A4 PDF & DEMO mode",
                        desc:
                          lang === "pl"
                            ? "Sprawdź gotowy przykład DEMO jednym kliknięciem albo zacznij od czystego formularza."
                            : "Preview realistic DEMO examples in one click or start from a clean form.",
                      },
                      {
                        title: lang === "pl" ? "Narzędzia biznesowe w jednym miejscu" : "Business tools in one hub",
                        desc:
                          lang === "pl"
                            ? "Oferty, faktury VAT + KSeF, CMR, umowy, kalkulatory oraz Twoje Moje Biurko."
                            : "Quotes, VAT invoices + KSeF, CMR notes, contracts, calculators, and My Desk.",
                      },
                      {
                        title: lang === "pl" ? "Asystenci AI z jasnymi limitami" : "AI Assistants with clear limits",
                        desc:
                          lang === "pl"
                            ? "25 wiadomości dziennie dla gościa oraz 100 wiadomości dziennie po zalogowaniu Google."
                            : "25 messages/day for guests and 100 messages/day after Google sign-in.",
                      },
                    ] as const
                  ).map((pillar) => (
                    <div
                      key={pillar.title}
                      className="rounded-2xl border border-[#20252B]/8 bg-[#FAF8F4]/70 p-4"
                    >
                      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-[#20252B]/10 text-[#1F4E4A]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <h3 className="text-[13.5px] font-bold text-[#20252B] leading-snug">
                        {pillar.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                        {pillar.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_10px_24px_-20px_rgba(32,37,43,0.12)]">
                  <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF1E5] text-[#A94D0E]">
                    <Sparkles className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="text-[15px] sm:text-base font-bold text-[#20252B]">
                    {lang === "pl"
                      ? "Własny branding na każdym PDF"
                      : "Your Own Brand on Every PDF"}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] sm:text-sm text-[#4E5866] leading-relaxed">
                    {lang === "pl"
                      ? "Wgraj logo, znak wodny i podpis odręczny raz - Moje Biurko zbierze Twój szablon na kolejne dokumenty."
                      : "Upload your logo, watermark, and handwritten signature once - My Desk collects your template."}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_10px_24px_-20px_rgba(32,37,43,0.12)]">
                  <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF8F4] border border-[#20252B]/10 text-[#20252B]">
                    <Zap className="h-4.5 w-4.5 text-[#E98636]" />
                  </div>
                  <h3 className="text-[15px] sm:text-base font-bold text-[#20252B]">
                    {lang === "pl"
                      ? "Z kalkulatora prosto do oferty"
                      : "Calculator Straight to Quote"}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] sm:text-sm text-[#4E5866] leading-relaxed">
                    {lang === "pl"
                      ? "Policz płytki, farbę lub panele i jednym kliknięciem przenieś gotowe pozycje do oferty PDF."
                      : "Calculate tiles, paint, or flooring and transfer the items into a client-ready PDF quote in 1 click."}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_10px_24px_-20px_rgba(32,37,43,0.12)]">
                  <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCE8E6] text-[#1F4E4A]">
                    <ShieldCheck className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="text-[15px] sm:text-base font-bold text-[#20252B]">
                    {lang === "pl"
                      ? "Prywatność Local-First (RODO)"
                      : "Local-First Privacy (GDPR)"}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] sm:text-sm text-[#4E5866] leading-relaxed">
                    {lang === "pl"
                      ? "Dokumenty i szkice powstają lokalnie w Twojej przeglądarce bez zakładania konta. Wyłącznie dobrowolny czat Lisek AI korzysta z /api/ai."
                      : "Documents and drafts stay locally in your browser with no signup required. Only optional Fox AI chat calls /api/ai."}
                  </p>
                </div>
              </div>
            </div>

            {/* Editorial Blog & Guides Showcase (original high-value content) */}
            <HomeBlogPreviewSection lang={lang} preview={blogPreview} />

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
              className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.backHome}
            </button>

            <div className="text-center mb-10">
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#20252B]">
                {t.choiceTitle}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-[#4E5866]">
                {t.choiceSub}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {/* Karta 1: Szybka Oferta PDF */}
              <button
                type="button"
                onClick={() => openOfferEditor("quick")}
                className="group rounded-2xl border border-[#20252B]/12 bg-white p-7 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#20252B] hover:shadow-md motion-reduce:hover:translate-y-0 flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[#FAF8F4] border border-[#20252B]/10 text-[#20252B] group-hover:bg-[#20252B] group-hover:text-white transition-colors">
                    <Zap className="h-6 w-6" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7482] mb-1.5">
                    {t.quickBadge}
                  </div>
                  <h2 className="text-xl font-bold text-[#20252B]">
                    {t.quickTitle}
                  </h2>
                  <p className="mt-2 text-sm text-[#4E5866] leading-relaxed">
                    {t.quickDesc}
                  </p>
                </div>

                <div className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                  {t.quickCta}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>

              {/* Karta 2: Indywidualny Design */}
              <button
                type="button"
                onClick={() => openOfferEditor("custom")}
                className="group relative overflow-hidden rounded-2xl border border-[#E98636]/55 bg-gradient-to-br from-white via-white to-[#FAF8F4] p-7 text-left text-[#20252B] shadow-[0_14px_32px_-20px_rgba(169,77,14,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E98636] hover:shadow-lg motion-reduce:hover:translate-y-0 flex flex-col justify-between cursor-pointer"
              >
                <div className="relative">
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636] shadow-sm">
                    <Palette className="h-6 w-6" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#A94D0E] mb-1.5">
                    {t.customBadge}
                  </div>
                  <h2 className="text-xl font-bold text-[#20252B]">
                    {t.customTitle}
                  </h2>
                  <p className="mt-2 text-sm text-[#4E5866] leading-relaxed">
                    {t.customDesc}
                  </p>
                </div>

                <div className="relative mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#A94D0E]">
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
              className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.backHome}
            </button>

            <div className="mb-10">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#A94D0E]">
                {t.invHubBadge}
              </p>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#20252B]">
                {t.invHubHeading}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-[#4E5866]">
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
                  className="group rounded-2xl border border-[#20252B]/12 bg-white p-6 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#E98636] hover:shadow-md motion-reduce:hover:translate-y-0 flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#A94D0E]">
                        {item.badge}
                      </span>
                      <span className="font-mono text-[#6B7482]">
                        {item.enTitle}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-[#20252B] group-hover:text-[#A94D0E] transition-colors">
                      {lang === "pl" ? item.title : item.enTitle}
                    </h2>
                    <p className="mt-2 text-xs text-[#4E5866] leading-relaxed">
                      {lang === "pl" ? item.description : item.enDescription}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#20252B]/8 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#20252B] group-hover:text-[#A94D0E] inline-flex items-center gap-1">
                      {t.openGenerator}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                    <span className="text-[11px] font-semibold text-[#1F4E4A]">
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
    </div>
  );
}
