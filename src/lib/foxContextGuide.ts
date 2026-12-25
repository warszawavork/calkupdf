/**
 * Pure, deterministic contextual guide mapping for Lisek AI (FoxHelperWidget).
 * Adapts greeting, short tip, 2 quick-ask prompts, and 2 relevant next-step shortcuts
 * to the user's current route without adding fake AI claims or network calls.
 */

import type { Lang } from "./i18n";

export interface FoxContextLink {
  label: string;
  href: string;
}

export interface FoxContextGuide {
  sectionLabel: string;
  greeting: string;
  quickPrompts: readonly [string, string];
  links: readonly [FoxContextLink, FoxContextLink];
}

export function getFoxContextGuide(pathname: string | null | undefined, lang: Lang): FoxContextGuide {
  const path = (pathname || "/").split("?")[0] || "/";
  const pl = lang === "pl";

  if (path.startsWith("/generator-faktur")) {
    return pl
      ? {
          sectionLabel: "Generator Faktur + KSeF",
          greeting:
            "Pomogę przy fakturze VAT, korekcie, zaliczce lub szkicu KSeF FA(3) XML. Wybierz pytanie albo zapytaj własnymi słowami:",
          quickPrompts: [
            "Kiedy wystawić fakturę korygującą, a kiedy zaliczkową?",
            "Co sprawdzić przed eksportem szkicu XML FA(3)?",
          ],
          links: [
            { label: "Ustawienia Firmy (NIP, logo, konto)", href: "/ustawienia-firmy" },
            { label: "Generator Ofert Handlowych A4", href: "/generator-ofert" },
          ],
        }
      : {
          sectionLabel: "Invoice Generator + KSeF",
          greeting:
            "I can guide you through VAT invoices, corrections, advances, or KSeF FA(3) XML drafts. Pick a prompt or ask below:",
          quickPrompts: [
            "When should I issue a correction vs advance invoice?",
            "What should I double-check before exporting FA(3) XML?",
          ],
          links: [
            { label: "Company Settings (Tax ID, logo, bank)", href: "/ustawienia-firmy" },
            { label: "A4 Business Quote Generator", href: "/generator-ofert" },
          ],
        };
  }

  if (path.startsWith("/generator-ofert")) {
    return pl
      ? {
          sectionLabel: "Generator Ofert A4",
          greeting:
            "Tworzysz ofertę handlową A4. Możesz zapisać dane firmy raz, włączyć zwolnienie z VAT i pobrać PDF lub JPG:",
          quickPrompts: [
            "Jak przygotować ofertę bez VAT (art. 113)?",
            "Jak zapisać własne logo i katalog usług na kolejne wyceny?",
          ],
          links: [
            { label: "Przenieś wycenę do Faktury VAT", href: "/generator-faktur" },
            { label: "Kalkulator Marży, Narzutu i VAT", href: "/kalkulator-marzy-vat" },
          ],
        }
      : {
          sectionLabel: "A4 Quote Generator",
          greeting:
            "You are editing an A4 business quote. Save your company details once, toggle VAT exemption if needed, and export PDF or JPG:",
          quickPrompts: [
            "How do I create a VAT-exempt quote?",
            "How do I save my logo and service catalog for reuse?",
          ],
          links: [
            { label: "Open VAT Invoice Generator", href: "/generator-faktur" },
            { label: "Margin, Markup & VAT Calculator", href: "/kalkulator-marzy-vat" },
          ],
        };
  }

  if (path.startsWith("/generator-cmr")) {
    return pl
      ? {
          sectionLabel: "Generator CMR (TSL)",
          greeting:
            "Wypełniasz międzynarodowy list przewozowy CMR (pola 1-24). Możesz przełączyć język druku i wygenerować 4 oficjalne kopie:",
          quickPrompts: [
            "Jakie pola CMR są kluczowe przy transporcie międzynarodowym?",
            "Jak policzyć metry ładowne (LDM) dla palet EUR?",
          ],
          links: [
            { label: "Kalkulator Kosztów Transportu TSL", href: "/kalkulator-transportu" },
            { label: "Centrum Dokumentów A4", href: "/dokumenty" },
          ],
        }
      : {
          sectionLabel: "CMR Consignment Note",
          greeting:
            "You are preparing an international CMR note (boxes 1-24) with multi-language labels and 4 standard copy colors:",
          quickPrompts: [
            "Which CMR boxes are essential for cross-border freight?",
            "How do loading meters (LDM) work for Euro pallets?",
          ],
          links: [
            { label: "TSL Freight Cost Calculator", href: "/kalkulator-transportu" },
            { label: "A4 Document Center", href: "/dokumenty" },
          ],
        };
  }

  if (path.startsWith("/protokol-odbioru")) {
    return pl
      ? {
          sectionLabel: "Protokół Odbioru Prac",
          greeting:
            "Przygotowujesz protokół odbioru robót z checklistą i zdjęciami A4. Uzupełnij zakres prac i termin usunięcia usterek:",
          quickPrompts: [
            "Co wpisać w protokole przy odbiorze z usterkami?",
            "Ile zdjęć najlepiej dołączyć do dokumentacji A4?",
          ],
          links: [
            { label: "Generator Ofert i Kosztorysów", href: "/generator-ofert" },
            { label: "Generator Faktur VAT", href: "/generator-faktur" },
          ],
        }
      : {
          sectionLabel: "Work Handover Protocol",
          greeting:
            "Prepare a clear site acceptance protocol with a snag checklist and 4-photo A4 sheet:",
          quickPrompts: [
            "What should I note when defects are found at handover?",
            "How does the 4-photo A4 attachment sheet work?",
          ],
          links: [
            { label: "A4 Quote & Estimate Generator", href: "/generator-ofert" },
            { label: "VAT Invoice Generator", href: "/generator-faktur" },
          ],
        };
  }

  if (path.startsWith("/umowa-kupna-sprzedazy-samochodu")) {
    return pl
      ? {
          sectionLabel: "Umowa Samochodowa A4",
          greeting:
            "Przygotowujesz umowę sprzedaży pojazdu (PL, PL-DE lub PL-EN) wraz z gotowym zgłoszeniem zbycia dla urzędu i OC:",
          quickPrompts: [
            "Jakie terminy obowiązują po sprzedaży auta (WK, OC, PCC-3)?",
            "Kiedy warto użyć trybu pustych pól na Kupującego?",
          ],
          links: [
            { label: "Kalkulator Spalania i Raport EV", href: "/kalkulator-spalania" },
            { label: "Centrum Dokumentów A4", href: "/dokumenty" },
          ],
        }
      : {
          sectionLabel: "Car Sale Agreement",
          greeting:
            "Prepare a Polish or bilingual (PL-DE / PL-EN) vehicle sale contract plus the companion sale notice sheet:",
          quickPrompts: [
            "What deadlines apply after selling a car in Poland?",
            "When should I leave buyer fields blank for pen entry?",
          ],
          links: [
            { label: "Fuel & EV Consumption Calculator", href: "/kalkulator-spalania" },
            { label: "A4 Document Center", href: "/dokumenty" },
          ],
        };
  }

  if (path.startsWith("/asystenci-ai")) {
    return pl
      ? {
          sectionLabel: "Studio Asystentów AI",
          greeting:
            "Jesteś w Studio Asystentów AI. Skonfigurujesz tu rolę firmy, bazę wiedzy, przetestujesz rozmowy i włączysz link publiczny:",
          quickPrompts: [
            "Jak najlepiej przygotować bazę wiedzy dla asystenta firmy?",
            "Jak bezpiecznie udostępnić link publiczny klientom?",
          ],
          links: [
            { label: "Blog i poradniki CalcuPDF", href: "/blog" },
            { label: "Generator Ofert Handlowych A4", href: "/generator-ofert" },
          ],
        }
      : {
          sectionLabel: "AI Assistants Studio",
          greeting:
            "Configure your business assistant, upload knowledge base materials, test conversations, and publish a client link:",
          quickPrompts: [
            "How should I structure my assistant's knowledge base?",
            "How does the public assistant link work safely?",
          ],
          links: [
            { label: "CalcuPDF Blog & Guides", href: "/blog" },
            { label: "A4 Business Quote Generator", href: "/generator-ofert" },
          ],
        };
  }

  if (path.startsWith("/kalkulator")) {
    return pl
      ? {
          sectionLabel: "Kalkulatory CalcuPDF",
          greeting:
            "Wszystkie obliczenia działają lokalnie w przeglądarce i dają czysty raport A4 w PDF lub JPG. W czym pomóc?",
          quickPrompts: [
            "Który kalkulator wybrać do wyceny remontu lub budowy?",
            "Jak porównać UoP i B2B w kalkulatorze wynagrodzeń?",
          ],
          links: [
            { label: "Wszystkie Kalkulatory (9 narzędzi)", href: "/kalkulatory" },
            { label: "Generator Ofert Handlowych A4", href: "/generator-ofert" },
          ],
        }
      : {
          sectionLabel: "CalcuPDF Calculators",
          greeting:
            "All calculators run locally in your browser and export clean A4 PDF or JPG summaries. How can I help?",
          quickPrompts: [
            "Which calculator is best for renovation or house budgeting?",
            "How do I compare UoP and B2B in the salary calculator?",
          ],
          links: [
            { label: "All Calculators (9 tools)", href: "/kalkulatory" },
            { label: "A4 Business Quote Generator", href: "/generator-ofert" },
          ],
        };
  }

  if (path.startsWith("/blog")) {
    return pl
      ? {
          sectionLabel: "Blog i Poradniki",
          greeting:
            "Czytasz bazę wiedzy CalcuPDF. Mogę podpowiedzieć, które narzędzie lub wzór PDF pasuje do tego tematu:",
          quickPrompts: [
            "Jakie narzędzie w CalcuPDF pomaga w KSeF i fakturach?",
            "Pokaż najlepsze szablony dokumentów dla małej firmy.",
          ],
          links: [
            { label: "Centrum Dokumentów A4 (14 wzorów)", href: "/dokumenty" },
            { label: "Wszystkie Kalkulatory", href: "/kalkulatory" },
          ],
        }
      : {
          sectionLabel: "Blog & Guides",
          greeting:
            "Browsing CalcuPDF guides. I can point you straight to the matching A4 generator or calculator:",
          quickPrompts: [
            "Which CalcuPDF tool helps with KSeF and VAT invoices?",
            "Show the best document templates for small businesses.",
          ],
          links: [
            { label: "A4 Document Center (14 templates)", href: "/dokumenty" },
            { label: "All Calculators", href: "/kalkulatory" },
          ],
        };
  }

  if (path.startsWith("/dokumenty")) {
    return pl
      ? {
          sectionLabel: "Centrum Dokumentów A4",
          greeting:
            "Przeglądasz 14 wzorów dokumentów A4. Powiedz, jakiej umowy lub pisma szukasz, a wskażę właściwy generator:",
          quickPrompts: [
            "Który wzór wybrać do wynajmu mieszkania?",
            "Czym różni się zadatek od zaliczki w pokwitowaniu?",
          ],
          links: [
            { label: "Generator Ofert Handlowych A4", href: "/generator-ofert" },
            { label: "Generator Faktur VAT + KSeF", href: "/generator-faktur" },
          ],
        }
      : {
          sectionLabel: "A4 Document Center",
          greeting:
            "Browsing 14 A4 document templates. Tell me what agreement or form you need and I will guide you:",
          quickPrompts: [
            "Which template should I pick for an apartment lease?",
            "How do local drafts in My Desk work?",
          ],
          links: [
            { label: "A4 Business Quote Generator", href: "/generator-ofert" },
            { label: "VAT Invoice + KSeF Generator", href: "/generator-faktur" },
          ],
        };
  }

  // Default / Homepage
  return pl
    ? {
        sectionLabel: "Pomocnik narzędzi CalcuPDF",
        greeting:
          "Cześć! Jestem Lisek AI - pomocnik CalcuPDF. Zapytaj o dowolny generator, kalkulator albo wybierz szybki skrót:",
        quickPrompts: [
          "Jak wystawić ofertę lub fakturę bez zakładania konta?",
          "Które narzędzie wybrać do umowy najmu lub sprzedaży auta?",
        ],
        links: [
          { label: "Oferta / wycena handlowa A4", href: "/generator-ofert" },
          { label: "Faktura VAT, rachunek, proforma", href: "/generator-faktur" },
        ],
      }
    : {
        sectionLabel: "CalcuPDF Tool Assistant",
        greeting:
          "Hi! I am Fox AI - your CalcuPDF tool guide. Ask about any generator or calculator, or pick a shortcut:",
        quickPrompts: [
          "How do I create a quote or invoice without signing up?",
          "Which tool should I use for CMR or a car sale contract?",
        ],
        links: [
          { label: "Client quote / estimate A4", href: "/generator-ofert" },
          { label: "VAT invoice, receipt, proforma", href: "/generator-faktur" },
        ],
      };
}
