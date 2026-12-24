import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { DocumentsHubClient } from "@/components/DocumentsHubClient";
import { SITE_URL } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title:
    "Centrum Dokumentów PDF i JPG (14 Wzorów PL/EN) - Oferty, Faktury, Najem, Wypowiedzenia - CalcuPDF",
  description:
    "Najpopularniejsze dokumenty A4 PDF, JPG i do wydruku w jednym miejscu: Umowa najmu mieszkania, Najem okazjonalny (art. 19a), Protokół zdawczo-odbiorczy, Wypowiedzenie umowy, Umowa zlecenie i o dzieło, Pełnomocnictwo, Wezwanie do zapłaty, Pokwitowanie zadatku, Oferty, Faktury VAT (9 typów + KSeF XML), CMR oraz Umowa auta.",
  alternates: { canonical: "/dokumenty" },
  openGraph: {
    locale: "pl_PL",
    siteName: "CalcuPDF",
    type: "website",
    url: `${SITE_URL}/dokumenty`,
    title: "Centrum Dokumentów PDF i JPG (14 Wzorów PL/EN) - CalcuPDF",
    description:
      "Gotowe generatory dokumentów A4 PDF, JPG i XML KSeF FA(3) w przeglądarce - oferty, faktury, CMR, najem, umowy i protokoły.",
    images: [
      {
        url: "/assets/fox-logo-3d.jpg",
        width: 1024,
        height: 1024,
        alt: "CalcuPDF - Centrum Dokumentów",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Centrum Dokumentów A4 PDF/JPG - CalcuPDF",
    description:
      "14 gotowych wzorów dokumentów i umów A4 z lokalnym eksportem PDF i JPG.",
    images: ["/assets/fox-logo-3d.jpg"],
  },
};

export default function DokumentyHubPage() {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <SiteNavbar />
      <DocumentsHubClient />
      <SiteFooter />
    </div>
  );
}
