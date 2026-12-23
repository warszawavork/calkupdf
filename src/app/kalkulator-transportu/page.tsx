import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { AdSlot } from "@/components/AdSlot";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";
import { TransportCalcClient } from "./TransportCalcClient";

export const metadata: Metadata = {
  title: "Kalkulator Kosztu Transportu, Paliwa i Frachtu PDF — CalcuPDF",
  description:
    "Policz koszt paliwa, opłaty drogowe, stawkę za kilometr i sugerowany fracht netto dla tras krajowych i międzynarodowych (TSL). Eksportuj kalkulację A4 do PDF i JPG.",
  alternates: { canonical: "/kalkulator-transportu" },
};

export default function KalkulatorTransportuPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <TransportCalcClient />
        <LegalDisclaimerBanner kind="calculators" className="!max-w-5xl" />
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="transport-mid-leaderboard" />
        </div>
        <ToolGuide slug="kalkulator-transportu" />
      </main>

      <SiteFooter />
    </div>
  );
}
