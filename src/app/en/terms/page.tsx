import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { HtmlLangSync } from "@/components/HtmlLangSync";

export const metadata: Metadata = {
  title: "Terms of Use (DSA, EU AI Act, Consumer Notice) — CalcuPDF",
  description:
    "Terms of Use for CalcuPDF online A4 document generators, invoices, calculators, B2B configurators, and AI helper.",
  alternates: {
    canonical: "/en/terms",
    languages: {
      pl: "/regulamin",
      en: "/en/terms",
      "x-default": "/en/terms",
    },
  },
};

export default function EnTermsPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <HtmlLangSync lang="en" />
      <SiteNavbar />

      <main className="mx-auto max-w-4xl flex-1 px-4 py-10 sm:px-8 sm:py-14">
        <article className="rounded-3xl border border-slate-200/85 bg-white p-6 sm:p-10 card-3d space-y-5 text-sm text-slate-600 leading-relaxed">
          <header className="border-b border-slate-100 pb-5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
              Terms of Use — CalcuPDF
            </h1>
            <p className="mt-1.5 text-xs text-slate-400">
              Last updated: December 22, 2026 ·{" "}
              <Link
                href="/regulamin"
                className="font-semibold text-slate-600 underline hover:text-amber-700"
              >
                Wersja polska (Regulamin)
              </Link>
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">1. Service & Contact (EU DSA)</h2>
            <p>
              <strong>CalcuPDF</strong> is operated by a private individual and provides free
              web-based tools for generating A4 PDF/JPG documents, invoice drafts (including Polish
              KSeF FA(3) XML), CMR notes, contracts, and calculators. Single point of contact for
              users, authorities, and EU Digital Services Act (Regulation (EU) 2022/2065) notices:{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-slate-900 underline"
              >
                kontakt@calcupdf.com
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">
              2. Drafting Aids Only & AI Transparency (EU AI Act Art. 50)
            </h2>
            <p>
              All generated documents, calculations, guides, and replies from{" "}
              <strong>Fox AI</strong> (an automated AI system disclosed under EU AI Act Art. 50) are
              provided strictly as <strong>drafting and educational aids</strong>. They do not
              constitute legal, tax, or accounting advice. You must independently verify figures,
              tax rates, and statutory e-invoicing rules (including Polish KSeF) before official
              use.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">3. Intellectual Property</h2>
            <p>
              CalcuPDF owns the platform code, design, brand, guides, and fox mascot. You retain
              full ownership of the data, logos, stamps, signatures, and documents you create and
              export.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">
              4. Illegal Content Notices (DSA Art. 16–17) & Acceptable Use
            </h2>
            <p>
              Do not submit unlawful content or interfere with the service. To report allegedly
              illegal content, email <code className="font-mono">kontakt@calcupdf.com</code> with
              the URL, explanation, contact details, and good-faith statement. We confirm receipt
              and send a reasoned decision.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">
              5. Liability, Governing Law & Changes
            </h2>
            <p>
              To the extent permitted by applicable law, CalcuPDF is not liable for financial, tax,
              or legal decisions made from generated drafts — excluding liability for intentional
              misconduct (Art. 473(2) Polish Civil Code) or non-waivable consumer rights. These
              Terms are governed by Polish law without depriving consumers of mandatory protections
              of their country of residence (Rome I Regulation Art. 6(2)). Complaints are answered
              within 14 days via <code className="font-mono">kontakt@calcupdf.com</code>.
            </p>
          </section>

          <p className="border-t border-slate-100 pt-4 text-xs text-slate-500">
            Personal data and cookie practices are described in our{" "}
            <Link href="/en/privacy" className="font-semibold text-slate-900 underline">
              Global Privacy Policy
            </Link>
            .
          </p>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
