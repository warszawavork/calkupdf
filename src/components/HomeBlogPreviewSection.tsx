"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BookOpen, Calendar, Clock } from "lucide-react";
import {
  BLOG_ARTICLES,
  getBlogArticleCover,
  getCategoryMeta,
} from "@/data/blogArticles";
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
 * Displays bespoke 16:9 cover photography and original practical guides right on /.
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
                ·{" "}
                {pl
                  ? `${BLOG_ARTICLES.length} autorskich artykułów`
                  : `${BLOG_ARTICLES.length} original guides`}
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

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
        {featured.map((article) => {
          const meta = getCategoryMeta(article.category);
          const cover = getBlogArticleCover(article.slug, article.category);
          return (
            <Link
              key={article.slug}
              href={`/blog/${article.slug}`}
              className="group relative overflow-hidden flex flex-col rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/80 dark:hover:border-[#DFA44C]/50 hover:shadow-[0_16px_32px_-20px_rgba(15,23,42,0.18)] dark:hover:bg-[#181E2A]"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
                <Image
                  src={cover.src}
                  alt={pl ? cover.altPl : cover.altEn}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent"
                />
                <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between text-[11px] font-bold text-white/95">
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
                  <h3 className="text-[15px] sm:text-base font-bold text-slate-950 dark:text-[#F4F5F7] leading-snug group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB] transition-colors">
                    {pl ? article.titlePl : article.titleEn}
                  </h3>
                  <p className="mt-2 text-[13px] text-slate-600 dark:text-[#A7B1C2] leading-relaxed line-clamp-3">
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
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
