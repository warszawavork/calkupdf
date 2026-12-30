"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  Calculator,
  Calendar,
  Clock,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Search,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import {
  BLOG_ARTICLES,
  BLOG_CATEGORIES,
  BLOG_HERO_COVER,
  BlogCategory,
  getBlogArticleCover,
  getCategoryMeta,
} from "@/data/blogArticles";
import { BlogCoverImage } from "@/components/BlogCoverImage";
import { HomeTrustFaqSection } from "@/components/HomeTrustFaqSection";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

type BlogSortMode = "latest" | "useful" | "quickest";

function formatDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat(lang === "pl" ? "pl-PL" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

const QUICK_TOOL_LINKS = [
  {
    href: "/generator-faktur",
    icon: FileText,
    titlePl: "Generator Faktur VAT + KSeF",
    titleEn: "VAT Invoice + KSeF Generator",
    descPl: "Faktura VAT, korekta, zaliczka, proforma, marża i szkic FA(3) XML.",
    descEn: "VAT, correction, advance, proforma, margin, and FA(3) XML draft.",
  },
  {
    href: "/generator-ofert",
    icon: FileSpreadsheet,
    titlePl: "Generator Ofert Handlowych A4",
    titleEn: "Commercial Quote Generator A4",
    descPl: "Wyceny z VAT lub bez VAT, logo firmy, rabat i gotowy plik PDF/JPG.",
    descEn: "VAT or VAT-exempt quotes with company branding and instant PDF/JPG.",
  },
  {
    href: "/kalkulatory",
    icon: Calculator,
    titlePl: "Kalkulatory Budowlane i B2B",
    titleEn: "Construction & B2B Calculators",
    descPl: "Płytki 3D, budowa domu, marża i VAT, wynagrodzenia oraz stawka B2B.",
    descEn: "3D tiles, house build budget, margin & VAT, payroll, and B2B rate.",
  },
  {
    href: "/dokumenty",
    icon: FolderOpen,
    titlePl: "Centrum Wzorów Umów i Pism",
    titleEn: "Contracts & Formal Letters Hub",
    descPl: "Umowa najmu, auta, zlecenie/dzieło, wezwanie, protokoły i pełnomocnictwo.",
    descEn: "Leases, car sale, mandate/task contracts, payment demands, and handover.",
  },
] as const;

function formatPolishGuidesNoun(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (count === 1) return "poradnik";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "poradniki";
  return "poradników";
}

export function BlogIndexView() {
  const [lang, setLang] = useState<Lang>("pl");
  const [activeCategory, setActiveCategory] = useState<"all" | BlogCategory>("all");
  const [sortBy, setSortBy] = useState<BlogSortMode>("latest");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const sync = () => {
      try {
        if (window.location.pathname.startsWith("/en")) {
          setLang("en");
          return;
        }
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "pl") setLang(saved);
      } catch {
        /* ignore */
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
  }, []);

  const pl = lang === "pl";
  const isFiltering = activeCategory !== "all" || query.trim().length > 0;

  const sortedAll = useMemo(() => {
    const list = [...BLOG_ARTICLES];
    if (sortBy === "useful") {
      return list.sort((a, b) => {
        const aScore = (a.mostUseful ? 2 : 0) + (a.featured ? 1 : 0);
        const bScore = (b.mostUseful ? 2 : 0) + (b.featured ? 1 : 0);
        if (bScore !== aScore) return bScore - aScore;
        return b.publishedAt.localeCompare(a.publishedAt);
      });
    }
    if (sortBy === "quickest") {
      return list.sort((a, b) => {
        if (a.readMinutes !== b.readMinutes) return a.readMinutes - b.readMinutes;
        return b.publishedAt.localeCompare(a.publishedAt);
      });
    }
    return list.sort((a, b) => {
      const dateDiff = b.publishedAt.localeCompare(a.publishedAt);
      if (dateDiff !== 0) return dateDiff;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [sortBy]);

  const leadArticle = useMemo(() => {
    return BLOG_ARTICLES.find((a) => a.featured) ?? sortedAll[0];
  }, [sortedAll]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedAll.filter((article) => {
      if (activeCategory !== "all" && article.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        article.titlePl,
        article.titleEn,
        article.excerptPl,
        article.excerptEn,
        article.relatedTool.labelPl,
        article.relatedTool.labelEn,
        article.keyTakeaways.join(" "),
        article.workedExample?.title ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeCategory, query, sortedAll]);

  const showLeadHeroCard = !isFiltering && sortBy === "latest" && Boolean(leadArticle);

  const gridArticles = useMemo(() => {
    if (!showLeadHeroCard || !leadArticle) return filtered;
    return filtered.filter((article) => article.slug !== leadArticle.slug);
  }, [filtered, leadArticle, showLeadHeroCard]);

  const categoryCounts = useMemo(() => {
    const counts: Record<BlogCategory, number> = {
      "prawo-i-faktury": 0,
      "transport-i-umowy": 0,
      "budowa-i-wyceny": 0,
      "finanse-i-b2b": 0,
    };
    BLOG_ARTICLES.forEach((a) => {
      counts[a.category] += 1;
    });
    return counts;
  }, []);

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* 1. EDITORIAL MASTHEAD HERO */}
      <section className="overflow-hidden rounded-3xl border border-[#20252B]/12 bg-[#20252B] text-white shadow-[0_24px_60px_-34px_rgba(32,37,43,0.42)]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:p-10">
            <div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#F5D6B8]">
                <span>{pl ? "Redakcja CalcuPDF" : "CalcuPDF Editorial"}</span>
                <span aria-hidden="true">-</span>
                <span className="tabular-nums">
                  {BLOG_ARTICLES.length} {pl ? formatPolishGuidesNoun(BLOG_ARTICLES.length) : "guides"}
                </span>
                <span aria-hidden="true">-</span>
                <span>{pl ? "Przykłady i checklisty 2026" : "2026 Examples & Checklists"}</span>
              </div>

              <h1 className="mt-4 text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                {pl
                  ? "Portal poradnikowy do dokumentów, faktur i kalkulacji"
                  : "Editorial Guide Portal for Documents, Invoicing & Calculations"}
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#D7DCE2] sm:text-base">
                {pl
                  ? "Praktyczne opracowania krok po kroku z przykładami liczbowymi, listami kontrolnymi, analizą błędów i bezpośrednim przejściem do darmowych generatorów PDF oraz kalkulatorów CalcuPDF."
                  : "Step-by-step reference guides with worked examples, checklists, common pitfalls, and direct links into CalcuPDF's Local-First PDF generators and calculators."}
              </p>
            </div>

            <div className="mt-7 space-y-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8491]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    pl
                      ? "Szukaj poradnika, np. KSeF, CMR, najem, PCC-3, marża, płytki, B2B..."
                      : "Search guides, e.g. KSeF, CMR, lease, PCC-3, margin, tiles, B2B..."
                  }
                  aria-label={pl ? "Wyszukaj artykuł na blogu" : "Search blog articles"}
                  className="min-h-[46px] w-full rounded-xl border border-white/15 bg-white pl-10 pr-10 text-sm font-medium text-[#20252B] placeholder:text-[#6B7482] focus:border-[#E98636] focus:outline-none focus:ring-2 focus:ring-[#E98636]/30"
                />
                {query.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label={pl ? "Wyczyść wyszukiwanie" : "Clear search"}
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#5A626C] hover:bg-[#F6F3EE] hover:text-[#20252B] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs text-[#C6CDD6]">
                <span className="font-semibold text-[#F5D6B8]">
                  {pl ? "Szybki skok do narzędzi:" : "Jump to tools:"}
                </span>
                <Link
                  href="/generator-faktur"
                  className="underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-[#E98636]"
                >
                  {pl ? "Generator Faktur" : "Invoice Generator"}
                </Link>
                <Link
                  href="/generator-ofert"
                  className="underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-[#E98636]"
                >
                  {pl ? "Oferty A4" : "A4 Quotes"}
                </Link>
                <Link
                  href="/kalkulatory"
                  className="underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-[#E98636]"
                >
                  {pl ? "Kalkulatory" : "Calculators"}
                </Link>
                <Link
                  href="/dokumenty"
                  className="underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-[#E98636]"
                >
                  {pl ? "Wzory umów" : "Contracts"}
                </Link>
              </div>
            </div>
          </div>

          <div className="relative min-h-[220px] sm:min-h-[280px] lg:col-span-5 lg:min-h-full">
            <BlogCoverImage
              src={BLOG_HERO_COVER.src}
              alt={pl ? BLOG_HERO_COVER.altPl : BLOG_HERO_COVER.altEn}
              priority
              fallbackLabel="CalcuPDF Editorial"
              className="h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#20252B]/75 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#20252B]/55 lg:via-transparent lg:to-transparent"
            />
            <div className="absolute bottom-4 left-4 right-4 text-[11px] font-semibold text-white/90">
              {pl ? BLOG_HERO_COVER.captionPl : BLOG_HERO_COVER.captionEn}
            </div>
          </div>
        </div>
      </section>

      {/* 1B. Symmetrical Editorial Fox Showcase (home-hero quality & scale on uniform warm card) */}
      <section
        aria-labelledby="blog-editorial-fox-heading"
        className="relative overflow-hidden rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] shadow-[0_18px_40px_-28px_rgba(32,37,43,0.14)]"
      >
        <div className="grid grid-cols-1 items-center gap-4 px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-12 lg:gap-10 lg:px-10 lg:py-6">
          {/* Left: Hero-scale seamless 3D Editorial Fox reading in armchair */}
          <div className="flex items-center justify-center lg:col-span-6">
            <div className="relative mx-auto w-full max-w-[420px] sm:max-w-[480px] lg:max-w-[540px] select-none">
              <div className="relative aspect-[1200/896] w-full mix-blend-multiply">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-scenes/fox-scene-blog.jpg"
                  alt={
                    pl
                      ? "Lisek Redakcji CalcuPDF w okularach w fotelu z otwartym poradnikiem i kawą"
                      : "CalcuPDF Editorial Fox in glasses reading an open guide book in an armchair with coffee"
                  }
                  width={1200}
                  height={896}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          </div>

          {/* Right: Balanced editorial narrative matching screenshot warmth & style */}
          <div className="flex flex-col items-center text-center lg:col-span-6 lg:items-start lg:text-left">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E]">
              {pl ? "Lisek Redakcji CalcuPDF" : "CalcuPDF Editorial Fox"}
            </p>

            <h2
              id="blog-editorial-fox-heading"
              className="mt-2.5 max-w-xl text-balance text-2xl font-extrabold leading-[1.16] tracking-[-0.025em] text-[#20252B] sm:text-3xl lg:text-[32px]"
            >
              {pl
                ? "Sprawdzone poradniki z przejściem prosto do PDF"
                : "Practical guides built for real A4 workflows"}
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#4E5866] sm:text-[15px]">
              {pl
                ? "Każdy poradnik kończy się dobranymi tematycznie narzędziami A4, spisem treści i listą kontrolną."
                : "Every guide includes topic-matched A4 tools, a collapsible table of contents, and a practical checklist."}
            </p>

            <div className="mt-6 grid w-full max-w-xl grid-cols-1 gap-4 border-t border-[#20252B]/10 pt-5 text-center sm:grid-cols-3 sm:text-left">
              <div>
                <p className="text-xs font-extrabold text-[#20252B]">
                  {pl ? "Narzędzia A4" : "A4 Tools"}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-[#5A626C]">
                  {pl ? "Dopasowane do tematu" : "Matched to each topic"}
                </p>
              </div>
              <div>
                <p className="text-xs font-extrabold text-[#20252B]">
                  {pl ? "Spis treści" : "Table of contents"}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-[#5A626C]">
                  {pl ? "Szybki skok do sekcji" : "Jump to any section"}
                </p>
              </div>
              <div>
                <p className="text-xs font-extrabold text-[#20252B]">
                  {pl ? "Lista kontrolna" : "Checklist"}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-[#5A626C]">
                  {pl ? "Kroki przed wysłaniem" : "Verify before sending"}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Link
                href={leadArticle ? `/blog/${leadArticle.slug}` : "/generator-ofert"}
                className="group inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#20252B] px-5 py-2.5 text-xs font-bold text-white shadow-[0_12px_24px_-14px_rgba(32,37,43,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#2C333B] whitespace-nowrap shrink-0 sm:text-sm"
              >
                <span>{pl ? "Otwórz wyróżniony poradnik" : "Read featured guide"}</span>
                <ArrowRight
                  className="h-4 w-4 text-[#E98636] transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/dokumenty"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#20252B]/14 bg-white/85 px-4 py-2.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#A94D0E]/60 hover:bg-white whitespace-nowrap shrink-0 sm:text-sm"
              >
                <span>{pl ? "Przeglądaj wzory A4" : "Browse A4 templates"}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CATEGORY TABS + SORT CONTROL */}
      <section aria-label={pl ? "Filtrowanie i sortowanie bloga" : "Blog filters and sorting"}>
        <div className="flex flex-col gap-3 border-b border-[#20252B]/12 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === "all"}
              onClick={() => setActiveCategory("all")}
              className={`min-h-[38px] rounded-full border px-4 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                activeCategory === "all"
                  ? "border-[#E98636]/55 bg-[#FDF3E8] text-[#9A4B11] shadow-2xs"
                  : "border-[#20252B]/10 bg-white text-[#4E5866] hover:border-[#E98636]/60 hover:text-[#20252B]"
              }`}
            >
              {pl ? "Wszystkie" : "All"}{" "}
              <span className="ml-1 tabular-nums opacity-75">({BLOG_ARTICLES.length})</span>
            </button>
            {BLOG_CATEGORIES.map((cat) => {
              const selected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`min-h-[38px] rounded-full border px-4 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                    selected
                      ? "border-[#E98636]/55 bg-[#FDF3E8] text-[#9A4B11] shadow-2xs"
                      : "border-[#20252B]/10 bg-white text-[#4E5866] hover:border-[#E98636]/60 hover:text-[#20252B]"
                  }`}
                >
                  {pl ? cat.labelPl : cat.labelEn}{" "}
                  <span className="ml-1 tabular-nums opacity-75">
                    ({categoryCounts[cat.id]})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#5A626C]">
              <ArrowUpDown className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">
                {pl ? "Sortuj:" : "Sort:"}
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as BlogSortMode)}
                aria-label={pl ? "Sortowanie artykułów" : "Sort guides"}
                className="min-h-[38px] rounded-xl border border-[#20252B]/15 bg-white px-3 py-1.5 text-xs font-bold text-[#20252B] focus:border-[#A94D0E] focus:outline-none cursor-pointer"
              >
                <option value="latest">{pl ? "Najnowsze" : "Latest"}</option>
                <option value="useful">{pl ? "Najbardziej przydatne" : "Most useful"}</option>
                <option value="quickest">{pl ? "Najkrótsze czytanie" : "Quickest read"}</option>
              </select>
            </label>

            <div className="text-xs font-semibold text-[#5A626C] tabular-nums">
              {pl
                ? `${filtered.length} z ${BLOG_ARTICLES.length} poradników`
                : `${filtered.length} of ${BLOG_ARTICLES.length} guides`}
            </div>
          </div>
        </div>
      </section>

      {/* 3. SINGLE FEATURED LEAD STORY (excluded from grid below so zero cards repeat) */}
      {showLeadHeroCard && leadArticle && (
        <section aria-labelledby="blog-featured-heading">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2
              id="blog-featured-heading"
              className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pl ? "Wyróżniony poradnik redakcji" : "Featured Editorial Guide"}</span>
            </h2>
            <span className="text-xs text-[#5A626C] tabular-nums">
              {pl ? "Aktualizacja:" : "Updated:"} {formatDate(leadArticle.updatedAt, lang)}
            </span>
          </div>

          {(() => {
            const meta = getCategoryMeta(leadArticle.category);
            const cover = getBlogArticleCover(leadArticle.slug, leadArticle.category);
            return (
              <article className="group overflow-hidden rounded-3xl border border-[#20252B]/12 bg-white shadow-[0_18px_40px_-28px_rgba(32,37,43,0.18)] transition-colors hover:border-[#A94D0E]/55">
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  <Link
                    href={`/blog/${leadArticle.slug}`}
                    className="relative block aspect-[16/10] overflow-hidden bg-[#20252B] lg:col-span-7 lg:aspect-auto lg:min-h-[340px]"
                  >
                    <BlogCoverImage
                      src={cover.src}
                      alt={pl ? cover.altPl : cover.altEn}
                      fallbackLabel={pl ? meta.labelPl : meta.labelEn}
                      className="transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                  </Link>

                  <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#5A626C]">
                        <span className={`font-bold ${meta.accentText}`}>
                          {pl ? meta.labelPl : meta.labelEn}
                        </span>
                        <span aria-hidden="true">-</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {leadArticle.readMinutes} min
                        </span>
                        <span aria-hidden="true">-</span>
                        <span className="tabular-nums">
                          {formatDate(leadArticle.publishedAt, lang)}
                        </span>
                      </div>

                      <Link href={`/blog/${leadArticle.slug}`} className="mt-3 block">
                        <h3 className="text-balance text-2xl font-extrabold leading-snug tracking-tight text-[#20252B] transition-colors group-hover:text-[#A94D0E]">
                          {pl ? leadArticle.titlePl : leadArticle.titleEn}
                        </h3>
                      </Link>

                      <p className="mt-3 text-sm leading-relaxed text-[#4E5866]">
                        {pl ? leadArticle.excerptPl : leadArticle.excerptEn}
                      </p>

                      {pl && leadArticle.workedExample && (
                        <div className="mt-4 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3.5 py-2.5 text-xs text-[#3C444F]">
                          <span className="font-bold text-[#20252B]">W środku: </span>
                          {leadArticle.workedExample.title}
                        </div>
                      )}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#20252B]/10 pt-4">
                      <Link
                        href={`/blog/${leadArticle.slug}`}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#20252B] px-5 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#313840]"
                      >
                        <span>{pl ? "Czytaj poradnik" : "Read full guide"}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                      </Link>

                      <Link
                        href={leadArticle.relatedTool.href}
                        className="text-xs font-bold text-[#A94D0E] underline-offset-4 hover:underline"
                      >
                        {pl ? leadArticle.relatedTool.labelPl : leadArticle.relatedTool.labelEn}
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })()}
        </section>
      )}

      {/* 4. UNIFIED NON-DUPLICATING MAGAZINE CATALOG GRID */}
      <section aria-labelledby="blog-archive-heading">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              id="blog-archive-heading"
              className="text-xl font-extrabold tracking-tight text-[#20252B] sm:text-2xl"
            >
              {isFiltering
                ? pl
                  ? "Wyniki filtrowania"
                  : "Filtered Guides"
                : sortBy === "useful"
                  ? pl
                    ? "Najbardziej przydatne poradniki"
                    : "Most Useful Guides"
                  : sortBy === "quickest"
                    ? pl
                      ? "Szybkie poradniki (wg czasu czytania)"
                      : "Quickest Reference Guides"
                    : pl
                      ? "Pozostałe poradniki i opracowania"
                      : "More Guides & References"}
            </h2>
            <p className="mt-1 text-xs text-[#5A626C]">
              {pl
                ? "Każdy artykuł pojawia się dokładnie raz i prowadzi bezpośrednio do pasującego generatora lub kalkulatora."
                : "Every guide appears once with no duplicate cards and links directly to its matching tool."}
            </p>
          </div>
          {(isFiltering || sortBy !== "latest") && (
            <button
              type="button"
              onClick={() => {
                setActiveCategory("all");
                setQuery("");
                setSortBy("latest");
              }}
              className="text-xs font-bold text-[#A94D0E] underline-offset-4 hover:underline cursor-pointer"
            >
              {pl ? "Przywróć widok domyślny" : "Reset view"}
            </button>
          )}
        </div>

        {gridArticles.length === 0 ? (
          <div className="rounded-2xl border border-[#20252B]/12 bg-white p-10 text-center">
            <BookOpen className="mx-auto h-7 w-7 text-[#6B7482]" aria-hidden="true" />
            <p className="mt-3 text-sm font-bold text-[#20252B]">
              {pl
                ? "Nie znaleziono poradników pasujących do podanego hasła."
                : "No guides matched your search query."}
            </p>
            <p className="mt-1 text-xs text-[#5A626C]">
              {pl
                ? "Spróbuj krótszego słowa kluczowego (np. KSeF, CMR, najem, VAT, płytki) lub wyczyść filtr kategorii."
                : "Try a shorter keyword (e.g. KSeF, CMR, lease, VAT, tiles) or clear the category filter."}
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory("all");
                setQuery("");
                setSortBy("latest");
              }}
              className="mt-4 min-h-[40px] rounded-xl bg-[#20252B] px-5 py-2 text-xs font-bold text-white hover:bg-[#313840] cursor-pointer"
            >
              {pl ? "Wyczyść filtry" : "Reset filters"}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {gridArticles.map((article) => {
              const meta = getCategoryMeta(article.category);
              const cover = getBlogArticleCover(article.slug, article.category);
              return (
                <article
                  key={article.slug}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-[#20252B]/10 bg-white shadow-[0_2px_10px_-6px_rgba(32,37,43,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E98636]/75 hover:shadow-[0_18px_34px_-22px_rgba(32,37,43,0.18)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <Link
                    href={`/blog/${article.slug}`}
                    className="relative block aspect-[16/9] w-full overflow-hidden bg-[#20252B]"
                  >
                    <BlogCoverImage
                      src={cover.src}
                      alt={pl ? cover.altPl : cover.altEn}
                      fallbackLabel={pl ? meta.labelPl : meta.labelEn}
                      className="transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#5A626C]">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className={`font-bold ${meta.accentText}`}>
                            {pl ? meta.labelPl : meta.labelEn}
                          </span>
                          <span aria-hidden="true">-</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {article.readMinutes} min
                          </span>
                        </div>
                        {article.mostUseful && (
                          <span className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#A94D0E]">
                            {pl ? "Kluczowy" : "Essential"}
                          </span>
                        )}
                      </div>

                      <Link href={`/blog/${article.slug}`} className="mt-2 block">
                        <h3 className="text-base font-extrabold leading-snug text-[#20252B] transition-colors group-hover:text-[#A94D0E]">
                          {pl ? article.titlePl : article.titleEn}
                        </h3>
                      </Link>

                      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#4E5866] sm:text-[13px]">
                        {pl ? article.excerptPl : article.excerptEn}
                      </p>
                    </div>

                    <div className="mt-4 space-y-2.5 border-t border-[#20252B]/8 pt-3.5">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="inline-flex items-center gap-1 text-[#5A626C] tabular-nums">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          {formatDate(article.updatedAt, lang)}
                        </span>
                        <Link
                          href={`/blog/${article.slug}`}
                          className="inline-flex items-center gap-1 font-bold text-[#20252B] group-hover:text-[#A94D0E]"
                        >
                          <span>{pl ? "Czytaj poradnik" : "Read guide"}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>

                      <Link
                        href={article.relatedTool.href}
                        className="flex items-center justify-between rounded-xl bg-[#FAF8F4] px-3 py-2 text-[11px] font-bold text-[#1F4E4A] transition-colors hover:bg-[#DCE8E6]/65"
                      >
                        <span className="truncate">
                          {pl ? article.relatedTool.labelPl : article.relatedTool.labelEn}
                        </span>
                        <ArrowRight className="ml-2 h-3 w-3 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. DIRECT LINKS TO CALCUPDF TOOLS */}
      <section
        aria-labelledby="blog-tools-heading"
        className="rounded-3xl border border-[#20252B]/12 bg-white p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#20252B]/10 pb-4">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
              {pl ? "Przejdź od teorii do gotowego PDF" : "Turn Guides into Ready A4 PDFs"}
            </span>
            <h2
              id="blog-tools-heading"
              className="mt-1 text-xl font-extrabold tracking-tight text-[#20252B] sm:text-2xl"
            >
              {pl ? "Generatory i kalkulatory CalcuPDF Studio" : "CalcuPDF Studio Tools"}
            </h2>
          </div>
          <Link
            href="/"
            className="text-xs font-bold text-[#20252B] underline decoration-[#E98636] underline-offset-4 hover:text-[#A94D0E]"
          >
            {pl ? "Zobacz wszystkie narzędzia na stronie głównej" : "Explore all tools on Home"}
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_TOOL_LINKS.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="group flex flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-5 transition-colors hover:border-[#A94D0E]/55 hover:bg-white"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-extrabold text-[#20252B] group-hover:text-[#A94D0E]">
                    {pl ? tool.titlePl : tool.titleEn}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4E5866]">
                    {pl ? tool.descPl : tool.descEn}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#A94D0E]">
                  <span>{pl ? "Otwórz narzędzie" : "Open tool"}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 6. HOW CALCUPDF WORKS IN 3 STEPS (MOVED FROM HOME TO KEEP START MINIMAL) */}
      <section
        aria-labelledby="blog-workflow-heading"
        className="mt-10 rounded-3xl border border-[#20252B]/10 bg-white p-6 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)] sm:p-8"
      >
        <div className="mb-6 flex flex-col gap-2 border-b border-[#20252B]/8 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#A94D0E]">
              {pl ? "Proces pracy · 3 minuty" : "Workflow · 3 Minutes"}
            </p>
            <h2
              id="blog-workflow-heading"
              className="mt-1 text-xl font-extrabold tracking-tight text-[#20252B] sm:text-2xl"
            >
              {pl ? "Jak działa CalcuPDF w 3 krokach?" : "How CalcuPDF Works in 3 Steps"}
            </h2>
          </div>
          <p className="text-sm text-[#4E5866]">
            {pl
              ? "Bez rejestracji, prosto w przeglądarce"
              : "No registration, directly in your browser"}
          </p>
        </div>

        <div className="grid grid-cols-1 divide-y divide-[#20252B]/8 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            {
              step: "01",
              title: pl ? "Wybierz dokument lub kalkulator" : "Pick a Tool",
              desc: pl
                ? "Kliknij Generator Ofert, Fakturę VAT, list CMR, umowę samochodu lub kalkulator w menu głównym."
                : "Open Offer Generator, VAT Invoice, CMR Note, Car Contract, or a materials calculator from the top menu.",
            },
            {
              step: "02",
              title: pl ? "Uzupełnij dane i własne logo" : "Enter Data & Brand",
              desc: pl
                ? "Wgraj logo, znak wodny i podpis - Twoja praca zapisze się automatycznie w Moim Biurku."
                : "Upload your logo, watermark, and signature - your work saves automatically on My Desk.",
            },
            {
              step: "03",
              title: pl ? "Pobierz gotowy PDF lub JPG A4" : "Export Crisp A4 PDF or JPG",
              desc: pl
                ? "Jednym kliknięciem wygeneruj czysty dokument A4 przygotowany do wysłania klientowi albo druku."
                : "Generate a clean A4 document in one click, ready for client delivery or print.",
            },
          ].map((s, idx) => (
            <div
              key={s.step}
              className={`py-4 sm:py-1 ${
                idx === 0 ? "sm:pr-7" : idx === 1 ? "sm:px-7" : "sm:pl-7"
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
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#4E5866] sm:text-sm">
                {s.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. KEY PLATFORM FACTS (MOVED FROM HOME TO BLOG / KNOWLEDGE HUB) */}
      <section
        aria-label={pl ? "Najważniejsze fakty o pracy z CalcuPDF" : "Key facts about working with CalcuPDF"}
        className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 shadow-[0_10px_24px_-20px_rgba(32,37,43,0.12)] sm:p-6">
          <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF1E5] text-[#A94D0E]">
            <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <h3 className="text-[15px] font-bold text-[#20252B] sm:text-base">
            {pl ? "Własny branding na każdym PDF" : "Your Own Brand on Every PDF"}
          </h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#4E5866] sm:text-sm">
            {pl
              ? "Wgraj logo, znak wodny i podpis odręczny raz - Moje Biurko zbierze Twój szablon na kolejne dokumenty."
              : "Upload your logo, watermark, and handwritten signature once - My Desk collects your template."}
          </p>
        </div>

        <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 shadow-[0_10px_24px_-20px_rgba(32,37,43,0.12)] sm:p-6">
          <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] text-[#20252B]">
            <Zap className="h-4.5 w-4.5 text-[#E98636]" aria-hidden="true" />
          </div>
          <h3 className="text-[15px] font-bold text-[#20252B] sm:text-base">
            {pl ? "Z kalkulatora prosto do oferty" : "Calculator Straight to Quote"}
          </h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#4E5866] sm:text-sm">
            {pl
              ? "Policz płytki, farbę lub panele i jednym kliknięciem przenieś gotowe pozycje do oferty PDF."
              : "Calculate tiles, paint, or flooring and transfer the items into a client-ready PDF quote in 1 click."}
          </p>
        </div>

        <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 shadow-[0_10px_24px_-20px_rgba(32,37,43,0.12)] sm:p-6">
          <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCE8E6] text-[#1F4E4A]">
            <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <h3 className="text-[15px] font-bold text-[#20252B] sm:text-base">
            {pl ? "Prywatność Local-First (RODO)" : "Local-First Privacy (GDPR)"}
          </h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#4E5866] sm:text-sm">
            {pl
              ? "Dokumenty i szkice powstają lokalnie w Twojej przeglądarce bez zakładania konta. Wyłącznie dobrowolny czat Lisek AI korzysta z /api/ai."
              : "Documents and drafts stay locally in your browser with no signup required. Only optional Fox AI chat calls /api/ai."}
          </p>
        </div>
      </section>

      {/* 8. LEGAL STANDARDS, INTERNATIONAL SCOPE & FAQ (MOVED FROM HOME TO BLOG) */}
      <HomeTrustFaqSection lang={lang} />
    </div>
  );
}
