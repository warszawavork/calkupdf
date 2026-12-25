export interface ToolGuideItem {
  title: string;
  subtitle: string;
  steps: { title: string; desc: string }[];
  proTip: string;
}

export const TOOL_GUIDES: Record<string, ToolGuideItem> = {
  "generator-ofert": {
    title: "Jak stworzyć profesjonalną ofertę PDF krok po kroku?",
    subtitle: "Wystarczy minuta - Twoje logo i styl zapisują się lokalnie w przeglądarce.",
    steps: [
      { title: "Wybierz styl i dane firmy", desc: "Wpisz nazwę firmy, dane klienta, wybierz paletę kolorów oraz wgraj logo, znak wodny lub podpis odręczny." },
      { title: "Dodaj pozycje i ceny", desc: "Uzupełnij tabelę usług/produktów, stawki VAT, ewentualny rabat globalny i walutę (PLN, EUR, USD, GBP)." },
      { title: "Pobierz A4 PDF lub JPG", desc: "Sprawdź podgląd na żywo, kliknij „Pobierz PDF” lub „JPG” i zapisz ofertę w lokalnej historii." },
    ],
    proTip: "Kliknij „Zapisz mój styl w przeglądarce” - przy kolejnej wycenie Twoje logo, kolory i dane firmy wczytają się automatycznie.",
  },
  "generator-faktur": {
    title: "Jak wystawić fakturę VAT, Proformę lub rachunek w CalcuPDF?",
    subtitle: "Zgodny układ z art. 106e ustawy o VAT, automatyczna kwota słownie, KSeF FA(3) i 9 typów dokumentów.",
    steps: [
      { title: "Wybierz typ dokumentu", desc: "Przełącz między 9 typami: Faktura VAT, Korygująca (106j), Zaliczkowa (106f), VAT Marża, Proforma, Rachunek, Zamówienie PO, WZ i Uniwersalny PDF." },
      { title: "Uzupełnij NIP i pozycje", desc: "Wpisz dane sprzedawcy i nabywcy, dodaj pozycje ze stawkami 23%, 8%, 5%, 0%, zw. lub np. - tabela VAT policzy się sama." },
      { title: "Dobierz kolor i pobierz A4", desc: "Wybierz styl dokumentu, sprawdź kwotę słownie i eksportuj gotowy plik PDF lub JPG." },
    ],
    proTip: "Przed wysłaniem faktury do księgowości lub kontrahenta zawsze zweryfikuj numerację, NIP i właściwą stawkę VAT.",
  },
  "generator-cmr": {
    title: "Jak wypełnić międzynarodowy list przewozowy CMR?",
    subtitle: "Pełny układ pól 1-24 oraz 4 oficjalne kolory kopii (Czerwona, Niebieska, Zielona, Czarna).",
    steps: [
      { title: "Wybierz kolor kopii i trasę", desc: "Użyj szybkich presetów tras (np. PL→DE, PL→NL) oraz wybierz właściwy kolor egzemplarza CMR." },
      { title: "Wpisz nadawcę, odbiorcę i ładunek", desc: "Uzupełnij pola 1-24, listę towarów (waga brutto, liczba palet/sztuk) oraz dane przewoźnika." },
      { title: "Wydrukuj lub pobierz PDF A4", desc: "Kliknij „Pobierz PDF” albo „Drukuj” - dokument jest idealnie dopasowany do jednej strony A4." },
    ],
    proTip: "Zapisz dane swojej floty/przewoźnika w przeglądarce, aby nie wpisywać ich ręcznie przy każdym kolejnym frachcie.",
  },
  "protokol-odbioru": {
    title: "Jak przygotować Protokół Odbioru Prac PDF?",
    subtitle: "Czytelny dokument potwierdzający wykonanie remontu, budowy lub usługi B2B.",
    steps: [
      { title: "Dane stron i zlecenia", desc: "Wpisz wykonawcę, zamawiającego, datę odbioru oraz adres lub numer umowy." },
      { title: "Zakres wykonanych prac", desc: "Wypisz odebrane etapy i ewentualne uwagi lub termin usunięcia usterek." },
      { title: "Eksport i podpis", desc: "Pobierz gotowy druk A4 w PDF lub JPG i wydrukuj w dwóch jednobrzmiących egzemplarzach." },
    ],
    proTip: "Dołącz numer oferty lub faktury w opisie prac - ułatwi to rozliczenie z klientem i zabezpieczy obie strony.",
  },
  "umowa-kupna-sprzedazy-samochodu": {
    title: "Jak bezpiecznie wypełnić Umowę Kupna-Sprzedaży Samochodu?",
    subtitle: "Kompletny wzór A4 pod Wydział Komunikacji i Urząd Skarbowy (PCC-3).",
    steps: [
      { title: "Wpisz dane Sprzedającego i Kupującego", desc: "Przygotuj dowody osobiste - uzupełnij imiona, adresy, numery PESEL oraz serie dowodów." },
      { title: "Przepisz dane pojazdu z dowodu", desc: "Dokładnie sprawdź 17-znakowy numer VIN, numer rejestracyjny, rok produkcji i aktualny przebieg." },
      { title: "Ustal cenę i pobierz 2 egzemplarze", desc: "Kwota słownie przeliczy się automatycznie. Pobierz PDF A4 i wydrukuj po jednym egzemplarzu dla każdej strony." },
    ],
    proTip: "Pamiętaj: kupujący ma 14 dni od daty zawarcia umowy na złożenie deklaracji PCC-3 i opłacenie 2% podatku (chyba że zakup jest na fakturę VAT).",
  },
  "kalkulator-plytek": {
    title: "Jak korzystać z Kalkulatora Płytek 3D?",
    subtitle: "Policz ściany 1-6 i podłogę na interaktywnym modelu 3D, a potem przenieś wynik do oferty.",
    steps: [
      { title: "Ustaw wymiary pokoju i ścian", desc: "Klikaj ściany 1-6 lub podłogę w podglądzie 3D, wpisuj ich wymiary oraz odejmuj otwory na drzwi i okna." },
      { title: "Podaj format płytki i odpad %", desc: "Wpisz rozmiar płytki, metraż w paczce oraz zapas na docinki (zwykle 10-15%)." },
      { title: "Pobierz listę zakupów lub wyślij do oferty", desc: "Eksportuj gotową listę (paczki, klej, fuga) do PDF/JPG albo jednym kliknięciem przenieś ją do Generatora Ofert." },
    ],
    proTip: "Przy układaniu płytek w karo lub jodełkę zwiększ zapas na odpad do 15%, aby uniknąć różnic w odcieniu przy dokupywaniu.",
  },
  "kalkulator-farby": {
    title: "Jak obliczyć ilość farby i gruntu do malowania?",
    subtitle: "Dokładne wyliczenie litrów i wiader dla ścian oraz sufitu.",
    steps: [
      { title: "Podaj powierzchnię i warstwy", desc: "Wpisz metraż ścian/sufitu, odejmij okna i drzwi oraz wybierz liczbę warstw (zwykle 2)." },
      { title: "Ustaw wydajność z etykiety", desc: "Sprawdź wydajność farby (np. 10-14 m²/l) i pojemność wiadra." },
      { title: "Pobierz PDF lub przenieś do oferty", desc: "Zapisz wynik jako listę zakupów A4 PDF/JPG lub wrzuć jednym kliknięciem do wyceny klienta." },
    ],
    proTip: "Przy przemalowywaniu ciemnego koloru na jasny wybierz 3 warstwy lub dodaj farbę podkładową.",
  },
  "kalkulator-paneli": {
    title: "Jak policzyć panele, podkład i listwy przypodłogowe?",
    subtitle: "Szybki kosztorys podłogi z zapasem na docinki.",
    steps: [
      { title: "Wpisz wymiary pomieszczenia", desc: "Podaj długość i szerokość pokoju oraz obwód ścian (do wyliczenia listew)." },
      { title: "Ustaw paczkę i zapas %", desc: "Wpisz m² w jednej paczce paneli i dodaj 7-10% zapasu na docinki." },
      { title: "Eksportuj listę zakupów PDF", desc: "Pobierz czysty plik A4 do sklepu budowlanego albo przenieś pozycje do Generatora Ofert." },
    ],
    proTip: "Zawsze zaokrąglaj liczbę paczek w górę - zostawienie 1 zapasowej paczki ratuje podłogę przy ewentualnym uszkodzeniu w przyszłości.",
  },
  "kalkulator-marzy-vat": {
    title: "Jak policzyć marżę, narzut i cenę netto/brutto?",
    subtitle: "Natychmiastowe przeliczenie zysku jednostkowego i miesięcznego.",
    steps: [
      { title: "Wpisz koszt zakupu i cenę sprzedaży", desc: "Możesz też kliknąć gotowy próg marży (15%, 25%, 35%, 50%), aby automatycznie wyliczyć cenę." },
      { title: "Wybierz stawkę VAT i wolumen", desc: "Dobierz VAT (23%, 8%, 5%, 0%) i wpisz planowaną miesięczną sprzedaż sztuk." },
      { title: "Sprawdź pasek struktury i pobierz PDF", desc: "Zobacz wizualny udział kosztu, VAT i czystego zysku, a następnie zapisz kalkulację do PDF/JPG." },
    ],
    proTip: "Pamiętaj o różnicy: marża to udział zysku w cenie sprzedaży, a narzut to procent doliczany do kosztu zakupu.",
  },
  "kalkulator-transportu": {
    title: "Jak wycenić trasę i fracht w transporcie TSL?",
    subtitle: "Kalkulacja paliwa, myta, stawki za kilometr i sugerowanego frachtu netto.",
    steps: [
      { title: "Wpisz dystans i spalanie auta", desc: "Podaj liczbę kilometrów (z dojazdem na pusto), spalanie na 100 km i cenę paliwa." },
      { title: "Dodaj opłaty drogowe i marżę", desc: "Uwzględnij myto, autostrady, dniówkę kierowcy oraz docelową marżę firmy." },
      { title: "Pobierz kalkulację lub przejdź do CMR", desc: "Zapisz wycenę frachtu do PDF A4, a po akceptacji zlecenia wystaw od razu list przewozowy CMR." },
    ],
    proTip: "Zawsze doliczaj kilometry dojazdowe do załadunku - to najczęstsze miejsce, w którym znika marża na krótkich trasach.",
  },
  "kalkulator-spalania": {
    title: "Jak prowadzić dziennik tankowań i liczyć spalanie (Benzyna / Diesel / EV)?",
    subtitle: "Zapisuj każde tankowanie lub ładowanie lokalnie i raz w miesiącu pobierz raport PDF.",
    steps: [
      { title: "Wybierz napęd i wpisz auto", desc: "Wybierz Benzynę, Diesel lub Elektryka (kWh/100 km) i wpisz markę oraz model auta." },
      { title: "Zapisuj kolejne tankowania", desc: "Po każdym tankowaniu wróć na stronę i dodaj wpis - historia zapisze się w Twojej przeglądarce." },
      { title: "Pobierz miesięczny raport PDF", desc: "Na koniec miesiąca wygeneruj zbiorczy raport kosztów paliwa i średniego spalania w A4 PDF/JPG." },
    ],
    proTip: "Dla najdokładniejszego pomiaru tankuj zawsze „do pełna” i wpisuj przejechany dystans od poprzedniego tankowania.",
  },
  "kalkulator-budowy-domu": {
    title: "Jak zaplanować budżet budowy domu w 6 etapach?",
    subtitle: "Od działki, architekta i przyłączy (prąd, woda, szambo) aż po wykończenie i ogrodzenie.",
    steps: [
      { title: "Ustaw metraż domu i koszty działki", desc: "Wpisz powierzchnię użytkową (m²) oraz koszty gruntu, geodety, projektu i pozwoleń." },
      { title: "Przejdź przez przyłącza i etapy budowy", desc: "Dostosuj szacunki mediów (studnia/wodociąg, prąd, szambo/oczyszczalnia), stanu surowego i wykończenia." },
      { title: "Dodaj rezerwę % i pobierz kosztorys PDF", desc: "Ustaw bufor bezpieczeństwa (10-15%) i wygeneruj pełny kosztorys z kosztem za 1 m² w PDF." },
    ],
    proTip: "Twój budżet zapisuje się w przeglądarce - możesz wracać do niego na każdym etapie budowy i aktualizować realne wydatki.",
  },
  "kalkulator-stawki-godzinowej": {
    title: "Jak wyliczyć minimalną stawkę godzinową na B2B?",
    subtitle: "Sprawdź, ile musisz fakturować za godzinę, uwzględniając ZUS, podatki, urlop i koszty stałe.",
    steps: [
      { title: "Określ cel „na rękę”", desc: "Wpisz kwotę netto, jaką chcesz mieć co miesiąc po opłaceniu wszystkich danin." },
      { title: "Ustaw realne godziny i dni urlopu", desc: "Podaj liczbę fakturowanych godzin dziennie, dni wolne oraz miesięczne koszty firmy i ZUS." },
      { title: "Pobierz kalkulację B2B do PDF", desc: "Otrzymasz stawkę godzinową netto/brutto oraz dniówkę gotową do negocjacji kontraktu." },
    ],
    proTip: "Nie licz 168 godzin fakturowanych w miesiącu - bezpieczny standard B2B po odliczeniu urlopu i administracji to ok. 135-145 h.",
  },
  "kalkulator-wynagrodzen": {
    title: "Jak przeliczyć wynagrodzenie Brutto → Netto w Polsce?",
    subtitle: "Umowa o pracę, zlecenie i dzieło - pełne rozbicie ZUS, 9% zdrowotnej, PIT-2, ulgi do 26 lat i PPK.",
    steps: [
      { title: "Wybierz rodzaj umowy i kwotę brutto", desc: "Przełącz między UoP, Umową Zlecenie lub Umową o Dzieło i wpisz wynagrodzenie miesięczne." },
      { title: "Zaznacz swoje ulgi i PPK", desc: "Włącz lub wyłącz PIT-2, ulgę dla młodych (do 26 lat), podwyższone KUP oraz wpłatę PPK." },
      { title: "Sprawdź koszt pracodawcy i pobierz PDF", desc: "Zobacz dokładnie ile trafia na konto, ile do ZUS/US oraz pełny koszt pracodawcy - eksportuj do PDF/JPG." },
    ],
    proTip: "Kalkulator ma charakter poglądowy - przy specyficznych ulgach (np. 50% KUP autorskie lub przekroczenie II progu) skonsultuj wynik z kadrami.",
  },
};
