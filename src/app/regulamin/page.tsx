import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";

export const metadata: Metadata = {
  title: "Regulamin i Warunki Korzystania (UŚUDE, DSA) — CalcuPDF",
  description:
    "Regulamin korzystania z darmowych generatorów PDF/JPG, wzorów dokumentów, kalkulatorów, konfiguratorów B2B i bloga w serwisie CalcuPDF.",
  alternates: { canonical: "/regulamin" },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <SiteNavbar />

      <main className="mx-auto max-w-4xl flex-1 px-4 py-10 sm:px-8 sm:py-14">
        <article className="rounded-3xl border border-slate-200/85 bg-white p-6 sm:p-10 card-3d space-y-5 text-sm text-slate-600 leading-relaxed">
          <header className="border-b border-slate-100 pb-5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
              Warunki Korzystania (Regulamin) — CalcuPDF
            </h1>
            <p className="mt-1.5 text-xs text-slate-400">
              Ostatnia aktualizacja: 22 grudnia 2026 r.
            </p>
          </header>

          <h2 className="text-base font-bold text-slate-950 pt-1">
            1. Postanowienia ogólne i punkt kontaktowy (UŚUDE / DSA)
          </h2>
          <p>
            Serwis <strong className="text-slate-950">CalcuPDF</strong> udostępnia bezpłatne narzędzia
            online działające w przeglądarce internetowej do tworzenia dokumentów A4 (PDF/JPG/XML KSeF),
            wzorów pism i umów, wykonywania kalkulacji budowlanych, finansowych i biznesowych oraz
            korzystania z bazy poradników na{" "}
            <Link
              href="/blog"
              className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
            >
              Blogu CalcuPDF
            </Link>
            . Kontakt z usługodawcą oraz wyznaczony punkt kontaktowy zgodnie z Aktem o usługach
            cyfrowych (Rozporządzenie UE 2022/2065 — DSA):{" "}
            <a
              href="mailto:kontakt@calcupdf.com"
              className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
            >
              kontakt@calcupdf.com
            </a>
            .
          </p>

          <h2 className="text-base font-bold text-slate-950 pt-2">
            2. Wymagania techniczne, Tryb Gościa, Konto Firmowe i Konfiguratory B2B
          </h2>
          <p>
            Do korzystania z serwisu wymagane jest urządzenie z dostępem do Internetu, aktualną
            przeglądarką internetową obsługującą JavaScript oraz pamięć lokalną (
            <code className="font-mono text-slate-900">localStorage</code>). Użytkownik może korzystać
            z serwisu bez rejestracji (Tryb Gościa) lub dobrowolnie zalogować się przy użyciu Konta
            Google w celu synchronizacji ustawień firmy, stylów, profili doradców i firmowego katalogu
            usług w chmurze oraz uzyskania indywidualnego dostępu do zamkniętej strefy konfiguratorów
            B2B (o ile jego adres e-mail Google został uprawniony). Użytkownik może w każdej chwili
            zrezygnować z usługi i trwale usunąć swoje dane z chmury w zakładce{" "}
            <strong className="text-slate-950">Ustawienia Firmy</strong>, bez okresu wypowiedzenia.
            Użytkownik zobowiązuje się do niedostarczania treści o charakterze bezprawnym oraz
            niekorzystania z serwisu w sposób zakłócający jego działanie.
          </p>

          <h2 className="text-base font-bold text-slate-950 pt-2">
            3. Charakter pomocniczy i brak porady prawnej / podatkowej
          </h2>
          <p>
            Wszystkie generowane w serwisie dokumenty (oferty w rozumieniu art. 66 KC lub wyceny
            wstępne, faktury VAT wg art. 106e ustawy o VAT i Dyrektywy 2006/112/WE, proformy, rachunki,
            zamówienia PO, WZ, listy CMR, umowy, protokoły, wezwania, reklamacje), artykuły na blogu,
            odpowiedzi Pomocnika AI „Lisek” oraz wyniki kalkulatorów (w tym wynagrodzeń, VAT, marży i
            materiałów) mają{" "}
            <strong className="text-slate-950">charakter wyłącznie pomocniczy i poglądowy</strong>. Nie
            stanowią porady prawnej, podatkowej ani księgowej. Użytkownik jest zobowiązany do
            samodzielnej weryfikacji ich poprawności merytorycznej, rachunkowej, prawnej i podatkowej
            (np. obowiązków KSeF, stawek VAT, potwierdzeń WDT czy terminów urzędowych) przed
            oficjalnym użyciem.
          </p>

          <h2 className="text-base font-bold text-slate-950 pt-2">
            4. Dostępność, odpowiedzialność i reklamacje
          </h2>
          <p>
            Narzędzia udostępniane są bezpłatnie w modelu „tak jak jest” (as-is). Usługodawca nie
            ponosi odpowiedzialności za decyzje finansowe, zakupowe, prawne lub podatkowe podjęte na
            podstawie wygenerowanych plików lub artykułów edukacyjnych. Uwagi, zgłoszenia naruszeń (DSA)
            oraz reklamacje dotyczące działania serwisu można zgłaszać na adres{" "}
            <strong className="text-slate-950">kontakt@calcupdf.com</strong>; zgłoszenia rozpatrywane
            są bez zbędnej zwłoki, nie później niż w terminie 14 dni.
          </p>

          <p className="border-t border-slate-100 pt-4 text-xs text-slate-500">
            Zasady przetwarzania danych osobowych i plików cookies opisuje{" "}
            <Link
              href="/polityka-prywatnosci"
              className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
            >
              Polityka Prywatności
            </Link>
            .
          </p>
        </article>
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
