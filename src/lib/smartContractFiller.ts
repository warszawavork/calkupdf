/**
 * Smart Contract Filler - Local-First Q&A Survey -> Document A4 Engine.
 *
 * Detects placeholders in any pasted or uploaded Polish/English contract:
 * - {{Field Name}}
 * - [Field Name]
 * - <Field Name>
 * - Dotted or underscored blanks (...... / ______) with smart context-aware label inference
 *
 * Deduplicates repeated named placeholders so answering once fills every occurrence.
 * 100% client-side (0 AI quota cost, sensitive contract data never leaves the browser).
 */

export interface ContractField {
  id: string;
  key: string;
  label: string;
  question: string;
  placeholder: string;
  helpTip: string;
  inputType: "text" | "date" | "number" | "textarea";
  occurrences: number;
}

export interface ContractConditionalClause {
  key: string;
  label: string;
  defaultEnabled: boolean;
}

export interface SavedCustomContractTemplate {
  id: string;
  title: string;
  text: string;
  createdAt: string;
}

const CUSTOM_TEMPLATES_STORAGE_KEY = "calcupdf_custom_contract_templates_v1";
const CONDITIONAL_BLOCK_RX = /\{\{#if\s+([^}]{1,80}?)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g;

export interface ContractToken {
  type: "text" | "field";
  value: string;
  fieldKey?: string;
}

export interface ParsedContractTemplate {
  rawText: string;
  tokens: ContractToken[];
  fields: ContractField[];
}

export interface StarterContractTemplate {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  text: string;
  demoValues: Record<string, string>;
}

const PLACEHOLDER_RX =
  /\{\{\s*([^}]{1,80}?)\s*\}\}|\[\s*([^\]]{1,80}?)\s*\]|<\s*([A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż][^>]{0,60}?)\s*>|([._\u2026]{4,})/g;

function normalizeKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

function inferInputType(label: string): ContractField["inputType"] {
  const low = normalizeKey(label);
  if (/(data|termin|dnia|date)/.test(low)) return "date";
  if (/(kwota|wynagrodzen|cena|czynsz|kaucj|netto|brutto|amount|price)/.test(low)) return "text";
  if (/(opis|zakres|przedmiot|uwagi|postanowien|description|scope)/.test(low)) return "textarea";
  return "text";
}

function buildQuestionFromLabel(label: string): string {
  const clean = label.trim();
  if (!clean) return "Podaj wartość dla tego pola:";
  if (clean.endsWith("?")) return clean;
  return `Podaj: ${clean}`;
}

export function getFieldHelpTip(label: string): string {
  const low = normalizeKey(label);
  if (/pesel/.test(low)) {
    return "11-cyfrowy numer PESEL osoby fizycznej. Dane zostają wyłącznie w Twojej przeglądarce.";
  }
  if (/nip/.test(low)) {
    return "10-cyfrowy numer NIP firmy (możesz wpisać z myślnikami lub bez).";
  }
  if (/(konto|rachunk)/.test(low)) {
    return "26-cyfrowy numer rachunku bankowego (IBAN) do rozliczenia przelewem.";
  }
  if (/(kwota|wynagrodzen|czynsz|kara)/.test(low)) {
    return "Wpisz dokładną kwotę liczbowo (np. 3 500,00) - unikniesz nieporozumień przy rozliczeniu.";
  }
  if (/(data|termin)/.test(low)) {
    return "Wybierz konkretną datę kalendarzową, od której liczy się termin z umowy.";
  }
  if (/(zakres|przedmiot)/.test(low)) {
    return "Opisz konkretnie efekt prac lub usługę - precyzyjny opis chroni obie strony przy odbiorze.";
  }
  return "Wpisana wartość pojawi się od razu w podglądzie A4 po prawej stronie.";
}

export function extractConditionalClauses(rawText: string): ContractConditionalClause[] {
  const clauses: ContractConditionalClause[] = [];
  const seen = new Set<string>();
  CONDITIONAL_BLOCK_RX.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = CONDITIONAL_BLOCK_RX.exec(rawText ?? "")) !== null) {
    const label = (m[1] || "").trim();
    const key = normalizeKey(label) || `klauzula_${clauses.length + 1}`;
    if (!seen.has(key)) {
      seen.add(key);
      clauses.push({ key, label, defaultEnabled: true });
    }
  }
  return clauses;
}

