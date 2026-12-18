import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "CalkuPDF — Darmowy Generator Ofert PDF/JPG, Faktur i Kalkulatory",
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
    siteName: "CalkuPDF",
    title: "CalkuPDF — Generator Ofert PDF/JPG i Kalkulatory",
    description:
      "Darmowe narzędzia biznesowe 100% w przeglądarce: oferty A4 z własnym logo i znakiem wodnym, faktury oraz kalkulatory z eksportem do PDF i JPG.",
  },
  twitter: {
    card: "summary_large_image",
    title: "CalkuPDF — Generator Ofert PDF/JPG i Kalkulatory",
    description:
      "Twórz oferty A4 z własnym logo i znakiem wodnym oraz kalkulacje prosto do PDF i JPG — bez rejestracji.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "CalkuPDF",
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
      </head>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
