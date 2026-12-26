"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Clock,
  Compass,
  HelpCircle,
  Info,
  Lightbulb,
  Wrench,
} from "lucide-react";
import {
  BLOG_ARTICLES,
  BlogArticle,
  getBlogArticleCover,
  getCategoryMeta,
} from "@/data/blogArticles";
import { BlogCoverImage } from "@/components/BlogCoverImage";
import {
  BlogBackToTop,
  BlogReadingProgress,
  BlogShareButton,
  BlogToc,
} from "@/components/BlogArticleEnhancements";
import { BlogMiniWidgets } from "@/components/BlogMiniWidgets";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

function formatDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat(lang === "pl" ? "pl-PL" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function BlogArticleClient({ article }: { article: BlogArticle }) {
  const [lang, setLang] = useState<Lang>("pl");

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
  const meta = getCategoryMeta(article.category);
  const cover = getBlogArticleCover(article.slug, article.category);

  const relatedArticles = useMemo(() => {
    const sameCategory = BLOG_ARTICLES.filter(
      (a) => a.slug !== article.slug && a.category === article.category
    );
    const others = BLOG_ARTICLES.filter(
      (a) => a.slug !== article.slug && a.category !== article.category
    );
    return [...sameCategory, ...others].slice(0, 3);
  }, [article.slug, article.category]);

  const tocItems = useMemo(() => {
    const items = article.sections.map((section, i) => ({
      id: `sekcja-${i + 1}`,
      heading: section.heading,
    }));
    if (article.workedExample) {
      items.push({
        id: "przyklad-praktyczny",
        heading: pl ? "Przykład praktyczny" : "Worked example",
      });
    }
    if (article.commonMistakes && article.commonMistakes.length > 0) {
      items.push({
        id: "najczestsze-bledy",
        heading: pl ? "Najczęstsze błędy" : "Common mistakes",
      });
    }
    if (article.checklist && article.checklist.length > 0) {
      items.push({
        id: "checklista",
        heading: pl ? "Lista kontrolna" : "Action checklist",
      });
    }
    if (article.faq && article.faq.length > 0) {
      items.push({
        id: "faq",
        heading: pl ? "Najczęstsze pytania (FAQ)" : "Frequently Asked Questions",
      });
    }
    return items;
  }, [article, pl]);

  return (
    <>
      <BlogReadingProgress />

      <article className="mx-auto max-w-[1180px] space-y-8">
        {/* BREADCRUMB + BACK LINK */}
        <nav
          aria-label={pl ? "Ścieżka nawigacji" : "Breadcrumb"}
          className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5A626C]"
        >
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-[#20252B] hover:underline">
                {pl ? "Start" : "Home"}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href="/blog" className="hover:text-[#20252B] hover:underline">
                Blog
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className={`font-bold ${meta.accentText}`}>
              {pl ? meta.labelPl : meta.labelEn}
            </li>
          </ol>

          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 font-bold text-[#20252B] transition-colors hover:text-[#A94D0E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pl ? "Wszystkie poradniki" : "All guides"}</span>
          </Link>
        </nav>

        {/* EDITORIAL ARTICLE MASTHEAD */}
        <header className="overflow-hidden rounded-3xl border border-[#20252B]/12 bg-white shadow-[0_18px_44px_-32px_rgba(32,37,43,0.18)]">
          <div className="p-6 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[#5A626C]">
              <span className={`font-extrabold uppercase tracking-[0.1em] ${meta.accentText}`}>
                {pl ? meta.labelPl : meta.labelEn}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {article.readMinutes} {pl ? "min czytania" : "min read"}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {pl ? "Opublikowano:" : "Published:"} {formatDate(article.publishedAt, lang)}
              </span>
              {article.updatedAt !== article.publishedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-[#20252B]">
                    {pl ? "Aktualizacja:" : "Updated:"} {formatDate(article.updatedAt, lang)}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{article.author}</span>
            </div>

            <h1 className="mt-4 max-w-4xl text-balance text-2xl font-extrabold leading-tight tracking-tight text-[#20252B] sm:text-4xl">
              {pl ? article.titlePl : article.titleEn}
            </h1>

            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#4E5866] sm:text-base">
              {pl ? article.excerptPl : article.excerptEn}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#20252B]/10 pt-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={article.relatedTool.href}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#313840]"
                >
                  <span>{pl ? article.relatedTool.labelPl : article.relatedTool.labelEn}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                </Link>
                {article.secondaryTool && (
                  <Link
                    href={article.secondaryTool.href}
                    className="inline-flex min-h-[40px] items-center rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#A94D0E]"
                  >
                    {article.secondaryTool.labelPl}
                  </Link>
                )}
              </div>

              <BlogShareButton title={pl ? article.titlePl : article.titleEn} lang={lang} />
            </div>
          </div>

          <figure className="border-t border-[#20252B]/10 bg-[#20252B]">
            <div className="relative aspect-[16/9] w-full overflow-hidden">
              <BlogCoverImage
                src={cover.src}
                alt={pl ? cover.altPl : cover.altEn}
                priority
                fallbackLabel={pl ? meta.labelPl : meta.labelEn}
              />
            </div>
            <figcaption className="bg-[#FAF8F4] px-6 py-2.5 text-[11.5px] font-medium text-[#5A626C] sm:px-8">
              {pl ? cover.captionPl : cover.captionEn}
            </figcaption>
          </figure>
        </header>

        {/* ASYMMETRIC EDITORIAL LAYOUT: 8-COL READING COLUMN + 4-COL STICKY RAIL */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* MAIN READING COLUMN */}
          <div className="space-y-8 lg:col-span-8">
            {!pl && (
              <div className="flex items-start gap-3 rounded-2xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/50 p-4 text-xs leading-relaxed text-[#1F4E4A]">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  This reference guide covers Polish statutory rules and documentation formats.
                  The summary below is available in English, while detailed statutory clauses and
                  worked examples are written in Polish for legal precision.
                </p>
              </div>
            )}

            {/* KEY TAKEAWAYS */}
            <section
              aria-labelledby="key-takeaways-heading"
              className="rounded-2xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/40 p-5 sm:p-6"
            >
              <h2
                id="key-takeaways-heading"
                className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#1F4E4A]"
              >
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
                <span>{pl ? "Najważniejsze wnioski w skrócie" : "Key Takeaways"}</span>
              </h2>
              <ul className="mt-3.5 space-y-2.5">
                {(pl
                  ? article.keyTakeaways
                  : article.keyTakeawaysEn ?? article.keyTakeaways
                ).map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-[#20252B]"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4E4A]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* MOBILE COLLAPSIBLE TOC */}
            <div className="lg:hidden">
              <BlogToc items={tocItems} lang={lang} collapsible />
            </div>

            {/* ARTICLE CORE SECTIONS */}
            <div className="space-y-8 rounded-3xl border border-[#20252B]/12 bg-white p-6 sm:p-8">
              {article.sections.map((section, idx) => (
                <section
                  key={idx}
                  id={`sekcja-${idx + 1}`}
                  className="scroll-mt-24 space-y-4 border-b border-[#20252B]/8 pb-8 last:border-b-0 last:pb-0"
                >
                  <h2 className="text-xl font-extrabold tracking-tight text-[#20252B] sm:text-2xl">
                    {section.heading}
                  </h2>

                  {section.paragraphs.map((p, pIdx) => (
                    <p
                      key={pIdx}
                      className="max-w-[68ch] text-[15px] leading-[1.75] text-[#2F3640]"
                    >
                      {p}
                    </p>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="space-y-2.5 pt-1">
                      {section.bullets.map((b, bIdx) => (
                        <li
                          key={bIdx}
                          className="flex items-start gap-2.5 text-sm leading-relaxed text-[#2F3640]"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#A94D0E]"
                          />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.table && (
                    <div className="overflow-x-auto rounded-2xl border border-[#20252B]/12">
                      <table className="w-full min-w-[460px] border-collapse text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-[#FAF8F4] text-[#20252B]">
                            {section.table.headers.map((h, hIdx) => (
                              <th
                                key={hIdx}
                                className="border-b border-[#20252B]/12 px-4 py-3 font-extrabold"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#20252B]/8 bg-white text-[#2F3640]">
                          {section.table.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-[#FAF8F4]/60">
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-4 py-3 align-top leading-relaxed ${
                                    cIdx === 0 ? "font-bold text-[#20252B]" : ""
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
                    <aside className="rounded-2xl border border-[#E98636]/40 bg-[#FDF2E7]/75 p-5">
                      <div className="text-xs font-extrabold uppercase tracking-[0.1em] text-[#A94D0E]">
                        {section.callout.title}
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#2F3640]">
                        {section.callout.body}
                      </p>
                    </aside>
                  )}
                </section>
              ))}
            </div>

            {/* WORKED EXAMPLE */}
            {article.workedExample && (
              <section
                id="przyklad-praktyczny"
                aria-labelledby="worked-example-heading"
                className="scroll-mt-24 rounded-3xl border border-[#20252B]/12 bg-white p-6 sm:p-8"
              >
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>{pl ? "Przykład krok po kroku" : "Worked Example"}</span>
                </div>
                <h2
                  id="worked-example-heading"
                  className="mt-2 text-xl font-extrabold tracking-tight text-[#20252B]"
                >
                  {article.workedExample.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#4E5866]">
                  {article.workedExample.scenario}
                </p>

                <ol className="mt-5 space-y-3">
                  {article.workedExample.steps.map((step, sIdx) => (
                    <li
                      key={sIdx}
                      className="flex items-start gap-3 rounded-2xl border border-[#20252B]/8 bg-[#FAF8F4] p-4 text-sm leading-relaxed text-[#20252B]"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#20252B] text-xs font-extrabold text-[#E98636] tabular-nums">
                        {sIdx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>

                <div className="mt-5 rounded-2xl border border-[#1F4E4A]/25 bg-[#DCE8E6]/45 p-4 text-sm leading-relaxed text-[#20252B]">
                  <span className="font-extrabold text-[#1F4E4A]">
                    {pl ? "Wniosek praktyczny: " : "Practical result: "}
                  </span>
                  {article.workedExample.result}
                </div>
              </section>
            )}

            {/* COMMON MISTAKES + CHECKLIST */}
            {((article.commonMistakes && article.commonMistakes.length > 0) ||
              (article.checklist && article.checklist.length > 0)) && (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {article.commonMistakes && article.commonMistakes.length > 0 && (
                  <section
                    id="najczestsze-bledy"
                    aria-labelledby="common-mistakes-heading"
                    className="scroll-mt-24 rounded-3xl border border-[#A94D0E]/25 bg-[#FDF2E7]/60 p-6"
                  >
                    <h2
                      id="common-mistakes-heading"
                      className="flex items-center gap-2 text-sm font-extrabold text-[#20252B]"
                    >
                      <AlertTriangle
                        className="h-4 w-4 shrink-0 text-[#A94D0E]"
                        aria-hidden="true"
                      />
                      <span>{pl ? "Najczęstsze błędy w praktyce" : "Common Pitfalls"}</span>
                    </h2>
                    <ul className="mt-4 space-y-3">
                      {article.commonMistakes.map((mistake, mIdx) => (
                        <li
                          key={mIdx}
                          className="flex items-start gap-2.5 text-xs leading-relaxed text-[#2F3640] sm:text-[13px]"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#A94D0E]"
                          />
                          <span>{mistake}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {article.checklist && article.checklist.length > 0 && (
                  <section
                    id="checklista"
                    aria-labelledby="checklist-heading"
                    className="scroll-mt-24 rounded-3xl border border-[#1F4E4A]/25 bg-[#DCE8E6]/40 p-6"
                  >
                    <h2
                      id="checklist-heading"
                      className="flex items-center gap-2 text-sm font-extrabold text-[#20252B]"
                    >
                      <CheckSquare
                        className="h-4 w-4 shrink-0 text-[#1F4E4A]"
                        aria-hidden="true"
                      />
                      <span>{pl ? "Lista kontrolna przed wysłaniem" : "Action Checklist"}</span>
                    </h2>
                    <ul className="mt-4 space-y-3">
                      {article.checklist.map((item, cIdx) => (
                        <li
                          key={cIdx}
                          className="flex items-start gap-2.5 text-xs leading-relaxed text-[#20252B] sm:text-[13px]"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4E4A]"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}

            {/* INTERACTIVE MINI-WIDGETS */}
            <BlogMiniWidgets slug={article.slug} category={article.category} />

            {/* TAILORED ARTICLE FAQ */}
            {article.faq && article.faq.length > 0 && (
              <section
                id="faq"
                aria-labelledby="article-faq-heading"
                className="scroll-mt-24 rounded-3xl border border-[#20252B]/12 bg-white p-6 sm:p-8"
              >
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#1F4E4A]">
                  <HelpCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{pl ? "Pytania i odpowiedzi" : "Questions & Answers"}</span>
                </div>
                <h2
                  id="article-faq-heading"
                  className="mt-1.5 text-xl font-extrabold tracking-tight text-[#20252B]"
                >
                  {pl ? "Najczęstsze pytania (FAQ)" : "Frequently Asked Questions"}
                </h2>
                <div className="mt-5 divide-y divide-[#20252B]/10">
                  {article.faq.map((item, fIdx) => (
                    <details
                      key={fIdx}
                      open={fIdx === 0}
                      className="group py-4 first:pt-0 last:pb-0"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold text-[#20252B] transition-colors hover:text-[#A94D0E]">
                        <span>{item.q}</span>
                        <ChevronDown
                          className="h-4 w-4 shrink-0 text-[#5A626C] transition-transform group-open:rotate-180 motion-reduce:transition-none"
                          aria-hidden="true"
                        />
                      </summary>
                      <p className="mt-2.5 max-w-[66ch] text-sm leading-relaxed text-[#4E5866]">
                        {item.a}
                      </p>
                    </details>
                  ))}
                </div>
              </section>
            )}

            {/* PRIMARY TOOL CTA BLOCK */}
            <section
              aria-labelledby="article-cta-heading"
              className="rounded-3xl border border-[#20252B] bg-[#20252B] p-6 text-white sm:p-8"
            >
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-[#F5D6B8]">
                <Wrench className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                <span>{pl ? "Przydatne narzędzia CalcuPDF" : "Useful CalcuPDF Tools"}</span>
              </div>
              <h2
                id="article-cta-heading"
                className="mt-2 text-xl font-extrabold tracking-tight text-white sm:text-2xl"
              >
                {pl ? article.relatedTool.labelPl : article.relatedTool.labelEn}
              </h2>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#D7DCE2]">
                {article.whenToUseTool ??
                  (pl ? article.relatedTool.descPl : article.relatedTool.descEn)}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  href={article.relatedTool.href}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#E98636] px-5 py-2.5 text-xs font-extrabold text-[#20252B] transition-colors hover:bg-[#DC7524]"
                >
                  <span>{pl ? article.relatedTool.labelPl : article.relatedTool.labelEn}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                {article.secondaryTool && (
                  <Link
                    href={article.secondaryTool.href}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-white/20"
                  >
                    <span>{article.secondaryTool.labelPl}</span>
                  </Link>
                )}
              </div>
            </section>

            {/* SOURCES & EDUCATIONAL DISCLAIMER */}
            <footer className="space-y-4 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-5 text-xs leading-relaxed text-[#5A626C]">
              {article.sources && article.sources.length > 0 && (
                <div>
                  <h3 className="font-extrabold uppercase tracking-[0.1em] text-[#20252B]">
                    {pl ? "Źródła i podstawy prawne" : "References & Legal Sources"}
                  </h3>
                  <ul className="mt-2 space-y-1">
                    {article.sources.map((src, idx) => (
                      <li key={idx}>· {src}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="border-t border-[#20252B]/10 pt-3">
                {pl
                  ? "Nota informacyjna: artykuł ma charakter edukacyjny i organizacyjny - nie stanowi indywidualnej porady prawnej ani podatkowej. W sprawach spornych lub nietypowych skonsultuj dokument z księgowym, doradcą podatkowym lub prawnikiem."
                  : "Editorial note: this article is for informational and educational purposes only and does not constitute formal legal or tax advice."}
              </p>
            </footer>
          </div>

          {/* RIGHT STICKY SIDEBAR RAIL (DESKTOP) */}
          <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
            <div className="hidden lg:block">
              <BlogToc items={tocItems} lang={lang} />
            </div>

            <div className="rounded-2xl border border-[#20252B]/12 bg-white p-5">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                {pl ? "Powiązane narzędzie A4" : "Matched A4 Tool"}
              </div>
              <h2 className="mt-1.5 text-base font-extrabold text-[#20252B]">
                {pl ? article.relatedTool.labelPl : article.relatedTool.labelEn}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#4E5866]">
                {pl ? article.relatedTool.descPl : article.relatedTool.descEn}
              </p>
              <Link
                href={article.relatedTool.href}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#313840]"
              >
                <span>{pl ? "Otwórz bez rejestracji" : "Open free tool"}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              </Link>
              {article.secondaryTool && (
                <Link
                  href={article.secondaryTool.href}
                  className="mt-2.5 flex min-h-[38px] w-full items-center justify-center rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#A94D0E]"
                >
                  {article.secondaryTool.labelPl}
                </Link>
              )}
            </div>

            <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-5 text-xs text-[#4E5866]">
              <div className="flex items-center gap-2 font-extrabold text-[#20252B]">
                <BookOpen className="h-4 w-4 text-[#1F4E4A]" aria-hidden="true" />
                <span>{pl ? "Prywatność Local-First" : "Local-First Privacy"}</span>
              </div>
              <p className="mt-1.5 leading-relaxed">
                {pl
                  ? "Generatory faktur, ofert, umów i kalkulatory CalcuPDF przetwarzają dane dokumentów lokalnie w Twojej przeglądarce bez obowiązkowego zakładania konta."
                  : "CalcuPDF generators and calculators process document fields locally in your browser with no mandatory account."}
              </p>
            </div>
          </aside>
        </div>

        {/* RELATED ARTICLES */}
        <section
          aria-labelledby="related-articles-heading"
          className="border-t border-[#20252B]/12 pt-8"
        >
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="related-articles-heading"
              className="text-xl font-extrabold tracking-tight text-[#20252B]"
            >
              {pl ? "Powiązane poradniki" : "Related Guides"}
            </h2>
            <Link
              href="/blog"
              className="text-xs font-bold text-[#A94D0E] underline-offset-4 hover:underline"
            >
              {pl
                ? `Zobacz wszystkie ${BLOG_ARTICLES.length} poradniki`
                : `Browse all ${BLOG_ARTICLES.length} guides`}
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {relatedArticles.map((rel) => {
              const relMeta = getCategoryMeta(rel.category);
              const relCover = getBlogArticleCover(rel.slug, rel.category);
              return (
                <Link
                  key={rel.slug}
                  href={`/blog/${rel.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#20252B]/12 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#A94D0E]/60 hover:shadow-[0_14px_28px_-20px_rgba(32,37,43,0.16)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#20252B]">
                    <BlogCoverImage
                      src={relCover.src}
                      alt={pl ? relCover.altPl : relCover.altEn}
                      fallbackLabel={pl ? relMeta.labelPl : relMeta.labelEn}
                      className="transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-[#5A626C]">
                        <span className={`font-bold ${relMeta.accentText}`}>
                          {pl ? relMeta.labelPl : relMeta.labelEn}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{rel.readMinutes} min</span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-extrabold leading-snug text-[#20252B] transition-colors group-hover:text-[#A94D0E]">
                        {pl ? rel.titlePl : rel.titleEn}
                      </h3>
                    </div>
                    <div className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#A94D0E]">
                      <span>{pl ? "Czytaj dalej" : "Read more"}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </article>
      <BlogBackToTop lang={lang} />
    </>
  );
}
