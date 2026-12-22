import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Scale, ShieldCheck } from "lucide-react";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { ContactFormClient } from "@/components/ContactFormClient";
import { HtmlLangSync } from "@/components/HtmlLangSync";

export const metadata: Metadata = {
  title: "About & Contact — CalcuPDF",
  description:
    "Contact CalcuPDF for technical support, editorial corrections, GDPR/CCPA privacy requests, or DSA notices: kontakt@calcupdf.com.",
  alternates: {
    canonical: "/en/contact",
    languages: {
      pl: "/kontakt",
      en: "/en/contact",
      "x-default": "/en/contact",
    },
  },
};

export default function EnContactPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <HtmlLangSync lang="en" />
      <SiteNavbar />

      <main className="mx-auto max-w-4xl flex-1 px-4 py-10 sm:px-8 sm:py-14">
        <article className="rounded-3xl border border-slate-200/85 bg-white p-6 sm:p-10 card-3d space-y-6 text-sm text-slate-600 leading-relaxed">
          <header className="border-b border-slate-100 pb-5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
              About &amp; Contact — CalcuPDF
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Local-First PDF/JPG document tools and construction/business calculators.
            </p>
          </header>

          <section className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <Mail className="mt-1 h-5 w-5 shrink-0 text-amber-600" />
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Direct contact (Support, Privacy / GDPR / CCPA, DSA)
                </div>
                <a
                  href="mailto:kontakt@calcupdf.com"
                  className="block text-xl font-extrabold text-slate-950 hover:text-amber-700 transition-colors"
                >
                  kontakt@calcupdf.com
                </a>
                <p className="text-xs text-slate-600">
                  We reply promptly (within 14 days for complaints and up to 30 days for statutory
                  privacy requests).
                </p>
              </div>
            </div>
          </section>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              In guest mode drafts stay in your browser; see full network disclosures in our{" "}
              <Link href="/en/privacy" className="font-semibold text-slate-900 underline">
                Global Privacy Policy
              </Link>
              .
            </span>
          </div>

          <ContactFormClient />

          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-indigo-600 shrink-0" />
              <Link href="/en/privacy" className="font-semibold text-slate-900 underline">
                Privacy Policy
              </Link>
              ·
              <Link href="/en/terms" className="font-semibold text-slate-900 underline">
                Terms of Use
              </Link>
            </div>
            <Link href="/kontakt" className="font-semibold text-slate-700 underline">
              Wersja polska
            </Link>
          </footer>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
