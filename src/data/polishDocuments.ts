import { amountToPolishWords } from "@/lib/numberToPolishWords";

export type PolishDocSlug =
  | "umowa-najmu-mieszkania"
  | "najem-okazjonalny-pakiet"
  | "protokol-zdawczo-odbiorczy-mieszkania"
  | "wypowiedzenie-umowy"
  | "umowa-zlecenie-dzielo"
  | "pelnomocnictwo-upowaznienie"
  | "wezwanie-do-zaplaty"
  | "pokwitowanie-zadatku-zaliczki"
  | "reklamacja-towaru";

export type PolishDocCategory =
  | "nieruchomosci"
  | "praca-kadry"
  | "finanse-b2b"
  | "urzedy-prawo";

export type PolishDocLayout = "contract" | "letter" | "protocol" | "receipt";

export interface PolishDocField {
  key: string;
  label: string;
  group: "meta" | "partyA" | "partyB" | "details" | "amounts";
  type: "text" | "textarea" | "number" | "date" | "select";
  placeholder?: string;
  options?: string[];
  defaultValue: string;
  halfWidth?: boolean;
  /** Allow leaving blank with dotted line when "Zostaw wykropkowane" is toggled */
  blankablePartyB?: boolean;
}

export interface PolishDocPreset {
  id: string;
  label: string;
  values: Record<string, string>;
}

export interface PolishDocTemplate {
  slug: PolishDocSlug;
  title: string;
  shortTitle: string;
  hubTag: string;
  hubDesc: string;
  seoTitle: string;
  seoDescription: string;
  category: PolishDocCategory;
  layout: PolishDocLayout;
  docHeaderTitle: string;
  legalBasis: string;
  partyATitle: string;
  partyBTitle: string;
  signatureALabel: string;
  signatureBLabel: string;
  /** Optional guidance shown under the form */
  legalTip: string;
  /** Optional display label overrides per field group (does not affect field keys or saved drafts) */
  groupLabels?: Partial<Record<PolishDocField["group"], string>>;
  groupShortLabels?: Partial<Record<PolishDocField["group"], string>>;
  presets?: PolishDocPreset[];
  fields: PolishDocField[];
}

export interface BuiltDocSection {
  heading?: string;
  paragraphs: string[];
  keyValues?: Array<{ label: string; value: string }>;
}

export interface BuiltPolishDocument {
  city: string;
  date: string;
  docNumber: string;
  docTitle: string;
  docSubtitle?: string;
  partyATitle: string;
  partyALines: string[];
  partyBTitle: string;
  partyBLines: string[];
  sections: BuiltDocSection[];
  signatureALabel: string;
  signatureBLabel: string;
  hideSignatureB?: boolean;
}

const DOTS_LINE = "........................................................";
const DOTS_SHORT = "..........................";

function valOrDots(
  values: Record<string, string>,
  key: string,
  blankDots: boolean,
  fallbackDots = DOTS_LINE
): string {
  if (blankDots) return fallbackDots;
  const raw = (values[key] ?? "").trim();
  return raw || fallbackDots;
}

