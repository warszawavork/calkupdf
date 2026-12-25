import {
  BLOG_ARTICLE_ENRICHMENTS,
  type BlogArticleEnrichment,
  type BlogFaqItem,
  type BlogWorkedExample,
} from "./blogEnrichments";

export type { BlogArticleEnrichment, BlogFaqItem, BlogWorkedExample };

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
    badgeClass: "bg-[#DCE8E6] text-[#1F4E4A] border-[#1F4E4A]/20",
    accentText: "text-[#1F4E4A]",
  },
  {
    id: "transport-i-umowy",
    labelPl: "Transport i Umowy",
    labelEn: "Transport & Contracts",
    badgeClass: "bg-[#EFEBE3] text-[#20252B] border-[#20252B]/14",
    accentText: "text-[#20252B]",
  },
  {
    id: "budowa-i-wyceny",
    labelPl: "Budowa i Wyceny",
    labelEn: "Construction & Estimates",
    badgeClass: "bg-[#FDF1E5] text-[#A94D0E] border-[#E98636]/35",
    accentText: "text-[#A94D0E]",
  },
  {
    id: "finanse-i-b2b",
    labelPl: "Finanse i B2B",
    labelEn: "Finance & B2B",
    badgeClass: "bg-[#DCE8E6]/75 text-[#1F4E4A] border-[#1F4E4A]/18",
    accentText: "text-[#1F4E4A]",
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
  mostUseful?: boolean;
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
  keyTakeawaysEn?: string[];
  workedExample?: BlogWorkedExample;
  commonMistakes?: string[];
  checklist?: string[];
  whenToUseTool?: string;
  faq?: BlogFaqItem[];
}

/**
 * Original, thoroughly researched editorial articles supporting CalcuPDF's
 * practical calculators & document generators (E-E-A-T, SEO & AdSense quality).
 * Every legal/tax reference clearly reminds readers that articles are educational
 * guides and do not constitute formal legal or tax advice.
 */
