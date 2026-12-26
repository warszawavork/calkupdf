import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { ActiveDevelopmentNotice } from "@/components/ActiveDevelopmentNotice";
import { HtmlLangSync } from "@/components/HtmlLangSync";
import { SITE_URL } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "Terms of Use (DSA, EU AI Act, Consumer Notice) - CalcuPDF",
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
  openGraph: {
    locale: "en_US",
    siteName: "CalcuPDF",
    type: "website",
    url: `${SITE_URL}/en/terms`,
    title: "Terms of Use - CalcuPDF",
    description:
      "Terms of service, EU DSA single contact point, EU AI Act transparency, and consumer protections for CalcuPDF.",
    images: [
      {
        url: "/assets/fox-logo-3d.jpg",
        width: 1024,
        height: 1024,
        alt: "CalcuPDF - Terms of Use",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Terms of Use - CalcuPDF",
    description:
      "Terms of Use for CalcuPDF browser-native A4 PDF/JPG generators and calculators.",
    images: ["/assets/fox-logo-3d.jpg"],
  },
};

export default function EnTermsPage() {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <HtmlLangSync lang="en" />
      <SiteNavbar />

      <main className="mx-auto max-w-4xl w-full flex-1 px-4 py-8 sm:px-8 sm:py-12">
        <article className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-10 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)] space-y-6 text-sm text-[#4E5866] leading-relaxed">
          <header className="border-b border-[#20252B]/10 pb-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E] mb-2">
              Legal Documentation
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
              Terms of Use - CalcuPDF
            </h1>
            <p className="mt-2 text-xs text-[#6B7482]">
              Last updated: December 22, 2026 ·{" "}
              <Link
                href="/regulamin"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                Wersja polska (Regulamin)
              </Link>
            </p>
          </header>

          <ActiveDevelopmentNotice lang="en" />

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#20252B]">
              1. General Provisions &amp; Single Contact Point (EU DSA Art. 11-12)
            </h2>
            <p>
              <strong className="text-[#20252B]">CalcuPDF</strong> is operated by a private
              individual and provides web-based tools for creating A4 documents (PDF/JPG/Polish
              KSeF FA(3) XML), agreements, construction and business calculators, and practical
              educational guides on the{" "}
              <Link
                href="/blog"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                CalcuPDF Blog
              </Link>
              . Single point of contact for users, authorities, and EU Digital Services Act
              (Regulation (EU) 2022/2065 - DSA) notices:{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                kontakt@calcupdf.com
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#20252B]">
              2. Technical Requirements, Optional Company Account &amp; B2B Configurators
            </h2>
            <p>
              Using the service requires an internet-connected device and an up-to-date browser with
              JavaScript and local storage (
              <code className="font-mono text-xs text-[#20252B]">localStorage</code>) enabled. No
              registration is required in Guest Mode. Optional sign-in via Google Account enables
              syncing company branding and catalog settings in Google Cloud (Firestore{" "}
              <code className="font-mono text-xs text-[#20252B]">eur3</code>) and unlocking closed
              B2B configurators (for authorized email addresses). You can sign out and permanently
              delete your cloud profile and account at any time without a notice period inside{" "}
              <Link
                href="/ustawienia-firmy"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                Company Settings
              </Link>
              .
            </p>
            <p>
              If a B2B organization uses private CalcuPDF/Tally configurators to collect personal
              data of its end customers, a Data Processing Agreement (GDPR Art. 28 - DPA) is
              required by contacting{" "}
              <code className="font-mono text-xs text-[#20252B]">kontakt@calcupdf.com</code>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#20252B]">
              3. Drafting Aids Only &amp; AI Transparency (EU AI Act Art. 50)
            </h2>
            <p>
              All generated documents (quotes, VAT/proforma/margin invoices, purchase orders, CMR
              consignment notes, agreements, handover protocols, claims), blog guides, calculations
              (2026 payroll, tax, margin, construction), and responses from{" "}
              <strong className="text-[#20252B]">Fox AI</strong> (an automated artificial
              intelligence system disclosed under Article 50 of Regulation (EU) 2024/1689) are
              provided strictly as{" "}
              <strong className="text-[#20252B]">drafting and educational aids</strong>. They do not
              constitute legal, tax, or accounting advice. You remain solely responsible for verifying
              figures, statutory clauses, tax rates, and official e-invoicing submissions (including
              Polish KSeF) prior to official use.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#20252B]">
              4. Intellectual Property &amp; License
            </h2>
            <p>
              CalcuPDF retains copyright over the platform code, visual design, brand, written
              guides, and fox mascot. You receive a non-exclusive license to use the tools for your
              own private and business workflows (without reselling the platform). You retain full
              ownership of all data, custom logos, stamps, signatures, and exported PDF/JPG/XML files.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#20252B]">
              5. Illegal Content Notices (DSA Art. 16-17) &amp; Acceptable Use
            </h2>
            <p>
              You must not submit unlawful content, infringe third-party rights, or disrupt the
              service (e.g., bypassing API rate limits or injecting code). To report allegedly
              illegal content (DSA Art. 16), email{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                kontakt@calcupdf.com
              </a>{" "}
              with the exact URL, explanation, contact details, and a good-faith declaration. We
              acknowledge receipt and send a reasoned decision (DSA Art. 17).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#20252B]">
              6. Liability, Complaints, Governing Law &amp; Changes
            </h2>
            <p>
              Tools are provided with due care. To the extent permitted by law, the operator is not
              liable for financial, legal, or tax decisions made from generated drafts - excluding
              intentional misconduct (Art. 473(2) Polish Civil Code) and mandatory consumer
              protections.
            </p>
            <p>
              Service complaints are reviewed within 14 days via{" "}
              <code className="font-mono text-xs text-[#20252B]">kontakt@calcupdf.com</code>. These
              Terms are governed by Polish law without depriving consumers of mandatory protections
              in their country of residence (Rome I Regulation Art. 6(2)). Material updates are
              announced via an updated publication date and in-app notice (at least 14 days in
              advance for signed-in users).
            </p>
          </section>

          <footer className="border-t border-[#20252B]/10 pt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6B7482]">
            <span>
              See also:{" "}
              <Link
                href="/en/privacy"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                Global Privacy Policy &amp; Cookies
              </Link>
            </span>
            <Link
              href="/en/contact"
              className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
            >
              About &amp; Contact
            </Link>
            <Link
              href="/blog"
              className="font-semibold text-[#A94D0E] underline decoration-[#A94D0E]/30 underline-offset-2 hover:text-[#20252B]"
            >
              Blog &amp; Guides
            </Link>
          </footer>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
