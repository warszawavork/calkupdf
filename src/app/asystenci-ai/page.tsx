import type { Metadata } from "next";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { AiAssistantsPageClient } from "@/components/AiAssistantsPageClient";

export const metadata: Metadata = {
  title: "Asystenci AI - Strefa zamknięta | CalcuPDF",
  description:
    "Zamknięty podgląd produktu Asystenci AI CalcuPDF. Dostęp kontrolowany przez administratora.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AiAssistantsPage() {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <SiteNavbar />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-8 sm:py-10">
        <AiAssistantsPageClient />
      </main>

      <SiteFooter />
    </div>
  );
}