const RAW_BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: "ksef-fa3-faktura-vat-obowiazkowe-pola-2026",
    category: "prawo-i-faktury",
    titlePl:
      "Faktura VAT i KSeF FA(3) w 2026 roku - checklista obowiązkowych pól (art. 106e)",
    titleEn:
      "VAT Invoice & KSeF FA(3) in 2026 - Mandatory Fields Checklist (Art. 106e)",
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
    keyTakeawaysEn: [
      "Missing seller/buyer Tax IDs (NIP), supply date, or sequential numbering blocks KSeF FA(3) acceptance and VAT recovery.",
      "On foreign-currency invoices (EUR, USD), Polish VAT amounts must still be converted and stated in PLN using the official NBP rate.",
      "Invoices exceeding 15,000 PLN gross covering Annex 15 goods/services require the mandatory Split Payment (MPP) designation.",
      "Correction invoices (Art. 106j) must always reference the original invoice number, issue date, and reason for correction.",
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
          "Firmy współpracujące z zagranicznymi kontrahentami często wystawiają dokumenty w EUR, USD lub GBP. Zgodnie z art. 106e ust. 11 ustawy o VAT kwoty podatku wykazuje się w złotych polskich - nawet wtedy, gdy cała kwota do zapłaty widnieje w walucie obcej.",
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
          "Faktura korygująca (art. 106j, KOR) - służy do poprawienia błędu w cenie, ilości, stawce VAT lub danych nabywcy. Musi przywoływać numer i datę faktury pierwotnej oraz przyczynę korekty.",
          "Faktura zaliczkowa (art. 106f, ZAL) - dokumentuje otrzymaną przedpłatę na poczet przyszłej dostawy lub usługi. Warto wyraźnie wskazać numer zamówienia/oferty oraz kwotę pozostałą do zapłaty.",
          "Faktura VAT marża (art. 119 / art. 120) - stosowana m.in. przy sprzedaży towarów używanych, antyków, dzieł sztuki i usług turystycznych. Na wydruku nie wykazuje się odrębnej kwoty podatku VAT od ceny sprzedaży, lecz zamieszcza odpowiednią adnotację ustawową.",
        ],
      },
      {
        heading: "4. Jak bezpiecznie testować szkic XML FA(3) przed wysyłką",
        paragraphs: [
          "Generowanie pliku XML lokalnie w przeglądarce pozwala sprawdzić strukturę pól, znaki specjalne (np. znak &, cudzysłowy w nazwach firm), poprawność NIP oraz spójność sum netto/VAT bez przesyłania danych klientów na zewnętrzne serwery.",
          "Pamiętaj, że lokalny szkic XML nie zastępuje oficjalnego wysłania ani nadania numeru KSeF - przed księgowaniem zawsze zweryfikuj dokument w swoim programie finansowo-księgowym lub w Aplikacji Podatnika KSeF Ministerstwa Finansów.",
        ],
      },
    ],
  },
  {
    slug: "list-przewozowy-cmr-pola-1-24-konwencja-genewska",
    category: "transport-i-umowy",
    titlePl:
      "List przewozowy CMR krok po kroku - jak wypełnić pola 1-24 zgodnie z Konwencją Genewską",
    titleEn:
      "CMR Consignment Note Guide - How to Fill Fields 1-24 Under the Geneva Convention",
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
        "Wypełnij wszystkie pola 1-24 listu CMR, zapisz stały profil przewoźnika i wygeneruj 4 gotowe egzemplarze A4 do druku.",
      descEn:
        "Fill all CMR boxes 1-24, save your carrier profile locally, and print 4 color-coded A4 copies.",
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
      "Kierowca ma obowiązek sprawdzić rzeczywistą liczbę paczek i widoczny stan opakowania - wszelkie zastrzeżenia wpisuje się w polu 18.",
      "Standardowy komplet składa się z 4 egzemplarzy: czerwonego (nadawca), niebieskiego (odbiorca), zielonego (przewoźnik) oraz czarnego/dodatkowego.",
    ],
    keyTakeawaysEn: [
      "A CMR consignment note serves as proof of the transport contract and the carrier's receipt of cargo in a stated condition.",
      "The driver must verify package count and visible packaging condition - any reservations go into Box 18 before signing.",
      "A standard set consists of 4 copies: red (sender), blue (consignee), green (carrier), and black/grey administrative copy.",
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
            ["Kopia 1", "Czerwona", "Dla nadawcy - potwierdza przekazanie ładunku przewoźnikowi"],
            ["Kopia 2", "Niebieska", "Dla odbiorcy - podróżuje razem z towarem i jest przekazywana przy rozładunku"],
            ["Kopia 3", "Zielona", "Dla przewoźnika - podstawa do wystawienia faktury za fracht i dowód dostawy"],
            ["Kopia 4", "Czarna / szara", "Dodatkowa kopia administracyjna (np. dla spedycji lub archiwum celnego)"],
          ],
        },
      },
      {
        heading: "3. Kluczowe pola, na których najczęściej powstają spory",
        paragraphs: [
          "Z punktu widzenia ryzyka finansowego i odpowiedzialności z ubezpieczenia OCP najbardziej wrażliwe są pola 5-12 (opis ładunku i dokumentów załączonych), pole 18 (zastrzeżenia przewoźnika) oraz pola 22-24 (podpisy i daty nadania/odbioru).",
        ],
        bullets: [
          "Pole 1 i 2 (Nadawca i Odbiorca) - zawsze podawaj pełne nazwy podmiotów oraz dokładne adresy z kodem pocztowym i krajem.",
          "Pole 4 (Miejsce i data załadunku) - nie myl z siedzibą firmy nadawcy; liczy się faktyczny magazyn lub rampa.",
          "Pole 13 (Instrukcje nadawcy) - wpisz wymagania temperatury, zakaz piętrowania, odprawę celną lub numer awizacji.",
          "Pole 18 (Zastrzeżenia i uwagi przewoźnika) - jeśli nie mogłeś policzyć palet z uwagi na zaplombowaną naczepę lub zauważyłeś uszkodzony karton, wpisz to wyraźnie przed podpisaniem.",
          "Pole 24 (Potwierdzenie odbioru) - czytelny podpis, pieczątka odbiorcy, data i godzina rozładunku (kluczowe przy ewentualnych roszczeniach za opóźnienie lub postój).",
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
      "Marża a narzut i VAT - proste wzory, różnice oraz przykłady w codziennej wycenie",
    titleEn:
      "Margin vs Markup & VAT - Clear Formulas, Differences & Worked Examples",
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
      "Marża liczy się od ceny sprzedaży netto, natomiast narzut od ceny zakupu netto - przy tej samej kwocie zysku marża jest zawsze niższa niż narzut.",
      "Do wyznaczania zysku zawsze używaj cen netto, ponieważ VAT jest podatkiem przejściowym i nie stanowi Twojego przychodu.",
      "Narzut 100% (podwojenie ceny zakupu) odpowiada marży 50%.",
    ],
    keyTakeawaysEn: [
      "Margin is calculated off the net selling price while markup is off net purchase cost - margin is always lower than markup for the same profit.",
      "Always compute profit from net figures because VAT is pass-through tax, not company revenue.",
      "A 100% markup (doubling your cost) equals a 50% profit margin.",
    ],
    sections: [
      {
        heading: "1. Najczęstszy błąd w wycenach: mylenie marży z narzutem",
        paragraphs: [
          "Właściciele sklepów internetowych, ekip remontowych i firm handlowych bardzo często zakładają, że doliczając 25% do ceny hurtowej, zarabiają „25% marży”. W rzeczywistości doliczenie 25% do zakupu to narzut - realna marża wyniesie wtedy tylko 20%.",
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
          "Dla klientów biznesowych (B2B) standardem jest podawanie cen jednostkowych netto oraz oddzielnej kolumny stawki VAT i łącznego podsumowania brutto. Dla klientów indywidualnych (B2C) najważniejsza jest czytelna kwota brutto do zapłaty - dobrze, jeśli obejmuje również wyraźną informację o ewentualnym rabacie i terminie ważności oferty.",
        ],
      },
    ],
  },
  {
    slug: "ile-plytek-farby-i-paneli-kupic-zapas-na-docinki",
    category: "budowa-i-wyceny",
    titlePl:
      "Ile płytek, farby i paneli kupić? Praktyczna tabela zapasu na docinki (5-15%)",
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
      "Dla klasycznego układu prostego przyjmij 8-10% zapasu, natomiast dla układów karo, jodełki i płytek wielkoformatowych bezpieczny zakres to 12-15%.",
      "Wszystkie paczki płytek i paneli zamawiaj z jednej partii produkcyjnej (odcienia/kalibru) - późniejsze dokupienie może różnić się tonacją.",
      "Przy malowaniu ścian odejmij powierzchnię dużych okien i drzwi, ale zawsze zaokrąglaj ilość farby w górę do pełnych pojemników.",
    ],
    sections: [
      {
        heading: "1. Tabela zalecanego zapasu na docinki dla materiałów wykończeniowych",
        paragraphs: [
          "Zapas na docinki nie jest stratą - to zabezpieczenie przed nieuniknionym cięciem przy ścianach, wnękach, ościeżach drzwi oraz przed ewentualnym uszkodzeniem podczas transportu lub wiercenia otworów pod gniazdka.",
        ],
        table: {
          headers: ["Materiał i sposób ułożenia", "Zalecany zapas", "Dodatkowa uwaga praktyczna"],
          rows: [
            ["Płytki - układ prosty (siatka)", "8-10%", "Wyższy zapas w małych łazienkach z wieloma wnękami"],
            ["Płytki - układ karo (45°) lub jodełka", "12-15%", "Każda krawędź ściany wymaga ukośnych docinek"],
            ["Płytki wielkoformatowe (np. 120×60 / 120×120)", "10-15%", "Trudniejsze ponowne wykorzystanie krótkich ścinków"],
            ["Panele laminowane / winylowe - prosto", "5-10%", "W korytarzach i skośnych pokojach bliżej 10%"],
            ["Panele / deski - jodełka francuska lub klasyczna", "12-15%", "Uwzględnij zapas na wymianę pojedynczej klepki w przyszłości"],
          ],
        },
      },
      {
        heading: "2. Jak realnie policzyć zapotrzebowanie na farbę",
        paragraphs: [
          "Wydajność podawana przez producenta (np. 10-14 m² z 1 litra) dotyczy zwykle gładkiego, zagruntowanego podłoża przy jednej warstwie. Jeśli ściana jest chłonna, ma świeżą gładź lub przechodzisz z ciemnego koloru na jasny, zaplanuj gruntowanie oraz minimum dwie warstwy kryjące.",
        ],
        bullets: [
          "Zmierz obwód pomieszczenia i pomnóż przez wysokość ścian.",
          "Odejmij powierzchnię dużych okien i drzwi wejściowych (małe otwory można pominąć jako naturalny zapas).",
          "Podziel wynik przez wydajność farby i pomnóż przez liczbę warstw.",
          "Zawsze dodaj 5-10% rezerwy na poprawki po wniesieniu mebli i montażu listew.",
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
      "Umowa kupna-sprzedaży samochodu w 2026 roku - checklista, VIN, PCC-3 i rejestracja",
    titleEn:
      "Car Sale Agreement in Poland (2026) - VIN Check, PCC-3 Tax & Registration",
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
      "Ustawa z dnia 20 czerwca 1997 r. - Prawo o ruchu drogowym",
      "Ustawa o podatku od czynności cywilnoprawnych (PCC-3)",
    ],
    keyTakeaways: [
      "Numer VIN składa się z dokładnie 17 znaków (bez liter I, O i Q) - przed podpisaniem porównaj go na tabliczce znamionowej i w dowodzie rejestracyjnym.",
      "Kupujący od osoby prywatnej ma 14 dni na złożenie deklaracji PCC-3 i opłacenie 2% podatku (nie dotyczy zakupu na fakturę VAT/VAT marża).",
      "Wpisz do umowy dokładną datę, godzinę przekazania kluczyków oraz aktualny stan licznika.",
    ],
    sections: [
      {
        heading: "1. Jakie dane muszą znaleźć się w umowie pojazdu",
        paragraphs: [
          "Umowa kupna-sprzedaży powinna zostać sporządzona w dwóch jednobrzmiących egzemplarzach - po jednym dla sprzedającego i kupującego. Oprócz pełnych danych stron (imię, nazwisko, adres, PESEL lub NIP, seria i numer dokumentu tożsamości) kluczowe są jednoznaczne dane pojazdu.",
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
      {
        heading: "3. Jak sprawdzić auto i bezpiecznie rozliczyć płatność przed podpisaniem",
        paragraphs: [
          "Przed złożeniem podpisów porównaj numer VIN w dowodzie rejestracyjnym z polem na podszybiu oraz tabliczce znamionowej i zweryfikuj historię pojazdu w państwowym serwisie HistoriaPojazdu.gov.pl. Upewnij się również, że sprzedający jest jedynym właścicielem wpisanym w dowodzie (przy współwłasności potrzebny jest podpis wszystkich współwłaścicieli albo pisemne pełnomocnictwo).",
          "Przy płatnościach o wyższej wartości najbezpieczniejszym dowodem zapłaty jest przelew natychmiastowy lub wyraźna klauzula pokwitowania odbioru gotówki w treści umowy, podpisana przez obie strony w momencie wydania kluczyków.",
        ],
        bullets: [
          "Zweryfikuj ciągłość ważnego ubezpieczenia OC oraz datę następnego badania technicznego.",
          "Zapisz w umowie ewentualne znane usterki techniczne, aby uniknąć sporów z tytułu rękojmi.",
          "Po podpisaniu zgłoś zbycie (sprzedający) albo złóż PCC-3 i wniosek o rejestrację (kupujący) online przez profil zaufany lub w urzędzie.",
        ],
      },
    ],
  },
  {
    slug: "wynagrodzenie-uop-zlecenie-dzielo-b2b-jak-liczyc-2026",
    category: "finanse-i-b2b",
    titlePl:
      "Brutto a netto i stawka godzinowa B2B w 2026 roku - na co zwrócić uwagę",
    titleEn:
      "Gross to Net Salary & B2B Hourly Rate in 2026 - Key Factors Explained",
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
      "W roku kalendarzowym nie ma 12 × 168 godzin fakturowalnych - po odjęciu urlopu, świąt, choroby i administracji realnie rozlicza się często 1 300-1 550 h rocznie.",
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
            ["Płatny urlop (20-26 dni)", "Gwarantowany ustawowo", "Musisz wkalkulować w stawkę godzinową"],
            ["Zwolnienie lekarskie (L4)", "Wynagrodzenie/zasiłek chorobowy", "Brak przychodu bez odpowiedniej rezerwy"],
            ["Księgowość i narzędzia", "Po stronie pracodawcy", "Koszt stały wykonawcy"],
            ["Składki społeczne i zdrowotne", "Potrącane automatycznie z brutto", "Opłacane samodzielnie co miesiąc"],
          ],
        },
      },
      {
        heading: "2. Jak porównywać oferty pracy: UoP vs Zlecenie vs Dzieło vs B2B",
        paragraphs: [
          "Porównując różne propozycje współpracy, zawsze zestaw wartość roczną „na rękę” oraz poziom stabilności (wypowiedzenie, płatny urlop, odpowiedzialność cywilna). Przy umowie o pracę spójrz nie tylko na swoje brutto, ale też na pełny koszt pracodawcy - to właśnie ta kwota pokazuje realny budżet, jakim dysponuje firma na Twoje stanowisko.",
        ],
        callout: {
          title: "Nota informacyjna",
          body: "Wszystkie kalkulacje podatkowe i składkowe na blogu oraz w kalkulatorach CalcuPDF mają charakter orientacyjny i edukacyjny. Wybór formy opodatkowania (skala, podatek liniowy, ryczałt) zawsze skonsultuj z licencjonowanym doradcą podatkowym lub księgowym.",
        },
      },
      {
        heading: "3. Jak przeliczyć minimalną stawkę godzinową i dniówkę na B2B",
        paragraphs: [
          "Aby uniknąć zaniżenia stawki, zacznij od rocznego celu dochodu netto na rękę, a następnie dodaj wszystkie stałe obciążenia prowadzenia działalności: składki ZUS i zdrowotną, podatek dochodowy, księgowość, oprogramowanie, amortyzację sprzętu oraz rezerwę na urlop i ewentualną chorobę.",
          "Otrzymaną roczną kwotę przychodu podziel przez realną liczbę godzin, które faktycznie możesz zafakturować klientom w roku (zwykle po odjęciu 20-26 dni urlopu, dni ustawowo wolnych oraz czasu poświęcanego na administrację i pozyskiwanie zleceń). Dopiero taka kwota daje bezpieczną stawkę netto za godzinę i dniówkę.",
        ],
        bullets: [
          "Przyjmij konserwatywną liczbę godzin fakturowalnych (np. 135-145 h miesięcznie zamiast pełnych 168 h).",
          "Sprawdź, czy w Twojej branży korzystniejsza jest skala podatkowa, podatek liniowy czy ryczałt od przychodów ewidencjonowanych.",
          "Uwzględnij w umowie B2B zasady płatności za dni wolne, termin przelewu (np. 14 dni) oraz okres wypowiedzenia współpracy.",
        ],
      },
    ],
  },
  {
    slug: "oferta-handlowa-bez-vat-zwolnienie-2026",
    category: "prawo-i-faktury",
    titlePl:
      "Oferta handlowa bez VAT (zwolnienie 2026) - wzór, podstawa prawna i jak ją wystawić",
    titleEn:
      "VAT-Exempt Commercial Quote in Poland (2026) - Template & Legal Rules",
    excerptPl:
      "Prowadzisz firmę zwolnioną z VAT (art. 113 ust. 1) lub działalność nierejestrowaną? Sprawdź, jak prawidłowo opisać ceny i adnotację na ofercie handlowej PDF.",
    excerptEn:
      "How to prepare a clean VAT-exempt commercial quote for B2B and private clients in Poland, including legal notes and pricing clarity.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/generator-ofert",
      labelPl: "Wystaw Ofertę Bez VAT w 60 sekund",
      labelEn: "Create VAT-Exempt Quote PDF",
      descPl:
        "Zaznacz tryb „Zwolniony z VAT” w Generatorze Ofert - automatycznie ukryje kolumny VAT i dopisze właściwą podstawę prawną.",
      descEn:
        "Switch on VAT-exempt mode to hide VAT columns automatically and print clean total prices with legal annotation.",
    },
    secondaryTool: {
      href: "/generator-faktur",
      labelPl: "Faktura bez VAT / Rachunek PDF",
    },
    sources: [
      "Ustawa z dnia 11 marca 2004 r. o podatku od towarów i usług (art. 113 ust. 1 i art. 43)",
      "Ustawa z dnia 23 kwietnia 1964 r. - Kodeks cywilny (art. 66 - oferta)",
    ],
    keyTakeaways: [
      "Podatnik zwolniony z VAT nie dolicza podatku i nie wpisuje na ofercie stawki „0%” - na dokumencie widnieje jedna cena końcowa oraz adnotacja o zwolnieniu z VAT.",
      "Dla klienta prywatnego (konsumenta) nie trzeba podawać NIP klienta - wystarczy imię, nazwisko, adres i jasna cena całkowita.",
      "Zawsze dopisz termin ważności oferty (np. 7 lub 14 dni), aby chronić się przed zmianą cen materiałów i podwykonawców.",
    ],
    sections: [
      {
        heading: "1. Czym różni się oferta bez VAT od oferty ze stawką 0%?",
        paragraphs: [
          "Wielu początkujących przedsiębiorców myli zwolnienie z VAT ze stawką 0%. To poważny błąd formalny: stawka 0% dotyczy wyłącznie czynnych podatników VAT (np. w eksporcie czy WDT), natomiast firma korzystająca ze zwolnienia podmiotowego (art. 113 ust. 1 ustawy o VAT) albo prowadząca działalność nierejestrowaną powinna pokazać na ofercie jedną, czytelną cenę końcową bez rozbicia na netto/VAT.",
          "Dobrą praktyką jest umieszczenie w podsumowaniu wyraźnej adnotacji: „Sprzedawca zwolniony podmiotowo z podatku VAT (art. 113 ust. 1 ustawy o VAT)” - klient B2B od razu wie, że podana kwota jest ostateczną kwotą do zapłaty i nie musi dopłacać 23% VAT.",
        ],
        table: {
          headers: ["Element na ofercie", "Czynny podatnik VAT", "Zwolniony z VAT (art. 113)"],
          rows: [
            ["Kolumny w tabeli pozycji", "Netto, Stawka VAT, Kwota VAT, Brutto", "Ilość, Jedn., Cena jedn., Wartość końcowa"],
            ["Podsumowanie ceny", "Suma netto + VAT + Razem brutto", "Razem do zapłaty (bez VAT)"],
            ["Adnotacja prawna", "Nie wymagana przy standardowych stawkach", "Podstawa zwolnienia z VAT (np. art. 113 ust. 1)"],
            ["NIP klienta", "Zalecany dla firm B2B", "Opcjonalny (dla osób prywatnych pomiń)"],
          ],
        },
      },
      {
        heading: "2. Co musi zawierać dobra oferta handlowa (checklista)",
        paragraphs: [
          "Zgodnie z art. 66 Kodeksu cywilnego oferta wiąże składającego, jeśli określa istotne postanowienia umowy. Aby uniknąć sporów z klientem, każda profesjonalna oferta A4 powinna jasno definiować zakres prac, cenę i warunki płatności.",
        ],
        bullets: [
          "Dane wystawcy: nazwa firmy, NIP (jeśli posiadasz), adres, telefon i e-mail - możesz je pobrać 1 klikiem z Białej Listy MF.",
          "Dane klienta: nazwa firmy i NIP dla B2B lub samo imię, nazwisko i adres dla osoby prywatnej.",
          "Szczegółowa lista pozycji z jednostkami (m², szt., godz., kpl.) i krótkim opisem co jest w cenie.",
          "Termin ważności oferty (najczęściej 7-14 dni), przewidywany czas realizacji oraz numer rachunku do zaliczki.",
        ],
        callout: {
          title: "Szybki trik w CalcuPDF",
          body: "W Generatorze Ofert CalcuPDF wystarczy zaznaczyć przełącznik „Zwolniony z VAT”, a dokument natychmiast przeliczy tabelę na jedną cenę końcową i doda czytelną podstawę prawną na wydruku PDF i JPG.",
        },
      },
      {
        heading: "3. Od oferty bez VAT do realizacji i wystawienia faktury bez VAT",
        paragraphs: [
          "Po akceptacji oferty przez klienta (najlepiej pisemnej lub e-mailowej) zachowaj spójność między pozycjami na ofercie a późniejszym dokumentem rozliczeniowym. Firma zwolniona z VAT wystawia fakturę bez VAT (dawniej określaną potocznie jako rachunek) na dokładnie te same kwoty końcowe.",
          "Pamiętaj również o bieżącym monitorowaniu ustawowego limitu zwolnienia podmiotowego z VAT z art. 113 ustawy o VAT (proporcjonalnie do okresu prowadzenia działalności w danym roku) - przekroczenie progu wymaga wcześniejszej rejestracji na formularzu VAT-R.",
        ],
        bullets: [
          "Przechowuj zaakceptowaną ofertę razem z korespondencją klienta jako potwierdzenie ustalonego zakresu.",
          "Jeśli pobierasz zaliczkę na materiały, wpisz kwotę zaliczki i termin jej wpłaty bezpośrednio w warunkach oferty.",
          "Zanim podpiszesz umowę z firmą B2B, uprzedź w treści oferty, że podana cena jest ceną końcową (sprzedawca korzysta ze zwolnienia z VAT).",
        ],
      },
    ],
  },
  {
    slug: "protokol-odbioru-prac-budowlanych-remontu-wzor-2026",
    category: "budowa-i-wyceny",
    titlePl:
      "Protokół odbioru prac budowlanych i remontu (2026) - wzór PDF, usterki i gwarancja",
    titleEn:
      "Construction & Renovation Handover Protocol (2026) - PDF Template & Checklist",
    excerptPl:
      "Dlaczego bez podpisanego protokołu odbioru trudno odzyskać ostatnią transzę lub wyegzekwować poprawki? Sprawdź obowiązkowe punkty protokołu i wygeneruj druk A4.",
    excerptEn:
      "Why a signed handover protocol protects both contractor and investor: defect list, warranty dates, key handover, and ready A4 PDF.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/protokol-odbioru",
      labelPl: "Wygeneruj Protokół Odbioru Prac A4",
      labelEn: "Create Handover Protocol A4 PDF",
      descPl:
        "Wpisz zakres prac, listę kontrolną, ewentualne usterki, gwarancję i dołącz zdjęcia - gotowy druk PDF z miejscem na pieczątkę.",
      descEn:
        "Fill scope, checklist, defects, warranty terms, and photo evidence to export a clean A4 PDF protocol.",
    },
    secondaryTool: {
      href: "/generator-ofert",
      labelPl: "Generator Ofert i Kosztorysów PDF",
    },
    sources: [
      "Ustawa z dnia 23 kwietnia 1964 r. - Kodeks cywilny (art. 647-658 - umowa o roboty budowlane)",
    ],
    keyTakeaways: [
      "Podpisany protokół odbioru bez zastrzeżeń jest dla wykonawcy podstawą do wystawienia faktury końcowej i uruchomienia biegu rękojmi/gwarancji.",
      "Dla inwestora protokół z precyzyjną listą usterek i terminem ich usunięcia (np. 7 lub 14 dni) jest jedynym twardym dowodem przy sporze o poprawki.",
      "Do protokołu warto dołączyć dokumentację zdjęciową oraz potwierdzenie przekazania kluczy, kart gwarancyjnych i instrukcji urządzeń.",
    ],
    sections: [
      {
        heading: "1. Co musi zawierać poprawny protokół odbioru robót?",
        paragraphs: [
          "Zarówno przy małym remoncie łazienki, jak i przy budowie domu jednorodzinnego, protokół odbioru zamyka etap prac i chroni obie strony umowy przed późniejszymi nieporozumieniami. Zgodnie z praktyką budowlaną i Kodeksem cywilnym dokument powinien jednoznacznie wskazywać datę, miejsce, strony oraz wynik odbioru.",
        ],
        bullets: [
          "Numer protokołu, data i dokładny adres inwestycji / lokalu.",
          "Dane wykonawcy (firma, NIP) oraz zamawiającego / inwestora i numer umowy lub oferty.",
          "Szczegółowy opis odebranego zakresu prac (np. płytki, malowanie, instalacje, biały montaż).",
          "Wynik odbioru: bez zastrzeżeń albo z listą usterek i konkretnym terminem ich usunięcia.",
          "Okres udzielonej gwarancji (np. 24 miesiące), rozliczenie końcowe oraz podpisy obu stron.",
        ],
      },
      {
        heading: "2. Odbiór bezusterkowy vs odbiór z usterkami - jak zapisać?",
        paragraphs: [
          "Jeżeli wykryto drobne wady (np. brak silikonu przy wannie, rysa na listwie), nie trzeba zrywać całego odbioru. Wpisz usterki punkt po punkcie w tabeli uwag, określ konkretny termin naprawy i kwotę wstrzymaną do czasu usunięcia wad - dzięki temu inwestor ma pewność poprawek, a wykonawca jasne zasady rozliczenia.",
        ],
        table: {
          headers: ["Sytuacja na budowie", "Co wpisać w protokole", "Skutek rozliczeniowy"],
          rows: [
            ["Prace wykonane idealnie", "„Odebrano bez zastrzeżeń i usterek”", "Podstawa do wystawienia faktury końcowej"],
            ["Drobne usterki kosmetyczne", "Lista wad + termin naprawy (np. 7 dni)", "Możliwość zatrzymania części wynagrodzenia"],
            ["Wady istotne (uniemożliwiają użytkowanie)", "Odmowa odbioru + dokładny opis wad + zdjęcia", "Wykonawca musi usunąć wady przed ponownym odbiorem"],
          ],
        },
      },
      {
        heading: "3. Jak przeprowadzić odbiór na budowie bez nerwów i sporów",
        paragraphs: [
          "Odbiór warto wykonywać w świetle dziennym lub przy docelowym oświetleniu roboczym, przechodząc pomieszczenie po pomieszczeniu z wydrukowaną umową lub ofertą w ręku. Sprawdź nie tylko estetykę wykończenia, ale też działanie instalacji (ciśnienie wody, odpływy, gniazdka elektryczne, szczelność okien i domyk drzwi).",
          "Każdą spisaną usterkę sfotografuj i opisz lokalizacją (np. ściana północna w łazience przy odpływie liniowym), a po jej usunięciu podpiszcie krótkie potwierdzenie odbioru poprawek. Oba egzemplarze protokołu powinny trafić do wykonawcy i inwestora tego samego dnia.",
        ],
        bullets: [
          "Sprawdź zgodność wykonanych prac z pozycjami kosztorysu oraz ewentualnymi pracami dodatkowymi.",
          "Odbierz komplet kluczy, karty gwarancyjne urządzeń, atesty materiałów i schematy instalacji.",
          "Zapisz wyraźnie datę rozpoczęcia biegu gwarancji oraz numer rachunku do rozliczenia końcowego.",
        ],
      },
    ],
  },
  {
    slug: "ile-kosztuje-budowa-domu-2026-etapy-kosztorys",
    category: "budowa-i-wyceny",
    titlePl:
      "Ile kosztuje budowa domu 100 m² w 2026 roku? Etapy, media, przyłącza i kosztorys PDF",
    titleEn:
      "House Construction Costs in Poland (2026) - 6 Stages, Utilities & Budget PDF",
    excerptPl:
      "Działka, papierologia, przyłącza mediów (prąd, woda, studnia, szambo/oczyszczalnia), fundament, stan surowy, ogrodzenie i wykończenie - realny budżet budowy z rezerwą.",
    excerptEn:
      "Complete 6-stage breakdown of house building costs including land, permits, utilities, shell, fence, and finishing.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 7,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/kalkulator-budowy-domu",
      labelPl: "Policz Budżet Budowy Domu 2026 (PDF)",
      labelEn: "Open House Construction Budget Calculator",
      descPl:
        "Rozpisz wszystkie 6 etapów budowy (od działki i mediów po płot i wykończenie), dodaj rezerwę 10-15% i pobierz gotowy raport A4.",
      descEn:
        "Plan all 6 building stages with per-m² metrics, contingency reserve, and downloadable A4 budget sheet.",
    },
    secondaryTool: {
      href: "/kalkulator-plytek",
      labelPl: "Kalkulator Płytek 3D + Wykończenie",
    },
    keyTakeaways: [
      "Ukryte koszty poza samym budynkiem (geodeta, adaptacja projektu, przyłącza prądu i wody, szambo/oczyszczalnia, ogrodzenie) potrafią pochłonąć 80 000 - 160 000 zł jeszcze przed wykończeniem.",
      "Bezpieczny budżet inwestora zawsze zawiera rezerwę finansową 10-15% na nieprzewidziane prace ziemne i zmiany cen materiałów.",
      "Porównuj oferty wykonawców nie tylko po cenie za m², ale po pełnym zakresie prac (materiał + robocizna + transport).",
    ],
    sections: [
      {
        heading: "1. Sześć etapów budżetu budowy domu (o czym inwestorzy zapominają)",
        paragraphs: [
          "Większość katalogów projektów podaje wyłącznie szacunkowy koszt wybudowania samej bryły domu w stanie surowym lub deweloperskim. W rzeczywistości kompletna inwestycja składa się z 6 odrębnych etapów, a pominięcie kosztów przyłączy i zagospodarowania działki jest najczęstszą przyczyną przekroczenia kredytu.",
        ],
        table: {
          headers: ["Etap inwestycji", "Główne pozycje kosztowe", "Udział w budżecie"],
          rows: [
            ["1. Działka i formalności", "Zakup działki, notariusz, PCC, geodeta, projekt i adaptacja", "15-30%"],
            ["2. Przyłącza i media", "Prąd, woda / studnia głębinowa, szambo lub oczyszczalnia, gaz/pompa ciepła", "8-15%"],
            ["3. Fundament i stan surowy", "Roboty ziemne, płyta fundamentowa/ławy, ściany, strop, dach", "25-30%"],
            ["4. Stan deweloperski", "Okna, drzwi, tynki, wylewki, ocieplenie, instalacje elektr./wod-kan", "20-25%"],
            ["5. Wykończenie wnętrz", "Płytki, panele, farby, łazienki, kuchnia, oświetlenie", "15-20%"],
            ["6. Ogrodzenie i ogród", "Płot, brama, podjazd z kostki, taras i niwelacja terenu", "5-10%"],
          ],
        },
      },
      {
        heading: "2. Jak kontrolować koszty na każdym etapie budowy",
        paragraphs: [
          "Najlepszą metodą kontroli budżetu jest rozpisanie każdego etapu w osobnym kosztorysie jeszcze przed wyborem pierwszej ekipy. Zbieraj pisemne oferty A4 od minimum 3 wykonawców na ten sam zakres i zawsze spisuj protokół odbioru prac przed wypłatą ostatniej transzy.",
        ],
        bullets: [
          "Ustal koszt w przeliczeniu na 1 m² powierzchni użytkowej - łatwo porównasz go ze średnią rynkową w Twoim województwie.",
          "Zapisz swój kosztorys budowy jako PDF A4 w CalcuPDF i aktualizuj go po zakończeniu każdego etapu.",
          "Pamiętaj o osobnym policzeniu płytek, kleju, paneli i farby z 10-15% zapasem przed zamówieniem wykończeniówki.",
        ],
      },
      {
        heading: "3. Koszty ukryte i rezerwa bezpieczeństwa w budżecie inwestora",
        paragraphs: [
          "Poza samymi materiałami i robocizną w budżecie domu jednorodzinnego zawsze pojawiają się wydatki towarzyszące: wywóz gruzu i kontenery, tymczasowe przyłącze budowlane (tzw. prąd budowlany), wynajem sprzętu, kierownik budowy, badania geotechniczne gruntu oraz odbiory kominiarskie i elektryczne.",
          "Utrzymywanie oddzielnej rubryki rezerwy 10-15% od pierwszego dnia pozwala bez stresu sfinansować nieprzewidziane roboty ziemne czy podwyżki cen materiałów, bez wstrzymywania prac na etapie wykończenia.",
        ],
        callout: {
          title: "Zasada trzech wycen",
          body: "Dla każdego dużego etapu (fundament, dach, instalacje, tynki i wylewki) zbierz minimum trzy porównywalne oferty pisemne obejmujące dokładnie ten sam zakres prac i materiałów, a przed wypłatą końcowej transzy sporządź protokół odbioru.",
        },
      },
    ],
  },
  {
    slug: "umowa-najmu-mieszkania-2026-kaucja-wypowiedzenie-wzor",
    category: "prawo-i-faktury",
    titlePl:
      "Umowa najmu mieszkania 2026 - wzór PDF, kaucja, wypowiedzenie i protokół",
    titleEn:
      "Apartment Rental Agreement in Poland (2026) - PDF Template, Deposit & Handover",
    excerptPl:
      "Jak bezpiecznie wynająć mieszkanie w Polsce: kaucja zwrotna, rozliczenie mediów, najem okazjonalny vs zwykły oraz obowiązkowy protokół zdawczo-odbiorczy.",
    excerptEn:
      "Essential clauses for Polish residential leases: security deposit, utility bills, notice periods, and handover protocol.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/dokumenty/umowa-najmu-mieszkania",
      labelPl: "Wygeneruj Umowę Najmu Mieszkania PDF",
      labelEn: "Create Apartment Lease PDF",
      descPl:
        "Gotowy druk A4 z kwotą czynszu słownie, kaucją, rozliczeniem mediów i miejscem na podpisy stron.",
      descEn: "Ready A4 Polish lease agreement with deposit, utilities, and automatic amount in words.",
    },
    secondaryTool: {
      href: "/dokumenty/protokol-zdawczo-odbiorczy-mieszkania",
      labelPl: "Protokół Zdawczo-Odbiorczy Mieszkania",
    },
    sources: [
      "Ustawa z dnia 21 czerwca 2001 r. o ochronie praw lokatorów",
      "Ustawa z dnia 23 kwietnia 1964 r. - Kodeks cywilny (art. 659-692)",
    ],
    keyTakeaways: [
      "Przy umowie na czas określony wypowiedzenie jest możliwe wyłącznie w przypadkach wprost wpisanych w umowie (art. 673 § 3 KC).",
      "Kaucja zabezpieczająca w najmie zwykłym nie może przekroczyć 12-krotności miesięcznego czynszu (w praktyce stosuje się 1-2 miesięczny czynsz).",
      "Zawsze spisuj protokół zdawczo-odbiorczy ze stanem liczników prądu, wody i gazu w dniu przekazania kluczy.",
    ],
    sections: [
      {
        heading: "1. Najważniejsze zapisy chroniące właściciela i najemcę",
        paragraphs: [
          "Dobra umowa najmu mieszkania powinna precyzyjnie rozdzielać czynsz najmu (przychód właściciela) od opłat niezależnych (czynsz administracyjny do spółdzielni/wspólnoty oraz media: prąd, woda, gaz, internet). Dzięki temu przy ryczałcie 8,5% właściciel płaci podatek wyłącznie od czystego czynszu najmu.",
        ],
        bullets: [
          "Dokładne dane obu stron (PESEL, nr dowodu, adres do doręczeń) oraz opis lokalu i wyposażenia.",
          "Wysokość czynszu, termin płatności (np. do 10. dnia miesiąca) oraz numer rachunku bankowego.",
          "Wysokość kaucji, warunki jej zwrotu (do 30 dni od opróżnienia lokalu) i katalog potrąceń.",
          "Zasady wypowiedzenia oraz zakaz podnajmu bez pisemnej zgody wynajmującego.",
        ],
      },
      {
        heading: "2. Czas określony vs nieokreślony i zasady wypowiedzenia",
        paragraphs: [
          "Wybór czasu trwania umowy ma kluczowe skutki prawne. Umowę najmu na czas określony (np. 12 miesięcy) można wypowiedzieć przed terminem wyłącznie z przyczyn wyraźnie wpisanych w umowie (art. 673 par. 3 KC) lub w ustawowych przypadkach rażącego naruszenia obowiązków (np. zwłoka z zapłatą czynszu za trzy pełne okresy płatności po uprzednim pisemnym uprzedzeniu).",
          "Przy umowie na czas nieokreślony właściciel jest mocno związany ograniczeniami z ustawy o ochronie praw lokatorów, dlatego w praktyce rynkowej dominują umowy na czas określony z jasnym katalogiem ważnych przyczyn wypowiedzenia albo najem okazjonalny.",
        ],
        table: {
          headers: ["Typ umowy najmu", "Wypowiedzenie przez najemcę", "Ochrona właściciela"],
          rows: [
            ["Najem zwykły na czas określony", "Tylko w przypadkach wpisanych w umowie", "Standardowa (ochrona lokatorów)"],
            ["Najem zwykły na czas nieokreślony", "Z zachowaniem umownego lub ustawowego terminu", "Ograniczone ustawowe przesłanki wypowiedzenia"],
            ["Najem okazjonalny (z aktem notarialnym)", "Zgodnie z postanowieniami umowy", "Uproszczona ścieżka opróżnienia lokalu"],
          ],
        },
      },
      {
        heading: "3. Kaucja, media i protokół zdawczo-odbiorczy w dniu wydania kluczy",
        paragraphs: [
          "Kaucja zwrotna chroni właściciela na wypadek zaległości czynszowych lub zniszczeń przekraczających normalne zużycie lokalu. Zgodnie z ustawą powinna zostać rozliczona i zwrócona w ciągu 30 dni od opróżnienia mieszkania, po potrąceniu udokumentowanych należności.",
          "Aby uniknąć sporów przy wyprowadzce, w dniu przekazania kluczy zawsze spiszcie protokół zdawczo-odbiorczy z numerami i wskazaniami liczników (prąd, woda, gaz, ogrzewanie), listą wyposażenia oraz dokumentacją zdjęciową.",
        ],
        callout: {
          title: "Rozdzielenie czynszu i opłat za media",
          body: "Wyraźne wpisanie w umowie, że najemca pokrywa opłaty niezależne (wspólnota/spółdzielnia i media według zużycia), porządkuje rozliczenia miesięczne i ułatwia prawidłowe ustalenie podstawy opodatkowania najmu prywatnego.",
        },
      },
    ],
  },
  {
    slug: "faktura-proforma-a-faktura-vat-kiedy-wystawic-2026",
    category: "prawo-i-faktury",
    titlePl:
      "Faktura proforma a faktura VAT w 2026 roku - czy trzeba ją księgować i kiedy wystawić?",
    titleEn:
      "Proforma Invoice vs VAT Invoice in Poland (2026) - Accounting & KSeF Rules",
    excerptPl:
      "Czym różni się proforma od faktury VAT, czy podlega pod KSeF, kiedy rodzi obowiązek podatkowy i jak w 1 kliknięciu wystawić czystą proformę PDF.",
    excerptEn:
      "Key differences between a proforma invoice and a VAT invoice in Poland, KSeF exemption, and when to issue each.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/generator-faktur",
      labelPl: "Wystaw Fakturę Proforma lub VAT PDF",
      labelEn: "Create Proforma or VAT Invoice PDF",
      descPl:
        "Wybierz „Faktura Proforma” w Generatorze Faktur - gotowy dokument A4 z numerem konta, terminem płatności i logo firmy.",
      descEn: "Switch to Proforma Invoice mode and export a clean A4 PDF with bank details and logo.",
    },
    secondaryTool: {
      href: "/generator-ofert",
      labelPl: "Generator Ofert Handlowych A4",
    },
    sources: [
      "Ustawa z dnia 11 marca 2004 r. o podatku od towarów i usług (art. 106b i 106e)",
    ],
    keyTakeaways: [
      "Faktura proforma NIE jest dokumentem księgowym - nie księguje się jej w KPiR ani w rejestrze VAT i nie wysyła się jej do KSeF.",
      "Proforma służy do bezpiecznego pobrania przedpłaty/zaliczki przed wykonaniem usługi lub wysyłką towaru.",
      "Po otrzymaniu przelewu na podstawie proformy sprzedawca ma obowiązek wystawić właściwą fakturę zaliczkową lub końcową VAT (do 15. dnia kolejnego miesiąca).",
    ],
    sections: [
      {
        heading: "1. Proforma vs Faktura VAT - szybkie porównanie",
        paragraphs: [
          "Wielu przedsiębiorców wystawia proformę zamiast od razu faktury VAT, ponieważ jeśli klient rozmyśli się i nie zapłaci, nie trzeba wystawiać faktury korygującej ani płacić podatku od nieopłaconej sprzedaży.",
        ],
        table: {
          headers: ["Cecha dokumentu", "Faktura Proforma", "Faktura VAT"],
          rows: [
            ["Czy jest dokumentem księgowym?", "NIE (tylko wezwanie do przedpłaty)", "TAK (obowiązkowe księgowanie)"],
            ["Czy rodzi obowiązek VAT / PIT?", "NIE", "TAK"],
            ["Czy wysyła się do KSeF?", "NIE", "TAK (zgodnie z harmonogramem KSeF)"],
            ["Co gdy klient nie zapłaci?", "Wystarczy anulować - zero korekt", "Trzeba korygować lub stosować ulgę na złe długi"],
          ],
        },
      },
      {
        heading: "2. Kiedy najlepiej wystawić proformę w codziennej pracy firmy?",
        paragraphs: [
          "Faktura proforma sprawdza się przede wszystkim przy współpracy z nowymi kontrahentami, zamówieniach na indywidualny wymiar oraz przedpłatach za materiały. Daje działowi finansowemu klienta czytelny dokument z kwotą, numerem konta i tytułem przelewu, bez przedwczesnego generowania zobowiązania w podatku VAT po stronie sprzedawcy.",
          "Warto nadać proformom odrębną serię numeracji (np. PRO/2026/01/001), aby nigdy nie mieszała się z chronologiczną numeracją właściwych faktur VAT przekazywanych do księgowości.",
        ],
        bullets: [
          "Wyraźnie oznacz nagłówek dokumentu jako „FAKTURA PROFORMA” lub „PROFORMA”.",
          "Wpisz konkretny termin płatności oraz informację, że dokument nie stanowi faktury VAT w rozumieniu ustawy.",
          "Podaj pełny 26-cyfrowy numer rachunku bankowego (NRB) i jednoznaczny tytuł przelewu ułatwiający księgowanie wpłaty.",
        ],
      },
      {
        heading: "3. Co zrobić natychmiast po otrzymaniu przelewu od klienta?",
        paragraphs: [
          "Wpływ środków na rachunek bankowy na podstawie proformy zamyka etap przedpłaty i uruchamia obowiązek wystawienia właściwego dokumentu księgowego: faktury zaliczkowej (gdy dostawa nastąpi później) albo końcowej faktury VAT (gdy realizacja odbywa się od razu lub w tym samym miesiącu).",
          "Zasadniczo na wystawienie właściwej faktury masz czas do 15. dnia miesiąca następującego po miesiącu otrzymania zaliczki lub wykonania usługi. W Generatorze Faktur CalcuPDF możesz w sekundę zmienić typ zapisanej proformy na właściwą fakturę VAT zachowując wszystkie pozycje i dane nabywcy.",
        ],
      },
    ],
  },
  {
    slug: "wezwanie-do-zaplaty-wzor-pdf-odsetki-termin-2026",
    category: "finanse-i-b2b",
    titlePl:
      "Przedsądowe wezwanie do zapłaty (2026) - wzór PDF, odsetki ustawowe i termin",
    titleEn:
      "Pre-Litigation Payment Demand in Poland (2026) - PDF Template & Statutory Interest",
    excerptPl:
      "Klient spóźnia się z opłaceniem faktury? Zobacz, co musi zawierać skuteczne wezwanie do zapłaty, jaki termin wyznaczyć (3-7 dni) i kiedy przysługuje 40 EUR rekompensaty.",
    excerptEn:
      "How to write an effective payment demand letter in Poland, including statutory interest and B2B recovery compensation.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/dokumenty/wezwanie-do-zaplaty",
      labelPl: "Wygeneruj Wezwanie do Zapłaty PDF",
      labelEn: "Create Payment Demand PDF",
      descPl:
        "Gotowy, formalny druk przedsądowego wezwania do zapłaty z numerem faktury, terminem i numerem rachunku.",
      descEn: "Formal Polish payment demand letter ready to print or send as A4 PDF.",
    },
    secondaryTool: {
      href: "/generator-faktur",
      labelPl: "Generator Faktur VAT",
    },
    sources: [
      "Ustawa z dnia 8 marca 2013 r. o przeciwdziałaniu nadmiernym opóźnieniom w transakcjach handlowych",
      "Kodeks postępowania cywilnego (art. 187 § 1 pkt 3 - próba polubownego rozwiązania sporu)",
    ],
    keyTakeaways: [
      "W transakcjach B2B wierzycielowi przysługuje zryczałtowana rekompensata za koszty odzyskiwania należności: 40 EUR (do 5 000 zł), 70 EUR (do 50 000 zł) lub 100 EUR (powyżej 50 000 zł).",
      "Wyznacz krótki, konkretny termin zapłaty (najczęściej 3 lub 7 dni od doręczenia wezwania).",
      "Wyślij wezwanie listem poleconym za potwierdzeniem odbioru (ZPO) oraz równolegle e-mailem jako PDF.",
    ],
    sections: [
      {
        heading: "1. Elementy skutecznego wezwania do zapłaty",
        paragraphs: [
          "Przedsądowe wezwanie do zapłaty jest nie tylko skutecznym narzędziem dyscyplinującym dłużnika, ale również wymogiem formalnym przed złożeniem pozwu w sądzie (art. 187 KPC wymaga wykazania próby polubownego rozwiązania sporu).",
        ],
        bullets: [
          "Data i miejscowość sporządzenia oraz pełne dane wierzyciela i dłużnika (z NIP).",
          "Dokładne wskazanie podstawy długu: numer faktury lub umowy, data wystawienia i pierwotny termin płatności.",
          "Kwota główna do zapłaty oraz informacja o naliczaniu odsetek ustawowych za opóźnienie.",
          "Nowy, ostateczny termin spłaty (np. 7 dni) oraz pełny 26-cyfrowy numer konta bankowego.",
        ],
      },
      {
        heading: "2. Odsetki ustawowe i rekompensata 40 / 70 / 100 EUR w transakcjach B2B",
        paragraphs: [
          "W relacjach między przedsiębiorcami (B2B) ustawa o przeciwdziałaniu nadmiernym opóźnieniom w transakcjach handlowych pozwala naliczać odsetki ustawowe za opóźnienie w transakcjach handlowych już od następnego dnia po upływie terminu płatności wskazanego na fakturze.",
          "Dodatkowo wierzycielowi przysługuje zryczałtowana rekompensata za koszty odzyskiwania należności przeliczana po kursie NBP z ostatniego dnia roboczego miesiąca poprzedzającego miesiąc wymagalności świadczenia.",
        ],
        table: {
          headers: ["Wartość niezapłaconej faktury B2B", "Ryczałtowa rekompensata", "Warunek naliczenia"],
          rows: [
            ["Do 5 000 zł", "Równowartość 40 EUR", "Upływ terminu płatności bez zapłaty"],
            ["Powyżej 5 000 zł do 50 000 zł", "Równowartość 70 EUR", "Upływ terminu płatności bez zapłaty"],
            ["Powyżej 50 000 zł", "Równowartość 100 EUR", "Upływ terminu płatności bez zapłaty"],
          ],
        },
      },
      {
        heading: "3. Jak prawidłowo doręczyć wezwanie i co zrobić, gdy dłużnik nie reaguje",
        paragraphs: [
          "Aby wezwanie miało pełną wartość dowodową przed sądem (w tym w elektronicznym postępowaniu upominawczym EPU), wyślij podpisany dokument listem poleconym za potwierdzeniem odbioru (ZPO) na adres rejestrowy kontrahenta z CEIDG lub KRS. Równolegle wyślij skan PDF na adres e-mail używany wcześniej do korespondencji handlowej - to często przyspiesza spłatę jeszcze przed odbiorem przesyłki pocztowej.",
          "Zachowaj potwierdzenie nadania i zwrotkę (lub informację o awizowaniu). Jeśli nowy termin minie bezskutecznie, komplet dokumentów (umowa/zamówienie, faktura, potwierdzenie wykonania usługi oraz wezwanie z dowodem doręczenia) stanowi gotową podstawę do skierowania sprawy do sądu lub firmy windykacyjnej.",
        ],
      },
    ],
  },
  {
    slug: "spalanie-auta-i-kilometrowka-2026-jak-liczyc-koszt-trasy",
    category: "transport-i-umowy",
    titlePl:
      "Jak policzyć spalanie auta (benzyna, diesel, EV) i koszt 100 km w 2026 roku?",
    titleEn:
      "How to Calculate Car Fuel & EV Consumption (L/100km & kWh/100km) in 2026",
    excerptPl:
      "Prosty wzór na realne spalanie w litrach na 100 km oraz kWh/100 km dla elektryka, jak prowadzić miesięczny dziennik tankowań i jak wycenić koszt przejazdu.",
    excerptEn:
      "Exact formula for L/100km and kWh/100km, trip cost calculation, and monthly fuel log PDF export.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 4,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/kalkulator-spalania",
      labelPl: "Otwórz Kalkulator Spalania i Dziennik Tankowań",
      labelEn: "Open Fuel & EV Consumption Calculator",
      descPl:
        "Zapisuj tankowania (Benzyna, Diesel, LPG, EV) w przeglądarce i pobieraj miesięczny raport kosztów PDF.",
      descEn: "Track refuels and EV charges locally and export a clean monthly PDF report.",
    },
    secondaryTool: {
      href: "/kalkulator-transportu",
      labelPl: "Kalkulator Kosztów Transportu TSL",
    },
    keyTakeaways: [
      "Najdokładniejszy pomiar spalania to metoda „pod korek”: (zatankowane litry / przejechane kilometry) × 100.",
      "Dla samochodu elektrycznego (EV) analogiczny wzór to: (zużyte kWh / przejechane km) × 100, a koszt 100 km = zużycie kWh × cena 1 kWh.",
      "Prowadząc dziennik tankowań w CalcuPDF, po miesiącu jednym kliknięciem pobierasz gotowy raport PDF do rozliczenia trasy lub kontroli budżetu.",
    ],
    sections: [
      {
        heading: "1. Wzór na spalanie i koszt 100 km (Spalinowe vs Elektryczne)",
        paragraphs: [
          "Komputer pokładowy w samochodzie często zaniża rzeczywiste zużycie paliwa o 0,3-0,8 l/100 km. Aby poznać prawdziwy koszt eksploatacji auta, zatankuj do pełna, wyzeruj licznik dzienny, a przy kolejnym tankowaniu do pełna wpisz litry i przejechany dystans do kalkulatora.",
        ],
        table: {
          headers: ["Typ napędu", "Wzór na zużycie / 100 km", "Przykładowy koszt 100 km"],
          rows: [
            ["Benzyna / Diesel (7,0 l/100 km)", "(Litry ÷ Kilometry) × 100", "7,0 × 6,40 zł = 44,80 zł"],
            ["LPG (9,5 l/100 km)", "(Litry LPG ÷ Kilometry) × 100", "9,5 × 3,10 zł = 29,45 zł"],
            ["Elektryk EV - ładowanie w domu (17 kWh)", "(kWh ÷ Kilometry) × 100", "17 × 1,10 zł = 18,70 zł"],
            ["Elektryk EV - szybka ładowarka DC (17 kWh)", "(kWh ÷ Kilometry) × 100", "17 × 2,80 zł = 47,60 zł"],
          ],
        },
      },
      {
        heading: "2. Jak dokładnie zmierzyć spalanie metodą pod korek i uniknąć błędów",
        paragraphs: [
          "Jednorazowe zatankowanie za 100 zł nie pozwala policzyć wiarygodnego spalania, ponieważ wskaźnik poziomu paliwa na desce rozdzielczej jest orientacyjny. Najbardziej miarodajna jest metoda pełnego baku powtórzona na co najmniej dwóch kolejnych tankowaniach.",
        ],
        bullets: [
          "Zatankuj pojazd do pierwszego odbicia pistoletu i zapisz aktualny stan licznika (lub wyzeruj licznik dzienny).",
          "Przejedź normalny cykl tras (miasto, droga krajowa, autostrada) - im dłuższy dystans, tym mniejszy błąd pomiarowy.",
          "Zatankuj ponownie do pierwszego odbicia (najlepiej na tym samym dystrybutorze) i podstaw zatankowane litry oraz dystans do wzoru.",
          "W przypadku auta elektrycznego uwzględniaj energię pobraną z ładowarki (z uwzględnieniem strat ładowania AC/DC), a nie wyłącznie wskazanie komputera pokładowego.",
        ],
      },
      {
        heading: "3. Koszt 1 km w firmie i rozliczenie wspólnych przejazdów",
        paragraphs: [
          "Samo paliwo lub energia elektryczna to dopiero część kosztu eksploatacji. W budżecie firmy transportowej lub usługowej warto równolegle kontrolować koszty przeglądów, opon, ubezpieczenia OC/AC oraz opłat autostradowych - dopiero suma tych składników podzielona przez roczny przebieg pokazuje prawdziwy koszt 1 kilometra.",
          "Regularne zapisywanie tankowań w Dzienniku Tankowań CalcuPDF pozwala wyeksportować czytelny raport miesięczny PDF przydatny do kontroli kosztów floty, rozliczenia wyjazdu służbowego lub podziału kosztów wspólnej podróży.",
        ],
      },
    ],
  },
  {
    slug: "leasing-czy-kredyt-na-firme-2026-koszty-vat-pit",
    category: "finanse-i-b2b",
    titlePl:
      "Leasing czy kredyt na firmę w 2026 roku? Odliczenie VAT, limity i koszty podatkowe",
    titleEn:
      "Business Leasing vs Car Loan in Poland (2026) - VAT Deduction & Tax Limits",
    excerptPl:
      "Porównanie leasingu operacyjnego i kredytu firmowego na samochód: odliczenie 50% vs 100% VAT, limity amortyzacji (spalinowe vs EV) oraz wpływ na zdolność kredytową.",
    excerptEn:
      "Operational leasing vs business loan comparison in Poland: 50%/100% VAT deduction, tax caps, and cashflow impact.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/kalkulator-marzy-vat",
      labelPl: "Kalkulator Marży, Zysku i VAT",
      labelEn: "Margin & VAT Calculator",
      descPl:
        "Przelicz raty netto/brutto i sprawdź, ile sprzedaży musi wypracować firma, aby bezpiecznie sfinansować nowy pojazd.",
      descEn: "Calculate net/gross values and required revenue to cover monthly vehicle costs.",
    },
    secondaryTool: {
      href: "/kalkulator-spalania",
      labelPl: "Kalkulator Spalania i Kosztu 100 km",
    },
    keyTakeaways: [
      "W leasingu operacyjnym całą opłatę wstępną i raty (do ustawowego limitu wartości pojazdu) wrzucasz bezpośrednio w koszty uzyskania przychodu.",
      "Przy użytku mieszanym (firma + prywatnie) odliczasz 50% VAT od rat, paliwa i serwisu; 100% VAT wymaga zgłoszenia VAT-26 i kilometrówki.",
      "Dla samochodów elektrycznych (EV) limit podatkowy jest wyższy (225 000 zł) niż dla aut spalinowych.",
    ],
    sections: [
      {
        heading: "1. Leasing operacyjny vs kredyt firmowy - szybkie porównanie",
        paragraphs: [
          "Wybór między leasingiem a kredytem zależy przede wszystkim od formy opodatkowania (skala/liniowy vs ryczałt) oraz tego, czy firma chce szybko obniżyć podatek dochodowy, czy od razu wpisać auto do majątku firmy.",
        ],
        table: {
          headers: ["Kryterium", "Leasing operacyjny", "Kredyt firmowy"],
          rows: [
            ["Właściciel pojazdu w trakcie umowy", "Firma leasingowa", "Przedsiębiorca od 1. dnia"],
            ["Rozliczanie w kosztach PIT/CIT", "Opłata wstępna + raty miesięczne", "Amortyzacja + same odsetki"],
            ["Odliczenie VAT", "50% lub 100% od każdej faktury za ratę", "50% lub 100% jednorazowo przy zakupie"],
            ["Wpływ na zdolność kredytową (BIK)", "Mniejsze obciążenie niż kredyt", "Widoczny jako pełne zadłużenie"],
          ],
        },
      },
      {
        heading: "2. Odliczenie VAT 50% vs 100% oraz limity podatkowe pojazdów",
        paragraphs: [
          "Sposób wykorzystania samochodu w firmie decyduje o tym, jaką część podatku VAT można odliczyć. Standardowy użytek mieszany (firmowy i prywatny) uprawnia do odliczenia 50% VAT od rat, czynszu inicjalnego, paliwa i serwisu bez konieczności prowadzenia szczegółowej ewidencji przebiegu.",
          "Pełne odliczenie 100% VAT wymaga wyłącznego użytku służbowego, złożenia zgłoszenia VAT-26 w urzędzie skarbowym, wprowadzenia regulaminu korzystania z pojazdu oraz prowadzenia szczegółowej kilometrówki VAT. Przed podpisaniem umowy sprawdź również aktualnie obowiązujące na dzień zakupu limity zaliczania wartości auta w koszty PIT/CIT (inne dla aut spalinowych i elektrycznych) wraz z księgowym.",
        ],
        bullets: [
          "Przy ryczałcie od przychodów ewidencjonowanych nie odliczasz kosztów uzyskania przychodu - kluczowa staje się tarcza VAT i całkowity koszt finansowania (RRSO / suma opłat).",
          "Na skali podatkowej i podatku liniowym wysoka opłata wstępna w leasingu operacyjnym pozwala szybciej obniżyć bieżący podatek dochodowy.",
          "Uwzględnij całkowity koszt polisy GAP, ubezpieczenia AC/OC wymaganego przez leasingodawcę oraz opłat za tabelę opłat i prowizji.",
        ],
      },
      {
        heading: "3. Jak policzyć, ile sprzedaży musi wypracować firma na ratę auta",
        paragraphs: [
          "Zanim podpiszesz umowę na 36 lub 48 miesięcy, przelicz całkowity miesięczny koszt pojazdu (rata netto + nieodliczony VAT + paliwo/energia + ubezpieczenie i serwis) i sprawdź go w relacji do Twojej realnej marży netto. Jeśli Twoja marża wynosi 25%, to każda kwota 2 000 zł stałego kosztu auta wymaga wygenerowania 8 000 zł dodatkowej sprzedaży netto co miesiąc.",
          "Takie proste przeliczenie w Kalkulatorze Marży i VAT oraz Kalkulatorze Spalania pozwala podjąć bezpieczną decyzję finansową bez obciążania płynności firmy.",
        ],
      },
    ],
  },
  {
    slug: "wypowiedzenie-umowy-o-prace-2026-okresy-wzor-pdf",
    category: "prawo-i-faktury",
    titlePl:
      "Wypowiedzenie umowy o pracę 2026 - okresy wypowiedzenia, urlop i wzór PDF",
    titleEn:
      "Employment Termination Notice in Poland (2026) - Notice Periods & PDF Template",
    excerptPl:
      "Ile trwa okres wypowiedzenia (2 tygodnie, 1 miesiąc czy 3 miesiące), od kiedy dokładnie się liczy i jak poprawnie wręczyć wypowiedzenie lub porozumienie stron.",
    excerptEn:
      "Statutory notice periods under Polish Labor Code (2 weeks, 1 month, 3 months), start dates, and ready A4 PDF template.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/dokumenty/wypowiedzenie-umowy",
      labelPl: "Wygeneruj Wypowiedzenie Umowy o Pracę PDF",
      labelEn: "Create Termination Notice PDF",
      descPl:
        "Gotowy druk A4 zgodny z Kodeksem pracy (za wypowiedzeniem lub za porozumieniem stron) z potwierdzeniem odbioru.",
      descEn: "Ready A4 termination notice compliant with Polish Labor Code.",
    },
    secondaryTool: {
      href: "/kalkulator-wynagrodzen",
      labelPl: "Kalkulator Wynagrodzeń 2026 (Brutto → Netto)",
    },
    sources: [
      "Ustawa z dnia 26 czerwca 1974 r. - Kodeks pracy (art. 30-36)",
    ],
    keyTakeaways: [
      "Okres wypowiedzenia liczony w miesiącach kończy się ZAWSZE w ostatnim dniu miesiąca kalendarzowego, a liczony w tygodniach - w sobotę.",
      "Pracownik składający wypowiedzenie nie musi podawać przyczyny (w przeciwieństwie do pracodawcy przy umowie na czas nieokreślony i określony).",
      "Sporządź dokument w 2 egzemplarzach i poproś dział kadr lub przełożonego o datę i podpis potwierdzający odbiór na Twojej kopii.",
    ],
    sections: [
      {
        heading: "1. Ustawowe okresy wypowiedzenia (art. 36 Kodeksu pracy)",
        paragraphs: [
          "Długość okresu wypowiedzenia umowy na czas określony i nieokreślony zależy wyłącznie od łącznego stażu pracy u danego pracodawcy (wliczając poprzednie umowy u tego samego pracodawcy).",
        ],
        table: {
          headers: ["Staż pracy u danego pracodawcy", "Okres wypowiedzenia", "Dzień zakończenia umowy"],
          rows: [
            ["Krócej niż 6 miesięcy", "2 tygodnie", "Sobota"],
            ["Co najmniej 6 miesięcy (do 3 lat)", "1 miesiąc", "Ostatni dzień miesiąca"],
            ["Co najmniej 3 lata", "3 miesiące", "Ostatni dzień miesiąca"],
          ],
        },
      },
      {
        heading: "2. Jak liczyć bieg okresu wypowiedzenia i rozliczyć urlop",
        paragraphs: [
          "Okres wypowiedzenia liczony w miesiącach rozpoczyna się od pierwszego dnia kolejnego miesiąca kalendarzowego po dniu złożenia pisma i kończy się w ostatnim dniu ostatniego miesiąca. Przykładowo, złożenie 1-miesięcznego wypowiedzenia 10 maja oznacza rozwiązanie umowy 30 czerwca.",
          "W trakcie wypowiedzenia pracodawca może wysłać pracownika na zaległy i bieżący urlop wypoczynkowy (art. 167(1) KP). Jeśli pracownik nie wykorzysta należnego urlopu do dnia ustania stosunku pracy, przysługuje mu ekwiwalent pieniężny za niewykorzystane dni.",
        ],
        bullets: [
          "Przy porozumieniu stron (art. 30 par. 1 pkt 1 KP) obie strony mogą dowolnie ustalić datę zakończenia pracy - nawet z dnia na dzień.",
          "Dni na poszukiwanie pracy (2 lub 3 dni robocze) przysługują wyłącznie wtedy, gdy wypowiedzenie złożył pracodawca i okres wypowiedzenia wynosi co najmniej 2 tygodnie.",
          "Po zakończeniu umowy pracodawca ma obowiązek wydać świadectwo pracy niezwłocznie w dniu rozwiązania stosunku pracy (lub dostarczyć je w ciągu 7 dni).",
        ],
      },
      {
        heading: "3. Jak poprawnie złożyć wypowiedzenie, aby mieć dowód doręczenia",
        paragraphs: [
          "Najpewniejszą metodą jest wręczenie pisma w dwóch jednobrzmiących egzemplarzach przełożonemu lub działowi kadr i uzyskanie na swojej kopii daty wpływu oraz czytelnego podpisu osoby upoważnionej.",
          "Jeżeli pracujesz zdalnie, możesz wysłać podpisane pismo listem poleconym za potwierdzeniem odbioru (ZPO) albo podpisać je kwalifikowanym podpisem elektronicznym (zwykły e-mail bez podpisu kwalifikowanego nie zachowuje formy pisemnej wymaganej przez Kodeks pracy, choć wywołuje skutek rozwiązania umowy z wadą formalną).",
        ],
      },
    ],
  },
  {
    slug: "umowa-zlecenie-a-umowa-o-dzielo-2026-zus-podatki-wzor",
    category: "prawo-i-faktury",
    titlePl:
      "Umowa zlecenie a umowa o dzieło w 2026 roku - składki ZUS, PIT i gotowe wzory PDF",
    titleEn:
      "Mandate Contract vs Specific-Task Contract in Poland (2026) - ZUS, Tax & PDF",
    excerptPl:
      "Kiedy możesz podpisać umowę o dzieło bez ZUS, jak działa ulga dla studentów do 26. roku życia na zleceniu i kiedy zgłosić RUD do ZUS.",
    excerptEn:
      "Key legal and ZUS contribution differences between Umowa Zlecenie and Umowa o Dzieło in Poland.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/dokumenty/umowa-zlecenie-dzielo",
      labelPl: "Wygeneruj Umowę Zlecenie PDF",
      labelEn: "Create Mandate Contract PDF",
      descPl:
        "Gotowy wzór A4 z kwotą wynagrodzenia słownie, zakresem czynności i klauzulami Kodeksu cywilnego.",
      descEn: "Ready A4 Umowa Zlecenie PDF template with automatic amount in words.",
    },
    secondaryTool: {
      href: "/kalkulator-wynagrodzen",
      labelPl: "Policz Brutto → Netto (Zlecenie / Dzieło)",
    },
    sources: [
      "Kodeks cywilny (art. 627 - umowa o dzieło, art. 734 - umowa zlecenia)",
    ],
    keyTakeaways: [
      "Umowa o dzieło wymaga konkretnego, mierzalnego rezultatu (np. projekt logo, strona WWW, mebel na wymiar) i nie podlega standardowym składkom ZUS (wymaga zgłoszenia RUD w 7 dni).",
      "Umowa zlecenie to umowa starannego działania (np. obsługa klienta, prace biurowe, sprzątanie) - dla uczniów i studentów do 26 lat brutto = netto (0% ZUS i 0% PIT).",
    ],
    sections: [
      {
        heading: "1. Zlecenie vs Dzieło - najważniejsze różnice",
        paragraphs: [
          "Błędne nazwanie stałej pracy umową o dzieło może zostać zakwestionowane podczas kontroli ZUS. Zawsze dopasuj rodzaj umowy do rzeczywistego charakteru wykonywanych zadań.",
        ],
        table: {
          headers: ["Cecha", "Umowa Zlecenie", "Umowa o Dzieło"],
          rows: [
            ["Przedmiot umowy", "Staranne wykonywanie czynności", "Konkretny, sprawdzalny rezultat"],
            ["Składki ZUS", "Obowiązkowe (chyba że student < 26 lat lub inny etat ≥ minimalna)", "Brak ZUS (obowiązek zgłoszenia RUD)"],
            ["Minimalna stawka godzinowa", "TAK (obowiązuje ustawowe minimum)", "NIE"],
            ["Koszty uzyskania przychodu", "20% (lub 50% z prawami autorskimi)", "20% (lub 50% dla twórców)"],
          ],
        },
      },
      {
        heading: "2. Zgłoszenie RUD do ZUS oraz ulga dla młodych do 26. roku życia",
        paragraphs: [
          "Każdy płatnik składek lub osoba fizyczna zlecająca umowę o dzieło (z wyjątkami przewidzianymi w ustawie, np. gdy dzieło wykonuje własny pracownik) ma obowiązek zgłosić zawarcie umowy na formularzu ZUS RUD w terminie 7 dni od jej podpisania. Brak zgłoszenia może zostać wychwycony podczas kontroli płatnika.",
          "W przypadku umowy zlecenia zawartej z uczniem szkoły ponadpodstawowej lub studentem do ukończenia 26. roku życia zleceniodawca nie zgłasza zleceniobiorcy do ubezpieczeń ZUS, a przychód objęty jest ulgą PIT dla młodych (do ustawowego limitu rocznego) - kwota brutto odpowiada wtedy kwocie netto.",
        ],
        bullets: [
          "Przy zleceniu dla osoby pracującej równolegle na etacie co najmniej za minimalne wynagrodzenie opłaca się zasadniczo wyłącznie składkę zdrowotną.",
          "Do umowy zlecenia zawsze prowadź ewidencję liczby godzin wykonywania zlecenia, aby wykazać przestrzeganie minimalnej stawki godzinowej.",
          "Do umowy o dzieło dołącz protokół odbioru dzieła potwierdzający przekazanie konkretnego, namacalnego rezultatu.",
        ],
      },
      {
        heading: "3. Jak wybrać właściwą umowę i bezpiecznie ją spisać",
        paragraphs: [
          "Zanim wybierzesz wzór umowy, zadaj jedno pytanie kontrolne: czy płacisz za dostępność i powtarzalne czynności (wtedy właściwe jest zlecenie), czy za zamknięty, samodzielny efekt z odpowiedzialnością za wady (wtedy właściwe jest dzieło). W razie wątpliwości przy długotrwałej współpracy bezpieczniejszą formą bywa zlecenie lub kontrakt B2B.",
          "W umowie jasno opisz przedmiot prac, sposób odbioru, termin płatności (np. 14 dni od rachunku), ewentualne przeniesienie majątkowych praw autorskich oraz zasady rozwiązania umowy.",
        ],
      },
    ],
  },
  {
    slug: "najem-okazjonalny-2026-jak-zrobic-koszt-notariusza-pakiet",
    category: "prawo-i-faktury",
    titlePl:
      "Najem okazjonalny w 2026 roku - jakie dokumenty, koszt notariusza i zgłoszenie do US",
    titleEn:
      "Occasional Lease in Poland (2026) - Required Documents, Notary Fee & Tax Office",
    excerptPl:
      "Kompletna instrukcja najmu okazjonalnego krok po kroku: 3 obowiązkowe załączniki, ile kosztuje akt u notariusza oraz termin 14 dni na zgłoszenie do Urzędu Skarbowego.",
    excerptEn:
      "Step-by-step Polish occasional lease guide: 3 mandatory attachments, notary fee cap, and 14-day tax office reporting.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/dokumenty/najem-okazjonalny-pakiet",
      labelPl: "Wygeneruj Pakiet Najmu Okazjonalnego PDF",
      labelEn: "Create Occasional Lease Pack PDF",
      descPl:
        "Kompletna umowa najmu okazjonalnego wraz ze wskazaniem lokalu zastępczego i zgodą właściciela lokalu.",
      descEn: "Complete Polish occasional lease pack ready for notary and tax office.",
    },
    secondaryTool: {
      href: "/dokumenty/protokol-zdawczo-odbiorczy-mieszkania",
      labelPl: "Protokół Zdawczo-Odbiorczy Mieszkania",
    },
    sources: [
      "Ustawa o ochronie praw lokatorów (art. 19a-19e - najem okazjonalny)",
    ],
    keyTakeaways: [
      "Najem okazjonalny może zawrzeć wyłącznie osoba fizyczna nieprowadząca działalności gospodarczej w zakresie wynajmu lokali.",
      "Właściciel ma dokładnie 14 dni od rozpoczęcia najmu na zgłoszenie umowy do naczelnika Urzędu Skarbowego - bez tego rygor egzekucji jest nieważny!",
      "Koszt oświadczenia o poddaniu się egzekucji u notariusza jest ustawowo ograniczony (ok. 400-550 zł brutto z wypisami).",
    ],
    sections: [
      {
        heading: "1. Trzy obowiązkowe załączniki do najmu okazjonalnego",
        paragraphs: [
          "Sama umowa najmu okazjonalnego nie wystarczy, aby skorzystać z uproszczonej eksmisji. Zgodnie z art. 19a ustawy muszą jej towarzyszyć trzy załączniki:",
        ],
        bullets: [
          "Oświadczenie najemcy w formie aktu notarialnego o poddaniu się egzekucji i zobowiązaniu do opróżnienia lokalu.",
          "Wskazanie przez najemcę innego lokalu, w którym będzie mógł zamieszkać w przypadku egzekucji.",
          "Oświadczenie właściciela tego drugiego lokalu o wyrażeniu zgody na zamieszkanie najemcy (na żądanie właściciela - z podpisem notarialnie poświadczonym).",
        ],
      },
      {
        heading: "2. Procedura krok po kroku i zgłoszenie do Urzędu Skarbowego w 14 dni",
        paragraphs: [
          "Aby najem okazjonalny zadziałał zgodnie z przepisami art. 19a-19e ustawy o ochronie praw lokatorów, zachowaj ścisłą kolejność czynności. Najpierw strony podpisują umowę najmu okazjonalnego (na czas oznaczony, nie dłuższy niż 10 lat), a najemca organizuje zgodę właściciela lokalu zastępczego i podpisuje u notariusza akt o poddaniu się egzekucji.",
          "Kluczowy termin to 14 dni od dnia rozpoczęcia najmu: właściciel musi zgłosić zawarcie umowy naczelnikowi właściwego Urzędu Skarbowego (można to zrobić osobiście, pocztą ZPO lub elektronicznie przez e-Urząd Skarbowy). Na żądanie najemcy właściciel ma obowiązek przedstawić potwierdzenie tego zgłoszenia.",
        ],
        table: {
          headers: ["Etap", "Kto odpowiada", "Termin / uwaga"],
          rows: [
            ["Podpisanie umowy najmu okazjonalnego", "Właściciel i najemca", "Forma pisemna pod rygorem nieważności"],
            ["Akt notarialny o poddaniu się egzekucji", "Najemca u notariusza", "Przed wydaniem kluczy do lokalu"],
            ["Zgłoszenie umowy do Urzędu Skarbowego", "Właściciel lokalu", "Maksymalnie 14 dni od rozpoczęcia najmu"],
            ["Protokół zdawczo-odbiorczy i liczniki", "Obie strony", "W dniu przekazania kluczy"],
          ],
        },
      },
      {
        heading: "3. Ile kosztuje notariusz i co robić, gdy lokal zastępczy straci ważność",
        paragraphs: [
          "Maksymalne wynagrodzenie notariusza za sporządzenie oświadczenia o poddaniu się egzekucji jest ograniczone ustawowo do 1/10 minimalnego wynagrodzenia za pracę (plus VAT i niewielka opłata za wypisy). Strony mogą dowolnie umówić się, kto pokrywa ten koszt lub podzielić go po połowie.",
          "Jeśli w trakcie najmu najemca utraci możliwość zamieszkania w lokalu wskazanym w załączniku, ma ustawowy obowiązek w terminie 21 dni wskazać inny lokal i przedstawić nowe oświadczenie jego właściciela. Niedopełnienie tego obowiązku daje właścicielowi prawo do wypowiedzenia umowy najmu.",
        ],
      },
    ],
  },
  {
    slug: "jak-napisac-reklamacje-towaru-rekojmia-2026-wzor-pdf",
    category: "prawo-i-faktury",
    titlePl:
      "Reklamacja towaru i rękojmia w 2026 roku - termin 14 dni, zwrot pieniędzy i wzór PDF",
    titleEn:
      "Consumer Product Complaint & Warranty Claim in Poland (2026) - 14-Day Rule & PDF",
    excerptPl:
      "Kupiłeś wadliwy sprzęt, buty lub auto? Sprawdź, jak napisać skuteczną reklamację z tytułu niezgodności towaru z umową (2 lata ochrony) i co daje brak odpowiedzi w 14 dni.",
    excerptEn:
      "How to file a Polish consumer complaint under the 2-year statutory liability rule and 14-day automatic acceptance.",
    publishedAt: "2026-12-21",
    updatedAt: "2026-12-21",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/dokumenty/reklamacja-towaru",
      labelPl: "Wygeneruj Reklamację Towaru PDF",
      labelEn: "Create Product Complaint PDF",
      descPl:
        "Gotowe pismo reklamacyjne A4 z żądaniem naprawy, wymiany, obniżenia ceny lub zwrotu pieniędzy.",
      descEn: "Ready A4 Polish consumer complaint letter with statutory deadlines.",
    },
    secondaryTool: {
      href: "/dokumenty",
      labelPl: "Wszystkie wzory pism i umów (9)",
    },
    sources: [
      "Ustawa z dnia 30 maja 2014 r. o prawach konsumenta (rozdział 5a - niezgodność towaru z umową)",
    ],
    keyTakeaways: [
      "Sprzedawca odpowiada za niezgodność towaru z umową przez 2 lata od wydania towaru - a przez pełne 2 lata obowiązuje domniemanie, że wada istniała w chwili zakupu.",
      "Jeśli sprzedawca nie odpowie na reklamację konsumenta w ciągu 14 dni kalendarzowych, uznaje się, że reklamacja została w całości ZAAKCEPTOWANA.",
      "Do złożenia reklamacji nie potrzebujesz papierowego paragonu - wystarczy potwierdzenie płatności kartą, przelew lub faktura.",
    ],
    sections: [
      {
        heading: "1. Czego możesz żądać w reklamacji?",
        paragraphs: [
          "W pierwszym kroku konsument może żądać naprawy lub wymiany towaru na nowy (bez żadnych kosztów przesyłki). Jeśli sprzedawca odmówi, nie naprawi towaru w rozsądnym czasie, wada powróci lub jest bardzo istotna - możesz żądać obniżenia ceny albo pełnego zwrotu pieniędzy (odstąpienie od umowy).",
        ],
      },
      {
        heading: "2. Termin 14 dni na odpowiedź i zasady reklamacji bez papierowego paragonu",
        paragraphs: [
          "Zgodnie z ustawą o prawach konsumenta przedsiębiorca ma 14 dni kalendarzowych od otrzymania reklamacji na udzielenie odpowiedzi na papierze lub innym trwałym nośniku (np. e-mail). Brak odpowiedzi w tym terminie oznacza z mocy prawa pełne uznanie reklamacji zgodnie z żądaniem konsumenta.",
          "Sprzedawca nie może uzależniać przyjęcia reklamacji od okazania papierowego paragonu ani oryginalnego pudełka. Wystarczy dowolny dowód zakupu u tego sprzedawcy: potwierdzenie płatności kartą, wyciąg bankowy, faktura elektroniczna lub potwierdzenie zamówienia w e-mailu.",
        ],
        table: {
          headers: ["Ścieżka reklamacji", "Podstawa prawna", "Kluczowa zaleta"],
          rows: [
            ["Niezgodność towaru z umową (do sprzedawcy)", "Ustawa o prawach konsumenta (2 lata)", "Sztywny termin 14 dni i silna ochrona ustawowa"],
            ["Gwarancja (do producenta / gwaranta)", "Dobrowolna karta gwarancyjna", "Czasem dłuższy okres (np. 3-5 lat) lub serwis door-to-door"],
          ],
        },
      },
      {
        heading: "3. Jak przygotować pismo reklamacyjne i wysłać je bezpiecznie",
        paragraphs: [
          "W treści reklamacji opisz konkretnie, na czym polega niezgodność towaru z umową, podaj datę zakupu i datę zauważenia wady oraz jednoznacznie wskaż żądanie (np. naprawa albo wymiana). Zawsze załącz wyraźne zdjęcia wady oraz kopię dowodu zakupu.",
          "Pismo wyślij na oficjalny adres e-mail sprzedawcy (zachowując potwierdzenie wysłania) albo złóż w dwóch egzemplarzach w sklepie stacjonarnym za podpisem i datą wpływu na Twojej kopii. W razie bezpodstawnej odmowy możesz bezpłatnie skorzystać z pomocy powiatowego lub miejskiego rzecznika konsumentów.",
        ],
      },
    ],
  },
  {
    slug: "faktura-korygujaca-2026-kiedy-wystawic-ksef-wzor",
    category: "prawo-i-faktury",
    titlePl:
      "Faktura korygująca w 2026 roku - kiedy wystawić, jak policzyć różnicę i co z KSeF FA(3)?",
    titleEn:
      "Polish Credit Note / Correction Invoice (2026) - Art. 106j VAT & KSeF FA(3) Guide",
    excerptPl:
      "Pomyliłeś kwotę, stawkę VAT, NIP albo klient zwrócił towar? Zobacz, kiedy wystawić fakturę korygującą (art. 106j ustawy o VAT), jak wykazać pozycje przed i po korekcie oraz pobrać PDF/XML.",
    excerptEn:
      "When and how to issue a Polish correction invoice (faktura korygująca) under Art. 106j VAT Act and KSeF FA(3).",
    publishedAt: "2026-12-22",
    updatedAt: "2026-12-22",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/generator-faktur",
      labelPl: "Wystaw Fakturę Korygującą PDF + XML",
      labelEn: "Create Correction Invoice PDF + XML",
      descPl:
        "Konwersja 1 kliknięciem z faktury VAT do korekty (art. 106j) z automatyczną różnicą po minus przed.",
      descEn: "1-click conversion from VAT invoice to Art. 106j correction with automatic diff.",
    },
    secondaryTool: {
      href: "/blog/ksef-fa3-faktura-vat-obowiazkowe-pola-2026",
      labelPl: "Poradnik: KSeF FA(3) 2026",
    },
    sources: [
      "Ustawa o podatku od towarów i usług - art. 106j (elementy faktury korygującej)",
      "Ministerstwo Finansów - struktura logiczna FA(3) dla KSeF (RodzajFaktury: KOR)",
    ],
    keyTakeaways: [
      "Fakturę korygującą wystawia wyłącznie sprzedawca - m.in. przy udzieleniu rabatu, zwrocie towaru, pomyłce w cenie, stawce VAT lub danych nabywcy.",
      "Na dokumencie muszą znaleźć się: numer i data faktury pierwotnej, przyczyna korekty oraz kwota różnicy netto, VAT i brutto (po minus przed).",
      "W KSeF FA(3) faktura korygująca ma oznaczenie RodzajFaktury = KOR oraz obowiązkową sekcję DaneFaKorygowanej.",
    ],
    sections: [
      {
        heading: "1. Obowiązkowe elementy faktury korygującej (art. 106j VAT)",
        paragraphs: [
          "Każda faktura korygująca musi zawierać numer kolejny, datę wystawienia, dane z faktury pierwotnej (numer, data, strony transakcji) oraz wyraźne wskazanie przyczyny korekty - np. rabat potransakcyjny, zwrot towaru lub błąd rachunkowy.",
          "Jeżeli korekta wpływa na podstawę opodatkowania lub kwotę podatku, na wydruku wykazujemy różnicę (kwota po korekcie minus kwota przed korektą) z podziałem na stawki VAT.",
        ],
      },
      {
        heading: "2. Korekta in minus a korekta in plus",
        paragraphs: [
          "Korekta in minus (zmniejszenie ceny lub zwrot) pozwala obniżyć VAT należny po spełnieniu warunków uzgodnienia i udokumentowania z nabywcą (lub z chwilą otrzymania potwierdzenia w KSeF). Korektę in plus (podwyższenie ceny) rozlicza się w okresie pierwotnym, jeśli błąd istniał od początku, albo na bieżąco, gdy przyczyna powstała później.",
        ],
      },
      {
        heading: "3. Jak sprawdzić korektę przed wystawieniem i wysyłką do KSeF FA(3)",
        paragraphs: [
          "Najczęstsze błędy przy wystawianiu faktur korygujących to pominięcie wyraźnego zestawienia „przed korektą / po korekcie / różnica”, błędny znak kwoty różnicy (dodatni zamiast ujemnego przy zwrocie) oraz brak numeru KSeF faktury pierwotnej, jeśli była wcześniej wystawiona ustrukturyzowanie.",
          "W Generatorze Faktur CalcuPDF możesz w jednym kroku przekształcić zapisaną fakturę w korektę art. 106j, wpisać powód korekty i pobrać zarówno czysty wydruk A4 PDF, jak i szkic struktury FA(3) XML (RodzajFaktury: KOR) do weryfikacji w swoim programie księgowym.",
        ],
        bullets: [
          "Zweryfikuj numer, datę wystawienia i numer NIP z faktury pierwotnej.",
          "Wpisz precyzyjną przyczynę korekty (np. zwrot części towaru, rabat 10%, korekta błędnej stawki VAT).",
          "Zachowaj korespondencję z klientem potwierdzającą uzgodnienie warunków korekty in minus (jeśli faktura wystawiana jest poza KSeF).",
        ],
      },
    ],
  },
  {
    slug: "faktura-zaliczkowa-i-koncowa-2026-rozliczenie-vat",
    category: "prawo-i-faktury",
    titlePl:
      "Faktura zaliczkowa i końcowa w 2026 roku - termin 15. dnia, rozliczenie VAT i wzór PDF",
    titleEn:
      "Polish Advance & Final Invoice (2026) - Art. 106f VAT Rules & PDF Generator",
    excerptPl:
      "Otrzymałeś zaliczkę od klienta B2B lub na budowę? Sprawdź, kiedy musisz wystawić fakturę zaliczkową (art. 106f VAT), kiedy możesz ją pominąć i jak prawidłowo rozliczyć fakturę końcową.",
    excerptEn:
      "How to issue Polish advance (zaliczkowa) and final (końcowa) VAT invoices under Art. 106f.",
    publishedAt: "2026-12-22",
    updatedAt: "2026-12-22",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/generator-faktur",
      labelPl: "Wystaw Fakturę Zaliczkową PDF",
      labelEn: "Create Advance Invoice PDF",
      descPl:
        "Gotowy tryb Faktury Zaliczkowej (art. 106f) z automatycznym wyliczeniem VAT metodą w stu i kodem QR KSeF.",
      descEn: "Ready Art. 106f advance invoice mode with automatic VAT calculation.",
    },
    secondaryTool: {
      href: "/generator-ofert",
      labelPl: "Generator Ofert A4 (1-klik → Faktura)",
    },
    sources: [
      "Ustawa o VAT - art. 106b ust. 1 pkt 4 oraz art. 106f (faktura zaliczkowa i końcowa)",
    ],
    keyTakeaways: [
      "Fakturę zaliczkową wystawia się co do zasady do 15. dnia miesiąca następującego po miesiącu otrzymania zaliczki.",
      "Jeśli całość dostawy/usługi i otrzymanie zaliczki nastąpią w tym samym miesiącu, od września 2023 r. nie trzeba wystawiać osobnej zaliczkowej - wystarczy jedna faktura końcowa.",
      "Jeśli zaliczka pokryła 100% wartości zamówienia, nie wystawia się już faktury końcowej.",
    ],
    sections: [
      {
        heading: "1. Jak policzyć VAT od otrzymanej zaliczki?",
        paragraphs: [
          "Otrzymana od klienta zaliczka jest kwotą brutto - podatek VAT liczymy tzw. metodą „w stu” (dla stawki 23%: kwota zaliczki × 23 / 123). Na fakturze zaliczkowej wskazujemy również całkowitą wartość zamówienia oraz numer zamówienia lub umowy.",
        ],
      },
      {
        heading: "2. Faktura końcowa po zaliczce",
        paragraphs: [
          "Na fakturze końcowej wykazujemy pełną wartość zrealizowanej usługi/dostawy, pomniejszoną o sumę otrzymanych zaliczek, wraz z wykazem numerów wcześniejszych faktur zaliczkowych.",
        ],
      },
      {
        heading: "3. Najczęstsze pułapki w rozliczaniu zaliczek (przychód PIT a obowiązek VAT)",
        paragraphs: [
          "Otrzymanie zaliczki co do zasady rodzi obowiązek podatkowy w VAT w dacie wpływu pieniędzy na rachunek bankowy, ale nie stanowi jeszcze przychodu w podatku dochodowym PIT/CIT (chyba że wpłata ma charakter definitywny lub podatnik rozlicza ją na kasie fiskalnej zgodnie z wybraną opcją). Przychód podatkowy powstaje dopiero w dniu wykonania usługi lub wydania towaru.",
          "Przy serii kilku zaliczek na jedno większe zlecenie (np. w budownictwie lub przy produkcji mebli na wymiar) pilnuj spójnego numeru zamówienia na każdej fakturze zaliczkowej, aby na fakturze końcowej łatwo zestawić sumę wpłat i pozostałą kwotę do zapłaty.",
        ],
        bullets: [
          "Zawsze przeliczaj otrzymaną zaliczkę metodą „w stu” - kwota na przelewie jest kwotą brutto.",
          "Jeśli zaliczka wpłynęła w tym samym miesiącu co finalne wykonanie usługi, możesz wystawić od razu jedną fakturę końcową ze wskazaniem daty otrzymania przedpłaty.",
          "Gdy klient zrezygnuje z zamówienia i zwracasz zaliczkę, wystaw fakturę korygującą do faktury zaliczkowej.",
        ],
      },
    ],
  },
  {
    slug: "zadatek-a-zaliczka-2026-roznice-pokwitowanie-kw",
    category: "finanse-i-b2b",
    titlePl:
      "Zadatek a zaliczka w 2026 roku - różnice (art. 394 KC), zwrot w podwójnej wysokości i wzór KW",
    titleEn:
      "Earnest Money (Zadatek) vs Advance Payment (Zaliczka) in Poland (2026) - Art. 394 CC",
    excerptPl:
      "Wpłacasz gotówkę za auto, remont lub rezerwację mieszkania? Jedno słowo na pokwitowaniu decyduje, czy odzyskasz pieniądze. Sprawdź różnice między zadatkiem a zaliczką i pobierz gotowy druk KW.",
    excerptEn:
      "Legal differences between zadatek (Art. 394 Civil Code) and zaliczka in Poland plus ready cash receipt PDF.",
    publishedAt: "2026-12-22",
    updatedAt: "2026-12-22",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/dokumenty/pokwitowanie-zadatku-zaliczki",
      labelPl: "Wygeneruj Pokwitowanie KW (Zadatek / Zaliczka)",
      labelEn: "Create Cash Receipt KW PDF",
      descPl:
        "Gotowe pokwitowanie odbioru gotówki z kwotą słownie, pozostałą sumą do zapłaty i powołaniem na art. 394 KC.",
      descEn: "Ready cash receipt with amount in words and Art. 394 CC clause.",
    },
    secondaryTool: {
      href: "/umowa-kupna-sprzedazy-samochodu",
      labelPl: "Umowa kupna-sprzedaży samochodu PDF",
    },
    sources: [
      "Kodeks cywilny - art. 394 (zadatek) oraz art. 462 (pokwitowanie spełnienia świadczenia)",
    ],
    keyTakeaways: [
      "Zaliczka zawsze podlega zwrotowi w nominalnej wysokości, jeśli umowa nie dojdzie do skutku - niezależnie od tego, kto zawinił.",
      "Zadatek (art. 394 KC) chroni obie strony: gdy zrezygnuje kupujący - zadatek przepada; gdy zrezygnuje sprzedający - musi oddać podwójny zadatek.",
      "Jeśli umowa nie dojdzie do skutku za obopólną zgodą lub z przyczyn niezawinionych przez żadną ze stron, zadatek wraca w kwocie nominalnej (art. 394 § 3 KC).",
    ],
    sections: [
      {
        heading: "1. Co musi zawierać bezpieczne pokwitowanie gotówki?",
        paragraphs: [
          "Aby pokwitowanie miało pełną moc dowodową (art. 462 KC), wpisz na nim dokładne dane obu stron (imię, nazwisko, adres, PESEL), jednoznaczne określenie „ZADATEK” lub „ZALICZKA”, kwotę cyfrowo i słownie, przedmiot transakcji (np. VIN auta lub adres lokalu) oraz termin zawarcia umowy przyrzeczonej.",
        ],
      },
      {
        heading: "2. Zadatek vs Zaliczka - tabela skutków prawnych (art. 394 KC)",
        paragraphs: [
          "W codziennym obrocie te dwa pojęcia są często używane zamiennie, tymczasem Kodeks cywilny nadaje im zupełnie inne skutki w razie wycofania się jednej ze stron:",
        ],
        table: {
          headers: ["Scenariusz", "Zadatek (art. 394 KC)", "Zaliczka"],
          rows: [
            ["Umowa dochodzi do skutku", "Zalicza się na poczet ceny końcowej", "Zalicza się na poczet ceny końcowej"],
            ["Rezygnuje kupujący (z własnej winy)", "Zadatek przepada na rzecz sprzedającego", "Sprzedający musi zwrócić zaliczkę"],
            ["Rezygnuje sprzedający (z własnej winy)", "Kupujący może żądać zwrotu dwukrotności zadatku", "Sprzedający zwraca zaliczkę w nominalnej kwocie"],
            ["Rozwiązanie za zgodą obu stron / brak winy", "Zwrot w wysokości nominalnej", "Zwrot w wysokości nominalnej"],
          ],
        },
      },
      {
        heading: "3. Jak bezpiecznie wpłacić przedpłatę przy zakupie auta lub rezerwacji remontu",
        paragraphs: [
          "Jeśli wpłacasz pieniądze przed podpisaniem właściwej umowy (np. rezerwujesz samochód używany albo termin ekipy remontowej), unikaj przekazywania gotówki „na słowo”. Sporządź dwustronne pokwitowanie KW z wyraźnym wskazaniem terminu finalizacji oraz tego, co dokładnie obejmuje pozostała do zapłaty kwota.",
          "W przypadku przelewu bankowego w tytule przelewu wpisz jednoznacznie „Zadatek na poczet zakupu [przedmiot / VIN / adres]” albo „Zaliczka na poczet [zakres]” - tytuł przelewu wraz z pokwitowaniem wyklucza spór o charakter wpłaty.",
        ],
      },
    ],
  },
  {
    slug: "pelnomocnictwo-wydzial-komunikacji-poczta-2026-oplata-17-zl",
    category: "transport-i-umowy",
    titlePl:
      "Pełnomocnictwo do Wydziału Komunikacji, US i Poczty 2026 - wzór PDF i kiedy bez opłaty 17 zł?",
    titleEn:
      "Power of Attorney in Poland (2026) - Vehicle Registration, Tax Office & 17 PLN Stamp Duty",
    excerptPl:
      "Chcesz, aby bliska osoba zarejestrowała Twoje auto lub odebrała dokumenty w urzędzie? Sprawdź, kto jest zwolniony z opłaty skarbowej 17 zł i wygeneruj poprawne pełnomocnictwo A4 w 60 sekund.",
    excerptEn:
      "How to write a Polish power of attorney (pełnomocnictwo) for DMV/vehicle registration and avoid the 17 PLN fee.",
    publishedAt: "2026-12-22",
    updatedAt: "2026-12-22",
    readMinutes: 4,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/dokumenty/pelnomocnictwo-upowaznienie",
      labelPl: "Wygeneruj Pełnomocnictwo PDF A4",
      labelEn: "Create Power of Attorney PDF",
      descPl:
        "Gotowe upoważnienie do Wydziału Komunikacji, Poczty i urzędów z numerem VIN, PESEL i stopniem pokrewieństwa.",
      descEn: "Ready Polish power of attorney with presets for vehicle registration and post.",
    },
    secondaryTool: {
      href: "/umowa-kupna-sprzedazy-samochodu",
      labelPl: "Umowa kupna-sprzedaży auta + zawiadomienie",
    },
    sources: [
      "Kodeks cywilny (art. 98-109), KPA (art. 32-33) oraz Ustawa o opłacie skarbowej (część IV załącznika)",
    ],
    keyTakeaways: [
      "Opłata skarbowa 17 zł NIE obowiązuje, gdy pełnomocnikiem jest małżonek, rodzic, dziadek, dziecko, wnuk lub rodzeństwo (grupa zerowa pokrewieństwa).",
      "Dla osób spoza najbliższej rodziny (np. znajomy, partner bez ślubu) opłatę 17 zł wpłaca się na konto urzędu miasta/gminy właściwego dla miejsca złożenia dokumentu.",
      "Do rejestracji auta zawsze podaj markę, model i pełny 17-znakowy numer VIN pojazdu.",
    ],
    sections: [
      {
        heading: "1. Jakie dane sprawdzić przed wizytą w Wydziale Komunikacji?",
        paragraphs: [
          "Pełnomocnik powinien zabrać ze sobą oryginał podpisanego pełnomocnictwa, swój dowód osobisty, umowę kupna-sprzedaży lub fakturę, dowód rejestracyjny, tablice rejestracyjne oraz potwierdzenie ważnego ubezpieczenia OC.",
        ],
      },
      {
        heading: "2. Kiedy obowiązuje opłata skarbowa 17 zł, a kiedy pełnomocnictwo jest bezpłatne?",
        paragraphs: [
          "Zgodnie z ustawą o opłacie skarbowej złożenie dokumentu stwierdzającego udzielenie pełnomocnictwa w sprawie z zakresu administracji publicznej (np. rejestracja pojazdu, urząd skarbowy) podlega opłacie 17 zł, chyba że zachodzi ustawowe zwolnienie rodzinne.",
        ],
        table: {
          headers: ["Relacja z pełnomocnikiem", "Opłata skarbowa 17 zł", "Uwaga praktyczna"],
          rows: [
            ["Małżonek, rodzic, dziecko, dziadek, wnuk, rodzeństwo", "0 zł (zwolnienie ustawowe)", "Wpisz stopień pokrewieństwa w treści pełnomocnictwa"],
            ["Teściowie, szwagier, partner bez ślubu, znajomy", "17 zł", "Dołącz potwierdzenie przelewu na konto urzędu miasta/gminy"],
            ["Odbiór przesyłek na Poczcie Polskiej", "Pełnomocnictwo pocztowe", "Wymaga ustanowienia na poczcie lub w formie notarialnej"],
          ],
        },
      },
      {
        heading: "3. Pełnomocnictwo szczególne vs ogólne - co wpisać w zakresie upoważnienia",
        paragraphs: [
          "Do jednorazowych spraw urzędowych najlepiej wystawić pełnomocnictwo szczególne z dokładnie opisanym zakresem czynności (np. złożenie wniosku o rejestrację pojazdu marki X o numerze VIN Y, odbiór pozwolenia czasowego, tablic oraz stałego dowodu rejestracyjnego). Dzięki temu urząd nie zakwestionuje zbyt ogólnego sformułowania, a pełnomocnik nie otrzymuje zbędnych uprawnień w innych sprawach.",
          "Pamiętaj o własnoręcznym, czytelnym podpisie mocodawcy oraz wpisaniu daty i miejscowości wystawienia dokumentu. Jeżeli pojazd ma współwłaściciela, pełnomocnictwo powinno pochodzić od osoby nieobecnej w urzędzie.",
        ],
      },
    ],
  },
  {
    slug: "protokol-zdawczo-odbiorczy-mieszkania-2026-liczniki-kaucja",
    category: "budowa-i-wyceny",
    titlePl:
      "Protokół zdawczo-odbiorczy mieszkania 2026 - liczniki, klucze i jak ochronić kaucję przy wyprowadzce",
    titleEn:
      "Apartment Handover Protocol in Poland (2026) - Utility Meters, Keys & Deposit Protection",
    excerptPl:
      "Wynajmujesz lub oddajesz mieszkanie? Bez spisanego protokołu liczników i wyposażenia łatwo stracić kaucję. Zobacz checklistę na 2026 rok i wygeneruj czysty protokół A4 PDF.",
    excerptEn:
      "Checklist for apartment handover protocol in Poland: electricity, water, gas meters, keys and deposit protection.",
    publishedAt: "2026-12-22",
    updatedAt: "2026-12-22",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/dokumenty/protokol-zdawczo-odbiorczy-mieszkania",
      labelPl: "Wygeneruj Protokół Mieszkania PDF",
      labelEn: "Create Apartment Handover Protocol PDF",
      descPl:
        "Gotowa tabela liczników (prąd, woda zimna/ciepła, gaz/CO), lista kluczy i stan wyposażenia do druku A4.",
      descEn: "Ready A4 meter readings, keys list and apartment condition protocol.",
    },
    secondaryTool: {
      href: "/dokumenty/umowa-najmu-mieszkania",
      labelPl: "Generator Umowy Najmu Mieszkania 2026",
    },
    sources: [
      "Ustawa z dnia 21 czerwca 2001 r. o ochronie praw lokatorów - art. 6c (obowiązek sporządzenia protokołu)",
    ],
    keyTakeaways: [
      "Zgodnie z art. 6c u.o.p.l. przed wydaniem lokalu najemcy strony sporządzają protokół określający stan techniczny i stopień zużycia instalacji oraz urządzeń.",
      "Spisz numery seryjne i dokładne wskazania wszystkich liczników (kWh, m³ wody zimnej i ciepłej, gaz, GJ ogrzewania) oraz zrób im zdjęcia telefonem tego samego dnia.",
      "Protokół jest główną podstawą rozliczenia kaucji zwrotnej w terminie 30 dni od opróżnienia lokalu.",
    ],
    sections: [
      {
        heading: "1. Co wpisać w uwagach, żeby uniknąć sporu o kaucję?",
        paragraphs: [
          "Wpisz wszystkie istniejące wcześniej rysy na podłodze, zabrudzenia ścian, uszkodzenia mebli czy braki w wyposażeniu. Zwykłe zużycie wynikające z prawidłowego użytkowania lokalu nie uprawnia właściciela do potrącania kaucji.",
        ],
      },
      {
        heading: "2. Tabela liczników i komplet kluczy - obowiązkowe pozycje w protokole",
        paragraphs: [
          "Najczęstsze spory finansowe na początku i końcu najmu dotyczą zaległych rachunków za prąd, wodę lub ogrzewanie. Aby obie strony były w pełni bezpieczne, w protokole zapisz nie tylko sam odczyt, ale również numer fabryczny każdego licznika oraz datę wykonania zdjęcia.",
        ],
        bullets: [
          "Licznik energii elektrycznej (kWh, taryfa G11 lub G12 dzień/noc + numer licznika).",
          "Wodomierze wody zimnej i ciepłej (m3 - kuchnia oraz łazienka oddzielnie).",
          "Licznik gazu (m3) oraz ciepłomierz / podzielniki ciepła (GJ) w przypadku ogrzewania miejskiego.",
          "Dokładna liczba przekazanych kompletów kluczy do lokalu, skrzynki pocztowej, piwnicy, domofonu, kart dostępu i pilotów do bramy.",
        ],
      },
      {
        heading: "3. Jak rozliczyć kaucję przy wyprowadzce na podstawie dwóch protokołów",
        paragraphs: [
          "Prawdziwa wartość protokołu ujawnia się w dniu zwrotu mieszkania: porównujecie stan z protokołu wejścia ze stanem z protokołu wyjścia. Różnice w stanie liczników pozwalają precyzyjnie rozliczyć końcowe media, a opis stanu ścian, AGD i mebli chroni najemcę przed obciążeniem za usterki istniejące przed wprowadzeniem się.",
          "Zgodnie z ustawą o ochronie praw lokatorów kaucja podlega zwrotowi w ciągu miesiąca od dnia opróżnienia lokalu (po potrąceniu ewentualnych udokumentowanych należności). W protokole wyjścia warto od razu wpisać numer rachunku bankowego najemcy do zwrotu kaucji.",
        ],
      },
    ],
  },
  {
    slug: "stawka-godzinowa-b2b-2026-jak-wyliczyc-zus-urlop",
    category: "finanse-i-b2b",
    titlePl:
      "Stawka godzinowa B2B w 2026 roku - jak wyliczyć minimalną dniówkę z ZUS, podatkiem i urlopem?",
    titleEn:
      "Polish B2B Freelance Hourly Rate (2026) - How to Factor in ZUS, Taxes & Paid Leave",
    excerptPl:
      "Przechodzisz z etatu na B2B lub wyceniasz projekt dla klienta? Nie dziel pensji na 168 godzin! Zobacz, jak policzyć realną stawkę godzinową B2B w 2026 roku z uwzględnieniem ZUS, urlopu i kosztów.",
    excerptEn:
      "How to calculate your minimum Polish B2B hourly and daily rate in 2026 including ZUS, taxes and non-billable days.",
    publishedAt: "2026-12-22",
    updatedAt: "2026-12-22",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/kalkulator-stawki-godzinowej",
      labelPl: "Otwórz Kalkulator Stawki B2B 2026",
      labelEn: "Open B2B Hourly Rate Calculator",
      descPl:
        "Policz w 30 sekund minimalną stawkę godzinową i dniówkę netto/brutto uwzględniając ZUS, księgowość i urlop.",
      descEn: "Calculate your minimum B2B hourly and daily rate in 30 seconds.",
    },
    secondaryTool: {
      href: "/kalkulator-wynagrodzen",
      labelPl: "Kalkulator Wynagrodzeń UoP vs B2B 2026",
    },
    sources: [
      "ZUS - składki przedsiębiorców na 2026 rok (Ulga na start, Mały ZUS, Duży ZUS)",
    ],
    keyTakeaways: [
      "Na B2B nie masz płatnego urlopu ani L4 - przyjmuj realnie 130-145 godzin fakturowalnych miesięcznie zamiast 168 h.",
      "Do oczekiwanego dochodu „na rękę” dolicz stałe koszty firmy (Duży ZUS w 2026 r., księgowość, oprogramowanie, sprzęt) oraz wybrany podatek (ryczałt, liniowy 19% lub skala).",
      "Pamiętaj o buforze 10-15% na przestoje między projektami i czas poświęcony na sprzedaż oraz administrację.",
    ],
    sections: [
      {
        heading: "1. Najczęstszy błąd przy przejściu z UoP na B2B",
        paragraphs: [
          "Wielu specjalistów przelicza swoją pensję brutto 1:1 na fakturę B2B, zapominając o koszcie pracodawcy (~20,48% na UoP) oraz 26 dniach płatnego urlopu. Bezpieczna stawka B2B powinna być o ok. 25-35% wyższa niż ekwiwalent godzinowy z umowy o pracę.",
        ],
      },
      {
        heading: "2. Wzór krok po kroku: od celu netto do bezpiecznej stawki godzinowej i dniówki",
        paragraphs: [
          "Zamiast zgadywać stawkę, policz ją od końca - zaczynając od rocznej kwoty, którą chcesz realnie zostawić w prywatnym budżecie po opłaceniu wszystkich danin i kosztów firmy:",
        ],
        bullets: [
          "Krok 1: Roczny cel netto (np. 12 × oczekiwany dochód miesięczny na rękę).",
          "Krok 2: Dodaj roczne koszty stałe firmy (księgowość, sprzęt, oprogramowanie, ubezpieczenie OC zawodowe, paliwo/biuro).",
          "Krok 3: Dodaj roczne składki ZUS (społeczne + zdrowotna odpowiednia dla Twojej formy opodatkowania) oraz podatek dochodowy (ryczałt, liniowy lub skala).",
          "Krok 4: Podziel łączny roczny wymagany przychód netto (bez VAT) przez realną liczbę godzin fakturowalnych (np. 200-220 dni roboczych minus urlop, choroba i administracja).",
        ],
      },
      {
        heading: "3. Stawka godzinowa, dniówka czy wycena ryczałtowa projektu?",
        paragraphs: [
          "Model rozliczenia warto dopasować do przewidywalności zakresu prac. Stawka godzinowa lub dniówka (Time & Material) sprawdza się najlepiej w stałym wsparciu IT, doradztwie i pracach o zmiennym zakresie. Wycena ryczałtowa (Fixed Price) daje klientowi pewność budżetu, ale wymaga precyzyjnej oferty A4 z listą założeń oraz buforem ryzyka 15-20% na nieprzewidziane poprawki.",
          "Niezależnie od modelu, zawsze podawaj klientom B2B stawkę netto + VAT (albo wyraźną informację o zwolnieniu z VAT), termin płatności faktury oraz zasady rozliczania prac dodatkowych wykraczających poza pierwotny zakres.",
        ],
      },
    ],
  },
  {
    slug: "biala-lista-vat-i-split-payment-mpp-2026",
    category: "prawo-i-faktury",
    titlePl:
      "Biała Lista VAT i Split Payment (MPP) w 2026 roku - jak sprawdzić rachunek przed przelewem",
    titleEn:
      "Polish VAT White List & Split Payment (MPP) in 2026 - Pre-Payment Verification Guide",
    excerptPl:
      "Kiedy weryfikacja rachunku bankowego na Białej Liście MF jest obowiązkowa, jak działa próg 15 000 zł brutto, kogo dotyczy mechanizm podzielonej płatności (załącznik nr 15) i jak złożyć ZAW-NR w razie pomyłki.",
    excerptEn:
      "When checking a bank account on the Polish Ministry of Finance VAT White List is mandatory, how the 15,000 PLN threshold and Split Payment (MPP) work, and how ZAW-NR prevents tax sanctions.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    readMinutes: 7,
    author: "Redakcja CalcuPDF",
    featured: true,
    relatedTool: {
      href: "/generator-faktur",
      labelPl: "Otwórz Generator Faktur VAT + Biała Lista",
      labelEn: "Open VAT Invoice Generator",
      descPl:
        "Zweryfikuj status kontrahenta na Białej Liście VAT MF, sprawdź rachunek NRB (MOD-97) i wygeneruj fakturę A4 z oznaczeniem MPP.",
      descEn:
        "Verify Polish VAT White List status, validate NRB checksums, and issue A4 VAT invoices with Split Payment notes.",
    },
    secondaryTool: {
      href: "/kalkulator-marzy-vat",
      labelPl: "Kalkulator Marży i VAT",
    },
    sources: [
      "Ustawa z dnia 11 marca 2004 r. o podatku od towarów i usług (art. 96b, art. 108a, załącznik nr 15)",
      "Ustawa o podatku dochodowym od osób fizycznych (art. 22p) i osób prawnych (art. 15d)",
      "Wykaz podmiotów zarejestrowanych jako podatnicy VAT (Biała Lista Ministerstwa Finansów)",
    ],
    keyTakeaways: [
      "Przelewy B2B przekraczające 15 000 zł brutto na rzecz czynnego podatnika VAT należy wykonywać wyłącznie na rachunek figurujący na Białej Liście MF w dniu zlecenia przelewu.",
      "Mechanizm podzielonej płatności (MPP / Split Payment) jest obowiązkowy powyżej 15 000 zł brutto, gdy choć jedna pozycja na fakturze pochodzi z załącznika nr 15 ustawy o VAT.",
      "Zarchiwizowanie identyfikatora sprawdzenia (Request ID / Search ID) z dnia przelewu stanowi podstawowy dowód należytej staranności w razie kontroli.",
      "W przypadku omyłkowego przelewu na rachunek spoza listy sankcje kosztowe i solidarność VAT można wyłączyć przez złożenie zawiadomienia ZAW-NR w ciągu 7 dni.",
    ],
    keyTakeawaysEn: [
      "B2B transfers above 15,000 PLN gross to active Polish VAT payers must go to a bank account listed on the MF VAT White List on the exact day of payment.",
      "Mandatory Split Payment (MPP) applies above 15,000 PLN gross whenever at least one invoice line covers Annex 15 goods or services.",
      "Archiving the MF lookup Request ID from the payment date documents due diligence during tax audits.",
      "Filing form ZAW-NR within 7 days of an accidental transfer to an unlisted account protects cost deductibility and removes joint VAT liability.",
    ],
    sections: [
      {
        heading: "1. Kiedy sprawdzenie Białej Listy VAT jest obowiązkowe?",
        paragraphs: [
          "Biała Lista Podatników VAT (art. 96b ustawy o VAT) to publiczny rejestr prowadzony przez Szefa Krajowej Administracji Skarbowej, w którym można w kilka sekund potwierdzić status podatnika (czynny, zwolniony, niezarejestrowany) oraz listę zgłoszonych rachunków rozliczeniowych firmy.",
          "Kluczowy jest próg transakcji jednorazowej o wartości przekraczającej 15 000 zł brutto (niezależnie od liczby pojedynczych przelewów składających się na zapłatę za tę samą umowę lub zamówienie). Zapłata powyżej tego progu na rachunek spoza wykazu może skutkować wyłączeniem wydatku z kosztów uzyskania przychodu (PIT/CIT) oraz odpowiedzialnością solidarną za niezapłacony VAT sprzedawcy.",
        ],
        table: {
          headers: ["Sytuacja płatnicza", "Biała Lista MF", "Obowiązkowy MPP (Split Payment)"],
          rows: [
            [
              "Faktura B2B do 15 000 zł brutto",
              "Zalecana (dobra praktyka należytej staranności)",
              "Dobrowolny (nieobowiązkowy)",
            ],
            [
              "Faktura B2B powyżej 15 000 zł brutto (poza zał. nr 15)",
              "Obowiązkowa w dniu zlecenia przelewu",
              "Dobrowolny (chroni przed sankcją na Białej Liście)",
            ],
            [
              "Faktura B2B powyżej 15 000 zł brutto (towary/usługi z zał. nr 15)",
              "Obowiązkowa w dniu zlecenia przelewu",
              "Obowiązkowy (przelew MPP + adnotacja na fakturze)",
            ],
          ],
        },
      },
      {
        heading: "2. Jak działa Split Payment (MPP) w przelewie bankowym?",
        paragraphs: [
          "Mechanizm podzielonej płatności polega na tym, że bank automatycznie rozdziela przelew na dwie części: wartość netto trafia na zwykły rachunek rozliczeniowy sprzedawcy, natomiast kwota podatku VAT jest kierowana na wydzielony rachunek VAT dostawcy.",
          "W formularzu bankowym dla przelewu MPP należy wpisać cztery obowiązkowe elementy: kwotę brutto (lub płaconą część), kwotę podatku VAT odpowiadającą tej płatności, numer faktury oraz NIP dostawcy. Warto pamiętać, że dobrowolne wykonanie przelewu w trybie MPP dodatkowo zabezpiecza nabywcę przed solidarną odpowiedzialnością za VAT nawet przy problemach z wykazem rachunków.",
        ],
        callout: {
          title: "Uwaga na faktury walutowe przy obowiązkowym MPP",
          body: "Jeżeli faktura z załącznika nr 15 powyżej równowartości 15 000 zł została wystawiona w EUR lub USD, kwotę podatku VAT przeliczoną na PLN należy uregulować przelewem podzielonej płatności w złotych na rachunek PLN sprzedawcy, natomiast samą wartość netto można rozliczyć w walucie obcej.",
        },
      },
      {
        heading: "3. Pomyłkowy przelew spoza wykazu - procedura ratunkowa ZAW-NR",
        paragraphs: [
          "Jeżeli po wysłaniu przelewu powyżej 15 000 zł zorientujesz się, że rachunek nie widniał na Białej Liście w dniu zlecenia płatności, przepisy przewidują jasną ścieżkę uniknięcia sankcji podatkowych.",
          "Należy złożyć zawiadomienie ZAW-NR do naczelnika urzędu skarbowego właściwego dla nabywcy (obecnie termin wynosi 7 dni od dnia zlecenia przelewu). Zawiadomienie składa się tylko przy pierwszym przelewie na dany niezgłoszony rachunek konkretnego kontrahenta.",
        ],
        bullets: [
          "Zawsze sprawdzaj wykaz MF w dniu zlecenia przelewu, a nie w dniu otrzymania faktury sprzed 14 dni.",
          "Przechowuj identyfikator zapytania MF (Search ID / PDF z weryfikacji) w folderze księgowym miesiąca.",
          "Przy rachunkach wirtualnych (np. telekomy, leasing, media) upewnij się, że wyszukiwarka MF potwierdza powiązanie z rachunkiem rozliczeniowym podatnika.",
        ],
      },
    ],
  },
  {
    slug: "kurs-nbp-na-fakturze-walutowej-eur-usd-2026",
    category: "prawo-i-faktury",
    titlePl:
      "Kurs NBP na fakturze w EUR i USD w 2026 roku - zasady przeliczania VAT i różnic kursowych",
    titleEn:
      "NBP Exchange Rate on EUR & USD Invoices in 2026 - VAT Conversion & FX Differences Guide",
    excerptPl:
      "Z którego dnia pobrać średni kurs z tabeli A NBP przy fakturze walutowej, kiedy podatek VAT musi być wykazany w PLN, jak cofać datę przez weekendy i czym różni się przeliczenie dla VAT od PIT/CIT.",
    excerptEn:
      "Which NBP Table A date to use on foreign-currency invoices, when VAT must be displayed in PLN, weekend date rollbacks, and VAT vs income-tax FX rules.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/generator-faktur",
      labelPl: "Otwórz Generator Faktur z kursem NBP",
      labelEn: "Open Invoice Generator with NBP Rates",
      descPl:
        "Pobierz oficjalny kurs z tabeli A NBP (w tym dla dat historycznych) i automatycznie wylicz kwotę VAT w PLN na fakturze walutowej.",
      descEn:
        "Fetch official NBP Table A rates (including historical dates) and convert VAT to PLN automatically.",
    },
    secondaryTool: {
      href: "/kalkulator-marzy-vat",
      labelPl: "Kalkulator Marży i VAT",
    },
    sources: [
      "Ustawa z dnia 11 marca 2004 r. o podatku od towarów i usług (art. 31a, art. 106e ust. 11)",
      "Narodowy Bank Polski - zasady publikacji Tabeli A kursów średnich walut obcych",
      "Dokumentacja struktury KSeF FA(3) - pola KodWaluty oraz KursWaluty",
    ],
    keyTakeaways: [
      "Dla VAT standardem jest średni kurs z tabeli A NBP z ostatniego dnia roboczego poprzedzającego dzień powstania obowiązku podatkowego (lub dzień wystawienia faktury, jeśli wystawiono ją wcześniej).",
      "Na fakturze w EUR, USD, GBP lub CHF wystawianej z polskim VAT kwota samego podatku VAT musi być wykazana w złotych (PLN).",
      "Jeśli dzień poprzedzający wypada w sobotę, niedzielę lub święto, cofamy się do ostatniej opublikowanej tabeli A z dnia roboczego.",
      "W opisie faktury oraz pliku KSeF FA(3) warto zawsze umieścić dokładny numer tabeli NBP i datę jej publikacji.",
    ],
    keyTakeawaysEn: [
      "For Polish VAT, use the NBP Table A average rate from the last business day preceding the tax point (or invoice issue date if issued earlier).",
      "Foreign-currency invoices charging Polish VAT must always state the VAT amount in PLN as well.",
      "When the preceding day falls on a weekend or public holiday, roll back to the latest published NBP Table A business day.",
      "Always include the exact NBP table number and publication date on the PDF and in KSeF FA(3) fields.",
    ],
    sections: [
      {
        heading: "1. Z którego dnia pobrać kurs NBP według art. 31a ustawy o VAT?",
        paragraphs: [
          "Wystawienie faktury w euro lub dolarach wymaga precyzyjnego wskazania kursu przeliczeniowego. Art. 31a ustawy o VAT wprowadza dwie proste reguły zależne od tego, czy faktura powstała przed czy po dacie sprzedaży (powstania obowiązku podatkowego).",
          "W praktyce najczęstszy błąd to użycie tabeli z samego dnia wystawienia dokumentu. Tabela A NBP jest publikowana między godziną 11:45 a 12:15 w dni robocze, dlatego przepisy konsekwentnie wskazują ostatni dzień roboczy poprzedzający zdarzenie.",
        ],
        table: {
          headers: ["Scenariusz wystawienia faktury", "Właściwy kurs średni NBP (Tabela A)", "Przykład"],
          rows: [
            [
              "Faktura wystawiona w dniu sprzedaży lub po sprzedaży",
              "Ostatni dzień roboczy przed dniem sprzedaży (obowiązku podatkowego)",
              "Usługa w poniedziałek 18.05 -> kurs z piątku 15.05",
            ],
            [
              "Faktura wystawiona przed wykonaniem usługi / dostawą",
              "Ostatni dzień roboczy przed dniem wystawienia faktury",
              "Faktura wystawiona w środę 13.05 -> kurs z wtorku 12.05",
            ],
            [
              "Wspólny kurs dla VAT i PIT/CIT (art. 31a ust. 2a)",
              "Zasady właściwe dla podatku dochodowego (minimum 12 miesięcy)",
              "Jednolity kurs w całej księgowości bez podwójnych przeliczeń",
            ],
          ],
        },
      },
      {
        heading: "2. Obowiązek wykazania podatku VAT w złotych (art. 106e ust. 11)",
        paragraphs: [
          "Strony transakcji w Polsce mogą umówić się na rozliczenie w walucie obcej (np. EUR w transporcie międzynarodowym, usługach IT lub najmie komercyjnym). Nie zwalnia to jednak wystawcy z wykazania kwoty podatku VAT w walucie polskiej, jeśli transakcja podlega opodatkowaniu krajową stawką VAT (23%, 8%, 5%).",
          "Przeliczenie na PLN powinno być wyraźnie widoczne w podsumowaniu dokumentu obok kwot w walucie głównej - najlepiej razem z numerem tabeli (np. „Tabela nr 094/A/NBP/2026 z dnia 2026-05-15, kurs 1 EUR = 4,2815 PLN”).",
        ],
      },
      {
        heading: "3. Różnice kursowe po opłaceniu faktury przez kontrahenta",
        paragraphs: [
          "Prawidłowy kurs na fakturze to pierwszy etap rozliczenia. Drugi następuje w dniu rzeczywistego wpływu środków na rachunek walutowy lub przewalutowania przez bank. Różnica między kursem z faktury a kursem faktycznego otrzymania zapłaty tworzy w podatku dochodowym (PIT/CIT) dodatnie lub ujemne różnice kursowe.",
          "Aby ułatwić pracę księgowości i uniknąć pomyłek, zachowuj potwierdzenie przelewu bankowego razem z fakturą walutową oraz numerem tabeli NBP użytej w dniu wystawienia dokumentu.",
        ],
        bullets: [
          "Korzystaj wyłącznie z oficjalnej Tabeli A NBP (lub kursu EBC) - nigdy z tabel kantorów internetowych.",
          "Sprawdzaj, czy dzień poprzedzający nie był dniem ustawowo wolnym od pracy (np. 1 maja, 3 maja, Boże Ciało, 15 sierpnia).",
          "Przy fakturze korygującej in minus lub in plus dotyczącej pierwotnego błędu stosuj co do zasady pierwotny kurs historyczny.",
        ],
      },
    ],
  },
  {
    slug: "koszt-transportu-ladunku-ldm-europalety-2026",
    category: "transport-i-umowy",
    titlePl:
      "Koszt transportu i metry ładunkowe LDM w 2026 roku - jak liczyć stawkę za km i miejsce paletowe",
    titleEn:
      "Freight Cost & Loading Meters (LDM) in 2026 - How to Price Per-Km & Pallet Loads",
    excerptPl:
      "Jak przeliczać europalety (120x80) i palety przemysłowe (120x100) na metry ładunkowe LDM, kiedy o cenie frachtu decyduje waga przeliczeniowa oraz jak skalkulować opłacalną stawkę za kilometr.",
    excerptEn:
      "How to convert euro-pallets and industrial pallets to loading meters (LDM), when chargeable weight overrides space, and how to build profitable per-km freight quotes.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/kalkulator-transportu",
      labelPl: "Otwórz Kalkulator Transportu i LDM",
      labelEn: "Open Freight & LDM Calculator",
      descPl:
        "Policz zajętość naczepy 13,6 LDM, wagę ładunku, koszt paliwa, opłaty drogowe i bezpieczną stawkę za km z marżą.",
      descEn:
        "Calculate 13.6 LDM trailer utilization, fuel cost, tolls, and safe per-km freight rates with margin.",
    },
    secondaryTool: {
      href: "/generator-cmr",
      labelPl: "Generator Listu Przewozowego CMR",
    },
    sources: [
      "Standardowe wymiary naczep plandekowych 13,6 m (EN 12642 XL) i normy europalet EPAL (1200 x 800 mm)",
      "Praktyka spedycyjna LTL/FTL w transporcie drogowym w Polsce i Unii Europejskiej",
    ],
    keyTakeaways: [
      "1 metr ładunkowy (LDM) odpowiada 1 metrowi długości podłogi standardowej naczepy o szerokości 2,4 m (2,4 m2).",
      "Standardowa europaleta 120 x 80 cm zajmuje 0,4 LDM (naczepa 13,6 m mieści 33 europalety), a paleta przemysłowa 120 x 100 cm zajmuje 0,5 LDM.",
      "O wycenie transportu częściowego (LTL) zawsze decyduje większy ze wskaźników: udział powierzchniowy (LDM) albo udział wagowy (ok. 1 750 kg / 1 LDM).",
      "Realna stawka za km musi obejmować nie tylko paliwo, ale też puste kilometry dojazdu, myto (e-TOLL/Maut), wynagrodzenie kierowcy, leasing, OCP i amortyzację.",
    ],
    keyTakeawaysEn: [
      "1 loading meter (LDM) equals 1 linear meter of a standard 2.4 m wide trailer floor (2.4 m2).",
      "One 120x80 cm euro-pallet uses 0.4 LDM (33 pallets per 13.6 m trailer); one 120x100 cm industrial pallet uses 0.5 LDM.",
      "Partial-load (LTL) pricing always follows whichever is higher: floor-space share (LDM) or weight share (~1,750 kg per LDM).",
      "A sustainable per-km rate must cover deadhead miles, road tolls, driver payroll, leasing, cargo insurance, and maintenance.",
    ],
    sections: [
      {
        heading: "1. Wzór na metry ładunkowe LDM i tabela najpopularniejszych palet",
        paragraphs: [
          "W transporcie drogowym LTL (częściowym) oraz przy planowaniu załadunków FTL (całopojazdowych) podstawową jednostką rozliczeniową przestrzeni jest metr ładunkowy (LDM - Loading Meter). Pozwala on szybko określić, jaką część standardowej naczepy o wymiarach wewnętrznych 13,6 m długości i 2,4 m szerokości zajmie dany towar.",
          "Podstawowy wzór dla ładunków niepiętrowalnych to: LDM = (długość w m x szerokość w m) / 2,4. Jeżeli ładunek można bezpiecznie piętrować w dwóch warstwach, wynik dzielimy przez 2 (z uwzględnieniem limitu wysokości naczepy, zwykle 2,70-2,75 m lub 3,00 m w naczepie typu Mega).",
        ],
        table: {
          headers: ["Typ nośnika / palety", "Wymiary podstawy", "Zajętość (niepiętrowalna)", "Maks. w naczepie 13,6 m"],
          rows: [
            ["Europaleta (EPAL / EUR)", "120 x 80 cm", "0,40 LDM", "33 szt."],
            ["Paleta przemysłowa (ISO / UK)", "120 x 100 cm", "0,50 LDM", "26 szt."],
            ["Półpaleta (Düsseldorfer)", "80 x 60 cm", "0,20 LDM", "66 szt."],
            ["Skrzynia / maszyna szer. > 1,6 m", "Brak możliwości doładunku obok", "Równa pełnej długości w m", "Zależnie od długości"],
          ],
        },
      },
      {
        heading: "2. Kiedy waga przeliczeniowa przebija metry ładunkowe?",
        paragraphs: [
          "Częstą pułapką przy wycenie ciężkich towarów (np. płytki ceramiczne, stal, napoje, papier) jest liczenie ceny wyłącznie po liczbie palet. Standardowy zestaw 40 t ma dopuszczalną ładowność ok. 24 000 kg przy długości 13,6 LDM - oznacza to ok. 1 765 kg na każdy 1 LDM.",
          "Jeżeli klient zleca przewóz 6 europalet (teoretycznie tylko 2,4 LDM), ale każda paleta waży 1 600 kg (razem 9 600 kg), ładunek zużywa aż 40% dopuszczalnej ładowności ciężarówki. W takim przypadku prawidłowa wycena bazuje na ekwiwalencie ok. 5,4 LDM (wagowych), a nie 2,4 LDM powierzchniowych.",
        ],
      },
      {
        heading: "3. Jak policzyć bezpieczną stawkę za km w 2026 roku?",
        paragraphs: [
          "Wielu przewoźników ocenia opłacalność zlecenia wyłącznie przez porównanie frachtu do kosztu oleju napędowego. Tymczasem paliwo stanowi zwykle jedynie 30-38% pełnego kosztu kilometra. Pominięcie pustych kilometrów dojazdu na załadunek oraz powrotu z mało atrakcyjnego regionu potrafi całkowicie wyzerować marżę.",
        ],
        bullets: [
          "Koszty zmienne (za km): paliwo + AdBlue, opłaty drogowe (e-TOLL, niemiecki Maut, winiety), zużycie opon i serwisy przeglądowe.",
          "Koszty stałe rozłożone na miesięczny przebieg (np. 10 000-11 500 km): rata leasingu ciągnika i naczepy, OC/AC/OCP, wynagrodzenie kierowcy z delegacjami, telematyka i koszty biura.",
          "Bufor operacyjny: puste kilometry (zwykle 8-15% trasy), czas oczekiwania na rampach oraz docelowa marża netto przewoźnika.",
        ],
      },
    ],
  },
  {
    slug: "umowa-uzyczenia-samochodu-i-sprzetu-2026-wzor-podatki",
    category: "transport-i-umowy",
    titlePl:
      "Umowa użyczenia samochodu lub sprzętu firmowego 2026 - kiedy bez podatku i co wpisać",
    titleEn:
      "Vehicle & Equipment Free Loan Agreement (Umowa Użyczenia) in Poland 2026 - Tax & Clauses",
    excerptPl:
      "Kiedy bezpłatne użyczenie samochodu, laptopa lub lokalu w rodzinie nie powoduje podatku PIT ani PCC, jakie pola są niezbędne według art. 710 KC i jak bezpiecznie rozliczać koszty paliwa w firmie.",
    excerptEn:
      "When lending a car or equipment free of charge avoids PIT and PCC taxes in Poland, mandatory Civil Code Art. 710 clauses, and operating-cost deduction rules.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/dokumenty",
      labelPl: "Otwórz Generator Dokumentów i Umów A4",
      labelEn: "Open A4 Documents & Contracts Studio",
      descPl:
        "Przygotuj gotowe polskie umowy, pełnomocnictwa i protokoły A4 PDF lokalnie w przeglądarce z automatycznym zapisem kopii.",
      descEn:
        "Prepare structured Polish legal contracts, powers of attorney, and handover protocols locally in PDF.",
    },
    secondaryTool: {
      href: "/umowa-kupna-sprzedazy-samochodu",
      labelPl: "Umowa Kupna-Sprzedaży Samochodu",
    },
    sources: [
      "Ustawa z dnia 23 kwietnia 1964 r. - Kodeks cywilny (art. 710-719: umowa użyczenia)",
      "Ustawa o PIT (art. 21 ust. 1 pkt 125 - zwolnienie dla I i II grupy podatkowej)",
      "Ustawa o podatku od spadków i darowizn (art. 14 - podział na grupy podatkowe)",
    ],
    keyTakeaways: [
      "Umowa użyczenia (art. 710 KC) jest z definicji bezpłatna - wpisanie jakiegokolwiek czynszu przekształca ją w najem.",
      "Nieodpłatne użyczenie samochodu lub sprzętu w firmie od osoby z I lub II grupy podatkowej (np. małżonek, rodzice, dzieci, rodzeństwo) korzysta ze zwolnienia z PIT.",
      "Użyczenie od osoby niespokrewnionej (III grupa podatkowa) generuje po stronie przedsiębiorcy przychód z nieodpłatnych świadczeń wyceniany po stawkach rynkowych najmu.",
      "Umowa użyczenia nie podlega podatkowi PCC, ale dla celów dowodowych i ubezpieczeniowych powinna mieć formę pisemną z protokołem stanu i przebiegu.",
    ],
    keyTakeawaysEn: [
      "A gratuitous loan (Art. 710 Polish Civil Code) is strictly free of charge - adding any rent turns it into a lease.",
      "Borrowing a vehicle or equipment for a business from Group I or II relatives is exempt from PIT imputed-income tax.",
      "Borrowing from unrelated persons triggers taxable imputed income based on market rental rates.",
      "Gratuitous loan contracts are exempt from PCC tax, yet written form with mileage and condition notes protects both parties.",
    ],
    sections: [
      {
        heading: "1. Istota umowy użyczenia i różnica względem najmu (art. 710-719 KC)",
        paragraphs: [
          "Przez umowę użyczenia użyczający zobowiązuje się zezwolić biorącemu, przez czas oznaczony lub nieoznaczony, na bezpłatne używanie oddanej mu w tym celu rzeczy. Najczęściej stosuje się ją w praktyce przy udostępnianiu samochodu w rodzinie, sprzętu komputerowego, maszyn budowlanych lub lokalu na siedzibę jednoosobowej działalności.",
          "Biorący w użyczenie ponosi zwykłe koszty utrzymania rzeczy (np. paliwo, płyny eksploatacyjne, bieżący serwis), ale nie może oddać przedmiotu osobie trzeciej bez zgody użyczającego. Odpowiada również za utratę lub uszkodzenie rzeczy, jeśli używa jej niezgodnie z przeznaczeniem lub umową.",
        ],
      },
      {
        heading: "2. Skutki podatkowe PIT i PCC - kluczowa rola grupy podatkowej",
        paragraphs: [
          "Sama umowa użyczenia nie podlega podatkowi od czynności cywilnoprawnych (PCC). Inaczej wygląda jednak kwestia podatku dochodowego (PIT), gdy z użyczonego samochodu lub sprzętu korzysta przedsiębiorca w swojej działalności gospodarczej.",
        ],
        table: {
          headers: ["Relacja stron umowy użyczenia", "Przychód w PIT u biorącego (JDG)", "Rozliczenie paliwa i eksploatacji"],
          rows: [
            [
              "I grupa (małżonek, rodzice, dzieci, wnuki, rodzeństwo, teściowie)",
              "Zwolnione z PIT (art. 21 ust. 1 pkt 125)",
              "Możliwe (zgodnie z limitami dla aut osobowych, np. 75% KUP)",
            ],
            [
              "II grupa (m.in. zstępni rodzeństwa, rodzeństwo rodziców)",
              "Zwolnione z PIT (art. 21 ust. 1 pkt 125)",
              "Możliwe (na zasadach ogólnych dla auta w użytku mieszanym)",
            ],
            [
              "III grupa (osoba obca, partner bez ślubu, znajomy, spółka)",
              "Opodatkowany przychód wg cen rynkowych najmu",
              "Wymaga ostrożnej analizy - czasem bezpieczniejszy jest najem",
            ],
          ],
        },
      },
      {
        heading: "3. Co bezwzględnie wpisać w pisemnej umowie użyczenia pojazdu lub sprzętu?",
        paragraphs: [
          "Choć Kodeks cywilny nie zastrzega dla użyczenia formy pisemnej pod rygorem nieważności, w obrocie gospodarczym i podczas kontroli drogowej lub skarbowej dokument na papierze (lub PDF) eliminuje nieporozumienia.",
        ],
        bullets: [
          "Dokładne dane obu stron (imię, nazwisko, adres, PESEL lub NIP firmy oraz wskazanie stopnia pokrewieństwa, jeśli dotyczy zwolnienia z PIT).",
          "Jednoznaczną identyfikację rzeczy: dla pojazdu marka, model, rok produkcji, numer rejestracyjny, 17-znakowy VIN i aktualny przebieg; dla sprzętu numer seryjny i wartość szacunkowa.",
          "Zapis o bezpłatnym charakterze korzystania, okresie obowiązywania (oznaczonym lub nieoznaczonym) i terminie wypowiedzenia.",
          "Zasady pokrywania kosztów eksploatacji, polis OC/AC, mandatów oraz ewentualnych napraw wykraczających poza zwykłe zużycie.",
        ],
      },
    ],
  },
  {
    slug: "kosztorys-remontu-mieszkania-2026-jak-policzyc-budzet",
    category: "budowa-i-wyceny",
    titlePl:
      "Kosztorys remontu mieszkania 2026 - jak policzyć materiały, robociznę i rezerwę budżetową",
    titleEn:
      "Apartment Renovation Cost Estimate 2026 - Materials, Labor & Contingency Planning",
    excerptPl:
      "Jak ułożyć czytelny kosztorys wykończenia lub generalnego remontu mieszkania, jakie ukryte koszty najczęściej rozsadzają budżet (chemia budowlana, transport, wylewki) i jak porównywać wyceny ekip.",
    excerptEn:
      "How to structure an apartment renovation budget, avoid hidden costs like adhesives and leveling screeds, and compare contractor bids apples-to-apples.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    readMinutes: 7,
    author: "Redakcja CalcuPDF",
    featured: true,
    relatedTool: {
      href: "/kalkulator-plytek",
      labelPl: "Otwórz Kalkulator Płytek i Materiałów",
      labelEn: "Open Tile & Materials Calculator",
      descPl:
        "Policz dokładną liczbę m2, paczek i zapas na docinki płytek, paneli lub farby, a potem złóż kompletny kosztorys w Generatorze Ofert.",
      descEn:
        "Compute exact m2, boxes, and waste margins for tiles, flooring, and paint, then assemble a clean A4 estimate.",
    },
    secondaryTool: {
      href: "/generator-ofert",
      labelPl: "Generator Ofert i Kosztorysów PDF",
    },
    sources: [
      "Praktyka kosztorysowania robót wykończeniowych w budownictwie mieszkaniowym w Polsce",
      "Warunki techniczne wykonania i odbioru robót budowlano-montażowych (ITB)",
    ],
    keyTakeaways: [
      "Zamiast polegać na jednym szacunku „zł za m2”, podziel budżet na 5 koszyków: prace brudne, łazienka, podłogi/drzwi, kuchnia/zabudowy oraz oświetlenie/rezerwa.",
      "Chemia budowlana (kleje, grunty, hydroizolacja, fugi, silikony, masy szpachlowe) to często 12-18% kosztów materiałowych, o których inwestorzy zapominają.",
      "Zawsze rezerwuj 10-15% budżetu w mieszkaniu deweloperskim i 15-25% na rynku wtórnym na nieprzewidziane poprawki podłoża i instalacji.",
      "Płatności dla ekipy remontowej dziel na 3-4 etapy powiązane z krótkim pisemnym protokołem odbioru.",
    ],
    keyTakeawaysEn: [
      "Split your renovation budget into 5 clear buckets instead of relying on a single per-m2 guess.",
      "Setting materials (adhesives, primers, waterproofing, grout, fillers) regularly consume 12-18% of material spend.",
      "Hold a 10-15% contingency for new builds and 15-25% for older apartments.",
      "Tie contractor milestone payments to written stage handover sign-offs.",
    ],
    sections: [
      {
        heading: "1. Pięć filarów profesjonalnego kosztorysu wykończenia mieszkania",
        paragraphs: [
          "Najczęstsza przyczyna przekroczenia budżetu remontowego o 25-40% to brak spójnego podziału na kategorie i mieszanie materiałów widocznych (płytki, panele, armatura) z materiałami pomocniczymi oraz kosztami logistyki.",
          "Uporządkowany kosztorys powinien osobno zestawiać obmiar (m2, mb, szt., punkty), materiały wykończeniowe z zapasem, chemię budowlaną oraz robociznę z jasną stawką VAT (w budownictwie mieszkaniowym usługa z materiałem wykonawcy często podlega 8% VAT, a sam zakup materiałów w sklepie przez osobę prywatną to 23% VAT).",
        ],
        table: {
          headers: ["Koszyk budżetowy", "Główne pozycje", "Typowy udział w wykończeniu"],
          rows: [
            ["1. Prace brudne i przygotowanie", "Przeróbki elektryki/hydrauliki, gładzie, wylewki, malowanie", "20-25%"],
            ["2. Łazienka (najdroższe m2)", "Hydroizolacja, płytki, stelaż WC, kabina, armatura, meble", "20-25%"],
            ["3. Podłogi i stolarka", "Panele/deska, podkład, listwy przypodłogowe, drzwi z montażem", "15-20%"],
            ["4. Kuchnia i zabudowy na wymiar", "Meble kuchenne, blat, AGD, szafa w przedpokoju", "25-30%"],
            ["5. Logistyka, oświetlenie i rezerwa", "Lampy, karnisze, transport z wniesieniem, gruz, bufor 15%", "10-15%"],
          ],
        },
      },
      {
        heading: "2. Ukryte pozycje, które najczęściej zaskakują w trakcie remontu",
        paragraphs: [
          "Nawet dokładnie policzony metraż płytek i paneli nie uchroni przed dopłatami, jeśli w tabeli zabraknie pozycji technicznych i logistycznych. Warto wpisać je do arkusza już na samym początku rozmów z wykonawcą.",
        ],
        bullets: [
          "Transport z wniesieniem na piętro (płytki wielkoformatowe i worki z klejem potrafią ważyć ponad 1,5 tony).",
          "Wywóz gruzu i odpadów poremontowych (worek big-bag lub kontener, szczególnie na rynku wtórnym).",
          "Chemia budowlana: grunty, folia w płynie, taśmy uszczelniające w narożnikach, kleje elastyczne C2TE S1, krzyżyki/system poziomowania, fugi epoksydowe i silikony.",
          "Osprzęt elektroinstalacyjny (ramki, gniazdka, łączniki) oraz drobna hydraulika (syfony, zaworki kątowe, wężyki).",
        ],
      },
      {
        heading: "3. Jak uczciwie porównać 3 oferty ekip remontowych?",
        paragraphs: [
          "Dwie wyceny różniące się o 30% prawie nigdy nie obejmują dokładnie tego samego zakresu. Tańsza oferta często pomija gruntowanie, akrylowanie narożników, silikonowanie łazienki, montaż listew czy zabezpieczenie okien i drzwi wejściowych folią.",
          "Najlepiej wysłać wszystkim wykonawcom ten sam ślepy kosztorys (listę pozycji z obmiarem) oraz poprosić o rozpisanie cen jednostkowych i harmonogramu transz płatności powiązanych z protokołami odbioru.",
        ],
      },
    ],
  },
  {
    slug: "ile-farby-i-gruntu-na-sciany-sufity-2026-przelicznik",
    category: "budowa-i-wyceny",
    titlePl:
      "Ile farby i gruntu na m2 w 2026 roku - wydajność, liczba warstw i unikanie smug",
    titleEn:
      "How Much Paint & Primer Per m2 in 2026 - Coverage, Coats & Streak-Free Guide",
    excerptPl:
      "Jak dokładnie policzyć powierzchnię ścian i sufitów, dlaczego etykieta na wiadrze podaje wydajność dla jednej warstwy, kiedy gruntowanie jest obowiązkowe i jak kupić farbę z jednej partii bez dopłat.",
    excerptEn:
      "How to measure wall and ceiling surfaces accurately, interpret label coverage per coat, decide when primer is required, and buy from one batch without overpaying.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    readMinutes: 5,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/kalkulator-farby",
      labelPl: "Otwórz Kalkulator Farby",
      labelEn: "Open Paint Calculator",
      descPl:
        "Wpisz wymiary pomieszczenia, odejmij okna i drzwi, ustaw liczbę warstw i wydajność z puszki - wynik w litrach w 20 sekund.",
      descEn:
        "Enter room dimensions, subtract openings, pick coats and label coverage for an instant liter estimate.",
    },
    secondaryTool: {
      href: "/kalkulator-paneli",
      labelPl: "Kalkulator Paneli Podłogowych",
    },
    sources: [
      "Karty techniczne farb emulsyjnych, lateksowych, ceramicznych oraz gruntów głęboko penetrujących",
      "Wytyczne wykonawcze dla robót malarskich w pomieszczeniach mieszkalnych",
    ],
    keyTakeaways: [
      "Powierzchnia ścian do malowania wynosi zwykle 2,5-3,2 razy więcej niż metraż podłogi mieszkania - nigdy nie kupuj farby „na metraż podłogi”.",
      "Wydajność z puszki (np. 12-14 m2/l) zawsze dotyczy JEDNEJ warstwy na gładkim, zagruntowanym podłożu - dla 2 warstw dzielisz wynik przez połowę.",
      "Świeże gładzie gipsowe, tynki cementowo-wapienne i płyty G-K wymagają obowiązkowego gruntowania, aby uniknąć plam i nadmiernego zużycia farby.",
      "Dolicz 10% zapasu i kupuj jedno większe opakowanie z tej samej partii produkcyjnej (szczególnie przy kolorach z mieszalnika).",
    ],
    keyTakeawaysEn: [
      "Paintable wall area is typically 2.5-3.2x the floor area - never estimate paint from floor m2 alone.",
      "Can-label coverage (e.g. 12-14 m2/l) applies to ONE coat on primed smooth drywall - multiply required surface by coat count.",
      "Fresh gypsum skim coats, plasters, and drywall must be primed to equalize absorption and prevent flashing.",
      "Add a 10% margin and purchase from a single tinting batch to avoid shade shifts.",
    ],
    sections: [
      {
        heading: "1. Jak szybko i dokładnie obliczyć powierzchnię do malowania?",
        paragraphs: [
          "Podstawowy wzór dla pokoju o ścianach prostokątnych to: Powierzchnia ścian = 2 x (długość + szerokość) x wysokość pomieszczenia. Od otrzymanego wyniku odejmujemy większe otwory (okna balkonowe, duże drzwi), ale przy niewielkich oknach warto zostawić ok. 0,5-1 m2 zapasu na malowanie ościeży (glifów).",
          "Sufit liczymy osobno (długość x szerokość), ponieważ zazwyczaj stosuje się na nim osobną białą farbę głęboko matową (antirefleksyjną), która lepiej maskuje nierówności przy bocznym świetle z okna niż farby satynowe czy półmatowe.",
        ],
        table: {
          headers: ["Rodzaj preparatu / farby", "Typowa wydajność (1 warstwa)", "Zalecana liczba warstw"],
          rows: [
            ["Grunt głęboko penetrujący (na gładź / G-K)", "8-12 m2/l", "1 warstwa (do nasycenia, bez szkliwienia)"],
            ["Farba podkładowa / gruntująca biała", "8-10 m2/l", "1 warstwa (wyrównanie koloru i chłonności)"],
            ["Farba lateksowa / ceramiczna na ściany", "10-14 m2/l", "2 warstwy (3 przy intensywnych kolorach)"],
            ["Farba głęboko matowa na sufit", "10-12 m2/l", "2 warstwy (ostatnia w kierunku padania światła)"],
          ],
        },
      },
      {
        heading: "2. Dlaczego nie wolno przesadzić z ilością gruntu (efekt szkliwienia)?",
        paragraphs: [
          "Gruntowanie wyrównuje chłonność podłoża i wiąże pył po szlifowaniu gładzi. Równie szkodliwy jak brak gruntu bywa jednak jego nadmiar: zbyt gruba warstwa gruntu polimerowego tworzy błyszczącą, śliską powłokę („zeszklenie”), z której farba nawierzchniowa spływa lub łuszczy się przy odklejaniu taśmy malarskiej.",
          "Dobrym testem po wyschnięciu gruntu jest przejechanie dłonią po ścianie (nie może brudzić na biało) oraz sprawdzenie pod kątem światła, czy ściana pozostała matowa.",
        ],
      },
      {
        heading: "3. Jak dobrać wałek i uniknąć smug przy dużych oknach?",
        paragraphs: [
          "Na gładkich ścianach po gładzi najlepiej sprawdza się wałek z mikrofibry o runie 8-10 mm, natomiast na tynkach o drobnej fakturze (np. cementowo-wapiennych) runo 12-14 mm. Maluj metodą „mokro na mokro” pas przy pasie od okna w głąb pokoju, bez powracania suchym wałkiem na podsychającą powierzchnię.",
        ],
      },
    ],
  },
  {
    slug: "przychod-dochod-marza-w-jednoosobowej-firmie-2026",
    category: "finanse-i-b2b",
    titlePl:
      "Przychód, dochód i zysk w JDG 2026 - jak liczyć realną rentowność zlecenia po podatkach i ZUS",
    titleEn:
      "Revenue, Income & Net Profit in Polish Sole Proprietorships (JDG) 2026 - Margin Guide",
    excerptPl:
      "Dlaczego kwota brutto na fakturze potrafi być myląca, jak w 3 krokach policzyć realny zysk ze zlecenia po VAT, kosztach stałych, ZUS i PIT oraz jak subkonto podatkowe chroni płynność firmy.",
    excerptEn:
      "Why gross invoice totals mislead solo founders, how to compute real job net profit after VAT, fixed overhead, ZUS, and PIT, and how a tax sub-account protects cash flow.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    readMinutes: 7,
    author: "Redakcja CalcuPDF",
    featured: true,
    relatedTool: {
      href: "/kalkulator-marzy-vat",
      labelPl: "Otwórz Kalkulator Marży, Narzutu i VAT",
      labelEn: "Open Margin, Markup & VAT Calculator",
      descPl:
        "Sprawdź natychmiast różnicę między marżą a narzutem, przelicz netto na brutto i oblicz zysk ze sprzedaży.",
      descEn:
        "Compare margin vs markup instantly, convert net to gross VAT, and check true per-order profit.",
    },
    secondaryTool: {
      href: "/kalkulator-stawki-godzinowej",
      labelPl: "Kalkulator Stawki Godzinowej B2B",
    },
    sources: [
      "Podstawy rachunkowości zarządczej dla mikroprzedsiębiorstw i jednoosobowych działalności (JDG)",
      "Ustawy podatkowe w Polsce: VAT, PIT (skala, podatek liniowy, ryczałt ewidencjonowany) oraz ZUS",
    ],
    keyTakeaways: [
      "Wpływ brutto na konto firmowe to nie Twój zysk - podatek VAT jest pieniędzmi powierzonymi przejściowo do rozliczenia z urzędem skarbowym.",
      "Różnica między marżą a narzutem decyduje o błędach w rabatach: przy 25% marży udzielenie 10% rabatu od ceny sprzedaży zabiera aż 40% zysku ze zlecenia.",
      "Do każdego zlecenia doliczaj nie tylko koszty materiałów i podwykonawców, ale też narzut na koszty stałe (ZUS, księgowość, sprzęt, przestoje).",
      "Przelewanie VAT i szacowanej rezerwy podatkowej na osobne subkonto natychmiast po otrzymaniu płatności eliminuje stres 20. i 25. dnia miesiąca.",
    ],
    keyTakeawaysEn: [
      "Gross cash landing in your business account is not profit - collected VAT belongs to the tax office.",
      "Confusing margin with markup breaks discounting: at 25% margin, a 10% discount wipes out 40% of gross profit.",
      "Every job price must absorb both direct costs and a fair share of monthly fixed overhead (ZUS, accounting, equipment).",
      "Sweeping VAT and estimated PIT/ZUS reserves into a separate sub-account on every payment prevents cash-flow crunches.",
    ],
    sections: [
      {
        heading: "1. Cztery poziomy wyniku w jednoosobowej firmie (JDG)",
        paragraphs: [
          "Wielu początkujących przedsiębiorców patrzy na saldo rachunku firmowego i ma wrażenie wysokiej rentowności, aż do kumulacji płatności ZUS, PIT i VAT w drugiej połowie miesiąca. Kluczem do spokojnego prowadzenia firmy jest rozróżnienie czterech liczb na każdym zleceniu.",
        ],
        table: {
          headers: ["Poziom finansowy", "Co dokładnie oznacza?", "Dla kogo / do czego służy?"],
          rows: [
            ["Kwota brutto (z VAT)", "Pieniądze wpływające od klienta na konto", "Płynność bieżąca - nigdy nie traktuj całości jako zysku"],
            ["Przychód netto (bez VAT)", "Wartość sprzedaży bez należnego VAT", "Podstawa opodatkowania na ryczałcie i limitu zwolnienia VAT"],
            ["Dochód (brutto podatkowe)", "Przychód netto minus koszty uzyskania przychodu", "Podstawa dla skali podatkowej i podatku liniowego"],
            ["Realny zysk „na rękę”", "Dochód minus ZUS, zdrowotna i PIT", "Kwota, którą bezpiecznie wypłacasz na wydatki prywatne"],
          ],
        },
      },
      {
        heading: "2. Pułapka rabatów: ile naprawdę kosztuje „drobne 10% zniżki”?",
        paragraphs: [
          "Jeżeli sprzedajesz towar lub usługę z materiałem za 1 000 zł netto przy bezpośrednim koszcie 750 zł netto, Twoja marża wynosi 250 zł (25%). Gdy w trakcie negocjacji zgadzasz się na pozornie niewielki rabat 10% (obniżając cenę do 900 zł netto), koszt zakupu nadal wynosi 750 zł.",
          "Twój zysk spada wtedy z 250 zł do 150 zł - czyli oddałeś klientowi aż 40% całego zarobku ze zlecenia. Aby odrobić ten sam zysk w złotówkach, musiałbyś sprzedać o 67% większy wolumen. Dlatego każdą zniżkę warto najpierw sprawdzić w kalkulatorze marży.",
        ],
      },
      {
        heading: "3. Prosty system 2 subkont, który chroni płynność mikrofirmy",
        paragraphs: [
          "Najprostszy nawyk finansowy w JDG to otwarcie w banku darmowego subkonta podatkowego i wykonywanie krótkiego podziału raz w tygodniu lub po każdej większej fakturze opłaconej przez klienta:",
        ],
        bullets: [
          "100% podatku VAT z faktury sprzedaży (pomniejszone o już zaksięgowane zakupy VAT) przelewaj od razu na subkonto podatkowe (lub pozostawiaj na koncie VAT przy MPP).",
          "Odkładaj stały procent od przychodu netto na PIT i składkę zdrowotną (np. stawkę ryczałtu + rezerwę na zdrowotną albo 20-25% dochodu na podatku liniowym).",
          "Pozostała kwota po pokryciu ZUS i kosztów stałych stanowi realny budżet rozwojowy firmy oraz Twoje wynagrodzenie.",
        ],
      },
    ],
  },
  {
    slug: "oferta-handlowa-pdf-jak-wygrac-zlecenie-b2b-2026",
    category: "finanse-i-b2b",
    titlePl:
      "Oferta handlowa PDF, która sprzedaje - struktura, warianty cenowe i termin ważności w 2026",
    titleEn:
      "Winning B2B Commercial Quote PDF in 2026 - Structure, Pricing Tiers & Validity",
    excerptPl:
      "Dlaczego uporządkowany dokument A4 PDF wygrywa z wyceną wpisaną w treści e-maila, jak skonstruować 6 sekcji idealnej oferty B2B, jak dodać warianty cenowe oraz jakie klauzule chronią wykonawcę.",
    excerptEn:
      "Why a crisp A4 quote PDF outperforms inline email pricing, the 6 essential B2B quote sections, pricing options, and clauses that protect contractors from scope creep.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    readMinutes: 6,
    author: "Redakcja CalcuPDF",
    relatedTool: {
      href: "/generator-ofert",
      labelPl: "Otwórz Generator Ofert i Wycen PDF",
      labelEn: "Open Quote & Proposal PDF Generator",
      descPl:
        "Zbuduj estetyczną ofertę A4 z logo, tabelą pozycji netto/VAT/brutto i warunkami płatności, a po akceptacji zamień ją 1 kliknięciem w fakturę.",
      descEn:
        "Build a clean A4 quote with your logo, net/VAT/gross line items, and payment terms, then convert to an invoice in one click.",
    },
    secondaryTool: {
      href: "/protokol-odbioru",
      labelPl: "Generator Protokołu Odbioru",
    },
    sources: [
      "Ustawa z dnia 23 kwietnia 1964 r. - Kodeks cywilny (art. 66-70: oferta i jej przyjęcie)",
      "Dobre praktyki sprzedaży B2B oraz dokumentowania wycen usługowych i wykonawczych",
    ],
    keyTakeaways: [
      "Estetyczny plik A4 PDF ułatwia klientowi wewnętrzne zatwierdzenie budżetu u wspólnika, zarządu lub księgowości bez przepisywania maila.",
      "Rozbicie ceny na przejrzyste pozycje z ilością, jednostką, stawką netto, VAT i sumą brutto buduje zaufanie i ogranicza agresywne zbijanie ceny.",
      "Każda oferta powinna mieć unikalny numer, datę wystawienia, wyraźny termin ważności (np. 14 dni) oraz listę wyłączeń (czego cena NIE obejmuje).",
      "Zamknięcie oferty konkretnym następnym krokiem (zaliczka, termin startu, podpis lub e-mail z akceptacją) wyraźnie przyspiesza decyzję klienta.",
    ],
    keyTakeawaysEn: [
      "A clean A4 PDF lets buyers forward your proposal straight to partners or accounting for approval.",
      "Itemized tables with quantities, units, net prices, VAT, and gross totals build trust and reduce arbitrary haggling.",
      "Every quote should carry a unique ID, issue date, clear validity deadline (e.g. 14 days), and scope exclusions.",
      "Ending with a single clear acceptance step speeds up client sign-off.",
    ],
    sections: [
      {
        heading: "1. Sześć elementów skutecznej oferty handlowej A4 w 2026 roku",
        paragraphs: [
          "W sprzedaży B2B oraz usługach wykonawczych (remonty, montaż, transport, IT, produkcja na zamówienie) oferta handlowa jest często pierwszym namacalnym dowodem tego, jak pracujesz. Jeśli dokument jest chaotyczny lub brakuje w nim informacji o VAT i terminie realizacji, klient podświadomie obawia się podobnego chaosu przy realizacji zlecenia.",
        ],
        table: {
          headers: ["Sekcja oferty PDF", "Co powinno się w niej znaleźć?", "Dlaczego zwiększa szanse wygranej?"],
          rows: [
            ["1. Nagłówek i identyfikacja", "Logo, dane firmy (NIP, telefon), numer oferty, data i ważność", "Porządek archiwalny i profesjonalne pierwsze wrażenie"],
            ["2. Podsumowanie celu", "2-3 zdania opisu problemu klienta i oczekiwanego efektu", "Pokazuje, że dokładnie wysłuchałeś potrzeb zamawiającego"],
            ["3. Tabela pozycji i cen", "Nazwa, ilość, jednostka, cena netto, VAT, wartość brutto", "Pełna przejrzystość - koniec pytań „czy to z VAT?”"],
            ["4. Wariant / opcje dodatkowe", "Opcjonalne rozszerzenia wycenione osobno pod główną tabelą", "Pozwala klientowi dopasować budżet bez odrzucania oferty"],
            ["5. Założenia i wyłączenia", "Co wchodzi w cenę, czego nie obejmuje, gwarancja i termin", "Chroni marżę przed niepłatnymi pracami dodatkowymi"],
            ["6. Warunki płatności i CTA", "Harmonogram transz (np. 40% / 60%) i prosty sposób akceptacji", "Usuwa tarcie i przyspiesza decyzję „Tak, ruszamy”"],
          ],
        },
      },
      {
        heading: "2. Termin ważności i klauzula zakresu - ochrona przed stratą",
        paragraphs: [
          "Zgodnie z art. 66 Kodeksu cywilnego precyzyjna oferta może wiązać składającego przez czas w niej oznaczony (a bez terminu - przez okres zwykłego oczekiwania na odpowiedź). Brak daty ważności sprawia, że klient może wrócić po kwartale, gdy ceny materiałów lub obłożenie ekipy uległy zmianie.",
          "Równie istotne są krótkie „Założenia i wyłączenia” umieszczone pod tabelą wyceny (np. „Wycena zakłada swobodny dostęp do miejsca prac w godzinach 8:00-16:00 oraz nie obejmuje prac dodatkowych ujawnionych po demontażu”). Takie 3 zdania oszczędzają dziesiątki godzin sporów w trakcie realizacji.",
        ],
      },
      {
        heading: "3. Od zaakceptowanej oferty do faktury i protokołu w jednym przepływie",
        paragraphs: [
          "Największą oszczędnością czasu w małej firmie jest zachowanie spójności danych od pierwszego kontaktu do końcowego rozliczenia. Gdy pozycje, ilości i stawki VAT są zapisane w uporządkowanej ofercie, po akceptacji klienta nie trzeba przepisywać ich ręcznie ani na fakturę zaliczkową/końcową, ani na protokół odbioru prac.",
        ],
        bullets: [
          "Stosuj czytelną numerację ofert (np. OF/2026/05/014) ułatwiającą odwołanie się w treści faktury i korespondencji.",
          "Wysyłaj plik PDF o przyjaznej nazwie (np. Oferta-OF-2026-014-Nazwa-Klienta.pdf) zamiast „dokument(1).pdf”.",
          "Po 2-3 dniach roboczych wyślij krótkie, uprzejme przypomnienie z pytaniem, czy wszystko w kosztorysie jest jasne.",
        ],
      },
    ],
  },
];

