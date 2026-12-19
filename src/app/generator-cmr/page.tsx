import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { CmrPageClient } from "./CmrPageClient";

export const metadata: Metadata = {
  title: "Darmowy Generator CMR PDF Online — Międzynarodowy List Przewozowy | CalcuPDF",
  description:
    "Wypełnij i pobierz międzynarodowy list przewozowy CMR w formacie A4 PDF i JPG za darmo. Gotowy druk dla transportu, spedycji i logistyki (TSL) — 100% w przeglądarce.",
  alternates: { canonical: "/generator-cmr" },
};

export default function GeneratorCmrPage() {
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
                Generator CMR · Transport i Logistyka
              </span>
            </div>
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Wszystkie 12 narzędzi
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <CmrPageClient />
        <div className="mx-auto max-w-[1440px] px-4 pb-10 sm:px-8 space-y-8">
          <AdSlot variant="leaderboard" slotId="cmr-mid-leaderboard" />
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs text-xs text-slate-600 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              Czym jest międzynarodowy list przewozowy CMR?
            </h2>
            <p>
              List przewozowy <strong>CMR</strong> to podstawowy dokument
              potwierdzający zawarcie umowy o międzynarodowy przewóz drogowy
              towarów (Konwencja CMR). Zawiera dane nadawcy (pole 1), odbiorcy
              (pole 2), miejsce przeznaczenia i załadunku (pola 3–4), opis
              ładunku, wagę brutto i objętość (pola 6–12), instrukcje nadawcy
              (pole 13), dane przewoźnika (pole 16) oraz podpisy stron (pola
              22–24).
            </p>
          </section>
        </div>
              <ToolGuide slug="generator-cmr" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
