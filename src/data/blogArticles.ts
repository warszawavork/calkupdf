export type BlogCategory =
  | "prawo-i-faktury"
  | "transport-i-umowy"
  | "budowa-i-wyceny"
  | "finanse-i-b2b";

export interface BlogCategoryMeta {
  id: BlogCategory;
  labelPl: string;
  labelEn: string;
  badgeClass: string;
  accentText: string;
}

export const BLOG_CATEGORIES: BlogCategoryMeta[] = [
  {
    id: "prawo-i-faktury",
    labelPl: "Prawo i Faktury",
    labelEn: "Law & Invoicing",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    accentText: "text-indigo-700",
  },
  {
    id: "transport-i-umowy",
    labelPl: "Transport i Umowy",
    labelEn: "Transport & Contracts",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200/80",
    accentText: "text-sky-700",
  },
  {
    id: "budowa-i-wyceny",
    labelPl: "Budowa i Wyceny",
    labelEn: "Construction & Estimates",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200/80",
    accentText: "text-amber-700",
  },
  {
    id: "finanse-i-b2b",
    labelPl: "Finanse i B2B",
    labelEn: "Finance & B2B",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    accentText: "text-emerald-700",
  },
];

export interface BlogSectionTable {
  headers: string[];
  rows: string[][];
}

export interface BlogSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: BlogSectionTable;
  callout?: {
    title: string;
    body: string;
  };
}

export interface BlogArticle {
  slug: string;
  category: BlogCategory;
  titlePl: string;
  titleEn: string;
  excerptPl: string;
  excerptEn: string;
  publishedAt: string; // ISO date YYYY-MM-DD
  updatedAt: string;   // ISO date YYYY-MM-DD
  readMinutes: number;
  author: string;
  featured?: boolean;
  relatedTool: {
    href: string;
    labelPl: string;
    labelEn: string;
    descPl: string;
    descEn: string;
  };
  secondaryTool?: {
    href: string;
    labelPl: string;
  };
  sources?: string[];
  sections: BlogSection[];
  keyTakeaways: string[];
}

/**
 * Original, thoroughly researched editorial articles supporting CalcuPDF's
 * practical calculators & document generators (E-E-A-T, SEO & AdSense quality).
 * Every legal/tax reference clearly reminds readers that articles are educational
 * guides and do not constitute formal legal or tax advice.
 */
