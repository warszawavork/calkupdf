import type { Metadata } from "next";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { CalculatorsHubClient } from "@/components/CalculatorsHubClient";

export const metadata: Metadata = {
  title: "Kalkulatory Budowlane, Biznesowe i Motoryzacyjne PDF — CalcuPDF",
  description:
    "Wszystkie kalkulatory online z eksportem do PDF i JPG: płytki 3D, budowa domu, farba, panele, wynagrodzenia 2026, marża i VAT, stawka godzinowa B2B, spalanie EV oraz koszt transportu TSL.",
  alternates: { canonical: "/kalkulatory" },
};

export default function KalkulatoryHubPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />
      <CalculatorsHubClient />
      <SiteFooter />
    </div>
  );
}
