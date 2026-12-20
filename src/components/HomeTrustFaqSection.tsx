"use client";

import React from "react";
import Link from "next/link";
import { ChevronDown, Globe2, Mail, Scale, ShieldCheck } from "lucide-react";
import { Lang } from "@/lib/i18n";

interface HomeTrustFaqSectionProps {
  lang: Lang;
}

/**
 * Editorial E-E-A-T, Polish/International Legal Transparency & FAQ Section.
 * Built for user trust, Google AdSense policy readiness, and GDPR clarity
 * without clutter or unverified claims.
 */
export function HomeTrustFaqSection({ lang }: HomeTrustFaqSectionProps) {
  const pl = lang === "pl";

  const faqs = pl
    ? [
        {
          q: "Czy moje dokumenty, logo i dane klientów są wysyłane na serwer?",
          a: "Nie. Wszystkie generatory i kalkulatory CalcuPDF działają lokalnie w Twojej przeglądarce — dane firm, szkice, logo, pieczątki i historia zapisują się wyłącznie w pamięci urządzenia (localStorage). Jedynym wyjątkiem jest dobrowolne wysłanie pytania w czacie Lisek AI (/api/ai), gdzie prosimy nie wpisywać danych osobowych. W każdej chwili możesz wyeksportować pełną kopię JSON lub jednym kliknięciem wyczyścić dane lokalne.",
        },
        {
          q: "Czy faktury VAT, KSeF FA(3), CMR i umowy spełniają wymogi prawne?",
          a: "Szablony odwzorowują standardowe układy i pola wynikające z polskiej ustawy o VAT (m.in. art. 106e, korekty 106j, zaliczki 106f, VAT marża 119/120), struktury KSeF FA(3) XML, Konwencji Genewskiej CMR 1956 (transport międzynarodowy) oraz najmu okazjonalnego. Każdy wygenerowany plik ma jednak charakter pomocniczy (wzór roboczy) i nie stanowi porady prawnej ani podatkowej — przed wysyłką lub księgowaniem zweryfikuj dane z księgowym lub prawnikiem.",
        },
        {
          q: "Dlaczego CalcuPDF jest darmowy i jak działają reklamy Google AdSense?",
          a: "Narzędzia podstawowe pozostają bezpłatne i bez rejestracji dzięki jasno oznaczonym, nieinwazyjnym miejscom reklamowym (Google AdSense) umieszczonym z dala od przycisków edycji i poza wydrukiem A4. Opcjonalne pliki cookies reklamowe i analityczne są uruchamiane wyłącznie po Twojej dobrowolnej zgodzie — wybór „Tylko niezbędne” nie ogranicza dostępu do żadnych generatorów.",
        },
        {
          q: "Jak przenieść zapisane szablony na inny komputer lub skontaktować się z nami?",
          a: "W sekcji „Moje Biurko” u góry strony możesz pobrać pełną kopię zapasową swoich profili, historii, kontrahentów i stylów w pliku JSON oraz wgrać ją na innym urządzeniu. W sprawach technicznych, uwag prawnych lub zgłoszeń RODO napisz bezpośrednio na adres kontakt@calcupdf.com.",
        },
      ]
    : [
        {
          q: "Are my documents, logo, and client details uploaded to a server?",
          a: "No. All CalcuPDF generators and calculators run locally inside your browser — company profiles, drafts, logos, stamps, and history stay strictly on your device (localStorage). The only exception is voluntarily chatting with Fox AI (/api/ai); please avoid entering personal data there. You can export a full JSON backup or clear local data anytime.",
        },
        {
          q: "Do VAT invoices, KSeF FA(3), CMR notes, and agreements comply with law?",
          a: "Templates mirror standard fields under Polish VAT law (incl. art. 106e, corrections 106j, advance 106f, margin scheme 119/120), KSeF FA(3) XML structure, the 1956 Geneva CMR Convention for international freight, and Polish residential leases. Every exported file is provided strictly as a drafting aid and does not constitute legal or tax advice — always verify figures and clauses before client delivery or tax filing.",
        },
        {
          q: "Why is CalcuPDF free and how do Google AdSense ads work?",
          a: "Core tools stay free without signup thanks to clearly labeled, non-intrusive ad slots (Google AdSense) placed well away from editor buttons and hidden from A4 printing. Optional advertising and analytics cookies run strictly with your consent — selecting “Essential only” never restricts access to any generator.",
        },
        {
          q: "How can I move saved templates to another device or reach the operator?",
          a: "Inside “My Desk” near the top of the page, export a complete JSON backup of your profiles, history, contractors, and brand styles and restore it on any browser. For technical help, legal notes, or GDPR inquiries, email kontakt@calcupdf.com.",
        },
      ];

  return (
    <section
      id="prawne-i-faq"
      className="mt-10 sm:mt-12 rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-8 card-3d"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Calm Legal & International Standards Overview */}
        <div className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-amber-700 dark:text-[#DFB36B] tabular-nums">
              06. {pl ? "Przejrzystość · RODO · Standardy UE" : "Transparency · GDPR · EU Standards"}
            </p>
            <h2 className="mt-1.5 text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              {pl
                ? "Pytania, prawo i bezpieczeństwo Twoich danych"
                : "Questions, Legal Scope & Privacy"}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
              {pl
                ? "Projektujemy CalcuPDF tak, aby narzędzia były uczciwe, zgodne z europejskim prawem prywatności i bezpieczne w codziennej pracy firm w Polsce i za granicą."
                : "CalcuPDF is built for honest local-first workflows aligned with European privacy law for businesses across Poland and the EU."}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div className="flex items-start gap-2.5 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  <strong className="text-slate-900 dark:text-[#F4F5F7]">
                    {pl ? "RODO / ePrivacy:" : "GDPR / ePrivacy:"}
                  </strong>{" "}
                  {pl
                    ? "brak przymusowego konta, równorzędna zgoda i odmowa cookies."
                    : "no forced signup, equal-weight Accept/Reject cookie controls."}
                </span>
              </div>
              <div className="flex items-start gap-2.5 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2]">
                <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-700 dark:text-sky-400" />
                <span>
                  <strong className="text-slate-900 dark:text-[#F4F5F7]">
                    {pl ? "Standardy PL i międzynarodowe:" : "PL & Cross-border:"}
                  </strong>{" "}
                  {pl
                    ? "KSeF FA(3) XML, VAT UE oraz Konwencja Genewska CMR (1956)."
                    : "KSeF FA(3) XML, EU VAT fields, and 1956 Geneva CMR Convention."}
                </span>
              </div>
              <div className="flex items-start gap-2.5 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2]">
                <Scale className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
                <span>
                  <strong className="text-slate-900 dark:text-[#F4F5F7]">
                    {pl ? "Nota prawna:" : "Legal disclaimer:"}
                  </strong>{" "}
                  {pl
                    ? "wzory mają charakter pomocniczy (nie stanowią porady prawnej)."
                    : "drafting aids only (not formal legal or tax advice)."}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 dark:border-white/[0.07] pt-4 text-xs font-semibold">
            <a
              href="mailto:kontakt@calcupdf.com"
              className="inline-flex items-center gap-1.5 text-slate-900 dark:text-[#F4F5F7] hover:text-amber-700 dark:hover:text-[#E4AB52] transition-colors"
            >
              <Mail className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
              kontakt@calcupdf.com
            </a>
            <Link
              href="/polityka-prywatnosci"
              className="text-slate-500 dark:text-[#9CA6B8] hover:text-slate-900 dark:hover:text-[#F4F5F7] transition-colors"
            >
              {pl ? "Polityka Prywatności" : "Privacy Policy"}
            </Link>
            <Link
              href="/regulamin"
              className="text-slate-500 dark:text-[#9CA6B8] hover:text-slate-900 dark:hover:text-[#F4F5F7] transition-colors"
            >
              {pl ? "Regulamin" : "Terms"}
            </Link>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("calcupdf-open-consent"))}
              className="text-slate-500 dark:text-[#9CA6B8] underline decoration-slate-300 dark:decoration-white/20 underline-offset-2 hover:text-slate-900 dark:hover:text-[#F4F5F7] transition-colors cursor-pointer"
            >
              {pl ? "Cookies" : "Cookies"}
            </button>
          </div>
        </div>

        {/* Right: Clean Expandable FAQ Accordion */}
        <div className="lg:col-span-7 divide-y divide-slate-200/80 dark:divide-white/[0.07] border-t border-slate-200/80 dark:border-white/[0.07] lg:border-t-0 lg:border-l lg:pl-8">
          {faqs.map((item) => (
            <details
              key={item.q}
              className="group py-3.5 first:pt-0 last:pb-0 open:bg-slate-50/70 dark:open:bg-white/[0.025] open:rounded-xl open:px-3.5 open:-mx-3.5 open:py-3.5 transition-colors"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-bold text-slate-900 dark:text-[#F4F5F7] hover:text-amber-800 dark:hover:text-[#F5DCAB] transition-colors [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 dark:text-[#7E899B] transition-transform duration-200 group-open:rotate-180 group-open:text-amber-700 dark:group-open:text-[#E4AB52]" />
              </summary>
              <p className="mt-2.5 pr-4 text-[13.5px] sm:text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
