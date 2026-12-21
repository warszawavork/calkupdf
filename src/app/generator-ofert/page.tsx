import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { OfferGeneratorClient } from "./OfferGeneratorClient";
import { SiteFooter } from "@/components/SiteFooter";
import { RelatedSeoCluster } from "@/components/RelatedSeoCluster";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { SITE_URL } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "Darmowy Generator Ofert PDF i JPG Online (A4) — CalcuPDF",
  description:
    "Stwórz ofertę handlową lub kosztorys A4 w PDF i JPG za darmo. Dodaj logo firmy, znak wodny, podpis i zapisz styl lokalnie — bez rejestracji.",
  alternates: {
    canonical: "/generator-ofert",
  },
};

const offerJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "CalcuPDF",
      item: `${SITE_URL}/`,
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Generator Ofert PDF i JPG",
      item: `${SITE_URL}/generator-ofert`,
    },
  ],
};

export default function GeneratorOfertPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(offerJsonLd) }}
      />
      <SiteNavbar />

      <main className="flex-1">
        <OfferGeneratorClient />
              <ToolGuide slug="generator-ofert" />
      </main>

      <RelatedSeoCluster cluster="business" currentHref="/generator-ofert" />
      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
