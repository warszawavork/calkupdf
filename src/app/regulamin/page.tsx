import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Regulamin i Warunki Korzystania (UŚUDE, DSA, AI Act) — CalcuPDF",
  description:
    "Regulamin korzystania z darmowych generatorów PDF/JPG, wzorów dokumentów, kalkulatorów, konfiguratorów B2B oraz asystenta AI w serwisie CalcuPDF.",
  alternates: {
    canonical: "/regulamin",
    languages: {
      pl: "/regulamin",
      en: "/en/terms",
      "x-default": "/en/terms",
    },
  },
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
              Ostatnia aktualizacja: 22 grudnia 2026 r. ·{" "}
              <Link
                href="/en/terms"
                className="font-semibold text-slate-600 underline hover:text-amber-700"
              >
                English version (Terms of Use)
              </Link>
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">
              1. Postanowienia ogólne i punkt kontaktowy (UŚUDE / DSA art. 11–12)
            </h2>
            <p>
              Serwis <strong className="text-slate-950">CalcuPDF</strong> jest prowadzony przez osobę
              prywatną i udostępnia bezpłatne narzędzia internetowe do tworzenia dokumentów A4
              (PDF/JPG/XML KSeF FA(3)), wzorów pism i umów, kalkulacji budowlanych, finansowych i
              biznesowych oraz materiałów edukacyjnych na{" "}
              <Link
                href="/blog"
                className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
              >
                Blogu CalcuPDF
              </Link>
              . Pojedynczy punkt kontaktowy dla użytkowników, organów państwowych oraz zgłoszeń w
              ramach Aktu o usługach cyfrowych (Rozporządzenie UE 2022/2065 — DSA):{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-amber-700"
              >
                kontakt@calcupdf.com
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">
              2. Wymagania techniczne, Konto Firmowe i Konfiguratory B2B
            </h2>
            <p>
              Korzystanie wymaga urządzenia z dostępem do Internetu, aktualnej przeglądarki
              obsługującej JavaScript oraz pamięć lokalną (
              <code className="font-mono text-slate-900">localStorage</code>). W Trybie Gościa
              rejestracja nie jest wymagana. Dobrowolne logowanie Kontem Google umożliwia
              synchronizację ustawień firmy w chmurze Google (Firestore <code className="font-mono">eur3</code>)
              oraz dostęp do zamkniętych konfiguratorów B2B (dla uprawnionych adresów e-mail).
              Zrezygnować i trwale usunąć konto oraz dane z chmury można w każdej chwili bez okresu
              wypowiedzenia w zakładce <strong className="text-slate-950">Ustawienia Firmy</strong>.
            </p>
            <p>
              Jeśli podmiot B2B wykorzystuje prywatne konfiguratory CalcuPDF/Tally do zbierania
              danych osobowych swoich klientów końcowych, wymagane jest zawarcie umowy powierzenia
              przetwarzania danych (art. 28 RODO — DPA) poprzez kontakt{" "}
              <code className="font-mono">kontakt@calcupdf.com</code>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">
              3. Charakter pomocniczy i informacja o AI (EU AI Act art. 50)
            </h2>
            <p>
              Wszystkie generowane dokumenty (oferty art. 66 KC lub wyceny wstępne, faktury VAT wg
              art. 106e ustawy o VAT i Dyrektywy 2006/112/WE, proformy, rachunki, PO, WZ, listy CMR,
              umowy, protokoły, reklamacje), artykuły na blogu, kalkulacje (wynagrodzenia 2026,
              PCC-3, VAT, marża) oraz odpowiedzi asystenta{" "}
              <strong className="text-slate-950">„Lisek AI”</strong> (zautomatyzowany system
              sztucznej inteligencji w rozumieniu art. 50 Rozporządzenia UE 2024/1689) mają{" "}
              <strong className="text-slate-950">charakter wyłącznie pomocniczy i poglądowy</strong>.
              Nie stanowią porady prawnej, podatkowej ani księgowej. Użytkownik jest zobowiązany do
              samodzielnej weryfikacji poprawności dokumentów (w tym wysyłki faktur ustrukturyzowanych
              przez KSeF) przed oficjalnym użyciem.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">
              4. Własność intelektualna i licencja
            </h2>
            <p>
              Kod serwisu, projekt graficzny, marka CalcuPDF, artykuły oraz maskotka podlegają
              ochronie prawnoautorskiej. Użytkownik otrzymuje bezpłatną, niewyłączną licencję na
              korzystanie z narzędzi do własnych celów prywatnych i biznesowych (bez odsprzedaży
              serwisu). Użytkownik zachowuje pełne prawa do wprowadzonych danych, własnego logo,
              pieczątki, podpisu i wygenerowanych plików PDF/JPG/XML.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">
              5. Zgłaszanie bezprawnych treści (DSA art. 16–17) i zakazy
            </h2>
            <p>
              Zabronione jest dostarczanie treści bezprawnych, naruszających prawa osób trzecich
              lub zakłócających działanie serwisu (np. omijanie limitów API, wstrzykiwanie kodu).
              Zgłoszenia treści potencjalnie bezprawnych (art. 16 DSA) prosimy wysyłać na{" "}
              <a
                href="mailto:kontakt@calcupdf.com"
                className="font-semibold text-slate-900 underline underline-offset-2 hover:text-amber-700"
              >
                kontakt@calcupdf.com
              </a>{" "}
              z podaniem dokładnego adresu URL, uzasadnienia, danych kontaktowych zgłaszającego oraz
              oświadczenia o działaniu w dobrej wierze. Potwierdzamy odbiór i przekazujemy decyzję z
              uzasadnieniem (art. 17 DSA).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-950">
              6. Odpowiedzialność, reklamacje, prawo właściwe i zmiany
            </h2>
            <p>
              Narzędzia udostępniane są bezpłatnie z zachowaniem należytej staranności. Operator nie
              ponosi odpowiedzialności za decyzje finansowe, prawne ani podatkowe podjęte na
              podstawie wygenerowanych plików — z wyłączeniem szkody wyrządzonej umyślnie (art. 473
              § 2 KC) oraz bezwzględnie obowiązujących przepisów ochrony konsumentów.
            </p>
            <p>
              Reklamacje dotyczące działania serwisu rozpatrujemy w terminie do 14 dni od otrzymania
              zgłoszenia na <code className="font-mono">kontakt@calcupdf.com</code>. Prawem właściwym
              jest prawo polskie, z zastrzeżeniem że nie pozbawia to konsumentów ochrony wynikającej
              z bezwzględnie obowiązujących przepisów państwa ich miejsca zamieszkania (art. 6 ust. 2
              Rozporządzenia Rzym I). O istotnych zmianach Regulaminu informujemy poprzez
              zaktualizowaną datę publikacji oraz komunikat w serwisie (min. 14 dni naprzód dla
              zalogowanych użytkowników).
            </p>
          </section>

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
    </div>
  );
}
