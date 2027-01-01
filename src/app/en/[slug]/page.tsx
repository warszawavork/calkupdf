import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UsSeoToolLanding } from "@/components/UsSeoToolLanding";
import { EN_SEO_TOOL_PAGES, getEnSeoToolBySlug } from "@/data/enSeoToolPages";
import { SITE_URL } from "@/lib/siteConfig";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return EN_SEO_TOOL_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = getEnSeoToolBySlug(slug);
  if (!page) return {};

  const enPath = `/en/${page.slug}`;
  return {
    title: page.title,
    description: page.metaDescription,
    keywords: page.keywords,
    alternates: {
      canonical: enPath,
      languages: {
        en: enPath,
        pl: page.plPath,
        "x-default": enPath,
      },
    },
    openGraph: {
      locale: "en_US",
      type: "website",
      siteName: "CalcuPDF",
      url: `${SITE_URL}${enPath}`,
      title: page.title,
      description: page.metaDescription,
      images: [
        {
          url: "/assets/fox-logo-3d.jpg",
          width: 1024,
          height: 1024,
          alt: page.shortName,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.metaDescription,
      images: ["/assets/fox-logo-3d.jpg"],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function EnSeoToolPageRoute({ params }: PageProps) {
  const { slug } = await params;
  const page = getEnSeoToolBySlug(slug);
  if (!page) notFound();

  return <UsSeoToolLanding page={page} />;
}
