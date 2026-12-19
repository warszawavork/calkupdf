import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SITE_URL } from "@/lib/siteConfig";
import { FoxHelperWidget } from "@/components/FoxHelperWidget";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  icons: {
    icon: [
      { url: "/assets/fox-favicon.png?v=4", type: "image/png", sizes: "64x64" },
      { url: "/favicon.ico?v=4", sizes: "any" },
    ],
    shortcut: "/favicon.ico?v=4",
    apple: "/assets/fox-logo-3d.jpg?v=4",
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
    "Darmowy generator ofert A4 PDF/JPG z własnym logo, znakiem wodnym i paletą stylów oraz kalkulatory budowlane i biznesowe działające w 100% w przeglądarce.",
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Czy generator ofert CalcuPDF jest całkowicie darmowy?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Tak, korzystanie z generatora ofert A4 (PDF i JPG) oraz kalkulatorów w CalcuPDF jest w 100% bezpłatne i nie wymaga zakładania konta.",
      },
    },
    {
      "@type": "Question",
      name: "Czy moje logo firmy i dane klientów są wysyłane na serwer?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Nie. Całe generowanie PDF i JPG oraz zapis własnego stylu (logo, kolory, znak wodny, historia ofert) odbywa się lokalnie w Twojej przeglądarce (localStorage).",
      },
    },
    {
      "@type": "Question",
      name: "Jak zapisać własny szablon oferty na kolejne wyceny?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "W trybie Indywidualny Design wybierz paletę kolorów, wgraj logo i znak wodny, a następnie kliknij 'Zapisz mój styl w przeglądarce'. Przy kolejnej wizycie Twój styl wczyta się automatycznie.",
      },
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pl"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        {children}
        <FoxHelperWidget />
      </body>
    </html>
  );
}
