import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Mail, Scale, ShieldCheck, Wrench } from "lucide-react";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { ActiveDevelopmentNotice } from "@/components/ActiveDevelopmentNotice";
import { ContactFormClient } from "@/components/ContactFormClient";
import { HtmlLangSync } from "@/components/HtmlLangSync";
import { SITE_URL } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "About & Contact - CalcuPDF",
  description:
    "Learn about CalcuPDF Local-First architecture, editorial standards, and direct contact for support, GDPR/CCPA privacy requests, or DSA notices: kontakt@calcupdf.com.",
  alternates: {
    canonical: "/en/contact",
    languages: {
      pl: "/kontakt",
      en: "/en/contact",
      "x-default": "/en/contact",
    },
  },
  openGraph: {
    locale: "en_US",
    siteName: "CalcuPDF",
    type: "website",
    title: "About & Contact - CalcuPDF",
    description:
      "Contact CalcuPDF for technical support, editorial feedback, GDPR/CCPA privacy requests, or DSA notices.",
    url: `${SITE_URL}/en/contact`,
    images: ["/assets/fox-logo-3d.jpg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "About & Contact - CalcuPDF",
    description:
      "Contact CalcuPDF editorial & support team via web form or kontakt@calcupdf.com.",
    images: ["/assets/fox-logo-3d.jpg"],
  },
};

export default function EnContactPage() {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <HtmlLangSync lang="en" />
      <SiteNavbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-8 sm:py-14">
        <article className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-10 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_18px_38px_-26px_rgba(32,37,43,0.14)] space-y-7 text-sm text-[#4E5866] leading-relaxed">
          <header className="border-b border-[#20252B]/10 pb-5">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E]">
              Transparency · Standards · Contact
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
              About &amp; Contact - CalcuPDF
            </h1>
            <p className="mt-2 max-w-[68ch] text-sm text-[#4E5866]">
              Browser-native A4 PDF/JPG document generators, construction &amp; finance
              calculators, and practical reference guides for businesses in Poland and the EU.
            </p>
          </header>

          <ActiveDevelopmentNotice lang="en" />

          <section className="space-y-3 max-w-[68ch]">
            <h2 className="text-base font-extrabold text-[#20252B]">Our Mission</h2>
            <p>
              <strong className="text-[#20252B]">CalcuPDF</strong> is designed so contractors,
              carriers, freelancers, and small businesses can prepare crisp A4 business
              documents (commercial quotes, VAT &amp; proforma invoices, CMR consignment notes,
              handover protocols, and sale contracts) and estimate project costs in minutes -
              without mandatory account signup or uploading sensitive document contents to third-party servers.
            </p>
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/45 p-4">
              <ShieldCheck className="h-5 w-5 text-[#1F4E4A] mb-2" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-[#20252B]">Local-First</h3>
              <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                Logos, company profiles, and drafts stay inside your browser storage with full JSON
                backup and encrypted .calcupdf vault export.
              </p>
            </div>
            <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
              <BookOpen className="h-5 w-5 text-[#20252B] mb-2" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-[#20252B]">Content Standards</h3>
              <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                Reference guides cite underlying statutory sources and display clear update dates,
                reminding readers that guides are educational aids only.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E98636]/35 bg-[#FDF1E5]/70 p-4">
              <Wrench className="h-5 w-5 text-[#A94D0E] mb-2" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-[#20252B]">Instant A4 Export</h3>
              <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                Every tool generates clean PDF, JPG, and KSeF FA(3) XML files directly in your
                browser - with optional Google Account sync.
              </p>
            </div>
          </div>

          <section className="space-y-2.5 max-w-[68ch]">
            <h2 className="text-base font-extrabold text-[#20252B]">
              Calculator Verification &amp; Scope
            </h2>
            <p>
              Core calculation engines (VAT, margin &amp; markup, Polish Tax ID NIP, PESEL, VIN,
              IBAN MOD-97 checksums, and KSeF FA(3) XML structures) are covered by automated unit
              tests. Practical guides in{" "}
              <Link
                href="/blog"
                className="font-bold text-[#20252B] underline decoration-[#20252B]/30 underline-offset-2 hover:text-[#A94D0E]"
              >
                Blog &amp; Guides
              </Link>{" "}
              are strictly educational and drafting aids - they do not constitute formal legal,
              tax, or accounting advice.
            </p>
          </section>

          <section className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-start gap-3 min-w-0">
                <Mail className="mt-1 h-5 w-5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#626C7A]">
                    Direct contact (Support, Editorial, GDPR / CCPA, DSA)
                  </div>
                  <a
                    href="mailto:kontakt@calcupdf.com"
                    className="block text-xl font-extrabold text-[#20252B] hover:text-[#A94D0E] transition-colors"
                  >
                    kontakt@calcupdf.com
                  </a>
                  <p className="text-xs text-[#4E5866] leading-relaxed">
                    Reach out for new calculator or template suggestions, guide corrections, bug
                    reports, complaints, or GDPR/DSA requests. We reply promptly (within 14 days for
                    complaints and up to 30 days for statutory privacy requests).
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-end justify-center self-center sm:self-end">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-scenes/fox-scene-phone.jpg"
                  alt="CalcuPDF Fox standing with smartphone and coffee"
                  width={896}
                  height={1200}
                  loading="lazy"
                  decoding="async"
                  className="w-[108px] sm:w-[132px] h-auto object-contain mix-blend-multiply select-none pointer-events-none"
                />
              </div>
            </div>
          </section>

          <ContactFormClient initialLang="en" />

          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[#20252B]/10 pt-5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#626C7A]">
              <Scale className="h-4 w-4 text-[#1F4E4A] shrink-0" aria-hidden="true" />
              <span>
                Legal documents:{" "}
                <Link
                  href="/en/privacy"
                  className="font-bold text-[#20252B] underline decoration-[#20252B]/30 underline-offset-2 hover:text-[#A94D0E]"
                >
                  Privacy Policy
                </Link>{" "}
                ·{" "}
                <Link
                  href="/en/terms"
                  className="font-bold text-[#20252B] underline decoration-[#20252B]/30 underline-offset-2 hover:text-[#A94D0E]"
                >
                  Terms of Use
                </Link>
              </span>
            </div>

            <div className="flex items-center gap-4">
              <Link
                href="/kontakt"
                className="font-semibold text-[#626C7A] hover:text-[#20252B] underline underline-offset-2"
              >
                Wersja polska
              </Link>
              <Link
                href="/blog"
                className="inline-flex items-center gap-1 font-bold text-[#20252B] hover:text-[#A94D0E]"
              >
                <span>Open Blog</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
              </Link>
            </div>
          </footer>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
