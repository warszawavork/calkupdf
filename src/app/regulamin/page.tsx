import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Regulamin i Warunki Korzystania — CalcuPDF",
  description:
    "Regulamin korzystania z darmowych generatorów PDF/JPG i kalkulatorów w serwisie CalcuPDF.",
  alternates: { canonical: "/regulamin" },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-20 max-w-4xl items-center justify-between px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <FoxLogo className="h-10 w-10" />
            <span className="text-xl font-extrabold">
              Calcu<span className="text-amber-600">PDF</span>
            </span>
          </Link>
          <Link href="/" className="text-sm font-semibold text-slate-600 hover:text-slate-900">
            ← Wróć na stronę główną
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl flex-1 px-4 py-12 sm:px-8">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-5 text-sm text-slate-600 leading-relaxed">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Warunki Korzystania (Regulamin) — CalcuPDF
          </h1>
          <p className="text-xs text-slate-400">Ostatnia aktualizacja: 2026</p>

          <h2 className="text-base font-bold text-slate-900 pt-2">
            1. Postanowienia ogólne
          </h2>
          <p>
            Serwis <strong>CalcuPDF</strong> udostępnia bezpłatne narzędzia
            online działające w przeglądarce internetowej do tworzenia dokumentów
            A4 (PDF/JPG) oraz wykonywania kalkulacji budowlanych i biznesowych.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">
            2. Charakter pomocniczy i odpowiedzialność użytkownika
          </h2>
          <p>
            Wszystkie generowane w serwisie dokumenty (oferty, faktury,
            proformy, rachunki, zamówienia PO, listy CMR, protokoły) oraz wyniki
            kalkulatorów (płytki, farba, panele, marża, VAT) mają{" "}
            <strong>charakter wyłącznie pomocniczy i poglądowy</strong>.
            Użytkownik jest zobowiązany do samodzielnej weryfikacji ich
            poprawności merytorycznej, rachunkowej, prawnej i podatkowej przed
            oficjalnym użyciem, wysłaniem do klienta lub rozliczeniem.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">
            3. Brak gwarancji i dostępność
          </h2>
          <p>
            Narzędzia udostępniane są w modelu „tak jak jest” (as-is).
            Administrator nie ponosi odpowiedzialności za decyzje finansowe,
            zakupowe lub podatkowe podjęte na podstawie wygenerowanych plików.
          </p>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