export const BLOG_ARTICLES: BlogArticle[] = RAW_BLOG_ARTICLES.map((article) => {
  const enrichment = BLOG_ARTICLE_ENRICHMENTS[article.slug];
  if (!enrichment) return article;
  return {
    ...article,
    updatedAt: "2026-12-25",
    readMinutes: Math.max(article.readMinutes, article.readMinutes + 1),
    mostUseful: enrichment.mostUseful ?? article.mostUseful,
    workedExample: enrichment.workedExample,
    commonMistakes: enrichment.commonMistakes,
    checklist: enrichment.checklist,
    whenToUseTool: enrichment.whenToUseTool,
    faq: enrichment.faq,
  };
});

export interface BlogArticleCover {
  src: string;
  altPl: string;
  altEn: string;
  captionPl: string;
  captionEn: string;
}

export const BLOG_HERO_COVER: BlogArticleCover = {
  src: "/assets/blog/blog-hero-studio.webp",
  altPl: "Redakcja CalcuPDF - uporządkowane biurko studyjne z dokumentami A4 i przyborami pomiarowymi",
  altEn: "CalcuPDF Editorial Studio - clean sunlit architectural desk with A4 folios and brass straightedge",
  captionPl: "Redakcja CalcuPDF · Praktyczne poradniki do dokumentów A4 i kalkulatorów",
  captionEn: "CalcuPDF Editorial · Practical guides for A4 documents and calculators",
};

