import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { SITE_URL } from "@/lib/siteConfig";
import { FoxHelperWidget } from "@/components/FoxHelperWidget";
import { ChunkRecoveryGuard } from "@/components/ChunkRecoveryGuard";
import { PwaManager } from "@/components/PwaManager";
import { ShortcutsHelpModal } from "@/components/ShortcutsHelpModal";
import { AutoCloudSyncBridge } from "@/components/AutoCloudSyncBridge";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const ADSENSE_CLIENT =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "ca-pub-8011563163490345";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  other: { "google-adsense-account": ADSENSE_CLIENT },
  icons: {
    icon: [
      { url: "/icon-48.png?v=9", type: "image/png", sizes: "48x48" },
      { url: "/icon-96.png?v=9", type: "image/png", sizes: "96x96" },
      { url: "/icon-192.png?v=9", type: "image/png", sizes: "192x192" },
      { url: "/favicon.ico?v=9", sizes: "any" },
    ],
    shortcut: "/favicon.ico?v=9",
    apple: "/apple-icon.png?v=9",
  },
  alternates: {
    canonical: "/",
    languages: {
      pl: "/",
      en: "/en",
      "x-default": "/en",
    },
  },
  title: "CalcuPDF — Generator Ofert PDF, Faktur VAT KSeF, Umów i Kalkulatory 2026",
  description:
    "Twórz profesjonalne oferty handlowe A4 (także bez VAT), faktury VAT KSeF FA(3), listy CMR, umowy kupna-sprzedaży samochodu i kosztorysy z eksportem do PDF i JPG. Własne logo, pieczątka, podpis i katalog usług.",
  keywords: [
    "generator ofert pdf",
    "generator ofert handlowych",
    "oferta bez vat wzór",
    "kosztorys pdf",
    "generator faktur vat ksef",
    "umowa kupna sprzedaży samochodu pdf",
    "kalkulator płytek 3d",
    "kalkulator budowy domu 2026",
    "kalkulator wynagrodzeń 2026",
    "kalkulator marży i narzutu",
    "calcupdf",
  ],
  openGraph: {
    type: "website",
    locale: "pl_PL",
    siteName: "CalcuPDF",
    title: "CalcuPDF — Generator Ofert PDF/JPG, Faktur VAT KSeF i Kalkulatory",
    description:
      "Profesjonalne narzędzia biznesowe dla firm i wykonawców: oferty A4 z własnym logo i pieczątką, faktury VAT KSeF, umowy, protokoły oraz 9 kalkulatorów z eksportem do PDF i JPG.",
    images: [
      {
        url: "/assets/fox-logo-3d.jpg",
        width: 1024,
        height: 1024,
        alt: "CalcuPDF 3D Origami Fox Mascot",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CalcuPDF — Generator Ofert PDF/JPG i Kalkulatory",
    description:
      "Twórz oferty A4 z własnym logo i znakiem wodnym oraz kalkulacje prosto do PDF i JPG — bez rejestracji.",
    images: ["/assets/fox-logo-3d.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "CalcuPDF",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "PLN",
  },
  description:
    "Darmowy generator ofert A4 PDF/JPG, 9 typów faktur (w tym korygująca, zaliczkowa, VAT marża) ze szkicem XML KSeF FA(3), pełny CMR (4 kopie PDF), 9 wzorów umów/pism oraz kalkulatory budowlane i wynagrodzeń 2026 działające lokalnie w przeglądarce.",
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Jak zrobić ofertę handlową w PDF?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Uzupełnij dane firmy, klienta oraz pozycje w generatorze ofert CalcuPDF i kliknij Pobierz PDF A4. Plik zapisze się od razu na komputerze lub telefonie, a tekst jest wyraźny i gotowy do wysłania lub wydruku.",
      },
    },
    {
      "@type": "Question",
      name: "Czy generator ofert i faktur CalcuPDF jest darmowy i bezpieczny?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Tak. Korzystanie z generatora ofert, 9 typów faktur (w tym szkicu XML KSeF FA(3)), listu CMR, wzorów umów oraz kalkulatorów jest bezpłatne i nie wymaga zakładania konta. W trybie gościa szkice dokumentów zapisują się lokalnie w Twojej przeglądarce (localStorage); dobrowolne funkcje sieciowe to m.in. Konto Firmowe Google (Firebase Firestore eur3), generowanie wektorowego PDF (/api/pdf), czat Lisek AI (/api/ai), sprawdzanie MF/NBP oraz formularze Tally B2B.",
      },
    },
    {
      "@type": "Question",
      name: "Czy oferta handlowa musi mieć NIP i jak przygotować ofertę dla klienta prywatnego?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Oferta handlowa nie musi zawierać NIP, jednak przy wycenie dla firmy warto go wpisać — ułatwia to późniejsze wystawienie faktury VAT. Dla klienta prywatnego wystarczy imię, nazwisko, adres, czytelna cena brutto, opis zakresu prac, termin realizacji i warunki płatności (pole NIP zostawiasz puste).",
      },
    },
    {
      "@type": "Question",
      name: "Czy podawać ceny netto czy brutto i co zrobić, jeśli jestem zwolniony z VAT?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Najlepiej pokazać obie wartości — generator CalcuPDF wylicza je automatycznie. Jeśli korzystasz ze zwolnienia z VAT, zaznacz opcję Zwolniony z VAT, a dokument wyświetli jedną cenę oraz stosowną adnotację prawną (np. art. 113 ust. 1 i 9 ustawy o VAT).",
      },
    },
    {
      "@type": "Question",
      name: "Jak długo powinna być ważna oferta i czy mogę dodać własne logo?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Najczęściej 7–30 dni — krótszy termin zachęca do decyzji i chroni przed zmianą cen materiałów. W trybie Indywidualny Design możesz wgrać własne logo (PNG, JPG, SVG, WebP), dopasować paletę kolorów, dodać pieczątkę, znak wodny i podpis oraz zapisać styl na kolejne oferty.",
      },
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pl"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';localStorage.removeItem('calcupdf_theme_v1');}catch(e){}window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments);}window.gtag=window.gtag||gtag;gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',functionality_storage:'granted',security_storage:'granted',wait_for_update:500});try{var gpc=Boolean(navigator&&navigator.globalPrivacyControl);if(!gpc){var s=localStorage.getItem('calcupdf_consent_v2');if(s){var p=JSON.parse(s);var ads=Boolean(p&&(p.ads===true||p.level==='all'));var ana=Boolean(p&&(p.analytics===true||p.level==='all'));if(ads||ana){gtag('consent','update',{ad_storage:ads?'granted':'denied',ad_user_data:ads?'granted':'denied',ad_personalization:ads?'granted':'denied',analytics_storage:ana?'granted':'denied'});}}}}catch(e){}})();`,
          }}
        />
        <script
          async
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
          crossOrigin="anonymous"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-white text-slate-900 font-sans">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-slate-950 focus:px-4 focus:py-2.5 focus:text-xs focus:font-bold focus:text-amber-300 focus:shadow-xl"
        >
          Przejdź do treści głównej
        </a>
        <ChunkRecoveryGuard />
        <div id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
          {children}
        </div>
        <PwaManager />
        <AutoCloudSyncBridge />
        <ShortcutsHelpModal />
        <FoxHelperWidget />
        <CookieConsentBar />
      </body>
    </html>
  );
}
