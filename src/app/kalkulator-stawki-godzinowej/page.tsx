import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { AdSlot } from "@/components/AdSlot";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";
import { FreelanceCalcClient } from "./FreelanceCalcClient";

export const metadata: Metadata = {
  title: "Kalkulator Stawki Godzinowej Freelancera i B2B PDF — CalcuPDF",
  description:
    "Policz swoją minimalną stawkę godzinową i dniówkę na B2B (ryczałt, liniowy, ZUS 2026, urlop). Pobierz gotowe wyliczenie A4 w PDF lub JPG.",
  alternates: { canonical: "/kalkulator-stawki-godzinowej" },
};

export default function KalkulatorStawkiGodzinowejPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <FreelanceCalcClient />
        <LegalDisclaimerBanner kind="calculators" className="!max-w-5xl" />
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="freelance-mid-leaderboard" />
        </div>
        <ToolGuide slug="kalkulator-stawki-godzinowej" />
      </main>

      <SiteFooter />
    </div>
  );
}
