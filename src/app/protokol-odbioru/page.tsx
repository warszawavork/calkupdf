import { SiteNavbar } from "@/components/SiteNavbar";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { RelatedSeoCluster } from "@/components/RelatedSeoCluster";
import { ToolGuide } from "@/components/ToolGuide";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { ProtocolPageClient } from "./ProtocolPageClient";

export const metadata: Metadata = {
  title: "Darmowy Protokół Odbioru Prac PDF i JPG Online — CalcuPDF",
  description:
    "Wygeneruj gotowy protokół odbioru robót budowlanych, remontowych lub usługowych w formacie A4 PDF i JPG — bez rejestracji, 100% w przeglądarce.",
  alternates: { canonical: "/protokol-odbioru" },
};

export default function ProtokolOdbioruPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="flex-1">
        <ProtocolPageClient />
        <div className="mx-auto max-w-4xl px-4 pb-10 sm:px-8">
          <AdSlot variant="leaderboard" slotId="protocol-mid-leaderboard" />
        </div>
              <ToolGuide slug="protokol-odbioru" />
      </main>

      <RelatedSeoCluster cluster="construction" currentHref="/protokol-odbioru" />
      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