export function resolveConditionalClauses(
  rawText: string,
  enabledClauses: Record<string, boolean>
): string {
  CONDITIONAL_BLOCK_RX.lastIndex = 0;
  return (rawText ?? "")
    .replace(CONDITIONAL_BLOCK_RX, (_full, rawLabel: string, inner: string) => {
      const key = normalizeKey(String(rawLabel || "").trim());
      const enabled = enabledClauses[key] ?? true;
      return enabled ? inner : "";
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function loadSavedContractTemplates(): SavedCustomContractTemplate[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is SavedCustomContractTemplate =>
          Boolean(x) &&
          typeof x === "object" &&
          typeof (x as SavedCustomContractTemplate).id === "string" &&
          typeof (x as SavedCustomContractTemplate).title === "string" &&
          typeof (x as SavedCustomContractTemplate).text === "string"
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}

export function saveCustomContractTemplate(
  title: string,
  text: string
): SavedCustomContractTemplate[] {
  const cleanTitle = title.trim().slice(0, 60) || "Mój szablon umowy";
  const current = loadSavedContractTemplates();
  const nextItem: SavedCustomContractTemplate = {
    id: `custom_${Date.now()}`,
    title: cleanTitle,
    text,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  const updated = [nextItem, ...current].slice(0, 20);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      /* ignore */
    }
  }
  return updated;
}

export function deleteCustomContractTemplate(id: string): SavedCustomContractTemplate[] {
  const updated = loadSavedContractTemplates().filter((t) => t.id !== id);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      /* ignore */
    }
  }
  return updated;
}

function inferBlankLabelFromContext(beforeText: string, blankIndex: number): string {
  const snippet = beforeText.slice(-80).replace(/\s+/g, " ").trim();
  const low = snippet
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (/pesel\s*:?\s*$/.test(low)) return `PESEL (${blankIndex})`;
  if (/nip\s*:?\s*$/.test(low)) return `NIP (${blankIndex})`;
  if (/regon\s*:?\s*$/.test(low)) return `REGON (${blankIndex})`;
  if (/(dnia|data)\s*:?\s*$/.test(low)) return `Data (${blankIndex})`;
  if (/(miejscowosc[ia]?|zawarta w|sporzadzono w)\s*:?\s*$/.test(low)) return `Miejscowość (${blankIndex})`;
  if (/(zamieszkal|siedziba w|adres)\s*:?\s*$/.test(low)) return `Adres (${blankIndex})`;
  if (/(kwote|kwota|wynagrodzenie|czynsz|kaucja)\s*:?\s*$/.test(low)) return `Kwota (${blankIndex})`;
  if (/(numer|nr)\s*(konta|rachunku)\s*:?\s*$/.test(low)) return `Numer rachunku (${blankIndex})`;
  if (/(email|e-mail)\s*:?\s*$/.test(low)) return `Adres e-mail (${blankIndex})`;
  if (/(telefon|tel\.?)\s*:?\s*$/.test(low)) return `Telefon (${blankIndex})`;

  // Fallback: take last 2-3 meaningful words before the blank
  const tailMatch = snippet.match(/([A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż0-9-]{2,}(?:\s+[A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż0-9-]{2,}){0,2})\s*:?\s*$/);
  if (tailMatch && tailMatch[1] && tailMatch[1].length >= 3) {
    const rawLabel = tailMatch[1].trim();
    const cap = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
    return `${cap} (${blankIndex})`;
  }
  return `Pole do uzupełnienia #${blankIndex}`;
}

export function extractContractFields(rawText: string): ParsedContractTemplate {
  const text = rawText ?? "";
  const tokens: ContractToken[] = [];
  const fieldMap = new Map<string, ContractField>();
  const fields: ContractField[] = [];

  let lastIndex = 0;
  let blankCounter = 0;
  let match: RegExpExecArray | null;

  PLACEHOLDER_RX.lastIndex = 0;
  while ((match = PLACEHOLDER_RX.exec(text)) !== null) {
    const matchStart = match.index;
    const matchEnd = PLACEHOLDER_RX.lastIndex;

    if (matchStart > lastIndex) {
      tokens.push({ type: "text", value: text.slice(lastIndex, matchStart) });
    }

    const explicitLabel = (match[1] || match[2] || match[3] || "").trim();
    let label: string;
    let key: string;

    if (explicitLabel) {
      label = explicitLabel;
      key = normalizeKey(explicitLabel) || `pole_${fields.length + 1}`;
    } else {
      blankCounter += 1;
      label = inferBlankLabelFromContext(text.slice(0, matchStart), blankCounter);
      key = `luka_${blankCounter}`;
    }

    const existing = fieldMap.get(key);
    if (existing) {
      existing.occurrences += 1;
    } else {
      const field: ContractField = {
        id: `field_${fields.length + 1}`,
        key,
        label,
        question: buildQuestionFromLabel(label),
        placeholder: `Wpisz: ${label.toLowerCase()}...`,
        helpTip: getFieldHelpTip(label),
        inputType: inferInputType(label),
        occurrences: 1,
      };
      fieldMap.set(key, field);
      fields.push(field);
    }

    tokens.push({
      type: "field",
      value: match[0],
      fieldKey: key,
    });

    lastIndex = matchEnd;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: "text", value: text.slice(lastIndex) });
  }

  return { rawText: text, tokens, fields };
}

