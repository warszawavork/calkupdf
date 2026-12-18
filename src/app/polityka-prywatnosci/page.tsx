import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Polityka Prywatności — CalcuPDF",
  description:
    "Polityka prywatności i zasady przetwarzania plików cookies w serwisie CalcuPDF (architektura 100% Local-First w przeglądarce).",
  alternates: { canonical: "/polityka-prywatnosci" },
};

export default function PrivacyPolicyPage() {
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
            Polityka Prywatności CalcuPDF
          </h1>
          <p className="text-xs text-slate-400">Ostatnia aktualizacja: 2026</p>

          <h2 className="text-base font-bold text-slate-900 pt-2">
            1. Zasada Local-First (100% w przeglądarce)
          </h2>
          <p>
            Serwis <strong>CalcuPDF</strong> (<code>calcupdf.com</code>) został
            zaprojektowany z myślą o maksymalnej prywatności użytkowników.
            Wszystkie dane wpisywane do generatorów ofert, faktur, listów
            przewozowych CMR, protokołów oraz kalkulatorów — w tym wgrane logo
            firmy, znak wodny i podpis odręczny — są przetwarzane wyłącznie
            lokalnie w przeglądarce użytkownika i nie są przesyłane na serwery
            CalcuPDF.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">
            2. Pamięć lokalna przeglądarki (localStorage)
          </h2>
          <p>
            Funkcje takie jak zapis własnego stylu oferty, historia ostatnich
            dokumentów oraz wybór języka (PL/EN) korzystają z wbudowanej pamięci{" "}
            <code>localStorage</code> na Twoim urządzeniu. Użytkownik może w
            każdej chwili usunąć zapisane dane w ustawieniach przeglądarki lub
            przyciskiem resetu w aplikacji.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">
            3. Pliki cookies i reklamy (Google AdSense)
          </h2>
          <p>
            Serwis wykorzystuje pliki cookies w celu zapamiętania preferencji
            użytkownika oraz może wyświetlać reklamy dostarczane przez zewnętrznych
            partnerów, w tym Google AdSense. Google może używać plików cookie do
            wyświetlania reklam dopasowanych do wcześniejszych wizyt użytkownika
            w sieci. Użytkownik może w każdej chwili zarządzać zgodą na pliki
            cookies w ustawieniach swojej przeglądarki.
          </p>

          <h2 className="text-base font-bold text-slate-900 pt-2">
            4. Kontakt
          </h2>
          <p>
            W sprawach związanych z prywatnością prosimy o kontakt pod adresem:{" "}
            <strong>kontakt@calcupdf.com</strong>.
          </p>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
