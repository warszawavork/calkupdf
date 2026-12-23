import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { RelatedSeoCluster } from "@/components/RelatedSeoCluster";
import { ToolGuide } from "@/components/ToolGuide";
import { AdSlot } from "@/components/AdSlot";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";
import { SalaryCalcClient } from "./SalaryCalcClient";

export const metadata: Metadata = {
  title: "Kalkulator Wynagrodzeń 2026 Brutto Netto (UoP, Zlecenie, Dzieło) PDF — CalcuPDF",
  description:
    "Policz wynagrodzenie na rękę w 2026 roku zgodnie z polskim prawem: Umowa o pracę, Zlecenie, Dzieło, ZUS, składka zdrowotna 9%, PIT-2, ulga dla młodych do 26 lat i koszt pracodawcy.",
  alternates: { canonical: "/kalkulator-wynagrodzen" },
};

export default function KalkulatorWynagrodzenPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <SalaryCalcClient />
        <LegalDisclaimerBanner kind="calculators" className="!max-w-5xl" />
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="salary-mid-leaderboard" />
        </div>
        <ToolGuide slug="kalkulator-wynagrodzen" />
      </main>

      <RelatedSeoCluster cluster="finance" currentHref="/kalkulator-wynagrodzen" />
      <SiteFooter />
    </div>
  );
}
