import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import {
  BlogArticleClient,
  type RelatedBlogItem,
} from "@/components/BlogArticleClient";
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
      locale: "pl_PL",
      siteName: "CalcuPDF",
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
    twitter: {
      card: "summary_large_image",
      title: article.titlePl,
      description: article.excerptPl,
      images: [`${SITE_URL}${cover.src}`],
    },
  };
}

function BlogArticleFallback() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-8 sm:py-12">
      <div className="mb-6 h-5 w-48 rounded-lg bg-[#20252B]/10" />
      <div className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-10 space-y-6">
        <div className="space-y-3 border-b border-[#20252B]/10 pb-6">
          <div className="h-3.5 w-64 rounded bg-[#20252B]/10" />
          <div className="h-9 w-5/6 rounded-lg bg-[#20252B]/12" />
          <div className="h-4 w-full rounded bg-[#FAF8F4]" />
          <div className="h-4 w-3/4 rounded bg-[#FAF8F4]" />
        </div>
        <div className="h-28 w-full rounded-2xl bg-[#FDF1E5]/70" />
        <div className="space-y-3">
          <div className="h-6 w-1/2 rounded bg-[#20252B]/10" />
          <div className="h-4 w-full rounded bg-[#FAF8F4]" />
          <div className="h-4 w-11/12 rounded bg-[#FAF8F4]" />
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
  const related: RelatedBlogItem[] = [...sameCategory, ...otherCategory]
    .slice(0, 3)
    .map((r) => ({
      article: r,
      meta: getCategoryMeta(r.category),
      cover: getBlogArticleCover(r.slug, r.category),
    }));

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
      <BlogArticleClient
        article={article}
        meta={meta}
        cover={cover}
        related={related}
      />
    </>
  );
}

export default function BlogArticlePage({ params }: BlogArticlePageProps) {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <SiteNavbar />
      <Suspense fallback={<BlogArticleFallback />}>
        <BlogArticleContent params={params} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
