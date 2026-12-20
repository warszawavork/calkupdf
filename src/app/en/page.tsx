import type { Metadata } from "next";
import { EnHomeClient } from "./EnHomeClient";

export const metadata: Metadata = {
  title:
    "CalcuPDF — Free Online Quote, Invoice & CMR PDF Generator + 3D Calculators",
  description:
    "Create professional A4 quotes, VAT invoices (+ KSeF XML), 4-copy CMR notes with LDM calculator, bilingual car contracts, handover protocols, and 3D tile/paint/flooring calculations straight to PDF & JPG — 100% free in your browser with luxury Dark Mode & encrypted Desk backup.",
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
      "Free A4 PDF & JPG business suite running 100% client-side: quotes with per-item discounts & 3D snapshots, 9 invoice types + KSeF FA(3) XML, 4-copy CMR, bilingual contracts, PNG stamps & encrypted Desk backup.",
  },
};

export default function EnHomePage() {
  return <EnHomeClient />;
}
