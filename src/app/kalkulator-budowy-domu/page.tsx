import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { HouseCalcClient } from "./HouseCalcClient";

export const metadata: Metadata = {
  title: "Darmowy Kalkulator Budowy Domu 2026 PDF — Działka, Media, Fundament, Wykończenie | CalcuPDF",
  description:
    "Policz pełny koszt budowy domu w 2026: działka, architekt, geodeta, prąd, woda/studnia, szambo/oczyszczalnia, fundament, stan surowy, instalacje, wykończenie i płot. Pobierz kosztorys A4 w PDF.",
  alternates: { canonical: "/kalkulator-budowy-domu" },
};

export default function KalkulatorBudowyDomuPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <HouseCalcClient />
        <div className="mx-auto max-w-[1440px] px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="house-mid-leaderboard" />
        </div>
              <ToolGuide slug="kalkulator-budowy-domu" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