export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: "ksef-fa3-faktura-vat-obowiazkowe-pola-2026",
    category: "prawo-i-faktury",
    titlePl:
      "Faktura VAT i KSeF FA(3) w 2026 roku — checklista obowiązkowych pól (art. 106e)",
    titleEn:
      "VAT Invoice & KSeF FA(3) in 2026 — Mandatory Fields Checklist (Art. 106e)",
    excerptPl:
      "Praktyczne zestawienie wymaganych elementów faktury VAT w Polsce, zasad przeliczania walut obcych po kursie NBP, mechanizmu podzielonej płatności (MPP) oraz przygotowania szkicu XML FA(3).",
    excerptEn:
      "Practical breakdown of required Polish VAT invoice fields, NBP foreign-currency conversion, split payment (MPP), and KSeF FA(3) XML preparation.",
    publishedAt: "2026-11-12",
    updatedAt: "2026-12-18",
    readMinutes: 7,
    author: "Redakcja CalcuPDF",
    featured: true,
    relatedTool: {
      href: "/generator-faktur",
      labelPl: "Otwórz Generator Faktur VAT + KSeF XML",
      labelEn: "Open VAT Invoice Generator",
      descPl:
        "Wystaw fakturę VAT, bez VAT, korygującą, zaliczkową lub VAT marża z walidacją NRB i eksportem szkicu FA(3) XML.",
      descEn:
        "Issue VAT, correction, advance, or margin-scheme invoices with NRB validation and FA(3) XML draft export.",
    },
    secondaryTool: {
      href: "/kalkulator-marzy-vat",
      labelPl: "Kalkulator Marży i VAT",
    },
    sources: [
      "Ustawa z dnia 11 marca 2004 r. o podatku od towarów i usług (art. 106e, art. 106f, art. 106j, art. 119, art. 120)",
      "Dokumentacja techniczna struktury logicznej KSeF FA(3) Ministerstwa Finansów",
      "Biała Lista podatników VAT (MF) oraz unijny system VIES",
    ],
    keyTakeaways: [
      "Brak prawidłowego NIP sprzedawcy/nabywcy, daty dostawy lub numeracji blokuje przyjęcie dokumentu w KSeF i utrudnia odliczenie VAT.",
      "Przy fakturze w walucie obcej (np. EUR, USD) kwota podatku VAT na fakturze wystawianej dla polskiego podmiotu musi zostać przeliczona na PLN.",
      "Jeżeli łączna kwota brutto przekracza 15 000 zł i dotyczy towarów/usług z załącznika nr 15 ustawy o VAT, należy oznaczyć MPP („mechanizm podzielonej płatności”).",
      "Faktura korygująca (art. 106j) zawsze wymaga numeru, daty i przyczyny korekty pierwotnego dokumentu.",
    ],
    sections: [
      {
        heading: "1. Podstawowe pola wymagane przez art. 106e ustawy o VAT",
        paragraphs: [
          "Poprawnie wystawiona faktura VAT to nie tylko estetyczny plik PDF wysyłany do klienta. W obrocie gospodarczym w Polsce oraz przy przygotowaniu pliku strukturalnego do Krajowego Systemu e-Faktur (KSeF FA(3)) dokument musi zawierać zestaw danych pozwalający urzędowi skarbowemu i działowi księgowości jednoznacznie zidentyfikować transakcję.",
          "Przed wysyłką pliku PDF lub XML warto przejść krótką listę kontrolną. Najwięcej błędów w praktyce mikrofirm dotyczy pominiętej daty zakończenia dostawy (gdy różni się od daty wystawienia), literówki w numerze rachunku bankowego (NRB) oraz nieprawidłowego opisu podstawy zwolnienia z VAT.",
        ],
        table: {
          headers: ["Element faktury", "Wymóg prawny / rola", "Najczęstszy błąd"],
          rows: [
            [
              "Data wystawienia i kolejny numer",
              "Jednoznaczna identyfikacja w serii chronologicznej",
              "Duplikat numeru lub przeskoki w numeracji miesięcznej",
            ],
            [
              "Dane stron oraz numery NIP",
              "Nazwa, adres i NIP sprzedawcy/nabywcy (lub VAT UE)",
              "Brak prefiksu PL przy transakcjach wewnątrzunijnych",
            ],
            [
              "Data dostawy lub wykonania usługi",
              "Wymagana, jeśli różni się od daty wystawienia",
              "Pominięcie pola przy usługach rozliczanych na koniec miesiąca",
            ],
            [
              "Wartości netto, stawka, kwota VAT i brutto",
              "Rozbicie na każdą zastosowaną stawkę (23%, 8%, 5%, 0%, zw.)",
              "Błędne zaokrąglenia groszowe między sumą pozycji a podsumowaniem",
            ],
            [
              "Podstawa prawna zwolnienia (zw.)",
              "Obowiązkowa przy fakturze bez VAT (np. art. 113 ust. 1)",
              "Pozostawienie pustego pola mimo stawki „zw.”",
            ],
          ],
        },
      },
      {
        heading: "2. Faktura w walucie obcej i przeliczenie VAT na złote (PLN)",
        paragraphs: [
          "Firmy współpracujące z zagranicznymi kontrahentami często wystawiają dokumenty w EUR, USD lub GBP. Zgodnie z art. 106e ust. 11 ustawy o VAT kwoty podatku wykazuje się w złotych polskich — nawet wtedy, gdy cała kwota do zapłaty widnieje w walucie obcej.",
          "Do przeliczenia standardowo stosuje się średni kurs NBP ogłoszony na ostatni dzień roboczy poprzedzający dzień powstania obowiązku podatkowego (lub wystawienia faktury w przypadkach określonych ustawą). Dobrą praktyką jest umieszczenie na dokumencie numeru tabeli i daty kursu NBP, co oszczędza czas księgowej i ogranicza pytania klienta.",
        ],
        callout: {
          title: "Wskazówka praktyczna dla eksportu i usług UE",
          body: "Zanim wystawisz fakturę z odwrotnym obciążeniem lub stawką 0% (WDT), sprawdź aktywność numeru VAT kontrahenta w europejskim systemie VIES oraz numer rachunku polskiego dostawcy na Białej Liście MF. W CalcuPDF znajdziesz bezpośrednie odnośniki do tych rejestrów.",
        },
      },
      {
        heading: "3. Rodzaje faktur specjalnych: korekta, zaliczka i VAT marża",
        paragraphs: [
          "Oprócz zwykłej faktury VAT w codziennej pracy przedsiębiorcy pojawiają się trzy szczególne tryby fakturowania, które różnią się strukturą w schemie KSeF FA(3) (pole RodzajFaktury: VAT, KOR, ZAL):",
        ],
        bullets: [
          "Faktura korygująca (art. 106j, KOR) — służy do poprawienia błędu w cenie, ilości, stawce VAT lub danych nabywcy. Musi przywoływać numer i datę faktury pierwotnej oraz przyczynę korekty.",
          "Faktura zaliczkowa (art. 106f, ZAL) — dokumentuje otrzymaną przedpłatę na poczet przyszłej dostawy lub usługi. Warto wyraźnie wskazać numer zamówienia/oferty oraz kwotę pozostałą do zapłaty.",
          "Faktura VAT marża (art. 119 / art. 120) — stosowana m.in. przy sprzedaży towarów używanych, antyków, dzieł sztuki i usług turystycznych. Na wydruku nie wykazuje się odrębnej kwoty podatku VAT od ceny sprzedaży, lecz zamieszcza odpowiednią adnotację ustawową.",
        ],
      },
      {
        heading: "4. Jak bezpiecznie testować szkic XML FA(3) przed wysyłką",
        paragraphs: [
          "Generowanie pliku XML lokalnie w przeglądarce pozwala sprawdzić strukturę pól, znaki specjalne (np. znak &, cudzysłowy w nazwach firm), poprawność NIP oraz spójność sum netto/VAT bez przesyłania danych klientów na zewnętrzne serwery.",
          "Pamiętaj, że lokalny szkic XML nie zastępuje oficjalnego wysłania ani nadania numeru KSeF — przed księgowaniem zawsze zweryfikuj dokument w swoim programie finansowo-księgowym lub w Aplikacji Podatnika KSeF Ministerstwa Finansów.",
        ],
      },
    ],
  },
  {
    slug: "list-przewozowy-cmr-pola-1-24-konwencja-genewska",
    category: "transport-i-umowy",
    titlePl:
      "List przewozowy CMR krok po kroku — jak wypełnić pola 1–24 zgodnie z Konwencją Genewską",
    titleEn:
      "CMR Consignment Note Guide — How to Fill Fields 1–24 Under the Geneva Convention",
    excerptPl:
      "Kompletny poradnik dla przewoźników, spedytorów i kierowców: kto odpowiada za które pola listu CMR, jakie znaczenie mają 4 kopie kolorystyczne oraz jak wpisać zastrzeżenia w polu 18.",
    excerptEn:
      "Complete guide for carriers, forwarders, and drivers covering CMR responsibility, the 4 color-coded copies, and carrier reservations in box 18.",
    publishedAt: "2026-11-18",
    updatedAt: "2026-12-19",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    featured: true,
    relatedTool: {
      href: "/generator-cmr",
      labelPl: "Otwórz Generator CMR (4 kopie PDF)",
      labelEn: "Open CMR Generator",
      descPl:
        "Wypełnij wszystkie pola 1–24 listu CMR, zapisz stały profil przewoźnika i wygeneruj 4 gotowe egzemplarze A4 do druku.",
      descEn:
        "Fill all CMR boxes 1–24, save your carrier profile locally, and print 4 color-coded A4 copies.",
    },
    secondaryTool: {
      href: "/kalkulator-transportu",
      labelPl: "Kalkulator Kosztów Transportu TSL",
    },
    sources: [
      "Konwencja o umowie międzynarodowego przewozu drogowego towarów (CMR), sporządzona w Genewie 19 maja 1956 r.",
      "Protokół z 1978 r. w sprawie limitów odpowiedzialności przewoźnika (SDR)",
    ],
    keyTakeaways: [
      "List przewozowy CMR stanowi dowód zawarcia umowy przewozu oraz przyjęcia towaru przez przewoźnika w określonym stanie.",
      "Kierowca ma obowiązek sprawdzić rzeczywistą liczbę paczek i widoczny stan opakowania — wszelkie zastrzeżenia wpisuje się w polu 18.",
      "Standardowy komplet składa się z 4 egzemplarzy: czerwonego (nadawca), niebieskiego (odbiorca), zielonego (przewoźnik) oraz czarnego/dodatkowego.",
    ],
    sections: [
      {
        heading: "1. Kiedy stosuje się międzynarodowy list przewozowy CMR?",
        paragraphs: [
          "Konwencja Genewska CMR z 1956 roku obowiązuje przy zarobkowym przewozie drogowym towarów, jeżeli miejsce przyjęcia przesyłki i miejsce jej wydania znajdują się w dwóch różnych krajach, z których co najmniej jeden jest stroną konwencji (co obejmuje praktycznie całą Europę).",
          "Choć brak listu CMR nie unieważnia samej umowy przewozu, to w praktyce jest on absolutnie niezbędny do rozliczeń podatkowych (stawka 0% VAT przy WDT jako dowód wywozu), postępowań ubezpieczeniowych OCP oraz kontroli drogowych służb granicznych.",
        ],
      },
      {
        heading: "2. Znaczenie czterech egzemplarzy (kolorów) listu CMR",
        paragraphs: [
          "Każda strona łańcucha transportowego otrzymuje właściwy egzemplarz listu przewozowego podpisany i opieczętowany przez uczestników operacji:",
        ],
        table: {
          headers: ["Kopia", "Kolor tradycyjny", "Przeznaczenie"],
          rows: [
            ["Kopia 1", "Czerwona", "Dla nadawcy — potwierdza przekazanie ładunku przewoźnikowi"],
            ["Kopia 2", "Niebieska", "Dla odbiorcy — podróżuje razem z towarem i jest przekazywana przy rozładunku"],
            ["Kopia 3", "Zielona", "Dla przewoźnika — podstawa do wystawienia faktury za fracht i dowód dostawy"],
            ["Kopia 4", "Czarna / szara", "Dodatkowa kopia administracyjna (np. dla spedycji lub archiwum celnego)"],
          ],
        },
      },
      {
        heading: "3. Kluczowe pola, na których najczęściej powstają spory",
        paragraphs: [
          "Z punktu widzenia ryzyka finansowego i odpowiedzialności z ubezpieczenia OCP najbardziej wrażliwe są pola 5–12 (opis ładunku i dokumentów załączonych), pole 18 (zastrzeżenia przewoźnika) oraz pola 22–24 (podpisy i daty nadania/odbioru).",
        ],
        bullets: [
          "Pole 1 i 2 (Nadawca i Odbiorca) — zawsze podawaj pełne nazwy podmiotów oraz dokładne adresy z kodem pocztowym i krajem.",
          "Pole 4 (Miejsce i data załadunku) — nie myl z siedzibą firmy nadawcy; liczy się faktyczny magazyn lub rampa.",
          "Pole 13 (Instrukcje nadawcy) — wpisz wymagania temperatury, zakaz piętrowania, odprawę celną lub numer awizacji.",
          "Pole 18 (Zastrzeżenia i uwagi przewoźnika) — jeśli nie mogłeś policzyć palet z uwagi na zaplombowaną naczepę lub zauważyłeś uszkodzony karton, wpisz to wyraźnie przed podpisaniem.",
          "Pole 24 (Potwierdzenie odbioru) — czytelny podpis, pieczątka odbiorcy, data i godzina rozładunku (kluczowe przy ewentualnych roszczeniach za opóźnienie lub postój).",
        ],
        callout: {
          title: "Brak zastrzeżeń w polu 18 działa na korzyść odbiorcy",
          body: "Zgodnie z art. 9 Konwencji CMR, jeżeli przewoźnik nie wpisał uzasadnionych zastrzeżeń, przyjmuje się domniemanie, że w momencie przyjęcia towar i jego opakowanie były w dobrym stanie, a liczba sztuk zgadzała się z treścią listu.",
        },
      },
      {
        heading: "4. Jak połączyć CMR z kontrolą opłacalności trasy",
        paragraphs: [
          "Zanim kierowca wyjedzie w trasę, przewoźnik powinien policzyć realny koszt kilometra: paliwo, opłaty drogowe (e-TOLL, Maut, winiety), wynagrodzenie/diety kierowcy, amortyzację/leasing oraz puste kilometry na dojazd. Dopiero po zestawieniu stawki frachtu z kosztem całkowitym widać rzeczywistą marżę na zleceniu.",
        ],
      },
    ],
  },
  {
    slug: "marza-narzut-i-vat-wzory-roznice-przyklady",
    category: "finanse-i-b2b",
    titlePl:
      "Marża a narzut i VAT — proste wzory, różnice oraz przykłady w codziennej wycenie",
    titleEn:
      "Margin vs Markup & VAT — Clear Formulas, Differences & Worked Examples",
    excerptPl:
      "Dlaczego 30% narzutu nie oznacza 30% marży? Wyjaśniamy najczęściej mylone wskaźniki handlowe wraz z tabelą szybkich przeliczeń i wskazówkami do ofertowania A4.",
    excerptEn:
      "Why a 30% markup is not a 30% margin. Clear pricing formulas, quick conversion table, and practical quoting tips.",
    publishedAt: "2026-11-24",
    updatedAt: "2026-12-19",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    featured: true,
    relatedTool: {
      href: "/kalkulator-marzy-vat",
      labelPl: "Otwórz Kalkulator Marży i VAT",
      labelEn: "Open Margin & VAT Calculator",
      descPl:
        "Przelicz natychmiast netto, brutto, zysk, marżę %, narzut % oraz pobierz czytelny raport kalkulacji PDF.",
      descEn:
        "Compute net, gross, profit, margin %, and markup % with instant PDF export.",
    },
    secondaryTool: {
      href: "/generator-ofert",
      labelPl: "Generator Ofert Handlowych A4",
    },
    keyTakeaways: [
      "Marża liczy się od ceny sprzedaży netto, natomiast narzut od ceny zakupu netto — przy tej samej kwocie zysku marża jest zawsze niższa niż narzut.",
      "Do wyznaczania zysku zawsze używaj cen netto, ponieważ VAT jest podatkiem przejściowym i nie stanowi Twojego przychodu.",
      "Narzut 100% (podwojenie ceny zakupu) odpowiada marży 50%.",
    ],
    sections: [
      {
        heading: "1. Najczęstszy błąd w wycenach: mylenie marży z narzutem",
        paragraphs: [
          "Właściciele sklepów internetowych, ekip remontowych i firm handlowych bardzo często zakładają, że doliczając 25% do ceny hurtowej, zarabiają „25% marży”. W rzeczywistości doliczenie 25% do zakupu to narzut — realna marża wyniesie wtedy tylko 20%.",
          "Różnica nabiera ogromnego znaczenia przy udzielaniu rabatów. Jeśli sprzedajesz towar z narzutem 25% (czyli marżą 20%) i dasz klientowi 20% rabatu od ceny sprzedaży, cały Twój zysk znika do zera.",
        ],
        table: {
          headers: ["Zysk / cena zakupu (netto)", "Narzut %", "Rzeczywista marża %", "Cena sprzedaży netto (przy zakupie 100 zł)"],
          rows: [
            ["15 zł na 100 zł", "15,0%", "13,04%", "115,00 zł"],
            ["25 zł na 100 zł", "25,0%", "20,00%", "125,00 zł"],
            ["30 zł na 100 zł", "30,0%", "23,08%", "130,00 zł"],
            ["50 zł na 100 zł", "50,0%", "33,33%", "150,00 zł"],
            ["100 zł na 100 zł", "100,0%", "50,00%", "200,00 zł"],
          ],
        },
      },
      {
        heading: "2. Wzory, które warto zapamiętać",
        paragraphs: [
          "Wszystkie poniższe obliczenia wykonuj zawsze na kwotach netto:",
        ],
        bullets: [
          "Narzut (%) = (Cena sprzedaży netto − Cena zakupu netto) / Cena zakupu netto × 100%",
          "Marża (%) = (Cena sprzedaży netto − Cena zakupu netto) / Cena sprzedaży netto × 100%",
          "Cena netto z brutto = Cena brutto / (1 + stawka VAT), np. dla 23% dzielimy przez 1,23",
          "Cena sprzedaży dla docelowej marży = Cena zakupu netto / (1 − marża dziesiętna)",
        ],
      },
      {
        heading: "3. Jak prezentować ceny klientowi na ofercie A4",
        paragraphs: [
          "Dla klientów biznesowych (B2B) standardem jest podawanie cen jednostkowych netto oraz oddzielnej kolumny stawki VAT i łącznego podsumowania brutto. Dla klientów indywidualnych (B2C) najważniejsza jest czytelna kwota brutto do zapłaty — dobrze, jeśli obejmuje również wyraźną informację o ewentualnym rabacie i terminie ważności oferty.",
        ],
      },
    ],
  },
  {
    slug: "ile-plytek-farby-i-paneli-kupic-zapas-na-docinki",
    category: "budowa-i-wyceny",
    titlePl:
      "Ile płytek, farby i paneli kupić? Praktyczna tabela zapasu na docinki (5–15%)",
    titleEn:
      "How Much Tile, Paint & Flooring to Buy? Practical Waste Factor Guide",
    excerptPl:
      "Jak uniknąć kosztownych przestojów na budowie z powodu jednej brakującej paczki glazury lub paneli. Praktyczne wskaźniki zapasu w zależności od układu i kształtu pomieszczenia.",
    excerptEn:
      "Avoid costly mid-renovation delays from running short by one box. Waste factors by pattern, room shape, and material.",
    publishedAt: "2026-12-01",
    updatedAt: "2026-12-19",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/kalkulator-plytek",
      labelPl: "Otwórz Kalkulator Płytek 3D → PDF",
      labelEn: "Open 3D Tile Calculator",
      descPl:
        "Zwizualizuj układ płytek na podłodze i ścianach w 3D, dobierz zapas % i przenieś gotowe pozycje do oferty A4.",
      descEn:
        "Preview tile layout in 3D, calculate boxes with waste %, and send straight to a quote.",
    },
    secondaryTool: {
      href: "/kalkulator-paneli",
      labelPl: "Kalkulator Paneli Podłogowych",
    },
    keyTakeaways: [
      "Dla klasycznego układu prostego przyjmij 8–10% zapasu, natomiast dla układów karo, jodełki i płytek wielkoformatowych bezpieczny zakres to 12–15%.",
      "Wszystkie paczki płytek i paneli zamawiaj z jednej partii produkcyjnej (odcienia/kalibru) — późniejsze dokupienie może różnić się tonacją.",
      "Przy malowaniu ścian odejmij powierzchnię dużych okien i drzwi, ale zawsze zaokrąglaj ilość farby w górę do pełnych pojemników.",
    ],
    sections: [
      {
        heading: "1. Tabela zalecanego zapasu na docinki dla materiałów wykończeniowych",
        paragraphs: [
          "Zapas na docinki nie jest stratą — to zabezpieczenie przed nieuniknionym cięciem przy ścianach, wnękach, ościeżach drzwi oraz przed ewentualnym uszkodzeniem podczas transportu lub wiercenia otworów pod gniazdka.",
        ],
        table: {
          headers: ["Materiał i sposób ułożenia", "Zalecany zapas", "Dodatkowa uwaga praktyczna"],
          rows: [
            ["Płytki — układ prosty (siatka)", "8–10%", "Wyższy zapas w małych łazienkach z wieloma wnękami"],
            ["Płytki — układ karo (45°) lub jodełka", "12–15%", "Każda krawędź ściany wymaga ukośnych docinek"],
            ["Płytki wielkoformatowe (np. 120×60 / 120×120)", "10–15%", "Trudniejsze ponowne wykorzystanie krótkich ścinków"],
            ["Panele laminowane / winylowe — prosto", "5–10%", "W korytarzach i skośnych pokojach bliżej 10%"],
            ["Panele / deski — jodełka francuska lub klasyczna", "12–15%", "Uwzględnij zapas na wymianę pojedynczej klepki w przyszłości"],
          ],
        },
      },
      {
        heading: "2. Jak realnie policzyć zapotrzebowanie na farbę",
        paragraphs: [
          "Wydajność podawana przez producenta (np. 10–14 m² z 1 litra) dotyczy zwykle gładkiego, zagruntowanego podłoża przy jednej warstwie. Jeśli ściana jest chłonna, ma świeżą gładź lub przechodzisz z ciemnego koloru na jasny, zaplanuj gruntowanie oraz minimum dwie warstwy kryjące.",
        ],
        bullets: [
          "Zmierz obwód pomieszczenia i pomnóż przez wysokość ścian.",
          "Odejmij powierzchnię dużych okien i drzwi wejściowych (małe otwory można pominąć jako naturalny zapas).",
          "Podziel wynik przez wydajność farby i pomnóż przez liczbę warstw.",
          "Zawsze dodaj 5–10% rezerwy na poprawki po wniesieniu mebli i montażu listew.",
        ],
      },
      {
        heading: "3. Jak przenieść wyliczenia prosto do oferty dla klienta",
        paragraphs: [
          "Klienci doceniają przejrzysty kosztorys A4, w którym jasno widać metraż netto, przyjęty procent zapasu oraz końcową liczbę pełnych paczek lub wiader. Dzięki temu unikasz nieporozumień w rodzaju „dlaczego na fakturze jest 33 m², skoro podłoga ma 30 m²”.",
        ],
      },
    ],
  },
  {
    slug: "umowa-kupna-sprzedazy-samochodu-pcc3-rejestracja-2026",
    category: "transport-i-umowy",
    titlePl:
      "Umowa kupna-sprzedaży samochodu w 2026 roku — checklista, VIN, PCC-3 i rejestracja",
    titleEn:
      "Car Sale Agreement in Poland (2026) — VIN Check, PCC-3 Tax & Registration",
    excerptPl:
      "Najważniejsze punkty, które trzeba wpisać do umowy zakupu lub sprzedaży pojazdu: numer VIN, przebieg, cena słownie, obowiązek PCC-3 w ciągu 14 dni oraz termin rejestracji.",
    excerptEn:
      "Essential clauses and deadlines when buying or selling a used vehicle in Poland: VIN verification, odometer, PCC-3 tax, and registration.",
    publishedAt: "2026-12-05",
    updatedAt: "2026-12-19",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/umowa-kupna-sprzedazy-samochodu",
      labelPl: "Wypełnij Umowę Auta A4 (z walidacją VIN)",
      labelEn: "Create Car Sale Contract A4",
      descPl:
        "Gotowy wzór w dwóch egzemplarzach z automatyczną kwotą słownie oraz kontrolą poprawności numeru VIN i PESEL/NIP.",
      descEn:
        "Ready two-copy A4 agreement with automatic amount in words plus VIN and PESEL/NIP validation.",
    },
    secondaryTool: {
      href: "/kalkulator-spalania",
      labelPl: "Dziennik Tankowań i Spalania",
    },
    sources: [
      "Ustawa z dnia 20 czerwca 1997 r. — Prawo o ruchu drogowym",
      "Ustawa o podatku od czynności cywilnoprawnych (PCC-3)",
    ],
    keyTakeaways: [
      "Numer VIN składa się z dokładnie 17 znaków (bez liter I, O i Q) — przed podpisaniem porównaj go na tabliczce znamionowej i w dowodzie rejestracyjnym.",
      "Kupujący od osoby prywatnej ma 14 dni na złożenie deklaracji PCC-3 i opłacenie 2% podatku (nie dotyczy zakupu na fakturę VAT/VAT marża).",
      "Wpisz do umowy dokładną datę, godzinę przekazania kluczyków oraz aktualny stan licznika.",
    ],
    sections: [
      {
        heading: "1. Jakie dane muszą znaleźć się w umowie pojazdu",
        paragraphs: [
          "Umowa kupna-sprzedaży powinna zostać sporządzona w dwóch jednobrzmiących egzemplarzach — po jednym dla sprzedającego i kupującego. Oprócz pełnych danych stron (imię, nazwisko, adres, PESEL lub NIP, seria i numer dokumentu tożsamości) kluczowe są jednoznaczne dane pojazdu.",
        ],
        bullets: [
          "Marka, model, rok produkcji oraz numer rejestracyjny.",
          "Pełny 17-znakowy numer VIN (sprawdzony fizycznie w aucie).",
          "Przebieg (stan drogomierza) w momencie przekazania kluczyków.",
          "Cena zakupu wyrażona liczbowo i słownie oraz sposób zapłaty (gotówka / przelew).",
          "Oświadczenie o liczbie przekazanych kluczyków, dowodzie rejestracyjnym i polisie OC.",
        ],
      },
      {
        heading: "2. Obowiązki i terminy po podpisaniu umowy",
        paragraphs: [
          "Po sfinalizowaniu transakcji obie strony mają krótkie terminy administracyjne. Niedotrzymanie ich może skutkować karą finansową lub odpowiedzialnością za cudze mandaty.",
        ],
        table: {
          headers: ["Obowiązek", "Kto wykonuje", "Termin standardowy"],
          rows: [
            ["Zgłoszenie zbycia pojazdu w Wydziale Komunikacji", "Sprzedający", "30 dni od sprzedaży"],
            ["Powiadomienie ubezpieczyciela OC o sprzedaży", "Sprzedający", "14 dni od sprzedaży"],
            ["Deklaracja PCC-3 i podatek 2% (zakup bez faktury)", "Kupujący", "14 dni od zawarcia umowy"],
            ["Wniosek o rejestrację pojazdu na swoje dane", "Kupujący", "30 dni (przedsiębiorca handlujący: 90 dni)"],
          ],
        },
        callout: {
          title: "Wskazówka: godzina przekazania w umowie",
          body: "Wpisanie nie tylko daty, ale też dokładnej godziny przekazania samochodu chroni sprzedającego w sytuacji, gdy nabywca w dniu zakupu spowoduje szkodę komunikacyjną lub otrzyma mandat z fotoradaru.",
        },
      },
    ],
  },
  {
    slug: "wynagrodzenie-uop-zlecenie-dzielo-b2b-jak-liczyc-2026",
    category: "finanse-i-b2b",
    titlePl:
      "Brutto a netto i stawka godzinowa B2B w 2026 roku — na co zwrócić uwagę",
    titleEn:
      "Gross to Net Salary & B2B Hourly Rate in 2026 — Key Factors Explained",
    excerptPl:
      "Dlaczego prosta zamiana pensji brutto na fakturę B2B bez uwzględnienia urlopu, dni wolnych i składek ZUS prowadzi do niedoszacowania stawki godzinowej.",
    excerptEn:
      "Why converting gross salary straight to a B2B invoice without vacation, sick leave, and social contributions underprices your time.",
    publishedAt: "2026-12-10",
    updatedAt: "2026-12-20",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/kalkulator-stawki-godzinowej",
      labelPl: "Otwórz Kalkulator Stawki B2B / Freelance",
      labelEn: "Open B2B Hourly Rate Calculator",
      descPl:
        "Oblicz bezpieczną minimalną stawkę netto za godzinę z uwzględnieniem urlopu, kosztów stałych, podatków i ZUS.",
      descEn:
        "Find your sustainable net hourly rate factoring in taxes, vacation, non-billable time, and overhead.",
    },
    secondaryTool: {
      href: "/kalkulator-wynagrodzen",
      labelPl: "Kalkulator Wynagrodzeń (Brutto → Netto)",
    },
    keyTakeaways: [
      "W roku kalendarzowym nie ma 12 × 168 godzin fakturowalnych — po odjęciu urlopu, świąt, choroby i administracji realnie rozlicza się często 1 300–1 550 h rocznie.",
      "Na umowie o pracę pracodawca opłaca dodatkowe składki ponad kwotę brutto (m.in. emerytalną, rentową, wypadkową, FP/FGŚP).",
      "Przed zmianą formy współpracy porównaj całkowity koszt pracodawcy z rocznym zyskiem netto na B2B po odliczeniu składek i księgowości.",
    ],
    sections: [
      {
        heading: "1. Dlaczego nie należy dzielić oczekiwanej pensji przez 168 godzin",
        paragraphs: [
          "Jednym z najczęstszych błędów początkujących freelancerów i wykonawców przechodzących na B2B jest proste podzielenie docelowego miesięcznego dochodu przez 168 godzin. Takie wyliczenie zakłada pracę bez jednego dnia urlopu, bez choroby, bez czasu na przygotowanie ofert, fakturowanie i rozmowy z klientami.",
          "W praktyce warto najpierw wyznaczyć całkowity roczny budżet, który firma musi wypracować (dochód prywatny + podatki + ZUS + koszty oprogramowania, sprzętu, księgowości i marketingu), a dopiero potem podzielić go przez realną liczbę godzin fakturowalnych w roku.",
        ],
        table: {
          headers: ["Element do uwzględnienia", "Umowa o pracę (UoP)", "Kontrakt B2B / Freelance"],
          rows: [
            ["Płatny urlop (20–26 dni)", "Gwarantowany ustawowo", "Musisz wkalkulować w stawkę godzinową"],
            ["Zwolnienie lekarskie (L4)", "Wynagrodzenie/zasiłek chorobowy", "Brak przychodu bez odpowiedniej rezerwy"],
            ["Księgowość i narzędzia", "Po stronie pracodawcy", "Koszt stały wykonawcy"],
            ["Składki społeczne i zdrowotne", "Potrącane automatycznie z brutto", "Opłacane samodzielnie co miesiąc"],
          ],
        },
      },
      {
        heading: "2. Jak porównywać oferty pracy: UoP vs Zlecenie vs Dzieło vs B2B",
        paragraphs: [
          "Porównując różne propozycje współpracy, zawsze zestaw wartość roczną „na rękę” oraz poziom stabilności (wypowiedzenie, płatny urlop, odpowiedzialność cywilna). Przy umowie o pracę spójrz nie tylko na swoje brutto, ale też na pełny koszt pracodawcy — to właśnie ta kwota pokazuje realny budżet, jakim dysponuje firma na Twoje stanowisko.",
        ],
        callout: {
          title: "Nota informacyjna",
          body: "Wszystkie kalkulacje podatkowe i składkowe na blogu oraz w kalkulatorach CalcuPDF mają charakter orientacyjny i edukacyjny. Wybór formy opodatkowania (skala, podatek liniowy, ryczałt) zawsze skonsultuj z licencjonowanym doradcą podatkowym lub księgowym.",
        },
      },
    ],
  },
];

export function getBlogArticleBySlug(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}

export function getCategoryMeta(id: BlogCategory): BlogCategoryMeta {
  return BLOG_CATEGORIES.find((c) => c.id === id) ?? BLOG_CATEGORIES[0];
}
