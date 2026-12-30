import type { OfferItem } from "@/types/offer";
import { extractOfferItemsFromAiReply } from "./blnFlowEngine";
import type { Lang } from "./i18n";

/**
 * Lisek Site Agent - Deterministic Local Command Engine for FoxHelperWidget.
 *
 * Allows users to control CalcuPDF directly from Lisek AI chat via natural commands
 * (navigate to any generator/calculator/hub, stage priced items straight into the
 * A4 Offer Generator, open global search, switch language, or scroll to top)
 * with 0 API token cost and <10ms latency.
 */

export type LisekSiteAction =
  | {
      type: "navigate";
      href: string;
      labelPl: string;
      labelEn: string;
      replyPl: string;
      replyEn: string;
    }
  | {
      type: "stage_offer_and_navigate";
      href: "/generator-ofert";
      items: OfferItem[];
      replyPl: string;
      replyEn: string;
    }
  | {
      type: "open_search";
      replyPl: string;
      replyEn: string;
    }
  | {
      type: "switch_lang";
      targetLang: Lang;
      replyPl: string;
      replyEn: string;
    }
  | {
      type: "scroll_top";
      replyPl: string;
      replyEn: string;
    }
  | {
      type: "trigger_demo";
      replyPl: string;
      replyEn: string;
    }
  | {
      type: "trigger_pdf";
      replyPl: string;
      replyEn: string;
    };

