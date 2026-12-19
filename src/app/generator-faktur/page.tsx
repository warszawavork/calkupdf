import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import Link from "next/link";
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
      <SiteNavbar />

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
