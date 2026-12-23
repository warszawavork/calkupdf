import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Mail, Scale, ShieldCheck, Wrench } from "lucide-react";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { ContactFormClient } from "@/components/ContactFormClient";

export const metadata: Metadata = {
  title: "O nas, Redakcja i Kontakt — CalcuPDF",
  description:
    "Poznaj zespół, misję, standardy merytoryczne i politykę prywatności Local-First serwisu CalcuPDF. Kontakt w sprawach technicznych, redakcyjnych i RODO: kontakt@calcupdf.com.",
  alternates: {
    canonical: "/kontakt",
    languages: {
      pl: "/kontakt",
      en: "/en/contact",
      "x-default": "/en/contact",
    },
  },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="mx-auto max-w-4xl flex-1 px-4 py-10 sm:px-8 sm:py-14">
        <article className="rounded-3xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-10 card-3d space-y-7 text-sm text-slate-600 dark:text-[#B6C0D0] leading-relaxed">
          <header className="border-b border-slate-100 dark:border-white/[0.08] pb-5">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-[#E4AB52]">
              Transparentność · E-E-A-T · Kontakt
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-[#F4F5F7]">
              O nas, Redakcja i Kontakt — CalcuPDF
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-[#9CA6B8]">
              Narzędzia PDF/JPG, kalkulatory budowlano-finansowe oraz praktyczna
              baza wiedzy dla firm i wykonawców w Polsce i UE.
            </p>
          </header>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
              Nasza misja
            </h2>
            <p>
              <strong className="text-slate-950 dark:text-[#F4F5F7]">CalcuPDF</strong> powstał po to, aby przedsiębiorcy,
              ekipy remontowe, przewoźnicy, freelancerzy i osoby prywatne mogły
              przygotować estetyczny dokument A4 (ofertę handlową, fakturę VAT,
              list przewozowy CMR, protokół odbioru lub umowę kupna-sprzedaży)
              oraz rzetelnie wyliczyć koszty — w kilka minut, bez zakładania
              konta i bez przesyłania wrażliwych dokumentów na zewnętrzne
              serwery.
            </p>
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-500/25 bg-emerald-50/40 dark:bg-emerald-500/10 p-4">
              <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400 mb-2" />
              <h3 className="text-sm font-bold text-slate-950 dark:text-[#F4F5F7]">Local-First</h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-[#B6C0D0] leading-relaxed">
                Logo, dane firm i szkice pozostają wyłącznie w pamięci Twojej
                przeglądarki z pełnym eksportem kopii JSON i szyfrowanego sejfu .calcupdf.
              </p>
            </div>
            <div className="rounded-2xl border border-indigo-200/70 dark:border-indigo-400/25 bg-indigo-50/40 dark:bg-indigo-500/10 p-4">
              <BookOpen className="h-5 w-5 text-indigo-700 dark:text-indigo-300 mb-2" />
              <h3 className="text-sm font-bold text-slate-950 dark:text-[#F4F5F7]">Standardy treści</h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-[#B6C0D0] leading-relaxed">
                Poradniki na blogu opieramy na aktualnych aktach prawnych i
                praktycznych tabelach z jasnymi datami aktualizacji.
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200/70 dark:border-[#DFA44C]/30 bg-amber-50/40 dark:bg-[#DFA44C]/10 p-4">
              <Wrench className="h-5 w-5 text-amber-700 dark:text-[#E4AB52] mb-2" />
              <h3 className="text-sm font-bold text-slate-950 dark:text-[#F4F5F7]">Natychmiastowy eksport A4</h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-[#B6C0D0] leading-relaxed">
                Wszystkie narzędzia generują gotowe pliki PDF, JPG i XML KSeF
                bezpośrednio w przeglądarce — z opcjonalną synchronizacją w chmurze.
              </p>
            </div>
          </div>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
              Proces weryfikacji narzędzi i artykułów
            </h2>
            <p>
              Algorytmy kalkulatorów (m.in. wyliczanie VAT, marży, narzutu,
              walidacja NIP, PESEL, VIN, NRB mod-97, szkice XML KSeF FA(3))
              podlegają testom jednostkowym przed każdą publikacją. Poradniki w
              dziale{" "}
              <Link
                href="/blog"
                className="font-semibold text-slate-900 dark:text-[#F5DCAB] underline decoration-slate-300 dark:decoration-[#DFA44C]/50 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52]"
              >
                Blog i Poradniki
              </Link>{" "}
              są aktualizowane przy zmianach przepisów lub sugestiach
              czytelników. Jednocześnie podkreślamy, że treści i wzory mają
              charakter pomocniczy i edukacyjny — nie stanowią porady prawnej
              ani podatkowej.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#141923] p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <Mail className="mt-1 h-5 w-5 shrink-0 text-amber-600 dark:text-[#E4AB52]" />
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#9CA6B8]">
                  Bezpośredni kontakt z operatorem i redakcją
                </div>
                <a
                  href="mailto:kontakt@calcupdf.com"
                  className="block text-xl font-extrabold text-slate-950 dark:text-[#F4F5F7] hover:text-amber-700 dark:hover:text-[#E4AB52] transition-colors"
                >
                  kontakt@calcupdf.com
                </a>
                <p className="text-xs text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
                  Napisz w sprawach: propozycji nowych kalkulatorów lub wzorów
                  A4, poprawek merytorycznych do poradników na blogu, błędów
                  technicznych, współpracy, reklamacji oraz zapytań dotyczących
                  prywatności (RODO). Odpowiadamy bez zbędnej zwłoki (do 14 dni).
                </p>
              </div>
            </div>
          </section>

          <ContactFormClient />

          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 dark:border-white/[0.08] pt-5 text-xs">
            <div className="flex items-center gap-2 text-slate-500 dark:text-[#9CA6B8]">
              <Scale className="h-4 w-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
              <span>
                Dokumenty serwisu:{" "}
                <Link
                  href="/polityka-prywatnosci"
                  className="font-semibold text-slate-900 dark:text-[#F4F5F7] underline decoration-slate-300 dark:decoration-white/25 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52]"
                >
                  Polityka Prywatności
                </Link>{" "}
                ·{" "}
                <Link
                  href="/regulamin"
                  className="font-semibold text-slate-900 dark:text-[#F4F5F7] underline decoration-slate-300 dark:decoration-white/25 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52]"
                >
                  Regulamin
                </Link>
              </span>
            </div>

            <Link
              href="/blog"
              className="inline-flex items-center gap-1 font-bold text-slate-900 dark:text-[#F5DCAB] hover:text-amber-700 dark:hover:text-[#E4AB52]"
            >
              Przejdź do Bloga
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </footer>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
