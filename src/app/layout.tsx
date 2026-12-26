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
  weight: ["400", "600", "700"],
  display: "swap",
  preload: false,
});

const ADSENSE_CLIENT =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "ca-pub-8011563163490345";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  other: { "google-adsense-account": ADSENSE_CLIENT },
  icons: {
    icon: [
      { url: "/icon-96.png?v=12", type: "image/png", sizes: "96x96" },
      { url: "/icon-48.png?v=12", type: "image/png", sizes: "48x48" },
      { url: "/icon-192.png?v=12", type: "image/png", sizes: "192x192" },
      { url: "/favicon.ico?v=12", sizes: "any" },
      { url: "/icon.svg?v=12", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico?v=12",
    apple: "/apple-icon.png?v=12",
  },
  title: "CalcuPDF - Generator Ofert, Faktur PDF, Umów i Kalkulatory",
  description:
    "Darmowe narzędzia dla firm: generator ofert A4, faktur VAT KSeF, listów CMR, umów PDF, 9 kalkulatorów oraz własny Asystent AI. Bez rejestracji, prosto do PDF.",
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
    "asystent ai dla firmy",
    "calcupdf",
  ],
  openGraph: {
    type: "website",
    locale: "pl_PL",
    siteName: "CalcuPDF",
    title: "CalcuPDF - Generator Ofert, Faktur PDF, Umów i Kalkulatory",
    description:
      "Darmowe narzędzia dla firm: generator ofert A4, faktur VAT KSeF, listów CMR, umów PDF, 9 kalkulatorów oraz własny Asystent AI. Bez rejestracji, prosto do PDF.",
    images: [
      {
        url: "/assets/fox-logo-3d.jpg",
        width: 1024,
        height: 1024,
        alt: "CalcuPDF - Lisek AI i narzędzia PDF",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CalcuPDF - Generator Ofert, Faktur PDF, Umów i Kalkulatory",
    description:
      "Darmowe narzędzia dla firm: oferty A4, faktury VAT KSeF, CMR, umowy PDF, 9 kalkulatorów oraz własny Asystent AI - bez rejestracji.",
    images: ["/assets/fox-logo-3d.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "CalcuPDF",
  alternateName: ["CalcuPDF.com", "CalcuPDF"],
  url: `${SITE_URL}/`,
  inLanguage: "pl-PL",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "CalcuPDF",
  url: `${SITE_URL}/`,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  description:
    "Darmowe narzędzia dla firm: generator ofert A4 PDF/JPG, 9 typów faktur VAT KSeF FA(3), pełny CMR, 9 wzorów umów, 9 kalkulatorów oraz własny Asystent AI działające lokalnie w przeglądarce.",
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
      name: "Czy generator ofert i faktur CalcuPDF jest bezpieczny dla moich danych?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Tak. W trybie gościa szkice dokumentów oraz eksport PDF i JPG działają wyłącznie lokalnie w Twojej przeglądarce (localStorage) bez przymusowego zakładania konta; dobrowolne funkcje sieciowe to m.in. Konto Firmowe Google (Firebase Firestore eur3), czat Lisek AI (/api/ai), sprawdzanie MF/NBP oraz formularze Tally B2B.",
      },
    },
    {
      "@type": "Question",
      name: "Czy oferta handlowa musi mieć NIP i jak przygotować ofertę dla klienta prywatnego?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Oferta handlowa nie musi zawierać NIP, jednak przy wycenie dla firmy warto go wpisać - ułatwia to późniejsze wystawienie faktury VAT. Dla klienta prywatnego wystarczy imię, nazwisko, adres, czytelna cena brutto, opis zakresu prac, termin realizacji i warunki płatności (pole NIP zostawiasz puste).",
      },
    },
    {
      "@type": "Question",
      name: "Czy podawać ceny netto czy brutto i co zrobić, jeśli jestem zwolniony z VAT?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Najlepiej pokazać obie wartości - generator CalcuPDF wylicza je automatycznie. Jeśli korzystasz ze zwolnienia z VAT, zaznacz opcję Zwolniony z VAT, a dokument wyświetli jedną cenę oraz stosowną adnotację prawną (np. art. 113 ust. 1 i 9 ustawy o VAT).",
      },
    },
    {
      "@type": "Question",
      name: "Jak długo powinna być ważna oferta i czy mogę dodać własne logo?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Najczęściej 7-30 dni - krótszy termin zachęca do decyzji i chroni przed zmianą cen materiałów. W trybie Indywidualny Design możesz wgrać własne logo (PNG, JPG, SVG, WebP), dopasować paletę kolorów, dodać pieczątkę, znak wodny i podpis oraz zapisać styl na kolejne oferty.",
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
      </head>
      <body className="min-h-full flex flex-col bg-[#F6F3EE] text-[#20252B] font-sans">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-[#20252B] focus:px-4 focus:py-2.5 focus:text-xs focus:font-bold focus:text-[#E98636] focus:shadow-xl"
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
