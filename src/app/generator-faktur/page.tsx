import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { InvoicePageClient } from "./InvoicePageClient";

export const metadata: Metadata = {
  title: "Darmowy Generator Faktur VAT, Proforma, Rachunek i PO Online — CalcuPDF",
  description:
    "Wystaw fakturę VAT zgodnie z polskim prawem (art. 106e ustawy o VAT), fakturę proforma, rachunek (Receipt), zamówienie PO lub WZ w PDF i JPG — za darmo i bez rejestracji.",
  alternates: {
    canonical: "/generator-faktur",
  },
};

export default function GeneratorFakturPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3 group">
            <FoxLogo className="h-12 w-12" />
            <div className="leading-tight">
              <span className="block text-xl font-extrabold tracking-tight text-slate-900">
                Calcu<span className="text-amber-600">PDF</span>
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Generator Faktur VAT i Dokumentów
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Wszystkie 12 narzędzi
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <InvoicePageClient />

        <div className="mx-auto max-w-[1440px] px-4 pb-10 sm:px-8 space-y-8">
          <AdSlot variant="leaderboard" slotId="invoice-mid-leaderboard" />

          {/* Polish Legal SEO Guide (Art. 106e ustawy o VAT) */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              Co musi zawierać poprawna Faktura VAT w Polsce? (Art. 106e ustawy o VAT)
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3 text-xs text-slate-600 leading-relaxed">
              <div>
                <h3 className="font-bold text-slate-900 mb-1.5">
                  1. Dane identyfikacyjne i daty
                </h3>
                <p>
                  Każda faktura VAT musi zawierać datę wystawienia, kolejny
                  unikalny numer, miejsce wystawienia, datę dokonania lub
                  zakończenia dostawy/usługi (datę sprzedaży) oraz pełne dane
                  Sprzedawcy i Nabywcy wraz z numerami NIP.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1.5">
                  2. Rozbicie stawek VAT i kwota słownie
                </h3>
                <p>
                  Dokument wymaga wyszczególnienia ilości, ceny jednostkowej
                  netto, wartości netto, stawki podatku VAT (23%, 8%, 5%, 0% lub
                  zw.), kwoty podatku oraz sumy brutto. CalcuPDF automatycznie
                  generuje tabelę stawek VAT oraz kwotę do zapłaty słownie.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-1.5">
                  3. Płatność i zwolnienie z VAT
                </h3>
                <p>
                  Warto podać metodę płatności (przelew, gotówka, karta, BLIK),
                  termin płatności oraz numer konta bankowego. W polu Uwagi
                  możesz wpisać np. podstawę zwolnienia z VAT (art. 113 ust. 1)
                  lub dopisek „Mechanizm podzielonej płatności”.
                </p>
              </div>
            </div>
          </section>
        </div>
              <ToolGuide slug="generator-faktur" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
