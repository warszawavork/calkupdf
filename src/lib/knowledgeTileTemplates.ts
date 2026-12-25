import {
  MAX_KNOWLEDGE_TILE_CONTENT_CHARS,
  MAX_KNOWLEDGE_TILES,
  type AssistantKnowledgeTile,
  type AssistantRoleCategory,
  type KnowledgeTileCategory,
} from "./assistantStudioTypes";

interface StarterTileSeed {
  category: KnowledgeTileCategory;
  title: string;
  content: string;
}

const ROLE_PACK_LABELS: Record<AssistantRoleCategory, string> = {
  sales_manager: "Sprzedaż i salon",
  customer_support: "Obsługa klienta i sprzedaż",
  business_advisor: "Usługi i doradztwo B2B",
  real_estate_expert: "Nieruchomości",
  accounting_assistant: "Biuro rachunkowe",
  commercial_advisor: "Handel, hurt i produkcja",
  other: "Uniwersalny pakiet firmowy",
};

const STARTER_SEEDS_BY_ROLE: Record<AssistantRoleCategory, readonly StarterTileSeed[]> = {
  sales_manager: [
    {
      category: "cennik",
      title: "Cennik oferty i finansowania",
      content:
        "Uzupełnij aktualne ceny bazowe, dostępne formy finansowania (leasing, raty, przelew, faktura VAT) oraz warunki rezerwacji.",
    },
    {
      category: "dostawa",
      title: "Wydanie zamówienia i transport",
      content:
        "Czas przygotowania zamówienia od ręki: 3-5 dni roboczych. Możliwy transport pod wskazany adres - uzupełnij stawkę za km i koszt minimalny.",
    },
    {
      category: "biuro",
      title: "Salon / punkt obsługi i kontakt",
      content:
        "Punkt obsługi czynny pon.-pt. 9:00-18:00, sob. 9:00-14:00. Uzupełnij adres, telefon do opiekuna i zasady umawiania prezentacji.",
    },
    {
      category: "oferty",
      title: "Aktualne oferty i rabaty",
      content:
        "Wpisz bieżące promocje na produkty dostępne od ręki, pakiety dodatkowe lub rabaty dla firm przy większych zamówieniach.",
    },
  ],
  customer_support: [
    {
      category: "cennik",
      title: "Cennik usług i opłat dodatkowych",
      content:
        "Wpisz stawki podstawowe (netto/brutto), koszt wyceny lub dojazdu oraz akceptowane formy płatności (przelew, BLIK, faktura VAT).",
    },
    {
      category: "dostawa",
      title: "Dostawa, wysyłka i koszty transportu",
      content:
        "Standardowy czas dostawy: 1-3 dni robocze. Wpisz aktualny koszt przesyłki lub stawkę za km transportu oraz próg darmowej dostawy.",
    },
    {
      category: "biuro",
      title: "Biuro obsługi, godziny i kontakt",
      content:
        "Obsługa klienta dostępna pon.-pt. 8:00-17:00. Uzupełnij numer telefonu, adres e-mail do reklamacji i średni czas odpowiedzi.",
    },
    {
      category: "oferty",
      title: "Aktualne promocje, zwroty i gwarancja",
      content:
        "Wpisz aktualne rabaty, zasady zwrotu w ciągu 14 dni oraz podstawowe warunki gwarancji i reklamacji.",
    },
  ],
  business_advisor: [
    {
      category: "cennik",
      title: "Pakiety współpracy i rozliczenia B2B",
      content:
        "Wpisz przedziały cenowe pakietów lub stawkę godzinową netto, zasady zaliczki oraz termin płatności na fakturze VAT.",
    },
    {
      category: "produkcja",
      title: "Etapy realizacji projektu i terminy",
      content:
        "Standardowy proces: 1) briefing i wycena, 2) akceptacja harmonogramu, 3) realizacja i testy, 4) wdrożenie. Uzupełnij realny czas trwania.",
    },
    {
      category: "biuro",
      title: "Biuro, konsultacje i godziny kontaktu",
      content:
        "Konsultacje online i stacjonarne w godzinach pon.-pt. 8:30-16:30. Podaj, jakie dane klient powinien przygotować przed wyceną.",
    },
    {
      category: "oferty",
      title: "Oferty dla firm i bezpłatna konsultacja",
      content:
        "Wpisz aktualną ofertę startową dla nowych klientów B2B, zakres bezpłatnej konsultacji wstępnej oraz dostępne terminy na ten miesiąc.",
    },
  ],
  real_estate_expert: [
    {
      category: "cennik",
      title: "Prowizje, opłaty i zasady rozliczeń",
      content:
        "Uzupełnij zasady wynagrodzenia biura przy sprzedaży i najmie, kiedy pobierana jest prowizja oraz co wchodzi w cenę obsługi.",
    },
    {
      category: "zasady",
      title: "Proces zakupu lub najmu i dokumenty",
      content:
        "Lista wymaganych dokumentów (KW, podstawa nabycia, świadectwo energetyczne) oraz kolejne kroki od prezentacji do umowy u notariusza.",
    },
    {
      category: "biuro",
      title: "Biuro nieruchomości i umawianie prezentacji",
      content:
        "Biuro czynne pon.-pt. 9:00-18:00, prezentacje nieruchomości możliwe także w soboty po wcześniejszym potwierdzeniu z doradcą.",
    },
    {
      category: "oferty",
      title: "Obszar działania i wsparcie kredytowe",
      content:
        "Wpisz obsługiwane miasta i dzielnice, typy nieruchomości (mieszkania, domy, lokale) oraz informację o współpracy z doradcą kredytowym.",
    },
  ],
  accounting_assistant: [
    {
      category: "cennik",
      title: "Pakiety księgowe i kadrowo-płacowe",
      content:
        "Wpisz miesięczne ceny netto dla JDG (ryczałt, KPiR) oraz spółek z o.o., progi liczby dokumentów i koszt obsługi kadrowej za pracownika.",
    },
    {
      category: "zasady",
      title: "Terminy dokumentów i obieg faktur (KSeF)",
      content:
        "Dokumenty kosztowe i sprzedażowe należy przekazać do 5. dnia kolejnego miesiąca. Wpisz kanał wysyłki dokumentów i zasady współpracy z KSeF.",
    },
    {
      category: "biuro",
      title: "Biuro rachunkowe, adres i dyżury",
      content:
        "Biuro czynne pon.-pt. 8:00-16:00. Uzupełnij adres do odbioru dokumentów, dane kontaktowe opiekuna oraz czas odpowiedzi na zapytania.",
    },
    {
      category: "oferty",
      title: "Oferta na start i zmiana biura",
      content:
        "Wpisz promocję dla nowo otwieranych firm (np. bezpłatna pomoc w rejestracji CEIDG/KRS) oraz jak wygląda przejęcie księgowości z innego biura.",
    },
  ],
  commercial_advisor: [
    {
      category: "cennik",
      title: "Cennik produktów i progi rabatowe",
      content:
        "Wpisz ceny katalogowe netto, progi rabatowe przy zamówieniach hurtowych oraz walutę i warunki przedpłaty / kredytu kupieckiego.",
    },
    {
      category: "dostawa",
      title: "Dostawa, transport paletowy i stawka za km",
      content:
        "Wpisz koszt dostawy za km lub stawkę za paletę, minimalny koszt transportu, możliwości rozładunku (winda / HDS) i termin dostawy.",
    },
    {
      category: "produkcja",
      title: "Produkcja, stany magazynowe i realizacja",
      content:
        "Standardowy czas produkcji / kompletacji: 5-10 dni roboczych od potwierdzenia zamówienia i zaksięgowania zaliczki. Uzupełnij minimum logistyczne.",
    },
    {
      category: "oferty",
      title: "Aktualne promocje handlowe i wyceny",
      content:
        "Wpisz bieżące akcje promocyjne, ważność ofert handlowych (np. 14 dni) oraz dane potrzebne do przygotowania szybkiej wyceny.",
    },
  ],
  other: [
    {
      category: "cennik",
      title: "Cennik głównych usług i produktów",
      content:
        "Wpisz aktualne ceny netto/brutto, zakres wliczony w cenę oraz ewentualne dopłaty za pilną realizację lub dodatkowy zakres.",
    },
    {
      category: "dostawa",
      title: "Dostawa, dojazd i stawka za km",
      content:
        "Wpisz aktualną stawkę transportu (np. koszt dostawy za km), obszar obsługi oraz warunki bezpłatnej dostawy lub odbioru osobistego.",
    },
    {
      category: "biuro",
      title: "Biuro, adres i godziny pracy",
      content:
        "Biuro czynne pon.-pt. 8:00-17:00. Uzupełnij dokładny adres, telefon, e-mail oraz preferowany sposób umawiania spotkań i wycen.",
    },
    {
      category: "oferty",
      title: "Aktualne oferty i terminy realizacji",
      content:
        "Wpisz bieżące promocje, najbliższe wolne terminy realizacji oraz najważniejsze informacje potrzebne do przygotowania oferty.",
    },
  ],
};

