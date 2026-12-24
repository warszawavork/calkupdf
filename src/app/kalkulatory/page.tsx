import type { Metadata } from "next";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { CalculatorsHubClient } from "@/components/CalculatorsHubClient";
import { SITE_URL } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "Kalkulatory Budowlane, Biznesowe i Motoryzacyjne PDF - CalcuPDF",
  description:
    "Wszystkie kalkulatory online z eksportem do PDF i JPG: płytki 3D, budowa domu, farba, panele, wynagrodzenia 2026, marża i VAT, stawka godzinowa B2B, spalanie EV oraz koszt transportu TSL.",
  alternates: { canonical: "/kalkulatory" },
  openGraph: {
    locale: "pl_PL",
    siteName: "CalcuPDF",
    type: "website",
    url: `${SITE_URL}/kalkulatory`,
    title: "Kalkulatory Budowlane, Biznesowe i Motoryzacyjne PDF - CalcuPDF",
    description:
      "9 interaktywnych kalkulatorów z wizualizacją 2D/3D i eksportem raportów do PDF A4 oraz JPG.",
    images: [
      {
        url: "/assets/fox-logo-3d.jpg",
        width: 1024,
        height: 1024,
        alt: "CalcuPDF - Kalkulatory",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kalkulatory Budowlane, Finansowe i TSL PDF - CalcuPDF",
    description:
      "Płytki 3D, budowa domu, wynagrodzenia 2026, marża i VAT, spalanie EV oraz koszt frachtu TSL.",
    images: ["/assets/fox-logo-3d.jpg"],
  },
};

export default function KalkulatoryHubPage() {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <SiteNavbar />
      <CalculatorsHubClient />
      <SiteFooter />
    </div>
  );
}
