import type { Metadata } from "next";
import { EnHomeClient } from "./EnHomeClient";

export const metadata: Metadata = {
  title:
    "CalcuPDF — Free Online Quote, Invoice & CMR PDF Generator + Calculators",
  description:
    "Create professional A4 quotes, VAT invoices, receipts, purchase orders, CMR consignment notes, and tile/paint/flooring calculations straight to PDF & JPG — 100% free in your browser, no signup.",
  alternates: {
    canonical: "/en",
    languages: {
      pl: "/",
      en: "/en",
      "x-default": "/en",
    },
  },
  openGraph: {
    locale: "en_US",
    title: "CalcuPDF — Free Quote, Invoice & Calculator PDF Studio",
    description:
      "12 free A4 PDF & JPG business tools running 100% client-side. Upload your logo, watermark, and signature with zero signup.",
  },
};

export default function EnHomePage() {
  return <EnHomeClient />;
}
