import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { ActiveDevelopmentNotice } from "@/components/ActiveDevelopmentNotice";
import { HtmlLangSync } from "@/components/HtmlLangSync";
import { SITE_URL } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "Global Privacy Policy & Cookie Notice (GDPR, UK, CH, CCPA/GPC, LGPD) - CalcuPDF",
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
  openGraph: {
    locale: "en_US",
    siteName: "CalcuPDF",
    type: "website",
    url: `${SITE_URL}/en/privacy`,
    title: "Global Privacy Policy & Cookie Notice - CalcuPDF",
    description:
      "Local-First document storage, optional Google Firebase eur3 sync, subprocessors schedule, Consent Mode v2, and global privacy rights.",
    images: [
      {
        url: "/assets/fox-logo-3d.jpg",
        width: 1024,
        height: 1024,
        alt: "CalcuPDF - Privacy Policy",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Global Privacy Policy & Cookie Notice - CalcuPDF",
    description:
      "How CalcuPDF protects your browser-native documents, handles optional cloud sync, and honors GDPR, CCPA/GPC, and global rights.",
    images: ["/assets/fox-logo-3d.jpg"],
  },
};

export default function EnPrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <HtmlLangSync lang="en" />
      <SiteNavbar />

      <main className="mx-auto max-w-4xl w-full flex-1 px-4 py-8 sm:px-8 sm:py-12">
        <article className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-10 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)] space-y-6 text-sm text-[#4E5866] leading-relaxed">
          <header className="border-b border-[#20252B]/10 pb-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E] mb-2">
              Privacy &amp; Data Protection
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
              Global Privacy Policy &amp; Cookie Notice - CalcuPDF
            </h1>
            <p className="mt-2 text-xs text-[#6B7482]">
              Last updated: December 25, 2026 -{" "}
              <Link
                href="/polityka-prywatnosci"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                Wersja polska (RODO / PKE)
              </Link>
            </p>
            <div className="mt-4 rounded-2xl border border-[#A94D0E]/35 bg-[#FDF5EC] px-4 py-3 text-xs leading-relaxed text-[#7F3609]">
              <strong>LEGAL REVIEW REQUIRED (AI Beta):</strong> Sections covering Business AI Assistants and public assistant chats (<code className="font-mono">/asystenci-ai</code>, <code className="font-mono">/a/[publicId]</code>) accurately reflect the current Beta architecture and require formal legal sign-off prior to broad public launch.
            </div>
          </header>

          <ActiveDevelopmentNotice lang="en" />

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-[#20252B]">1. Data Controller &amp; Contact</h2>
            <p>
              The controller of <strong className="text-[#20252B]">CalcuPDF</strong> (
              <code className="font-mono text-xs text-[#20252B]">calcupdf.com</code>) is a{" "}
              <strong className="text-[#20252B]">private individual</strong> (no registered company
              or VAT ID). For all privacy inquiries, data subject requests (GDPR, UK GDPR, Swiss
              FADP, CCPA/CPRA, LGPD, PIPEDA, Australia Privacy Act, Japan APPI), and DSA notices,
              contact:{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                kontakt@calcupdf.com
              </a>
              . No statutory DPO is appointed (not required under GDPR Art. 37). Where legally
              required for a valid statutory notice or authority request, identification details are
              provided directly to the requester or regulator.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-[#20252B]">
              2. Guest Mode (Local-First) vs. Network &amp; Cloud Features
            </h2>
            <p>
              In default <strong className="text-[#20252B]">Guest Mode</strong> (no signup), drafts
              of quotes, invoices (including Polish KSeF FA(3) XML), CMR notes, contracts, service
              catalogs, logos, and stamps are stored locally in your browser (
              <code className="font-mono text-xs text-[#20252B]">localStorage</code> /{" "}
              <code className="font-mono text-xs text-[#20252B]">IndexedDB</code>). Specific
              optional features transmit data only when you trigger them:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[#374151]">
              <li>
                <strong className="text-[#20252B]">Local PDF &amp; JPG Export (100% Local-First):</strong>{" "}
                All PDF and JPG documents are generated directly in your browser - document contents
                are never uploaded to a server (the legacy{" "}
                <code className="font-mono text-xs text-[#20252B]">/api/pdf</code> endpoint has been
                retired with HTTP 410 Gone).
              </li>
              <li>
                <strong className="text-[#20252B]">Public Tax &amp; FX Registries:</strong> Queries
                to the Polish Ministry of Finance VAT White List (
                <code className="font-mono text-xs text-[#20252B]">/api/vat-check</code>) and National
                Bank of Poland FX rates (
                <code className="font-mono text-xs text-[#20252B]">/api/nbp</code>) are proxied solely
                on user action to fetch public data from{" "}
                <code className="font-mono text-xs text-[#20252B]">mf.gov.pl</code> and{" "}
                <code className="font-mono text-xs text-[#20252B]">api.nbp.pl</code>.
              </li>
              <li>
                <strong className="text-[#20252B]">Optional Google Company Account (Firebase):</strong>{" "}
                If you sign in with Google and enable sync, your company profile, branding assets,
                advisor signatures, and catalog are saved in{" "}
                <strong className="text-[#20252B]">Google Cloud Firestore (region eur3 - EU/EEA)</strong>{" "}
                (GDPR Art. 6(1)(b)). You can export JSON (Art. 20) or permanently delete both cloud
                data and your login account (Art. 17) anytime inside{" "}
                <Link
                  href="/ustawienia-firmy"
                  className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
                >
                  Company Settings
                </Link>
                .
              </li>
              <li>
                <strong className="text-[#20252B]">
                  Fox AI (<code className="font-mono text-xs">/api/ai</code>) &amp; Business AI Assistants (<code className="font-mono text-xs">/asystenci-ai</code>, <code className="font-mono text-xs">/a/[publicId]</code>):
                </strong>{" "}
                Automated AI systems (EU AI Act Art. 50) routed through our server-side Provider Manager to the active configured AI API provider (<strong className="text-[#20252B]">Google Gemini API</strong>, <strong className="text-[#20252B]">Groq, Inc.</strong>, <strong className="text-[#20252B]">OpenRouter</strong>, or <strong className="text-[#20252B]">Cloudflare Workers AI</strong>). Assistant owners may upload company RAG documents scoped strictly to their Firebase UID, select conversation retention (<code className="font-mono text-xs">none</code>, <code className="font-mono text-xs">ephemeral</code> 2h, or <code className="font-mono text-xs">limited_24h</code>), and receive voluntary customer inquiry/handoff forms.{" "}
                <strong className="text-[#20252B]">
                  Do not enter passwords, API keys, payment card numbers, or unnecessary sensitive personal data
                </strong>{" "}
                into AI chat windows.
              </li>
              <li>
                <strong className="text-[#20252B]">Private B2B Configurators (Tally BV, EU):</strong>{" "}
                Your signed-in Google email may be passed as a form parameter, and submitted answers
                are processed for the requested quote. B2B customers collecting third-party personal
                data must execute a GDPR Art. 28 DPA.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-[#20252B]">
              3. Subprocessors, International Transfers &amp; Retention
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-[#20252B]/12">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-[#FAF8F4] text-[#20252B]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-bold">Provider / Service</th>
                    <th className="px-3.5 py-2.5 font-bold">Purpose</th>
                    <th className="px-3.5 py-2.5 font-bold">Location / Transfer Safeguard</th>
                    <th className="px-3.5 py-2.5 font-bold">Retention Period</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#20252B]/8 text-[#4E5866]">
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">Cloudflare, Inc.</td>
                    <td className="px-3.5 py-2.5">Hosting, CDN, WAF</td>
                    <td className="px-3.5 py-2.5">Global Edge / US (EU-US DPF, SCCs)</td>
                    <td className="px-3.5 py-2.5">Technical logs up to 30 days</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">
                      Google Firebase (Auth / Firestore)
                    </td>
                    <td className="px-3.5 py-2.5">Optional Google Sign-In &amp; profile sync</td>
                    <td className="px-3.5 py-2.5">Firestore: EEA (eur3); Auth: US/EU (DPF, SCCs)</td>
                    <td className="px-3.5 py-2.5">Until deleted by the user</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">
                      Google AdSense / Funding Choices
                    </td>
                    <td className="px-3.5 py-2.5">Advertising (opt-in in EEA/UK/CH)</td>
                    <td className="px-3.5 py-2.5">US / EU (EU-US DPF, SCCs)</td>
                    <td className="px-3.5 py-2.5">Per Google cookie policies</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">
                      AI API Providers (Google Gemini, Groq, OpenRouter, Cloudflare Workers AI)
                    </td>
                    <td className="px-3.5 py-2.5">Optional Fox AI helper &amp; Business AI Assistants (per active server config)</td>
                    <td className="px-3.5 py-2.5">US / EU / Global Edge (DPF / SCCs)</td>
                    <td className="px-3.5 py-2.5">Transient per API terms; chat history per owner retention (none / 2h / 24h)</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">Tally BV</td>
                    <td className="px-3.5 py-2.5">Closed B2B configurator forms</td>
                    <td className="px-3.5 py-2.5">Belgium / EU</td>
                    <td className="px-3.5 py-2.5">Until submission deletion / quote completion</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">
                      Resend, Inc. (optional)
                    </td>
                    <td className="px-3.5 py-2.5">Delivering messages from the contact form</td>
                    <td className="px-3.5 py-2.5">US (EU-US DPF, SCCs)</td>
                    <td className="px-3.5 py-2.5">Correspondence up to 24 months / legal claims</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">
                      Telegram (optional)
                    </td>
                    <td className="px-3.5 py-2.5">Technical notifications for contact form inquiries (when enabled)</td>
                    <td className="px-3.5 py-2.5">Outside EEA (per Telegram privacy policy)</td>
                    <td className="px-3.5 py-2.5">Until thread deletion / inquiry completion</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-[#6B7482]">
              Data in <code className="font-mono text-[#20252B]">localStorage</code> stays in your
              browser until cleared by you (e.g., via &ldquo;Privacy &amp; Cookie Choices → Manage
              local data&rdquo;). Transfers outside the EEA/UK/Switzerland rely on the EU-US Data
              Privacy Framework (DPF), EU Standard Contractual Clauses (SCCs), and the UK IDTA
              Addendum. Admin audit logs (<code className="font-mono text-[#20252B]">admin_audit_log</code>)
              are retained for at most 12 months.
            </p>
          </section>

          <section className="space-y-2.5 rounded-2xl border border-[#E98636]/30 bg-[#FAF8F4] p-5">
            <h2 className="text-base font-bold text-[#20252B]">
              4. Cookies, Google AdSense &amp; Consent Mode v2
            </h2>
            <p>
              Essential local storage (language, consent choice, drafts) operates without separate
              marketing consent. Optional advertising (
              <code className="font-mono text-xs text-[#20252B]">ad_storage</code>,{" "}
              <code className="font-mono text-xs text-[#20252B]">ad_user_data</code>,{" "}
              <code className="font-mono text-xs text-[#20252B]">ad_personalization</code>) and
              analytics (<code className="font-mono text-xs text-[#20252B]">analytics_storage</code>)
              default to <code className="font-mono text-xs text-[#20252B]">denied</code> and
              activate only after explicit opt-in in EEA/UK/Switzerland. Manage or withdraw consent
              anytime via <strong className="text-[#20252B]">Privacy &amp; Cookie Choices</strong>{" "}
              in the footer, at{" "}
              <a
                href="https://myadcenter.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                myadcenter.google.com
              </a>
              , or{" "}
              <a
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                aboutads.info/choices
              </a>
              .
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-[#20252B]">
              5. Your Global Privacy Rights &amp; Children&apos;s Privacy
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[#374151]">
              <li>
                <strong className="text-[#20252B]">EEA / Poland (GDPR Art. 15-22):</strong> Access,
                rectify, erase, restrict, portability, objection, withdraw consent, and complain to
                Polish <strong className="text-[#20252B]">UODO</strong> or your national DPA.
              </li>
              <li>
                <strong className="text-[#20252B]">United Kingdom (UK GDPR / PECR):</strong>{" "}
                Equivalent rights and complaint to the <strong className="text-[#20252B]">ICO</strong>.
              </li>
              <li>
                <strong className="text-[#20252B]">Switzerland (FADP / nDSG):</strong> Equivalent
                rights and complaint to the <strong className="text-[#20252B]">FDPIC</strong>.
              </li>
              <li>
                <strong className="text-[#20252B]">
                  United States (CCPA/CPRA, VCDPA, CPA, CTDPA, TDPSA):
                </strong>{" "}
                We do not sell personal information for money. Opt out of ad-sharing anytime via
                footer <strong className="text-[#20252B]">Privacy &amp; Cookie Choices</strong> (
                <em>Do Not Sell or Share</em>). We automatically honor browser{" "}
                <strong className="text-[#20252B]">Global Privacy Control (GPC)</strong> signals.
              </li>
              <li>
                <strong className="text-[#20252B]">
                  Brazil (LGPD), Canada (PIPEDA / Quebec Law 25), Australia &amp; Japan:
                </strong>{" "}
                Submit access, correction, deletion, or cross-border inquiry requests to{" "}
                <code className="font-mono text-xs text-[#20252B]">kontakt@calcupdf.com</code>.
              </li>
              <li>
                <strong className="text-[#20252B]">Children (COPPA / GDPR Art. 8):</strong> Intended
                for businesses and adults; we do not knowingly collect data from children under 16
                (13 in the US).
              </li>
            </ul>
            <footer className="border-t border-[#20252B]/10 pt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6B7482]">
              <span>
                See also:{" "}
                <Link
                  href="/en/terms"
                  className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
                >
                  Terms of Use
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
          </section>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
