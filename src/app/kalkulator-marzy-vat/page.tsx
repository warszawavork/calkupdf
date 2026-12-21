import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { RelatedSeoCluster } from "@/components/RelatedSeoCluster";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { MarginCalcClient } from "./MarginCalcClient";

export const metadata: Metadata = {
  title: "Darmowy Kalkulator Marży, Narzutu i VAT PDF/JPG — Netto ↔ Brutto | CalcuPDF",
  description:
    "Oblicz zysk netto, marżę %, narzut % oraz cenę sprzedaży brutto z VAT (23%, 8%, 5%, 0%) i pobierz wycenę A4 w PDF lub JPG.",
  alternates: { canonical: "/kalkulator-marzy-vat" },
};

export default function KalkulatorMarzyVatPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <MarginCalcClient />
        <div className="mx-auto max-w-4xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="margin-mid-leaderboard" />
        </div>
              <ToolGuide slug="kalkulator-marzy-vat" />
      </main>

      <RelatedSeoCluster cluster="finance" currentHref="/kalkulator-marzy-vat" />
      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
