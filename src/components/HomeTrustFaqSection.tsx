"use client";

import React from "react";
import Link from "next/link";
import { ChevronDown, Globe2, Mail, Scale, ShieldCheck } from "lucide-react";
import { Lang } from "@/lib/i18n";
import { getLocalizedRouteSet } from "@/lib/localeRouting";

interface HomeTrustFaqSectionProps {
  lang: Lang;
}

/**
 * Editorial E-E-A-T, Polish/International Legal Transparency & Practical FAQ Section.
 * Covers everyday quoting, VAT/NIP rules, private-client offers, logo branding,
 * local-first privacy, and legal compliance with 100% CalcuPDF branding.
 */
export function HomeTrustFaqSection({ lang }: HomeTrustFaqSectionProps) {
  const pl = lang === "pl";
  const routes = getLocalizedRouteSet(lang);

  const faqs = pl
    ? [
        {
          q: "Jak zrobić ofertę handlową w PDF?",
          a: "Otwórz Generator Ofert, uzupełnij dane firmy, klienta oraz pozycje wyceny i kliknij „Pobierz PDF A4”. Plik zapisze się od razu na komputerze lub telefonie - jest ostry, czytelny i gotowy do wysłania mailem lub druku.",
        },
        {
          q: "Czy moje dokumenty i dane firmowe są bezpieczne?",
          a: "Tak. W trybie gościa szkice, logo, pieczątki, historia oraz generowanie PDF i JPG działają wyłącznie lokalnie w Twojej przeglądarce (localStorage) - bez zakładania konta. Dobrowolne funkcje sieciowe to Konto Firmowe Google (Firebase Firestore eur3), czat Lisek AI (/api/ai), formularze Tally B2B oraz zapytania MF/NBP.",
        },
        {
          q: "Czy oferta handlowa musi mieć NIP?",
          a: "Nie musi, ale przy ofercie dla firmy (B2B) warto wpisać NIP sprzedawcy i nabywcy - ułatwia to późniejsze wystawienie faktury VAT (w CalcuPDF zamienisz ofertę w fakturę jednym kliknięciem). Dla klienta prywatnego wystarczy imię, nazwisko i adres - pole NIP zostaw puste.",
        },
        {
          q: "Jak przygotować ofertę dla klienta prywatnego (konsumenta)?",
          a: "Podaj imię, nazwisko i adres klienta (bez NIP), pokaż wyraźnie końcową cenę brutto, opisz zakres prac prostym językiem oraz dopisz termin realizacji i warunki płatności. W generatorze Szybkiej Oferty i Indywidualnego Designu masz wszystkie te pola pod ręką.",
        },
        {
          q: "Jak długo powinna być ważna oferta handlowa?",
          a: "Najczęściej 7-30 dni (w generatorze ustawisz to jednym kliknięciem: 7, 14 lub 30 dni). Krótszy termin zachęca klienta do szybszej decyzji i chroni Twoją firmę przed nagłą zmianą cen materiałów.",
        },
        {
          q: "Czy podawać ceny netto czy brutto? Co jeśli jestem zwolniony z VAT?",
          a: "Najlepiej pokazać obie wartości - generator liczy Netto, VAT i Brutto automatycznie. Jeśli korzystasz ze zwolnienia z VAT, zaznacz w generatorze opcję „Zwolniony z VAT”, a oferta wyświetli jedną przejrzystą cenę oraz stosowną adnotację prawną (np. art. 113 ust. 1 i 9 ustawy o VAT).",
        },
        {
          q: "Czy mogę dodać własne logo, kolory, pieczątkę i podpis?",
          a: "Tak. W trybie Indywidualny Design wgraj logo w formacie PNG, JPG, SVG lub WebP - pojawi się w nagłówku oferty, a paletę kolorów dopasujesz do barw swojej marki. Możesz też dodać pieczątkę, znak wodny, podpis odręczny i zapisać własny styl na kolejne wyceny.",
        },
        {
          q: "Czy faktury VAT, KSeF FA(3), CMR i umowy spełniają wymogi prawne?",
          a: "Szablony odwzorowują standardowe układy i pola wynikające z polskiej ustawy o VAT (m.in. art. 106e, korekty 106j, zaliczki 106f, VAT marża 119/120), struktury KSeF FA(3) XML oraz Konwencji Genewskiej CMR 1956. Każdy wygenerowany plik ma charakter pomocniczy (wzór roboczy) i nie stanowi porady prawnej ani podatkowej - przed wysłaniem zweryfikuj dane.",
        },
        {
          q: "Jak przenieść zapisane dokumenty i szablony na inny komputer?",
          a: "W sekcji „Moje Biurko” kliknij „Dostosuj” i pobierz pełną kopię zapasową w pliku JSON (lub szyfrowanym sejfie .calcupdf), a następnie wczytaj ją w przeglądarce na innym urządzeniu.",
        },
      ]
    : [
        {
          q: "How do I create a business quote in PDF?",
          a: "Open the Offer Generator, fill in your company, client, and line items, then click “Download A4 PDF”. The crisp document saves instantly to your desktop or phone, ready to email or print.",
        },
        {
          q: "Do my documents and company data stay private?",
          a: "Yes - in guest mode your company details, logos, stamps, drafts, and local PDF/JPG export run strictly inside your browser (localStorage) with no signup required. Optional network features include Google Account sync (Firestore eur3), MF/NBP checks, Tally B2B forms, and Fox AI.",
        },
        {
          q: "Does a business quote require a Tax ID (NIP / VAT ID)?",
          a: "It is not mandatory, though adding Seller and Client Tax IDs is recommended for B2B quotes so converting to a VAT invoice takes one click. For private consumers, leave the client Tax ID blank and clearly show the gross total.",
        },
        {
          q: "How long should a quote stay valid?",
          a: "Usually 7-30 days. Shorter validity encourages faster client decisions and protects your business against material price shifts.",
        },
        {
          q: "Should I list net or gross prices - and what if I am VAT-exempt?",
          a: "Showing both is best, and CalcuPDF computes them automatically. If you are VAT-exempt, tick the “VAT Exempt” option to show a single clean price plus the legal exemption note.",
        },
        {
          q: "Can I upload my own logo and match brand colors?",
          a: "Yes. In Custom Design mode, upload a PNG, JPG, SVG, or WebP logo, match your brand color palette, configure a rubber stamp or watermark, and save your reusable style locally.",
        },
        {
          q: "Do VAT invoices, KSeF FA(3), CMR notes, and agreements comply with law?",
          a: "Templates mirror standard fields under Polish VAT law, KSeF FA(3) XML, and the 1956 Geneva CMR Convention. Exported files serve as drafting aids rather than formal legal or tax advice.",
        },
        {
          q: "How do I transfer saved documents and templates to another computer?",
          a: "Inside “My Desk”, click Customize to download a full JSON backup (or encrypted .calcupdf vault), then import that file in your browser on any other device.",
        },
      ];

  return (
    <section
      id="prawne-i-faq"
      className="mt-8 sm:mt-10 rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-8 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)]"
    >
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        {/* Left: Calm Legal & International Standards Overview */}
        <div className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#A94D0E] tabular-nums">
              06. {pl ? "Najczęstsze pytania · RODO · Standardy UE" : "FAQ · GDPR · EU Standards"}
            </p>
            <h2 className="mt-1.5 text-xl sm:text-2xl font-extrabold tracking-tight text-[#20252B]">
              {pl
                ? "Najczęczęstsze pytania, prawo i bezpieczeństwo danych".replace("Najczęczęstsze", "Najczęstsze")
                : "Frequently Asked Questions & Legal Scope"}
            </h2>
            <p className="mt-2 text-sm text-[#4E5866] leading-relaxed">
              {pl
                ? "Projektujemy CalcuPDF tak, aby tworzenie ofert, faktur i kosztorysów było błyskawiczne, zgodne z prawem i bezpieczne - bez przymusowej rejestracji."
                : "CalcuPDF is built for fast, honest local-first workflows aligned with European privacy law for businesses across Poland and the EU."}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div className="flex items-start gap-2.5 text-[13.5px] sm:text-sm text-[#4E5866]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4E4A]" />
                <span>
                  <strong className="text-[#20252B]">
                    {pl ? "RODO / Local-First:" : "GDPR / Local-First:"}
                  </strong>{" "}
                  {pl
                    ? "brak przymusowego konta, dokumenty powstają wyłącznie na Twoim urządzeniu."
                    : "no forced signup, documents are generated strictly on your device."}
                </span>
              </div>
              <div className="flex items-start gap-2.5 text-[13.5px] sm:text-sm text-[#4E5866]">
                <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" />
                <span>
                  <strong className="text-[#20252B]">
                    {pl ? "Standardy PL i UE:" : "PL & EU Standards:"}
                  </strong>{" "}
                  {pl
                    ? "oferty VAT / zwolnione z VAT, KSeF FA(3) XML i Konwencja CMR (1956)."
                    : "VAT / VAT-exempt quotes, KSeF FA(3) XML, and 1956 CMR Convention."}
                </span>
              </div>
              <div className="flex items-start gap-2.5 text-[13.5px] sm:text-sm text-[#4E5866]">
                <Scale className="mt-0.5 h-4 w-4 shrink-0 text-[#20252B]" />
                <span>
                  <strong className="text-[#20252B]">
                    {pl ? "Nota prawna:" : "Legal disclaimer:"}
                  </strong>{" "}
                  {pl
                    ? "wzory mają charakter pomocniczy (nie stanowią porady prawnej ani podatkowej)."
                    : "drafting aids only (not formal legal or tax advice)."}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#20252B]/10 pt-4 text-xs font-semibold">
            <a
              href="mailto:kontakt@calcupdf.com"
              className="inline-flex items-center gap-1.5 text-[#20252B] hover:text-[#A94D0E] transition-colors"
            >
              <Mail className="h-3.5 w-3.5 text-[#A94D0E]" />
              kontakt@calcupdf.com
            </a>
            <Link
              href={routes.contact}
              className="text-[#4E5866] hover:text-[#20252B] transition-colors"
            >
              {pl ? "Kontakt" : "Contact"}
            </Link>
            <Link
              href={routes.privacy}
              className="text-[#4E5866] hover:text-[#20252B] transition-colors"
            >
              {pl ? "Polityka Prywatności" : "Privacy Policy"}
            </Link>
            <Link
              href={routes.terms}
              className="text-[#4E5866] hover:text-[#20252B] transition-colors"
            >
              {pl ? "Regulamin" : "Terms"}
            </Link>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("calcupdf-open-consent"))}
              className="text-[#4E5866] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#20252B] transition-colors cursor-pointer"
            >
              {pl ? "Cookies" : "Cookies"}
            </button>
          </div>
        </div>

        {/* Right: Clean Expandable FAQ Accordion */}
        <div className="lg:col-span-7 divide-y divide-[#20252B]/10 border-t border-[#20252B]/10 lg:border-t-0 lg:border-l lg:pl-7">
          {faqs.map((item) => (
            <details
              key={item.q}
              className="group py-3 first:pt-0 last:pb-0 open:bg-[#FAF8F4] open:rounded-xl open:px-3.5 open:-mx-3.5 open:py-3 transition-colors"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-bold text-[#20252B] hover:text-[#A94D0E] transition-colors [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-[#6B7482] transition-transform duration-200 group-open:rotate-180 group-open:text-[#A94D0E] motion-reduce:transition-none" />
              </summary>
              <p className="mt-2 pr-4 text-[13px] sm:text-sm text-[#4E5866] leading-relaxed">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
