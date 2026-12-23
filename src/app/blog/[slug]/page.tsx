import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Scale,
} from "lucide-react";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { AdSlot } from "@/components/AdSlot";
import { BlogArticleEnhancements } from "@/components/BlogArticleEnhancements";
import { BlogMiniWidgets } from "@/components/BlogMiniWidgets";
import {
  BLOG_ARTICLES,
  getBlogArticleBySlug,
  getBlogArticleCover,
  getCategoryMeta,
} from "@/data/blogArticles";
import { SITE_URL } from "@/lib/siteConfig";

interface BlogArticlePageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return BLOG_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: BlogArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = getBlogArticleBySlug(slug);
  if (!article) return {};

  const cover = getBlogArticleCover(article.slug, article.category);

  return {
    title: `${article.titlePl} | Blog CalcuPDF`,
    description: article.excerptPl,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: {
      title: article.titlePl,
      description: article.excerptPl,
      url: `${SITE_URL}/blog/${article.slug}`,
      type: "article",
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [article.author],
      images: [
        {
          url: `${SITE_URL}${cover.src}`,
          width: 1280,
          height: 720,
          alt: cover.altPl,
        },
      ],
    },
  };
}

function formatPlDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function BlogArticleFallback() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-8 sm:py-12">
      <div className="mb-6 h-5 w-48 rounded-lg bg-slate-200/70" />
      <div className="rounded-3xl border border-slate-200/85 bg-white p-6 sm:p-10 card-3d space-y-6">
        <div className="space-y-3 border-b border-slate-100 pb-6">
          <div className="h-3.5 w-64 rounded bg-slate-200/70" />
          <div className="h-9 w-5/6 rounded-lg bg-slate-200/80" />
          <div className="h-4 w-full rounded bg-slate-100" />
          <div className="h-4 w-3/4 rounded bg-slate-100" />
        </div>
        <div className="h-28 w-full rounded-2xl bg-amber-50/60" />
        <div className="space-y-3">
          <div className="h-6 w-1/2 rounded bg-slate-200/70" />
          <div className="h-4 w-full rounded bg-slate-100" />
          <div className="h-4 w-11/12 rounded bg-slate-100" />
        </div>
      </div>
    </main>
  );
}

