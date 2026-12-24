import type { Metadata } from "next";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { OwnerCasesInboxClient } from "@/components/OwnerCasesInboxClient";

export const metadata: Metadata = {
  title: "Centrum spraw i leadow AI - Strefa zamknieta | CalcuPDF",
  description:
    "Prywatna skrzynka zapytan (leadow), przekazanych spraw handoff, powiadomien i uprawnien narzedzi asystenta AI.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function OwnerCasesInboxPage() {
  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#20252B] flex flex-col">
      <SiteNavbar />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-8 sm:py-10">
        <OwnerCasesInboxClient />
      </main>

      <SiteFooter />
    </div>
  );
}
