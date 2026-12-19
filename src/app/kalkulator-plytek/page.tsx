import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { TileCalcClient } from "./TileCalcClient";

export const metadata: Metadata = {
  title: "Darmowy Kalkulator Płytek PDF i JPG — Policz paczki, odpad i klej | CalcuPDF",
  description:
    "Policz dokładnie ile płytek, paczek, kleju i fugi potrzebujesz na ściany i podłogę z uwzględnieniem odpadu %. Pobierz gotową listę zakupów A4 w PDF/JPG lub przenieś do oferty.",
  alternates: { canonical: "/kalkulator-plytek" },
};

export default function KalkulatorPlytekPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <TileCalcClient />
              <ToolGuide slug="kalkulator-plytek" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