export function getStarterPackLabel(roleCategory: AssistantRoleCategory): string {
  return ROLE_PACK_LABELS[roleCategory] ?? ROLE_PACK_LABELS.other;
}

export function buildStarterKnowledgeTiles(
  roleCategory: AssistantRoleCategory,
  existingTiles: AssistantKnowledgeTile[],
  options?: { todayIso?: string }
): {
  added: AssistantKnowledgeTile[];
  merged: AssistantKnowledgeTile[];
  skippedCount: number;
} {
  const seeds = STARTER_SEEDS_BY_ROLE[roleCategory] ?? STARTER_SEEDS_BY_ROLE.other;
  const todayIso =
    options?.todayIso && /^\d{4}-\d{2}-\d{2}$/.test(options.todayIso)
      ? options.todayIso
      : new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();

  const existingCategories = new Set(existingTiles.map((t) => t.category));
  const remainingSlots = Math.max(0, MAX_KNOWLEDGE_TILES - existingTiles.length);

  const added: AssistantKnowledgeTile[] = [];
  let skippedCount = 0;

  for (let i = 0; i < seeds.length; i++) {
    const seed = seeds[i];
    if (existingCategories.has(seed.category)) {
      skippedCount++;
      continue;
    }
    if (added.length >= remainingSlots) {
      skippedCount++;
      continue;
    }
    added.push({
      id: `tile_start_${seed.category}_${Date.now().toString(36)}_${i}`,
      title: seed.title.slice(0, 100),
      category: seed.category,
      content: seed.content.slice(0, MAX_KNOWLEDGE_TILE_CONTENT_CHARS),
      validAsOf: todayIso,
      active: true,
      updatedAt: nowIso,
    });
    existingCategories.add(seed.category);
  }

  return {
    added,
    merged: [...added, ...existingTiles],
    skippedCount,
  };
}
