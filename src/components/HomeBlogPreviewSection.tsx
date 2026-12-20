"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Calendar, Clock } from "lucide-react";
import { BLOG_ARTICLES, getCategoryMeta } from "@/data/blogArticles";
import { Lang } from "@/lib/i18n";

interface HomeBlogPreviewSectionProps {
  lang: Lang;
}

function formatDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat(lang === "pl" ? "pl-PL" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * Editorial Blog & Guides showcase on the homepage.
 * Highlights original, practical guides right on / so visitors and search/AdSense
 * reviewers immediately see high-value editorial depth beyond tools alone.
 */
export function HomeBlogPreviewSection({ lang }: HomeBlogPreviewSectionProps) {
  const pl = lang === "pl";
  const featured = BLOG_ARTICLES.filter((a) => a.featured).slice(0, 3);

  return (
    <section
      id="blog-poradniki"
      className="mt-10 sm:mt-12 scroll-mt-32 sm:scroll-mt-24 card-3d rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-white/[0.07] pb-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 dark:bg-[#DFA44C]/15 dark:border dark:border-[#DFA44C]/30 text-amber-400 dark:text-[#E4AB52]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="text-xs font-bold text-amber-700 dark:text-[#E4AB52] tabular-nums">
                05.
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
                {pl ? "Blog, Poradniki i Aktualizacje" : "Blog, Guides & Updates"}
              </h2>
              <span className="text-xs font-semibold text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                · {pl ? `${BLOG_ARTICLES.length} autorskich artykułów` : `${BLOG_ARTICLES.length} original guides`}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#A7B1C2]">
              {pl
                ? "Praktyczne opracowania dotyczące KSeF FA(3), listu CMR, umów, podatku PCC-3, marży i wycen materiałów."
                : "Practical guides on KSeF FA(3), CMR freight notes, contracts, pricing margin, and construction estimates."}
            </p>
          </div>
        </div>

        <Link
          href="/blog"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-white/12 bg-slate-50 dark:bg-[#141923] px-4 py-2 text-xs font-bold text-slate-900 dark:text-[#E8ECF2] transition-colors hover:border-amber-400 dark:hover:border-[#DFA44C]/55 hover:bg-amber-50/70 dark:hover:bg-[#1B2230] whitespace-nowrap shrink-0"
        >
          <span>{pl ? "Wszystkie poradniki" : "Browse all guides"}</span>
          <ArrowRight className="h-3.5 w-3.5 text-amber-700 dark:text-[#E4AB52]" />
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {featured.map((article) => {
          const meta = getCategoryMeta(article.category);
          return (
            <Link
              key={article.slug}
              href={`/blog/${article.slug}`}
              className="group relative overflow-hidden flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/80 dark:hover:border-[#DFA44C]/50 hover:shadow-[0_14px_30px_-20px_rgba(15,23,42,0.16)] dark:hover:bg-[#181E2A]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-amber-500/45 via-amber-400/15 to-transparent opacity-60 transition-opacity duration-200 group-hover:opacity-100 dark:from-[#E4AB52]/75 dark:via-[#DFA44C]/25"
              />
              <div>
                <div className="mb-3 flex items-center justify-between gap-2 text-xs">
                  <span className={`font-bold ${meta.accentText} dark:text-[#DFB36B]`}>
                    {pl ? meta.labelPl : meta.labelEn}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-[#8E98A8] tabular-nums">
                    <Clock className="h-3.5 w-3.5" />
                    {article.readMinutes} min
                  </span>
                </div>
                <h3 className="text-[15px] sm:text-base font-bold text-slate-950 dark:text-[#F4F5F7] leading-snug group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB] transition-colors">
                  {pl ? article.titlePl : article.titleEn}
                </h3>
                <p className="mt-2 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                  {pl ? article.excerptPl : article.excerptEn}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.07] pt-3 text-xs">
                <span className="inline-flex items-center gap-1 text-slate-400 dark:text-[#7E899B] tabular-nums">
                  <Calendar className="h-3 w-3" />
                  {formatDate(article.updatedAt, lang)}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-[#E8ECF2] group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB]">
                  {pl ? "Czytaj" : "Read"}
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 dark:text-[#7E899B] transition-transform group-hover:translate-x-1 group-hover:text-amber-700 dark:group-hover:text-[#E4AB52]" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
