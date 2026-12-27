import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Mail, Scale, ShieldCheck, Wrench } from "lucide-react";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { ActiveDevelopmentNotice } from "@/components/ActiveDevelopmentNotice";
import { ContactFormClient } from "@/components/ContactFormClient";
import { SITE_URL } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "O nas, Redakcja i Kontakt - CalcuPDF",
  description:
    "Poznaj misję, standardy merytoryczne i politykę prywatności Local-First serwisu CalcuPDF. Kontakt w sprawach technicznych, redakcyjnych i RODO: kontakt@calcupdf.com.",
  alternates: {
    canonical: "/kontakt",
    languages: {
      pl: "/kontakt",
      en: "/en/contact",
      "x-default": "/en/contact",
    },
  },
  openGraph: {
    locale: "pl_PL",
    siteName: "CalcuPDF",
    type: "website",
    title: "O nas, Redakcja i Kontakt - CalcuPDF",
    description:
      "Kontakt w sprawach technicznych, redakcyjnych, RODO i DSA: kontakt@calcupdf.com.",
    url: `${SITE_URL}/kontakt`,
    images: ["/assets/fox-logo-3d.jpg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "O nas i Kontakt - CalcuPDF",
    description:
      "Napisz do nas w sprawie narzędzi PDF, poradników na blogu lub RODO/DSA.",
    images: ["/assets/fox-logo-3d.jpg"],
  },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <SiteNavbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-8 sm:py-14">
        <article className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-10 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_18px_38px_-26px_rgba(32,37,43,0.14)] space-y-7 text-sm text-[#4E5866] leading-relaxed">
          <header className="border-b border-[#20252B]/10 pb-5">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E]">
              Transparentność · E-E-A-T · Kontakt
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
              O nas, Redakcja i Kontakt - CalcuPDF
            </h1>
            <p className="mt-2 max-w-[68ch] text-sm text-[#4E5866]">
              Narzędzia PDF/JPG, kalkulatory budowlano-finansowe oraz praktyczna
              baza wiedzy dla firm i wykonawców w Polsce i UE.
            </p>
          </header>

          <ActiveDevelopmentNotice lang="pl" />

          <section className="space-y-3 max-w-[68ch]">
            <h2 className="text-base font-extrabold text-[#20252B]">
              Nasza misja
            </h2>
            <p>
              <strong className="text-[#20252B]">CalcuPDF</strong> powstał po to, aby przedsiębiorcy,
              ekipy remontowe, przewoźnicy, freelancerzy i osoby prywatne mogły
              przygotować estetyczny dokument A4 (ofertę handlową, fakturę VAT,
              list przewozowy CMR, protokół odbioru lub umowę kupna-sprzedaży)
              oraz rzetelnie wyliczyć koszty - w kilka minut, bez zakładania
              konta i bez przesyłania wrażliwych dokumentów na zewnętrzne
              serwery.
            </p>
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/45 p-4">
              <ShieldCheck className="h-5 w-5 text-[#1F4E4A] mb-2" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-[#20252B]">Local-First</h3>
              <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                Logo, dane firm i szkice pozostają wyłącznie w pamięci Twojej
                przeglądarki z pełnym eksportem kopii JSON i szyfrowanego sejfu .calcupdf.
              </p>
            </div>
            <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
              <BookOpen className="h-5 w-5 text-[#20252B] mb-2" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-[#20252B]">Standardy treści</h3>
              <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                Poradniki na blogu opieramy na aktualnych aktach prawnych i
                praktycznych tabelach z jasnymi datami aktualizacji.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E98636]/35 bg-[#FDF1E5]/70 p-4">
              <Wrench className="h-5 w-5 text-[#A94D0E] mb-2" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-[#20252B]">Natychmiastowy eksport A4</h3>
              <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                Wszystkie narzędzia generują gotowe pliki PDF, JPG i XML KSeF
                bezpośrednio w przeglądarce - z opcjonalną synchronizacją w chmurze.
              </p>
            </div>
          </div>

          <section className="space-y-2.5 max-w-[68ch]">
            <h2 className="text-base font-extrabold text-[#20252B]">
              Proces weryfikacji narzędzi i artykułów
            </h2>
            <p>
              Algorytmy kalkulatorów (m.in. wyliczanie VAT, marży, narzutu,
              walidacja NIP, PESEL, VIN, NRB mod-97, szkice XML KSeF FA(3))
              podlegają testom jednostkowym przed każdą publikacją. Poradniki w
              dziale{" "}
              <Link
                href="/blog"
                className="font-bold text-[#20252B] underline decoration-[#20252B]/30 underline-offset-2 hover:text-[#A94D0E]"
              >
                Blog i Poradniki
              </Link>{" "}
              są aktualizowane przy zmianach przepisów lub sugestiach
              czytelników. Jednocześnie podkreślamy, że treści i wzory mają
              charakter pomocniczy i edukacyjny - nie stanowią porady prawnej
              ani podatkowej.
            </p>
          </section>

          <section className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-start gap-3 min-w-0">
                <Mail className="mt-1 h-5 w-5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#626C7A]">
                    Bezpośredni kontakt z operatorem i redakcją
                  </div>
                  <a
                    href="mailto:kontakt@calcupdf.com"
                    className="block text-xl font-extrabold text-[#20252B] hover:text-[#A94D0E] transition-colors"
                  >
                    kontakt@calcupdf.com
                  </a>
                  <p className="text-xs text-[#4E5866] leading-relaxed">
                    Napisz w sprawach: propozycji nowych kalkulatorów lub wzorów
                    A4, poprawek merytorycznych do poradników na blogu, błędów
                    technicznych, współpracy, reklamacji oraz zapytań dotyczących
                    prywatności (RODO / DSA). Odpowiadamy bez zbędnej zwłoki (do 14 dni).
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-end justify-center self-center sm:self-end">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-scenes/fox-scene-phone.jpg"
                  alt="Lisek CalcuPDF stojący z telefonem i kawą"
                  width={896}
                  height={1200}
                  loading="lazy"
                  decoding="async"
                  className="w-[108px] sm:w-[132px] h-auto object-contain mix-blend-multiply select-none pointer-events-none"
                />
              </div>
            </div>
          </section>

          <ContactFormClient initialLang="pl" />

          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[#20252B]/10 pt-5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#626C7A]">
              <Scale className="h-4 w-4 text-[#1F4E4A] shrink-0" aria-hidden="true" />
              <span>
                Dokumenty serwisu:{" "}
                <Link
                  href="/polityka-prywatnosci"
                  className="font-bold text-[#20252B] underline decoration-[#20252B]/30 underline-offset-2 hover:text-[#A94D0E]"
                >
                  Polityka Prywatności
                </Link>{" "}
                ·{" "}
                <Link
                  href="/regulamin"
                  className="font-bold text-[#20252B] underline decoration-[#20252B]/30 underline-offset-2 hover:text-[#A94D0E]"
                >
                  Regulamin
                </Link>
              </span>
            </div>

            <div className="flex items-center gap-4">
              <Link
                href="/en/contact"
                className="font-semibold text-[#626C7A] hover:text-[#20252B] underline underline-offset-2"
              >
                English version
              </Link>
              <Link
                href="/blog"
                className="inline-flex items-center gap-1 font-bold text-[#20252B] hover:text-[#A94D0E]"
              >
                <span>Przejdź do Bloga</span>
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
