import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";

export const metadata: Metadata = {
  title: "Polityka Prywatności i Cookies (RODO, Google AdSense) — CalcuPDF",
  description:
    "Polityka prywatności, zasady RODO/ePrivacy, informacje o plikach cookies reklamowych Google AdSense oraz działaniu narzędzi lokalnych i Pomocnika AI w CalcuPDF.",
  alternates: { canonical: "/polityka-prywatnosci" },
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="mx-auto max-w-4xl flex-1 px-4 py-10 sm:px-8 sm:py-14">
        <article className="rounded-3xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-10 card-3d space-y-5 text-sm text-slate-600 dark:text-[#B6C0D0] leading-relaxed">
          <header className="border-b border-slate-100 dark:border-white/[0.08] pb-5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-[#F4F5F7]">
              Polityka Prywatności i Cookies — CalcuPDF
            </h1>
            <p className="mt-1.5 text-xs text-slate-400 dark:text-[#8E98A8]">
              Ostatnia aktualizacja: 21 grudnia 2026 r.
            </p>
          </header>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
              1. Administrator danych i kontakt
            </h2>
            <p>
              Administratorem serwisu <strong className="text-slate-950 dark:text-[#F4F5F7]">CalcuPDF</strong> jest jego
              operator dostępny pod adresem e-mail:{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-slate-900 dark:text-[#F5DCAB] underline decoration-slate-300 dark:decoration-[#DFA44C]/50 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52]"
              >
                kontakt@calcupdf.com
              </a>
              . Korzystanie z generatorów, kalkulatorów i bloga nie wymaga
              rejestracji ani podawania danych osobowych na serwerze.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
              2. Tryb Gościa (Local-First) oraz dobrowolne Konto Firmowe (Chmura Google)
            </h2>
            <p>
              W domyślnym <strong className="text-slate-950 dark:text-[#F4F5F7]">Trybie Gościa</strong> (bez logowania)
              wszystkie dane wpisywane do generatorów ofert, faktur (w tym szkiców XML KSeF FA(3)), listów
              przewozowych CMR, umów, protokołów oraz kalkulatorów — w tym wgrane logo firmy, znak wodny i podpis
              odręczny — są przetwarzane wyłącznie lokalnie w Twojej przeglądarce i nie są przesyłane na serwery
              CalcuPDF.
            </p>
            <p>
              Jeżeli użytkownik <strong className="text-slate-950 dark:text-[#F4F5F7]">dobrowolnie zaloguje się przez Konto Google</strong>{" "}
              (usługa <strong className="text-slate-950 dark:text-[#F4F5F7]">Google Firebase Authentication</strong>) oraz włączy synchronizację
              ustawień firmy, dane profilu firmy (nazwa, NIP, dane kontaktowe, styl, skompresowane logo, profile
              pracowników/doradców z podpisami oraz katalog usług) są zapisywane w europejskiej bazie{" "}
              <strong className="text-slate-950 dark:text-[#F4F5F7]">Google Cloud Firestore (region eur3 — Europa/EOG)</strong>{" "}
              wyłącznie w celu świadczenia usługi synchronizacji między urządzeniami (
              <strong className="text-slate-950 dark:text-[#F4F5F7]">art. 6 ust. 1 lit. b RODO</strong>). Dostęp do danych w bazie
              jest ściśle odizolowany regułami bezpieczeństwa wyłącznie do identyfikatora zalogowanego konta
              (<code className="font-mono text-slate-900">uid</code>). Same generowane dokumenty PDF/JPG nadal pozostają
              lokalnie w przeglądarce użytkownika. W każdej chwili możesz pobrać kopię JSON (art. 20 RODO) lub trwale
              usunąć dane z chmury jednym kliknięciem w zakładce{" "}
              <Link href="/ustawienia-firmy" className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700">
                Ustawienia Firmy
              </Link>{" "}
              (art. 17 RODO).
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
              3. Pomocnik AI „Lisek” (/api/ai)
            </h2>
            <p>
              W przypadku dobrowolnego skorzystania z czatu „Lisek AI”, treść
              wysłanego pytania jest przekazywana przez punkt końcowy serwera (
              <code className="font-mono text-slate-900 dark:text-[#F5DCAB]">/api/ai</code>) do zewnętrznego dostawcy modelu językowego
              (Google Gemini lub Groq) wyłącznie w celu wygenerowania odpowiedzi
              nawigacyjnej. Prosimy nie wpisywać w czacie danych osobowych (np.
              PESEL, numerów dowodu, rachunków bankowych czy treści poufnych
              umów).
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
              4. Pamięć lokalna przeglądarki (localStorage)
            </h2>
            <p>
              Serwis zapisuje lokalnie na urządzeniu użytkownika wyłącznie:
              preferencję języka (PL/EN), stan zgody na pliki cookies, szkice i
              historię ostatnich dokumentów, lokalną książkę kontrahentów,
              własny styl oferty oraz skróty w Moim Biurku. Dobrowolne
              odnośniki do zewnętrznych rejestrów urzędowych (Biała Lista MF,
              VIES UE) otwierają się w nowej karcie bez przekazywania danych z
              formularza. W dowolnej chwili możesz pobrać kopię JSON lub usunąć
              wszystkie dane lokalne przyciskiem w oknie „Ustawienia prywatności
              / Cookies”.
            </p>
          </section>

          <section className="space-y-2.5 rounded-2xl border border-amber-200/75 dark:border-[#DFA44C]/30 bg-amber-50/35 dark:bg-[#DFA44C]/10 p-5">
            <h2 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
              5. Reklamy Google AdSense i pliki cookies podmiotów trzecich
            </h2>
            <p>
              Aby utrzymać darmowy dostęp do wszystkich narzędzi bez wymuszania
              konta, serwis może wyświetlać reklamy dostarczane przez zewnętrznych
              partnerów reklamowych, w tym <strong className="text-slate-950 dark:text-[#F4F5F7]">Google AdSense</strong>.
              Opcjonalne pliki cookies reklamowe oraz analityczne są uruchamiane
              w Europejskim Obszarze Gospodarczym (EOG) wyłącznie po uzyskaniu
              Twojej dobrowolnej zgody (<strong className="text-slate-950 dark:text-[#F4F5F7]">art. 6 ust. 1 lit. a RODO</strong>).
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-700 dark:text-[#C5CCD8]">
              <li>
                Dostawcy zewnętrzni, w tym <strong className="text-slate-950 dark:text-[#F4F5F7]">Google</strong>, używają
                plików cookies do wyświetlania reklam na podstawie wcześniejszych
                wizyt użytkownika w tej witrynie lub innych witrynach.
              </li>
              <li>
                Wykorzystanie plików cookies reklamowych przez Google umożliwia
                tej firmie i jej partnerom wyświetlanie użytkownikowi reklam na
                podstawie jego odwiedzin w CalcuPDF oraz innych serwisach w
                internecie.
              </li>
              <li>
                Użytkownik może w każdej chwili wycofać zgodę w ustawieniach
                cookies CalcuPDF lub zrezygnować z reklam spersonalizowanych
                Google w{" "}
                <a
                  href="https://myadcenter.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-900 dark:text-[#F5DCAB] underline decoration-slate-300 dark:decoration-[#DFA44C]/50 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52]"
                >
                  Moim centrum reklam (myadcenter.google.com)
                </a>{" "}
                oraz u innych dostawców na stronie{" "}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-900 dark:text-[#F5DCAB] underline decoration-slate-300 dark:decoration-[#DFA44C]/50 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52]"
                >
                  aboutads.info/choices
                </a>
                .
              </li>
              <li>
                Więcej informacji o przetwarzaniu danych przez Google znajdziesz
                w dokumentacji{" "}
                <a
                  href="https://policies.google.com/technologies/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-900 dark:text-[#F5DCAB] underline decoration-slate-300 dark:decoration-[#DFA44C]/50 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52]"
                >
                  Zasady reklam i prywatności Google
                </a>
                .
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
              6. Podstawy prawne (RODO) i prawa użytkownika
            </h2>
            <p>
              Hosting, sieć CDN oraz ochronę przed atakami DDoS zapewnia{" "}
              <strong className="text-slate-950 dark:text-[#F4F5F7]">Cloudflare, Inc.</strong> (przetwarzanie logów technicznych i adresu IP
              wyłącznie w celu zapewnienia bezpieczeństwa i ciągłości działania serwisu). Niezbędne przetwarzanie
              techniczne służące utrzymaniu działania serwisu oraz ochronie przed nadużyciami (np. tymczasowy limit
              zapytań do <code className="font-mono text-slate-900 dark:text-[#F5DCAB]">/api/ai</code> według adresu IP) opiera się na
              prawnie uzasadnionym interesie (
              <strong className="text-slate-950 dark:text-[#F4F5F7]">art. 6 ust. 1 lit. f RODO</strong>). Synchronizacja
              dobrowolnego Konta Firmowego w Google Firebase opiera się na wykonaniu umowy (
              <strong className="text-slate-950 dark:text-[#F4F5F7]">art. 6 ust. 1 lit. b RODO</strong>), a opcjonalne cookies
              reklamowe i analityczne wymagają zgody (
              <strong className="text-slate-950 dark:text-[#F4F5F7]">art. 6 ust. 1 lit. a RODO</strong>).
            </p>
            <p>
              Na podstawie art. 15–22 RODO przysługuje Ci prawo dostępu do
              danych, sprostowania, usunięcia, ograniczenia przetwarzania,
              wniesienia sprzeciwu, wycofania zgody w dowolnym momencie oraz
              złożenia skargi do{" "}
              <strong className="text-slate-950 dark:text-[#F4F5F7]">Prezesa Urzędu Ochrony Danych Osobowych (UODO)</strong>.
              Zobacz także nasz{" "}
              <Link
                href="/regulamin"
                className="font-semibold text-slate-900 dark:text-[#F5DCAB] underline decoration-slate-300 dark:decoration-[#DFA44C]/50 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52]"
              >
                Regulamin
              </Link>{" "}
              oraz stronę{" "}
              <Link
                href="/kontakt"
                className="font-semibold text-slate-900 dark:text-[#F5DCAB] underline decoration-slate-300 dark:decoration-[#DFA44C]/50 underline-offset-2 hover:text-amber-700 dark:hover:text-[#E4AB52]"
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
