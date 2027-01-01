import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, Globe, Lock, Sparkles } from "lucide-react";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { HtmlLangSync } from "@/components/HtmlLangSync";
import { EN_SEO_TOOL_PAGES, type EnSeoToolPage } from "@/data/enSeoToolPages";
import { SITE_URL } from "@/lib/siteConfig";

interface UsSeoToolLandingProps {
  page: EnSeoToolPage;
}

export function UsSeoToolLanding({ page }: UsSeoToolLandingProps) {
  const canonicalUrl = `${SITE_URL}/en/${page.slug}`;
  const siblingTools = EN_SEO_TOOL_PAGES.filter((p) => p.slug !== page.slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "@id": `${canonicalUrl}#software`,
        name: page.shortName,
        url: canonicalUrl,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        inLanguage: "en-US",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        description: page.metaDescription,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "CalcuPDF",
            item: `${SITE_URL}/en`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: page.shortName,
            item: canonicalUrl,
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${canonicalUrl}#faq`,
        mainEntity: page.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <HtmlLangSync lang="en" />
      <SiteNavbar />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-12 space-y-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#6B7482]">
          <Link href="/en" className="hover:text-[#20252B]">
            CalcuPDF
          </Link>
          <span>/</span>
          <span className="text-[#20252B]">{page.shortName}</span>
          <Link
            href={page.plPath}
            className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#20252B]/12 bg-white px-3 py-1 text-[11px] font-bold text-[#4E5866] hover:border-[#A94D0E] hover:text-[#A94D0E]"
          >
            <Globe className="h-3 w-3" aria-hidden="true" />
            <span>Wersja PL</span>
          </Link>
        </nav>

        {/* ABOVE-THE-FOLD: Tool-First US SaaS Hero */}
        <section className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-10 shadow-[0_18px_46px_-30px_rgba(32,37,43,0.18)]">
          <div className="max-w-3xl space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E98636]/35 bg-[#FDF1E5] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>{page.badge}</span>
            </span>

            <h1 className="text-balance text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#20252B] leading-[1.08]">
              {page.h1}
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-[#4E5866]">
              {page.heroLead}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={page.launchPath}
                className="group inline-flex min-h-[50px] items-center gap-2 rounded-full bg-[#20252B] px-7 py-3 text-sm font-extrabold text-white shadow-[0_14px_28px_-14px_rgba(32,37,43,0.5)] transition-all hover:-translate-y-0.5 hover:bg-[#A94D0E]"
              >
                <span>{page.launchLabel}</span>
                <ArrowRight className="h-4 w-4 text-[#E98636] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/en"
                className="inline-flex min-h-[50px] items-center rounded-full border border-[#20252B]/14 bg-[#FAF8F4] px-6 py-3 text-sm font-bold text-[#20252B] hover:border-[#E98636] hover:bg-white"
              >
                Explore All Free Tools
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-4 border-t border-[#20252B]/8 sm:grid-cols-4">
              {page.trustPills.map((pill) => (
                <div
                  key={pill}
                  className="flex items-center gap-1.5 text-xs font-bold text-[#1F4E4A]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{pill}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3-Step Workflow */}
        <section className="space-y-4">
          <div className="space-y-1">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
              Simple Workflow
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
              How it works in 60 seconds
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {page.steps.map((step) => (
              <div
                key={step.title}
                className="rounded-2xl border border-[#20252B]/10 bg-white p-5 shadow-[0_8px_24px_-20px_rgba(32,37,43,0.14)]"
              >
                <h3 className="text-base font-extrabold text-[#20252B]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4E5866]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Features Grid + Use Cases */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-4">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#20252B]">
              Why businesses switch to CalcuPDF
            </h2>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {page.features.map((feat) => (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-[#20252B]/10 bg-white p-5"
                >
                  <h3 className="text-sm font-extrabold text-[#20252B]">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-[#4E5866]">
                    {feat.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <aside className="lg:col-span-4 rounded-3xl border border-[#1F4E4A]/18 bg-[#F4F8F7] p-6 space-y-4 h-fit">
            <div className="flex items-center gap-2 text-[#1F4E4A]">
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-extrabold uppercase tracking-[0.12em]">
                Local-First &amp; Free
              </span>
            </div>
            <h3 className="text-lg font-extrabold text-[#20252B] leading-snug">
              {page.useCasesTitle}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#4E5866]">
              {page.useCases.map((uc) => (
                <li key={uc} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
                  <span>{uc}</span>
                </li>
              ))}
            </ul>
            <Link
              href={page.launchPath}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1F4E4A] px-5 py-3 text-xs font-extrabold text-white hover:bg-[#20252B] transition-colors"
            >
              <span>{page.launchLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </aside>
        </section>

        {/* Semantic FAQ Accordion (People Also Ask SEO) */}
        <section className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-8 space-y-4">
          <div className="space-y-1">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
              FAQ
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#20252B]">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="divide-y divide-[#20252B]/10">
            {page.faqs.map((faq) => (
              <details key={faq.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm sm:text-base font-bold text-[#20252B]">
                  <span>{faq.question}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[#A94D0E] transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-[#4E5866]">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Lateral Internal Linking Hub (Free-Tool SEO Network) */}
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold tracking-tight text-[#20252B]">
            More free business tools from CalcuPDF
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {siblingTools.map((tool) => (
              <Link
                key={tool.slug}
                href={`/en/${tool.slug}`}
                className="group rounded-2xl border border-[#20252B]/10 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-[#E98636]"
              >
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#A94D0E]">
                  {tool.shortTag}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[#20252B] group-hover:text-[#A94D0E]">
                  {tool.shortName}
                </p>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