type BlogCoverKey =
  | "heroStudio"
  | "ksef"
  | "cmr"
  | "fleetFuel"
  | "budowa"
  | "tilesInterior"
  | "homeBlueprint"
  | "samochod"
  | "finanse"
  | "b2bFinance"
  | "nieruchomosci"
  | "contractsLegal"
  | "ofertaBezVat"
  | "fakturaProforma"
  | "wezwanieDoZaplaty"
  | "leasingKredyt"
  | "umowaZlecenie"
  | "najemOkazjonalny"
  | "reklamacjaTowaru"
  | "fakturaKorygujaca"
  | "fakturaZaliczkowa"
  | "zadatekZaliczka"
  | "pelnomocnictwoUrzad"
  | "protokolMieszkania"
  | "stawkaGodzinowaB2b"
  | "bialaListaVat"
  | "kursNbpWaluty"
  | "kosztTransportuLdm"
  | "umowaUzyczenia"
  | "kosztorysRemontu"
  | "ileFarbyGruntu"
  | "rentownoscJdg"
  | "ofertaHandlowaPdf";

const BLOG_COVER_LIBRARY: Record<BlogCoverKey, BlogArticleCover> = {
  heroStudio: BLOG_HERO_COVER,
  ksef: {
    src: "/assets/blog/ksef-faktury.webp",
    altPl: "Nowoczesne stanowisko księgowe i dokumentacja fakturowa KSeF FA(3)",
    altEn: "Modern accounting workspace and VAT invoicing documentation",
    captionPl: "Redakcja CalcuPDF · Dokumentacja, fakturowanie i prawo gospodarcze",
    captionEn: "CalcuPDF Editorial · Documentation, VAT invoicing & business rules",
  },
  cmr: {
    src: "/assets/blog/cmr-transport.webp",
    altPl: "Transport międzynarodowy ciężarowy na europejskiej trasie - list przewozowy CMR",
    altEn: "European long-haul freight transport across highway bridge",
    captionPl: "Redakcja CalcuPDF · Transport międzynarodowy, logistyka i Konwencja CMR",
    captionEn: "CalcuPDF Editorial · International freight, logistics & CMR Convention",
  },
  fleetFuel: {
    src: "/assets/blog/blog-fleet-fuel.webp",
    altPl: "Nowoczesny samochód na europejskiej trasie - kalkulacja spalania, EV i kosztów floty",
    altEn: "Dark graphite modern touring car beside scenic European highway at golden hour",
    captionPl: "Redakcja CalcuPDF · Eksploatacja pojazdu, spalanie, EV i finansowanie floty",
    captionEn: "CalcuPDF Editorial · Vehicle operating cost, fuel/EV consumption & fleet finance",
  },
  budowa: {
    src: "/assets/blog/budowa-remont.webp",
    altPl: "Próbki materiałów budowlanych i projekt wykonawczy na stole pracowni",
    altEn: "Architectural renovation studio with material samples and rolled blueprints",
    captionPl: "Redakcja CalcuPDF · Budowa, remont i odbiory robót",
    captionEn: "CalcuPDF Editorial · Construction, renovation & work handovers",
  },
  tilesInterior: {
    src: "/assets/blog/blog-tiles-interior.webp",
    altPl: "Próbki płytek wielkoformatowych, dębowej jodełki, terakoty i poziomica na stole pracowni",
    altEn: "Porcelain tiles, oak herringbone planks, terracotta trim, and spirit level on limestone workbench",
    captionPl: "Redakcja CalcuPDF · Wykończenia wnętrz, płytki, panele i zapasy materiałowe",
    captionEn: "CalcuPDF Editorial · Interior finishes, tiles, flooring & waste calculations",
  },
  homeBlueprint: {
    src: "/assets/blog/blog-home-blueprint.webp",
    altPl: "Zwinięte plany architektoniczne, próbki cegieł i przyrządy pomiarowe na tle budowy domu",
    altEn: "Rolled blueprints, terracotta bricks, and site tools overlooking a sunlit house build",
    captionPl: "Redakcja CalcuPDF · Budowa domu, etapy inwestycji i kontrola budżetu",
    captionEn: "CalcuPDF Editorial · House construction stages, utilities & budget tracking",
  },
  samochod: {
    src: "/assets/blog/umowa-samochod.webp",
    altPl: "Kluczyk samochodowy, skórzana teczka z umową i pióro wieczne na biurku",
    altEn: "Modern car key fob alongside a leather contract folio and brass pen",
    captionPl: "Redakcja CalcuPDF · Motoryzacja, rejestracja pojazdów i podatek PCC-3",
    captionEn: "CalcuPDF Editorial · Automotive, registration & PCC-3 tax",
  },
  finanse: {
    src: "/assets/blog/finanse-zus.webp",
    altPl: "Biurko menedżerskie z notatnikiem, linijką z mosiądzu i narzędziami analitycznymi B2B",
    altEn: "Executive desk workspace for B2B finance, ZUS, and pricing calculations",
    captionPl: "Redakcja CalcuPDF · Finanse firmowe, marża, narzut i bezpieczeństwo rozliczeń",
    captionEn: "CalcuPDF Editorial · Business finance, pricing margins & safe settlements",
  },
  b2bFinance: {
    src: "/assets/blog/blog-b2b-finance.webp",
    altPl: "Minimalistyczne biurko konsultanta B2B w jasnym dębie z laptopem i piórem",
    altEn: "Minimalist oak consultant desk with aluminum laptop, cream notebook, and brass pen",
    captionPl: "Redakcja CalcuPDF · Kontrakty B2B, wynagrodzenia, ZUS i należności",
    captionEn: "CalcuPDF Editorial · B2B contracting, payroll, social contributions & receivables",
  },
  nieruchomosci: {
    src: "/assets/blog/nieruchomosci-prawo.webp",
    altPl: "Klucze do mieszkania na kamiennej konsoli w jasnym nowoczesnym wnętrzu",
    altEn: "Minimalist brass apartment keys on travertine console in sunlit interior",
    captionPl: "Redakcja CalcuPDF · Nieruchomości, najem i protokoły zdawczo-odbiorcze",
    captionEn: "CalcuPDF Editorial · Real estate, leases & handover protocols",
  },
  contractsLegal: {
    src: "/assets/blog/blog-contracts-legal.webp",
    altPl: "Skórzana teczka na dokumenty, arkusze bawełnianego papieru, klucze i pióro na kamiennym blacie",
    altEn: "Dark leather folio, thick cream cotton sheets, brass keys, and fountain pen on travertine",
    captionPl: "Redakcja CalcuPDF · Umowy cywilnoprawne, prawo pracy i prawa konsumenta",
    captionEn: "CalcuPDF Editorial · Civil contracts, labor law & consumer rights",
  },
  ofertaBezVat: {
    src: "/assets/blog/oferta-bez-vat.webp",
    altPl: "Dwie eleganckie teczki ofertowe z bawełnianego papieru, mosiężna tacka i filiżanka espresso na trawertynowym stole",
    altEn: "Two linen presentation folders, brass tray, charcoal pen, and espresso on sunlit travertine desk",
    captionPl: "Redakcja CalcuPDF · Oferty handlowe bez VAT i zwolnienie podmiotowe",
    captionEn: "CalcuPDF Editorial · VAT-exempt commercial quotes and documentation",
  },
  fakturaProforma: {
    src: "/assets/blog/faktura-proforma.webp",
    altPl: "Minimalistyczne dębowe biurko z kalkulatorem, stosem papieru archiwalnego, piórem i lampą gabinetową",
    altEn: "Oak executive desk with brushed metal calculator, archival sheets, brass pen, and matte lamp",
    captionPl: "Redakcja CalcuPDF · Faktura proforma i poprawne dokumentowanie przedpłat",
    captionEn: "CalcuPDF Editorial · Proforma invoices and pre-payment workflows",
  },
  wezwanieDoZaplaty: {
    src: "/assets/blog/wezwanie-do-zaplaty.webp",
    altPl: "Ciemny kamienny blat z elegancką kopertą z pieczęcią lakową, nożykiem do listów i skórzaną teczką",
    altEn: "Dark travertine desk with sealed ivory envelope, brass letter opener, and leather folio",
    captionPl: "Redakcja CalcuPDF · Wezwania do zapłaty, terminy i odsetki ustawowe",
    captionEn: "CalcuPDF Editorial · Formal payment demands, deadlines & statutory interest",
  },
  leasingKredyt: {
    src: "/assets/blog/leasing-kredyt.webp",
    altPl: "Grafitowy sedan biznesowy w nowoczesnym pawilonie z trawertynu i drewna w świetle zachodzącego słońca",
    altEn: "Graphite business sedan inside minimalist sunlit concrete and timber showroom pavilion",
    captionPl: "Redakcja CalcuPDF · Leasing, kredyt firmowy i rozliczenia podatkowe pojazdu",
    captionEn: "CalcuPDF Editorial · Business leasing, auto loans & tax deductions",
  },
  umowaZlecenie: {
    src: "/assets/blog/umowa-zlecenie.webp",
    altPl: "Dwa lniane notatniki, dwa pióra wieczne i mosiężna suwmiarka na jasnym kamiennym stole pracowni",
    altEn: "Two parallel linen notebooks with fountain pens and brass caliper on pale limestone workbench",
    captionPl: "Redakcja CalcuPDF · Umowa zlecenie, umowa o dzieło, składki ZUS i PIT",
    captionEn: "CalcuPDF Editorial · Mandate vs task contracts, social contributions & taxes",
  },
  najemOkazjonalny: {
    src: "/assets/blog/najem-okazjonalny.webp",
    altPl: "Sala notarialna z trawertynowym stołem, księgą w zielonej skórze, mosiężną pieczęcią i kluczami",
    altEn: "Sunlit notary table with green leather deed folio, brass seal stamp, and house keys",
    captionPl: "Redakcja CalcuPDF · Najem okazjonalny, oświadczenia i formalności u notariusza",
    captionEn: "CalcuPDF Editorial · Occasional lease package and notarial requirements",
  },
  reklamacjaTowaru: {
    src: "/assets/blog/reklamacja-towaru.webp",
    altPl: "Lniane pudełko z towarem, mosiężna lupa kontrolna i notatnik z terakotową tacką na betonowym stole",
    altEn: "Open linen inspection box with brass magnifying glass and slate notebook on studio bench",
    captionPl: "Redakcja CalcuPDF · Reklamacje towaru, rękojmia i prawa kupującego",
    captionEn: "CalcuPDF Editorial · Consumer claims, statutory warranty & inspection checklist",
  },
  fakturaKorygujaca: {
    src: "/assets/blog/faktura-korygujaca.webp",
    altPl: "Dwie precyzyjnie ułożone teczki z papieru, terakotowy ołówek kreślarski, mosiężna linijka i gumka",
    altEn: "Layered archival folios with terracotta pencil, brass ruler, and slate eraser on oak desk",
    captionPl: "Redakcja CalcuPDF · Faktury korygujące, korekty w KSeF i opis zmian",
    captionEn: "CalcuPDF Editorial · Credit notes, KSeF corrections & adjustment records",
  },
  fakturaZaliczkowa: {
    src: "/assets/blog/faktura-zaliczkowa.webp",
    altPl: "Trzy rosnące stosy bawełnianego papieru symbolizujące etapy rozliczeń z brązowym przyciskiem i piórem",
    altEn: "Three stepped stacks of cotton paper with bronze cube paperweight and black fountain pen",
    captionPl: "Redakcja CalcuPDF · Faktury zaliczkowe, częściowe i rozliczenie końcowe VAT",
    captionEn: "CalcuPDF Editorial · Advance, milestone & final VAT invoice settlement",
  },
  zadatekZaliczka: {
    src: "/assets/blog/zadatek-zaliczka.webp",
    altPl: "Kremowa koperta przewiązana ciemną wstążką, mosiężny przycisk, kałamarz i pióro w popołudniowym świetle",
    altEn: "Cream envelope tied with charcoal ribbon, brass paperweight, ceramic inkwell, and walnut pen",
    captionPl: "Redakcja CalcuPDF · Różnice między zadatkiem a zaliczką oraz pokwitowanie KW",
    captionEn: "CalcuPDF Editorial · Deposit vs advance payment rules and cash receipts",
  },
  pelnomocnictwoUrzad: {
    src: "/assets/blog/pelnomocnictwo-urzad.webp",
    altPl: "Skórzane etui na dokumenty pojazdu, nowoczesny kluczyk, kremowa koperta i mosiężne pióro na trawertynie",
    altEn: "Charcoal leather document wallet, car key fob, cream envelope, and brass pen on stone counter",
    captionPl: "Redakcja CalcuPDF · Pełnomocnictwo do wydziału komunikacji i spraw urzędowych",
    captionEn: "CalcuPDF Editorial · Power of attorney for vehicle registration and offices",
  },
  protokolMieszkania: {
    src: "/assets/blog/protokol-mieszkania.webp",
    altPl: "Jasny przedpokój mieszkania z kluczami na skórzanym breloku, podkładką z papierem i miarką zwijaną",
    altEn: "Modern apartment foyer console with brass keys, matte clipboard, and tape measure",
    captionPl: "Redakcja CalcuPDF · Protokół zdawczo-odbiorczy, stany liczników i rozliczenie kaucji",
    captionEn: "CalcuPDF Editorial · Apartment handover protocol, meter readings & deposit return",
  },
  stawkaGodzinowaB2b: {
    src: "/assets/blog/stawka-godzinowa-b2b.webp",
    altPl: "Minimalistyczny aluminiowy zegar biurkowy, otwarty lniany planer, pióro i kubek kawy na dębowym biurku",
    altEn: "Minimalist brushed aluminum desk clock, open linen planner, pen, and coffee on oak desk",
    captionPl: "Redakcja CalcuPDF · Kalkulacja stawki godzinowej B2B z uwzględnieniem ZUS i urlopu",
    captionEn: "CalcuPDF Editorial · Calculating sustainable B2B hourly rates and reserves",
  },
  bialaListaVat: {
    src: "/assets/blog/biala-lista-vat.webp",
    altPl: "Stanowisko z księgą rachunkową, mosiężnym etui i dokumentami weryfikacji Białej Listy VAT",
    altEn: "Travertine studio desk with dark green ledger, brass card holder, and VAT verification sheets",
    captionPl: "Redakcja CalcuPDF · Biała Lista VAT i Split Payment (MPP)",
    captionEn: "CalcuPDF Editorial · Polish VAT White List & Split Payment (MPP)",
  },
  kursNbpWaluty: {
    src: "/assets/blog/kurs-nbp-waluty.webp",
    altPl: "Dębowe biurko z mosiężnym odważnikiem, kopertami i przyrządami do rozliczeń walutowych NBP",
    altEn: "Pale oak desk with brass scale weight, linen envelopes, and drafting compass for NBP FX conversion",
    captionPl: "Redakcja CalcuPDF · Kursy walut NBP, EUR/USD i przeliczanie VAT na PLN",
    captionEn: "CalcuPDF Editorial · NBP exchange rates, EUR/USD & PLN VAT conversion",
  },
  kosztTransportuLdm: {
    src: "/assets/blog/koszt-transportu-ldm.webp",
    altPl: "Jasna hala logistyczna z geometrycznie ułożonymi europaletami brzozowymi w dziennym świetle",
    altEn: "Sunlit minimalist logistics studio with neatly stacked birch euro-pallets on concrete floor",
    captionPl: "Redakcja CalcuPDF · Metry ładunkowe LDM, europalety i stawki transportowe",
    captionEn: "CalcuPDF Editorial · Loading meters (LDM), euro-pallets & freight pricing",
  },
  umowaUzyczenia: {
    src: "/assets/blog/umowa-uzyczenia.webp",
    altPl: "Trawertynowa konsola ze skórzanym etui na kluczyk, laptopem i związaną teczką umowy użyczenia",
    altEn: "Travertine console table with leather car key pouch, brushed laptop, and linen archival folder",
    captionPl: "Redakcja CalcuPDF · Umowa użyczenia pojazdu lub sprzętu i zasady podatkowe",
    captionEn: "CalcuPDF Editorial · Vehicle & equipment loan agreement and tax rules",
  },
  kosztorysRemontu: {
    src: "/assets/blog/kosztorys-remontu.webp",
    altPl: "Kamienny stół pracowni wnętrz z próbkami dębowych paneli, płytek terakotowych, miarką i planami",
    altEn: "Limestone interior studio bench with oak planks, terracotta tiles, brass tape measure, and tracing paper",
    captionPl: "Redakcja CalcuPDF · Kosztorys remontu mieszkania, materiały i rezerwa budżetowa",
    captionEn: "CalcuPDF Editorial · Apartment renovation budget, materials & contingency",
  },
  ileFarbyGruntu: {
    src: "/assets/blog/ile-farby-gruntu.webp",
    altPl: "Próbki matowych kolorów farb, pędzel z naturalnego włosia i biała kuweta na dębowym stole",
    altEn: "Matte ceramic paint swatches, wooden bristle brush, and white roller tray on pale oak table",
    captionPl: "Redakcja CalcuPDF · Kalkulacja farby, gruntu, wydajności i liczby warstw",
    captionEn: "CalcuPDF Editorial · Paint & primer coverage, coats & surface calculations",
  },
  rentownoscJdg: {
    src: "/assets/blog/rentownosc-jdg.webp",
    altPl: "Dębowe biurko menedżerskie z trzema mosiężnymi walcami marży, notatnikiem i piórem",
    altEn: "Oak executive desk with stone paperweight, three graduated brass margin cylinders, and linen notebook",
    captionPl: "Redakcja CalcuPDF · Przychód, dochód, marża i płynność finansowa w JDG",
    captionEn: "CalcuPDF Editorial · Revenue, income, margin & cash flow in sole proprietorships",
  },
  ofertaHandlowaPdf: {
    src: "/assets/blog/oferta-handlowa-pdf.webp",
    altPl: "Grafitowa teczka ofertowa, arkusze bawełnianego papieru i terakotowy ołówek na trawertynowym blacie",
    altEn: "Charcoal linen presentation folder with cream cotton paper, brass clip dish, and terracotta pencil",
    captionPl: "Redakcja CalcuPDF · Struktura skutecznej oferty handlowej B2B w PDF",
    captionEn: "CalcuPDF Editorial · Structure of a winning B2B commercial quote PDF",
  },
};

