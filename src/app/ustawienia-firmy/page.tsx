import type { Metadata } from "next";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { CompanySettingsStudio } from "@/components/CompanySettingsStudio";

export const metadata: Metadata = {
  title: "Ustawienia Firmy, Zespół i Katalog Usług | CalcuPDF",
  description:
    "Skonfiguruj styl firmy (logo, kolorystyka, znak wodny), profile doradców z własnym podpisem oraz firmowy katalog usług i towarów do ofert i faktur PDF.",
};

export default function UstawieniaFirmyPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 flex flex-col">
      <SiteNavbar />
      <main className="flex-1">
        <CompanySettingsStudio />
      </main>
      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
