import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { RelatedSeoCluster } from "@/components/RelatedSeoCluster";
import { ToolGuide } from "@/components/ToolGuide";
import { AdSlot } from "@/components/AdSlot";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";
import { HouseCalcClient } from "./HouseCalcClient";

export const metadata: Metadata = {
  title: "Kalkulator Budowy Domu 2026 PDF — Działka, Media, Fundament, Wykończenie | CalcuPDF",
  description:
    "Policz pełny koszt budowy domu w 2026: działka, architekt, geodeta, prąd, woda/studnia, szambo/oczyszczalnia, fundament, stan surowy, instalacje, wykończenie i płot. Pobierz kosztorys A4 w PDF.",
  alternates: { canonical: "/kalkulator-budowy-domu" },
};

export default function KalkulatorBudowyDomuPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <HouseCalcClient />
        <LegalDisclaimerBanner kind="calculators" />
        <div className="mx-auto max-w-[1440px] px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="house-mid-leaderboard" />
        </div>
        <ToolGuide slug="kalkulator-budowy-domu" />
      </main>

      <RelatedSeoCluster cluster="construction" currentHref="/kalkulator-budowy-domu" />
      <SiteFooter />
    </div>
  );
}
