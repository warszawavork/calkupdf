import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { SalaryCalcClient } from "./SalaryCalcClient";

export const metadata: Metadata = {
  title: "Kalkulator Wynagrodzeń 2026 Brutto Netto (UoP, Zlecenie, Dzieło) PDF — CalcuPDF",
  description:
    "Policz wynagrodzenie na rękę w 2026 roku zgodnie z polskim prawem: Umowa o pracę, Zlecenie, Dzieło, ZUS, składka zdrowotna 9%, PIT-2, ulga dla młodych do 26 lat i koszt pracodawcy.",
  alternates: { canonical: "/kalkulator-wynagrodzen" },
};

export default function KalkulatorWynagrodzenPage() {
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
                Kalkulator Wynagrodzeń 2026 PL
              </span>
            </div>
          </Link>
          <Link href="/kalkulatory" className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            ← Wszystkie kalkulatory
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <SalaryCalcClient />
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="salary-mid-leaderboard" />
        </div>
              <ToolGuide slug="kalkulator-wynagrodzen" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
