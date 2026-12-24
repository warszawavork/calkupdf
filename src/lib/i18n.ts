export type Lang = "pl" | "en";

export const LANG_STORAGE_KEY = "calcupdf_lang_v1";

export const UI_TEXT = {
  pl: {
    brandSub: "Dokumenty i Kalkulatory PDF",
    navHome: "Start",
    navGenerators: "Dokumenty",
    navCalculators: "Kalkulatory",
    navConfigurators: "Konfiguratory",
    navAiAssistants: "Asystenci AI",
    browserBadge: "Local-First · Bez rejestracji",
    heroBadge: "Narzędzia biznesowe A4 · Local-First",
    heroTitle1: "Twórz dokumenty i kalkulacje ",
    heroTitleAccent: "prosto do PDF i JPG",
    heroSubtitle:
      "Wybierz narzędzie poniżej - bez przymusowego zakładania konta. Twoje logo, styl i dane zostają bezpiecznie w Twojej przeglądarce.",
    genSectionTitle: "Generatory Dokumentów",
    genSectionSub: "Gotowe dokumenty A4 do pobrania w PDF i JPG",
    calcSectionTitle: "Kalkulatory → PDF / JPG",
    calcSectionSub: "Policz materiały i pobierz gotową listę zakupów lub wycenę",
    activeBadge: "Aktywne",
    startBadge: "Dostępne",
    offerTitle: "Generator Ofert PDF / JPG",
    offerDesc:
      "Szybka biała kartka A4 lub indywidualny design z logo, kolorami i znakiem wodnym.",
    invoiceHubTitle: "Generator Faktur i Dokumentów",
    invoiceHubDesc:
      "Faktura VAT, Korygująca, Zaliczkowa, VAT marża, Proforma, Rachunek, PO, WZ + szkic XML KSeF FA(3).",
    invoiceHubBadge: "9 typów",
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
    option3Title: "Opcja #3: Konfiguratory branżowe 3D",
    option3Desc:
      "Interaktywne konfiguratory kuchni, okien, fotowoltaiki i wykończeń pod klucz w 3D - połączone z generatorem ofert PDF.",
    option3Badge: "Aktywne 3D",
    backHome: "Wróć na stronę główną",
    choiceTitle: "Jaką ofertę chcesz stworzyć?",
    choiceSub:
      "Wybierz tryb pracy - w każdej chwili możesz przełączyć się między nimi.",
    quickBadge: "Opcja 1 · Błyskawiczna",
    quickTitle: "Szybka Oferta PDF",
    quickDesc:
      "Czysta biała kartka A4 - tylko najważniejsze informacje: nazwa firmy, klient, tabela pozycji i kwota. Idealna w 60 sekund.",
    quickCta: "Otwórz Szybką Ofertę",
    customBadge: "Opcja 2 · Pełna personalizacja",
    customTitle: "Stwórz Indywidualny Design",
    customDesc:
      "Dodaj logo firmy, wybierz paletę kolorów, włącz znak wodny, dopasuj sekcje i zapisz swój styl w przeglądarce.",
    customCta: "Otwórz Indywidualny Design",
    invHubBadge: "Wspólny silnik A4 PDF/JPG · 9 typów + KSeF FA(3)",
    invHubHeading: "Jaką fakturę lub dokument chcesz wystawić?",
    invHubSub:
      "Wybierz typ dokumentu sprzedażowego - wszystkie generują czysty plik A4 PDF i JPG w przeglądarce.",
    openGenerator: "Otwórz generator",
  },
  en: {
    brandSub: "PDF Documents & Calculators",
    navHome: "Overview",
    navGenerators: "Documents",
    navCalculators: "Calculators",
    navConfigurators: "Configurators",
    navAiAssistants: "AI Assistants",
    browserBadge: "100% Client-Side · No Signup",
    heroBadge: "A4 Business Tools · 100% in Your Browser",
    heroTitle1: "Create documents & calculations ",
    heroTitleAccent: "straight to PDF & JPG",
    heroSubtitle:
      "Pick a tool below - no mandatory account required. Your company logo, stamps, encrypted backups, and saved Desk documents stay privately in your browser.",
    genSectionTitle: "Document Generators",
    genSectionSub: "Ready-to-send A4 business documents in PDF, JPG & XML",
    calcSectionTitle: "Calculators → PDF / JPG",
    calcSectionSub: "Calculate materials, save named scenarios, and transfer straight into an A4 Quote",
    activeBadge: "Live",
    startBadge: "Available",
    offerTitle: "Quote / Offer Generator (PDF / JPG)",
    offerDesc:
      "Quick white A4 sheet or custom brand design with logo, per-item discounts, PNG stamp, 3D snapshot attachment, and ready client email.",
    invoiceHubTitle: "Invoice & Sales Documents Hub",
    invoiceHubDesc:
      "VAT, Correction, Advance, Margin Scheme, Proforma, Receipt, PO, WZ + KSeF FA(3) XML, Undo/Redo, Focus Mode & PNG stamp.",
    invoiceHubBadge: "9 types",
    cmrTitle: "CMR Consignment Note Generator",
    cmrDesc:
      "International 4-copy road transport CMR with live EUR-pallet & LDM load calculator and company stamp.",
    cmrBadge: "Logistics",
    protocolTitle: "Work Acceptance Protocol",
    protocolDesc:
      "Handover certificate with interactive checklist, 4-photo 2×2 A4 grid, company stamp, and signature lines.",
    tileTitle: "Tile Calculator → PDF",
    tileDesc:
      "3D room preview, waste %, boxes & adhesive → PDF/JPG or 1-click transfer to A4 Quote.",
    marginTitle: "Margin, Markup & VAT Calculator",
    marginDesc: "Net, gross, profit, margin %, markup % + named Desk scenarios → instant PDF/JPG.",
    paintTitle: "Paint Calculator",
    paintDesc: "Walls, ceiling, coats, liters & buckets → PDF/JPG or 1-click Quote transfer.",
    floorTitle: "Flooring / Laminate Calculator",
    floorDesc: "Room area, waste %, packs, underlay & skirting → PDF/JPG or 1-click Quote transfer.",
    option3Title: "Option #3: 3D Industry Configurators",
    option3Desc:
      "Interactive 3D configurators for kitchens, windows, solar PV, and turnkey fit-outs - transfer line items + 3D snapshot directly into your PDF quote.",
    option3Badge: "Live 3D",
    backHome: "Back to Home",
    choiceTitle: "Which offer mode do you want?",
    choiceSub: "Pick your workflow - you can switch between modes anytime.",
    quickBadge: "Option 1 · Instant",
    quickTitle: "Quick PDF Quote",
    quickDesc:
      "Clean white A4 sheet - only the essentials: company, client, line items, and totals. Ready in 60 seconds.",
    quickCta: "Open Quick Quote",
    customBadge: "Option 2 · Full Branding",
    customTitle: "Create Custom Brand Design",
    customDesc:
      "Upload your logo, create a transparent PNG stamp, pick from 10 color palettes, add watermark, and save presets on My Desk.",
    customCta: "Open Custom Design",
    invHubBadge: "Shared A4 PDF/JPG Engine · 9 Live Types + KSeF",
    invHubHeading: "Which invoice or sales document do you need?",
    invHubSub:
      "Choose a document type - all generate crisp A4 PDF & JPG files with Local-First browser drafts.",
    openGenerator: "Open generator",
  },
} as const;
