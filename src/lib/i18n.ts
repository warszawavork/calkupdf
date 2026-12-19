export type Lang = "pl" | "en";

export const LANG_STORAGE_KEY = "calcupdf_lang_v1";

export const UI_TEXT = {
  pl: {
    brandSub: "Dokumenty i Kalkulatory PDF",
    navHome: "Start",
    navGenerators: "Generatory PDF",
    navCalculators: "Kalkulatory",
    browserBadge: "100% w przeglądarce · Bez rejestracji",
    heroBadge: "Darmowe narzędzia biznesowe · 100% w przeglądarce",
    heroTitle1: "Twórz dokumenty i kalkulacje ",
    heroTitleAccent: "prosto do PDF i JPG",
    heroSubtitle:
      "Wybierz narzędzie poniżej — bez zakładania konta, bez opłat. Twoje logo, styl i dane zostają bezpiecznie w Twojej przeglądarce.",
    genSectionTitle: "Generatory Dokumentów",
    genSectionSub: "Gotowe dokumenty A4 do pobrania w PDF i JPG",
    calcSectionTitle: "Kalkulatory → PDF / JPG",
    calcSectionSub: "Policz materiały i pobierz gotową listę zakupów lub wycenę",
    activeBadge: "Aktywne",
    startBadge: "Start",
    offerTitle: "Generator Ofert PDF / JPG",
    offerDesc:
      "Szybka biała kartka A4 lub indywidualny design z logo, kolorami i znakiem wodnym.",
    invoiceHubTitle: "Generator Faktur i Dokumentów",
    invoiceHubDesc:
      "Faktura VAT, Proforma, Receipt (Rachunek), Purchase Order (PO), Packing Slip / WZ.",
    invoiceHubBadge: "6 typów",
    cmrTitle: "Generator CMR (List Przewozowy)",
    cmrDesc:
      "Międzynarodowy list przewozowy CMR dla transportu i spedycji gotowy do druku PDF.",
    cmrBadge: "Logistyka",
    protocolTitle: "Protokół Odbioru Prac",
    protocolDesc:
      "Gotowy druk odbioru robót budowlanych, remontowych i zleceń usługowych.",
    tileTitle: "Kalkulator Płytek → PDF",
    tileDesc:
      "Ściany, podłoga, odpad %, paczki i klej → PDF/JPG lub prosto do oferty.",
    marginTitle: "Kalkulator Marży i VAT",
    marginDesc: "Netto, brutto, zysk, marża %, narzut % → PDF/JPG.",
    paintTitle: "Kalkulator Farby",
    paintDesc: "Ściany, sufit, warstwy, litry i wiadra → PDF/JPG lub oferta.",
    floorTitle: "Kalkulator Paneli",
    floorDesc: "Metraż, zapas %, paczki, podkład i listwy → PDF/JPG lub oferta.",
    option3Title: "Opcja #3: Konfiguratory branżowe",
    option3Desc:
      "Zaawansowane konfiguratory produktów i usług połączone z generatorem ofert — w planach na kolejny etap.",
    option3Badge: "W planach",
    backHome: "Wróć na stronę główną",
    choiceTitle: "Jaką ofertę chcesz stworzyć?",
    choiceSub:
      "Wybierz tryb pracy — w każdej chwili możesz przełączyć się między nimi.",
    quickBadge: "Opcja 1 · Błyskawiczna",
    quickTitle: "Szybka Oferta PDF",
    quickDesc:
      "Czysta biała kartka A4 — tylko najważniejsze informacje: nazwa firmy, klient, tabela pozycji i kwota. Idealna w 60 sekund.",
    quickCta: "Otwórz Szybką Ofertę",
    customBadge: "Opcja 2 · Pełna personalizacja",
    customTitle: "Stwórz Indywidualny Design",
    customDesc:
      "Dodaj logo firmy, wybierz paletę kolorów, włącz znak wodny, dopasuj sekcje i zapisz swój styl w przeglądarce.",
    customCta: "Otwórz Indywidualny Design",
    invHubBadge: "Wspólny silnik A4 PDF/JPG · 5 gotowych typów",
    invHubHeading: "Jaką fakturę lub dokument chcesz wystawić?",
    invHubSub:
      "Wybierz typ dokumentu sprzedażowego — wszystkie generują czysty plik A4 PDF i JPG w przeglądarce.",
    openGenerator: "Otwórz generator",
  },
  en: {
    brandSub: "PDF Documents & Calculators",
    navHome: "Home",
    navGenerators: "PDF Generators",
    navCalculators: "Calculators",
    browserBadge: "100% Client-Side · No Signup",
    heroBadge: "Free Business Tools · 100% in Your Browser",
    heroTitle1: "Create documents & calculations ",
    heroTitleAccent: "straight to PDF & JPG",
    heroSubtitle:
      "Pick a tool below — no account, no fees. Your company logo, style, and data stay privately in your browser.",
    genSectionTitle: "Document Generators",
    genSectionSub: "Ready-to-send A4 business documents in PDF & JPG",
    calcSectionTitle: "Calculators → PDF / JPG",
    calcSectionSub: "Calculate materials and export a clean shopping list or quote",
    activeBadge: "Live",
    startBadge: "Start",
    offerTitle: "Quote / Offer Generator (PDF / JPG)",
    offerDesc:
      "Quick white A4 sheet or custom brand design with logo, color palettes, and watermark.",
    invoiceHubTitle: "Invoice & Sales Documents Hub",
    invoiceHubDesc:
      "VAT Invoice, Proforma, Receipt, Purchase Order (PO), and Packing Slip / Delivery Note.",
    invoiceHubBadge: "6 types",
    cmrTitle: "CMR Consignment Note Generator",
    cmrDesc:
      "International road transport CMR document for logistics & freight — ready for A4 print.",
    cmrBadge: "Logistics",
    protocolTitle: "Work Acceptance Protocol",
    protocolDesc:
      "Handover & completion certificate for contractors, renovations, and service jobs.",
    tileTitle: "Tile Calculator → PDF",
    tileDesc:
      "Walls, floor, waste %, boxes & adhesive → PDF/JPG or 1-click transfer to Quote.",
    marginTitle: "Margin, Markup & VAT Calculator",
    marginDesc: "Net, gross, profit, margin %, markup % → instant PDF/JPG.",
    paintTitle: "Paint Calculator",
    paintDesc: "Walls, ceiling, coats, liters & buckets → PDF/JPG or Quote.",
    floorTitle: "Flooring / Laminate Calculator",
    floorDesc: "Room area, waste %, packs, underlay & skirting → PDF/JPG.",
    option3Title: "Option #3: Industry Configurators",
    option3Desc:
      "Advanced product & service configurators connected to the offer generator — coming in a future phase.",
    option3Badge: "Planned",
    backHome: "Back to Home",
    choiceTitle: "Which offer mode do you want?",
    choiceSub: "Pick your workflow — you can switch between modes anytime.",
    quickBadge: "Option 1 · Instant",
    quickTitle: "Quick PDF Quote",
    quickDesc:
      "Clean white A4 sheet — only the essentials: company, client, line items, and totals. Ready in 60 seconds.",
    quickCta: "Open Quick Quote",
    customBadge: "Option 2 · Full Branding",
    customTitle: "Create Custom Brand Design",
    customDesc:
      "Upload your logo, pick from 10 color palettes, add text/image watermark, and save your style in the browser.",
    customCta: "Open Custom Design",
    invHubBadge: "Shared A4 PDF/JPG Engine · 5 Live Types",
    invHubHeading: "Which invoice or sales document do you need?",
    invHubSub:
      "Choose a document type — all generate crisp A4 PDF & JPG files 100% locally in your browser.",
    openGenerator: "Open generator",
  },
} as const;
