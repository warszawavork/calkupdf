import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { RelatedSeoCluster } from "@/components/RelatedSeoCluster";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { InvoicePageClient } from "./InvoicePageClient";

export const metadata: Metadata = {
  title: "Darmowy Generator Faktur VAT, Korygujących, Zaliczkowych, Marża i KSeF FA(3) — CalcuPDF",
  description:
    "Wystaw fakturę VAT, korygującą (art. 106j), zaliczkową (art. 106f), VAT marża (art. 119/120), proformę, rachunek lub WZ zgodnie z polskim prawem. Szkic XML KSeF FA(3), walidacja NIP/NRB (mod-97), książka kontrahentów i eksport A4 PDF/JPG.",
  alternates: {
    canonical: "/generator-faktur",
  },
};

export default function GeneratorFakturPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F6F5F2] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <InvoicePageClient />

        <div className="mx-auto max-w-[1440px] px-4 pt-4 pb-10 sm:px-6 space-y-8">
          <AdSlot variant="leaderboard" slotId="invoice-mid-leaderboard" />

          {/* Polish Legal Guide (Art. 106e Ustawy o VAT & Rozporządzenie MF) */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#10141B] p-6 sm:p-8 shadow-xs">
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-[#F6F5F2] mb-4">
              Co musi zawierać poprawna Faktura w Polsce? (Art. 106e ustawy o VAT i Rozporządzenie MF)
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3 text-sm text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-[#F6F5F2] mb-1.5">
                  1. Dane stron, numery NIP i daty
                </h3>
                <p>
                  Każda faktura wymaga kolejnego numeru, daty wystawienia, daty
                  dokonania dostawy lub wykonania usługi (o ile różni się od
                  daty wystawienia) oraz nazw, adresów i numerów NIP Sprzedawcy i
                  Nabywcy (przy osobie prywatnej NIP nabywcy nie jest wymagany).
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-[#F6F5F2] mb-1.5">
                  2. Stawki VAT, zwolnienie i waluty obce
                </h3>
                <p>
                  Dokument wykazuje wartość netto, stawkę i kwotę VAT w podziale
                  na stawki. W walucie obcej podatek VAT przelicza się na złote
                  (art. 106e ust. 11). Podatnik zwolniony z VAT wystawia
                  „Fakturę” ze wskazaniem podstawy prawnej (np. art. 113 ust. 1).
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-[#F6F5F2] mb-1.5">
                  3. Adnotacje ustawowe, KSeF FA(3) i prywatność
                </h3>
                <p>
                  W razie wymogu dodasz „Mechanizm podzielonej płatności”
                  (powyżej 15 000 zł brutto dla zał. 15), „Metodę kasową”,
                  „Odwrotne obciążenie”, a także wystawisz fakturę korygującą,
                  zaliczkową lub VAT marża. W zakładce „KSeF / XML” sprawdzisz
                  gotowość i pobierzesz szkic roboczy XML FA(3). Dane i książka
                  kontrahentów pozostają w 100% w Twojej przeglądarce.
                </p>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-200/80 pt-5">
              <div className="mb-3 text-xs font-semibold text-slate-700">
                Powiązane narzędzia do następnego kroku:
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/generator-ofert"
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#D5DCE6] transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
                >
                  Generator Ofert PDF
                </Link>
                <Link
                  href="/protokol-odbioru"
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#D5DCE6] transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
                >
                  Protokół Odbioru Prac
                </Link>
                <Link
                  href="/kalkulator-marzy-vat"
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#D5DCE6] transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
                >
                  Kalkulator Marży i VAT
                </Link>
                <Link
                  href="/dokumenty"
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#D5DCE6] transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
                >
                  Wszystkie dokumenty A4 →
                </Link>
              </div>
            </div>
          </section>
        </div>

        <ToolGuide slug="generator-faktur" />
      </main>

      <RelatedSeoCluster cluster="business" currentHref="/generator-faktur" />
      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
