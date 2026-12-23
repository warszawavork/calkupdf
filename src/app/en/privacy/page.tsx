import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { HtmlLangSync } from "@/components/HtmlLangSync";

export const metadata: Metadata = {
  title: "Global Privacy Policy & Cookie Notice (GDPR, UK, CH, CCPA/GPC, LGPD) — CalcuPDF",
  description:
    "CalcuPDF Privacy Policy covering EU GDPR, ePrivacy, UK GDPR, Swiss FADP, US CCPA/CPRA & GPC, Brazil LGPD, Canada PIPEDA/Law 25, Australia, Japan, and Google Consent Mode v2.",
  alternates: {
    canonical: "/en/privacy",
    languages: {
      pl: "/polityka-prywatnosci",
      en: "/en/privacy",
      "x-default": "/en/privacy",
    },
  },
};

export default function EnPrivacyPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <HtmlLangSync lang="en" />
      <SiteNavbar />

      <main className="mx-auto max-w-4xl flex-1 px-4 py-10 sm:px-8 sm:py-14">
        <article className="rounded-3xl border border-slate-200/85 bg-white p-6 sm:p-10 card-3d space-y-5 text-sm text-slate-600 leading-relaxed">
          <header className="border-b border-slate-100 pb-5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
              Global Privacy Policy & Cookie Notice — CalcuPDF
            </h1>
            <p className="mt-1.5 text-xs text-slate-400">
              Last updated: December 22, 2026 ·{" "}
              <Link
                href="/polityka-prywatnosci"
                className="font-semibold text-slate-600 underline hover:text-amber-700"
              >
                Wersja polska (RODO / PKE)
              </Link>
            </p>
          </header>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">1. Data Controller & Contact</h2>
            <p>
              The controller of <strong className="text-slate-950">CalcuPDF</strong> (
              <code className="font-mono text-slate-900">calcupdf.com</code>) is a{" "}
              <strong className="text-slate-950">private individual</strong> (no registered company
              or VAT ID). For all privacy inquiries, data subject requests (GDPR, UK GDPR, Swiss
              FADP, CCPA/CPRA, LGPD, PIPEDA, Australia Privacy Act, Japan APPI), contact:{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-slate-900 underline underline-offset-2 hover:text-amber-700"
              >
                kontakt@calcupdf.com
              </a>
              . No statutory DPO is appointed (not required under GDPR Art. 37). Where legally
              required for a valid statutory notice or authority request, identification details are
              provided directly to the requester or regulator.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              2. Guest Mode (Local-First) vs. Network & Cloud Features
            </h2>
            <p>
              In default <strong>Guest Mode</strong> (no signup), drafts of quotes, invoices, CMR
              notes, contracts, catalogs, logos, and stamps are stored locally in your browser (
              <code className="font-mono text-xs">localStorage</code> /{" "}
              <code className="font-mono text-xs">IndexedDB</code>). Specific optional features
              transmit data only when you trigger them:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
              <li>
                <strong>Vector PDF Export (<code className="font-mono text-xs">/api/pdf</code>):</strong>{" "}
                Document fields are processed strictly in ephemeral memory on Cloudflare Workers to
                return your PDF file and are not stored in a database (Art. 6(1)(b) GDPR).
              </li>
              <li>
                <strong>Optional Google Company Account (Firebase):</strong> If you sign in with
                Google and enable sync, company profile, branding assets, advisor signatures, and
                catalog are saved in <strong>Google Cloud Firestore (region eur3 — EU/EEA)</strong>.
                You can export JSON (Art. 20) or permanently delete both cloud data and your login
                account (Art. 17) inside Company Settings.
              </li>
              <li>
                <strong>Fox AI Assistant (<code className="font-mono text-xs">/api/ai</code>):</strong>{" "}
                An automated AI system (EU AI Act Art. 50) using <strong>external AI APIs</strong>{" "}
                (Google Gemini API and/or Groq, Inc.).{" "}
                <strong>Do not enter personal, financial, or confidential data</strong> — outside
                the EEA/UK/Switzerland, external API providers may retain or review prompts to
                improve their models under their terms. Client-side checks warn before common PII
                (email, IBAN, tax/national ID) is sent.
              </li>
              <li>
                <strong>Private B2B Configurators (Tally BV, EU):</strong> Your signed-in Google
                email may be passed as a form parameter, and submitted answers are processed for the
                requested quote. B2B customers collecting third-party personal data must execute a
                GDPR Art. 28 DPA.
              </li>
              <li>
                <strong>Public Tax/FX APIs:</strong> Polish MF VAT White List and NBP exchange rate
                queries are proxied only on user action.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              3. Subprocessors, International Transfers & Retention
            </h2>
            <p>
              We use <strong>Cloudflare, Inc.</strong> (CDN, hosting, WAF, ephemeral{" "}
              <code className="font-mono text-xs">/api/pdf</code>; logs up to 30 days),{" "}
              <strong>Google LLC / Google Ireland Ltd.</strong> (Firebase Auth, Firestore{" "}
              <code className="font-mono text-xs">eur3</code>, AdSense, Gemini API),{" "}
              <strong>Groq, Inc.</strong> (optional AI fallback), <strong>Tally BV</strong> (EU
              forms), and optionally <strong>Resend, Inc.</strong> (contact form email relay).
              Transfers outside the EEA/UK/Switzerland rely on the{" "}
              <strong>EU–US Data Privacy Framework (DPF)</strong> and/or{" "}
              <strong>EU Standard Contractual Clauses (SCCs)</strong> and UK IDTA Addendum.
              Local browser storage stays until cleared by you. Cloud company profiles remain until
              deleted. Admin audit logs are kept up to 12 months.
            </p>
          </section>

          <section className="space-y-2.5 rounded-2xl border border-amber-200/75 bg-amber-50/35 p-5">
            <h2 className="text-base font-bold text-slate-950">
              4. Cookies, Google AdSense & Consent Mode v2
            </h2>
            <p>
              Essential local storage (language, consent choice, drafts) operates without separate
              marketing consent. Optional advertising (<code className="font-mono text-xs">ad_storage</code>,{" "}
              <code className="font-mono text-xs">ad_user_data</code>,{" "}
              <code className="font-mono text-xs">ad_personalization</code>) and analytics (
              <code className="font-mono text-xs">analytics_storage</code>) default to{" "}
              <code>denied</code> and activate only after explicit opt-in in EEA/UK/Switzerland.
              Manage or withdraw consent anytime via <strong>Privacy &amp; Cookie Choices</strong>{" "}
              in the footer, at{" "}
              <a
                href="https://myadcenter.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-900 underline"
              >
                myadcenter.google.com
              </a>
              , or{" "}
              <a
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-900 underline"
              >
                aboutads.info/choices
              </a>
              .
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              5. Your Global Privacy Rights & Children&apos;s Privacy
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
              <li>
                <strong>EEA / Poland (GDPR Art. 15–22):</strong> Access, rectify, erase, restrict,
                portability, objection, withdraw consent, and complain to Polish{" "}
                <strong>UODO</strong> or your national DPA.
              </li>
              <li>
                <strong>United Kingdom (UK GDPR / PECR):</strong> Equivalent rights and complaint
                to the <strong>ICO</strong>.
              </li>
              <li>
                <strong>Switzerland (FADP / nDSG):</strong> Equivalent rights and complaint to the{" "}
                <strong>FDPIC</strong>.
              </li>
              <li>
                <strong>United States (CCPA/CPRA, VCDPA, CPA, CTDPA, TDPSA):</strong> We do not sell
                personal information for money. Opt out of ad-sharing anytime via footer{" "}
                <strong>Privacy &amp; Cookie Choices</strong> (<em>Do Not Sell or Share</em>). We
                automatically honor browser <strong>Global Privacy Control (GPC)</strong> signals.
              </li>
              <li>
                <strong>Brazil (LGPD), Canada (PIPEDA / Quebec Law 25), Australia & Japan:</strong>{" "}
                Submit access, correction, deletion, or cross-border inquiry requests to{" "}
                <code className="font-mono text-xs">kontakt@calcupdf.com</code>.
              </li>
              <li>
                <strong>Children (COPPA / GDPR Art. 8):</strong> Intended for businesses and adults;
                we do not knowingly collect data from children under 16 (13 in the US).
              </li>
            </ul>
            <p className="pt-2">
              See also:{" "}
              <Link href="/en/terms" className="font-semibold text-slate-900 underline">
                Terms of Use
              </Link>{" "}
              and{" "}
              <Link href="/en/contact" className="font-semibold text-slate-900 underline">
                Contact
              </Link>
              .
            </p>
          </section>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
