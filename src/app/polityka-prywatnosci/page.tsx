import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { ActiveDevelopmentNotice } from "@/components/ActiveDevelopmentNotice";
import { SITE_URL } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "Polityka Prywatności i Cookies (RODO, PKE, UK, CH, CCPA/GPC, LGPD) - CalcuPDF",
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
  openGraph: {
    locale: "pl_PL",
    siteName: "CalcuPDF",
    type: "website",
    url: `${SITE_URL}/polityka-prywatnosci`,
    title: "Polityka Prywatności i Cookies - CalcuPDF",
    description:
      "Zasady Local-First, RODO, Google Consent Mode v2, lista podprocesorów oraz prawa prywatności w CalcuPDF.",
    images: [
      {
        url: "/assets/fox-logo-3d.jpg",
        width: 1024,
        height: 1024,
        alt: "CalcuPDF - Polityka Prywatności",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Polityka Prywatności i Cookies - CalcuPDF",
    description:
      "Transparentna informacja o danych lokalnych, chmurze Firebase eur3, podprocesorach i cookies.",
    images: ["/assets/fox-logo-3d.jpg"],
  },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <SiteNavbar />

      <main className="mx-auto max-w-4xl w-full flex-1 px-4 py-8 sm:px-8 sm:py-12">
        <article className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-10 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)] space-y-6 text-sm text-[#4E5866] leading-relaxed">
          <header className="border-b border-[#20252B]/10 pb-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E] mb-2">
              Prywatność i bezpieczeństwo danych
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
              Polityka Prywatności i Cookies - CalcuPDF
            </h1>
            <p className="mt-2 text-xs text-[#6B7482]">
              Ostatnia aktualizacja: 25 grudnia 2026 r. -{" "}
              <Link
                href="/en/privacy"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                English version (Global Privacy Policy)
              </Link>
            </p>
            <div className="mt-4 rounded-2xl border border-[#A94D0E]/35 bg-[#FDF5EC] px-4 py-3 text-xs leading-relaxed text-[#7F3609]">
              <strong>LEGAL REVIEW REQUIRED (Beta AI):</strong> Sekcja dotycząca modułu Asystenci AI oraz publicznych stron czatu (<code className="font-mono">/asystenci-ai</code>, <code className="font-mono">/a/[publicId]</code>) opisuje aktualną architekturę techniczną w wersji Beta i wymaga finalnego przeglądu prawnego przed szerokim uruchomieniem produkcyjnym.
            </div>
          </header>

          <ActiveDevelopmentNotice lang="pl" />

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-[#20252B]">
              1. Administrator danych i punkt kontaktowy
            </h2>
            <p>
              Administratorem serwisu <strong className="text-[#20252B]">CalcuPDF</strong> (
              <code className="font-mono text-xs text-[#20252B]">calcupdf.com</code>) jest{" "}
              <strong className="text-[#20252B]">osoba prywatna</strong> (projekt niekomercyjny /
              niezarejestrowana działalność, brak NIP i wpisu do CEIDG/KRS). Kontakt we wszystkich
              sprawach związanych z ochroną danych osobowych (RODO, UK GDPR, nDSG, CCPA/CPRA, LGPD,
              PIPEDA), realizacją praw osób, których dane dotyczą oraz zgłoszeniami DSA:{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                kontakt@calcupdf.com
              </a>
              . Inspektor ochrony danych (IOD/DPO) nie został wyznaczony (brak obowiązku z art. 37
              RODO).
            </p>
            <p className="text-xs text-[#6B7482]">
              W przypadku uzasadnionego żądania prawnego (np. formalnego wniosku RODO lub DSA) dane
              identyfikacyjne administratora udostępniane są bezpośrednio uprawnionemu wnioskodawcy
              lub organowi nadzorczemu.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-[#20252B]">
              2. Tryb Gościa (Local-First) oraz Konto Firmowe (Chmura Google)
            </h2>
            <p>
              W domyślnym <strong className="text-[#20252B]">Trybie Gościa</strong> (bez logowania)
              szkice ofert, faktur (w tym XML KSeF FA(3) i transakcji UE), listów CMR, umów,
              protokołów, katalogu usług oraz logo/pieczątki zapisują się lokalnie w pamięci
              przeglądarki (<code className="font-mono text-xs text-[#20252B]">localStorage</code> /{" "}
              <code className="font-mono text-xs text-[#20252B]">IndexedDB</code>).
            </p>
            <p>
              <strong className="text-[#20252B]">Wyjątki sieciowe (wykonywane na żądanie użytkownika):</strong>
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[#374151]">
              <li>
                <strong className="text-[#20252B]">Lokalny eksport PDF i JPG (100% Local-First):</strong>{" "}
                wszystkie pliki PDF i JPG są generowane bezpośrednio w Twojej przeglądarce - treść
                dokumentów nie jest wysyłana na serwer (dawny endpoint{" "}
                <code className="font-mono text-xs text-[#20252B]">/api/pdf</code> został wycofany ze statusem 410 Gone).
              </li>
              <li>
                <strong className="text-[#20252B]">Rejestry urzędowe i kursy:</strong> zapytania do Białej Listy VAT MF (
                <code className="font-mono text-xs text-[#20252B]">/api/vat-check</code>) i kursów NBP (
                <code className="font-mono text-xs text-[#20252B]">/api/nbp</code>) są przekazywane wyłącznie w
                celu pobrania publicznych danych z <code className="font-mono text-xs text-[#20252B]">mf.gov.pl</code>{" "}
                i <code className="font-mono text-xs text-[#20252B]">api.nbp.pl</code> (linki VIES UE i MF otwierają
                się w nowej karcie).
              </li>
              <li>
                <strong className="text-[#20252B]">Dobrowolne Konto Firmowe (Google Firebase):</strong> po zalogowaniu przez
                Google (Firebase Authentication) i włączeniu synchronizacji dane profilu firmy
                (nazwa, NIP, kontakt, styl, skompresowane logo/znak wodny, doradcy/podpisy, katalog)
                są zapisywane w europejskiej bazie{" "}
                <strong className="text-[#20252B]">Google Cloud Firestore (region eur3 - Europa/EOG)</strong> (art. 6 ust. 1
                lit. b RODO). W zakładce{" "}
                <Link
                  href="/ustawienia-firmy"
                  className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
                >
                  Ustawienia Firmy
                </Link>{" "}
                możesz pobrać kopię JSON (art. 20 RODO) oraz trwale usunąć dane z chmury i konto
                logowania (art. 17 RODO).
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-[#20252B]">
              3. Konfiguratory B2B (Tally BV) i Pomocnik AI „Lisek” (EU AI Act art. 50)
            </h2>
            <p>
              Zamknięte konfiguratory B2B (dostępne wyłącznie dla uprawnionych kont Google)
              wykorzystują osadzone formularze <strong className="text-[#20252B]">Tally BV (Belgia / UE)</strong>. Adres e-mail
              zalogowanego konta Google może być przekazany jako parametr identyfikacyjny
              formularza, a przesłane odpowiedzi trafiają do wystawcy oraz (gdy włączony jest
              webhook) do bazy Firestore w celu przygotowania wyceny (art. 6 ust. 1 lit. b RODO). Dla
              firm zewnętrznych przetwarzających dane swoich klientów w konfiguratorach CalcuPDF
              pełni rolę podmiotu przetwarzającego (umowa powierzenia DPA - art. 28 RODO - na żądanie
              przez <code className="font-mono text-xs text-[#20252B]">kontakt@calcupdf.com</code>).
            </p>
            <p>
              Asystent <strong className="text-[#20252B]">Lisek AI</strong> (<code className="font-mono text-xs text-[#20252B]">/api/ai</code>) oraz moduł{" "}
              <strong className="text-[#20252B]">Firmowi Asystenci AI</strong> (<code className="font-mono text-xs text-[#20252B]">/asystenci-ai</code>,{" "}
              <code className="font-mono text-xs text-[#20252B]">/a/[publicId]</code>) są zautomatyzowanymi systemami sztucznej inteligencji (zgodnie z art. 50 rozporządzenia UE 2024/1689 - EU AI Act).
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[#374151]">
              <li>
                <strong className="text-[#20252B]">Zewnętrzni dostawcy modeli AI:</strong> w zależności od aktywnej konfiguracji po stronie serwera (zarządzanej w centralnym Provider Managerze) treść zapytania oraz wybrane fragmenty kontekstu mogą być przekazywane przez API do skonfigurowanego dostawcy: <strong className="text-[#20252B]">Google Gemini API</strong>, <strong className="text-[#20252B]">Groq, Inc.</strong>, <strong className="text-[#20252B]">OpenRouter</strong> lub <strong className="text-[#20252B]">Cloudflare Workers AI</strong> wyłącznie w celu wygenerowania odpowiedzi.
              </li>
              <li>
                <strong className="text-[#20252B]">Baza wiedzy (RAG) w Assistant Studio:</strong> właściciel asystenta może dobrowolnie wgrać materiały firmowe (TXT, MD, CSV, DOCX, PDF z tekstem), które są dzielone na fragmenty i przypisane wyłącznie do konta Firebase UID właściciela. Nie należy wgrywać dokumentów zawierających hasła, dane kart płatniczych ani wrażliwe dane osób trzecich bez podstawy prawnej.
              </li>
              <li>
                <strong className="text-[#20252B]">Retencja rozmów Asystentów AI:</strong> właściciel wybiera tryb przechowywania rozmów: <code className="font-mono text-xs text-[#20252B]">none</code> (brak zapisu historii), <code className="font-mono text-xs text-[#20252B]">ephemeral</code> (tymczasowo do 2 godzin) lub <code className="font-mono text-xs text-[#20252B]">limited_24h</code> (maksymalnie 24 godziny).
              </li>
              <li>
                <strong className="text-[#20252B]">Dobrowolne formularze zapytania / kontaktu z człowiekiem:</strong> dane podane w formularzu kontaktowym asystenta (np. imię, e-mail, opis sprawy) są zapisywane w panelu spraw właściciela danego asystenta w celu obsługi zapytania (art. 6 ust. 1 lit. b lub f RODO).
              </li>
              <li>
                <strong className="text-[#20252B]">Ochrona danych w czacie:</strong> bezwzględnie nie wpisuj w oknie Liska AI ani w czacie publicznym haseł, kluczy API, numerów PESEL ani danych kart płatniczych. Lisek AI ostrzega lokalnie przed wysłaniem typowych danych osobowych.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-[#20252B]">
              4. Wykaz odbiorców (podprocesorów), transfery poza EOG i okresy retencji
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-[#20252B]/12">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-[#FAF8F4] text-[#20252B]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-bold">Podmiot / usługa</th>
                    <th className="px-3.5 py-2.5 font-bold">Cel</th>
                    <th className="px-3.5 py-2.5 font-bold">Lokalizacja / transfer</th>
                    <th className="px-3.5 py-2.5 font-bold">Okres retencji</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#20252B]/8 text-[#4E5866]">
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">Cloudflare, Inc.</td>
                    <td className="px-3.5 py-2.5">Hosting, CDN, WAF</td>
                    <td className="px-3.5 py-2.5">Globalna sieć / USA (EU-US DPF, SCC)</td>
                    <td className="px-3.5 py-2.5">Logi tech. do 30 dni</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">Google Firebase (Auth / Firestore)</td>
                    <td className="px-3.5 py-2.5">Opcjonalne logowanie Google i synchronizacja profilu</td>
                    <td className="px-3.5 py-2.5">Firestore: EOG (eur3); Auth: USA/EU (DPF, SCC)</td>
                    <td className="px-3.5 py-2.5">Do usunięcia konta przez użytkownika</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">Google AdSense / Funding Choices</td>
                    <td className="px-3.5 py-2.5">Reklamy (za zgodą w EOG/UK/CH)</td>
                    <td className="px-3.5 py-2.5">USA / UE (EU-US DPF, SCC)</td>
                    <td className="px-3.5 py-2.5">Wg polityki cookies Google</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">Dostawcy API AI (Google Gemini, Groq, OpenRouter, Cloudflare Workers AI)</td>
                    <td className="px-3.5 py-2.5">Dobrowolny czat Lisek AI oraz moduł Asystenci AI (wg aktywnej konfiguracji serwera)</td>
                    <td className="px-3.5 py-2.5">USA / UE / globalna sieć (DPF / SCC)</td>
                    <td className="px-3.5 py-2.5">Tymczasowo wg polityki API dostawcy; historia czatu wg retencji (none / 2h / 24h)</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">Tally BV</td>
                    <td className="px-3.5 py-2.5">Zamknięte formularze konfiguratorów B2B</td>
                    <td className="px-3.5 py-2.5">Belgia / UE</td>
                    <td className="px-3.5 py-2.5">Do usunięcia zgłoszenia / zakończenia wyceny</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">Resend, Inc. (opcjonalnie)</td>
                    <td className="px-3.5 py-2.5">Przekazywanie wiadomości z formularza /kontakt</td>
                    <td className="px-3.5 py-2.5">USA (EU-US DPF, SCC)</td>
                    <td className="px-3.5 py-2.5">Korespondencja do 24 mies. / roszczenia</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 font-semibold text-[#20252B]">Telegram (opcjonalnie)</td>
                    <td className="px-3.5 py-2.5">Powiadomienia techniczne z formularza /kontakt (gdy włączone)</td>
                    <td className="px-3.5 py-2.5">Poza EOG (wg polityki prywatności Telegram)</td>
                    <td className="px-3.5 py-2.5">Do usunięcia wątku / zakończenia obsługi</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-[#6B7482]">
              Dane w <code className="font-mono text-[#20252B]">localStorage</code> pozostają w przeglądarce do
              momentu ich wyczyszczenia przez użytkownika (np. w oknie „Ustawienia Cookies →
              Zarządzaj danymi lokalnymi”). Dziennik administratora (
              <code className="font-mono text-[#20252B]">admin_audit_log</code>) przechowywany jest nie dłużej niż
              12 miesięcy lub do ręcznego wyczyszczenia.
            </p>
          </section>

          <section className="space-y-2.5 rounded-2xl border border-[#E98636]/30 bg-[#FAF8F4] p-5">
            <h2 className="text-base font-bold text-[#20252B]">
              5. Cookies (PKE art. 399), Google Consent Mode v2, profilowanie i IAB TCF
            </h2>
            <p>
              Zgodnie z <strong className="text-[#20252B]">art. 399 ustawy z 12 lipca 2024 r. Prawo komunikacji elektronicznej (PKE)</strong>{" "}
              bez zgody zapisywane są wyłącznie niezbędne dane funkcjonalne (język PL/EN, stan zgody,
              szkice w <code className="font-mono text-xs text-[#20252B]">localStorage</code>, bezpieczeństwo sesji).
              Opcjonalne cookies reklamowe (<code className="font-mono text-xs text-[#20252B]">ad_storage</code>,{" "}
              <code className="font-mono text-xs text-[#20252B]">ad_user_data</code>,{" "}
              <code className="font-mono text-xs text-[#20252B]">ad_personalization</code>) i analityczne (
              <code className="font-mono text-xs text-[#20252B]">analytics_storage</code>) pozostają domyślnie{" "}
              <code className="font-mono text-xs text-[#20252B]">denied</code> i włączają się wyłącznie po wyraźnej zgodzie (art. 6 ust. 1 lit. a
              RODO).
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[#374151]">
              <li>
                <strong className="text-[#20252B]">Profilowanie reklamowe (art. 13 ust. 2 lit. f RODO):</strong> wyłącznie po
                udzieleniu zgody marketingowej partnerzy reklamowi (Google AdSense) mogą dobierać
                reklamy na podstawie wcześniejszych wizyt. Serwis nie podejmuje zautomatyzowanych
                decyzji wywołujących skutki prawne wobec użytkowników.
              </li>
              <li>
                <strong className="text-[#20252B]">Cofnięcie zgody:</strong> w każdej chwili przez „Ustawienia Cookies” w stopce
                strony, a także w{" "}
                <a
                  href="https://myadcenter.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
                >
                  myadcenter.google.com
                </a>
                ,{" "}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
                >
                  aboutads.info/choices
                </a>{" "}
                oraz{" "}
                <a
                  href="https://policies.google.com/technologies/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
                >
                  Zasadach reklam Google
                </a>
                .
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-[#20252B]">
              6. Prawa globalne (EOG/RODO, UK, Szwajcaria, USA CCPA/CPRA/GPC, Brazylia, Kanada, AU/JP)
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[#374151]">
              <li>
                <strong className="text-[#20252B]">Polska / UE / EOG (RODO art. 15-22):</strong> prawo dostępu, sprostowania,
                usunięcia, ograniczenia, przenoszenia, sprzeciwu, wycofania zgody oraz skargi do{" "}
                <strong className="text-[#20252B]">Prezesa UODO (ul. Stawki 2, Warszawa)</strong> lub organu nadzorczego w kraju
                zamieszkania.
              </li>
              <li>
                <strong className="text-[#20252B]">Wielka Brytania (UK GDPR / PECR):</strong> przysługują analogiczne prawa oraz
                skarga do <strong className="text-[#20252B]">Information Commissioner&apos;s Office (ICO)</strong>.
              </li>
              <li>
                <strong className="text-[#20252B]">Szwajcaria (nDSG / FADP):</strong> prawa dostępu, sprostowania, usunięcia i
                skarga do <strong className="text-[#20252B]">FDPIC (EDÖB)</strong>.
              </li>
              <li>
                <strong className="text-[#20252B]">USA - Kalifornia i stany z ustawami prywatności (CCPA/CPRA, VCDPA, CPA, CTDPA, TDPSA):</strong>{" "}
                nie sprzedajemy danych osobowych za wynagrodzeniem. Wykorzystanie cookies reklamowych
                można wyłączyć w każdym momencie przez przycisk „Ustawienia Cookies” w stopce
                (<em>Do Not Sell or Share</em>). Automatycznie respektujemy sygnał przeglądarki{" "}
                <strong className="text-[#20252B]">Global Privacy Control (GPC)</strong> - gdy jest aktywny, opcjonalne
                cookies reklamowe i analityczne pozostają zablokowane.
              </li>
              <li>
                <strong className="text-[#20252B]">Brazylia (LGPD), Kanada (PIPEDA / Quebec Law 25), Australia (Privacy Act 1988), Japonia (APPI):</strong>{" "}
                zapewniamy prawo dostępu, korekty, usunięcia i informacji o zagranicznych odbiorcach
                danych (powyżej) poprzez kontakt <code className="font-mono text-xs text-[#20252B]">kontakt@calcupdf.com</code>.
              </li>
              <li>
                <strong className="text-[#20252B]">Ochrona dzieci (RODO art. 8 / USA COPPA):</strong> serwis jest przeznaczony
                dla przedsiębiorców i osób pełnoletnich - nie zbieramy świadomie danych dzieci
                poniżej 16 lat (w USA: poniżej 13 lat).
              </li>
            </ul>
            <footer className="border-t border-[#20252B]/10 pt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6B7482]">
              <span>
                Zobacz również:{" "}
                <Link
                  href="/regulamin"
                  className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
                >
                  Regulamin
                </Link>
              </span>
              <Link
                href="/kontakt"
                className="font-semibold text-[#20252B] underline decoration-[#20252B]/25 underline-offset-2 hover:text-[#A94D0E]"
              >
                O nas i Kontakt
              </Link>
              <Link
                href="/blog"
                className="font-semibold text-[#A94D0E] underline decoration-[#A94D0E]/30 underline-offset-2 hover:text-[#20252B]"
              >
                Blog i Poradniki
              </Link>
            </footer>
          </section>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
