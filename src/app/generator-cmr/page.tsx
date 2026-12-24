import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { AdSlot } from "@/components/AdSlot";
import { CmrPageClient } from "./CmrPageClient";

export const metadata: Metadata = {
  title: "Generator CMR PDF Online - Międzynarodowy List Przewozowy | CalcuPDF",
  description:
    "Wypełnij i pobierz międzynarodowy list przewozowy CMR w formacie A4 PDF i JPG (PL/EN/DE). Gotowy druk dla transportu, spedycji i logistyki (TSL) - 100% w przeglądarce.",
  alternates: { canonical: "/generator-cmr" },
};

export default function GeneratorCmrPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-[#20252B] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <CmrPageClient />
        <div className="mx-auto max-w-[1440px] space-y-8 px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="cmr-mid-leaderboard" />
          <section className="rounded-2xl border border-[#D8D1C6] bg-white p-6 text-xs leading-relaxed text-[#4A525C] shadow-xs sm:p-8">
            <h2 className="mb-3 text-base font-bold text-[#20252B]">
              Czym jest międzynarodowy list przewozowy CMR?
            </h2>
            <p>
              List przewozowy <strong className="text-[#20252B]">CMR</strong> to podstawowy dokument
              potwierdzający zawarcie umowy o międzynarodowy przewóz drogowy
              towarów (Konwencja CMR). Zawiera dane nadawcy (pole 1), odbiorcy
              (pole 2), miejsce przeznaczenia i załadunku (pola 3-4), opis
              ładunku, wagę brutto i objętość (pola 6-12), instrukcje nadawcy
              (pole 13), dane przewoźnika (pole 16) oraz podpisy stron (pola
              22-24).
            </p>
          </section>
        </div>
        <ToolGuide slug="generator-cmr" />
      </main>

      <SiteFooter />
    </div>
  );
}
