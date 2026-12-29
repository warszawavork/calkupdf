import type { Metadata } from "next";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { AiAssistantsPageClient } from "@/components/AiAssistantsPageClient";

export const metadata: Metadata = {
  title: "Asystenci AI - Studio Zespołu do 3 Botów (100 odpowiedzi dziennie) | CalcuPDF",
  description:
    "Stwórz do 3 wyspecjalizowanych firmowych botów AI (1. kontakt, zasady i cennik, ekspert ogólny) ze wspólną i indywidualną bazą wiedzy. 100 odpowiedzi dziennie łącznie na konto.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AiAssistantsPage() {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <SiteNavbar />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-2 sm:px-6 sm:py-3.5">
        <AiAssistantsPageClient />
      </main>

      <SiteFooter />
    </div>
  );
}
