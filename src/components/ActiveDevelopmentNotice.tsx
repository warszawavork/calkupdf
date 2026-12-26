import React from "react";
import { Info } from "lucide-react";

export function ActiveDevelopmentNotice({ lang = "pl" }: { lang?: "pl" | "en" }) {
  const pl = lang === "pl";
  return (
    <section
      aria-label={pl ? "Informacja o aktywnym rozwoju serwisu" : "Active product development notice"}
      className="rounded-2xl border border-[#E98636]/35 bg-[#FDF5EC] p-5 space-y-2.5 text-sm leading-relaxed text-[#20252B]"
    >
      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
        <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {pl ? "Status produktu i weryfikacja wyników" : "Product status & verification notice"}
        </span>
      </div>
      {pl ? (
        <>
          <p>
            CalcuPDF jest produktem aktywnie rozwijanym. Poszczególne funkcje mogą być modyfikowane,
            czasowo niedostępne lub zawierać błędy. Aktualna wersja serwisu nie stanowi ostatecznej,
            niezmiennej wersji produktu. W przypadku zauważenia błędów technicznych lub
            nieprawidłowego działania prosimy o kontakt pod adresem{" "}
            <a
              href="mailto:kontakt@calcupdf.com"
              className="font-bold text-[#A94D0E] underline underline-offset-2 hover:text-[#20252B]"
            >
              kontakt@calcupdf.com
            </a>
            .
          </p>
          <p className="text-xs text-[#4E5866]">
            Wszystkie wyniki obliczeń, kalkulacji, odpowiedzi AI oraz wygenerowane dokumenty (oferty,
            faktury, umowy, listy CMR i protokoły) mają charakter pomocniczy i wymagają weryfikacji
            użytkownika przed ich oficjalnym, księgowym lub prawnym wykorzystaniem. Powyższe
            informacje nie ograniczają ani nie wyłączają praw użytkowników wynikających z
            obowiązujących przepisów prawa.
          </p>
        </>
      ) : (
        <>
          <p>
            CalcuPDF is an actively developed product. Individual features may be modified,
            temporarily unavailable, or contain technical issues. The current version of the service
            does not represent a final, unchanging version of the product. If you notice any
            technical errors or unexpected behavior, please contact us at{" "}
            <a
              href="mailto:kontakt@calcupdf.com"
              className="font-bold text-[#A94D0E] underline underline-offset-2 hover:text-[#20252B]"
            >
              kontakt@calcupdf.com
            </a>
            .
          </p>
          <p className="text-xs text-[#4E5866]">
            All calculation results, AI assistant responses, and generated documents (quotes,
            invoices, contracts, CMR waybills, and protocols) are provided as practical tools and
            must be verified by the user before official, accounting, or legal use. This notice does
            not limit or exclude any user rights granted under applicable law.
          </p>
        </>
      )}
    </section>
  );
}
