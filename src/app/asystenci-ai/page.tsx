import type { Metadata } from "next";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { AiAssistantsPageClient } from "@/components/AiAssistantsPageClient";

export const metadata: Metadata = {
  title: "Asystenci AI - Darmowe Studio (1 asystent, 100 odpowiedzi dziennie) | CalcuPDF",
  description:
    "Stwórz własnego firmowego Asystenta AI z bazą wiedzy RAG. Każdy zalogowany użytkownik otrzymuje 1 asystenta i 100 odpowiedzi AI dziennie za darmo.",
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
