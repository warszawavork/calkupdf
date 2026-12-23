import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { AdSlot } from "@/components/AdSlot";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";
import { FlooringCalcClient } from "./FlooringCalcClient";

export const metadata: Metadata = {
  title: "Kalkulator Paneli Podłogowych PDF/JPG — Paczki, podkład i listwy | CalcuPDF",
  description:
    "Policz dokładnie ile paczek paneli podłogowych z zapasem %, podkładu i listew przypodłogowych potrzebujesz. Eksportuj listę zakupów A4 do PDF i JPG.",
  alternates: { canonical: "/kalkulator-paneli" },
};

export default function KalkulatorPaneliPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <FlooringCalcClient />
        <LegalDisclaimerBanner kind="calculators" className="!max-w-5xl" />
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="flooring-mid-leaderboard" />
        </div>
        <ToolGuide slug="kalkulator-paneli" />
      </main>

      <SiteFooter />
    </div>
  );
}
