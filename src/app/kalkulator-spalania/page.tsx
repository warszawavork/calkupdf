import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { AdSlot } from "@/components/AdSlot";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";
import { FuelCalcClient } from "./FuelCalcClient";

export const metadata: Metadata = {
  title: "Kalkulator Spalania i Dziennik Tankowań PDF (Benzyna, Diesel, EV) — CalcuPDF",
  description:
    "Policz spalanie auta (benzyna, diesel, elektryk kWh/100 km), zapisuj tankowania w przeglądarce dla swojej marki i modelu oraz pobieraj miesięczny raport A4 w PDF i JPG.",
  alternates: { canonical: "/kalkulator-spalania" },
};

export default function KalkulatorSpalaniaPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <FuelCalcClient />
        <LegalDisclaimerBanner kind="calculators" className="!max-w-5xl" />
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="fuel-mid-leaderboard" />
        </div>
        <ToolGuide slug="kalkulator-spalania" />
      </main>

      <SiteFooter />
    </div>
  );
}