async function BlogArticleContent({ params }: BlogArticlePageProps) {
  const { slug } = await params;
  const article = getBlogArticleBySlug(slug);
  if (!article) notFound();

  const meta = getCategoryMeta(article.category);
  const cover = getBlogArticleCover(article.slug, article.category);
  const sameCategory = BLOG_ARTICLES.filter(
    (a) => a.slug !== article.slug && a.category === article.category
  );
  const otherCategory = BLOG_ARTICLES.filter(
    (a) => a.slug !== article.slug && a.category !== article.category
  );
  const related = [...sameCategory, ...otherCategory].slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: article.titlePl,
        description: article.excerptPl,
        image: `${SITE_URL}${cover.src}`,
        datePublished: article.publishedAt,
        dateModified: article.updatedAt,
        author: {
          "@type": "Organization",
          name: article.author,
        },
        publisher: {
          "@type": "Organization",
          name: "CalcuPDF",
          url: SITE_URL,
        },
        mainEntityOfPage: `${SITE_URL}/blog/${article.slug}`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "CalcuPDF", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Blog",
            item: `${SITE_URL}/blog`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: article.titlePl,
            item: `${SITE_URL}/blog/${article.slug}`,
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-8 sm:py-12">
        <nav aria-label="Ścieżka nawigacji" className="mb-6">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 dark:text-[#A7B1C2] hover:text-slate-950 dark:hover:text-[#F5DCAB] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Wróć do wszystkich poradników
          </Link>
        </nav>

        <BlogArticleEnhancements />

        <article className="rounded-3xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-10 card-3d">
          {/* Article Meta Header */}
          <header className="border-b border-slate-100 dark:border-white/[0.08] pb-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className={`font-bold ${meta.accentText} dark:text-[#E4AB52]`}>{meta.labelPl}</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>
              <span className="inline-flex items-center gap-1 text-slate-500 dark:text-[#9CA6B8]">
                <Calendar className="h-3.5 w-3.5" />
                Aktualizacja: {formatPlDate(article.updatedAt)}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>
              <span className="inline-flex items-center gap-1 text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {article.readMinutes} min czytania
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>
              <span className="font-semibold text-slate-700 dark:text-[#DCE2EC]">{article.author}</span>
            </div>

            <h1 className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2] leading-[1.15]">
              {article.titlePl}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
              {article.excerptPl}
            </p>
          </header>

          {/* Editorial Cover Photography */}
          <figure className="mt-6 overflow-hidden rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-950">
            <div className="relative aspect-[16/9] sm:aspect-[21/10] w-full">
              <Image
                src={cover.src}
                alt={cover.altPl}
                fill
                priority
                sizes="(max-width: 896px) 100vw, 820px"
                className="object-cover"
              />
            </div>
            <figcaption className="border-t border-slate-200/70 dark:border-white/[0.08] bg-slate-50/90 dark:bg-[#141923] px-4 py-2 text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8]">
              {cover.captionPl}
            </figcaption>
          </figure>

          {/* Key Takeaways Summary Box */}
          <section
            aria-label="Najważniejsze wnioski"
            className="mt-6 rounded-2xl border border-amber-200/80 dark:border-[#DFA44C]/30 bg-amber-50/45 dark:bg-[#DFA44C]/10 p-5"
          >
            <div className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-[#E4AB52]">
              <BookOpen className="h-4 w-4" />
              Najważniejsze wnioski w skrócie
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-[#DCE2EC] leading-relaxed">
              {article.keyTakeaways.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-[#E4AB52]" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Contextual Interactive Mini-Widget (#34) */}
          <BlogMiniWidgets slug={article.slug} category={article.category} />

          {/* Body Sections */}
          <div className="mt-8 space-y-8 text-sm sm:text-[15px] text-slate-700 dark:text-[#C5CCD8] leading-relaxed">
            {article.sections.map((section) => (
              <section key={section.heading} className="space-y-3.5">
                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
                  {section.heading}
                </h2>
                {section.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                {section.bullets && (
                  <ul className="space-y-2 pl-1">
                    {section.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600 dark:bg-[#E4AB52]"
                        />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {section.table && (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200/90 dark:border-white/[0.08] mt-4">
                    <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:text-[13px]">
                      <thead className="bg-slate-50 dark:bg-[#141923] text-slate-900 dark:text-[#F4F5F7]">
                        <tr>
                          {section.table.headers.map((h) => (
                            <th
                              key={h}
                              className="border-b border-slate-200 dark:border-white/[0.08] px-4 py-3 font-bold"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] bg-white dark:bg-[#0F131A]">
                        {section.table.rows.map((row, idx) => (
                          <tr key={idx}>
                            {row.map((cell, ci) => (
                              <td
                                key={ci}
                                className={`px-4 py-3 align-top ${
                                  ci === 0
                                    ? "font-semibold text-slate-900 dark:text-[#F4F5F7]"
                                    : "text-slate-600 dark:text-[#A7B1C2]"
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
                  <div className="rounded-2xl border border-sky-200/80 dark:border-sky-400/25 bg-sky-50/55 dark:bg-sky-500/10 p-4 text-xs sm:text-[13px] text-slate-700 dark:text-[#DCE2EC] leading-relaxed">
                    <div className="mb-1 flex items-center gap-1.5 font-bold text-sky-900 dark:text-sky-300">
                      <Info className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                      {section.callout.title}
                    </div>
                    <p>{section.callout.body}</p>
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Related Interactive Tool Announcement Banner */}
          <div className="relative mt-10 overflow-hidden rounded-3xl border border-amber-500/30 bg-[#0B0F17] p-6 sm:p-7 text-white shadow-[0_24px_48px_-28px_rgba(15,23,42,0.75)]">
            <div
              aria-hidden="true"
              className="h-[2px] absolute inset-x-0 top-0 bg-gradient-to-r from-transparent via-amber-400 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-amber-500/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.12] bg-[radial-gradient(#f59e0b_1px,transparent_1px)] [background-size:20px_20px]"
            />

            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-400/40 bg-slate-900 shadow-sm">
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
                  <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300">
                    Zastosuj w praktyce · Eksport A4 PDF i JPG
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                    {article.relatedTool.labelPl}
                  </h2>
                  <p className="text-xs sm:text-[13.5px] text-slate-300 max-w-xl leading-relaxed">
                    {article.relatedTool.descPl}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-start sm:items-end gap-2.5 shrink-0">
                <Link
                  href={article.relatedTool.href}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-sm hover:from-amber-300 hover:to-amber-400 transition-all whitespace-nowrap"
                >
                  Otwórz narzędzie
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {article.secondaryTool && (
                  <Link
                    href={article.secondaryTool.href}
                    className="text-[11px] font-semibold text-amber-200/90 underline decoration-amber-200/40 underline-offset-2 hover:text-white"
                  >
                    Zobacz też: {article.secondaryTool.labelPl}
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Sources & Legal Disclaimer */}
          <footer className="mt-8 border-t border-slate-100 dark:border-white/[0.08] pt-6 space-y-4 text-xs text-slate-500 dark:text-[#9CA6B8]">
            {article.sources && article.sources.length > 0 && (
              <div>
                <div className="mb-1.5 font-bold text-slate-800 dark:text-[#F4F5F7]">
                  Źródła i podstawy prawne:
                </div>
                <ul className="list-disc pl-5 space-y-1">
                  {article.sources.map((src) => (
                    <li key={src}>{src}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex items-start gap-2 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#141923] p-3.5 leading-relaxed">
              <Scale className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span>
                <strong className="text-slate-800 dark:text-[#F4F5F7]">Nota prawna:</strong> niniejszy
                artykuł ma wyłącznie charakter edukacyjny i informacyjny. Nie stanowi
                porady prawnej, podatkowej ani księgowej. W sprawach indywidualnych
                skonsultuj się z doradcą podatkowym, księgowym lub radcą prawnym.
              </span>
            </div>
          </footer>
        </article>

        {/* AdSense Slot with generous clearance below article */}
        <div className="my-10">
          <AdSlot variant="leaderboard" slotId="blog-article-bottom" />
        </div>

        {/* Related Articles */}
        <section aria-label="Polecane poradniki" className="mt-8">
          <h2 className="mb-4 text-lg font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
            Przeczytaj również
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {related.map((r) => {
              const rm = getCategoryMeta(r.category);
              const rCover = getBlogArticleCover(r.slug, r.category);
              return (
                <Link
                  key={r.slug}
                  href={`/blog/${r.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] transition-all hover:-translate-y-0.5 hover:border-amber-400 dark:hover:border-[#E4AB52]/60"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                    <Image
                      src={rCover.src}
                      alt={rCover.altPl}
                      fill
                      sizes="(max-width: 640px) 100vw, 33vw"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className={`text-[11px] font-bold ${rm.accentText} dark:text-[#E4AB52]`}>
                        {rm.labelPl}
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-950 dark:text-[#F4F5F7] leading-snug group-hover:text-amber-800 dark:group-hover:text-[#F5DCAB]">
                        {r.titlePl}
                      </h3>
                    </div>
                    <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-[#9CA6B8] group-hover:text-amber-800 dark:group-hover:text-[#E4AB52]">
                      Czytaj
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
    </>
  );
}

export default function BlogArticlePage({ params }: BlogArticlePageProps) {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />
      <Suspense fallback={<BlogArticleFallback />}>
        <BlogArticleContent params={params} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