function normalizeAscii(input: string): string {
  return (input ?? "")
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

const ACTION_VERB_RX =
  /\b(otworz|przejdz|pokaz|uruchom|stworz|zrob|wystaw|policz|oblicz|idz|skocz|wlacz|zmien|przelacz|przewin|dodaj|open|go to|show|launch|create|make|calculate|switch|scroll)/i;

const ROUTE_RULES: readonly {
  href: string;
  labelPl: string;
  labelEn: string;
  pattern: RegExp;
}[] = [
  {
    href: "/wypelniacz-umow",
    labelPl: "Wypełniacz Umów (Ankieta -> PDF)",
    labelEn: "Smart Contract Filler (Q&A -> PDF)",
    pattern: /\b(wypelniacz|ankiet|wypelnij umow|fill contract|contract filler)/i,
  },
  {
    href: "/generator-faktur",
    labelPl: "Generator Faktur VAT",
    labelEn: "VAT Invoice Generator",
    pattern: /\b(faktur|ksef|rachunek|invoice)/i,
  },
  {
    href: "/generator-ofert",
    labelPl: "Generator Ofert A4",
    labelEn: "A4 Offer Generator",
    pattern: /\b(ofert|kosztorys|wycen|quote|proposal)/i,
  },
  {
    href: "/generator-cmr",
    labelPl: "Generator Listu CMR",
    labelEn: "CMR Consignment Note",
    pattern: /\b(cmr|list przewozow)/i,
  },
  {
    href: "/umowa-kupna-sprzedazy-samochodu",
    labelPl: "Umowa Kupna-Sprzedaży Samochodu",
    labelEn: "Car Sale Agreement",
    pattern: /\b(samochod|auto|pojazd|pcc-?3|car agreement)/i,
  },
  {
    href: "/protokol-odbioru",
    labelPl: "Protokół Odbioru",
    labelEn: "Handover Protocol",
    pattern: /\b(protokol|odbior)/i,
  },
  {
    href: "/kalkulator-plytek",
    labelPl: "Kalkulator Płytek 3D",
    labelEn: "3D Tile Calculator",
    pattern: /\b(plytk|kafelk|lazienk|gres|tile)/i,
  },
  {
    href: "/kalkulator-farby",
    labelPl: "Kalkulator Farby",
    labelEn: "Paint Calculator",
    pattern: /\b(farb|malowan|paint)/i,
  },
  {
    href: "/kalkulator-paneli",
    labelPl: "Kalkulator Paneli",
    labelEn: "Flooring Calculator",
    pattern: /\b(panel|podlog|flooring)/i,
  },
  {
    href: "/kalkulator-marzy-vat",
    labelPl: "Kalkulator Marży i VAT",
    labelEn: "Margin & VAT Calculator",
    pattern: /\b(marz|narzut|margin|markup)/i,
  },
  {
    href: "/kalkulator-transportu",
    labelPl: "Kalkulator Transportu",
    labelEn: "Transport Calculator",
    pattern: /\b(transport|fracht|tsl|freight)/i,
  },
  {
    href: "/kalkulator-budowy-domu",
    labelPl: "Kalkulator Budowy Domu",
    labelEn: "House Build Calculator",
    pattern: /\b(budow|domu|house build)/i,
  },
  {
    href: "/kalkulator-spalania",
    labelPl: "Kalkulator Spalania i EV",
    labelEn: "Fuel & EV Calculator",
    pattern: /\b(spalani|paliw|tankowan|fuel)/i,
  },
  {
    href: "/kalkulator-stawki-godzinowej",
    labelPl: "Kalkulator Stawki B2B",
    labelEn: "B2B Hourly Rate Calculator",
    pattern: /\b(stawk|godzinow|freelanc|b2b|hourly)/i,
  },
  {
    href: "/kalkulator-wynagrodzen",
    labelPl: "Kalkulator Wynagrodzeń",
    labelEn: "Salary Calculator",
    pattern: /\b(wynagrodz|pensj|uop|zleceni|brutto|netto|salary)/i,
  },
  {
    href: "/asystenci-ai/sprawy",
    labelPl: "Skrzynka spraw AI",
    labelEn: "AI Cases Inbox",
    pattern: /\b(skrzynk|spraw|leady|inbox)/i,
  },
  {
    href: "/asystenci-ai",
    labelPl: "Studio Asystentów AI i BLN FLOW",
    labelEn: "AI Assistants Studio & BLN FLOW",
    pattern: /\b(bln\s*flow|asystent|boty|studio ai|ai studio)/i,
  },
  {
    href: "/dokumenty",
    labelPl: "Centrum Dokumentów",
    labelEn: "Documents Hub",
    pattern: /\b(dokument|umow|wzory|documents)/i,
  },
  {
    href: "/kalkulatory",
    labelPl: "Wszystkie Kalkulatory",
    labelEn: "All Calculators",
    pattern: /\b(kalkulator|calculator)/i,
  },
  {
    href: "/ustawienia-firmy",
    labelPl: "Ustawienia Firmy",
    labelEn: "Company Settings",
    pattern: /\b(ustawieni|logo|pieczatk|dane firmy|settings)/i,
  },
  {
    href: "/blog",
    labelPl: "Blog i Poradniki",
    labelEn: "Blog & Guides",
    pattern: /\b(blog|poradnik|artykul|guides)/i,
  },
  {
    href: "/#moje-biurko",
    labelPl: "Moje Biurko",
    labelEn: "My Desk",
    pattern: /\b(biurk|pulpit|my desk|workspace)/i,
  },
  {
    href: "/",
    labelPl: "Strona główna",
    labelEn: "Home page",
    pattern: /\b(strona glowna|start|home)/i,
  },
];

export const LISEK_AGENT_QUICK_COMMANDS: Record<Lang, readonly string[]> = {
  pl: [
    "Otwórz generator ofert",
    "Policz płytki 3D",
    "Wystaw fakturę VAT",
    "Otwórz BLN FLOW",
  ],
  en: [
    "Open offer generator",
    "Calculate 3D tiles",
    "Open VAT invoice",
    "Open BLN FLOW",
  ],
};

/**
 * Parses a natural user command in Lisek AI chat into an executable site action.
 * Returns null if the message looks like a normal question (so it goes to `/api/ai`).
 */
export function parseLisekSiteCommand(rawMessage: string): LisekSiteAction | null {
  const raw = (rawMessage ?? "").trim();
  if (!raw || raw.length > 260) return null;
  const low = normalizeAscii(raw);
  // Don't hijack normal/how-to questions (send them to AI chat instead of navigating away)
  if (
    raw.endsWith("?") ||
    /^(jak|czy|dlaczego|kiedy|co to|ile|how|what|why|when)\b/.test(low)
  ) {
    return null;
  }

  // 1. Language switch command
  if (/\b(jezyk|language|zmien na|switch to)/.test(low)) {
    if (/\b(angielsk|english|\ben\b)/.test(low)) {
      return {
        type: "switch_lang",
        targetLang: "en",
        replyPl: "Przełączam interfejs na język angielski (EN).",
        replyEn: "Switching interface language to English (EN).",
      };
    }
    if (/\b(polsk|polish|\bpl\b)/.test(low)) {
      return {
        type: "switch_lang",
        targetLang: "pl",
        replyPl: "Przełączam interfejs na język polski (PL).",
        replyEn: "Switching interface language to Polish (PL).",
      };
    }
  }

  // 2. Open global search (Ctrl+K)
  if (/\b(otworz|pokaz|uruchom|open|show)/.test(low) && /\b(wyszukiwark|szukaj|search|ctrl\+k)/.test(low)) {
    return {
      type: "open_search",
      replyPl: "Otwieram globalną wyszukiwarkę narzędzi (Ctrl+K).",
      replyEn: "Opening the global tool search (Ctrl+K).",
    };
  }

  // 3. Scroll to top
  if (/\b(przewin|wroc|scroll)/.test(low) && /\b(gor|top)/.test(low)) {
    return {
      type: "scroll_top",
      replyPl: "Przewijam stronę na samą górę.",
      replyEn: "Scrolling back to the top of the page.",
    };
  }

  // 3b. Trigger DEMO mode on current generator/calculator
  if (
    /\b(demo|przyklad)\b/.test(low) &&
    (/\b(wlacz|uruchom|pokaz|zaladuj|zobacz|load|show|enable|start|tryb)\b/.test(low) ||
      low.split(/\s+/).filter(Boolean).length <= 3)
  ) {
    return {
      type: "trigger_demo",
      replyPl: "Uruchamiam tryb DEMO na bieżącej stronie...",
      replyEn: "Activating DEMO mode on the current page...",
    };
  }

  // 3c. Trigger PDF download on current generator/calculator
  if (
    /\bpdf\b/.test(low) &&
    /\b(pobierz|zapisz|eksportuj|generuj|drukuj|download|export|save|print)\b/.test(low)
  ) {
    return {
      type: "trigger_pdf",
      replyPl: "Uruchamiam pobieranie pliku PDF z bieżącego narzędzia...",
      replyEn: "Triggering PDF export from the current tool...",
    };
  }

  // 4. Smart Offer Staging: "Stwórz ofertę na montaż 2000 zł i dostawę 500 zł"
  if (
    /\b(ofert|wycen|kosztorys|quote)/.test(low) &&
    /\d[\d\s.,]*\s*(?:zl|zł|pln)/i.test(raw)
  ) {
    // Split inline comma / " i " / semicolon items into separate lines for our extractor
    const normalizedLines = raw
      .replace(/^.*?(?:ofert[eęy]|wycen[eęy]|kosztorys|quote)\s*(?:na|:|-)?\s*/i, "")
      .replace(/\s+(?:i|oraz|,|;)\s+/gi, "\n");
    const items = extractOfferItemsFromAiReply(normalizedLines);
    if (items.length > 0) {
      return {
        type: "stage_offer_and_navigate",
        href: "/generator-ofert",
        items,
        replyPl: `Gotowe - przygotowałem ${items.length} ${items.length === 1 ? "pozycję" : items.length < 5 ? "pozycje" : "pozycji"} i otwieram **Generator Ofert A4**!`,
        replyEn: `Done - staged ${items.length} item(s) and opening the **A4 Offer Generator**!`,
      };
    }
  }

  // 5. Direct navigation command (requires action verb OR very short direct command <= 4 words)
  const wordCount = low.split(/\s+/).filter(Boolean).length;
  const hasActionVerb = ACTION_VERB_RX.test(low);
  if (!hasActionVerb && wordCount > 4) {
    return null;
  }

  for (const rule of ROUTE_RULES) {
    if (rule.pattern.test(low)) {
      return {
        type: "navigate",
        href: rule.href,
        labelPl: rule.labelPl,
        labelEn: rule.labelEn,
        replyPl: `Otwieram **${rule.labelPl}**...`,
        replyEn: `Opening **${rule.labelEn}**...`,
      };
    }
  }

  return null;
}
