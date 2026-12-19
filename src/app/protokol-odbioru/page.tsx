import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { ProtocolPageClient } from "./ProtocolPageClient";

export const metadata: Metadata = {
  title: "Darmowy Protokół Odbioru Prac PDF i JPG Online — CalcuPDF",
  description:
    "Wygeneruj gotowy protokół odbioru robót budowlanych, remontowych lub usługowych w formacie A4 PDF i JPG — bez rejestracji, 100% w przeglądarce.",
  alternates: { canonical: "/protokol-odbioru" },
};

export default function ProtokolOdbioruPage() {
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
                Protokół Odbioru Prac → PDF
              </span>
            </div>
          </Link>
          <Link href="/" className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            ← Wszystkie 12 narzędzi
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <ProtocolPageClient />
        <div className="mx-auto max-w-4xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="protocol-mid-leaderboard" />
        </div>
              <ToolGuide slug="protokol-odbioru" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
