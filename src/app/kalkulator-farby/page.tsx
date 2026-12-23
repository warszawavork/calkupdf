import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { AdSlot } from "@/components/AdSlot";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";
import { PaintCalcClient } from "./PaintCalcClient";

export const metadata: Metadata = {
  title: "Kalkulator Farby i Malowania PDF/JPG — Litry, wiadra i grunt | CalcuPDF",
  description:
    "Policz ile litrów farby, wiader i gruntu potrzebujesz na ściany i sufit (1–3 warstwy). Pobierz gotową listę zakupów A4 w PDF/JPG lub przenieś wycenę do Generatora Ofert.",
  alternates: { canonical: "/kalkulator-farby" },
};

export default function KalkulatorFarbyPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <PaintCalcClient />
        <LegalDisclaimerBanner kind="calculators" className="!max-w-5xl" />
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="paint-mid-leaderboard" />
        </div>
        <ToolGuide slug="kalkulator-farby" />
      </main>

      <SiteFooter />
    </div>
  );
}
