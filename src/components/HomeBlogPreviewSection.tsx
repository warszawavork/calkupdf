"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Calendar, Clock } from "lucide-react";
import type { HomeBlogPreviewPayload } from "@/lib/homeBlogPreview";
import { BlogCoverImage } from "@/components/BlogCoverImage";
import { Lang } from "@/lib/i18n";

interface HomeBlogPreviewSectionProps {
  lang: Lang;
  preview: HomeBlogPreviewPayload;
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

function formatPolishArticlesLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (count === 1) return "1 autorski artykuł";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} autorskie artykuły`;
  }
  return `${count} autorskich artykułów`;
}

/**
 * Editorial Blog & Guides showcase on the homepage.
 * Displays bespoke 16:9 WebP cover photography and original practical guides right on /.
 */
export function HomeBlogPreviewSection({ lang, preview }: HomeBlogPreviewSectionProps) {
  const pl = lang === "pl";
  const featured = preview.featured;
  const totalCount = preview.totalCount;

  return (
    <section
      id="blog-poradniki"
      className="mt-10 sm:mt-12 scroll-mt-32 sm:scroll-mt-24 rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-8 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#20252B]/8 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="text-xs font-bold text-[#A94D0E] tabular-nums">
                06.
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#20252B]">
                {pl ? "Blog, Poradniki i Aktualizacje" : "Blog, Guides & Updates"}
              </h2>
              <span className="text-xs font-semibold text-[#6B7482] tabular-nums">
                ·{" "}
                {pl
                  ? formatPolishArticlesLabel(totalCount)
                  : `${totalCount} original guides`}
              </span>
            </div>
            <p className="mt-1 text-sm text-[#4E5866]">
              {pl
                ? "Praktyczne opracowania dotyczące KSeF FA(3), listu CMR, umów, podatku PCC-3, marży i wycen materiałów."
                : "Practical guides on KSeF FA(3), CMR freight notes, contracts, pricing margin, and construction estimates."}
            </p>
          </div>
        </div>

        <Link
          href="/blog"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-4 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-white whitespace-nowrap shrink-0"
        >
          <span>{pl ? "Wszystkie poradniki" : "Browse all guides"}</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#A94D0E]" />
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
        {featured.map((article) => (
            <Link
              key={article.slug}
              href={`/blog/${article.slug}`}
              className="group relative overflow-hidden flex flex-col rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/55 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E98636] hover:bg-white hover:shadow-[0_16px_32px_-22px_rgba(32,37,43,0.18)] motion-reduce:hover:translate-y-0 motion-reduce:transition-none"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#20252B]">
                <BlogCoverImage
                  src={article.coverSrc}
                  alt={pl ? article.coverAltPl : article.coverAltEn}
                  fallbackLabel={pl ? article.categoryLabelPl : article.categoryLabelEn}
                  className="transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:group-hover:scale-100 motion-reduce:transition-none"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#20252B]/70 via-transparent to-transparent"
                />
                <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between text-[11px] font-bold text-white/95">
                  <span className="truncate drop-shadow-sm">
                    {pl ? article.categoryLabelPl : article.categoryLabelEn}
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-[#F5D6B8] drop-shadow-sm">
                    <Clock className="h-3 w-3" />
                    {article.readMinutes} min
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <h3 className="text-[15px] sm:text-base font-bold text-[#20252B] leading-snug group-hover:text-[#A94D0E] transition-colors">
                    {pl ? article.titlePl : article.titleEn}
                  </h3>
                  <p className="mt-2 text-[13px] text-[#4E5866] leading-relaxed line-clamp-3">
                    {pl ? article.excerptPl : article.excerptEn}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#20252B]/8 pt-3 text-xs">
                  <span className="inline-flex items-center gap-1 text-[#6B7482] tabular-nums">
                    <Calendar className="h-3 w-3" />
                    {formatDate(article.updatedAt, lang)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                    {pl ? "Czytaj" : "Read"}
                    <ArrowRight className="h-3.5 w-3.5 text-[#6B7482] transition-transform group-hover:translate-x-1 group-hover:text-[#A94D0E]" />
                  </span>
                </div>
              </div>
            </Link>
        ))}
      </div>
    </section>
  );
}
