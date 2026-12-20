import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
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
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F6F5F2] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <CmrPageClient />
        <div className="mx-auto max-w-[1440px] px-4 pb-10 sm:px-8 space-y-8">
          <AdSlot variant="leaderboard" slotId="cmr-mid-leaderboard" />
          <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-8 shadow-xs text-xs text-slate-600 dark:text-[#A7B1C2] leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 dark:text-[#F6F5F2] mb-3">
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
