import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { TransportCalcClient } from "./TransportCalcClient";

export const metadata: Metadata = {
  title: "Darmowy Kalkulator Kosztu Transportu, Paliwa i Frachtu PDF — CalcuPDF",
  description:
    "Policz koszt paliwa, opłaty drogowe, stawkę za kilometr i sugerowany fracht netto dla tras krajowych i międzynarodowych (TSL). Eksportuj kalkulację A4 do PDF i JPG.",
  alternates: { canonical: "/kalkulator-transportu" },
};

export default function KalkulatorTransportuPage() {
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
                Kalkulator Transportu TSL → PDF
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/generator-cmr" className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
              Otwórz Generator CMR →
            </Link>
            <Link href="/" className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              ← Start
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <TransportCalcClient />
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="transport-mid-leaderboard" />
        </div>
              <ToolGuide slug="kalkulator-transportu" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
