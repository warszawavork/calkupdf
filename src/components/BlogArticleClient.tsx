"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Globe2,
  Info,
  Scale,
} from "lucide-react";
import { AdSlot } from "@/components/AdSlot";
import { BlogArticleEnhancements } from "@/components/BlogArticleEnhancements";
import { BlogMiniWidgets } from "@/components/BlogMiniWidgets";
import type {
  BlogArticle,
  BlogArticleCover,
  BlogCategoryMeta,
} from "@/data/blogArticles";
import type { Lang } from "@/lib/i18n";
import { useSiteLang } from "@/lib/useSiteLang";

const SECONDARY_TOOL_EN_LABELS: Record<string, string> = {
  "/kalkulator-marzy-vat": "Margin & VAT Calculator",
  "/kalkulator-transportu": "TSL Freight Cost Calculator",
  "/generator-ofert": "A4 Commercial Offer Generator",
  "/kalkulator-paneli": "Flooring & Laminate Calculator",
  "/kalkulator-spalania": "Fuel & EV Consumption Logbook",
  "/kalkulator-wynagrodzen": "Poland 2026 Salary Calculator (Gross → Net)",
  "/generator-faktur": "VAT & VAT-Exempt Invoice Generator",
  "/kalkulator-plytek": "3D Tile Calculator",
  "/dokumenty/protokol-zdawczo-odbiorczy-mieszkania": "Flat Handover Protocol",
  "/dokumenty": "All Document Templates",
  "/blog/ksef-fa3-faktura-vat-obowiazkowe-pola-2026": "Guide: KSeF FA(3) 2026",
  "/umowa-kupna-sprzedazy-samochodu": "Vehicle Sale Contract PDF",
  "/dokumenty/umowa-najmu-mieszkania": "Residential Lease Agreement 2026",
};

function formatDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat(lang === "pl" ? "pl-PL" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export interface RelatedBlogItem {
  article: BlogArticle;
  meta: BlogCategoryMeta;
  cover: BlogArticleCover;
}

interface BlogArticleClientProps {
  article: BlogArticle;
  meta: BlogCategoryMeta;
  cover: BlogArticleCover;
  related: RelatedBlogItem[];
}

export function BlogArticleClient({
  article,
  meta,
  cover,
  related,
}: BlogArticleClientProps) {
  const lang = useSiteLang();
  const pl = lang === "pl";

  const takeaways =
    !pl && article.keyTakeawaysEn && article.keyTakeawaysEn.length > 0
      ? article.keyTakeawaysEn
      : article.keyTakeaways;

  const secondaryEnLabel = article.secondaryTool
    ? SECONDARY_TOOL_EN_LABELS[article.secondaryTool.href] ||
      article.secondaryTool.labelPl
    : "";

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-8 sm:py-12">
      <nav
        aria-label={pl ? "Ścieżka nawigacji" : "Breadcrumb"}
        className="mb-6 flex flex-wrap items-center justify-between gap-2"
      >
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#4E5866] hover:text-[#A94D0E] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>
            {pl ? "Wróć do wszystkich poradników" : "Back to all guides"}
          </span>
        </Link>
        <span className="text-xs font-medium text-[#626C7A] tabular-nums">
          {pl ? meta.labelPl : meta.labelEn}
        </span>
      </nav>

      <BlogArticleEnhancements />

      <article className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-10 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_18px_38px_-26px_rgba(32,37,43,0.14)]">
        {/* Article Meta Header */}
        <header className="border-b border-[#20252B]/10 pb-6">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className={`font-bold ${meta.accentText}`}>
              {pl ? meta.labelPl : meta.labelEn}
            </span>
            <span aria-hidden="true" className="text-[#20252B]/25">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-[#626C7A] tabular-nums">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {pl ? "Aktualizacja:" : "Updated:"}{" "}
              {formatDate(article.updatedAt, lang)}
            </span>
            <span aria-hidden="true" className="text-[#20252B]/25">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-[#626C7A] tabular-nums">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {article.readMinutes}{" "}
              {pl ? "min czytania" : "min read"}
            </span>
            <span aria-hidden="true" className="text-[#20252B]/25">
              ·
            </span>
            <span className="font-semibold text-[#20252B]">
              {pl ? article.author : "CalcuPDF Editorial"}
            </span>
          </div>

          <h1 className="mt-3 text-balance text-2xl sm:text-4xl font-extrabold tracking-[-0.025em] text-[#20252B] leading-[1.14]">
            {pl ? article.titlePl : article.titleEn}
          </h1>
          <p className="mt-3 max-w-[68ch] text-sm sm:text-base text-[#4E5866] leading-relaxed">
            {pl ? article.excerptPl : article.excerptEn}
          </p>
        </header>

        {/* Honest English reference note for Polish statutory reference body */}
        {!pl && (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/45 p-4 text-xs leading-relaxed text-[#1F4E4A]">
            <Globe2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              <strong className="font-bold">Polish Statutory Reference Note:</strong>{" "}
              This deep-dive guide documents Polish VAT, ZUS, KSeF FA(3), or Civil
              Code rules. Summary highlights, interactive mini-calculators, and the
              linked document generators below operate in English, while the detailed
              legal walkthrough sections are preserved in original Polish terminology
              for statutory accuracy.
            </p>
          </div>
        )}

        {/* Editorial Cover Photography */}
        <figure className="mt-6 overflow-hidden rounded-2xl border border-[#20252B]/10 bg-[#20252B]">
          <div className="relative aspect-[16/9] sm:aspect-[21/10] w-full">
            <Image
              src={cover.src}
              alt={pl ? cover.altPl : cover.altEn}
              fill
              priority
              sizes="(max-width: 896px) 100vw, 820px"
              className="object-cover"
            />
          </div>
          <figcaption className="border-t border-[#20252B]/10 bg-[#FAF8F4] px-4 py-2 text-[11px] font-medium text-[#626C7A]">
            {pl ? cover.captionPl : cover.captionEn}
          </figcaption>
        </figure>

        {/* Key Takeaways Summary Box */}
        <section
          aria-label={pl ? "Najważniejsze wnioski" : "Key takeaways"}
          className="mt-6 rounded-2xl border border-[#E98636]/35 bg-[#FDF1E5]/70 p-5"
        >
          <div className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.1em] text-[#A94D0E]">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>
              {pl ? "Najważniejsze wnioski w skrócie" : "Key takeaways at a glance"}
            </span>
          </div>
          <ul className="space-y-2 text-xs sm:text-sm text-[#20252B] leading-relaxed max-w-[68ch]">
            {takeaways.map((point) => (
              <li key={point} className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Contextual Interactive Mini-Widget */}
        <BlogMiniWidgets slug={article.slug} category={article.category} />

        {/* Body Sections (Polish statutory reference prose with clean editorial measure) */}
        <div className="prose-sections mt-8 space-y-8 text-sm sm:text-[15px] text-[#353C45] leading-[1.72]">
          {article.sections.map((section) => (
            <section key={section.heading} className="space-y-3.5">
              <h2
                data-toc-section="true"
                className="text-lg sm:text-xl font-extrabold tracking-tight text-[#20252B]"
              >
                {section.heading}
              </h2>
              {section.paragraphs.map((p) => (
                <p key={p} className="max-w-[68ch]">
                  {p}
                </p>
              ))}
              {section.bullets && (
                <ul className="max-w-[68ch] space-y-2 pl-1">
                  {section.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E98636]"
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
              {section.table && (
                <div className="mt-4 overflow-x-auto rounded-2xl border border-[#20252B]/12">
                  <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:text-[13px]">
                    <thead className="bg-[#FAF8F4] text-[#20252B]">
                      <tr>
                        {section.table.headers.map((h) => (
                          <th
                            key={h}
                            className="border-b border-[#20252B]/12 px-4 py-3 font-extrabold"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#20252B]/8 bg-white">
                      {section.table.rows.map((row, idx) => (
                        <tr key={idx}>
                          {row.map((cell, ci) => (
                            <td
                              key={ci}
                              className={`px-4 py-3 align-top ${
                                ci === 0
                                  ? "font-bold text-[#20252B]"
                                  : "text-[#4E5866]"
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {section.callout && (
                <div className="max-w-[68ch] rounded-2xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/45 p-4 text-xs sm:text-[13px] text-[#20252B] leading-relaxed">
                  <div className="mb-1 flex items-center gap-1.5 font-extrabold text-[#1F4E4A]">
                    <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{section.callout.title}</span>
                  </div>
                  <p className="text-[#353C45]">{section.callout.body}</p>
                </div>
              )}
            </section>
          ))}
        </div>

        {/* Related Interactive Tool Banner (Studio Graphite Surface) */}
        <div className="mt-10 rounded-3xl border border-[#20252B]/14 bg-[#20252B] p-6 sm:p-7 text-white shadow-[0_18px_36px_-22px_rgba(32,37,43,0.45)]">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E98636]/40 bg-[#FAF8F4]">
                <Image
                  src="/icon-96.png"
                  alt="CalcuPDF"
                  width={48}
                  height={48}
                  unoptimized
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F5B076]">
                  {pl
                    ? "Zastosuj w praktyce · Eksport A4 PDF i JPG"
                    : "Apply in practice · A4 PDF & JPG export"}
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                  {pl ? article.relatedTool.labelPl : article.relatedTool.labelEn}
                </h2>
                <p className="max-w-xl text-xs sm:text-[13.5px] text-white/78 leading-relaxed">
                  {pl ? article.relatedTool.descPl : article.relatedTool.descEn}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-2.5 shrink-0">
              <Link
                href={article.relatedTool.href}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#E98636] px-5 py-2.5 text-xs font-extrabold text-[#20252B] hover:bg-[#DF7928] transition-colors whitespace-nowrap"
              >
                <span>{pl ? "Otwórz narzędzie" : "Open tool"}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              {article.secondaryTool && (
                <Link
                  href={article.secondaryTool.href}
                  className="text-[11px] font-semibold text-[#FAD6B3] underline decoration-[#FAD6B3]/45 underline-offset-2 hover:text-white"
                >
                  {pl
                    ? `Zobacz też: ${article.secondaryTool.labelPl}`
                    : `Also try: ${secondaryEnLabel}`}
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Sources & Legal Disclaimer */}
        <footer className="mt-8 border-t border-[#20252B]/10 pt-6 space-y-4 text-xs text-[#626C7A]">
          {article.sources && article.sources.length > 0 && (
            <div>
              <div className="mb-1.5 font-extrabold text-[#20252B]">
                {pl
                  ? "Źródła i podstawy prawne:"
                  : "Statutory & reference sources:"}
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[#4E5866]">
                {article.sources.map((src) => (
                  <li key={src}>{src}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex items-start gap-2.5 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5 leading-relaxed">
            <Scale
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4E4A]"
              aria-hidden="true"
            />
            <span>
              <strong className="text-[#20252B]">
                {pl ? "Nota prawna:" : "Legal Notice:"}
              </strong>{" "}
              {pl
                ? "niniejszy artykuł ma wyłącznie charakter edukacyjny i informacyjny. Nie stanowi porady prawnej, podatkowej ani księgowej. W sprawach indywidualnych skonsultuj się z doradcą podatkowym, księgowym lub radcą prawnym."
                : "This guide is provided strictly for educational and reference purposes and does not constitute formal legal, tax, or accounting advice. Consult a qualified accountant or legal counsel before official filings."}
            </span>
          </div>
        </footer>
      </article>

      {/* AdSense Slot with generous clearance below article */}
      <div className="my-10">
        <AdSlot variant="leaderboard" slotId="blog-article-bottom" />
      </div>

      {/* Related Articles */}
      <section aria-label={pl ? "Polecane poradniki" : "Recommended guides"} className="mt-8">
        <h2 className="mb-4 text-lg font-extrabold tracking-tight text-[#20252B]">
          {pl ? "Przeczytaj również" : "Related guides"}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {related.map(({ article: r, meta: rm, cover: rCover }) => (
            <Link
              key={r.slug}
              href={`/blog/${r.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#20252B]/10 bg-white shadow-[0_1px_2px_rgba(32,37,43,0.03)] transition-all hover:-translate-y-0.5 hover:border-[#E98636] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#20252B]">
                <Image
                  src={rCover.src}
                  alt={pl ? rCover.altPl : rCover.altEn}
                  fill
                  sizes="(max-width: 640px) 100vw, 33vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className={`text-[11px] font-bold ${rm.accentText}`}>
                    {pl ? rm.labelPl : rm.labelEn}
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-[#20252B] leading-snug group-hover:text-[#A94D0E] transition-colors">
                    {pl ? r.titlePl : r.titleEn}
                  </h3>
                </div>
                <div className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#20252B] group-hover:text-[#A94D0E]">
                  <span>{pl ? "Czytaj" : "Read guide"}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
