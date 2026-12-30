import type { Metadata } from "next";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SmartContractFillerClient } from "@/components/SmartContractFillerClient";

export const metadata: Metadata = {
  title: "Wypełniacz Umów i Dokumentów (Ankieta -> PDF) | CalcuPDF",
  description:
    "Wgraj własną umowę PDF lub TXT albo wybierz szablon. System sam wykryje luki do wypełnienia, zamieni je w prostą ankietę pytań i wygeneruje gotowy dokument A4 PDF lokalnie w przeglądarce.",
  alternates: {
    canonical: "/wypelniacz-umow",
  },
};

export default function SmartContractFillerPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#20252B]">
      <SiteNavbar />
      <main>
        <SmartContractFillerClient />
      </main>
    </div>
  );
}
