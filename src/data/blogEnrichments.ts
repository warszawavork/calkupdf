export interface BlogWorkedExample {
  title: string;
  scenario: string;
  steps: string[];
  result: string;
}

export interface BlogFaqItem {
  q: string;
  a: string;
}

export interface BlogArticleEnrichment {
  mostUseful?: boolean;
  workedExample: BlogWorkedExample;
  commonMistakes: string[];
  checklist: string[];
  whenToUseTool: string;
  faq: BlogFaqItem[];
  coverAltPl: string;
  coverAltEn: string;
  coverCaptionPl: string;
  coverCaptionEn: string;
}

/**
 * Phase 18 substantive editorial enrichments for all 24 CalcuPDF blog articles.
 * Every entry provides a concrete worked example, common mistakes, actionable
 * checklist, tool-selection guidance, FAQ, and bespoke image alt/caption copy.
 * Strictly educational - no invented legal rates or fabricated statistics.
 */
export const BLOG_ARTICLE_ENRICHMENTS: Record<string, BlogArticleEnrichment> = {
  "ksef-fa3-faktura-vat-obowiazkowe-pola-2026": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: faktura w EUR dla kontrahenta z Polski (przeliczenie VAT na PLN)",
      scenario:
        "Agencja projektowa wystawia polskiemu klientowi B2B fakturę za usługę o wartości 2 000,00 EUR netto ze stawką 23% VAT. Średni kurs NBP z ostatniego dnia roboczego przed wykonaniem usługi wyniósł przykładowo 4,3000 PLN/EUR.",
      steps: [
        "Wartość netto na fakturze: 2 000,00 EUR; VAT 23%: 460,00 EUR; brutto do zapłaty: 2 460,00 EUR.",
        "Zgodnie z art. 106e ust. 11 ustawy o VAT kwotę podatku wykazujemy dodatkowo w PLN: 460,00 EUR x 4,3000 = 1 978,00 PLN.",
        "W uwagach wpisujemy numer tabeli średnich kursów NBP oraz datę kursu, a w pliku XML FA(3) umieszczamy KodWaluty = EUR oraz pole KursWaluty.",
      ],
      result:
        "Klient przelewa 2 460,00 EUR (lub rozlicza VAT w PLN w mechanizmie MPP, jeśli transakcja przekracza 15 000 zł i dotyczy załącznika nr 15), a księgowość ma komplet danych bez dodatkowych pytań.",
    },
    commonMistakes: [
      "Brak daty zakończenia dostawy lub wykonania usługi, gdy dokument wystawiany jest w kolejnym miesiącu.",
      "Wpisanie stawki 0% zamiast „zw.” przy zwolnieniu podmiotowym z art. 113 ust. 1 ustawy o VAT.",
      "Błędny 26-cyfrowy numer NRB lub rachunek niefigurujący na Białej Liście MF przy przelewie powyżej 15 000 zł brutto.",
      "Niespójność znaków specjalnych i identyfikatorów NIP przy eksporcie szkicu XML FA(3).",
    ],
    checklist: [
      "Sprawdź poprawność NIP sprzedawcy i nabywcy oraz status VAT na Białej Liście MF.",
      "Zweryfikuj ciągłość numeracji faktury oraz zgodność daty wystawienia z datą sprzedaży.",
      "Potwierdź, czy transakcja wymaga adnotacji MPP (załącznik nr 15 i kwota powyżej 15 000 zł brutto).",
      "Zweryfikuj numer rachunku NRB (suma kontrolna MOD-97) i termin płatności.",
      "Przy walucie obcej dopisz kwotę VAT w PLN oraz numer tabeli i datę kursu NBP.",
    ],
    whenToUseTool:
      "Otwórz Generator Faktur VAT + KSeF XML, gdy wystawiasz fakturę VAT, bez VAT, korygującą, zaliczkową lub VAT marża i chcesz równolegle pobrać gotowy plik A4 PDF oraz zweryfikować strukturę szkicu XML FA(3) lokalnie w przeglądarce.",
    faq: [
      {
        q: "Czy lokalnie wygenerowany szkic XML FA(3) z CalcuPDF zostaje automatycznie wysłany do Ministerstwa Finansów?",
        a: "Nie. CalcuPDF działa w modelu Local-First i tworzy lokalny plik XML FA(3) do weryfikacji oraz archiwum. Formalną wysyłkę i nadanie numeru KSeF należy wykonać w Aplikacji Podatnika KSeF lub w programie księgowym.",
      },
      {
        q: "Czy na fakturze VAT muszę podawać podpis wystawcy i odbiorcy?",
        a: "Ustawa o VAT (art. 106e) nie wymaga własnoręcznych podpisów na fakturze VAT. Pole podpisu lub pieczątki pozostaje jednak dobrą praktyką organizacyjną w relacjach B2B.",
      },
      {
        q: "Kiedy należy dodać adnotację o mechanizmie podzielonej płatności (MPP)?",
        a: "Gdy łączna kwota należności ogółem na fakturze przekracza 15 000 zł brutto i przynajmniej jedna pozycja obejmuje towary lub usługi z załącznika nr 15 do ustawy o VAT.",
      },
    ],
    coverAltPl: "Stanowisko pracy z dokumentacją faktury VAT i strukturą KSeF FA(3)",
    coverAltEn: "Accounting workspace prepared for Polish VAT invoice and KSeF FA(3) verification",
    coverCaptionPl: "KSeF FA(3) i art. 106e ustawy o VAT - checklista pól przed wystawieniem faktury",
    coverCaptionEn: "KSeF FA(3) and Art. 106e VAT Act - mandatory invoice field checklist",
  },
  "list-przewozowy-cmr-pola-1-24-konwencja-genewska": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: prawidłowy wpis zastrzeżenia kierowcy w polu 18 CMR",
      scenario:
        "Kierowca odbiera z magazynu w Polsce 33 europalety z elektroniką do Niemiec. Magazynier sam załadował naczepę i założył plombę bez możliwości przeliczenia kartonów wewnątrz owiniętych palet.",
      steps: [
        "W polach 6-9 widnieje deklaracja nadawcy: 33 EUR-palety, 660 kartonów, masa brutto 18 400 kg.",
        "Przed podpisaniem pola 23 kierowca wpisuje w polu 18 konkretny, merytoryczny zapis: „Załadunek wykonany przez nadawcę. Brak możliwości sprawdzenia liczby kartonów wewnątrz palet owiniętych czarną folią stretch. Numer plomby: PL-48291”.",
        "Nadawca potwierdza wpis podpisem i pieczątką w polu 22, a przy rozładunku odbiorca wpisuje datę, godzinę i pieczątkę w polu 24.",
      ],
      result:
        "Jeśli w Niemczech okaże się, że wewnątrz nienaruszonej palety brakuje 5 kartonów, przewoźnik i jego ubezpieczyciel OCP mają twardy dowód, że nie ponoszą odpowiedzialności za zawartość zaplombowanego ładunku.",
    },
    commonMistakes: [
      "Wpisywanie adresu siedziby firmy zamiast faktycznego adresu magazynu załadunku w polu 4.",
      "Brak wpisu w polu 18 mimo uszkodzonej folii, przemoczonego kartonu lub braku możliwości przeliczenia sztuk.",
      "Nieczytelny podpis odbiorcy bez daty i godziny rozładunku w polu 24, co blokuje dochodzenie opłaty za postój.",
      "Pominięcie wagi brutto w polu 11 lub błędna liczba palet w stosunku do dokumentów celnych i specyfikacji.",
    ],
    checklist: [
      "Porównaj dane nadawcy, odbiorcy i miejsca dostawy (pola 1-3) ze zleceniem transportowym.",
      "Sprawdź fizyczną liczbę palet, stan opakowań i numer plomby przed podpisaniem pola 23.",
      "Upewnij się, że w polu 13 znalazły się instrukcje temperatury, awizacji lub odprawy celnej.",
      "Wpisz dokładny numer rejestracyjny ciągnika i naczepy w polu 16/17.",
      "Dopilnuj czytelnego podpisu, pieczątki, daty i godziny w polu 24 przy wydaniu towaru.",
    ],
    whenToUseTool:
      "Skorzystaj z Generatora CMR (4 kopie PDF), gdy chcesz przygotować kompletny list przewozowy z polami 1-24, przeliczyć zajętość naczepy (EUR-palety / LDM) i zapisać stałe dane przewoźnika do kolejnych tras.",
    faq: [
      {
        q: "Czy brak listu CMR unieważnia umowę przewozu międzynarodowego?",
        a: "Nie - zgodnie z art. 4 Konwencji CMR brak lub nieprawidłowość listu nie wpływa na ważność umowy, ale w praktyce list CMR jest kluczowym dowodem w rozliczeniach VAT 0% (WDT), szkodach OCP i kontrolach drogowych.",
      },
      {
        q: "Którą kopię listu CMR przewoźnik dołącza do faktury za fracht?",
        a: "Zazwyczaj przewoźnik archiwizuje kopię nr 3 (zieloną) z podpisem odbiorcy w polu 24 i przekazuje jej skan lub oryginał zleceniodawcy jako dowód dostawy (POD).",
      },
    ],
    coverAltPl: "Zestaw ciężarowy na europejskiej trasie międzynarodowej - dokumentacja listu CMR",
    coverAltEn: "European road freight transport illustrating international CMR consignment workflow",
    coverCaptionPl: "Konwencja Genewska CMR - cztery kopie i odpowiedzialność za pola 1-24",
    coverCaptionEn: "Geneva CMR Convention - 4 color-coded copies and boxes 1-24 responsibility",
  },
  "marza-narzut-i-vat-wzory-roznice-przyklady": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: dlaczego rabat 20% kasuje cały zysk przy narzucie 25%",
      scenario:
        "Sklep kupuje produkt w hurtowni za 200,00 zł netto i dolicza 25% narzutu, ustalając cenę sprzedaży na 250,00 zł netto (307,50 zł brutto z 23% VAT).",
      steps: [
        "Zysk przed rabatem: 250,00 zł - 200,00 zł = 50,00 zł netto.",
        "Narzut wynosi 50 / 200 = 25,0%, ale rzeczywista marża to 50 / 250 = 20,0%.",
        "Podczas promocji sklep daje klientowi 20% rabatu od ceny sprzedaży: 250,00 zł x 0,80 = 200,00 zł netto.",
      ],
      result:
        "Po udzieleniu rabatu 20% cena sprzedaży spada dokładnie do ceny zakupu (200,00 zł netto). Sklep sprzedaje towar z zerowym zyskiem, ponosząc koszty pakowania i obsługi.",
    },
    commonMistakes: [
      "Liczenie marży od kwoty brutto zamiast netto, co sztucznie zaburza wynik przez podatek VAT.",
      "Traktowanie narzutu i marży zamiennie przy ustalaniu maksymalnego rabatu dla handlowców.",
      "Pomijanie kosztów zmiennych (prowizji marketplace, wysyłki, zwrotów) w koszcie jednostkowym.",
    ],
    checklist: [
      "Wszystkie obliczenia marży i narzutu wykonuj wyłącznie na kwotach netto.",
      "Ustal z góry maksymalny dopuszczalny rabat poniżej Twojej marży procentowej.",
      "Oddziel cenę zakupu towaru od kosztów dodatkowych (transport, montaż, prowizja).",
      "Przed wysłaniem oferty B2B sprawdź spójność sumy netto, VAT i brutto.",
    ],
    whenToUseTool:
      "Użyj Kalkulatora Marży i VAT, aby błyskawicznie porównać narzut z marżą, przeliczyć cenę sprzedaży dla docelowej marży i zapisać warianty wyceny do raportu PDF przed przygotowaniem oferty A4.",
    faq: [
      {
        q: "Jak szybko przeliczyć docelową marżę na cenę sprzedaży netto?",
        a: "Podziel cenę zakupu netto przez (1 minus marża w ułamku dziesiętnym). Dla zakupu 100 zł i docelowej marży 25% liczymy: 100 / (1 - 0,25) = 133,33 zł netto.",
      },
      {
        q: "Czy stawka VAT zmienia procentową marżę firmy będącej czynnym podatnikiem VAT?",
        a: "Nie. VAT jest podatkiem przejściowym rozliczanym z urzędem skarbowym, dlatego marżę liczy się zawsze w relacji netto do netto.",
      },
    ],
    coverAltPl: "Biurko analityczne do wyliczania marży, narzutu i cen netto oraz brutto VAT",
    coverAltEn: "Executive desk workspace for margin, markup, and VAT pricing analysis",
    coverCaptionPl: "Marża vs narzut - kalkulacja rentowności i bezpiecznych rabatów w handlu B2B",
    coverCaptionEn: "Margin vs markup - profitability modeling and safe discounting",
  },
  "ile-plytek-farby-i-paneli-kupic-zapas-na-docinki": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: zakup gresu 60x60 cm do salonu z korytarzem (28 m2)",
      scenario:
        "Podłoga w salonie z aneksem i wąskim przedpokojem ma dokładnie 28,0 m2 powierzchni netto. Wybrany gres 60x60 cm pakowany jest po 1,44 m2 w paczce (4 sztuki).",
      steps: [
        "Dla układu prostego w pomieszczeniu z wnęką i przejściem przyjmujemy 10% zapasu: 28,0 x 1,10 = 30,80 m2.",
        "Dzielimy zapotrzebowanie przez metraż jednej paczki: 30,80 / 1,44 = 21,39 paczki.",
        "Zaokrąglamy w górę do pełnych opakowań: 22 paczki = 31,68 m2 (zostanie kilka pełnych płytek na ewentualną naprawę w przyszłości).",
      ],
      result:
        "Zamówienie 22 paczek z jednej partii (kalibru i tonacji) eliminuje ryzyko przestoju glazurnika i różnic kolorystycznych przy dokupowaniu jednej paczki po tygodniu.",
    },
    commonMistakes: [
      "Zamawianie dokładnego metrażu z projektu bez zaokrąglenia do pełnych paczek i bez rezerwy na docinki.",
      "Mieszanie paczek płytek z różnych kalibrów lub tonacji przy późniejszym dokupowaniu brakującego materiału.",
      "Przyjmowanie katalogowej wydajności farby dla jednej warstwy bez uwzględnienia chłonności świeżej gładzi.",
      "Pominięcie zapasu na listwy przypodłogowe, narożniki i podkład pod panele.",
    ],
    checklist: [
      "Zmierz każdą ścianę i podłogę osobno, uwzględniając wnęki i filary.",
      "Dobierz procent zapasu do wzoru ułożenia (prosto: 8-10%, karo lub jodełka: 12-15%).",
      "Zaokrąglij wynik w górę do pełnych paczek płytek/paneli oraz pełnych pojemników farby.",
      "Sprawdź na etykietach jednakowy numer partii (odcień i kaliber) przed odbiorem dostawy.",
      "Zapisz 2-3 zapasowe płytki lub deski na przyszłe naprawy serwisowe.",
    ],
    whenToUseTool:
      "Otwórz Kalkulator Płytek 3D, Kalkulator Paneli lub Kalkulator Farby, aby policzyć paczki, klej, grunt i wiadra z wybranym procentem zapasu, a następnie jednym kliknięciem przenieść pozycje do Oferty A4 PDF.",
    faq: [
      {
        q: "Czy od powierzchni malowanych ścian zawsze odejmuję wszystkie okna i drzwi?",
        a: "Duże przeszklenia tarasowe i drzwi warto odjąć, ale drobne okna można pominąć jako naturalną rezerwę na glify, ościeża i poprawki.",
      },
      {
        q: "Dlaczego płytki wielkoformatowe 120x60 wymagają większego zapasu?",
        a: "Przy dużym formacie każda docinka przy wąskiej ścianie lub gebericie generuje spory odpad, który rzadko da się wykorzystać w innym miejscu łazienki.",
      },
    ],
    coverAltPl: "Próbki płytek wielkoformatowych, dębowej jodełki, terakoty i poziomica na stole pracowni",
    coverAltEn: "Large-format porcelain tiles, oak herringbone wood samples, paint chips, and spirit level",
    coverCaptionPl: "Wykończenie wnętrz - realne zapasy materiału na docinki dla płytek, paneli i farb",
    coverCaptionEn: "Interior finishes - realistic waste factors for tiles, flooring, and paint",
  },
  "umowa-kupna-sprzedazy-samochodu-pcc3-rejestracja-2026": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: zakup auta prywatnie za 42 000 zł a podatek PCC-3",
      scenario:
        "Kupujesz używany samochód osobowy od osoby prywatnej na podstawie umowy kupna-sprzedaży za 42 000 zł. Transakcja nie jest dokumentowana fakturą VAT ani VAT marża.",
      steps: [
        "W umowie wpisujecie 17-znakowy VIN (zweryfikowany na podszybiu i tabliczce), przebieg, dokładną datę i godzinę przekazania kluczyków oraz cenę liczbowo i słownie.",
        "Podatek PCC-3 wynosi 2% wartości rynkowej pojazdu: 42 000 zł x 2% = 840 zł (w terminie 14 dni od dnia podpisania umowy).",
        "W ciągu 30 dni składasz wniosek o rejestrację pojazdu w Wydziale Komunikacji, a sprzedający zgłasza zbycie w urzędzie (30 dni) i w TU OC (14 dni).",
      ],
      result:
        "Obie strony zamykają formalności w terminie bez ryzyka kar administracyjnych i z jasnym dowodem momentu przekazania auta.",
    },
    commonMistakes: [
      "Brak godziny przekazania pojazdu w umowie - kłopotliwe w razie mandatu z fotoradaru tego samego dnia.",
      "Literówka w numerze VIN (np. pomylenie zera 0 z literą O, która w VIN nie występuje).",
      "Zaniżanie ceny na umowie poniżej wartości rynkowej - urząd skarbowy może wezwać do korekty podstawy PCC-3.",
      "Niezweryfikowanie danych współwłaściciela z dowodu rejestracyjnego (wszyscy współwłaściciele muszą podpisać umowę lub udzielić pełnomocnictwa).",
    ],
    checklist: [
      "Porównaj 17-znakowy VIN fizycznie na aucie z dowodem rejestracyjnym i historią pojazdu.",
      "Sprawdź, czy w dowodzie rejestracyjnym nie ma współwłaściciela.",
      "Wpisz dokładny przebieg, datę, godzinę przekazania, liczbę kluczyków i listę przekazanych dokumentów.",
      "Sporządź umowę w dwóch jednobrzmiących egzemplarzach i zapisz potwierdzenie przelewu lub pokwitowanie gotówki.",
      "Ustaw przypomnienie w kalendarzu: 14 dni na PCC-3 i powiadomienie OC, 30 dni na rejestrację/zbycie.",
    ],
    whenToUseTool:
      "Użyj generatora Umowy Kupna-Sprzedaży Samochodu A4, gdy sprzedajesz lub kupujesz auto między osobami prywatnymi i chcesz automatycznie zwalidować numer VIN, wpisać kwotę słownie oraz pobrać w pakiecie zgłoszenie zbycia.",
    faq: [
      {
        q: "Czy przy zakupie samochodu z komisu na fakturę VAT marża płacę podatek PCC-3?",
        a: "Nie. Zakup dokumentowany fakturą VAT lub fakturą VAT marża od przedsiębiorcy zwalnia kupującego z obowiązku składania deklaracji PCC-3 i płacenia 2% podatku.",
      },
      {
        q: "Co zrobić, gdy sprzedający ma współwłaściciela, którego nie ma na spotkaniu?",
        a: "Współwłaściciel powinien wcześniej podpisać umowę lub wystawić pisemne pełnomocnictwo do sprzedaży swojego udziału w pojeździe.",
      },
    ],
    coverAltPl: "Kluczyk samochodowy, skórzana teczka z umową kupna-sprzedaży i pióro na biurku",
    coverAltEn: "Car key fob, leather contract folio, and fountain pen on an editorial desk",
    coverCaptionPl: "Umowa kupna-sprzedaży pojazdu - VIN, PCC-3 i obowiązki w Wydziale Komunikacji",
    coverCaptionEn: "Vehicle sale agreement - VIN check, PCC-3 tax, and DMV obligations",
  },
  "wynagrodzenie-uop-zlecenie-dzielo-b2b-jak-liczyc-2026": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: porównanie rocznej dostępności godzin na UoP i na B2B",
      scenario:
        "Specjalista rozważa przejście z umowy o pracę na kontrakt B2B i chce policzyć realną liczbę godzin fakturowalnych w roku kalendarzowym.",
      steps: [
        "W roku jest średnio ok. 250 dni roboczych (ok. 2 000 godzin kalendarzowych).",
        "Odejmujemy 26 dni urlopu, 5 dni rezerwy chorobowej oraz 15 dni na administrację, sprzedaż i przerwy między projektami -> zostaje 204 dni robocze.",
        "204 dni x 7,5 efektywnej godziny fakturowalnej = 1 530 godzin rocznie (ok. 127,5 h miesięcznie), a nie 12 x 168 = 2 016 godzin.",
      ],
      result:
        "Dzieląc roczny cel budżetowy (dochód netto + podatki + ZUS + koszty firmy) przez 1 530 h zamiast 2 016 h, specjalista unika zaniżenia stawki o ponad 24% już na starcie.",
    },
    commonMistakes: [
      "Porównywanie samej kwoty brutto na UoP z kwotą netto na fakturze B2B bez uwzględnienia kosztu pracodawcy (~20,48%).",
      "Brak rezerwy finansowej na 20-26 dni urlopu i dni chorobowe przy wycenie B2B.",
      "Pomijanie kosztów księgowości, sprzętu, oprogramowania i ubezpieczenia OC zawodowego.",
    ],
    checklist: [
      "Policz swój pełny roczny budżet na B2B wraz z podatkiem, ZUS i kosztami stałymi.",
      "Przyjmij realną liczbę godzin fakturowalnych (zazwyczaj 1 300-1 550 h rocznie).",
      "Porównaj wartość roczną „na rękę” w wariancie UoP, Zlecenie, Dzieło i B2B.",
      "Skonsultuj optymalną formę opodatkowania (skala, liniowy, ryczałt) z księgowym.",
    ],
    whenToUseTool:
      "Otwórz Kalkulator Wynagrodzeń (Brutto -> Netto), aby szybko zestawić formy zatrudnienia, a następnie przejdź do Kalkulatora Stawki Godzinowej B2B, aby wyznaczyć bezpieczną minimalną stawkę na fakturę.",
    faq: [
      {
        q: "Dlaczego przy rozmowie o przejściu z UoP na B2B warto znać całkowity koszt pracodawcy?",
        a: "Całkowity koszt pracodawcy pokazuje realny budżet, jaki firma już dziś przeznacza na Twoje stanowisko - jest naturalnym punktem wyjścia do negocjacji stawki netto na fakturze B2B.",
      },
      {
        q: "Czy kalkulator wynagrodzeń zastępuje indywidualne wyliczenie księgowe?",
        a: "Nie - kalkulator daje szybkie porównanie orientacyjne. Indywidualne ulgi (np. wspólne rozliczenie małżonków, IP Box, mały ZUS plus) warto zawsze zweryfikować z doradcą podatkowym.",
      },
    ],
    coverAltPl: "Minimalistyczne biurko konsultanta B2B z laptopem, notatnikiem i mosiężnym piórem",
    coverAltEn: "Minimalist B2B consultant oak desk with laptop, cream stationery, and brass pen",
    coverCaptionPl: "Porównanie UoP, Zlecenia, Dzieła i B2B - budżet roczny i realny czas fakturowalny",
    coverCaptionEn: "Comparing employment contracts vs B2B - annual budget and billable capacity",
  },
  "oferta-handlowa-bez-vat-zwolnienie-2026": {
    workedExample: {
      title: "Przykład praktyczny: oferta bez VAT na usługę wykończeniową dla klienta prywatnego",
      scenario:
        "Jednoosobowa firma korzystająca ze zwolnienia podmiotowego z VAT (art. 113 ust. 1 ustawy o VAT) wycenia malowanie mieszkania o powierzchni 65 m2 na 4 200 zł.",
      steps: [
        "W tabeli pozycji podajemy ilość, jednostkę, cenę jednostkową oraz wartość końcową (bez kolumn netto i VAT).",
        "W podsumowaniu wpisujemy: „Razem do zapłaty: 4 200,00 zł (sprzedawca zwolniony podmiotowo z podatku VAT - art. 113 ust. 1 ustawy o VAT)”.",
        "Dodajemy termin ważności oferty (14 dni), przewidywany termin realizacji oraz harmonogram zaliczki.",
      ],
      result:
        "Zarówno klient prywatny, jak i firma B2B widzą jednoznaczną kwotę końcową bez wątpliwości, czy trzeba będzie dopłacać 23% VAT.",
    },
    commonMistakes: [
      "Wpisywanie stawki 0% VAT zamiast wyraźnej adnotacji o zwolnieniu z VAT.",
      "Brak terminu ważności oferty, co naraża wykonawcę na spór przy wzroście cen materiałów.",
      "Zbyt ogólny opis pozycji („remont - 1 kpl.”), który utrudnia rozliczenie prac dodatkowych.",
    ],
    checklist: [
      "Włącz tryb „Zwolniony z VAT” przed wyeksportowaniem oferty PDF.",
      "Podaj dokładną podstawę zwolnienia (np. art. 113 ust. 1 lub działalność nierejestrowana).",
      "Rozbij zakres prac na konkretne, zrozumiałe pozycje z jednostkami miary.",
      "Dopisuj termin ważności oferty, termin realizacji i warunki płatności.",
    ],
    whenToUseTool:
      "Skorzystaj z Generatora Ofert PDF w trybie „Zwolniony z VAT”, gdy przygotowujesz wycenę jako nievatowiec i chcesz ukryć zbędne kolumny VAT, zachowując profesjonalny układ A4 z logo.",
    faq: [
      {
        q: "Czy firma zwolniona z VAT może wysłać ofertę handlową do czynnego podatnika VAT (spółki z o.o.)?",
        a: "Tak. Spółka po prostu zaksięguje otrzymany później rachunek lub fakturę bez VAT w pełnej kwocie jako koszt uzyskania przychodu (bez odliczania VAT, bo podatek nie został naliczony).",
      },
      {
        q: "Czy działalność nierejestrowana może wystawiać oferty handlowe PDF?",
        a: "Tak - w danych wystawcy podaje się imię, nazwisko, adres i dane kontaktowe (bez NIP, jeśli nie został nadany), a cenę określa jako kwotę końcową bez VAT.",
      },
    ],
    coverAltPl: "Jasne biurko studyjne z kremowymi arkuszami ofert, mosiężną linijką i notatnikiem",
    coverAltEn: "Sunlit editorial desk with cream paper folios, brass straightedge, and notebook",
    coverCaptionPl: "Oferta handlowa bez VAT - przejrzysta wycena A4 i poprawna adnotacja zwolnienia",
    coverCaptionEn: "VAT-exempt commercial quote - clear A4 pricing and legal exemption note",
  },
  "protokol-odbioru-prac-budowlanych-remontu-wzor-2026": {
    workedExample: {
      title: "Przykład praktyczny: odbiór remontu łazienki z drobną usterką i wstrzymaną częścią transzy",
      scenario:
        "Ekipa zakończyła remont łazienki o wartości 18 000 zł. Wszystkie płytki i instalacje są poprawne, ale brakuje silikonu przy brodziku oraz regulacji drzwiczek rewizyjnych.",
      steps: [
        "Strony podpisują protokół odbioru z zaznaczeniem: „Odbiór warunkowy z listą drobnych usterek”.",
        "W tabeli uwag wpisują dwa konkretne punkty oraz termin ich usunięcia: 5 dni roboczych.",
        "Inwestor rozlicza 16 500 zł od razu, a pozostałe 1 500 zł wypłaca po podpisaniu krótkiej adnotacji o usunięciu obu poprawek.",
      ],
      result:
        "Wykonawca otrzymuje główne wynagrodzenie bez niepotrzebnej blokady, a inwestor ma pisemną gwarancję szybkiego dokończenia detali.",
    },
    commonMistakes: [
      "Brak jakiegokolwiek protokołu przy zakończeniu prac i rozliczenie „na słowo”.",
      "Wpisywanie ogólników typu „złe wykonanie” zamiast konkretnego opisu miejsca i rodzaju wady.",
      "Pominięcie daty rozpoczęcia okresu gwarancji oraz spisu przekazanych kluczy i instrukcji urządzeń.",
    ],
    checklist: [
      "Powiąż protokół z numerem i datą umowy lub zaakceptowanej oferty.",
      "Przejdź pomieszczenie po pomieszczeniu z listą kontrolną i zrób zdjęcia ewentualnych usterek.",
      "Określ jednoznaczny termin usunięcia wad i sposób rozliczenia końcowej transzy.",
      "Wpisz okres gwarancji i potwierdź odbiór dokumentacji (karty gwarancyjne, instrukcje, klucze).",
      "Podpisz dokument w dwóch egzemplarzach z czytelną datą odbioru.",
    ],
    whenToUseTool:
      "Otwórz generator Protokołu Odbioru Prac A4, aby szybko wypełnić listę kontrolną, tabelę usterek, dołączyć siatkę do 4 zdjęć w jednym pliku PDF i przygotować dokument do podpisu na budowie.",
    faq: [
      {
        q: "Czy drobna rysa lub brak silikonu pozwala odmówić odbioru całego remontu?",
        a: "W praktyce budowlanej i orzecznictwie drobne wady nieistotne nie powinny blokować samego odbioru - wpisuje się je do protokołu z terminem naprawy. Odmowa odbioru dotyczy wad istotnych uniemożliwiających normalne użytkowanie.",
      },
      {
        q: "Czy warto dołączyć zdjęcia do protokołu odbioru prac?",
        a: "Tak. Siatka zdjęć włączona bezpośrednio do pliku PDF usuwa późniejsze spory o to, czy usterka powstała przed czy po odbiorze lokalu.",
      },
    ],
    coverAltPl: "Próbki materiałów budowlanych i projekt wykonawczy przygotowane do odbioru remontu",
    coverAltEn: "Architectural renovation studio table with material samples and construction plans",
    coverCaptionPl: "Protokół odbioru prac - lista usterek, dokumentacja zdjęciowa i start gwarancji",
    coverCaptionEn: "Work acceptance protocol - defect log, photo evidence, and warranty start",
  },
  "ile-kosztuje-budowa-domu-2026-etapy-kosztorys": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: dlaczego rezerwa 12% chroni budżet budowy domu 100 m2",
      scenario:
        "Inwestor planuje 6 etapów budowy domu 100 m2 o wstępnym kosztorysie 650 000 zł (bez ceny działki) i chce przygotować realistyczny plan finansowania.",
      steps: [
        "Rozpisuje oddzielnie formalności i przyłącza (media, szambo/oczyszczalnia, geodeta), stan surowy, stan deweloperski, wykończenie i ogrodzenie.",
        "Dodaje 12% rezerwy kosztowej: 650 000 zł x 0,12 = 78 000 zł, uzyskując bezpieczny budżet 728 000 zł.",
        "Po zebraniu ofert od 3 wykonawców na stan surowy porównuje koszt za 1 m2 i aktualizuje faktyczne wydatki po każdym zamkniętym etapie.",
      ],
      result:
        "Gdy podczas wykopu okazuje się, że grunt wymaga wymiany podłoża lub dodatkowego drenażu, inwestor pokrywa wydatek z zaplanowanej rezerwy zamiast wstrzymywać budowę.",
    },
    commonMistakes: [
      "Utożsamianie kosztu budowy z samym stanem deweloperskim bez przyłączy, projektu, geodety i ogrodzenia.",
      "Brak rezerwy 10-15% na roboty ziemne, transport materiałów i zmiany cen w trakcie 12-24 miesięcy budowy.",
      "Porównywanie ofert ekip, z których jedna zawiera materiały i utylizację odpadów, a druga wyłącznie robociznę.",
    ],
    checklist: [
      "Uwzględnij wszystkie 6 etapów: działkę/formalności, przyłącza, stan surowy, deweloperski, wykończenie i zagospodarowanie terenu.",
      "Sprawdź warunki przyłączenia prądu, wody i odprowadzenia ścieków jeszcze przed zakupem działki.",
      "Zbierz minimum 3 porównywalne pisemne oferty na każdy duży etap prac.",
      "Załóż bufor 10-15% na nieprzewidziane roboty i zapisuj każdą fakturę względem planu.",
    ],
    whenToUseTool:
      "Użyj Kalkulatora Budowy Domu, aby rozpisać 6 etapów inwestycji, kontrolować koszt 1 m2 powierzchni użytkowej z rezerwą procentową i wyeksportować czytelny budżet A4 PDF dla rodziny lub doradcy kredytowego.",
    faq: [
      {
        q: "Który etap budowy domu najczęściej przekracza pierwotne założenia?",
        a: "Najczęściej niedoszacowane bywają roboty ziemne (warunki gruntowe), przyłącza mediów poza działką oraz pełne wykończenie wnętrz wraz z kuchnią, łazienkami i podjazdem.",
      },
      {
        q: "Czy w kosztorysie warto liczyć cenę za 1 m2 powierzchni użytkowej czy zabudowy?",
        a: "Dla inwestora najbardziej miarodajny jest koszt przeliczony na 1 m2 powierzchni użytkowej (PUM), ponieważ łatwo porównać go z ceną gotowego domu lub mieszkania w okolicy.",
      },
    ],
    coverAltPl: "Zwinięte plany architektoniczne, próbki cegieł i przyrządy pomiarowe na placu budowy domu",
    coverAltEn: "Rolled blueprints, terracotta bricks, and site tools overlooking a sunlit house build",
    coverCaptionPl: "Budowa domu w 6 etapach - kontrola kosztów, przyłączy mediów i rezerwy budżetowej",
    coverCaptionEn: "House construction in 6 stages - utilities, per-m2 metrics, and contingency reserve",
  },
  "umowa-najmu-mieszkania-2026-kaucja-wypowiedzenie-wzor": {
    workedExample: {
      title: "Przykład praktyczny: przejrzyste rozdzielenie czynszu najmu i opłat za media",
      scenario:
        "Właściciel wynajmuje mieszkanie dwupokojowe, oczekując 2 800 zł czystego czynszu najmu. Czynsz do wspólnoty wynosi 650 zł, a zaliczki na prąd i internet ok. 250 zł.",
      steps: [
        "W umowie rozdzielamy kwoty: 2 800 zł jako czynsz najmu oraz wyraźny zapis, że opłaty administracyjne i media najemca pokrywa niezależnie według faktycznego zużycia i rachunków.",
        "Ustalamy kaucję zwrotną w wysokości 3 500 zł płatną przelewem przed wydaniem kluczy.",
        "W dniu przekazania lokalu obie strony podpisują protokół zdawczo-odbiorczy z numerami liczników i zdjęciami.",
      ],
      result:
        "Rozliczenie miesięczne jest całkowicie jasne dla obu stron, podstawa ryczałtu 8,5% dotyczy wyłącznie czynszu najmu, a ewentualne dopłaty za wodę lub ogrzewanie rozlicza się bez sporu na podstawie protokołu.",
    },
    commonMistakes: [
      "Wpisanie jednej łącznej kwoty „all-inclusive” bez rozbicia na czynsz i opłaty niezależne.",
      "Brak zapisanych przyczyn wypowiedzenia przy umowie na czas określony (bez nich umowy terminowej nie można wcześniej wypowiedzieć - art. 673 § 3 KC).",
      "Przekazanie kluczy bez protokołu liczników i listy wyposażenia.",
    ],
    checklist: [
      "Zweryfikuj tożsamość stron i wpisz adres do doręczeń oraz e-mail kontaktowy.",
      "Rozdziel czynsz najmu od czynszu administracyjnego i opłat za media.",
      "Określ dokładny termin płatności, numer rachunku, wysokość kaucji i zasady jej zwrotu.",
      "Przy umowie na czas określony wpisz konkretne, ważne powody dopuszczające wcześniejsze wypowiedzenie.",
      "Dołącz obowiązkowo protokół zdawczo-odbiorczy ze stanem liczników.",
    ],
    whenToUseTool:
      "Wygeneruj Umowę Najmu Mieszkania PDF, gdy podpisujesz standardowy najem długoterminowy i chcesz od razu dobrać pasujący Protokół Zdawczo-Odbiorczy z tabelą liczników.",
    faq: [
      {
        q: "Ile wynosi maksymalny termin na zwrot kaucji po zakończeniu najmu?",
        a: "Zgodnie z ustawą o ochronie praw lokatorów kaucja podlega zwrotowi w ciągu miesiąca od dnia opróżnienia lokalu (po ewentualnych uzasadnionych potrąceniach należności z tytułu najmu).",
      },
      {
        q: "Kiedy lepiej wybrać najem okazjonalny zamiast zwykłej umowy najmu?",
        a: "Gdy właściciel (osoba prywatna) chce wzmocnić bezpieczeństwo odzyskania lokalu po wygaśnięciu lub rozwiązaniu umowy, korzystając z notarialnego oświadczenia o poddaniu się egzekucji.",
      },
    ],
    coverAltPl: "Mosiężne klucze do mieszkania na kamiennej konsoli w jasnym wnętrzu - umowa najmu",
    coverAltEn: "Minimalist brass apartment keys on travertine console in a sunlit modern flat",
    coverCaptionPl: "Umowa najmu mieszkania - rozdział czynszu i mediów, kaucja oraz protokół kluczy",
    coverCaptionEn: "Residential lease agreement - rent vs utilities, deposit, and handover checklist",
  },
  "faktura-proforma-a-faktura-vat-kiedy-wystawic-2026": {
    workedExample: {
      title: "Przykład praktyczny: sprzedaż usługi z przedpłatą na podstawie proformy",
      scenario:
        "Firma szkoleniowa sprzedaje firmie B2B warsztat o wartości 3 000 zł netto (3 690 zł brutto) zaplanowany na kolejny miesiąc i chce pobrać 100% przedpłaty.",
      steps: [
        "Wystawia Fakturę Proforma PF/2026/04/12 na 3 690 zł brutto z terminem płatności 7 dni.",
        "Jeśli klient nie opłaci proformy i zrezygnuje - dokument wystarczy zarchiwizować, bez korekty i bez podatku VAT/PIT.",
        "Gdy przelew 3 690 zł wpłynie na konto, sprzedawca wystawia właściwą fakturę zaliczkową (lub końcową, jeśli realizacja nastąpi w tym samym miesiącu) do 15. dnia następnego miesiąca.",
      ],
      result:
        "Sprzedawca bezpiecznie pobiera płatność z góry i nie zamraża własnego podatku VAT od nieopłaconych zamówień.",
    },
    commonMistakes: [
      "Księgowanie faktury proforma w KPiR lub próba odliczenia VAT na jej podstawie.",
      "Zapominanie o wystawieniu właściwej faktury VAT po otrzymaniu zapłaty z proformy.",
      "Wysyłanie proformy do KSeF (KSeF obsługuje faktury ustrukturyzowane, a nie proformy).",
    ],
    checklist: [
      "Oznacz dokument wyraźnym tytułem „Faktura Proforma” (nigdy „Faktura VAT”).",
      "Użyj odrębnej serii numeracji (np. PF/2026/01), aby nie zaburzać numeracji faktur VAT.",
      "Podaj numer konta bankowego, termin ważności płatności i tytuł przelewu.",
      "Po wpływie środków wystaw i przekaż klientowi właściwą fakturę VAT lub zaliczkową.",
    ],
    whenToUseTool:
      "Wybierz tryb „Faktura Proforma” w Generatorze Faktur, gdy chcesz wystawić profesjonalny dokument do przedpłaty, a po otrzymaniu przelewu jednym kliknięciem zamienić go we właściwą fakturę VAT.",
    faq: [
      {
        q: "Czy klient może zaksięgować fakturę proforma w koszty firmy?",
        a: "Nie. Faktura proforma ma wyłącznie charakter informacyjny i handlowy - podstawą do księgowania kosztów i odliczenia VAT jest dopiero właściwa faktura VAT lub rachunek.",
      },
      {
        q: "Czy na fakturze proforma trzeba umieszczać stawki VAT?",
        a: "Jeśli jesteś czynnym podatnikiem VAT, wykazanie wartości netto, stawki VAT i brutto pozwala klientowi od razu poznać pełną kwotę do zapłaty oraz przyszłe odliczenie.",
      },
    ],
    coverAltPl: "Uporządkowane biurko z dokumentami sprzedaży - porównanie faktury proforma i faktury VAT",
    coverAltEn: "Clean architectural business desk prepared for proforma and VAT invoice workflow",
    coverCaptionPl: "Faktura Proforma a Faktura VAT - obieg przedpłat bez zbędnych korekt",
    coverCaptionEn: "Proforma vs VAT Invoice - safe advance billing without unnecessary credit notes",
  },
  "wezwanie-do-zaplaty-wzor-pdf-odsetki-termin-2026": {
    workedExample: {
      title: "Przykład praktyczny: eskalacja przeterminowanej faktury B2B krok po kroku",
      scenario:
        "Faktura FV/2026/02/18 na kwotę 8 610 zł brutto z terminem 14 dni pozostaje nieopłacona 10 dni po terminie mimo dwóch uprzejmych przypomnień mailowych.",
      steps: [
        "Wierzyciel przygotowuje formalne przedsądowe wezwanie do zapłaty z numerem faktury, pierwotnym terminem, kwotą główną oraz informacją o odsetkach ustawowych za opóźnienie w transakcjach handlowych.",
        "Wyznacza krótki, konkretny termin 7 dni od doręczenia oraz podaje pełny 26-cyfrowy numer rachunku bankowego.",
        "Wysyła pismo listem poleconym za potwierdzeniem odbioru (ZPO) oraz tego samego dnia w załączniku PDF na adres e-mail zarządu/księgowości dłużnika.",
      ],
      result:
        "W większości przypadków formalny dokument uruchamia szybką płatność, a jeśli sprawa trafi do sądu (np. EPU), wierzyciel ma spełniony wymóg próby polubownego rozwiązania sporu z art. 187 KPC.",
    },
    commonMistakes: [
      "Brak konkretnego numeru faktury, daty wymagalności lub aktualnego numeru konta do spłaty.",
      "Wyznaczanie zbyt długiego albo nieprecyzyjnego terminu („niezwłocznie”) zamiast jasnych 3-7 dni.",
      "Wysyłka wyłącznie zwykłym listem bez potwierdzenia nadania i odbioru (brak dowodu doręczenia w sądzie).",
    ],
    checklist: [
      "Sprawdź wyciąg bankowy, aby upewnić się, że przelew nie wpłynął pod innym tytułem.",
      "Wpisz dokładne dane stron (w tym NIP), numer faktury/umowy, kwotę główną i pierwotny termin zapłaty.",
      "Wskaż nowy ostateczny termin zapłaty (np. 7 dni) oraz właściwy numer rachunku NRB.",
      "Zachowaj potwierdzenie wysłania ZPO oraz kopię pisma PDF w dokumentacji sprawy.",
    ],
    whenToUseTool:
      "Skorzystaj z generatora Wezwania do Zapłaty PDF, gdy polubowne przypomnienia nie przyniosły efektu i potrzebujesz formalnego pisma A4 gotowego do wysyłki pocztą oraz e-mailem.",
    faq: [
      {
        q: "Czy muszę wysłać wezwanie przed złożeniem pozwu w sądzie lub EPU?",
        a: "Tak - zgodnie z art. 187 § 1 pkt 3 KPC pozew powinien zawierać informację o próbie polubownego rozwiązania sporu, a wysłane przedsądowe wezwanie do zapłaty jest najprostszym i najbardziej przekonującym dowodem.",
      },
      {
        q: "Czy rekompensata 40/70/100 EUR przysługuje także przy fakturze dla konsumenta?",
        a: "Nie. Zryczałtowana rekompensata za koszty odzyskiwania należności dotyczy wyłącznie transakcji handlowych między przedsiębiorcami (B2B) na gruncie ustawy o przeciwdziałaniu nadmiernym opóźnieniom.",
      },
    ],
    coverAltPl: "Minimalistyczne stanowisko finansowe B2B przygotowane do sporządzenia wezwania do zapłaty",
    coverAltEn: "Minimalist executive B2B desk for payment demand and receivables control",
    coverCaptionPl: "Przedsądowe wezwanie do zapłaty - formalny druk A4, termin 7 dni i odsetki B2B",
    coverCaptionEn: "Pre-litigation payment demand - formal A4 notice, deadline, and statutory interest",
  },
  "spalanie-auta-i-kilometrowka-2026-jak-liczyc-koszt-trasy": {
    workedExample: {
      title: "Przykład praktyczny: porównanie kosztu trasy 450 km dla diesla, LPG i elektryka",
      scenario:
        "Kierowca planuje podróż służbową o długości 450 km w jedną stronę i chce porównać realny koszt energii/paliwa przed wyjazdem.",
      steps: [
        "Diesel (6,2 l/100 km przy cenie 6,40 zł/l): 4,5 x 6,2 x 6,40 = 178,56 zł (39,68 zł/100 km).",
        "LPG (9,5 l/100 km przy cenie 3,10 zł/l + ok. 1 l benzyny na rozruch): ok. 139 zł (ok. 30,90 zł/100 km).",
        "Auto elektryczne (19 kWh/100 km na trasie ekspresowej): ładowanie domowe (1,10 zł/kWh) to ok. 94 zł, a szybka ładowarka DC (2,70 zł/kWh) to ok. 231 zł.",
      ],
      result:
        "Zestawienie pokazuje, że koszt jazdy elektrykiem silnie zależy od miejsca ładowania, a rzeczywisty pomiar „pod korek” w dzienniku tankowań eliminuje przekłamania komputera pokładowego.",
    },
    commonMistakes: [
      "Ufanienie wyłącznie wskazaniom komputera pokładowego bez okresowej weryfikacji tankowaniem do pełna.",
      "Pomijanie opłat autostradowych, parkingów i strat ładowania AC/DC (ok. 8-12%) przy planowaniu kosztu trasy EV.",
      "Brak regularnego zapisu stanu licznika, co utrudnia wykrycie rosnącego spalania spowodowanego usterką.",
    ],
    checklist: [
      "Zatankuj do pierwszego odbicia pistoletu i zapisz aktualny stan licznika (lub wyzeruj licznik dzienny).",
      "Przy kolejnym tankowaniu do pełna wpisz litry/kWh, cenę i dystans do Dziennika Tankowań.",
      "Dla tras służbowych dolicz opłaty drogowe i porównaj wynik z miesięcznym budżetem floty.",
      "Na koniec miesiąca wyeksportuj zbiorczy raport kosztów paliwa do PDF.",
    ],
    whenToUseTool:
      "Otwórz Kalkulator Spalania i Dziennik Tankowań, aby zapisać historię tankowań benzyny, diesla, LPG lub ładowań EV lokalnie w przeglądarce i pobrać miesięczny raport PDF kosztów 100 km.",
    faq: [
      {
        q: "Dlaczego spalanie z dystrybutora różni się od wyniku na desce rozdzielczej?",
        a: "Komputer pokładowy szacuje zużycie na podstawie czasu wtrysku paliwa i często zaniża wynik o 0,3-0,8 l/100 km. Najdokładniejsza jest średnia z 3-5 pełnych tankowań.",
      },
      {
        q: "Jak liczyć zużycie energii w samochodzie elektrycznym z uwzględnieniem strat ładowania?",
        a: "Podziel liczbę kWh pobranych z wallboxa lub ładowarki (z rachunku/aplikacji) przez przejechane kilometry i pomnóż przez 100 - uzyskasz realny koszt z gniazdka.",
      },
    ],
    coverAltPl: "Nowoczesny samochód w trasie przy górskiej autostradzie o zachodzie słońca - kalkulacja spalania",
    coverAltEn: "Dark graphite touring car overlooking a scenic European highway at golden hour",
    coverCaptionPl: "Spalanie L/100 km i kWh/100 km - realny koszt trasy i miesięczny dziennik tankowań",
    coverCaptionEn: "Fuel and EV consumption - real route cost and monthly refuel logbook",
  },
  "leasing-czy-kredyt-na-firme-2026-koszty-vat-pit": {
    workedExample: {
      title: "Przykład praktyczny: porównanie przepływu gotówki przy leasingu i kredycie (użytek mieszany 50% VAT)",
      scenario:
        "Przedsiębiorca na podatku liniowym rozważa finansowanie samochodu osobowego o wartości 120 000 zł netto (147 600 zł brutto) w użytku mieszanym (50% VAT).",
      steps: [
        "Wartość pojazdu wraz z nieodliczoną połową VAT wynosi 120 000 + 13 800 = 133 800 zł (poniżej limitu dla auta spalinowego, więc 100% mieści się w proporcji kosztowej).",
        "W leasingu operacyjnym opłata wstępna (np. 15%) i pełne raty kapitałowo-odsetkowe trafiają bezpośrednio w koszty bieżące w okresie 3-4 lat, szybciej obniżając podatek.",
        "W kredycie samochód amortyzuje się standardowo przez 5 lat (20% rocznie), a w koszty bieżące trafiają odpisy amortyzacyjne i sama część odsetkowa raty.",
      ],
      result:
        "Leasing operacyjny daje szybszą tarczę podatkową i mniejsze obciążenie BIK, natomiast kredyt bywa korzystniejszy, gdy firma chce od razu posiadać auto w majątku lub planuje bardzo długą eksploatację.",
    },
    commonMistakes: [
      "Porównywanie samej wysokości raty bez doliczenia wykupu końcowego, ubezpieczenia GAP/AC i tabel opłat dodatkowych.",
      "Zapominanie, że na ryczałcie od przychodów ewidencjonowanych koszty PIT z leasingu nie obniżają podatku dochodowego (zostaje korzyść z odliczenia VAT).",
      "Odliczanie 100% VAT bez spełnienia rygorystycznych warunków (zgłoszenie VAT-26, regulamin i szczegółowa kilometrówka).",
    ],
    checklist: [
      "Sprawdź swoją formę opodatkowania (skala/liniowy vs ryczałt) przed wyborem finansowania.",
      "Porównaj sumę wszystkich opłat (wpłata wstępna + raty + wykup + ubezpieczenie + opłaty manipulacyjne).",
      "Zweryfikuj aktualny ustawowy limit wartości pojazdu dla napędu spalinowego, hybrydowego lub elektrycznego.",
      "Skonsultuj wariant wykupu (prywatny vs firmowy) z księgowym przed podpisaniem umowy.",
    ],
    whenToUseTool:
      "Użyj Kalkulatora Marży i VAT do przeliczenia rat netto/brutto i sprawdzenia, jaką sprzedaż musi wygenerować firma na pokrycie raty, a w Kalkulatorze Spalania porównaj bieżące koszty eksploatacji.",
    faq: [
      {
        q: "Czy przedsiębiorca na ryczałcie może odliczać VAT z rat leasingowych?",
        a: "Tak - ryczałt dotyczy podatku dochodowego (PIT). Jeśli przedsiębiorca na ryczałcie jest jednocześnie czynnym podatnikiem VAT, przysługuje mu prawo do odliczenia 50% (lub 100% przy spełnieniu warunków) podatku VAT z faktur leasingowych.",
      },
      {
        q: "Czy opłata wstępna w leasingu operacyjnym trafia w koszty jednorazowo?",
        a: "Co do zasady wstępna opłata leasingowa (czynsz inicjalny) w ramach ustawowego limitu stanowi koszt podatkowy jednorazowo w dacie poniesienia, co jest jedną z głównych zalet leasingu.",
      },
    ],
    coverAltPl: "Nowoczesny samochód firmowy na trasie - porównanie leasingu operacyjnego i kredytu",
    coverAltEn: "Modern dark graphite company touring vehicle on a European mountain overlook",
    coverCaptionPl: "Leasing operacyjny vs kredyt - wpływ na VAT, koszty podatkowe i zdolność kredytową",
    coverCaptionEn: "Operational leasing vs business loan - VAT deduction, tax shield, and cashflow",
  },
  "wypowiedzenie-umowy-o-prace-2026-okresy-wzor-pdf": {
    workedExample: {
      title: "Przykład praktyczny: kiedy dokładnie kończy się 1-miesięczny okres wypowiedzenia?",
      scenario:
        "Pracownik zatrudniony u pracodawcy od 14 miesięcy (czyli staż między 6 miesięcy a 3 lata -> 1 miesiąc wypowiedzenia) wręcza pisemne wypowiedzenie w dniu 12 maja.",
      steps: [
        "Miesięczny okres wypowiedzenia zaczyna biec od pierwszego dnia kolejnego pełnego miesiąca kalendarzowego, czyli od 1 czerwca.",
        "Kończy się zawsze w ostatnim dniu miesiąca kalendarzowego - w tym przypadku 30 czerwca.",
        "Gdyby pracownik złożył wypowiedzenie dopiero 2 czerwca, umowa rozwiązałaby się dopiero 31 lipca.",
      ],
      result:
        "Złożenie dokumentu nawet ostatniego dnia roboczego maja skraca realny czas oczekiwania na zmianę pracy o cały miesiąc.",
    },
    commonMistakes: [
      "Liczenie 30 dni kalendarzowych od daty wręczenia pisma zamiast pełnych miesięcy kończących się ostatniego dnia miesiąca.",
      "Brak potwierdzenia odbioru (daty i podpisu kadrowej/przełożonego) na drugim egzemplarzu pisma.",
      "Mylenie jednostronnego wypowiedzenia z porozumieniem stron (porozumienie wymaga zgody obu stron i pozwala ustalić dowolną datę zakończenia).",
    ],
    checklist: [
      "Sprawdź łączny staż u tego pracodawcy (wliczając wcześniejsze umowy) i wyznacz właściwy okres wypowiedzenia.",
      "Zdecyduj, czy składasz jednostronne wypowiedzenie, czy proponujesz porozumienie stron.",
      "Wydrukuj dokument w dwóch jednobrzmiących egzemplarzach.",
      "Uzyskaj datę wpływu i czytelny podpis odbiorcy na swoim egzemplarzu.",
      "Ustal z działem kadr wykorzystanie zaległego urlopu lub wypłatę ekwiwalentu oraz wydanie świadectwa pracy.",
    ],
    whenToUseTool:
      "Skorzystaj z generatora Wypowiedzenia Umowy o Pracę PDF, aby przygotować czysty, zgodny z Kodeksem pracy druk A4 z gotowym miejscem na potwierdzenie odbioru przez pracodawcę.",
    faq: [
      {
        q: "Czy muszę podawać powód odejścia, składając wypowiedzenie jako pracownik?",
        a: "Nie. Pracownik nie ma obowiązku uzasadniać wypowiedzenia umowy o pracę (obowiązek podania przyczyny dotyczy pracodawcy wypowiadającego umowę na czas nieokreślony i określony).",
      },
      {
        q: "Czy pracodawca może wysłać mnie na przymusowy urlop w okresie wypowiedzenia?",
        a: "Tak - zgodnie z art. 167(1) Kodeksu pracy w okresie wypowiedzenia pracownik jest obowiązany wykorzystać przysługujący mu urlop, jeżeli pracodawca mu go udzieli.",
      },
    ],
    coverAltPl: "Skórzana teczka dokumentowa, czyste arkusze papieru i pióro wieczne - wypowiedzenie umowy",
    coverAltEn: "Leather portfolio, thick cream cotton sheets, and black fountain pen on travertine desk",
    coverCaptionPl: "Wypowiedzenie umowy o pracę - okresy ustawowe art. 36 KP i potwierdzenie odbioru",
    coverCaptionEn: "Employment termination notice - statutory periods and signed receipt copy",
  },
  "umowa-zlecenie-a-umowa-o-dzielo-2026-zus-podatki-wzor": {
    workedExample: {
      title: "Przykład praktyczny: dobór właściwej umowy do konkretnego zadania",
      scenario:
        "Firma potrzebuje dwóch współpracowników: pierwsza osoba będzie przez 3 miesiące obsługiwać skrzynkę e-mail klientów, a druga zaprojektuje i dostarczy kompletną księgę znaku (logo + pliki wektorowe).",
      steps: [
        "Obsługa korespondencji to powtarzalne, staranne wykonywanie czynności bez jednego materialnego dzieła -> właściwa jest Umowa Zlecenie (ze stawką godzinową co najmniej na poziomie ustawowego minimum).",
        "Stworzenie księgi znaku ma jednoznaczny, sprawdzalny rezultat końcowy (możliwy do przetestowania pod kątem wad) -> właściwa jest Umowa o Dzieło (z obowiązkiem zgłoszenia formularza RUD do ZUS w ciągu 7 dni).",
        "W umowie o dzieło z twórcą strony dodatkowo opisują przeniesienie autorskich praw majątkowych i pola eksploatacji.",
      ],
      result:
        "Każda współpraca jest przypisana do właściwego typu umowy cywilnoprawnej, co minimalizuje ryzyko przekwalifikowania podczas kontroli ZUS.",
    },
    commonMistakes: [
      "Podpisywanie umowy o dzieło na stałe czynności usługowe (sprzątanie, recepcja, ochrona, obsługa bieżąca).",
      "Zapominanie o zgłoszeniu zawartej umowy o dzieło do ZUS na formularzu RUD w ciągu 7 dni.",
      "Brak ewidencji godzin przy umowie zlecenie, wymaganej do potwierdzenia minimalnej stawki godzinowej.",
    ],
    checklist: [
      "Oceń, czy przedmiotem jest staranne działanie (zlecenie), czy konkretny rezultat (dzieło).",
      "Przy umowie zlecenie sprawdź status zleceniobiorcy (uczeń/student do 26 lat, inny etat z minimalnym wynagrodzeniem).",
      "Wpisz precyzyjny zakres, termin, wynagrodzenie cyfrowo i słownie oraz sposób odbioru prac.",
      "Przy umowie o dzieło wyślij zgłoszenie RUD do ZUS w ciągu 7 dni i dodaj klauzulę praw autorskich, jeśli powstaje utwór.",
    ],
    whenToUseTool:
      "Otwórz generator Umowy Zlecenie / o Dzieło PDF, gdy potrzebujesz gotowego wzoru A4 z automatyczną kwotą słownie, a w Kalkulatorze Wynagrodzeń sprawdź kwotę „na rękę” oraz całkowity koszt zleceniodawcy.",
    faq: [
      {
        q: "Czy student do 26. roku życia płaci ZUS i PIT na umowie zlecenie?",
        a: "Co do zasady uczniowie i studenci do ukończenia 26. roku życia nie podlegają ubezpieczeniom ZUS z tytułu umowy zlecenia, a w ramach ulgi dla młodych (do ustawowego limitu przychodu) nie płacą również zaliczki na PIT.",
      },
      {
        q: "Czy każdą umowę o dzieło trzeba zgłaszać na formularzu ZUS RUD?",
        a: "Zgłoszeniu podlegają umowy o dzieło zawierane z osobami, z którymi zamawiający nie pozostaje w stosunku pracy (i jeśli dzieło nie jest wykonywane na rzecz własnego pracodawcy). Termin wynosi 7 dni od zawarcia umowy.",
      },
    ],
    coverAltPl: "Teczka z umową cywilnoprawną i piórem wiecznym na kamiennym blacie - zlecenie a dzieło",
    coverAltEn: "Editorial still-life of civil contract sheets, leather folio, and matte black pen",
    coverCaptionPl: "Umowa zlecenie a umowa o dzieło - kryterium rezultatu, ZUS RUD i stawka godzinowa",
    coverCaptionEn: "Mandate vs specific-task contract - deliverables, ZUS RUD, and payroll impact",
  },
  "najem-okazjonalny-2026-jak-zrobic-koszt-notariusza-pakiet": {
    workedExample: {
      title: "Przykład praktyczny: prawidłowa kolejność kroków przy najmie okazjonalnym",
      scenario:
        "Prywatny właściciel mieszkania podpisuje roczną umowę najmu okazjonalnego z najemcą, który jako lokal zastępczy wskazuje dom swoich rodziców.",
      steps: [
        "Krok 1: Strony podpisują umowę najmu okazjonalnego na czas oznaczony (maksymalnie do 10 lat).",
        "Krok 2: Najemca przygotowuje wskazanie lokalu zastępczego oraz oświadczenie rodziców (właścicieli lokalu zastępczego) o zgodzie na zamieszkanie.",
        "Krok 3: Z podpisaną umową najemca udaje się do notariusza, aby złożyć akt poddania się egzekucji z art. 777 KPC (ustawowo ograniczona taksa).",
        "Krok 4: Właściciel przekazuje klucze (z protokołem liczników) i w ciągu 14 dni od rozpoczęcia najmu zgłasza umowę do swojego Urzędu Skarbowego.",
      ],
      result:
        "Umowa posiada wszystkie ustawowe załączniki i zgłoszenie w US, dzięki czemu zachowuje pełną ochronę przewidzianą w art. 19a-19e u.o.p.l.",
    },
    commonMistakes: [
      "Przekroczenie 14-dniowego terminu na zgłoszenie umowy do Urzędu Skarbowego (skutkuje utratą trybu okazjonalnego).",
      "Próba podpisania najmu okazjonalnego przez firmę/spółkę zajmującą się wynajmem (dla firm istnieje najem instytucjonalny).",
      "Przekazanie kluczy przed dostarczeniem przez najemcę notarialnego aktu poddania się egzekucji.",
    ],
    checklist: [
      "Upewnij się, że wynajmujesz jako osoba fizyczna nieprowadząca działalności w zakresie wynajmu lokali.",
      "Skompletuj wszystkie 3 obowiązkowe załączniki (akt notarialny, wskazanie lokalu zastępczego, zgoda właściciela lokalu zastępczego).",
      "Przekaż klucze dopiero po odebraniu kompletu podpisanych dokumentów i protokołu liczników.",
      "Zgłoś zawarcie umowy najmu okazjonalnego do naczelnika US w nieprzekraczalnym terminie 14 dni od rozpoczęcia najmu.",
    ],
    whenToUseTool:
      "Wygeneruj kompletny Pakiet Najmu Okazjonalnego PDF, aby przygotować spójną umowę wraz ze wzorem wskazania lokalu zastępczego i zgody jego właściciela jeszcze przed wizytą u notariusza.",
    faq: [
      {
        q: "Kto zwykle płaci za oświadczenie u notariusza w najmie okazjonalnym?",
        a: "Przepisy tego nie narzucają - w praktyce rynkowej koszty notariusza ponosi najemca albo strony dzielą je po połowie (warto zapisać to w umowie).",
      },
      {
        q: "Czy najemca może zażądać potwierdzenia zgłoszenia umowy do Urzędu Skarbowego?",
        a: "Tak - zgodnie z art. 19b ust. 2 ustawy wynajmujący ma obowiązek przedstawić najemcy potwierdzenie zgłoszenia umowy w US na jego żądanie.",
      },
    ],
    coverAltPl: "Mosiężne klucze z brelokiem, skórzana teczka i dokumenty do pakietu najmu okazjonalnego",
    coverAltEn: "Brass keys with leather fob, espresso leather folder, and cotton paper sheets",
    coverCaptionPl: "Najem okazjonalny krok po kroku - 3 załączniki, akt notarialny i zgłoszenie do US",
    coverCaptionEn: "Occasional lease step by step - 3 attachments, notary deed, and 14-day tax filing",
  },
  "jak-napisac-reklamacje-towaru-rekojmia-2026-wzor-pdf": {
    workedExample: {
      title: "Przykład praktyczny: reklamacja wadliwego ekspresu do kawy po 8 miesiącach użytkowania",
      scenario:
        "Konsument kupił ekspres za 2 400 zł w sklepie internetowym. Po 8 miesiącach przestał działać spieniacz i zaparzacz; sklep odsyła klienta do serwisu producenta na gwarancję.",
      steps: [
        "Konsument składa reklamację bezpośrednio do sprzedawcy z tytułu niezgodności towaru z umową (rozdział 5a ustawy o prawach konsumenta), załączając potwierdzenie przelewu.",
        "Jasno opisuje wadę, datę jej zauważenia i wskazuje żądanie pierwszego kroku: bezpłatną naprawę lub wymianę na nowy egzemplarz.",
        "Wysyła pismo PDF e-mailem (z potwierdzeniem dostarczenia) i odlicza 14 dni kalendarzowych na odpowiedź sprzedawcy.",
      ],
      result:
        "Sprzedawca nie może zrzucić odpowiedzialności na producenta - musi rozpatrzyć reklamację w 14 dni i pokryć koszty odesłania wadliwego sprzętu.",
    },
    commonMistakes: [
      "Zgłaszanie reklamacji z mniej korzystnej gwarancji producenta zamiast z ustawowej niezgodności towaru z umową u sprzedawcy.",
      "Brak konkretnego żądania (naprawa / wymiana / obniżenie ceny / zwrot) - samo opisanie wady nie uruchamia skutku 14 dni.",
      "Rezygnacja z reklamacji z powodu zagubienia papierowego paragonu mimo posiadania potwierdzenia z banku lub maila z zamówienia.",
    ],
    checklist: [
      "Wskaż jasno podstawę: niezgodność towaru z umową (konsument) albo rękojmia KC (przedsiębiorca).",
      "Opisz precyzyjnie wadę, datę zakupu, datę wykrycia wady i dołącz dowód zakupu (przelew, faktura, potwierdzenie kartą).",
      "Sformułuj jednoznaczne żądanie (np. naprawa lub wymiana w rozsądnym czasie).",
      "Zapisz datę złożenia reklamacji i pilnuj 14-dniowego terminu na odpowiedź sprzedawcy.",
    ],
    whenToUseTool:
      "Użyj generatora Reklamacji Towaru PDF, aby przygotować konkretne, formalne pismo A4 z powołaniem na właściwe przepisy i jednoznacznym żądaniem dla sprzedawcy.",
    faq: [
      {
        q: "Czy sprzedawca może odmówić przyjęcia reklamacji, bo wyrzuciłem oryginalne pudełko?",
        a: "Nie. Do złożenia reklamacji z tytułu niezgodności towaru z umową oryginalne opakowanie nie jest wymagane - towar należy jedynie bezpiecznie zabezpieczyć na czas transportu.",
      },
      {
        q: "Czy termin 14 dni na odpowiedź dotyczy dni roboczych czy kalendarzowych?",
        a: "Zgodnie z art. 7a ustawy o prawach konsumenta sprzedawca ma 14 dni kalendarzowych od dnia otrzymania reklamacji na udzielenie odpowiedzi.",
      },
    ],
    coverAltPl: "Pismo reklamacyjne z piórem na kamiennym biurku - prawa konsumenta i termin 14 dni",
    coverAltEn: "Clean cream complaint document sheets with leather folio and pen on travertine table",
    coverCaptionPl: "Reklamacja towaru - 2 lata ochrony konsumenckiej i zasada 14 dni na odpowiedź",
    coverCaptionEn: "Consumer product complaint - 2-year statutory protection and 14-day rule",
  },
  "faktura-korygujaca-2026-kiedy-wystawic-ksef-wzor": {
    workedExample: {
      title: "Przykład praktyczny: korekta in minus po udzieleniu rabatu 500 zł netto",
      scenario:
        "Firma wystawiła fakturę FV/2026/05/09 na 5 000 zł netto (1 150 zł VAT, 6 150 zł brutto). Po reklamacji jakościowej strony uzgodniły rabat 500 zł netto.",
      steps: [
        "W fakturze korygującej FK/2026/05/01 przywołujemy numer i datę faktury pierwotnej oraz przyczynę: „Udzielenie rabatu potransakcyjnego zgodnie z ustaleniami stron”.",
        "Wykazujemy stan przed korektą (5 000 zł netto), stan po korekcie (4 500 zł netto) oraz różnicę: -500,00 zł netto, -115,00 zł VAT, -615,00 zł brutto.",
        "W szkicu KSeF FA(3) ustawiamy RodzajFaktury = KOR i uzupełniamy węzeł DaneFaKorygowanej.",
      ],
      result:
        "Dokument jednoznacznie prezentuje kwotę do zwrotu (615 zł brutto) i daje obu działom księgowości kompletne rozbicie różnic VAT.",
    },
    commonMistakes: [
      "Wystawienie korekty bez wskazania dokładnego numeru i daty faktury pierwotnej.",
      "Znakowanie różnicy z odwrotnym znakiem (+ zamiast - przy obniżce ceny).",
      "Próba poprawiania kwoty lub stawki VAT notą korygującą (zmiany kwotowe zawsze wymagają faktury korygującej sprzedawcy).",
    ],
    checklist: [
      "Sprawdź numer, datę wystawienia i (jeśli dotyczy) numer KSeF faktury pierwotnej.",
      "Wpisz jasną przyczynę korekty (np. rabat, zwrot towaru, pomyłka rachunkowa).",
      "Zweryfikuj pozycje „przed korektą”, „po korekcie” oraz znak różnicy (po minus przed).",
      "Zachowaj dokumentację uzgodnienia warunków obniżki przy korekcie in minus.",
    ],
    whenToUseTool:
      "Otwórz Generator Faktur VAT w trybie Faktury Korygującej (KOR), aby automatycznie wyliczyć różnice netto/VAT/brutto przed i po korekcie oraz wyeksportować czysty plik PDF i szkic FA(3) XML.",
    faq: [
      {
        q: "Czy przy pomyłce w cenie mogę po prostu poprawić starą fakturę i wysłać ją ponownie pod tym samym numerem?",
        a: "Jeśli faktura została już wprowadzona do obiegu prawnego (wysłana klientowi lub do KSeF), nie wolno jej cicho podmieniać - jedyną poprawną ścieżką jest wystawienie faktury korygującej.",
      },
      {
        q: "Czy w KSeF FA(3) funkcjonuje jeszcze nota korygująca wystawiana przez nabywcę?",
        a: "W docelowym systemie KSeF noty korygujące nie są obsługiwane w ramach struktury FA(3) - nawet drobne pomyłki koryguje sprzedawca fakturą korygującą.",
      },
    ],
    coverAltPl: "Biurko księgowe do weryfikacji faktury korygującej art. 106j i struktury KSeF KOR",
    coverAltEn: "Accounting workspace prepared for Art. 106j credit notes and KSeF KOR structure",
    coverCaptionPl: "Faktura korygująca (KOR) - różnice in minus / in plus i wymagane pola art. 106j",
    coverCaptionEn: "Correction invoice (KOR) - before/after diff and mandatory Art. 106j elements",
  },
  "faktura-zaliczkowa-i-koncowa-2026-rozliczenie-vat": {
    workedExample: {
      title: "Przykład praktyczny: zaliczka 30% w maju i faktura końcowa w czerwcu",
      scenario:
        "Zamówienie na wykonanie zabudowy stolarskiej opiewa na 24 600 zł brutto (23% VAT). Klient wpłaca 30% zaliczki, czyli 7 380 zł brutto, w dniu 10 maja; montaż kończy się 18 czerwca.",
      steps: [
        "Wyliczamy VAT od zaliczki metodą „w stu”: 7 380 x 23 / 123 = 1 380,00 zł VAT oraz 6 000,00 zł netto.",
        "Do 15 czerwca wystawiamy fakturę zaliczkową (ZAL) na 7 380 zł brutto z opisem całego zamówienia na 24 600 zł brutto.",
        "Po zakończeniu montażu 18 czerwca wystawiamy fakturę końcową (ROZ) na pozostałą różnicę: 14 000,00 zł netto + 3 220,00 zł VAT = 17 220,00 zł brutto, podając numer wcześniejszej faktury zaliczkowej.",
      ],
      result:
        "Suma obu faktur wynosi dokładnie 24 600 zł brutto, VAT jest odprowadzony w odpowiednich okresach rozliczeniowych, a klient ma czytelny bilans wpłat.",
    },
    commonMistakes: [
      "Doliczanie 23% VAT „od góry” do otrzymanej zaliczki zamiast liczenia metodą „w stu” (kwota wpłacona przez klienta jest kwotą brutto).",
      "Wystawienie faktury końcowej na pełną kwotę bez odjęcia wcześniej zafakturowanej zaliczki (podwójne opodatkowanie).",
      "Pominięcie wykazu numerów wcześniejszych faktur zaliczkowych na fakturze końcowej.",
    ],
    checklist: [
      "Sprawdź, czy otrzymanie zaliczki i wykonanie usługi przypadają w tym samym miesiącu (jeśli tak - wystarczy jedna faktura końcowa).",
      "Oblicz VAT od zaliczki metodą „w stu” i wskaż całkowitą wartość zamówienia oraz numer umowy.",
      "Dopilnuj terminu wystawienia faktury zaliczkowej (do 15. dnia następnego miesiąca).",
      "Na fakturze końcowej odejmij wszystkie wcześniejsze zaliczki i wymień ich numery.",
    ],
    whenToUseTool:
      "Wybierz tryb Faktury Zaliczkowej (art. 106f) w Generatorze Faktur VAT, aby automatycznie przeliczyć VAT metodą „w stu”, wykazać wartość całego zamówienia i wyeksportować PDF oraz szkic XML.",
    faq: [
      {
        q: "Czy muszę wystawić fakturę końcową, jeśli klient wpłacił 100% wartości zamówienia jako zaliczkę?",
        a: "Nie. Jeżeli faktura (lub kilka faktur) zaliczkowa pokryła 100% ceny brutto całego zamówienia, nie wystawia się już zerowej faktury końcowej.",
      },
      {
        q: "Co jeśli zaliczka wpłynęła 5 maja, a usługę wykonałem 20 maja?",
        a: "Gdy zaliczka i zakończenie dostawy lub usługi mieszczą się w tym samym miesiącu rozliczeniowym, przepisy pozwalają wystawić od razu jedną fakturę końcową (z datą otrzymania zaliczki).",
      },
    ],
    coverAltPl: "Dokumenty rozliczeniowe faktury zaliczkowej i końcowej na uporządkowanym biurku",
    coverAltEn: "Invoicing workspace set up for advance payment and final settlement invoices",
    coverCaptionPl: "Faktura zaliczkowa i końcowa - VAT metodą „w stu” i termin 15. dnia miesiąca",
    coverCaptionEn: "Advance and final VAT invoices - inclusive VAT math and 15th-day deadline",
  },
  "zadatek-a-zaliczka-2026-roznice-pokwitowanie-kw": {
    workedExample: {
      title: "Przykład praktyczny: rezerwacja używanego auta z wpłatą 3 000 zł gotówką",
      scenario:
        "Kupujący ogląda auto za 55 000 zł, chce je zarezerwować na 4 dni do czasu wykonania przelewu i wręcza sprzedającemu 3 000 zł.",
      steps: [
        "Wariant A (ZADATEK - art. 394 KC): jeśli kupujący bez powodu wycofa się z zakupu, sprzedający zachowuje 3 000 zł. Jeśli sprzedający sprzeda auto komuś innemu, musi oddać kupującemu 6 000 zł (podwójną kwotę).",
        "Wariant B (ZALICZKA): niezależnie od tego, która strona zrezygnuje, sprzedający zwraca dokładnie 3 000 zł (bez sankcji przepadku lub podwójnego zwrotu).",
        "Na pokwitowaniu KW obie strony wpisują PESEL, VIN pojazdu, ustaloną cenę całkowitą, pozostałe 52 000 zł do zapłaty i termin finalizacji.",
      ],
      result:
        "Jednoznaczny zapis na pokwitowaniu eliminuje późniejsze spory o to, na jakich zasadach wpłacono gotówkę.",
    },
    commonMistakes: [
      "Wpisywanie na pokwitowaniu niejasnego słowa „przedpłata” lub „rezerwacja” bez wskazania, czy to zadatek czy zaliczka.",
      "Brak oznaczenia terminu zawarcia umowy docelowej oraz identyfikatora przedmiotu transakcji (np. VIN lub adresu lokalu).",
      "Wpłacanie gotówki bez pisemnego pokwitowania podpisanego przez odbierającego.",
    ],
    checklist: [
      "Zdecyduj świadomie, czy chcesz skutków zadatku (art. 394 KC), czy zwrotnej zaliczki.",
      "Wpisz pełne dane obu stron (imię, nazwisko, adres, PESEL/NIP) oraz dokładną datę.",
      "Podaj kwotę wpłaconą cyfrowo i słownie oraz kwotę pozostałą do zapłaty.",
      "Opisz jednoznacznie przedmiot umowy (VIN auta, adres nieruchomości lub numer oferty) i termin finalizacji.",
    ],
    whenToUseTool:
      "Wygeneruj Pokwitowanie Zadatku lub Zaliczki (KW) PDF przed wręczeniem gotówki - druk automatycznie przeliczy kwotę na słowa i doda jednoznaczną klauzulę art. 394 KC (dla zadatku) lub zasadę zwrotu (dla zaliczki).",
    faq: [
      {
        q: "Co się dzieje z zadatkiem, jeśli strony rozwiążą umowę za obopólną zgodą?",
        a: "Zgodnie z art. 394 § 3 Kodeksu cywilnego w razie rozwiązania umowy za zgodą obu stron albo niewykonania umowy z przyczyn niezawinionych przez żadną ze stron, zadatek podlega zwrotowi w kwocie nominalnej (bez podwajania).",
      },
      {
        q: "Czy zadatek można wpłacić przelewem zamiast gotówką?",
        a: "Tak - w tytule przelewu warto dokładnie wpisać „Zadatek na poczet zakupu [przedmiot/VIN] zgodnie z umową z dnia...” i dodatkowo posiadać podpisane porozumienie lub pokwitowanie.",
      },
    ],
    coverAltPl: "Biurko finansowe z notatnikiem i przyborami do przygotowania pokwitowania KW",
    coverAltEn: "Executive desk workspace for preparing earnest money and advance cash receipts",
    coverCaptionPl: "Zadatek (art. 394 KC) a zaliczka - skutki prawne i bezpieczne pokwitowanie KW",
    coverCaptionEn: "Earnest money vs advance payment - Art. 394 Civil Code and cash receipt",
  },
  "pelnomocnictwo-wydzial-komunikacji-poczta-2026-oplata-17-zl": {
    workedExample: {
      title: "Przykład praktyczny: rejestracja samochodu przez brata bez opłaty 17 zł",
      scenario:
        "Właściciel kupił samochód, ale wyjeżdża służbowo i prosi swojego brata o złożenie wniosku o rejestrację oraz odbiór miękkiego dowodu rejestracyjnego w Wydziale Komunikacji.",
      steps: [
        "Właściciel wypełnia pełnomocnictwo szczegółowe, podając swoje dane i dane brata (PESEL, nr dowodu), stopień pokrewieństwa („brat - zwolnienie z opłaty skarbowej”) oraz markę, model i pełny 17-znakowy VIN.",
        "Podpisuje oryginał i przekazuje bratu wraz z umową zakupu, starym dowodem rejestracyjnym, tablicami oraz potwierdzeniem OC.",
        "Urząd przyjmuje wniosek bez opłaty skarbowej 17 zł, ponieważ rodzeństwo należy do grupy zerowej zwolnionej ustawowo.",
      ],
      result:
        "Sprawa zostaje załatwiona podczas jednej wizyty w urzędzie, bez opłaty skarbowej i bez odsyłania z powodu brakujących danych pojazdu.",
    },
    commonMistakes: [
      "Brak 17-znakowego numeru VIN w pełnomocnictwie do Wydziału Komunikacji.",
      "Przekonanie, że partner/narzeczona bez ślubu korzysta ze zwolnienia z opłaty 17 zł (zwolnienie dotyczy małżonka, wstępnych, zstępnych i rodzeństwa).",
      "Zabrania do urzędu kserokopii zamiast oryginału podpisanego pełnomocnictwa.",
    ],
    checklist: [
      "Wpisz dokładne dane mocodawcy i pełnomocnika (PESEL, adres, dokument tożsamości).",
      "Określ precyzyjnie zakres upoważnienia (np. rejestracja pojazdu o VIN..., odbiór dowodu rejestracyjnego).",
      "Wskaż stopień pokrewieństwa (dla zwolnienia z 17 zł) albo dołącz potwierdzenie przelewu 17 zł na konto urzędu.",
      "Sprawdź, czy pełnomocnik zabiera oryginał dokumentu i swój ważny dowód osobisty.",
    ],
    whenToUseTool:
      "Otwórz generator Pełnomocnictwa / Upoważnienia PDF, aby w minutę wybrać gotowy profil (Wydział Komunikacji, Poczta, Urząd Skarbowy), wpisać VIN oraz pokrewieństwo i wydrukować czysty dokument A4.",
    faq: [
      {
        q: "Czy pełnomocnictwo do rejestracji samochodu musi być potwierdzone u notariusza?",
        a: "Nie. Do rejestracji pojazdu w Wydziale Komunikacji wystarcza zwykła forma pisemna z własnoręcznym podpisem właściciela (lub współwłaścicieli).",
      },
      {
        q: "Czy na poczcie można odebrać list polecony z sądu na zwykłe pełnomocnictwo z domu?",
        a: "Dla przesyłek pocztowych Poczta Polska wymaga zazwyczaj pełnomocnictwa pocztowego udzielonego w placówce pocztowej (lub notarialnego), z wyjątkiem określonych sytuacji domowników - przed wizytą sprawdź typ przesyłki.",
      },
    ],
    coverAltPl: "Kluczyk samochodowy, dokumenty pojazdu i pióro na biurku - pełnomocnictwo do urzędu",
    coverAltEn: "Car key fob, leather document folder, and brass pen ready for vehicle registration",
    coverCaptionPl: "Pełnomocnictwo do Wydziału Komunikacji i urzędów - kiedy bez opłaty 17 zł",
    coverCaptionEn: "Power of attorney for vehicle registration - VIN details and 17 PLN fee rules",
  },
  "protokol-zdawczo-odbiorczy-mieszkania-2026-liczniki-kaucja": {
    workedExample: {
      title: "Przykład praktyczny: porównanie protokołu wejścia i wyjścia przy zwrocie kaucji",
      scenario:
        "Najemca kończy 12-miesięczny najem mieszkania. Właściciel zauważa lekkie zarysowanie na panelu przy stole i zastanawia się nad potrąceniem 800 zł z kaucji.",
      steps: [
        "Strony otwierają protokół wejścia sprzed roku - widnieje tam wpis „drobna rysa 4 cm na panelu przy oknie balkonowym (zdjęcie nr 6)”.",
        "Porównują bieżące wskazania liczników prądu, wody zimnej/ciepłej i ciepła z odczytami początkowymi i rozliczają dokładną różnicę zużycia.",
        "Potwierdzają zwrot wszystkich 3 kompletów kluczy i pilotów do bramy w protokole zdawczym.",
      ],
      result:
        "Dzięki szczegółowemu protokołowi wejścia najemca odzyskuje kaucję bez niesłusznego potrącenia, a właściciel precyzyjnie rozlicza ostatnie zużycie mediów co do kWh i m3.",
    },
    commonMistakes: [
      "Spisywanie samych liczb z liczników bez ich numerów seryjnych i bez dokumentacji fotograficznej.",
      "Pomijanie dokładnej liczby przekazanych kluczy, kart dostępu, pilotów do garażu i chipów do domofonu.",
      "Wpisywanie ogólnika „stan dobry” bez odnotowania istniejących już rys, odprysków czy ubytków wyposażenia.",
    ],
    checklist: [
      "Spisz numery seryjne i wskazania liczników: prąd (kWh), woda zimna i ciepła (m3), gaz (m3), ogrzewanie (GJ).",
      "Zrób czytelne zdjęcia każdego licznika oraz wszystkich pomieszczeń tego samego dnia.",
      "Policz i wpisz wszystkie przekazywane klucze, piloty i karty dostępu.",
      "Odnotuj istniejące przed najmem ślady zużycia oraz listę sprzętu AGD/RTV z potwierdzeniem sprawności.",
      "Podpisz dokument w dwóch egzemplarzach przy wejściu i ponownie przy wyprowadzce.",
    ],
    whenToUseTool:
      "Wygeneruj Protokół Zdawczo-Odbiorczy Mieszkania PDF, aby mieć gotową tabelę liczników, listę kluczy i spis wyposażenia pomieszczeń w przejrzystym formacie A4 do druku i podpisu na miejscu.",
    faq: [
      {
        q: "Czy właściciel może potrącić z kaucji za naturalne przybrudzenie ścian po 3 latach najmu?",
        a: "Co do zasady najemca nie odpowiada za normalne zużycie będące następstwem prawidłowego używania lokalu, chyba że doszło do ponadnormatywnych zniszczeń lub umowa precyzuje obowiązek odmalowania zgodnie z prawem.",
      },
      {
        q: "Czy protokół zdawczo-odbiorczy jest obowiązkowy prawnie?",
        a: "Tak - art. 6c ustawy o ochronie praw lokatorów przewiduje sporządzenie protokołu określającego stan techniczny i zużycie instalacji oraz urządzeń przed wydaniem lokalu najemcy.",
      },
    ],
    coverAltPl: "Klucze do lokalu mieszkalnego na jasnej kamiennej konsoli - protokół zdawczo-odbiorczy",
    coverAltEn: "Brass apartment keys resting on a bright travertine console for handover protocol",
    coverCaptionPl: "Protokół zdawczo-odbiorczy mieszkania - liczniki, klucze i bezpieczny zwrot kaucji",
    coverCaptionEn: "Apartment handover protocol - meter readings, keys, and deposit protection",
  },
  "stawka-godzinowa-b2b-2026-jak-wyliczyc-zus-urlop": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: wyliczenie bezpiecznej stawki godzinowej B2B dla celu 10 000 zł na rękę",
      scenario:
        "Specjalista na działalności B2B chce uzyskać średnio 10 000 zł miesięcznie „na rękę” (120 000 zł rocznie) przy 25 dniach wolnego i stałych kosztach firmy 1 200 zł/mies. (księgowość, narzędzia, sprzęt).",
      steps: [
        "Przykładowy budżet roczny netto do wypracowania z faktur: 120 000 zł (cel) + 14 400 zł (koszty stałe) + podatki i składki ZUS (zależne od wybranej formy opodatkowania i etapu ZUS - np. łącznie ok. 55 000 zł w przykładowym wariancie).",
        "Łączny wymagany przychód netto z faktur: ok. 189 400 zł rocznie.",
        "Dzielimy przez realne 1 450 godzin fakturowalnych w roku (po odjęciu urlopu, świąt i administracji): 189 400 / 1 450 = ok. 131 zł netto/h (dniówka 8 h ok. 1 050 zł netto).",
      ],
      result:
        "Zamiast przypadkowej stawki „około 90 zł/h” specjalista zna twarde minimum rentowności i może świadomie dodać 10-15% marży rozwojowej.",
    },
    commonMistakes: [
      "Dzielenie oczekiwanego przychodu miesięcznego przez 168 godzin bez odjęcia urlopu i czasu na sprzedaż.",
      "Kalkulowanie stawki wyłącznie na preferencyjnym ZUS (Ulga na start) bez sprawdzenia, czy stawka utrzyma rentowność po przejściu na pełny ZUS.",
      "Mieszanie stawek netto i brutto z VAT podczas rozmów z klientami zagranicznymi i polskimi.",
    ],
    checklist: [
      "Określ roczny cel dochodu prywatnego oraz wszystkie koszty stałe firmy (księgowość, licencje, sprzęt, biuro).",
      "Policz realną liczbę dni fakturowalnych w roku (odejmij urlop, święta, rezerwę chorobową i dni administracyjne).",
      "Sprawdź wariant zarówno dla bieżącego ZUS, jak i docelowego pełnego ZUS.",
      "Dodaj 10-15% bufora na przerwy między kontraktami i nieprzewidziane poprawki.",
    ],
    whenToUseTool:
      "Użyj Kalkulatora Stawki Godzinowej B2B, aby w 30 sekund przeliczyć swoją minimalną stawkę godzinową i dniówkę netto/brutto przy różnych scenariuszach urlopu, ZUS i podatku, a potem zapisać wyliczenie do PDF.",
    faq: [
      {
        q: "Ile godzin fakturowalnych miesięcznie to realistyczne założenie na B2B?",
        a: "Przy stałym kontrakcie dla jednego klienta i uwzględnieniu urlopu oraz świąt jest to zwykle 135-145 h/mies. Dla freelancera pracującego z wieloma klientami częściej 110-130 h/mies.",
      },
      {
        q: "Czy w rozmowach B2B podaje się stawkę netto czy brutto?",
        a: "W relacjach między firmami (B2B) standardem jest podawanie stawki godzinowej lub dniówki w kwocie netto z jasnym dopiskiem „+ VAT” (lub „zw. z VAT”, jeśli korzystasz ze zwolnienia).",
      },
    ],
    coverAltPl: "Minimalistyczne biurko freelancera B2B - kalkulacja stawki godzinowej, urlopu i kosztów",
    coverAltEn: "Minimalist oak B2B workspace for freelance hourly rate and daily fee calculation",
    coverCaptionPl: "Stawka godzinowa B2B - dniówka netto z uwzględnieniem ZUS, podatku i urlopu",
    coverCaptionEn: "B2B hourly rate - sustainable net hourly and daily fee with ZUS and leave",
  },
  "biala-lista-vat-i-split-payment-mpp-2026": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: opłacenie faktury na 18 450 zł brutto z Białą Listą i MPP",
      scenario:
        "Firma budowlana otrzymuje fakturę na 15 000 zł netto + 3 450 zł VAT (18 450 zł brutto) za roboty objęte załącznikiem nr 15 ustawy o VAT. Przed zleceniem przelewu księgowość weryfikuje rachunek sprzedawcy.",
      steps: [
        "Weryfikujemy NIP wystawcy i 26-cyfrowy numer rachunku NRB na Białej Liście Podatników VAT (wykazpodatnikowvat.mf.gov.pl) dokładnie na dzień planowanego przelewu.",
        "Zapisujemy identyfikator zapytania MF (Search ID) w archiwum firmy jako dowód należytej staranności.",
        "Ponieważ kwota brutto przekracza 15 000 zł i dotyczy załącznika nr 15, wybieramy w banku przelew MPP (Split Payment): kwota brutto 18 450,00 zł, kwota VAT 3 450,00 zł, numer faktury oraz NIP dostawcy.",
      ],
      result:
        "Wydatek pozostaje bezpiecznie w kosztach uzyskania przychodu (PIT/CIT), a nabywca unika odpowiedzialności solidarnej za VAT sprzedawcy.",
    },
    commonMistakes: [
      "Weryfikacja rachunku na Białej Liście w dniu otrzymania faktury zamiast w dniu zlecenia przelewu bankowego.",
      "Przelanie faktury powyżej 15 000 zł brutto na prywatny ROR kontrahenta (nieujęty w wykazie MF) bez złożenia zawiadomienia ZAW-NR w terminie 7 dni.",
      "Pominięcie przelewu podzielonej płatności (MPP) przy fakturze zawierającej choć jedną pozycję z załącznika nr 15 i kwotę ogółem powyżej 15 000 zł brutto.",
      "Brak archiwizacji numeru potwierdzenia wyszukania (Request ID) z wykazu Ministerstwa Finansów.",
    ],
    checklist: [
      "Sprawdź status kontrahenta („Czynny” / „Zwolniony”) po NIP na Białej Liście MF w dniu przelewu.",
      "Zweryfikuj, czy 26-cyfrowy numer NRB na fakturze figuruje w wykazie rachunków rozliczeniowych firmy.",
      "Sprawdź, czy wartość faktury przekracza 15 000 zł brutto i czy towar/usługa należy do załącznika nr 15.",
      "Zarchiwizuj potwierdzenie sprawdzenia (data + identyfikator zapytania MF) razem z fakturą PDF.",
      "Jeśli przez pomyłkę wysłałeś przelew na rachunek spoza listy, złóż ZAW-NR do urzędu skarbowego w ciągu 7 dni.",
    ],
    whenToUseTool:
      "Otwórz Generator Faktur VAT w CalcuPDF, aby przed wystawieniem lub opłaceniem dokumentu sprawdzić status kontrahenta na Białej Liście VAT MF, zweryfikować sumę kontrolną rachunku NRB (MOD-97) oraz dodać właściwą adnotację MPP.",
    faq: [
      {
        q: "Czy przy każdej fakturze powyżej 15 000 zł brutto muszę użyć Split Payment (MPP)?",
        a: "Obowiązkowy MPP dotyczy faktur powyżej 15 000 zł brutto obejmujących towary lub usługi wrażliwe z załącznika nr 15 do ustawy o VAT (m.in. roboty budowlane, stal, elektronikę, paliwa, części samochodowe). Dobrowolnie MPP można stosować także dla niższych kwot i innych branż.",
      },
      {
        q: "Co zrobić, gdy rachunek jest rachunkiem wirtualnym (np. u operatora telekomunikacyjnego lub w hurtowni)?",
        a: "Wyszukiwarka Białej Listy MF automatycznie rozpoznaje rachunki wirtualne powiązane z rachunkiem rozliczeniowym podatnika i wyświetla komunikat potwierdzający ich przypisanie do danego NIP.",
      },
      {
        q: "Ile dni mam na złożenie zawiadomienia ZAW-NR po przelewie na rachunek spoza Białej Listy?",
        a: "Zgodnie z Ordynacją podatkową i ustawami o PIT/CIT zawiadomienie ZAW-NR należy złożyć do naczelnika urzędu skarbowego właściwego dla nabywcy w terminie 7 dni od dnia zlecenia przelewu.",
      },
    ],
    coverAltPl: "Stanowisko z księgą rachunkową, mosiężnym etui i dokumentami weryfikacji Białej Listy VAT",
    coverAltEn: "Travertine studio desk with dark green ledger, brass card holder, and VAT verification sheets",
    coverCaptionPl: "Biała Lista VAT i Split Payment (MPP) - bezpieczna weryfikacja rachunku przed przelewem",
    coverCaptionEn: "Polish VAT White List & Split Payment (MPP) - pre-transfer account verification",
  },
  "kurs-nbp-na-fakturze-walutowej-eur-usd-2026": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: faktura 1 500 EUR wystawiona 2 dni po wykonaniu usługi",
      scenario:
        "Polski wykonawca kończy usługę doradczą dla firmy z Polski 14 maja, a fakturę w EUR wystawia 16 maja. Stawka VAT wynosi 23%.",
      steps: [
        "Ponieważ faktura została wystawiona po powstaniu obowiązku podatkowego (14 maja), właściwy dla VAT jest średni kurs NBP z ostatniego dnia roboczego poprzedzającego 14 maja (tj. z 13 maja).",
        "Przy przykładowym kursie z tabeli A NBP wynoszącym 4,2800 PLN/EUR wartość netto 1 500,00 EUR daje VAT 345,00 EUR x 4,2800 = 1 476,60 PLN.",
        "Na fakturze wpisujemy kwoty w EUR, oddzielnie wykazujemy kwotę VAT w PLN (1 476,60 zł) oraz dopisujemy numer tabeli NBP i datę publikacji kursu.",
      ],
      result:
        "Obie strony rozliczają VAT po identycznym kursie bez ryzyka korekty deklaracji JPK_V7, a po wpływie przelewu księgowość łatwo wylicza ewentualne różnice kursowe dla PIT/CIT.",
    },
    commonMistakes: [
      "Użycie kursu NBP z dnia wystawienia faktury zamiast z ostatniego dnia roboczego poprzedzającego datę sprzedaży lub wystawienia.",
      "Brak przeliczenia kwoty podatku VAT na PLN na fakturze walutowej wystawianej dla polskiego kontrahenta.",
      "Stosowanie kursu sprzedaży banku komercyjnego zamiast oficjalnego średniego kursu z tabeli A NBP (lub kursu EBC).",
      "Pominięcie numeru tabeli NBP i daty kursu w stopce lub uwagach dokumentu PDF oraz polu KursWaluty w KSeF FA(3).",
    ],
    checklist: [
      "Ustal datę powstania obowiązku podatkowego (data dostawy/usługi lub data wcześniejszej faktury).",
      "Pobierz oficjalny średni kurs z tabeli A NBP z ostatniego dnia roboczego przed właściwą datą.",
      "Przelicz kwotę VAT na PLN (obowiązkowe na fakturach krajowych w walucie obcej wg art. 106e ust. 11).",
      "Dopisz numer tabeli i datę kursu NBP w uwagach na fakturze oraz w szkicu KSeF FA(3).",
      "Zachowaj potwierdzenie kursu przy rozliczaniu różnic kursowych w dniu otrzymania płatności.",
    ],
    whenToUseTool:
      "Skorzystaj z Generatora Faktur VAT w CalcuPDF, który automatycznie pobiera oficjalny kurs z tabeli A NBP (w tym dla dat historycznych z cofaniem przez weekendy i święta) i przelicza VAT na PLN.",
    faq: [
      {
        q: "Jaki kurs NBP wybrać, jeśli dzień poprzedzający sprzedaż wypada w niedzielę lub święto?",
        a: "Zawsze cofasz się do ostatniego dnia roboczego, w którym Narodowy Bank Polski opublikował tabelę A (np. dla poniedziałku jest to tabela z piątku, a po długim weekendzie - ostatni roboczy dzień przed świętami).",
      },
      {
        q: "Czy przy fakturze dla klienta z Niemiec (eksport usług / NP) też trzeba przeliczać VAT na PLN?",
        a: "Gdy na fakturze nie występuje polski podatek VAT (np. odwrotne obciążenie NP dla podatnika z UE), nie ma kwoty VAT do wykazania w PLN na dokumencie dla klienta - kurs NBP służy jednak nadal do przeliczenia przychodu w ewidencji księgowej.",
      },
      {
        q: "Czy można stosować wspólny kurs przeliczeniowy dla VAT i podatku dochodowego?",
        a: "Tak - art. 31a ust. 2a ustawy o VAT dopuszcza wybór zasad przeliczania stosowanych w podatku dochodowym (PIT/CIT), pod warunkiem konsekwentnego stosowania tej metody przez co najmniej 12 kolejnych miesięcy.",
      },
    ],
    coverAltPl: "Dębowe biurko z mosiężnym odważnikiem, kopertami i przyrządami do rozliczeń walutowych NBP",
    coverAltEn: "Pale oak desk with brass scale weight, linen envelopes, and drafting compass for NBP FX conversion",
    coverCaptionPl: "Faktura w EUR i USD - zasady doboru kursu tabeli A NBP i przeliczania VAT na PLN",
    coverCaptionEn: "EUR & USD invoices - NBP Table A exchange rate rules and PLN VAT conversion",
  },
  "koszt-transportu-ladunku-ldm-europalety-2026": {
    mostUseful: false,
    workedExample: {
      title: "Przykład praktyczny: wycena ładunku częściowego 10 europalet na trasie 650 km",
      scenario:
        "Spedytor wycenia transport 10 niepiętrowalnych europalet (120 x 80 cm) o łącznej wadze 4 800 kg na trasie 650 km przy stawce referencyjnej za pełną naczepę (13,6 LDM) wynoszącej przykładowo 6,20 zł netto/km.",
      steps: [
        "Przeliczamy metry ładunkowe (LDM): 10 palet x 0,4 LDM = 4,0 LDM (standardowa naczepa mieści 33 europalety = 13,6 LDM).",
        "Udział powierzchni ładunkowej to 4,0 / 13,6 = ok. 29,4% naczepy; sprawdzamy także udział wagowy: 4 800 / 24 000 kg = 20% (decyduje wyższy wskaźnik, czyli LDM).",
        "Koszt referencyjny pełnego auta to 650 km x 6,20 zł = 4 030 zł; udział proporcjonalny (29,4%) daje ~1 185 zł, a po doliczeniu narzutu konsolidacyjnego za doładunek/przeładunki (+20-30%) bezpieczna oferta dla klienta wynosi ok. 1 450-1 550 zł netto.",
      ],
      result:
        "Przewoźnik nie wycenia doładunku poniżej realnych kosztów postoju i manipulacji, a klient dostaje przejrzyste uzasadnienie w metrach ładunkowych LDM.",
    },
    commonMistakes: [
      "Mnożenie liczby palet niestandardowych (np. przemysłowych 120 x 100 cm) przez współczynnik 0,4 LDM właściwy tylko dla europalety 120 x 80 cm.",
      "Brak weryfikacji dopuszczalnej ładowności - ciężki towar na 6 paletach może wyczerpać limit tonażowy mimo małej liczby LDM.",
      "Pominięcie w wycenie pustych kilometrów dojazdu na załadunek, opłat drogowych (e-TOLL / Maut) oraz kosztów postoju przy załadunku/rozładunku.",
      "Niesprawdzenie, czy palety można piętrować - zakaz piętrowania podwaja zapotrzebowanie na LDM.",
    ],
    checklist: [
      "Zbierz dokładne wymiary podstawy (długość x szerokość), wysokość i wagę brutto każdej jednostki ładunkowej.",
      "Ustal, czy ładunek jest piętrowalny (stackable) oraz czy wymaga ładowania tyłem, bokiem lub górą.",
      "Przelicz zarówno metry ładunkowe (LDM), jak i udział wagowy w maksymalnej ładowności pojazdu.",
      "Dolicz opłaty drogowe, przeprawy promowe/tunele, puste kilometry oraz rezerwę na czas załadunku.",
      "Przenieś zweryfikowane parametry palet i masy bezpośrednio do zlecenia i listu przewozowego CMR.",
    ],
    whenToUseTool:
      "Użyj Kalkulatora Transportu w CalcuPDF, aby natychmiast policzyć metry ładunkowe LDM, zajętość naczepy 13,6 m, koszt całkowity trasy oraz minimalną stawkę za km z uwzględnieniem myta i marży.",
    faq: [
      {
        q: "Ile wynosi 1 metr ładunkowy (LDM) w transporcie drogowym?",
        a: "1 LDM oznacza 1 metr bieżący długości podłogi standardowej naczepy o szerokości wewnętrznej 2,4 m (czyli 2,4 m2 powierzchni). Standardowa naczepa 13,6 m ma 13,6 LDM i mieści 33 europalety ustawione ciasno.",
      },
      {
        q: "Jak obliczyć LDM dla palety przemysłowej 120 x 100 cm?",
        a: "Wzór ogólny to (długość w m x szerokość w m) / 2,4. Dla palety 1,2 x 1,0 m daje to 0,5 LDM na jedną paletę (o ile nie jest piętrowalna).",
      },
      {
        q: "Czy ciężar towaru może podnieść koszt transportu bardziej niż LDM?",
        a: "Tak - w transporcie drogowym obowiązuje tzw. waga przeliczeniowa (zwykle 1 LDM odpowiada ok. 1 750-1 850 kg). Jeśli 4 palety ważą 10 ton, przewoźnik rozlicza ładunek według udziału w dopuszczalnej ładowności, a nie samej powierzchni.",
      },
    ],
    coverAltPl: "Jasna hala logistyczna z geometrycznie ułożonymi europaletami brzozowymi w dziennym świetle",
    coverAltEn: "Sunlit minimalist logistics studio with neatly stacked birch euro-pallets on concrete floor",
    coverCaptionPl: "Metry ładunkowe LDM i koszt transportu - przelicznik europalet, masy i stawki za km",
    coverCaptionEn: "Loading meters (LDM) and freight pricing - euro-pallets, weight ratio & per-km rates",
  },
  "umowa-uzyczenia-samochodu-i-sprzetu-2026-wzor-podatki": {
    mostUseful: false,
    workedExample: {
      title: "Przykład praktyczny: użyczenie samochodu od małżonka do jednoosobowej działalności",
      scenario:
        "Przedsiębiorca na JDG korzysta nieodpłatnie z prywatnego samochodu żony (z którą nie ma wspólności majątkowej) do wyjazdów służbowych. Strony podpisują pisemną umowę użyczenia.",
      steps: [
        "W umowie wskazujemy dane użyczającego i biorącego w użyczenie, markę, numer rejestracyjny, VIN, stan licznika oraz cel (korzystanie nieodpłatne bez czynszu).",
        "Sprawdzamy stopień pokrewieństwa: małżonek należy do I grupy podatkowej (art. 14 ustawy o podatku od spadków i darowizn), więc nieodpłatne świadczenie korzysta ze zwolnienia z PIT u przedsiębiorcy (art. 21 ust. 1 pkt 125 ustawy o PIT).",
        "Przedsiębiorca dokumentuje wydatki eksploatacyjne (paliwo, naprawy bieżące) fakturami na swoją firmę zgodnie z limitami dla aut używanych w trybie mieszanym (np. 75% KUP i 50% VAT).",
      ],
      result:
        "Umowa zabezpiecza odpowiedzialność za pojazd i pozwala legalnie rozliczać bieżące koszty eksploatacji bez generowania przychodu z nieodpłatnych świadczeń.",
    },
    commonMistakes: [
      "Podpisanie umowy użyczenia z osobą niespokrewnioną (np. wspólnikiem, znajomym lub partnerem bez ślubu) bez uwzględnienia przychodu z nieodpłatnego świadczenia w PIT.",
      "Wpisanie w umowie opłaty za korzystanie - wprowadzenie choćby symbolicznego czynszu zmienia użyczenie w najem lub dzierżawę.",
      "Brak protokołu stanu technicznego, przebiegu (km) i wykazu wyposażenia, co rodzi spory przy zwrocie pojazdu lub sprzętu.",
      "Nieokreślenie, kto opłaca polisy OC/AC, przeglądy okresowe oraz mandaty i szkody parkingowe w trakcie użyczenia.",
    ],
    checklist: [
      "Zweryfikuj stopień pokrewieństwa stron (I lub II grupa podatkowa dla zwolnienia z PIT w JDG).",
      "Opisz dokładnie przedmiot użyczenia (VIN, numer rejestracyjny, numer seryjny laptopa/maszyny).",
      "Wyraźnie zapisz nieodpłatny charakter umowy (art. 710 Kodeksu cywilnego) oraz czas trwania lub zasady wypowiedzenia.",
      "Wskaż podział kosztów zwykłego utrzymania (paliwo, materiały eksploatacyjne) i napraw nadzwyczajnych.",
      "Dołącz krótki protokół wydania ze stanem licznika i podpisami obu stron.",
    ],
    whenToUseTool:
      "Otwórz dział Dokumenty A4 w CalcuPDF, aby przygotować przejrzysty dokument PDF z kompletem danych stron, opisem przedmiotu i miejscem na podpisy, bez zakładania konta i bez wysyłania danych na zewnętrzne serwery.",
    faq: [
      {
        q: "Czym różni się umowa użyczenia od umowy najmu?",
        a: "Umowa użyczenia (art. 710 KC) jest zawsze bezpłatna - użyczający oddaje rzecz do używania bez wynagrodzenia. Najem (art. 659 KC) ma charakter odpłatny i wiąże się z obowiązkiem zapłaty czynszu.",
      },
      {
        q: "Czy od umowy użyczenia trzeba zapłacić podatek PCC?",
        a: "Nie - umowa użyczenia nie znajduje się w zamkniętym katalogu czynności podlegających podatkowi od czynności cywilnoprawnych (PCC). Skutki podatkowe mogą natomiast pojawić się w PIT/CIT po stronie biorącego, jeśli strony nie należą do I lub II grupy podatkowej.",
      },
      {
        q: "Czy przy użyczeniu auta w rodzinie trzeba robić wpis w dowodzie rejestracyjnym?",
        a: "Nie ma obowiązku zmiany dowodu rejestracyjnego - wystarczy pisemna umowa użyczenia (szczególnie pomocna przy wyjazdach zagranicznych, szkodach ubezpieczeniowych oraz kontroli księgowej w firmie).",
      },
    ],
    coverAltPl: "Trawertynowa konsola ze skórzanym etui na kluczyk, laptopem i związaną teczką umowy użyczenia",
    coverAltEn: "Travertine console table with leather car key pouch, brushed laptop, and linen archival folder",
    coverCaptionPl: "Umowa użyczenia auta lub sprzętu - art. 710 KC, grupy podatkowe i rozliczanie kosztów",
    coverCaptionEn: "Vehicle & equipment gratuitous loan agreement - Polish Civil Code Art. 710 & tax rules",
  },
  "kosztorys-remontu-mieszkania-2026-jak-policzyc-budzet": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: kosztorys generalnego wykończenia mieszkania 52 m2",
      scenario:
        "Właściciel planuje wykończenie mieszkania w stanie deweloperskim o powierzchni 52 m2 (łazienka 5,5 m2, salon z aneksem 24 m2, sypialnia 13 m2, przedpokój 9,5 m2).",
      steps: [
        "Dzielimy kosztorys na 5 koszyków: (1) prace mokre i gładzie/malowanie, (2) łazienka (hydroizolacja, płytki, armatura), (3) podłogi i drzwi wewnętrzne, (4) zabudowa kuchenna + AGD, (5) oświetlenie i drobny osprzęt.",
        "Oddzielnie liczymy materiały z zapasem na docinki (+10-15% na płytki/panele) oraz robociznę według obmiaru w m2 i punktach (elektryka/hydraulika).",
        "Do sumy materiałów i robocizny dodajemy obowiązkową rezerwę budżetową 15% na korekty podłoża (wylewka samopoziomująca), transport z wniesieniem oraz nieprzewidziane przeróbki instalacji.",
      ],
      result:
        "Zamiast jednego ogólnego szacunku „za m2” inwestor ma przejrzystą tabelę pozycji, którą może bezpośrednio porównać z wycenami 2-3 ekip remontowych.",
    },
    commonMistakes: [
      "Porównywanie ofert wykonawców wyłącznie po cenie końcowej bez sprawdzenia, czy obejmują materiały pomocnicze (kleje, grunty, folie w płynie, silikony).",
      "Brak rezerwy 15% na prace ukryte - krzywe ściany, wyrównanie posadzki czy dodatkowe punkty elektryczne.",
      "Zakup płytek i paneli „na styk” co do metra kwadratowego bez zapasu na docinki i różnicę odcieni między partiami produkcyjnymi.",
      "Rozliczanie całej robocizny z góry bez powiązania transz płatności z pisemnym odbiorem etapów prac.",
    ],
    checklist: [
      "Wykonaj dokładny obmiar każdego pomieszczenia (powierzchnia podłóg, ścian, sufitów oraz obwód na listwy).",
      "Rozdziel w kosztorysie materiały wykończeniowe, chemię budowlaną, robociznę oraz koszty transportu i wywozu gruzu.",
      "Dolicz zapas materiałowy (10% układ prosty, 15% jodełka/karo lub duże formaty płytek).",
      "Zapisz w umowie z wykonawcą zakres prac w cenie oraz stawki za ewentualne prace dodatkowe.",
      "Po każdym etapie (instalacje, płytki, malowanie) podpisuj krótki protokół odbioru przed wypłatą kolejnej transzy.",
    ],
    whenToUseTool:
      "Połącz Kalkulator Płytek, Kalkulator Farby i Kalkulator Paneli w CalcuPDF z Generatorem Ofert i Kosztorysów PDF, aby szybko policzyć ilości materiałów z zapasem i zapisać kompletny budżet remontu w jednym pliku A4.",
    faq: [
      {
        q: "Ile procent rezerwy warto założyć w budżecie remontu mieszkania?",
        a: "W stanie deweloperskim bezpiecznym minimum jest 10-15% rezerwy. W mieszkaniach z rynku wtórnego (szczególnie w kamienicach i starszym budownictwie) zaleca się 15-25% rezerwy na niespodzianki po skuciu tynków i starych instalacji.",
      },
      {
        q: "Czy tzw. chemia budowlana naprawdę stanowi duży udział w budżecie remontu?",
        a: "Tak - kleje klasy C2TE S1, hydroizolacje, grunty, masy szpachlowe, wylewki samopoziomujące, fugi i silikony potrafią pochłonąć 12-18% budżetu materiałowego i często są pomijane we wstępnych kalkulacjach.",
      },
      {
        q: "Jak porównać dwie wyceny od różnych ekip remontowych?",
        a: "Poproś każdą ekipę o wypełnienie tej samej listy pozycji (obmiar w m2, punktach elektrycznych/hydraulicznych, mb listew) i wyraźne zaznaczenie, kto dostarcza chemię budowlaną oraz kto odpowiada za wywóz odpadów.",
      },
    ],
    coverAltPl: "Kamienny stół pracowni wnętrz z próbkami dębowych paneli, płytek terakotowych, miarką i planami",
    coverAltEn: "Limestone interior studio bench with oak planks, terracotta tiles, brass tape measure, and tracing paper",
    coverCaptionPl: "Kosztorys remontu mieszkania - obmiar materiałów, robocizna i rezerwa 15%",
    coverCaptionEn: "Apartment renovation budget - material takeoffs, labor scope, and 15% contingency",
  },
  "ile-farby-i-gruntu-na-sciany-sufity-2026-przelicznik": {
    mostUseful: false,
    workedExample: {
      title: "Przykład praktyczny: obliczenie gruntu i farby do salonu 22 m2 (wysokość 2,7 m)",
      scenario:
        "Pokój prostokątny o wymiarach 5,5 m x 4,0 m i wysokości 2,7 m ma 1 okno (2,0 x 1,5 m = 3,0 m2) oraz 1 drzwi (0,9 x 2,05 m = 1,85 m2). Malujemy ściany na jasny odcień (2 warstwy) farbą o wydajności z etykiety 12 m2/l.",
      steps: [
        "Obwód ścian: 2 x (5,5 + 4,0) = 19,0 mb; powierzchnia brutto ścian: 19,0 x 2,7 = 51,3 m2.",
        "Odejmujemy otwory (okno + drzwi = 4,85 m2): powierzchnia netto ścian wynosi 46,45 m2 (sufit osobno: 22,0 m2).",
        "Dla 2 warstw farby na ścianach: (46,45 x 2) / 12 m2/l = 7,74 l; dodajemy 10% zapasu na chłonność i poprawki = 8,5 l (wybieramy wiadro 10 l zamiast 2 x 2,5 l + 5 l).",
      ],
      result:
        "Kupując od razu wiadro 10 l z jednej partii produkcyjnej, oszczędzasz ok. 15-25% ceny litra i eliminujesz ryzyko różnicy odcienia na ostatniej ścianie.",
    },
    commonMistakes: [
      "Mnożenie metrażu podłogi (np. 50 m2) zamiast realnej powierzchni ścian i sufitów - ściany mają zwykle 2,5-3,2 razy większą powierzchnię niż podłoga.",
      "Pomijanie gruntowania świeżych gładzi gipsowych lub chłonnych tynków, co drastycznie zwiększa zużycie farby nawierzchniowej i powoduje smugi.",
      "Traktowanie wydajności z etykiety („do 14 m2/l”) jako stałej dla 2 warstw - producenci podają wydajność dla 1 warstwy na idealnym podłożu.",
      "Malowanie ciemnej ściany jasnym kolorem bez warstwy farby podkładowej (często kończy się koniecznością nałożenia 3-4 warstw).",
    ],
    checklist: [
      "Zmierz obwód pomieszczenia oraz wysokość i policz osobno sufit oraz ściany.",
      "Odejmij duże otwory okienne i drzwiowe (powyżej 1,5 m2), zachowując margines na glify/ościeża.",
      "Sprawdź na karcie technicznej realną wydajność (m2/l) dla jednej warstwy i pomnóż przez liczbę warstw (zwykle 2).",
      "Dolicz 10% zapasu na chłonność podłoża, wałek i przyszłe drobne poprawki po montażu mebli.",
      "Przy kolorach z mieszalnika zamawiaj całość z jednej partii i zapisz dokładny kod koloru (NCS/RAL).",
    ],
    whenToUseTool:
      "Otwórz Kalkulator Farby w CalcuPDF, aby w 20 sekund wpisać wymiary pomieszczeń, odliczyć okna i drzwi, ustawić wydajność z etykiety oraz liczbę warstw i otrzymać gotową listę zakupów w litrach i wiadrach.",
    faq: [
      {
        q: "Czy zawsze trzeba gruntować ściany przed malowaniem?",
        a: "Świeże tynki, nowe gładzie gipsowe, płyty G-K oraz stare ściany pylące wymagają gruntowania preparatem głęboko penetrującym lub farbą podkładową. Jeśli ściana była wcześniej malowana dobrą farbą lateksową i powłoka nie kreduje, wystarczy ją umyć mydłem malarskim.",
      },
      {
        q: "Ile litrów farby potrzeba średnio na 100 m2 ścian przy dwukrotnym malowaniu?",
        a: "Przy typowej wydajności 10-12 m2/l na jedną warstwę dwukrotne malowanie 100 m2 powierzchni wymaga ok. 17-20 litrów farby (plus 10% zapasu na straty i poprawki).",
      },
      {
        q: "Jak uniknąć widocznych pasów i smug na suficie w świetle dziennym?",
        a: "Użyj farby głęboko matowej (antirefleksyjnej), maluj metodą „mokro na mokro” bez przesychania pasów, a ostatnią warstwę prowadź równolegle do kierunku padania głównego światła z okna.",
      },
    ],
    coverAltPl: "Próbki matowych kolorów farb, pędzel z naturalnego włosia i biała kuweta na dębowym stole",
    coverAltEn: "Matte ceramic paint swatches, wooden bristle brush, and white roller tray on pale oak table",
    coverCaptionPl: "Kalkulator farby i gruntu - jak dokładnie policzyć metraż ścian, warstwy i zapas",
    coverCaptionEn: "Paint & primer calculator - wall surface measurement, coats, and coverage guide",
  },
  "przychod-dochod-marza-w-jednoosobowej-firmie-2026": {
    mostUseful: true,
    workedExample: {
      title: "Przykład praktyczny: ile realnie zostaje w kieszeni ze zlecenia na 12 300 zł brutto?",
      scenario:
        "Czynny podatnik VAT na podatku liniowym (19% + składka zdrowotna 4,9%) wystawia fakturę na 10 000 zł netto (12 300 zł brutto z 23% VAT). Bezpośrednie koszty materiałów i podwykonawców dla tego zlecenia wynoszą 3 500 zł netto.",
      steps: [
        "Oddzielamy VAT: 2 300 zł VAT ze sprzedaży nie jest przychodem firmy (pomniejszamy je o VAT z faktur kosztowych, np. 805 zł -> do urzędu trafia 1 495 zł VAT).",
        "Obliczamy marżę brutto zlecenia (przed kosztami stałymi firmy): 10 000 zł - 3 500 zł = 6 500 zł dochodu ze zlecenia (marża 65%).",
        "Uwzględniamy proporcjonalną część kosztów stałych (np. ZUS społeczny, księgowość, biuro/auto: przykładowo 2 200 zł) -> zostaje 4 300 zł przed podatkiem dochodowym i składką zdrowotną; po odłożeniu ok. 23,9% na PIT + zdrowotną realny zysk netto do prywatnego budżetu to ok. 3 270 zł.",
      ],
      result:
        "Z przelewu 12 300 zł na koncie firmowym realny „wolny” zysk przedsiębiorcy wyniósł ok. 3 270 zł - oddzielenie VAT i podatków od pierwszego dnia chroni firmę przed zatorami płatniczymi.",
    },
    commonMistakes: [
      "Traktowanie pełnej kwoty brutto wpływającej na konto firmowe jako własnych pieniędzy do wydania (szczególnie przed terminem płatności VAT 25. dnia miesiąca).",
      "Mylenie narzutu (dodawanego do kosztu zakupu) z marżą (liczoną od ceny sprzedaży) - narzut 30% daje zaledwie 23,1% marży.",
      "Niewliczanie do wycen zleceń kosztów stałych firmy (ZUS, księgowość, paliwo, amortyzacja sprzętu, czas na przygotowanie oferty).",
      "Brak oddzielnego subkonta podatkowego do odkładania VAT, PIT i składek ZUS po każdym opłaconym przelewie od klienta.",
    ],
    checklist: [
      "Zawsze analizuj wyceny i rentowność zleceń w kwotach netto (bez podatku VAT).",
      "Policz zarówno koszty bezpośrednie zlecenia (towar, podwykonawca), jak i udział miesięcznych kosztów stałych.",
      "Sprawdź marżę procentową [(cena sprzedaży netto - koszt netto) / cena sprzedaży netto], a nie sam narzut.",
      "Po każdym wpływie od klienta przelewaj podatek VAT oraz szacowaną rezerwę na PIT i ZUS na osobne subkonto.",
      "Raz w miesiącu porównuj realny czas pracy nad zleceniem z osiągniętym zyskiem na godzinę.",
    ],
    whenToUseTool:
      "Skorzystaj z Kalkulatora Marży i VAT oraz Kalkulatora Stawki Godzinowej B2B w CalcuPDF, aby natychmiast sprawdzić różnicę między marżą a narzutem i wyliczyć minimalną cenę zapewniającą bezpieczny zysk netto.",
    faq: [
      {
        q: "Czym różni się przychód od dochodu w jednoosobowej działalności gospodarczej (JDG)?",
        a: "Przychód to łączna wartość netto wystawionych faktur sprzedaży (na ryczałcie podatek płacisz właśnie od przychodu). Dochód to przychód pomniejszony o udokumentowane koszty uzyskania przychodu (podstawa opodatkowania na skali i podatku liniowym).",
      },
      {
        q: "Dlaczego marża nigdy nie może przekroczyć 100%, a narzut może wynosić 200%?",
        a: "Marża określa udział zysku w cenie sprzedaży (nawet przy koszcie równym 0 marża wynosi maksymalnie 100%). Narzut odnosi się do kosztu zakupu - jeśli kupisz produkt za 100 zł i sprzedasz za 300 zł, narzut wynosi 200%, a marża 66,7%.",
      },
      {
        q: "Czy ryczałt zawsze opłaca się bardziej niż podatek liniowy lub skala?",
        a: "Nie - ryczałt nie pozwala odliczać kosztów firmowych. Zwykle wygrywa w usługach o niskich kosztach (np. IT, doradztwo), natomiast w handlu, transporcie czy usługach budowlanych z zakupem materiałów korzystniejsza bywa skala lub podatek liniowy.",
      },
    ],
    coverAltPl: "Dębowe biurko menedżerskie z trzema mosiężnymi walcami marży, notatnikiem i piórem",
    coverAltEn: "Oak executive desk with stone paperweight, three graduated brass margin cylinders, and linen notebook",
    coverCaptionPl: "Przychód, dochód i marża w JDG - jak policzyć realny zysk zlecenia po VAT, ZUS i PIT",
    coverCaptionEn: "Revenue, income & margin in sole proprietorships - real net profit after VAT, ZUS & PIT",
  },
  "oferta-handlowa-pdf-jak-wygrac-zlecenie-b2b-2026": {
    mostUseful: false,
    workedExample: {
      title: "Przykład praktyczny: oferta wariantowa (Standard vs Rozszerzony) zwiększająca konwersję",
      scenario:
        "Firma usługowa przygotowuje wycenę modernizacji oświetlenia i instalacji dla biura. Zamiast jednej suchej kwoty w treści maila wysyła uporządkowany dokument A4 PDF z dwoma wariantami.",
      steps: [
        "Na górze dokumentu umieszcza dane kontaktowe, numer oferty, datę wystawienia i jasny termin ważności (14 dni).",
        "W tabeli pozycji rozbija zakres na konkretne elementy z jednostkami (szt., m2, kpl.), stawkami netto, stawką VAT oraz podsumowaniem brutto - klient dokładnie widzi, za co płaci.",
        "Dodaje sekcję „Założenia i wyłączenia” (np. prace w godzinach roboczych, gwarancja 24 miesiące, płatność 40% zaliczki / 60% po protokole odbioru) oraz jedno wyraźne wezwanie do akceptacji.",
      ],
      result:
        "Decydent może od razu przekazać estetyczny PDF do księgowości lub zarządu bez dopytywania o VAT, termin realizacji i warunki płatności, co wyraźnie skraca czas decyzji.",
    },
    commonMistakes: [
      "Wysyłanie wyceny jako jednej liczby w wiadomości SMS lub mailu bez rozbicia zakresu i bez wskazania, czy kwota jest netto czy brutto.",
      "Brak terminu ważności oferty - po 3 miesiącach klient wraca i oczekuje starych cen materiałów mimo podwyżek w hurtowni.",
      "Pominięcie listy wyłączeń (czego cena NIE obejmuje), co prowadzi do sporów o „darmowe” prace dodatkowe w trakcie realizacji.",
      "Brak spójnej numeracji ofert i archiwum PDF, przez co w trakcie negocjacji strony omawiają różne wersje pliku.",
    ],
    checklist: [
      "Nadaj ofercie unikalny numer (np. OF/2026/042), datę wystawienia i wyraźną datę ważności.",
      "Wskaż pełne dane swojej firmy (NIP, kontakt do opiekuna) oraz dane odbiorcy oferty.",
      "Rozbij kosztorys na przejrzyste pozycje z ilością, jednostką, ceną jednostkową netto, VAT i sumą brutto.",
      "Określ termin realizacji, harmonogram płatności (zaliczka / etapy / termin przelewu) oraz okres gwarancji.",
      "Wyeksportuj czysty, lekki plik A4 PDF i zapisz kopię roboczą do szybkiej zamiany na fakturę po akceptacji.",
    ],
    whenToUseTool:
      "Otwórz Generator Ofert i Wycen PDF w CalcuPDF, aby w 2 minuty ułożyć profesjonalny kosztorys A4 z własnym logo, tabelą netto/VAT/brutto, warunkami płatności i jednym kliknięciem przekształcić zaakceptowaną ofertę w fakturę.",
    faq: [
      {
        q: "Czy oferta handlowa PDF jest wiążąca prawnie w rozumieniu Kodeksu cywilnego?",
        a: "Zgodnie z art. 66 Kodeksu cywilnego oświadczenie określające istotne postanowienia umowy może stanowić wiążącą ofertę. Jeśli dokument ma charakter wstępnego szacunku, warto wyraźnie wpisać termin ważności lub zastrzeżenie „kalkulacja wstępna - wymaga potwierdzenia po wizji lokalnej”.",
      },
      {
        q: "Jak długi termin ważności oferty najlepiej ustawić?",
        a: "W usługach i pracach z zakupem materiałów standardem jest 7-14 dni kalendarzowych (lub do 30 dni przy stabilnych stawkach usługowych). Chroni to wykonawcę przed zmianami cen u dostawców.",
      },
      {
        q: "Czy w ofercie B2B lepiej pokazywać kwoty netto czy brutto?",
        a: "W ofercie dla firm (B2B) eksponuj ceny jednostkowe netto, ale w podsumowaniu zawsze pokaż wszystkie trzy wartości: sumę netto, kwotę podatku VAT oraz łączną kwotę brutto do zapłaty (dla klientów prywatnych B2C najważniejsza jest cena brutto).",
      },
    ],
    coverAltPl: "Grafitowa teczka ofertowa, arkusze bawełnianego papieru i terakotowy ołówek na trawertynowym blacie",
    coverAltEn: "Charcoal linen presentation folder with cream cotton paper, brass clip dish, and terracotta pencil",
    coverCaptionPl: "Oferta handlowa PDF - struktura kosztorysu B2B, warunki płatności i termin ważności",
    coverCaptionEn: "Commercial B2B quote PDF - structured line items, payment terms & validity date",
  },
};
