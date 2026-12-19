import type { Metadata } from "next";
import Link from "next/link";
import { OfferGeneratorClient } from "./OfferGeneratorClient";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { FoxLogo } from "@/components/FoxLogo";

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
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur shadow-xs">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3 group">
            <FoxLogo className="h-12 w-12" />
            <div className="leading-tight">
              <span className="block text-xl font-extrabold tracking-tight text-slate-900">
                Calcu<span className="text-amber-600">PDF</span>
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Generator Ofert A4 PDF / JPG
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Wszystkie 12 narzędzi
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <OfferGeneratorClient />
              <ToolGuide slug="generator-ofert" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
