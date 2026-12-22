import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Polityka Prywatności i Cookies (RODO, PKE, UK, CH, CCPA/GPC, LGPD) — CalcuPDF",
  description:
    "Pełna polityka prywatności CalcuPDF: RODO/EOG, PKE art. 399, Google Consent Mode v2, podprocesorzy, transfery DPF/SCC, retencja, UK GDPR, Szwajcaria nDSG, USA CCPA/CPRA/GPC, Brazylia LGPD, Kanada PIPEDA.",
  alternates: {
    canonical: "/polityka-prywatnosci",
    languages: {
      pl: "/polityka-prywatnosci",
      en: "/en/privacy",
      "x-default": "/en/privacy",
    },
  },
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
              Ostatnia aktualizacja: 22 grudnia 2026 r. ·{" "}
              <Link
                href="/en/privacy"
                className="font-semibold text-slate-600 underline hover:text-amber-700"
              >
                English version (Global Privacy Policy)
              </Link>
            </p>
          </header>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              1. Administrator danych i punkt kontaktowy
            </h2>
            <p>
              Administratorem serwisu <strong className="text-slate-950">CalcuPDF</strong> (
              <code className="font-mono text-slate-900">calcupdf.com</code>) jest{" "}
              <strong className="text-slate-950">osoba prywatna</strong> (projekt niekomercyjny /
              niezarejestrowana działalność, brak NIP i wpisu do CEIDG/KRS). Kontakt we wszystkich
              sprawach związanych z ochroną danych osobowych (RODO, UK GDPR, nDSG, CCPA/CPRA, LGPD,
              PIPEDA), realizacją praw osób, których dane dotyczą oraz zgłoszeniami DSA:{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
              >
                kontakt@calcupdf.com
              </a>
              . Inspektor ochrony danych (IOD/DPO) nie został wyznaczony (brak obowiązku z art. 37
              RODO).
            </p>
            <p className="text-xs text-slate-500">
              W przypadku uzasadnionego żądania prawnego (np. formalnego wniosku RODO lub DSA) dane
              identyfikacyjne administratora udostępniane są bezpośrednio uprawnionemu wnioskodawcy
              lub organowi nadzorczemu.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              2. Tryb Gościa (Local-First), serwerowy PDF (/api/pdf) oraz Konto Firmowe (Chmura Google)
            </h2>
            <p>
              W domyślnym <strong className="text-slate-950">Trybie Gościa</strong> (bez logowania)
              szkice ofert, faktur (w tym XML KSeF FA(3) i transakcji UE), listów CMR, umów,
              protokołów, katalogu usług oraz logo/pieczątki zapisują się lokalnie w pamięci
              przeglądarki (<code className="font-mono text-slate-900">localStorage</code> /{" "}
              <code className="font-mono text-slate-900">IndexedDB</code>).
            </p>
            <p>
              <strong className="text-slate-950">Wyjątki sieciowe (wykonywane na żądanie użytkownika):</strong>
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
              <li>
                <strong>Wektorowy eksport PDF (<code className="font-mono text-xs">/api/pdf</code>):</strong>{" "}
                przy pobieraniu wektorowego pliku PDF A4 dane wyświetlane na dokumencie (wystawca,
                nabywca, pozycje, kwoty, opcjonalny IBAN/uwagi) są przetwarzane wyłącznie w pamięci
                operacyjnej serwera Cloudflare Workers w celu natychmiastowego zwrócenia pliku PDF i
                nie są zapisywane w bazie danych (art. 6 ust. 1 lit. b RODO). W przypadku błędu sieci
                PDF powstaje awaryjnie w samej przeglądarce.
              </li>
              <li>
                <strong>Rejestry urzędowe i kursy:</strong> zapytania do Białej Listy VAT MF (
                <code className="font-mono text-xs">/api/vat-check</code>) i kursów NBP (
                <code className="font-mono text-xs">/api/nbp</code>) są przekazywane wyłącznie w
                celu pobrania publicznych danych z <code className="font-mono text-xs">mf.gov.pl</code>{" "}
                i <code className="font-mono text-xs">api.nbp.pl</code> (linki VIES UE i MF otwierają
                się w nowej karcie).
              </li>
              <li>
                <strong>Dobrowolne Konto Firmowe (Google Firebase):</strong> po zalogowaniu przez
                Google (Firebase Authentication) i włączeniu synchronizacji dane profilu firmy
                (nazwa, NIP, kontakt, styl, skompresowane logo/znak wodny, doradcy/podpisy, katalog)
                są zapisywane w europejskiej bazie{" "}
                <strong>Google Cloud Firestore (region eur3 — Europa/EOG)</strong> (art. 6 ust. 1
                lit. b RODO). W zakładce{" "}
                <Link
                  href="/ustawienia-firmy"
                  className="font-semibold text-slate-900 underline underline-offset-2 hover:text-amber-700"
                >
                  Ustawienia Firmy
                </Link>{" "}
                możesz pobrać kopię JSON (art. 20 RODO) oraz trwale usunąć dane z chmury i konto
                logowania (art. 17 RODO).
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              3. Konfiguratory B2B (Tally BV) i Pomocnik AI „Lisek” (EU AI Act art. 50)
            </h2>
            <p>
              Zamknięte konfiguratory B2B (dostępne wyłącznie dla uprawnionych kont Google)
              wykorzystują osadzone formularze <strong>Tally BV (Belgia / UE)</strong>. Adres e-mail
              zalogowanego konta Google może być przekazany jako parametr identyfikacyjny
              formularza, a przesłane odpowiedzi trafiają do wystawcy oraz (gdy włączony jest
              webhook) do bazy Firestore w celu przygotowania wyceny (art. 6 ust. 1 lit. b RODO). Dla
              firm zewnętrznych przetwarzających dane swoich klientów w konfiguratorach CalcuPDF
              pełni rolę podmiotu przetwarzającego (umowa powierzenia DPA — art. 28 RODO — na żądanie
              przez <code className="font-mono text-xs">kontakt@calcupdf.com</code>).
            </p>
            <p>
              Asystent <strong>„Lisek AI”</strong> jest zautomatyzowanym systemem sztucznej
              inteligencji (zgodnie z art. 50 rozporządzenia UE 2024/1689 — EU AI Act). Wysłana
              wiadomość trafia przez <code className="font-mono text-slate-900">/api/ai</code> do
              zewnętrznego dostawcy modelu językowego działającego na{" "}
              <strong>darmowym planie API</strong> (<strong>Google Gemini API</strong> lub{" "}
              <strong>Groq, Inc.</strong>) wyłącznie w celu wygenerowania odpowiedzi nawigacyjnej.
              <strong> Bezwzględnie nie wpisuj w czacie żadnych danych osobowych</strong> (imion i
              nazwisk, e-maili, telefonów, PESEL, NIP, numerów dowodu, rachunków bankowych ani
              tajemnic przedsiębiorstwa) — na darmowym planie dostawcy spoza EOG/UK/CH mogą
              przetwarzać zapytania zgodnie ze swoimi warunkami (w tym w celach kontroli jakości lub
              ulepszania modeli). Czat dodatkowo ostrzega lokalnie przed wysłaniem typowych danych
              osobowych.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              4. Wykaz odbiorców (podprocesorów), transfery poza EOG i okresy retencji
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-900">
                  <tr>
                    <th className="px-3.5 py-2.5 font-bold">Podmiot / usługa</th>
                    <th className="px-3.5 py-2.5 font-bold">Cel</th>
                    <th className="px-3.5 py-2.5 font-bold">Lokalizacja / transfer</th>
                    <th className="px-3.5 py-2.5 font-bold">Okres retencji</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600">
                  <tr>
                    <td className="px-3.5 py-2 font-semibold text-slate-900">Cloudflare, Inc.</td>
                    <td className="px-3.5 py-2">Hosting, CDN, WAF, /api/pdf (RAM)</td>
                    <td className="px-3.5 py-2">Globalna sieć / USA (EU-US DPF, SCC)</td>
                    <td className="px-3.5 py-2">Logi tech. do 30 dni; PDF nietrwały</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-semibold text-slate-900">Google Firebase (Auth / Firestore)</td>
                    <td className="px-3.5 py-2">Opcjonalne logowanie Google i synchronizacja profilu</td>
                    <td className="px-3.5 py-2">Firestore: EOG (eur3); Auth: USA/EU (DPF, SCC)</td>
                    <td className="px-3.5 py-2">Do usunięcia konta przez użytkownika</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-semibold text-slate-900">Google AdSense / Funding Choices</td>
                    <td className="px-3.5 py-2">Reklamy (za zgodą w EOG/UK/CH)</td>
                    <td className="px-3.5 py-2">USA / UE (EU-US DPF, SCC)</td>
                    <td className="px-3.5 py-2">Wg polityki cookies Google</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-semibold text-slate-900">Google Gemini API / Groq, Inc.</td>
                    <td className="px-3.5 py-2">Dobrowolny czat nawigacyjny Lisek AI</td>
                    <td className="px-3.5 py-2">USA / UE (DPF / SCC)</td>
                    <td className="px-3.5 py-2">Tymczasowo wg polityki API dostawcy</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-semibold text-slate-900">Tally BV</td>
                    <td className="px-3.5 py-2">Zamknięte formularze konfiguratorów B2B</td>
                    <td className="px-3.5 py-2">Belgia / UE</td>
                    <td className="px-3.5 py-2">Do usunięcia zgłoszenia / zakończenia wyceny</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-semibold text-slate-900">Resend, Inc. (opcjonalnie)</td>
                    <td className="px-3.5 py-2">Przekazywanie wiadomości z formularza /kontakt</td>
                    <td className="px-3.5 py-2">USA (EU-US DPF, SCC)</td>
                    <td className="px-3.5 py-2">Korespondencja do 24 mies. / roszczenia</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500">
              Dane w <code className="font-mono">localStorage</code> pozostają w przeglądarce do
              momentu ich wyczyszczenia przez użytkownika (np. w oknie „Ustawienia Cookies →
              Zarządzaj danymi lokalnymi”). Dziennik administratora (
              <code className="font-mono">admin_audit_log</code>) przechowywany jest nie dłużej niż
              12 miesięcy lub do ręcznego wyczyszczenia.
            </p>
          </section>

          <section className="space-y-2.5 rounded-2xl border border-amber-200/75 bg-amber-50/35 p-5">
            <h2 className="text-base font-bold text-slate-950">
              5. Cookies (PKE art. 399), Google Consent Mode v2, profilowanie i IAB TCF
            </h2>
            <p>
              Zgodnie z <strong>art. 399 ustawy z 12 lipca 2024 r. Prawo komunikacji elektronicznej (PKE)</strong>{" "}
              bez zgody zapisywane są wyłącznie niezbędne dane funkcjonalne (język PL/EN, stan zgody,
              szkice w <code className="font-mono text-xs">localStorage</code>, bezpieczeństwo sesji).
              Opcjonalne cookies reklamowe (<code className="font-mono text-xs">ad_storage</code>,{" "}
              <code className="font-mono text-xs">ad_user_data</code>,{" "}
              <code className="font-mono text-xs">ad_personalization</code>) i analityczne (
              <code className="font-mono text-xs">analytics_storage</code>) pozostają domyślnie{" "}
              <code>denied</code> i włączają się wyłącznie po wyraźnej zgodzie (art. 6 ust. 1 lit. a
              RODO).
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
              <li>
                <strong>Profilowanie reklamowe (art. 13 ust. 2 lit. f RODO):</strong> wyłącznie po
                udzieleniu zgody marketingowej partnerzy reklamowi (Google AdSense) mogą dobierać
                reklamy na podstawie wcześniejszych wizyt. Serwis nie podejmuje zautomatyzowanych
                decyzji wywołujących skutki prawne wobec użytkowników.
              </li>
              <li>
                <strong>Cofnięcie zgody:</strong> w każdej chwili przez „Ustawienia Cookies” w stopce
                strony, a także w{" "}
                <a
                  href="https://myadcenter.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-900 underline underline-offset-2 hover:text-amber-700"
                >
                  myadcenter.google.com
                </a>
                ,{" "}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-900 underline underline-offset-2 hover:text-amber-700"
                >
                  aboutads.info/choices
                </a>{" "}
                oraz{" "}
                <a
                  href="https://policies.google.com/technologies/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-900 underline underline-offset-2 hover:text-amber-700"
                >
                  Zasadach reklam Google
                </a>
                .
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950">
              6. Prawa globalne (EOG/RODO, UK, Szwajcaria, USA CCPA/CPRA/GPC, Brazylia, Kanada, AU/JP)
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
              <li>
                <strong>Polska / UE / EOG (RODO art. 15–22):</strong> prawo dostępu, sprostowania,
                usunięcia, ograniczenia, przenoszenia, sprzeciwu, wycofania zgody oraz skargi do{" "}
                <strong>Prezesa UODO (ul. Stawki 2, Warszawa)</strong> lub organu nadzorczego w kraju
                zamieszkania.
              </li>
              <li>
                <strong>Wielka Brytania (UK GDPR / PECR):</strong> przysługują analogiczne prawa oraz
                skarga do <strong>Information Commissioner&apos;s Office (ICO)</strong>.
              </li>
              <li>
                <strong>Szwajcaria (nDSG / FADP):</strong> prawa dostępu, sprostowania, usunięcia i
                skarga do <strong>FDPIC (EDÖB)</strong>.
              </li>
              <li>
                <strong>USA — Kalifornia i stany z ustawami prywatności (CCPA/CPRA, VCDPA, CPA, CTDPA, TDPSA):</strong>{" "}
                nie sprzedajemy danych osobowych za wynagrodzeniem. Wykorzystanie cookies reklamowych
                można wyłączyć w każdym momencie przez przycisk „Ustawienia Cookies” w stopce
                (<em>Do Not Sell or Share</em>). Automatycznie respektujemy sygnał przeglądarki{" "}
                <strong>Global Privacy Control (GPC)</strong> — gdy jest aktywny, opcjonalne
                cookies reklamowe i analityczne pozostają zablokowane.
              </li>
              <li>
                <strong>Brazylia (LGPD), Kanada (PIPEDA / Quebec Law 25), Australia (Privacy Act 1988), Japonia (APPI):</strong>{" "}
                zapewniamy prawo dostępu, korekty, usunięcia i informacji o zagranicznych odbiorcach
                danych (powyżej) poprzez kontakt <code className="font-mono text-xs">kontakt@calcupdf.com</code>.
              </li>
              <li>
                <strong>Ochrona dzieci (RODO art. 8 / USA COPPA):</strong> serwis jest przeznaczony
                dla przedsiębiorców i osób pełnoletnich — nie zbieramy świadomie danych dzieci
                poniżej 16 lat (w USA: poniżej 13 lat).
              </li>
            </ul>
            <p className="pt-2">
              Zobacz również:{" "}
              <Link
                href="/regulamin"
                className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
              >
                Regulamin
              </Link>{" "}
              oraz{" "}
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
    </div>
  );
}
