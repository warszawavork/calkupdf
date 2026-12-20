import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { SITE_URL } from "@/lib/siteConfig";
import { FoxHelperWidget } from "@/components/FoxHelperWidget";
import { ChunkRecoveryGuard } from "@/components/ChunkRecoveryGuard";
import { PwaManager } from "@/components/PwaManager";
import { ShortcutsHelpModal } from "@/components/ShortcutsHelpModal";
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

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  icons: {
    icon: [
      { url: "/assets/fox-favicon.png?v=7", type: "image/png", sizes: "64x64" },
      { url: "/favicon.ico?v=7", sizes: "any" },
    ],
    shortcut: "/favicon.ico?v=7",
    apple: "/assets/fox-logo-3d.jpg?v=7",
  },
  alternates: {
    canonical: "/",
    languages: {
      pl: "/",
      en: "/en",
      "x-default": "/en",
    },
  },
  title: "CalcuPDF — Darmowy Generator Ofert PDF/JPG, Faktur i Kalkulatory",
  description:
    "Twórz profesjonalne oferty handlowe A4, faktury, kosztorysy i kalkulacje budowlane z natychmiastowym eksportem do PDF i JPG. Własne logo, znak wodny, 10 stylów — 100% w przeglądarce bez rejestracji.",
  keywords: [
    "generator ofert pdf",
    "darmowy generator ofert",
    "kosztorys pdf",
    "generator faktur",
    "kalkulator płytek pdf",
    "calkupdf",
    "free quote generator pdf",
    "free invoice generator",
  ],
  openGraph: {
    type: "website",
    locale: "pl_PL",
    siteName: "CalcuPDF",
    title: "CalcuPDF — Generator Ofert PDF/JPG i Kalkulatory",
    description:
      "Darmowe narzędzia biznesowe 100% w przeglądarce: oferty A4 z własnym logo i znakiem wodnym, faktury oraz kalkulatory z eksportem do PDF i JPG.",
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
      name: "Czy generator ofert i faktur CalcuPDF jest całkowicie darmowy?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Tak, korzystanie z generatora ofert, 9 typów faktur (w tym szkicu XML KSeF FA(3)), listu CMR, wzorów umów oraz kalkulatorów w CalcuPDF jest w 100% bezpłatne i nie wymaga zakładania konta.",
      },
    },
    {
      "@type": "Question",
      name: "Czy moje logo firmy i dane klientów są wysyłane na serwer?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Nie. Całe generowanie PDF, JPG i XML oraz zapis stylu, historii dokumentów i książki kontrahentów odbywa się lokalnie w Twojej przeglądarce (localStorage). Jedynie dobrowolne pytania wpisane w czacie pomocnika AI Liska trafiają do /api/ai.",
      },
    },
    {
      "@type": "Question",
      name: "Jak przenieść wszystkie zapisane dokumenty na inny komputer?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "W panelu Moje Biurko kliknij Dostosuj i użyj opcji Pełna kopia JSON, aby wyeksportować lub wczytać wszystkie zapisane oferty, faktury, kontrahentów, style i kalkulacje jednym plikiem.",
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
            __html: `(function(){try{var t=localStorage.getItem('calcupdf_theme_v1');if(t==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}}catch(e){}})();`,
          }}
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
      <body className="min-h-full flex flex-col bg-white text-slate-900 dark:bg-[#090B0F] dark:text-[#F4F5F7] font-sans transition-colors duration-200">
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
        <ShortcutsHelpModal />
        <FoxHelperWidget />
      </body>
    </html>
  );
}
