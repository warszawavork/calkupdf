"use client";

import React, { useEffect, useState } from "react";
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
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

function formatPolishDate(iso: string, lang: Lang): string {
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
  const [lang, setLang] = useState<Lang>("pl");
  const [activeCategory, setActiveCategory] = useState<BlogCategory | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "pl") setLang(saved);
      } catch {
        /* ignore */
      }
    };
    const t = window.setTimeout(sync, 0);
    window.addEventListener("calcupdf-lang-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("calcupdf-lang-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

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
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-8 sm:py-14">
      {/* Editorial Header */}
      <div className="rounded-3xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-10 card-3d">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-[#E4AB52]">
              <BookOpen className="h-3.5 w-3.5" />
              {pl
                ? "Blog · Poradniki i Aktualizacje 2026"
                : "Blog · 2026 Guides & Updates"}
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2] leading-[1.1]">
              {pl
                ? "Praktyczna baza wiedzy o dokumentach A4, podatkach i wycenach"
                : "Practical Guides on A4 Documents, Taxes & Business Pricing"}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
              {pl
                ? "Rzetelne poradniki, zestawienia prawne i przykłady obliczeń opracowane przez zespół CalcuPDF — od faktur VAT i KSeF FA(3), przez międzynarodowy list CMR, po kalkulacje materiałów i stawek B2B."
                : "Original guides, checklists, and worked examples prepared by the CalcuPDF editorial team — covering Polish VAT & KSeF FA(3), CMR freight notes, material waste factors, and B2B pricing."}
            </p>
          </div>

          <div className="shrink-0 text-xs text-slate-500 dark:text-[#9CA6B8] space-y-1">
            <div className="font-bold text-slate-900 dark:text-[#F4F5F7] tabular-nums">
              {pl
                ? `${BLOG_ARTICLES.length} opracowanych poradników`
                : `${BLOG_ARTICLES.length} detailed guides`}
            </div>
            <div>
              {pl
                ? "Stan prawny: 2026 · Aktualizacje na bieżąco"
                : "Legal baseline: 2026 · Regularly updated"}
            </div>
          </div>
        </div>

        {/* Clean Category Filter + Search Row */}
        <div className="mt-7 flex flex-col gap-4 border-t border-slate-100 dark:border-white/[0.08] pt-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label={pl ? "Filtr kategorii" : "Category filter"}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === "all"}
              onClick={() => setActiveCategory("all")}
              className={`min-h-[36px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeCategory === "all"
                  ? "border-slate-950 bg-slate-950 text-white dark:border-[#E4AB52] dark:bg-[#E4AB52] dark:text-slate-950"
                  : "border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#141923] text-slate-700 dark:text-[#C5CCD8] hover:border-slate-400 dark:hover:border-white/25"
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
                  className={`min-h-[36px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "border-slate-950 bg-slate-950 text-white dark:border-[#E4AB52] dark:bg-[#E4AB52] dark:text-slate-950"
                      : "border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] text-slate-700 dark:text-[#C5CCD8] hover:border-slate-400 dark:hover:border-white/25 hover:bg-slate-50"
                  }`}
                >
                  {pl ? cat.labelPl : cat.labelEn} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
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
              className="min-h-[40px] w-full rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-[#141923] pl-9 pr-8 text-xs text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#7E899B] focus:border-amber-400 focus:bg-white dark:focus:bg-[#181E2A]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label={pl ? "Wyczyść wyszukiwanie" : "Clear search"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Featured Editorial Lead Story */}
      {heroArticle && (() => {
        const heroMeta = getCategoryMeta(heroArticle.category);
        const heroCover = getBlogArticleCover(heroArticle.slug, heroArticle.category);
        return (
          <Link
            href={`/blog/${heroArticle.slug}`}
            className="group mt-8 grid grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] shadow-[0_18px_45px_-30px_rgba(15,23,42,0.22)] transition-all duration-300 hover:border-amber-400/80 dark:hover:border-[#DFA44C]/55 lg:grid-cols-12"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900 lg:col-span-6 lg:aspect-auto lg:min-h-[340px]">
              <Image
                src={heroCover.src}
                alt={pl ? heroCover.altPl : heroCover.altEn}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/10 to-transparent"
              />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em] text-amber-200">
                <span>{pl ? "Temat numeru · Wyróżniony" : "Featured Lead Guide"}</span>
                <span className="inline-flex items-center gap-1 text-white/90 tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  {heroArticle.readMinutes} min
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className={`font-bold ${heroMeta.accentText} dark:text-[#E4AB52]`}>
                    {pl ? heroMeta.labelPl : heroMeta.labelEn}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatPolishDate(heroArticle.updatedAt, lang)}
                  </span>
                </div>

                <h2 className="mt-3 text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2] leading-[1.18] group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB] transition-colors">
                  {pl ? heroArticle.titlePl : heroArticle.titleEn}
                </h2>
                <p className="mt-3 text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                  {pl ? heroArticle.excerptPl : heroArticle.excerptEn}
                </p>

                {heroArticle.keyTakeaways.length > 0 && (
                  <ul className="mt-5 space-y-1.5 border-t border-slate-100 dark:border-white/[0.08] pt-4 text-xs text-slate-700 dark:text-[#C5CCD8]">
                    {heroArticle.keyTakeaways.slice(0, 2).map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-[#E4AB52]" />
                        <span className="line-clamp-2">{point}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.08] pt-4">
                <span className="text-xs font-semibold text-slate-500 dark:text-[#9CA6B8]">
                  {heroArticle.author}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-950 dark:text-[#F5DCAB] group-hover:text-amber-800">
                  {pl ? "Przeczytaj cały poradnik" : "Read full guide"}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </div>
          </Link>
        );
      })()}

      {/* Articles Visual Grid */}
      {gridArticles.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {gridArticles.map((article) => {
            const meta = getCategoryMeta(article.category);
            const cover = getBlogArticleCover(article.slug, article.category);
            return (
              <Link
                key={article.slug}
                href={`/blog/${article.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/80 dark:hover:border-[#DFA44C]/55 hover:shadow-[0_16px_34px_-22px_rgba(15,23,42,0.22)]"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                  <Image
                    src={cover.src}
                    alt={pl ? cover.altPl : cover.altEn}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent"
                  />
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-[11px] font-bold text-white/95">
                    <span className="truncate drop-shadow-sm">
                      {pl ? meta.labelPl : meta.labelEn}
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-amber-200 drop-shadow-sm">
                      <Clock className="h-3 w-3" />
                      {article.readMinutes} min
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h2 className="text-[17px] font-extrabold tracking-tight text-slate-950 dark:text-[#F4F5F7] leading-snug group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB] transition-colors">
                      {pl ? article.titlePl : article.titleEn}
                    </h2>
                    <p className="mt-2 text-xs sm:text-[13px] text-slate-600 dark:text-[#A7B1C2] leading-relaxed line-clamp-3">
                      {pl ? article.excerptPl : article.excerptEn}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-400 dark:text-[#7E899B] tabular-nums">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatPolishDate(article.updatedAt, lang)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-slate-900 dark:text-[#E8ECF2] group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB]">
                      {pl ? "Czytaj poradnik" : "Read guide"}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-10 text-center">
          <p className="text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
            {pl
              ? "Nie znaleziono poradników dla tego zapytania."
              : "No guides matched your filter."}
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory("all");
              setSearchQuery("");
            }}
            className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-950 dark:bg-[#E4AB52] px-4 py-2 text-xs font-bold text-white dark:text-slate-950 cursor-pointer"
          >
            {pl ? "Pokaż wszystkie poradniki" : "Show all guides"}
          </button>
        </div>
      )}

      {/* Editorial Standards & Legal Transparency Card */}
      <section className="mt-10 rounded-3xl border border-emerald-200/70 dark:border-emerald-500/20 bg-gradient-to-b from-emerald-50/40 to-white dark:from-emerald-950/20 dark:to-[#10141B] p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              {pl
                ? "Zasady redakcyjne i aktualizacja treści"
                : "Editorial Standards & Content Updates"}
            </div>
            <h2 className="text-lg font-extrabold text-slate-950 dark:text-[#F6F5F2]">
              {pl
                ? "Jak powstają poradniki i narzędzia CalcuPDF?"
                : "How CalcuPDF guides and tools are maintained"}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
              {pl
                ? "Artykuły na blogu CalcuPDF opierają się na powszechnie obowiązujących przepisach (m.in. ustawa o VAT, Konwencja CMR z 1956 r., Kodeks cywilny, obwieszczenia ZUS i MF na 2026 r.) oraz praktycznych wzorach stosowanych przez firmy. Treści mają charakter edukacyjny i pomocniczy — nie zastępują indywidualnej porady prawnej ani podatkowej. Jeśli zauważysz błąd lub chcesz zaproponować temat kolejnego artykułu, napisz do nas."
                : "CalcuPDF guides reference current legislation (Polish VAT Act, 1956 Geneva CMR Convention, Civil Code, 2026 ZUS/MF announcements) and real business workflows. Content is strictly educational and does not constitute formal legal or tax advice. Report updates or suggest new topics anytime."}
            </p>
          </div>

          <Link
            href="/kontakt"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-500/35 bg-white dark:bg-[#141923] px-4 py-2 text-xs font-bold text-emerald-900 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors whitespace-nowrap"
          >
            {pl ? "Kontakt z redakcją" : "Contact editorial team"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
