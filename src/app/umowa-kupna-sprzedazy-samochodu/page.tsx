import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { CarContractClient } from "./CarContractClient";

export const metadata: Metadata = {
  title: "Darmowy Generator Umowy Kupna-Sprzedaży Samochodu PDF (2026) — CalcuPDF",
  description:
    "Wypełnij online i pobierz gotową umowę kupna-sprzedaży samochodu w formacie A4 PDF i JPG z numerem VIN, przebiegiem, ceną słownie i paragrafami — za darmo bez rejestracji.",
  alternates: { canonical: "/umowa-kupna-sprzedazy-samochodu" },
};

export default function UmowaSamochoduPage() {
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
                Umowa Kupna-Sprzedaży Auta PDF
              </span>
            </div>
          </Link>
          <Link href="/" className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            ← Wszystkie narzędzia
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <CarContractClient />
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="car-contract-leaderboard" />
        </div>
              <ToolGuide slug="umowa-kupna-sprzedazy-samochodu" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