function parsePln(raw: string | undefined): number {
  if (!raw) return 0;
  const normalized = raw.replace(/\s+/g, "").replace(",", ".");
  const n = Number.parseFloat(normalized);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function formatPln(raw: string | undefined): string {
  const n = parsePln(raw);
  return `${new Intl.NumberFormat("pl-PL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)} zł`;
}

export const POLISH_DOC_TEMPLATES: PolishDocTemplate[] = [
  {
    slug: "umowa-najmu-mieszkania",
    title: "Umowa Najmu Mieszkania / Lokalu",
    shortTitle: "Umowa najmu",
    hubTag: "Nieruchomości · HIT",
    hubDesc:
      "Kompletna umowa najmu mieszkania lub pokoju: czynsz, media, kaucja zwrotna, okres wypowiedzenia i kwota słownie.",
    seoTitle: "Generator Umowy Najmu Mieszkania PDF i JPG - Wzór 2026 - CalcuPDF",
    seoDescription:
      "Generator umowy najmu mieszkania lub lokalu w formacie A4 PDF i JPG. Gotowe paragrafy KC, kaucja, opłaty za media oraz wariant z pustymi liniami na najemcę.",
    category: "nieruchomosci",
    layout: "contract",
    docHeaderTitle: "UMOWA NAJMU LOKALU MIESZKALNEGO",
    legalBasis:
      "Sporządzona na podstawie przepisów Kodeksu Cywilnego oraz Ustawy o ochronie praw lokatorów.",
    partyATitle: "WYNAJMUJĄCY (Właściciel)",
    partyBTitle: "NAJEMCA (Lokator)",
    signatureALabel: "Czytelny podpis Wynajmującego",
    signatureBLabel: "Czytelny podpis Najemcy",
    legalTip:
      "Wskazówka: Sporządź 2 egzemplarze oraz dołącz Protokół Zdawczo-Odbiorczy. Kaucja nie może przekraczać 12-krotności miesięcznego czynszu i podlega zwrotowi w ciągu 30 dni (art. 6 ust. 1 i 4 u.o.p.l.). Najem okazjonalny wymaga formy aktu notarialnego. Zgodnie z zasadą minimalizacji RODO weryfikuj dowód bez niepotrzebnego kserowania.",
    presets: [
      {
        id: "czas-okreslony",
        label: "Na 12 miesięcy (standard)",
        values: {
          contractType: "na czas określony (12 miesięcy)",
          rentPeriodEnd: "po upływie 12 miesięcy (wcześniejsze wypowiedzenie możliwe tylko w wypadkach wskazanych w umowie - art. 673 § 3 KC)",
        },
      },
      {
        id: "czas-nieokreslony",
        label: "Na czas nieokreślony",
        values: {
          contractType: "na czas nieokreślony",
          rentPeriodEnd: "z zachowaniem 1-miesięcznego okresu wypowiedzenia",
        },
      },
    ],
    fields: [
      { key: "city", label: "Miejscowość", group: "meta", type: "text", defaultValue: "Warszawa", halfWidth: true },
      { key: "date", label: "Data zawarcia", group: "meta", type: "date", defaultValue: "2026-12-20", halfWidth: true },
      { key: "landlordName", label: "Imię i nazwisko Wynajmującego", group: "partyA", type: "text", defaultValue: "Marek Wiśniewski" },
      { key: "landlordAddress", label: "Adres zamieszkania", group: "partyA", type: "text", defaultValue: "ul. Mokotowska 42/8, 00-543 Warszawa" },
      { key: "landlordId", label: "PESEL i nr dowodu", group: "partyA", type: "text", defaultValue: "PESEL 81041209876, dowód ABC 445566" },
      { key: "tenantName", label: "Imię i nazwisko Najemcy", group: "partyB", type: "text", defaultValue: "Karolina Zielińska", blankablePartyB: true },
      { key: "tenantAddress", label: "Adres zameldowania / korespondencyjny", group: "partyB", type: "text", defaultValue: "ul. Lipowa 12, 20-020 Lublin", blankablePartyB: true },
      { key: "tenantId", label: "PESEL i nr dowodu", group: "partyB", type: "text", defaultValue: "PESEL 94081912345, dowód DEF 778899", blankablePartyB: true },
      { key: "propertyAddress", label: "Adres wynajmowanego lokalu", group: "details", type: "text", defaultValue: "ul. KEN 95 m. 18, 02-777 Warszawa" },
      { key: "propertyDesc", label: "Powierzchnia i pomieszczenia", group: "details", type: "text", defaultValue: "48,5 m² (2 pokoje, kuchnia, łazienka, balkon oraz miejsce postojowe nr 14)" },
      { key: "contractType", label: "Czas trwania najmu", group: "details", type: "text", defaultValue: "na czas określony (12 miesięcy)", halfWidth: true },
      { key: "rentPeriodEnd", label: "Zasady zakończenia / wypowiedzenia", group: "details", type: "text", defaultValue: "po upływie 12 miesięcy od dnia wydania lokalu", halfWidth: true },
      { key: "rentPln", label: "Czynsz najmu miesięcznie (zł)", group: "amounts", type: "number", defaultValue: "3200", halfWidth: true },
      { key: "adminFeePln", label: "Czynsz administracyjny + zaliczki (zł)", group: "amounts", type: "number", defaultValue: "750", halfWidth: true },
      { key: "depositPln", label: "Kaucja zwrotna (zł)", group: "amounts", type: "number", defaultValue: "4000", halfWidth: true },
      { key: "payDay", label: "Termin płatności (dzień miesiąca)", group: "amounts", type: "text", defaultValue: "do 10. dnia każdego miesiąca", halfWidth: true },
      { key: "bankAccount", label: "Numer rachunku bankowego (IBAN)", group: "amounts", type: "text", defaultValue: "PL 12 1020 1026 0000 1234 5678 9012" },
    ],
  },

  {
    slug: "najem-okazjonalny-pakiet",
    title: "Umowa Najmu Okazjonalnego + Załączniki (art. 19a)",
    shortTitle: "Najem okazjonalny",
    hubTag: "Nieruchomości · 2026",
    hubDesc:
      "Umowa najmu okazjonalnego lokalu mieszkalnego wraz ze wskazaniem lokalu zastępczego i oświadczeniem jego właściciela (wymaga aktu notarialnego).",
    seoTitle: "Najem Okazjonalny - Umowa i Załączniki PDF A4 (art. 19a) - CalcuPDF",
    seoDescription:
      "Generator umowy najmu okazjonalnego lokalu mieszkalnego wg art. 19a u.o.p.l. wraz ze wskazaniem lokalu zastępczego i oświadczeniem właściciela do druku A4.",
    category: "nieruchomosci",
    layout: "contract",
    docHeaderTitle: "UMOWA NAJMU OKAZJONALNEGO LOKALU MIESZKALNEGO",
    legalBasis:
      "Sporządzona na podstawie art. 19a-19e ustawy z dnia 21 czerwca 2001 r. o ochronie praw lokatorów.",
    partyATitle: "WYNAJMUJĄCY (Właściciel)",
    partyBTitle: "NAJEMCA (Lokator)",
    signatureALabel: "Czytelny podpis Wynajmującego",
    signatureBLabel: "Czytelny podpis Najemcy",
    legalTip:
      "Ważne (art. 19a u.o.p.l.): Najem okazjonalny może zawrzeć wyłącznie właściciel będący osobą fizyczną nieprowadzącą działalności gospodarczej w zakresie wynajmowania lokali. Do ważności niezbędne są: 1) oświadczenie najemcy w formie aktu notarialnego o poddaniu się egzekucji (art. 777 § 1 pkt 4 KPC), 2) wskazanie lokalu zastępczego, 3) oświadczenie właściciela tego lokalu (na żądanie wynajmującego z podpisem notarialnie poświadczonym), oraz 4) zgłoszenie umowy do urzędu skarbowego w ciągu 14 dni od rozpoczęcia najmu (art. 19b). Kaucja nie może przekraczać 6-krotności miesięcznego czynszu (art. 19a ust. 4).",
    fields: [
      { key: "city", label: "Miejscowość", group: "meta", type: "text", defaultValue: "Warszawa", halfWidth: true },
      { key: "date", label: "Data zawarcia", group: "meta", type: "date", defaultValue: "2026-12-20", halfWidth: true },
      { key: "landlordName", label: "Imię i nazwisko Wynajmującego", group: "partyA", type: "text", defaultValue: "Marek Wiśniewski" },
      { key: "landlordAddress", label: "Adres zamieszkania", group: "partyA", type: "text", defaultValue: "ul. Mokotowska 42/8, 00-543 Warszawa" },
      { key: "landlordId", label: "PESEL i nr dowodu", group: "partyA", type: "text", defaultValue: "PESEL 81041209876, dowód ABC 445566" },
      { key: "tenantName", label: "Imię i nazwisko Najemcy", group: "partyB", type: "text", defaultValue: "Karolina Zielińska", blankablePartyB: true },
      { key: "tenantAddress", label: "Adres korespondencyjny", group: "partyB", type: "text", defaultValue: "ul. Lipowa 12, 20-020 Lublin", blankablePartyB: true },
      { key: "tenantId", label: "PESEL i nr dowodu", group: "partyB", type: "text", defaultValue: "PESEL 94081912345, dowód DEF 778899", blankablePartyB: true },
      { key: "propertyAddress", label: "Adres wynajmowanego lokalu", group: "details", type: "text", defaultValue: "ul. KEN 95 m. 18, 02-777 Warszawa" },
      { key: "propertyDesc", label: "Powierzchnia i opis lokalu", group: "details", type: "text", defaultValue: "48,5 m² (2 pokoje, kuchnia, łazienka, balkon)" },
      { key: "fallbackAddress", label: "Adres lokalu zastępczego (załącznik)", group: "details", type: "text", defaultValue: "ul. Lipowa 12, 20-020 Lublin" },
      { key: "fallbackOwner", label: "Właściciel lokalu zastępczego", group: "details", type: "text", defaultValue: "Jan i Anna Zielińscy (współwłaściciele)" },
      { key: "durationYears", label: "Czas oznaczony (maks. 10 lat)", group: "details", type: "text", defaultValue: "12 miesięcy (od 01.01.2027 do 31.12.2027)", halfWidth: true },
      { key: "payDay", label: "Termin płatności czynszu", group: "amounts", type: "text", defaultValue: "do 10. dnia każdego miesiąca", halfWidth: true },
      { key: "rentPln", label: "Czynsz najmu miesięcznie (zł)", group: "amounts", type: "number", defaultValue: "3400", halfWidth: true },
      { key: "adminFeePln", label: "Opłaty administracyjne + media (zł)", group: "amounts", type: "number", defaultValue: "750", halfWidth: true },
      { key: "depositPln", label: "Kaucja (maks. 6× czynsz, zł)", group: "amounts", type: "number", defaultValue: "6800", halfWidth: true },
      { key: "bankAccount", label: "Numer rachunku bankowego (IBAN)", group: "amounts", type: "text", defaultValue: "PL 12 1020 1026 0000 1234 5678 9012" },
    ],
  },

  {
    slug: "protokol-zdawczo-odbiorczy-mieszkania",
    title: "Protokół Zdawczo-Odbiorczy Mieszkania",
    shortTitle: "Protokół lokalu",
    hubTag: "Najem / Zakup",
    hubDesc:
      "Obowiązkowy załącznik przy przekazaniu lub zwrocie mieszkania: liczniki prądu, wody, gazu, klucze oraz stan wyposażenia.",
    seoTitle: "Protokół Zdawczo-Odbiorczy Mieszkania A4 PDF - Liczniki i Klucze - CalcuPDF",
    seoDescription:
      "Generator protokołu zdawczo-odbiorczego mieszkania ze stanem liczników (prąd, woda, gaz, CO), listą kluczy i uwagami do stanu lokalu.",
    category: "nieruchomosci",
    layout: "protocol",
    docHeaderTitle: "PROTOKÓŁ ZDAWCZO-ODBIORCZY LOKALU",
    legalBasis:
      "Załącznik sporządzony zgodnie z art. 6c ustawy o ochronie praw lokatorów, dokumentujący stan lokalu, wyposażenie i wskazania liczników.",
    partyATitle: "PRZEKAZUJĄCY",
    partyBTitle: "ODBIERAJĄCY",
    signatureALabel: "Podpis Przekazującego",
    signatureBLabel: "Podpis Odbierającego",
    groupLabels: { amounts: "Stany liczników" },
    groupShortLabels: { amounts: "Liczniki" },
    legalTip:
      "Wskazówka (art. 6c u.o.p.l.): Przed wydaniem lokalu najemcy strony mają ustawowy obowiązek sporządzić protokół określający stan techniczny i stopień zużycia instalacji oraz urządzeń - stanowi on podstawę rozliczenia przy zwrocie lokalu. Zrób również zdjęcia telefonem wszystkich liczników w dniu przekazania.",
    presets: [
      {
        id: "wydanie-najem",
        label: "Wydanie mieszkania najemcy",
        values: { handoverReason: "Wydanie lokalu Najemcy na początku umowy najmu" },
      },
      {
        id: "zwrot-lokalu",
        label: "Zwrot mieszkania po najmie",
        values: { handoverReason: "Zwrot lokalu Właścicielowi po zakończeniu najmu" },
      },
    ],
    fields: [
      { key: "city", label: "Miejscowość", group: "meta", type: "text", defaultValue: "Kraków", halfWidth: true },
      { key: "date", label: "Data przekazania", group: "meta", type: "date", defaultValue: "2026-12-20", halfWidth: true },
      { key: "handoverReason", label: "Cel protokołu", group: "meta", type: "text", defaultValue: "Wydanie lokalu Najemcy na początku umowy najmu" },
      { key: "propertyAddress", label: "Adres lokalu", group: "details", type: "text", defaultValue: "ul. Mogilska 65/12, 31-545 Kraków" },
      { key: "partyAName", label: "Imię i nazwisko Przekazującego", group: "partyA", type: "text", defaultValue: "Tomasz Nowak" },
      { key: "partyAContact", label: "Telefon / PESEL Przekazującego", group: "partyA", type: "text", defaultValue: "tel. 600 123 456" },
      { key: "partyBName", label: "Imię i nazwisko Odbierającego", group: "partyB", type: "text", defaultValue: "Anna Kowalczyk", blankablePartyB: true },
      { key: "partyBContact", label: "Telefon / PESEL Odbierającego", group: "partyB", type: "text", defaultValue: "tel. 501 987 654", blankablePartyB: true },
      { key: "meterPower", label: "Licznik energii elektrycznej (kWh / nr)", group: "amounts", type: "text", defaultValue: "14 280,5 kWh (licznik nr 884210)", halfWidth: true },
      { key: "meterColdWater", label: "Wodomierz zimnej wody (m³)", group: "amounts", type: "text", defaultValue: "245,12 m³", halfWidth: true },
      { key: "meterHotWater", label: "Wodomierz ciepłej wody (m³)", group: "amounts", type: "text", defaultValue: "118,40 m³", halfWidth: true },
      { key: "meterGasHeat", label: "Gaz / Ciepłomierz CO (m³ / GJ)", group: "amounts", type: "text", defaultValue: "1 042,0 m³ / 18,4 GJ", halfWidth: true },
      { key: "keysList", label: "Przekazane klucze, piloty i karty", group: "details", type: "text", defaultValue: "2 komplety kluczy do drzwi, 2 pestki do domofonu, 1 pilot do bramy garażowej" },
      { key: "equipmentNotes", label: "Stan lokalu, wyposażenie i uwagi", group: "details", type: "textarea", defaultValue: "Ściany świeżo malowane, brak uszkodzeń. Wyposażenie sprawne: pralka Bosch, lodówka Samsung, płyta indukcyjna, piekarnik, zmywarka, stół + 4 krzesła, sofa." },
    ],
  },

  {
    slug: "wypowiedzenie-umowy",
    title: "Wypowiedzenie Umowy (Praca / Zlecenie / Najem / B2B)",
    shortTitle: "Wypowiedzenie",
    hubTag: "Kadry i Umowy · HIT",
    hubDesc:
      "Gotowe pismo wypowiadające umowę o pracę (KP art. 30), zlecenie, najem mieszkania lub umowę usługową / abonament z okresem wypowiedzenia.",
    seoTitle: "Wypowiedzenie Umowy o Pracę, Zlecenia i Najmu PDF - Wzór 2026 - CalcuPDF",
    seoDescription:
      "Szybki generator wypowiedzenia umowy o pracę za porozumieniem stron lub z zachowaniem okresu wypowiedzenia, umowy zlecenia, najmu oraz B2B do druku A4.",
    category: "praca-kadry",
    layout: "letter",
    docHeaderTitle: "WYPOWIEDZENIE UMOWY",
    legalBasis:
      "Pismo składane w dwóch jednobrzmiących egzemplarzach (jeden dla strony składającej z potwierdzeniem odbioru).",
    partyATitle: "SKŁADAJĄCY WYPOWIEDZENIE",
    partyBTitle: "ADRESAT (Pracodawca / Kontrahent)",
    signatureALabel: "Czytelny podpis Składającego",
    signatureBLabel: "Potwierdzenie odbioru (data i podpis)",
    legalTip:
      "Wskazówka: Zasada, że okres wypowiedzenia w miesiącach kończy się w ostatnim dniu miesiąca, a w tygodniach - w sobotę (art. 30 § 2¹ KP), dotyczy wyłącznie umowy o pracę. W umowach cywilnoprawnych (najem, zlecenie, B2B) terminy liczy się wg art. 112 KC lub treści umowy. Gdy umowę o pracę wypowiada pracodawca, musi wskazać przyczynę oraz pouczenie o 21-dniowym terminie odwołania do sądu pracy (art. 30 § 4-5 KP).",
    presets: [
      {
        id: "uop-wypowiedzenie",
        label: "Umowa o pracę (okres wypowiedzenia)",
        values: {
          docKind: "Rozwiązanie umowy o pracę za wypowiedzeniem",
          contractRef: "umowę o pracę zawartą w dniu 01.03.2023 r.",
          noticePeriod: "z zachowaniem 3-miesięcznego okresu wypowiedzenia, który upłynie w dniu 31.03.2027 r.",
          extraRequest: "Proszę o wystawienie świadectwa pracy w ustawowym terminie oraz rozliczenie niewykorzystanego urlopu wypoczynkowego. (Jeżeli wypowiedzenie składa pracodawca, należy dopisać przyczynę wypowiedzenia oraz pouczenie o odwołaniu do sądu pracy w terminie 21 dni.)",
        },
      },
      {
        id: "porozumienie-stron",
        label: "Za porozumieniem stron",
        values: {
          docKind: "Wniosek o rozwiązanie umowy za porozumieniem stron",
          contractRef: "umowę o pracę zawartą w dniu 01.03.2023 r.",
          noticePeriod: "na mocy porozumienia stron z dniem 31.01.2027 r.",
          extraRequest: "Zwracam się z uprzejmą prośbą o wyrażenie zgody na rozwiązanie stosunku pracy we wskazanym terminie.",
        },
      },
      {
        id: "wypowiedzenie-najmu-uslug",
        label: "Najem / Usługa / Abonament",
        values: {
          docKind: "Wypowiedzenie umowy najmu / świadczenia usług",
          contractRef: "umowę nr U/2025/14 zawartą w dniu 15.05.2025 r.",
          noticePeriod: "z zachowaniem 1-miesięcznego okresu wypowiedzenia ze skutkiem na koniec miesiąca kalendarzowego",
          extraRequest: "Proszę o pisemne potwierdzenie przyjęcia wypowiedzenia oraz ustalenie terminu końcowego rozliczenia.",
        },
      },
    ],
    fields: [
      { key: "city", label: "Miejscowość", group: "meta", type: "text", defaultValue: "Gdańsk", halfWidth: true },
      { key: "date", label: "Data pisma", group: "meta", type: "date", defaultValue: "2026-12-20", halfWidth: true },
      { key: "senderName", label: "Imię i nazwisko / Firma składającego", group: "partyA", type: "text", defaultValue: "Piotr Mazur" },
      { key: "senderAddress", label: "Adres zamieszkania / siedziby", group: "partyA", type: "text", defaultValue: "ul. Grunwaldzka 112/4, 80-244 Gdańsk" },
      { key: "recipientName", label: "Adresat (Pracodawca / Firma / Wynajmujący)", group: "partyB", type: "text", defaultValue: "Nordic Logistics Sp. z o.o.", blankablePartyB: true },
      { key: "recipientAddress", label: "Adres adresata", group: "partyB", type: "text", defaultValue: "ul. Portowa 18, 81-350 Gdynia", blankablePartyB: true },
      { key: "docKind", label: "Nagłówek pisma", group: "details", type: "text", defaultValue: "Rozwiązanie umowy o pracę za wypowiedzeniem" },
      { key: "contractRef", label: "Wypowiadana umowa (typ i data zawarcia)", group: "details", type: "text", defaultValue: "umowę o pracę zawartą w dniu 01.03.2023 r." },
      { key: "noticePeriod", label: "Okres wypowiedzenia / termin zakończenia", group: "details", type: "text", defaultValue: "z zachowaniem 3-miesięcznego okresu wypowiedzenia, który upłynie w dniu 31.03.2027 r." },
      { key: "extraRequest", label: "Dodatkowe prośby (np. urlop, kaucja, rozliczenie)", group: "details", type: "textarea", defaultValue: "Proszę o wystawienie świadectwa pracy w ustawowym terminie oraz rozliczenie niewykorzystanego urlopu wypoczynkowego." },
    ],
  },

  {
    slug: "umowa-zlecenie-dzielo",
    title: "Umowa Zlecenie / Umowa o Dzieło",
    shortTitle: "Zlecenie / Dzieło",
    hubTag: "Praca i B2C / B2B",
    hubDesc:
      "Najpopularniejsza umowa elastycznej współpracy w Polsce: do wyboru Umowa Zlecenie (art. 734 KC) lub Umowa o Dzieło (art. 627 KC) z wynagrodzeniem słownie.",
    seoTitle: "Generator Umowy Zlecenia i Umowy o Dzieło A4 PDF 2026 - CalcuPDF",
    seoDescription:
      "Wygeneruj czystą umowę zlecenie lub umowę o dzieło zgodną z polskim Kodeksem Cywilnym - z zakresem prac, terminem, stawką brutto/netto słownie i eksportem PDF.",
    category: "praca-kadry",
    layout: "contract",
    docHeaderTitle: "UMOWA ZLECENIE / O DZIEŁO",
    legalBasis:
      "Sporządzona na podstawie Kodeksu Cywilnego (art. 734 i nast. dla Zlecenia lub art. 627 i nast. dla Dzieła).",
    partyATitle: "ZLECAJĄCY / ZAMAWIAJĄCY",
    partyBTitle: "ZLECENIOBIORCA / WYKONAWCA",
    signatureALabel: "Podpis Zlecającego / Zamawiającego",
    signatureBLabel: "Podpis Zleceniobiorcy / Wykonawcy",
    legalTip:
      "Wskazówka: Dla Umowy Zlecenia (art. 8a-8b ustawy o minimalnym wynagrodzeniu) obowiązuje minimalna stawka godzinowa (2026: 31,40 zł brutto/h) i potwierdzanie liczby godzin. Nową Umowę o Dzieło zgłoś w ZUS na formularzu RUD w ciągu 7 dni (jeśli nie zawierasz jej z własnym pracodawcą). Przeniesienie majątkowych praw autorskich wymaga formy pisemnej pod rygorem nieważności i wskazania pól eksploatacji (art. 41 i 53 pr. aut.).",
    presets: [
      {
        id: "zlecenie",
        label: "Umowa Zlecenie (art. 734 KC)",
        values: {
          contractMode: "Umowa Zlecenie",
          scopeOfWork: "Świadczenie usług wsparcia administracyjnego, przygotowywanie raportów tygodniowych oraz koordynacja korespondencji biurowej zgodnie z wytycznymi Zlecającego.",
          ipClause: "Bez przeniesienia majątkowych praw autorskich - wykonywanie czynności starannego działania. Strony potwierdzają liczbę godzin wykonania zlecenia przed wypłatą wynagrodzenia (min. stawka godzinowa 2026: 31,40 zł brutto/h).",
        },
      },
      {
        id: "dzielo",
        label: "Umowa o Dzieło + prawa autorskie",
        values: {
          contractMode: "Umowa o Dzieło",
          scopeOfWork: "Wykonanie kompletnego projektu graficznego strony firmowej (5 widoków w formacie PDF/PNG) oraz przekazanie plików źródłowych Zamawiającemu.",
          ipClause: "Z chwilą zapłaty wynagrodzenia Wykonawca przenosi na Zamawiającego (w formie pisemnej - art. 53 pr. aut.) majątkowe prawa autorskie do Dzieła na polach eksploatacji: utrwalanie, zwielokrotnianie, rozpowszechnianie w sieci Internet oraz publiczne udostępnianie.",
        },
      },
    ],
    fields: [
      { key: "city", label: "Miejscowość", group: "meta", type: "text", defaultValue: "Wrocław", halfWidth: true },
      { key: "date", label: "Data zawarcia", group: "meta", type: "date", defaultValue: "2026-12-20", halfWidth: true },
      { key: "contractMode", label: "Rodzaj umowy", group: "meta", type: "select", options: ["Umowa Zlecenie", "Umowa o Dzieło"], defaultValue: "Umowa Zlecenie" },
      { key: "clientName", label: "Nazwa firmy / Imię i nazwisko Zlecającego", group: "partyA", type: "text", defaultValue: "Studio Kwadrat Sp. z o.o." },
      { key: "clientAddress", label: "Adres siedziby + NIP", group: "partyA", type: "text", defaultValue: "ul. Świdnicka 22, 50-068 Wrocław · NIP 897-111-22-33" },
      { key: "contractorName", label: "Imię i nazwisko Wykonawcy", group: "partyB", type: "text", defaultValue: "Jakub Kamiński", blankablePartyB: true },
      { key: "contractorDetails", label: "Adres i PESEL Wykonawcy", group: "partyB", type: "text", defaultValue: "ul. Oławska 15/7, 50-123 Wrocław · PESEL 92051408765", blankablePartyB: true },
      { key: "scopeOfWork", label: "Przedmiot umowy (zakres czynności / opis dzieła)", group: "details", type: "textarea", defaultValue: "Świadczenie usług wsparcia administracyjnego, przygotowywanie raportów tygodniowych oraz koordynacja korespondencji biurowej zgodnie z wytycznymi Zlecającego." },
      { key: "workPeriod", label: "Okres realizacji / termin oddania", group: "details", type: "text", defaultValue: "od 02.01.2027 r. do 31.03.2027 r." },
      { key: "feePln", label: "Wynagrodzenie brutto (zł)", group: "amounts", type: "number", defaultValue: "4500", halfWidth: true },
      { key: "paymentTerm", label: "Termin i forma płatności", group: "amounts", type: "text", defaultValue: "przelewem w terminie 7 dni po przedłożeniu rachunku", halfWidth: true },
      { key: "ipClause", label: "Kwestia praw autorskich / charakter prac", group: "details", type: "text", defaultValue: "Bez przeniesienia majątkowych praw autorskich - wykonywanie czynności starannego działania." },
    ],
  },

  {
    slug: "pelnomocnictwo-upowaznienie",
    title: "Pełnomocnictwo / Upoważnienie (Urząd, Poczta, Auto)",
    shortTitle: "Pełnomocnictwo",
    hubTag: "Urzędy i Sprawy",
    hubDesc:
      "Uniwersalne upoważnienie do załatwienia sprawy w Wydziale Komunikacji, Urzędzie Skarbowym, ZUS, na Poczcie lub w banku.",
    seoTitle: "Generator Pełnomocnictwa i Upoważnienia A4 PDF - Urzędy i Poczta - CalcuPDF",
    seoDescription:
      "Stwórz czytelne pełnomocnictwo ogólne lub szczególne (Wydział Komunikacji, US, ZUS, Poczta, odbiór dokumentów). Gotowy wydruk A4 z numerem dowodu i PESEL.",
    category: "urzedy-prawo",
    layout: "letter",
    docHeaderTitle: "PEŁNOMOCNICTWO / UPOWAŻNIENIE",
    legalBasis:
      "Udzielone na podstawie art. 98 i nast. Kodeksu Cywilnego oraz art. 32-33 Kodeksu Postępowania Administracyjnego.",
    partyATitle: "MOCODAWCA (Udzielający upoważnienia)",
    partyBTitle: "PEŁNOMOCNIK (Osoba upoważniona)",
    signatureALabel: "Czytelny podpis Mocodawcy",
    signatureBLabel: "Podpis Pełnomocnika (opcjonalnie)",
    legalTip:
      "Wskazówka: Z opłaty skarbowej 17 zł (ustawa o opłacie skarbowej) zwolnione jest pełnomocnictwo udzielone małżonkowi, wstępnemu (rodzice, dziadkowie), zstępnemu (dzieci, wnuki) lub rodzeństwu. Jeżeli czynność prawna wymaga szczególnej formy (np. aktu notarialnego), pełnomocnictwo musi zachować tę samą formę (art. 99 § 1 KC). Uwaga: w sprawach podatkowych przed Urzędem Skarbowym wymagane są urzędowe druki PPS-1 lub UPL-1.",
    presets: [
      {
        id: "wydzial-komunikacji",
        label: "Rejestracja samochodu (WK)",
        values: {
          scope: "reprezentowania mnie przed właściwym Wydziałem Komunikacji w sprawie rejestracji / przerejestrowania pojazdu marki Toyota Corolla (VIN SB1K93BE00E123456), odbioru dowodu rejestracyjnego, tablic rejestracyjnych oraz składania wszelkich podpisów i wniosków w tym zakresie.",
          relationship: "małżonek / osoba bliska (zwolnienie z opłaty skarbowej - stopień I)",
        },
      },
      {
        id: "poczta-dokumenty",
        label: "Odbiór korespondencji i dokumentów",
        values: {
          scope: "odbioru w moim imieniu przesyłek pocztowych, listów poleconych, paczek, zaświadczeń oraz dokumentów w urzędach i instytucjach, a także pokwitowania ich odbioru.",
          relationship: "osoba upoważniona",
        },
      },
    ],
    fields: [
      { key: "city", label: "Miejscowość", group: "meta", type: "text", defaultValue: "Poznań", halfWidth: true },
      { key: "date", label: "Data wystawienia", group: "meta", type: "date", defaultValue: "2026-12-20", halfWidth: true },
      { key: "principalName", label: "Imię i nazwisko Mocodawcy", group: "partyA", type: "text", defaultValue: "Katarzyna Wójcik" },
      { key: "principalAddress", label: "Adres zamieszkania Mocodawcy", group: "partyA", type: "text", defaultValue: "ul. Półwiejska 19/5, 61-885 Poznań" },
      { key: "principalId", label: "PESEL i nr dowodu Mocodawcy", group: "partyA", type: "text", defaultValue: "PESEL 87032511223, dowód XYZ 334455" },
      { key: "agentName", label: "Imię i nazwisko Pełnomocnika", group: "partyB", type: "text", defaultValue: "Michał Wójcik", blankablePartyB: true },
      { key: "agentAddress", label: "Adres zamieszkania Pełnomocnika", group: "partyB", type: "text", defaultValue: "ul. Półwiejska 19/5, 61-885 Poznań", blankablePartyB: true },
      { key: "agentId", label: "PESEL i nr dowodu Pełnomocnika", group: "partyB", type: "text", defaultValue: "PESEL 85110999887, dowód KLM 667788", blankablePartyB: true },
      { key: "scope", label: "Zakres upoważnienia (do czego upoważniasz)", group: "details", type: "textarea", defaultValue: "reprezentowania mnie przed właściwym Wydziałem Komunikacji w sprawie rejestracji / przerejestrowania pojazdu oraz odbioru dowodu rejestracyjnego, tablic rejestracyjnych i składania niezbędnych podpisów." },
      { key: "relationship", label: "Stopień pokrewieństwa (do opłaty skarbowej)", group: "details", type: "text", defaultValue: "małżonek / osoba z najbliższej rodziny" },
      { key: "validity", label: "Ważność pełnomocnictwa", group: "details", type: "text", defaultValue: "aż do odwołania / do czasu zakończenia wskazanej sprawy" },
    ],
  },

  {
    slug: "wezwanie-do-zaplaty",
    title: "Przedsądowe Wezwanie do Zapłaty",
    shortTitle: "Wezwanie do zapłaty",
    hubTag: "Windykacja B2B",
    hubDesc:
      "Skuteczne pismo dla firm i osób prywatnych po przekroczeniu terminu płatności faktury lub umowy - z kwotą główną, terminem 7 dni i rachunkiem.",
    seoTitle: "Przedsądowe Wezwanie do Zapłaty PDF - Generator B2B 2026 - CalcuPDF",
    seoDescription:
      "Generator przedsądowego wezwania do zapłaty przeterminowanej faktury lub należności z umowy. Kwota słownie, termin 7 dni i ostrzeżenie o KRD/sądzie.",
    category: "finanse-b2b",
    layout: "letter",
    docHeaderTitle: "PRZEDSĄDOWE WEZWANIE DO ZAPŁATY",
    legalBasis:
      "Stanowi próbę polubownego załatwienia sporu w rozumieniu przepisów Kodeksu Postępowania Cywilnego.",
    partyATitle: "WIERZYCIEL (Wzywający do zapłaty)",
    partyBTitle: "DŁUŻNIK (Adresat wezwania)",
    signatureALabel: "Podpis Wierzyciela / Pieczęć firmy",
    signatureBLabel: "Potwierdzenie odbioru (opcjonalnie)",
    legalTip:
      "Wskazówka: Wyślij pismo listem poleconym za potwierdzeniem odbioru (ZPO) oraz jako PDF na e-mail z umowy (dowód próby polubownej wg art. 187 § 1 pkt 3 KPC). W relacjach B2B możesz naliczać odsetki ustawowe za opóźnienie w transakcjach handlowych oraz rekompensatę 40 / 70 / 100 EUR (art. 7 i 10 ustawy z 8.03.2013 r.). Wpis do BIG/KRD wymaga spełnienia ustawowych progów (min. 200 zł dla konsumenta / 500 zł dla firmy, min. 30 dni po terminie oraz min. 30 dni od doręczenia wezwania z ostrzeżeniem).",
    fields: [
      { key: "city", label: "Miejscowość", group: "meta", type: "text", defaultValue: "Warszawa", halfWidth: true },
      { key: "date", label: "Data wystawienia", group: "meta", type: "date", defaultValue: "2026-12-20", halfWidth: true },
      { key: "creditorName", label: "Nazwa firmy / Imię i nazwisko Wierzyciela", group: "partyA", type: "text", defaultValue: "TechnoBud Usługi Remontowe Jan Kaczmarek" },
      { key: "creditorAddress", label: "Adres i NIP Wierzyciela", group: "partyA", type: "text", defaultValue: "ul. Puławska 180, 02-670 Warszawa · NIP 521-334-55-66" },
      { key: "debtorName", label: "Nazwa firmy / Imię i nazwisko Dłużnika", group: "partyB", type: "text", defaultValue: "Omega Inwestycje Sp. z o.o.", blankablePartyB: true },
      { key: "debtorAddress", label: "Adres i NIP Dłużnika", group: "partyB", type: "text", defaultValue: "ul. Prosta 51, 00-838 Warszawa · NIP 527-222-11-00", blankablePartyB: true },
      { key: "invoiceRef", label: "Podstawa długu (nr faktury / umowy i pierwotny termin)", group: "details", type: "text", defaultValue: "Faktura VAT nr FV/2026/10/014 z dnia 20.10.2026 r. (termin płatności minął 03.11.2026 r.)" },
      { key: "amountPln", label: "Kwota zaległości głównej (zł)", group: "amounts", type: "number", defaultValue: "6850", halfWidth: true },
      { key: "deadlineDays", label: "Dodatkowy termin na spłatę (dni)", group: "amounts", type: "text", defaultValue: "7 dni", halfWidth: true },
      { key: "bankAccount", label: "Numer konta do wpłaty", group: "amounts", type: "text", defaultValue: "PL 44 1140 2004 0000 3102 8899 0011" },
    ],
  },

  {
    slug: "pokwitowanie-zadatku-zaliczki",
    title: "Pokwitowanie Zadatku / Zaliczki / Gotówki (KW)",
    shortTitle: "Pokwitowanie KW",
    hubTag: "Bezpieczna gotówka",
    hubDesc:
      "Niezbędne przy wręczaniu gotówki za auto, remont, mieszkanie lub rezerwację - z wyraźnym rozróżnieniem ZADATEK (art. 394 KC) lub ZALICZKA.",
    seoTitle: "Pokwitowanie Odbioru Zadatku, Zaliczki i Gotówki A4 PDF - CalcuPDF",
    seoDescription:
      "Wygeneruj prawnie czytelne pokwitowanie odbioru gotówki, zadatku (art. 394 KC) lub zaliczki. Kwota słownie, cel wpłaty oraz podpisy obu stron w PDF.",
    category: "finanse-b2b",
    layout: "receipt",
    docHeaderTitle: "POKWITOWANIE ODBIORU GOTÓWKI (ZADATEK / ZALICZKA)",
    legalBasis:
      "Dokument potwierdzający przyjęcie środków pieniężnych zgodnie z art. 462 Kodeksu Cywilnego.",
    partyATitle: "PRZYJMUJĄCY GOTÓWKĘ (Wystawiający)",
    partyBTitle: "WPŁACAJĄCY",
    signatureALabel: "Czytelny podpis Przyjmującego gotówkę",
    signatureBLabel: "Czytelny podpis Wpłacającego",
    legalTip:
      "Wskazówka: Zadatek (art. 394 KC) przepada albo podlega zwrotowi w podwójnej wysokości, gdy niewykonanie umowy jest zawinione przez jedną ze stron. Jeśli umowę rozwiązano za zgodą obu stron lub z przyczyn niezawinionych (art. 394 § 3 KC), zadatek zwraca się w nominalnej wysokości - podobnie jak zaliczkę. Uwaga B2B: w transakcjach między przedsiębiorcami obowiązuje limit płatności gotówkowych 15 000 zł brutto (art. 19 ustawy Prawo przedsiębiorców).",
    presets: [
      {
        id: "zadatek",
        label: "Zadatek (art. 394 KC)",
        values: { paymentKind: "ZADATEK (na podstawie art. 394 Kodeksu Cywilnego)" },
      },
      {
        id: "zaliczka",
        label: "Zaliczka zwrotna",
        values: { paymentKind: "ZALICZKA na poczet przyszłego rozliczenia" },
      },
    ],
    fields: [
      { key: "city", label: "Miejscowość", group: "meta", type: "text", defaultValue: "Łódź", halfWidth: true },
      { key: "date", label: "Data wpłaty", group: "meta", type: "date", defaultValue: "2026-12-20", halfWidth: true },
      { key: "paymentKind", label: "Charakter wpłaty", group: "meta", type: "select", options: ["ZADATEK (na podstawie art. 394 Kodeksu Cywilnego)", "ZALICZKA na poczet przyszłego rozliczenia", "POKWITOWANIE zapłaty końcowej gotówką"], defaultValue: "ZADATEK (na podstawie art. 394 Kodeksu Cywilnego)" },
      { key: "receiverName", label: "Imię i nazwisko Przyjmującego", group: "partyA", type: "text", defaultValue: "Rafał Dąbrowski" },
      { key: "receiverId", label: "Adres i PESEL / nr dowodu Przyjmującego", group: "partyA", type: "text", defaultValue: "ul. Piotrkowska 120, 90-006 Łódź · PESEL 83071500912" },
      { key: "payerName", label: "Imię i nazwisko Wpłacającego", group: "partyB", type: "text", defaultValue: "Krzysztof Lewandowski", blankablePartyB: true },
      { key: "payerId", label: "Adres i PESEL / nr dowodu Wpłacającego", group: "partyB", type: "text", defaultValue: "ul. Zachodnia 44, 91-065 Łódź · PESEL 89012233445", blankablePartyB: true },
      { key: "amountPln", label: "Wpłacona kwota (zł)", group: "amounts", type: "number", defaultValue: "2000", halfWidth: true },
      { key: "totalPricePln", label: "Całkowita ustalona cena zakupu / usługi (zł)", group: "amounts", type: "number", defaultValue: "45000", halfWidth: true },
      { key: "purpose", label: "Na poczet czego (opis przedmiotu / usługi / termin)", group: "details", type: "textarea", defaultValue: "rezerwacja oraz poczet ceny zakupu samochodu osobowego Skoda Octavia (VIN TMBJJ7NE4K0123456), z terminem zawarcia umowy przyrzeczonej do dnia 30.12.2026 r." },
    ],
  },

  {
    slug: "reklamacja-towaru",
    title: "Reklamacja Towaru / Niezgodność z Umową",
    shortTitle: "Reklamacja towaru",
    hubTag: "Prawa Konsumenta",
    hubDesc:
      "Zgłoszenie wady produktu lub usługi z żądaniem naprawy, wymiany, obniżenia ceny lub zwrotu pieniędzy na podstawie Ustawy o prawach konsumenta.",
    seoTitle: "Generator Reklamacji Towaru A4 PDF - Niezgodność z Umową 2026 - CalcuPDF",
    seoDescription:
      "Gotowy wzór reklamacji wadliwego towaru ze sklepu lub internetu na podstawie Ustawy o prawach konsumenta (14 dni na odpowiedź sprzedawcy) w formacie PDF.",
    category: "urzedy-prawo",
    layout: "letter",
    docHeaderTitle: "REKLAMACJA TOWARU (NIEZGODNOŚĆ Z UMOWĄ)",
    legalBasis:
      "Zgłoszenie na podstawie Ustawy o prawach konsumenta (art. 43a i nast.) / Rękojmi Kodeksu Cywilnego.",
    partyATitle: "KUPUJĄCY (Reklamujący)",
    partyBTitle: "SPRZEDAWCA (Sklep / Firma)",
    signatureALabel: "Czytelny podpis Kupującego",
    signatureBLabel: "Data przyjęcia i podpis Sprzedawcy",
    legalTip:
      "Wskazówka: Konsument (oraz przedsiębiorca JDG przy zakupie niezawodowym - art. 7aa) w pierwszej kolejności żąda naprawy albo wymiany towaru (art. 43d ustawy o prawach konsumenta). Obniżenie ceny lub odstąpienie od umowy przysługuje w sytuacjach z art. 43e (np. odmowa, bezskuteczna naprawa lub istotna niezgodność). Odpowiedzialność sprzedawcy trwa 2 lata (art. 43c), a brak odpowiedzi w 14 dni kalendarzowych oznacza uznanie reklamacji (art. 7a ust. 1). W typowych relacjach B2B stosuje się rękojmię z art. 556 KC.",
    fields: [
      { key: "city", label: "Miejscowość", group: "meta", type: "text", defaultValue: "Katowice", halfWidth: true },
      { key: "date", label: "Data zgłoszenia", group: "meta", type: "date", defaultValue: "2026-12-20", halfWidth: true },
      { key: "buyerName", label: "Imię i nazwisko Kupującego", group: "partyA", type: "text", defaultValue: "Magdalena Szymańska" },
      { key: "buyerContact", label: "Adres i telefon / e-mail Kupującego", group: "partyA", type: "text", defaultValue: "ul. Chorzowska 12/3, 40-101 Katowice · tel. 609 554 332" },
      { key: "sellerName", label: "Nazwa Sklepu / Sprzedawcy", group: "partyB", type: "text", defaultValue: "ElectroMarket Sp. z o.o." },
      { key: "sellerAddress", label: "Adres Sklepu / Działu Reklamacji", group: "partyB", type: "text", defaultValue: "ul. Handlowa 8, 40-001 Katowice" },
      { key: "productName", label: "Nazwa towaru i numer paragonu / faktury", group: "details", type: "text", defaultValue: "Ekspres ciśnieniowy model X200 · zakup 15.11.2026 r. (paragon nr 0458/26)" },
      { key: "productPricePln", label: "Cena zakupu (zł)", group: "amounts", type: "number", defaultValue: "1899", halfWidth: true },
      { key: "claimRequest", label: "Żądanie reklamacyjne", group: "amounts", type: "select", options: ["nieodpłatną naprawę towaru", "wymianę towaru na nowy wolny od wad", "odstąpienie od umowy i zwrot pełnej kwoty zakupu", "obniżenie ceny towaru"], defaultValue: "wymianę towaru na nowy wolny od wad", halfWidth: true },
      { key: "defectDesc", label: "Opis stwierdzonej wady i data zauważenia", group: "details", type: "textarea", defaultValue: "W dniu 18.12.2026 r. urządzenie przestało podgrzewać wodę oraz wyświetla komunikat błędu E04 przy każdym uruchomieniu, mimo prawidłowego odkamieniania." },
      { key: "refundBankAccount", label: "Nr konta (w przypadku zwrotu / obniżenia ceny)", group: "details", type: "text", defaultValue: "PL 28 1050 1214 1000 0090 1234 5678" },
    ],
  },
];

export const POLISH_DOC_BY_SLUG: Record<PolishDocSlug, PolishDocTemplate> =
  POLISH_DOC_TEMPLATES.reduce(
    (acc, item) => {
      acc[item.slug] = item;
      return acc;
    },
    {} as Record<PolishDocSlug, PolishDocTemplate>
  );

export function getPolishDocTemplate(slug: string): PolishDocTemplate | null {
  return (POLISH_DOC_BY_SLUG as Record<string, PolishDocTemplate | undefined>)[slug] ?? null;
}

export function getDefaultFieldValues(template: PolishDocTemplate): Record<string, string> {
  const result: Record<string, string> = {};
  for (const field of template.fields) {
    result[field.key] = field.defaultValue;
  }
  return result;
}

/**
 * Pure document compiler transforming form values + blank-party mode
 * into ready-to-render A4 sections with Polish amounts in words.
 */
export function buildPolishDocument(
  template: PolishDocTemplate,
  values: Record<string, string>,
  blankPartyB: boolean
): BuiltPolishDocument {
  const city = (values.city || "").trim() || DOTS_SHORT;
  const date = (values.date || "").trim() || "....-....-20....";

  switch (template.slug) {
    case "umowa-najmu-mieszkania": {
      const rent = parsePln(values.rentPln);
      const admin = parsePln(values.adminFeePln);
      const deposit = parsePln(values.depositPln);
      return {
        city,
        date,
        docNumber: "Najem lokalu",
        docTitle: template.docHeaderTitle,
        docSubtitle: template.legalBasis,
        partyATitle: template.partyATitle,
        partyALines: [
          `Imię i nazwisko: ${valOrDots(values, "landlordName", false)}`,
          `Adres: ${valOrDots(values, "landlordAddress", false)}`,
          `Dokument: ${valOrDots(values, "landlordId", false)}`,
        ],
        partyBTitle: template.partyBTitle,
        partyBLines: [
          `Imię i nazwisko: ${valOrDots(values, "tenantName", blankPartyB)}`,
          `Adres: ${valOrDots(values, "tenantAddress", blankPartyB)}`,
          `Dokument: ${valOrDots(values, "tenantId", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "§ 1. Przedmiot najmu",
            paragraphs: [
              `Wynajmujący oddaje Najemcy do używania w celach mieszkalnych lokal położony pod adresem: ${valOrDots(values, "propertyAddress", false)}, o łącznej powierzchni i opisie: ${valOrDots(values, "propertyDesc", false)}.`,
              "Stan techniczny lokalu, wyposażenie oraz wskazania liczników w dniu przekazania potwierdza odrębny Protokół Zdawczo-Odbiorczy. Wynajmujący przekazuje Najemcy kopię świadectwa charakterystyki energetycznej lokalu (art. 11 ustawy o charakterystyce energetycznej budynków - jeśli dotyczy).",
            ],
          },
          {
            heading: "§ 2. Czas trwania umowy",
            paragraphs: [
              `Umowa zostaje zawarta ${valOrDots(values, "contractType", false)}, z zakończeniem ${valOrDots(values, "rentPeriodEnd", false)}.`,
            ],
          },
          {
            heading: "§ 3. Czynsz i opłaty eksploatacyjne",
            paragraphs: [
              `1. Najemca zobowiązuje się płacić Wynajmującemu miesięczny czynsz najmu w wysokości ${formatPln(values.rentPln)} (słownie: ${amountToPolishWords(rent, "zł")}).`,
              `2. Niezależnie od czynszu najmu Najemca pokrywa czynsz administracyjny oraz zaliczki na media w obecnej wysokości ${formatPln(values.adminFeePln)} miesięcznie, płatne wraz z czynszem najmu ${valOrDots(values, "payDay", false)} na rachunek bankowy: ${valOrDots(values, "bankAccount", false)}.`,
            ],
          },
          {
            heading: "§ 4. Kaucja zabezpieczająca",
            paragraphs: [
              `Dla zabezpieczenia roszczeń Wynajmującego z tytułu zaległości lub ewentualnych zniszczeń Najemca wpłaca kaucję w kwocie ${formatPln(values.depositPln)} (słownie: ${amountToPolishWords(deposit, "zł")}). Kaucja podlega zwrotowi w terminie do 30 dni po opróżnieniu i rozliczeniu lokalu.`,
            ],
          },
          {
            heading: "§ 5. Postanowienia końcowe",
            paragraphs: [
              `Najemca nie może podnajmować lokalu osobom trzecim bez pisemnej zgody Wynajmującego. Suma miesięcznych stałych opłat przy podpisaniu wynosi ${formatPln(String(rent + admin))}. Umowę sporządzono w dwóch jednobrzmiących egzemplarzach, po jednym dla każdej ze stron.`,
            ],
          },
        ],
        signatureALabel: template.signatureALabel,
        signatureBLabel: template.signatureBLabel,
      };
    }

    case "najem-okazjonalny-pakiet": {
      const rent = parsePln(values.rentPln);
      const deposit = parsePln(values.depositPln);
      return {
        city,
        date,
        docNumber: "Art. 19a u.o.p.l.",
        docTitle: template.docHeaderTitle,
        docSubtitle: template.legalBasis,
        partyATitle: template.partyATitle,
        partyALines: [
          `Imię i nazwisko: ${valOrDots(values, "landlordName", false)}`,
          `Adres: ${valOrDots(values, "landlordAddress", false)}`,
          `Dokument: ${valOrDots(values, "landlordId", false)}`,
        ],
        partyBTitle: template.partyBTitle,
        partyBLines: [
          `Imię i nazwisko: ${valOrDots(values, "tenantName", blankPartyB)}`,
          `Adres: ${valOrDots(values, "tenantAddress", blankPartyB)}`,
          `Dokument: ${valOrDots(values, "tenantId", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "§ 1. Przedmiot i czas trwania najmu okazjonalnego",
            paragraphs: [
              `Wynajmujący oddaje Najemcy do używania w celach mieszkalnych lokal położony pod adresem: ${valOrDots(values, "propertyAddress", false)} (${valOrDots(values, "propertyDesc", false)}).`,
              `Umowa zostaje zawarta na czas oznaczony: ${valOrDots(values, "durationYears", false)} (zgodnie z art. 19a ust. 1 u.o.p.l. - maksymalnie 10 lat).`,
            ],
          },
          {
            heading: "§ 2. Czynsz, opłaty i kaucja (maks. 6-krotność czynszu)",
            paragraphs: [
              `Miesięczny czynsz najmu wynosi ${formatPln(values.rentPln)} (słownie: ${amountToPolishWords(rent, "zł")}), plus opłaty administracyjne i media ok. ${formatPln(values.adminFeePln)} miesięcznie, płatne ${valOrDots(values, "payDay", false)} na rachunek: ${valOrDots(values, "bankAccount", false)}.`,
              `Najemca wpłaca kaucję zabezpieczającą w kwocie ${formatPln(values.depositPln)} (słownie: ${amountToPolishWords(deposit, "zł")}), zwrotną w terminie do 30 dni po opróżnieniu lokalu (art. 19a ust. 4-5 u.o.p.l.).`,
            ],
          },
          {
            heading: "§ 3. Obowiązkowe załączniki (art. 19a ust. 2 u.o.p.l.)",
            paragraphs: [
              "1. Oświadczenie Najemcy w formie aktu notarialnego, w którym Najemca poddaje się egzekucji i zobowiązuje do opróżnienia oraz wydania lokalu w terminie wskazanym w żądaniu.",
              `2. Wskazanie innego lokalu (lokalu zastępczego), w którym Najemca będzie mógł zamieszkać w przypadku wykonania egzekucji: ${valOrDots(values, "fallbackAddress", blankPartyB)}.`,
              `3. Oświadczenie właściciela lokalu zastępczego (${valOrDots(values, "fallbackOwner", blankPartyB)}) o wyrażeniu zgody na zamieszkanie Najemcy i osób z nim zamieszkujących (na żądanie Wynajmującego z podpisem notarialnie poświadczonym).`,
            ],
          },
          {
            heading: "§ 4. Zgłoszenie do urzędu skarbowego i załącznik zdawczo-odbiorczy",
            paragraphs: [
              "Wynajmujący zobowiązuje się zgłosić zawarcie niniejszej umowy naczelnikowi urzędu skarbowego właściwemu ze względu na miejsce zamieszkania w terminie 14 dni od dnia rozpoczęcia najmu (art. 19b u.o.p.l.). Stan lokalu oraz stany liczników określa załączony Protokół Zdawczo-Odbiorczy, a Wynajmujący przekazuje Najemcy kopię świadectwa charakterystyki energetycznej lokalu (art. 11 ustawy o charakterystyce energetycznej budynków - jeśli dotyczy).",
            ],
          },
        ],
        signatureALabel: template.signatureALabel,
        signatureBLabel: template.signatureBLabel,
      };
    }

    case "protokol-zdawczo-odbiorczy-mieszkania":
      return {
        city,
        date,
        docNumber: "Załącznik do umowy",
        docTitle: template.docHeaderTitle,
        docSubtitle: `${valOrDots(values, "handoverReason", false)} · Lokal: ${valOrDots(values, "propertyAddress", false)}`,
        partyATitle: template.partyATitle,
        partyALines: [
          `Imię i nazwisko: ${valOrDots(values, "partyAName", false)}`,
          `Kontakt / PESEL: ${valOrDots(values, "partyAContact", false)}`,
        ],
        partyBTitle: template.partyBTitle,
        partyBLines: [
          `Imię i nazwisko: ${valOrDots(values, "partyBName", blankPartyB)}`,
          `Kontakt / PESEL: ${valOrDots(values, "partyBContact", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "1. Stany liczników w dniu przekazania lokalu",
            paragraphs: [],
            keyValues: [
              { label: "Energia elektryczna (prąd)", value: valOrDots(values, "meterPower", false) },
              { label: "Wodomierz zimnej wody", value: valOrDots(values, "meterColdWater", false) },
              { label: "Wodomierz ciepłej wody", value: valOrDots(values, "meterHotWater", false) },
              { label: "Gazomierz / Ciepłomierz CO", value: valOrDots(values, "meterGasHeat", false) },
            ],
          },
          {
            heading: "2. Przekazane klucze, piloty i karty dostępu",
            paragraphs: [valOrDots(values, "keysList", false)],
          },
          {
            heading: "3. Stan techniczny lokalu, wyposażenie i uwagi końcowe",
            paragraphs: [
              valOrDots(values, "equipmentNotes", false),
              "Strony potwierdzają zgodność powyższych danych ze stanem faktycznym w chwili podpisania niniejszego protokołu.",
            ],
          },
        ],
        signatureALabel: template.signatureALabel,
        signatureBLabel: template.signatureBLabel,
      };

    case "wypowiedzenie-umowy":
      return {
        city,
        date,
        docNumber: "Pismo oficjalne",
        docTitle: valOrDots(values, "docKind", false).toUpperCase(),
        docSubtitle: template.legalBasis,
        partyATitle: template.partyATitle,
        partyALines: [
          valOrDots(values, "senderName", false),
          valOrDots(values, "senderAddress", false),
        ],
        partyBTitle: template.partyBTitle,
        partyBLines: [
          valOrDots(values, "recipientName", blankPartyB),
          valOrDots(values, "recipientAddress", blankPartyB),
        ],
        sections: [
          {
            heading: "Oświadczenie o wypowiedzeniu",
            paragraphs: [
              `Niniejszym wypowiadam ${valOrDots(values, "contractRef", false)}, ${valOrDots(values, "noticePeriod", false)}.`,
              valOrDots(values, "extraRequest", false),
            ],
          },
        ],
        signatureALabel: template.signatureALabel,
        signatureBLabel: template.signatureBLabel,
      };

    case "umowa-zlecenie-dzielo": {
      const fee = parsePln(values.feePln);
      const isDzielo = values.contractMode === "Umowa o Dzieło";
      return {
        city,
        date,
        docNumber: isDzielo ? "Art. 627 KC" : "Art. 734 KC",
        docTitle: isDzielo ? "UMOWA O DZIEŁO" : "UMOWA ZLECENIE",
        docSubtitle: template.legalBasis,
        partyATitle: template.partyATitle,
        partyALines: [
          valOrDots(values, "clientName", false),
          valOrDots(values, "clientAddress", false),
        ],
        partyBTitle: template.partyBTitle,
        partyBLines: [
          `Wykonawca: ${valOrDots(values, "contractorName", blankPartyB)}`,
          `Dane: ${valOrDots(values, "contractorDetails", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "§ 1. Przedmiot umowy",
            paragraphs: [
              `${isDzielo ? "Zamawiający zamawia, a Wykonawca zobowiązuje się do wykonania dzieła polegającego na:" : "Zlecający powierza, a Zleceniobiorca zobowiązuje się do wykonania czynności polegających na:"} ${valOrDots(values, "scopeOfWork", false)}`,
            ],
          },
          {
            heading: "§ 2. Termin realizacji",
            paragraphs: [
              `Strony ustalają termin realizacji umowy: ${valOrDots(values, "workPeriod", false)}.`,
            ],
          },
          {
            heading: "§ 3. Wynagrodzenie i rozliczenie",
            paragraphs: [
              `Za należyte wykonanie umowy Strony ustalają wynagrodzenie w kwocie ${formatPln(values.feePln)} brutto (słownie: ${amountToPolishWords(fee, "zł")}). Płatność nastąpi ${valOrDots(values, "paymentTerm", false)}.`,
              ...(!isDzielo
                ? [
                    "Strony potwierdzają liczbę godzin wykonania zlecenia w formie pisemnej, elektronicznej lub dokumentowej przed terminem wypłaty wynagrodzenia (art. 8b ustawy o minimalnym wynagrodzeniu za pracę; stawka minimalna 2026: 31,40 zł brutto/h).",
                  ]
                : []),
            ],
          },
          {
            heading: "§ 4. Prawa autorskie i postanowienia końcowe",
            paragraphs: [
              valOrDots(values, "ipClause", false),
              "W sprawach nieuregulowanych stosuje się przepisy Kodeksu Cywilnego. Umowę sporządzono w dwóch jednobrzmiących egzemplarzach.",
            ],
          },
        ],
        signatureALabel: template.signatureALabel,
        signatureBLabel: template.signatureBLabel,
      };
    }

    case "pelnomocnictwo-upowaznienie":
      return {
        city,
        date,
        docNumber: "Art. 98 KC / KPA",
        docTitle: template.docHeaderTitle,
        docSubtitle: template.legalBasis,
        partyATitle: template.partyATitle,
        partyALines: [
          `Imię i nazwisko: ${valOrDots(values, "principalName", false)}`,
          `Adres: ${valOrDots(values, "principalAddress", false)}`,
          `Dokument: ${valOrDots(values, "principalId", false)}`,
        ],
        partyBTitle: template.partyBTitle,
        partyBLines: [
          `Imię i nazwisko: ${valOrDots(values, "agentName", blankPartyB)}`,
          `Adres: ${valOrDots(values, "agentAddress", blankPartyB)}`,
          `Dokument: ${valOrDots(values, "agentId", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "Treść upoważnienia",
            paragraphs: [
              `Ja, niżej podpisany/a, udzielam niniejszym pełnomocnictwa osobie wskazanej powyżej (relacja: ${valOrDots(values, "relationship", false)}) do:`,
              valOrDots(values, "scope", false),
              `Pełnomocnictwo jest ważne ${valOrDots(values, "validity", false)}. Pełnomocnik nie może / może udzielać dalszych pełnomocnictw (niepotrzebne skreślić).`,
            ],
          },
        ],
        signatureALabel: template.signatureALabel,
        signatureBLabel: template.signatureBLabel,
      };

    case "wezwanie-do-zaplaty": {
      const amount = parsePln(values.amountPln);
      return {
        city,
        date,
        docNumber: "Wezwanie KPC",
        docTitle: template.docHeaderTitle,
        docSubtitle: template.legalBasis,
        partyATitle: template.partyATitle,
        partyALines: [
          valOrDots(values, "creditorName", false),
          valOrDots(values, "creditorAddress", false),
        ],
        partyBTitle: template.partyBTitle,
        partyBLines: [
          valOrDots(values, "debtorName", blankPartyB),
          valOrDots(values, "debtorAddress", blankPartyB),
        ],
        sections: [
          {
            heading: "Podstawa i kwota zadłużenia",
            paragraphs: [
              `Wzywam do niezwłocznej zapłaty wymagalnej należności wynikającej z dokumentu: ${valOrDots(values, "invoiceRef", false)}, w łącznej kwocie ${formatPln(values.amountPln)} (słownie: ${amountToPolishWords(amount, "zł")}).`,
              `Wpłaty należy dokonać w nieprzekraczalnym terminie ${valOrDots(values, "deadlineDays", false)} od daty otrzymania niniejszego wezwania na rachunek bankowy Wierzyciela: ${valOrDots(values, "bankAccount", false)}.`,
            ],
          },
          {
            heading: "Skutki braku wpłaty w terminie",
            paragraphs: [
              "W przypadku braku uregulowania całości zadłużenia we wskazanym terminie sprawa zostanie skierowana na drogę postępowania sądowego bez dalszych wezwań, co narazi Dłużnika na dodatkowe koszty sądowe, odsetki ustawowe za opóźnienie oraz koszty egzekucji komorniczej, a informacja o zadłużeniu - po spełnieniu ustawowych przesłanek - może zostać przekazana do Biura Informacji Gospodarczej (BIG/KRD).",
            ],
          },
        ],
        signatureALabel: template.signatureALabel,
        signatureBLabel: template.signatureBLabel,
        hideSignatureB: true,
      };
    }

    case "pokwitowanie-zadatku-zaliczki": {
      const amount = parsePln(values.amountPln);
      const total = parsePln(values.totalPricePln);
      const remaining = Math.max(0, total - amount);
      return {
        city,
        date,
        docNumber: "Pokwitowanie KW",
        docTitle: template.docHeaderTitle,
        docSubtitle: `Charakter wpłaty: ${valOrDots(values, "paymentKind", false)}`,
        partyATitle: template.partyATitle,
        partyALines: [
          `Imię i nazwisko: ${valOrDots(values, "receiverName", false)}`,
          `Dane: ${valOrDots(values, "receiverId", false)}`,
        ],
        partyBTitle: template.partyBTitle,
        partyBLines: [
          `Imię i nazwisko: ${valOrDots(values, "payerName", blankPartyB)}`,
          `Dane: ${valOrDots(values, "payerId", blankPartyB)}`,
        ],
        sections: [
          {
            heading: "Potwierdzenie odbioru środków",
            paragraphs: [
              `Potwierdzam niniejszym odbiór gotówki w kwocie ${formatPln(values.amountPln)} (słownie: ${amountToPolishWords(amount, "zł")}) jako ${valOrDots(values, "paymentKind", false)}.`,
              `Cel wpłaty: ${valOrDots(values, "purpose", false)}`,
            ],
            keyValues: [
              { label: "Kwota wpłacona dzisiaj", value: formatPln(values.amountPln) },
              { label: "Całkowita ustalona cena", value: formatPln(values.totalPricePln) },
              {
                label: "Pozostało do zapłaty przy odbiorze",
                value: `${formatPln(String(remaining))} (słownie: ${amountToPolishWords(remaining, "zł")})`,
              },
            ],
          },
        ],
        signatureALabel: template.signatureALabel,
        signatureBLabel: template.signatureBLabel,
      };
    }

    case "reklamacja-towaru": {
      const price = parsePln(values.productPricePln);
      return {
        city,
        date,
        docNumber: "Reklamacja konsumencka",
        docTitle: template.docHeaderTitle,
        docSubtitle: template.legalBasis,
        partyATitle: template.partyATitle,
        partyALines: [
          valOrDots(values, "buyerName", false),
          valOrDots(values, "buyerContact", false),
        ],
        partyBTitle: template.partyBTitle,
        partyBLines: [
          valOrDots(values, "sellerName", blankPartyB),
          valOrDots(values, "sellerAddress", blankPartyB),
        ],
        sections: [
          {
            heading: "Dane reklamowanego towaru i opis wady",
            paragraphs: [
              `Niniejszym zgłaszam niezgodność towaru z umową dotyczącą zakupu: ${valOrDots(values, "productName", false)}, o wartości ${formatPln(values.productPricePln)} (słownie: ${amountToPolishWords(price, "zł")}).`,
              `Opis wady: ${valOrDots(values, "defectDesc", false)}`,
            ],
          },
          {
            heading: "Żądanie kupującego",
            paragraphs: [
              `W związku z powyższym na podstawie obowiązujących przepisów żądam: ${valOrDots(values, "claimRequest", false)}.`,
              `W przypadku zwrotu środków lub obniżenia ceny proszę o przelew na rachunek: ${valOrDots(values, "refundBankAccount", false)}. Proszę o odpowiedź w ustawowym terminie 14 dni kalendarzowych.`,
            ],
          },
        ],
        signatureALabel: template.signatureALabel,
        signatureBLabel: template.signatureBLabel,
      };
    }
  }
}