const SLUG_COVER_KEY: Record<string, BlogCoverKey> = {
  "ksef-fa3-faktura-vat-obowiazkowe-pola-2026": "ksef",
  "list-przewozowy-cmr-pola-1-24-konwencja-genewska": "cmr",
  "marza-narzut-i-vat-wzory-roznice-przyklady": "finanse",
  "ile-plytek-farby-i-paneli-kupic-zapas-na-docinki": "tilesInterior",
  "umowa-kupna-sprzedazy-samochodu-pcc3-rejestracja-2026": "samochod",
  "wynagrodzenie-uop-zlecenie-dzielo-b2b-jak-liczyc-2026": "b2bFinance",
  "oferta-handlowa-bez-vat-zwolnienie-2026": "ofertaBezVat",
  "protokol-odbioru-prac-budowlanych-remontu-wzor-2026": "budowa",
  "ile-kosztuje-budowa-domu-2026-etapy-kosztorys": "homeBlueprint",
  "umowa-najmu-mieszkania-2026-kaucja-wypowiedzenie-wzor": "nieruchomosci",
  "faktura-proforma-a-faktura-vat-kiedy-wystawic-2026": "fakturaProforma",
  "wezwanie-do-zaplaty-wzor-pdf-odsetki-termin-2026": "wezwanieDoZaplaty",
  "spalanie-auta-i-kilometrowka-2026-jak-liczyc-koszt-trasy": "fleetFuel",
  "leasing-czy-kredyt-na-firme-2026-koszty-vat-pit": "leasingKredyt",
  "wypowiedzenie-umowy-o-prace-2026-okresy-wzor-pdf": "contractsLegal",
  "umowa-zlecenie-a-umowa-o-dzielo-2026-zus-podatki-wzor": "umowaZlecenie",
  "najem-okazjonalny-2026-jak-zrobic-koszt-notariusza-pakiet": "najemOkazjonalny",
  "jak-napisac-reklamacje-towaru-rekojmia-2026-wzor-pdf": "reklamacjaTowaru",
  "faktura-korygujaca-2026-kiedy-wystawic-ksef-wzor": "fakturaKorygujaca",
  "faktura-zaliczkowa-i-koncowa-2026-rozliczenie-vat": "fakturaZaliczkowa",
  "zadatek-a-zaliczka-2026-roznice-pokwitowanie-kw": "zadatekZaliczka",
  "pelnomocnictwo-wydzial-komunikacji-poczta-2026-oplata-17-zl": "pelnomocnictwoUrzad",
  "protokol-zdawczo-odbiorczy-mieszkania-2026-liczniki-kaucja": "protokolMieszkania",
  "stawka-godzinowa-b2b-2026-jak-wyliczyc-zus-urlop": "stawkaGodzinowaB2b",
  "biala-lista-vat-i-split-payment-mpp-2026": "bialaListaVat",
  "kurs-nbp-na-fakturze-walutowej-eur-usd-2026": "kursNbpWaluty",
  "koszt-transportu-ladunku-ldm-europalety-2026": "kosztTransportuLdm",
  "umowa-uzyczenia-samochodu-i-sprzetu-2026-wzor-podatki": "umowaUzyczenia",
  "kosztorys-remontu-mieszkania-2026-jak-policzyc-budzet": "kosztorysRemontu",
  "ile-farby-i-gruntu-na-sciany-sufity-2026-przelicznik": "ileFarbyGruntu",
  "przychod-dochod-marza-w-jednoosobowej-firmie-2026": "rentownoscJdg",
  "oferta-handlowa-pdf-jak-wygrac-zlecenie-b2b-2026": "ofertaHandlowaPdf",
};

