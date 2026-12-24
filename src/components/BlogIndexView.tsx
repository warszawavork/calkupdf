"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  BLOG_ARTICLES,
  BLOG_CATEGORIES,
  BlogCategory,
  getBlogArticleCover,
  getCategoryMeta,
} from "@/data/blogArticles";
import { Lang } from "@/lib/i18n";
import { useSiteLang } from "@/lib/useSiteLang";
import { getLocalizedRouteSet } from "@/lib/localeRouting";

function formatArticleDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(lang === "pl" ? "pl-PL" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}

export function BlogIndexView() {
  const lang = useSiteLang();
  const routes = getLocalizedRouteSet(lang);
  const [activeCategory, setActiveCategory] = useState<BlogCategory | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const pl = lang === "pl";
  const q = searchQuery.trim().toLowerCase();
  const filtered = BLOG_ARTICLES.filter((a) => {
    if (activeCategory !== "all" && a.category !== activeCategory) return false;
    if (
      q &&
      !`${a.titlePl} ${a.titleEn} ${a.excerptPl} ${a.excerptEn}`
        .toLowerCase()
        .includes(q)
    ) {
      return false;
    }
    return true;
  });

  const showHero = activeCategory === "all" && !q && filtered.length > 0;
  const heroArticle = showHero ? filtered[0] : null;
  const gridArticles = showHero ? filtered.slice(1) : filtered;

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-8 sm:py-12 space-y-8">
      {/* Studio Editorial Header */}
      <header className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-10 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E]">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {pl
                  ? "Blog · Poradniki i Aktualizacje 2026"
                  : "Blog · 2026 Practical Guides"}
              </span>
            </p>
            <h1 className="text-balance text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#20252B] leading-[1.12]">
              {pl
                ? "Praktyczna baza wiedzy o dokumentach A4, podatkach i wycenach"
                : "Practical Guides on A4 Documents, Taxes & Business Pricing"}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#4E5866] leading-relaxed">
              {pl
                ? "Opracowania, checklisty i przykłady obliczeń CalcuPDF - od faktur VAT i KSeF FA(3), przez międzynarodowy list CMR, po kalkulacje materiałów i stawek B2B."
                : "Original reference guides, checklists, and worked examples by CalcuPDF - covering Polish VAT & KSeF FA(3), CMR freight notes, material waste factors, and B2B pricing."}
            </p>
          </div>

          <div className="shrink-0 space-y-1 border-t border-[#20252B]/10 pt-3 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0 text-xs text-[#626C7A]">
            <div className="font-extrabold text-[#20252B] tabular-nums">
              {pl
                ? `${BLOG_ARTICLES.length} opracowanych poradników`
                : `${BLOG_ARTICLES.length} practical guides`}
            </div>
            <div>
              {pl
                ? "Stan prawny: 2026 · Materiały edukacyjne"
                : "2026 reference baseline · Educational guides"}
            </div>
          </div>
        </div>

        {/* Clean Category Filter + Search Row */}
        <div className="mt-7 flex flex-col gap-4 border-t border-[#20252B]/10 pt-5 xl:flex-row xl:items-center xl:justify-between">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label={pl ? "Filtr kategorii" : "Category filter"}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === "all"}
              onClick={() => setActiveCategory("all")}
              className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeCategory === "all"
                  ? "bg-[#20252B] text-white"
                  : "border border-[#20252B]/12 bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
              }`}
            >
              {pl ? `Wszystkie (${BLOG_ARTICLES.length})` : `All (${BLOG_ARTICLES.length})`}
            </button>

            {BLOG_CATEGORIES.map((cat) => {
              const count = BLOG_ARTICLES.filter((a) => a.category === cat.id).length;
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#20252B] text-white"
                      : "border border-[#20252B]/12 bg-white text-[#4E5866] hover:border-[#E98636] hover:bg-[#FAF8F4] hover:text-[#20252B]"
                  }`}
                >
                  {pl ? cat.labelPl : cat.labelEn} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full xl:w-72 shrink-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#626C7A]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                pl
                  ? "Szukaj poradnika (np. KSeF, CMR, PCC-3)…"
                  : "Search guides (e.g. KSeF, CMR, margin)…"
              }
              aria-label={pl ? "Szukaj na blogu" : "Search blog articles"}
              className="min-h-[42px] w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] pl-9 pr-9 text-xs font-medium text-[#20252B] placeholder:text-[#7B8491] focus:border-[#E98636] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E98636]/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label={pl ? "Wyczyść wyszukiwanie" : "Clear search"}
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#4E5866] hover:bg-[#EFEBE3] hover:text-[#20252B] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Featured Editorial Lead Story */}
      {heroArticle && (() => {
        const heroMeta = getCategoryMeta(heroArticle.category);
        const heroCover = getBlogArticleCover(heroArticle.slug, heroArticle.category);
        const takeaways =
          !pl && heroArticle.keyTakeawaysEn && heroArticle.keyTakeawaysEn.length > 0
            ? heroArticle.keyTakeawaysEn
            : heroArticle.keyTakeaways;

        return (
          <Link
            href={`/blog/${heroArticle.slug}`}
            className="group grid grid-cols-1 overflow-hidden rounded-3xl border border-[#20252B]/10 bg-white shadow-[0_14px_34px_-24px_rgba(32,37,43,0.16)] transition-all duration-200 hover:border-[#E98636] motion-reduce:transition-none lg:grid-cols-12"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#20252B] lg:col-span-6 lg:aspect-auto lg:min-h-[340px]">
              <Image
                src={heroCover.src}
                alt={pl ? heroCover.altPl : heroCover.altEn}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#20252B]/70 via-[#20252B]/10 to-transparent"
              />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.12em] text-[#FAD6B3]">
                <span>{pl ? "Temat numeru · Wyróżniony" : "Featured Lead Guide"}</span>
                <span className="inline-flex items-center gap-1 text-white/95 tabular-nums">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {heroArticle.readMinutes} min
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
              <div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className={`font-bold ${heroMeta.accentText}`}>
                    {pl ? heroMeta.labelPl : heroMeta.labelEn}
                  </span>
                  <span aria-hidden="true" className="text-[#20252B]/25">·</span>
                  <span className="inline-flex items-center gap-1 text-[#626C7A] tabular-nums">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatArticleDate(heroArticle.updatedAt, lang)}
                  </span>
                </div>

                <h2 className="mt-3 text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#20252B] leading-[1.18] group-hover:text-[#A94D0E] transition-colors">
                  {pl ? heroArticle.titlePl : heroArticle.titleEn}
                </h2>
                <p className="mt-3 text-sm text-[#4E5866] leading-relaxed">
                  {pl ? heroArticle.excerptPl : heroArticle.excerptEn}
                </p>

                {takeaways.length > 0 && (
                  <ul className="mt-5 space-y-1.5 border-t border-[#20252B]/8 pt-4 text-xs text-[#4E5866]">
                    {takeaways.slice(0, 2).map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A94D0E]"
                          aria-hidden="true"
                        />
                        <span className="line-clamp-2">{point}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[#20252B]/8 pt-4">
                <span className="text-xs font-semibold text-[#626C7A]">
                  {pl ? heroArticle.author : "CalcuPDF Editorial"}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#20252B] group-hover:text-[#A94D0E]">
                  <span>{pl ? "Przeczytaj cały poradnik" : "Read full guide"}</span>
                  <ArrowRight
                    className="h-4 w-4 text-[#A94D0E] transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </div>
          </Link>
        );
      })()}

      {/* Articles Visual Grid */}
      {gridArticles.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {gridArticles.map((article) => {
            const meta = getCategoryMeta(article.category);
            const cover = getBlogArticleCover(article.slug, article.category);
            return (
              <Link
                key={article.slug}
                href={`/blog/${article.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#20252B]/10 bg-white shadow-[0_1px_2px_rgba(32,37,43,0.03)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636] hover:shadow-[0_14px_28px_-18px_rgba(32,37,43,0.18)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#20252B]">
                  <Image
                    src={cover.src}
                    alt={pl ? cover.altPl : cover.altEn}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#20252B]/65 via-transparent to-transparent"
                  />
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-[11px] font-bold text-white/95">
                    <span className="truncate">{pl ? meta.labelPl : meta.labelEn}</span>
                    <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-[#FAD6B3]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {article.readMinutes} min
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h2 className="text-[17px] font-extrabold tracking-tight text-[#20252B] leading-snug group-hover:text-[#A94D0E] transition-colors">
                      {pl ? article.titlePl : article.titleEn}
                    </h2>
                    <p className="mt-2 text-xs sm:text-[13px] text-[#4E5866] leading-relaxed line-clamp-3">
                      {pl ? article.excerptPl : article.excerptEn}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#20252B]/8 pt-3.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#626C7A] tabular-nums">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatArticleDate(article.updatedAt, lang)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                      <span>{pl ? "Czytaj poradnik" : "Read guide"}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 text-[#A94D0E] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-[#20252B]/20 bg-[#FAF8F4] p-10 text-center">
          <p className="text-sm font-extrabold text-[#20252B]">
            {pl
              ? "Nie znaleziono poradników dla tego zapytania."
              : "No guides matched your filter."}
          </p>
          <p className="mt-1 text-xs text-[#4E5866]">
            {pl
              ? "Spróbuj użyć krótszej frazy lub wróć do pełnej listy poradników."
              : "Try a shorter search term or reset the category filter."}
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory("all");
              setSearchQuery("");
            }}
            className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#20252B] px-5 py-2 text-xs font-bold text-white hover:bg-[#2E353E] cursor-pointer"
          >
            {pl ? "Pokaż wszystkie poradniki" : "Show all guides"}
          </button>
        </div>
      )}

      {/* Editorial Standards & Legal Transparency Card */}
      <section className="rounded-3xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/45 p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#1F4E4A]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {pl
                  ? "Zasady redakcyjne i aktualizacja treści"
                  : "Editorial Standards & Content Updates"}
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-[#20252B]">
              {pl
                ? "Jak powstają poradniki i narzędzia CalcuPDF?"
                : "How CalcuPDF guides and tools are maintained"}
            </h2>
            <p className="text-xs sm:text-[13px] text-[#4E5866] leading-relaxed">
              {pl
                ? "Artykuły na blogu CalcuPDF opierają się na powszechnie obowiązujących przepisach (m.in. ustawa o VAT, Konwencja CMR z 1956 r., Kodeks cywilny, obwieszczenia ZUS i MF na 2026 r.) oraz praktycznych wzorach stosowanych przez firmy. Treści mają charakter edukacyjny i pomocniczy - nie zastępują indywidualnej porady prawnej ani podatkowej. Jeśli zauważysz błąd lub chcesz zaproponować temat kolejnego artykułu, napisz do nas."
                : "CalcuPDF guides reference current legislation (Polish VAT Act, 1956 Geneva CMR Convention, Civil Code, 2026 ZUS/MF announcements) and practical business workflows. Content is strictly educational and does not constitute formal legal or tax advice. Report updates or suggest new topics anytime."}
            </p>
          </div>

          <Link
            href={routes.contact}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-[#1F4E4A]/25 bg-white px-4 py-2 text-xs font-bold text-[#1F4E4A] hover:border-[#1F4E4A] hover:bg-[#FAF8F4] transition-colors whitespace-nowrap"
          >
            <span>{pl ? "Kontakt z redakcją" : "Contact editorial team"}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
