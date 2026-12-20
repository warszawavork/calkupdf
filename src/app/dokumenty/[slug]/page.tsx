import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { PolishDocumentGenerator } from "@/components/PolishDocumentGenerator";
import {
  getPolishDocTemplate,
  POLISH_DOC_TEMPLATES,
} from "@/data/polishDocuments";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return POLISH_DOC_TEMPLATES.map((tpl) => ({
    slug: tpl.slug,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const tpl = getPolishDocTemplate(slug);
  if (!tpl) {
    return {
      title: "Dokument nie znaleziony — CalcuPDF",
    };
  }
  return {
    title: tpl.seoTitle,
    description: tpl.seoDescription,
    alternates: { canonical: `/dokumenty/${tpl.slug}` },
  };
}

async function DocumentGeneratorShell({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tpl = getPolishDocTemplate(slug);
  if (!tpl) {
    notFound();
  }
  return <PolishDocumentGenerator slug={tpl.slug} />;
}

export default function PolishDocumentDetailPage({ params }: PageProps) {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8 text-sm text-slate-500">
              Ładowanie generatora dokumentu A4...
            </div>
          }
        >
          <DocumentGeneratorShell params={params} />
        </Suspense>
      </main>
      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