export function getBlogArticleCover(
  slug: string,
  category: BlogCategory
): BlogArticleCover {
  const mapped = SLUG_COVER_KEY[slug];
  let base: BlogArticleCover;
  if (mapped) {
    base = BLOG_COVER_LIBRARY[mapped];
  } else {
    switch (category) {
      case "transport-i-umowy":
        base = BLOG_COVER_LIBRARY.cmr;
        break;
      case "budowa-i-wyceny":
        base = BLOG_COVER_LIBRARY.budowa;
        break;
      case "finanse-i-b2b":
        base = BLOG_COVER_LIBRARY.finanse;
        break;
      default:
        base = BLOG_COVER_LIBRARY.ksef;
    }
  }
  const enrichment = BLOG_ARTICLE_ENRICHMENTS[slug];
  if (!enrichment) return base;
  return {
    src: base.src,
    altPl: enrichment.coverAltPl,
    altEn: enrichment.coverAltEn,
    captionPl: enrichment.coverCaptionPl,
    captionEn: enrichment.coverCaptionEn,
  };
}

export function getBlogArticleBySlug(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}

export function getBlogArticleEnrichment(
  slug: string
): BlogArticleEnrichment | undefined {
  return BLOG_ARTICLE_ENRICHMENTS[slug];
}

export function getCategoryMeta(id: BlogCategory): BlogCategoryMeta {
  return BLOG_CATEGORIES.find((c) => c.id === id) ?? BLOG_CATEGORIES[0];
}