export function renderFilledContract(
  parsed: ParsedContractTemplate,
  values: Record<string, string>
): string {
  return parsed.tokens
    .map((tok) => {
      if (tok.type === "text") return tok.value;
      const val = (tok.fieldKey ? values[tok.fieldKey] : "")?.trim();
      return val ? val : tok.value;
    })
    .join("");
}

export const STARTER_CONTRACT_TEMPLATES: readonly StarterContractTemplate[] = [
  {
    id: "umowa-zlecenie",
    title: "Umowa Zlecenie",
    subtitle: "Klasyczna umowa na wykonanie usługi z wynagrodzeniem i terminem",
    category: "B2B / Praca",
    text: `UMOWA ZLECENIE

zawarta w dniu {{Data zawarcia}} w miejscowości {{Miejscowość}} pomiędzy:

1. {{Nazwa Zleceniodawcy}}, z siedzibą przy {{Adres Zleceniodawcy}}, NIP: {{NIP Zleceniodawcy}}, zwanym dalej "Zleceniodawcą",

a

2. {{Imię i nazwisko Zleceniobiorcy}}, zamieszkałym przy {{Adres Zleceniobiorcy}}, PESEL: {{PESEL Zleceniobiorcy}}, zwanym dalej "Zleceniobiorcą".

§ 1. Przedmiot umowy
1. Zleceniodawca zleca, a Zleceniobiorca zobowiązuje się do wykonania następujących czynności:
{{Zakres prac / przedmiot zlecenia}}.
2. Zleceniobiorca wykona przedmiot umowy w terminie do dnia {{Termin wykonania}}.

§ 2. Wynagrodzenie
1. Za prawidłowe wykonanie przedmiotu umowy Zleceniodawca zapłaci Zleceniobiorcy wynagrodzenie w wysokości {{Kwota wynagrodzenia brutto}} zł brutto.
2. Wynagrodzenie zostanie wypłacone przelewem na rachunek bankowy Zleceniobiorcy nr {{Numer konta bankowego}} w terminie 14 dni od odbioru prac.

{{#if Przeniesienie praw autorskich}}
§ 3. Prawa autorskie
Z chwilą zapłaty wynagrodzenia Zleceniobiorca przenosi na Zleceniodawcę autorskie prawa majątkowe do wszelkich utworów powstałych w wyniku realizacji niniejszej umowy na wszystkich znanych polach eksploatacji.
{{/if}}

{{#if Klauzula poufności i RODO}}
§ 4. Poufność i ochrona danych (RODO)
Strony zobowiązują się do zachowania w poufności danych uzyskanych w trakcie współpracy oraz przetwarzania danych osobowych wyłącznie w celu realizacji niniejszej umowy zgodnie z Rozporządzeniem RODO.
{{/if}}

§ 5. Postanowienia końcowe
1. W sprawach nieuregulowanych niniejszą umową mają zastosowanie przepisy Kodeksu cywilnego.
2. Umowę sporządzono w dwóch jednobrzmiących egzemplarzach, po jednym dla każdej ze stron.`,
    demoValues: {
      data_zawarcia: "2026-12-30",
      miejscowosc: "Warszawa",
      nazwa_zleceniodawcy: "Studio Budowlane Kwadrat Sp. z o.o.",
      adres_zleceniodawcy: "ul. Mokotowska 14/8, 00-561 Warszawa",
      nip_zleceniodawcy: "525-291-44-10",
      imie_i_nazwisko_zleceniobiorcy: "Marek Nowak",
      adres_zleceniobiorcy: "ul. Słoneczna 22, 05-077 Warszawa",
      pesel_zleceniobiorcy: "89041205431",
      zakres_prac_przedmiot_zlecenia: "Przygotowanie kosztorysu inwestorskiego oraz wizualizacji 3D łazienki (12 m2) wraz z wykazem materiałów.",
      termin_wykonania: "2027-01-15",
      kwota_wynagrodzenia_brutto: "3 500,00",
      numer_konta_bankowego: "48 1020 1026 0000 1202 0345 6789",
    },
  },
  {
    id: "umowa-nda",
    title: "Umowa o Poufności (NDA)",
    subtitle: "Zabezpieczenie tajemnicy przedsiębiorstwa przed rozmowami z partnerem",
    category: "Biznes",
    text: `UMOWA O ZACHOWANIU POUFNOŚCI (NDA)

zawarta w dniu {{Data zawarcia}} w {{Miejscowość}} pomiędzy:

{{Nazwa Strony Ujawniającej}}, z siedzibą w {{Adres Strony Ujawniającej}}, NIP: {{NIP Strony Ujawniającej}}, zwaną dalej "Stroną Ujawniającą",

a

{{Nazwa Strony Otrzymującej}}, z siedzibą w {{Adres Strony Otrzymującej}}, NIP: {{NIP Strony Otrzymującej}}, zwaną dalej "Stroną Otrzymującą".

§ 1. Cel umowy
Strony zamierzają podjąć rozmowy dotyczące projektu: {{Nazwa projektu lub współpracy}}.

§ 2. Zobowiązanie do poufności
1. Strona Otrzymująca zobowiązuje się zachować w ścisłej tajemnicy wszelkie informacje techniczne, handlowe, cenniki oraz dokumenty przekazane przez {{Nazwa Strony Ujawniającej}}.
2. Obowiązek zachowania poufności trwa przez okres {{Okres poufności (np. 3 lat)}} od dnia zakończenia rozmów.

§ 3. Kara umowna
W przypadku naruszenia obowiązku poufności Strona Otrzymująca zapłaci karę umowną w wysokości {{Wysokość kary umownej}} zł za każde naruszenie.`,
    demoValues: {
      data_zawarcia: "2026-12-30",
      miejscowosc: "Kraków",
      nazwa_strony_ujawniajacej: "CalcuTech Polska Sp. z o.o.",
      adres_strony_ujawniajacej: "ul. Zabłocie 23, 30-701 Kraków",
      nip_strony_ujawniajacej: "679-318-22-91",
      nazwa_strony_otrzymujacej: "Digital Partner S.A.",
      adres_strony_otrzymujacej: "ul. Prosta 51, 00-838 Warszawa",
      nip_strony_otrzymujacej: "527-244-19-03",
      nazwa_projektu_lub_wspolpracy: "Wdrożenie konfiguratora ofert i cenników B2B",
      okres_poufnosci_np_3_lat: "3 lat",
      wysokosc_kary_umownej: "25 000,00",
    },
  },
  {
    id: "pelnomocnictwo",
    title: "Pełnomocnictwo",
    subtitle: "Upoważnienie do reprezentowania przed urzędem lub kontrahentem",
    category: "Urzędy / Prywatne",
    text: `PEŁNOMOCNICTWO

{{Miejscowość}}, dnia {{Data wystawienia}}

Ja, niżej podpisany/a {{Imię i nazwisko Mocodawcy}}, zamieszkały/a przy {{Adres Mocodawcy}}, legitymujący/a się dowodem osobistym serii i numeru {{Numer dowodu Mocodawcy}}, PESEL: {{PESEL Mocodawcy}},

niniejszym udzielam pełnomocnictwa

Panu/Pani {{Imię i nazwisko Pełnomocnika}}, zamieszkałemu/ej przy {{Adres Pełnomocnika}}, PESEL: {{PESEL Pełnomocnika}},

do reprezentowania mnie oraz składania w moim imieniu oświadczeń woli w następującym zakresie:
{{Zakres pełnomocnictwa}}.

Pełnomocnictwo jest ważne do dnia {{Data ważności pełnomocnictwa}} lub do odwołania.`,
    demoValues: {
      miejscowosc: "Gdańsk",
      data_wystawienia: "2026-12-30",
      imie_i_nazwisko_mocodawcy: "Anna Kowalska",
      adres_mocodawcy: "ul. Grunwaldzka 112/4, 80-244 Gdańsk",
      numer_dowodu_mocodawcy: "DDK 482910",
      pesel_mocodawcy: "85071908224",
      imie_i_nazwisko_pelnomocnika: "Piotr Kowalski",
      adres_pelnomocnika: "ul. Grunwaldzka 112/4, 80-244 Gdańsk",
      pesel_pelnomocnika: "83021104115",
      zakres_pelnomocnictwa: "Odbiór decyzji administracyjnej oraz złożenie wniosku o pozwolenie na budowę w Urzędzie Miejskim w Gdańsku.",
      data_waznosci_pelnomocnictwa: "2027-06-30",
    },
  },
];
