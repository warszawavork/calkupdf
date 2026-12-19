import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import Link from "next/link";
import { OfferGeneratorClient } from "./OfferGeneratorClient";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";

export const metadata: Metadata = {
  title: "Darmowy Generator Ofert PDF i JPG Online (A4) — CalcuPDF",
  description:
    "Stwórz profesjonalną ofertę handlową lub kosztorys A4 w PDF i JPG za darmo. Wgraj logo firmy, dodaj znak wodny, podpis odręczny i zapisz swój styl w przeglądarce — bez rejestracji.",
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
      item: "https://calkupdf.vercel.app/",
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Generator Ofert PDF i JPG",
      item: "https://calkupdf.vercel.app/generator-ofert",
    },
  ],
};

export default function GeneratorOfertPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(offerJsonLd) }}
      />
      <SiteNavbar />

      <main className="flex-1">
        <OfferGeneratorClient />
              <ToolGuide slug="generator-ofert" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
