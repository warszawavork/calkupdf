import type { Metadata } from "next";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { BlogIndexView } from "@/components/BlogIndexView";
import { BLOG_ARTICLES } from "@/data/blogArticles";
import { SITE_URL } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "Blog i Poradniki — Faktury VAT, KSeF, CMR, Wyceny | CalcuPDF",
  description:
    "Praktyczne poradniki i aktualizacje CalcuPDF: KSeF FA(3) XML, faktury VAT (art. 106e), list przewozowy CMR, marża vs narzut, zapas materiałów budowlanych, PCC-3 i stawki B2B.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Blog i Poradniki — CalcuPDF",
    description:
      "Baza wiedzy dla firm, kierowców, wykonawców i freelancerów — sprawdzone wzory, tabele obliczeniowe i praktyczne checklisty.",
    url: `${SITE_URL}/blog`,
    type: "website",
  },
};

export default function BlogPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Blog i Poradniki CalcuPDF",
    url: `${SITE_URL}/blog`,
    description:
      "Praktyczne poradniki o dokumentach firmowych A4, KSeF FA(3), transporcie CMR, umowach i kalkulacjach kosztów.",
    publisher: {
      "@type": "Organization",
      name: "CalcuPDF",
      url: SITE_URL,
    },
    blogPost: BLOG_ARTICLES.map((a) => ({
      "@type": "BlogPosting",
      headline: a.titlePl,
      url: `${SITE_URL}/blog/${a.slug}`,
      datePublished: a.publishedAt,
      dateModified: a.updatedAt,
      author: {
        "@type": "Organization",
        name: a.author,
      },
    })),
  };

  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteNavbar />
      <main className="flex-1">
        <BlogIndexView />
      </main>
      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
