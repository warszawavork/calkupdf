import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { DocumentsHubClient } from "@/components/DocumentsHubClient";

export const metadata: Metadata = {
  title:
    "Centrum Dokumentów PDF i JPG (14 Wzorów PL/EN) — Oferty, Faktury, Najem, Wypowiedzenia — CalcuPDF",
  description:
    "Najpopularniejsze dokumenty A4 PDF, JPG i do wydruku w jednym miejscu: Umowa najmu mieszkania, Najem okazjonalny (art. 19a), Protokół zdawczo-odbiorczy, Wypowiedzenie umowy, Umowa zlecenie i o dzieło, Pełnomocnictwo, Wezwanie do zapłaty, Pokwitowanie zadatku, Oferty, Faktury VAT (9 typów + KSeF XML), CMR oraz Umowa auta.",
  alternates: { canonical: "/dokumenty" },
};

export default function DokumentyHubPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />
      <DocumentsHubClient />
      <SiteFooter />
    </div>
  );
}
