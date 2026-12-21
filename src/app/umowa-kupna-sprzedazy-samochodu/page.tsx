import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { RelatedSeoCluster } from "@/components/RelatedSeoCluster";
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
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <CarContractClient />
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="car-contract-leaderboard" />
        </div>
              <ToolGuide slug="umowa-kupna-sprzedazy-samochodu" />
      </main>

      <RelatedSeoCluster cluster="auto" currentHref="/umowa-kupna-sprzedazy-samochodu" />
      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
