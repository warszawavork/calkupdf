import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";

export const metadata: Metadata = {
  title: "Polityka Prywatności i Cookies (RODO, PKE, Google AdSense) — CalcuPDF",
  description:
    "Polityka prywatności, zasady RODO/ePrivacy, Prawa komunikacji elektronicznej (PKE), Google Consent Mode v2 i plików cookies Google AdSense w CalcuPDF.",
  alternates: { canonical: "/polityka-prywatnosci" },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <SiteNavbar />

      <main className="mx-auto max-w-4xl flex-1 px-4 py-10 sm:px-8 sm:py-14">
        <article className="rounded-3xl border border-slate-200/85 bg-white p-6 sm:p-10 card-3d space-y-5 text-sm text-slate-600 leading-relaxed">
          <header className="border-b border-slate-100 pb-5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
              Polityka Prywatności i Cookies — CalcuPDF
            </h1>
            <p className="mt-1.5 text-xs text-slate-400">
              Ostatnia aktualizacja: 22 grudnia 2026 r.
            </p>
          </header>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              1. Administrator danych i kontakt
            </h2>
            <p>
              Administratorem serwisu <strong className="text-slate-950">CalcuPDF</strong> jest jego
              operator dostępny pod adresem e-mail:{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
              >
                kontakt@calcupdf.com
              </a>
              . Korzystanie z publicznych generatorów, kalkulatorów i bloga nie wymaga
              rejestracji ani podawania danych osobowych na serwerze.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              2. Tryb Gościa (Local-First) oraz dobrowolne Konto Firmowe (Chmura Google)
            </h2>
            <p>
              W domyślnym <strong className="text-slate-950">Trybie Gościa</strong> (bez logowania)
              wszystkie dane wpisywane do generatorów ofert, faktur (w tym szkiców XML KSeF FA(3) oraz
              transakcji UE WDT / Reverse Charge), listów przewozowych CMR, umów, protokołów oraz
              kalkulatorów — w tym wgrane logo firmy, graficzny znak wodny i podpis odręczny — są
              przetwarzane wyłącznie lokalnie w Twojej przeglądarce i nie są przesyłane na serwery
              CalcuPDF.
            </p>
            <p>
              Jeżeli użytkownik{" "}
              <strong className="text-slate-950">dobrowolnie zaloguje się przez Konto Google</strong>{" "}
              (usługa <strong className="text-slate-950">Google Firebase Authentication</strong>) oraz
              włączy synchronizację ustawień firmy, dane profilu firmy (nazwa, NIP, dane kontaktowe,
              styl, skompresowane logo/znak wodny, profile pracowników/doradców z podpisami oraz
              katalog usług) są zapisywane w europejskiej bazie{" "}
              <strong className="text-slate-950">
                Google Cloud Firestore (region eur3 — Europa/EOG)
              </strong>{" "}
              wyłącznie w celu świadczenia usługi synchronizacji między urządzeniami (
              <strong className="text-slate-950">art. 6 ust. 1 lit. b RODO</strong>). Dostęp do
              danych w bazie jest ściśle odizolowany regułami bezpieczeństwa wyłącznie do identyfikatora
              zalogowanego konta (<code className="font-mono text-slate-900">uid</code>). Same
              generowane dokumenty PDF/JPG nadal pozostają lokalnie w przeglądarce użytkownika. W
              każdej chwili możesz pobrać kopię JSON (art. 20 RODO) lub trwale usunąć dane z chmury
              jednym kliknięciem w zakładce{" "}
              <Link
                href="/ustawienia-firmy"
                className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
              >
                Ustawienia Firmy
              </Link>{" "}
              (art. 17 RODO).
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              3. Prywatne konfiguratory B2B (Tally.so) oraz Pomocnik AI „Lisek” (/api/ai)
            </h2>
            <p>
              Zamknięte konfiguratory B2B dostępne dla uprawnionych kont Google mogą korzystać z
              osadzonych formularzy <strong className="text-slate-950">Tally (tally.so)</strong>.
              Przesłane odpowiedzi konfiguratora trafiają dobrowolnie do wystawcy formularza oraz
              opcjonalnie do europejskiej bazy Firestore w celu przygotowania wyceny/oferty dla klienta
              (art. 6 ust. 1 lit. b RODO).
            </p>
            <p>
              W przypadku dobrowolnego skorzystania z czatu „Lisek AI”, treść wysłanego pytania jest
              przekazywana przez punkt końcowy serwera (
              <code className="font-mono text-slate-900">/api/ai</code>) do zewnętrznego dostawcy
              modelu językowego (Google Gemini lub Groq) wyłącznie w celu wygenerowania odpowiedzi
              nawigacyjnej. Prosimy nie wpisywać w czacie danych osobowych (np. PESEL, numerów dowodu,
              rachunków bankowych czy treści poufnych umów).
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              4. Pamięć lokalna przeglądarki (localStorage) i art. 399 PKE
            </h2>
            <p>
              Zgodnie z <strong className="text-slate-950">art. 399 ust. 1–3 ustawy z dnia 12 lipca 2024 r. Prawo komunikacji elektronicznej (PKE)</strong>{" "}
              oraz przepisami ePrivacy, bez odrębnej zgody zapisywane są wyłącznie dane niezbędne do
              świadczenia żądanej usługi: preferencja języka (PL/EN), stan zgody na pliki cookies,
              szkice i historia ostatnich dokumentów, lokalna książka kontrahentów, styl oferty oraz
              skróty w Moim Biurku. Dobrowolne odnośniki do zewnętrznych rejestrów urzędowych (Biała
              Lista MF, VIES UE) otwierają się w nowej karcie bez przekazywania danych z formularza.
              W dowolnej chwili możesz pobrać kopię JSON lub wyczyścić pamięć lokalną w oknie
              „Ustawienia Cookies”.
            </p>
          </section>

          <section className="space-y-2.5 rounded-2xl border border-amber-200/75 bg-amber-50/35 p-5">
            <h2 className="text-base font-bold text-slate-950">
              5. Reklamy Google AdSense, Google Consent Mode v2 i cookies podmiotów trzecich
            </h2>
            <p>
              Aby utrzymać darmowy dostęp do wszystkich narzędzi bez wymuszania konta, serwis
              wyświetla reklamy dostarczane przez partnerów zewnętrznych, w tym{" "}
              <strong className="text-slate-950">Google AdSense</strong>. W Europejskim Obszarze
              Gospodarczym (EOG), Wielkiej Brytanii i Szwajcarii stosujemy{" "}
              <strong className="text-slate-950">Google Consent Mode v2</strong> (oraz mechanizm CMP
              zgodny z polityką zgody użytkowników w UE): opcjonalne cookies reklamowe i analityczne (
              <code className="font-mono text-xs">ad_storage</code>,{" "}
              <code className="font-mono text-xs">ad_user_data</code>,{" "}
              <code className="font-mono text-xs">ad_personalization</code>,{" "}
              <code className="font-mono text-xs">analytics_storage</code>) pozostają domyślnie
              zablokowane (<code>denied</code>) i uruchamiają się wyłącznie po wyrażeniu wyraźnej,
              dobrowolnej zgody (<strong className="text-slate-950">art. 6 ust. 1 lit. a RODO</strong>{" "}
              oraz <strong className="text-slate-950">art. 399 PKE</strong>).
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
              <li>
                Dostawcy zewnętrzni, w tym <strong className="text-slate-950">Google</strong>, używają
                plików cookies do wyświetlania reklam na podstawie wcześniejszych wizyt użytkownika w
                tej witrynie lub innych witrynach.
              </li>
              <li>
                Wybranie opcji „Tylko niezbędne” wyłącza personalizację reklam i cookies analityczne bez
                blokowania dostępu do generatorów i kalkulatorów.
              </li>
              <li>
                Użytkownik może w każdej chwili zmienić lub wycofać zgodę klikając „Ustawienia Cookies”
                w stopce strony lub zarządzać reklamami Google w{" "}
                <a
                  href="https://myadcenter.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
                >
                  Moim centrum reklam (myadcenter.google.com)
                </a>{" "}
                oraz na{" "}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
                >
                  aboutads.info/choices
                </a>
                .
              </li>
              <li>
                Szczegóły przetwarzania danych przez Google opisują{" "}
                <a
                  href="https://policies.google.com/technologies/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
                >
                  Zasady reklam i prywatności Google
                </a>
                .
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              6. Podstawy prawne (RODO) i prawa użytkownika
            </h2>
            <p>
              Hosting, sieć CDN oraz ochronę przed atakami DDoS zapewnia{" "}
              <strong className="text-slate-950">Cloudflare, Inc.</strong> (przetwarzanie logów
              technicznych i adresu IP wyłącznie w celu zapewnienia bezpieczeństwa i ciągłości
              działania serwisu). Niezbędne przetwarzanie techniczne (np. limit zapytań API według IP)
              opiera się na prawnie uzasadnionym interesie (
              <strong className="text-slate-950">art. 6 ust. 1 lit. f RODO</strong>). Synchronizacja
              Konta Firmowego w Google Firebase opiera się na wykonaniu umowy (
              <strong className="text-slate-950">art. 6 ust. 1 lit. b RODO</strong>), a opcjonalne
              cookies reklamowe i analityczne — na zgodzie (
              <strong className="text-slate-950">art. 6 ust. 1 lit. a RODO</strong>).
            </p>
            <p>
              Na podstawie art. 15–22 RODO przysługuje Ci prawo dostępu do danych, sprostowania,
              usunięcia, ograniczenia przetwarzania, przenoszenia danych, wniesienia sprzeciwu,
              wycofania zgody w dowolnym momencie oraz złożenia skargi do{" "}
              <strong className="text-slate-950">
                Prezesa Urzędu Ochrony Danych Osobowych (UODO, ul. Stawki 2, Warszawa)
              </strong>
              . Zobacz także nasz{" "}
              <Link
                href="/regulamin"
                className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
              >
                Regulamin
              </Link>{" "}
              oraz stronę{" "}
              <Link
                href="/kontakt"
                className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
              >
                O nas i Kontakt
              </Link>
              .
            </p>
          </section>
        </article>
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
