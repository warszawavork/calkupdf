"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Calendar, Clock, Search, ShieldCheck } from "lucide-react";
import {
  BLOG_ARTICLES,
  BLOG_CATEGORIES,
  BlogCategory,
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

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-8 sm:py-14">
      {/* Editorial Header */}
      <div className="rounded-3xl border border-slate-200/85 bg-white p-6 sm:p-10 card-3d">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700">
              <BookOpen className="h-3.5 w-3.5" />
              {pl
                ? "Blog · Poradniki i Aktualizacje"
                : "Blog · Guides & Updates"}
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 leading-[1.1]">
              {pl
                ? "Praktyczna baza wiedzy o dokumentach A4, podatkach i wycenach"
                : "Practical Guides on A4 Documents, Taxes & Business Pricing"}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              {pl
                ? "Rzetelne poradniki, zestawienia prawne i przykłady obliczeń opracowane przez zespół CalcuPDF — od faktur VAT i KSeF FA(3), przez międzynarodowy list CMR, po kalkulacje materiałów i stawek B2B."
                : "Original guides, checklists, and worked examples prepared by the CalcuPDF editorial team — covering Polish VAT & KSeF FA(3), CMR freight notes, material waste factors, and B2B pricing."}
            </p>
          </div>

          <div className="shrink-0 text-xs text-slate-500 space-y-1">
            <div className="font-bold text-slate-900 tabular-nums">
              {pl
                ? `${BLOG_ARTICLES.length} opracowanych poradników`
                : `${BLOG_ARTICLES.length} detailed guides`}
            </div>
            <div>
              {pl
                ? "Ostatnia aktualizacja: grudzień 2026"
                : "Last updated: December 2026"}
            </div>
          </div>
        </div>

        {/* Clean Category Filter */}
        <div
          className="mt-7 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-5"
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
                ? "border-slate-950 bg-slate-950 text-white"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400"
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
                    ? "border-slate-950 bg-slate-950 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                }`}
              >
                {pl ? cat.labelPl : cat.labelEn} ({count})
              </button>
            );
          })}
        </div>

        {/* Live Search Filter */}
        <div className="mt-4 relative max-w-md">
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
            className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-amber-400 focus:bg-white"
          />
        </div>
      </div>

      {/* Articles Grid */}
      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((article) => {
          const meta = getCategoryMeta(article.category);
          return (
            <Link
              key={article.slug}
              href={`/blog/${article.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/80 hover:shadow-[0_14px_30px_-20px_rgba(15,23,42,0.18)]"
            >
              <div>
                <div className="mb-3.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className={`font-bold ${meta.accentText}`}>
                    {pl ? meta.labelPl : meta.labelEn}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-400 tabular-nums">
                    <Clock className="h-3 w-3" />
                    {article.readMinutes} min
                  </span>
                </div>

                <h2 className="text-lg font-extrabold tracking-tight text-slate-950 leading-snug group-hover:text-amber-800 transition-colors">
                  {pl ? article.titlePl : article.titleEn}
                </h2>
                <p className="mt-2.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                  {pl ? article.excerptPl : article.excerptEn}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-400 tabular-nums">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatPolishDate(article.updatedAt, lang)}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-slate-900 group-hover:text-amber-800">
                  {pl ? "Czytaj poradnik" : "Read guide"}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Editorial Standards & Legal Transparency Card */}
      <section className="mt-10 rounded-3xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/40 to-white p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-800">
              <ShieldCheck className="h-4 w-4" />
              {pl
                ? "Zasady redakcyjne i aktualizacja treści"
                : "Editorial Standards & Content Updates"}
            </div>
            <h2 className="text-lg font-extrabold text-slate-950">
              {pl
                ? "Jak powstają poradniki i narzędzia CalcuPDF?"
                : "How CalcuPDF guides and tools are maintained"}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
              {pl
                ? "Artykuły na blogu CalcuPDF opierają się na powszechnie obowiązujących przepisach (m.in. ustawa o VAT, Konwencja CMR z 1956 r., Kodeks cywilny) oraz praktycznych wzorach stosowanych przez firmy. Treści mają charakter edukacyjny i pomocniczy — nie zastępują indywidualnej porady prawnej ani podatkowej. Jeśli zauważysz błąd lub chcesz zaproponować temat kolejnego artykułu, napisz do nas."
                : "CalcuPDF guides reference current legislation (Polish VAT Act, 1956 Geneva CMR Convention, Civil Code) and real business workflows. Content is strictly educational and does not constitute formal legal or tax advice. Report updates or suggest new topics anytime."}
            </p>
          </div>

          <Link
            href="/kontakt"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50 transition-colors whitespace-nowrap"
          >
            {pl ? "Kontakt z redakcją" : "Contact editorial team"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
