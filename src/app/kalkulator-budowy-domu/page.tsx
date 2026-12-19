import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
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
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3 group">
            <FoxLogo className="h-12 w-12" />
            <div className="leading-tight">
              <span className="block text-xl font-extrabold tracking-tight text-slate-900">
                Calcu<span className="text-amber-600">PDF</span>
              </span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Kalkulator Budowy Domu → PDF
              </span>
            </div>
          </Link>
          <Link href="/" className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            ← Wszystkie narzędzia
          </Link>
        </div>
      </header>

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
