import type { Metadata } from "next";
import { SiteNavbar } from "@/components/SiteNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieConsentBar } from "@/components/CookieConsentBar";
import { AdSlot } from "@/components/AdSlot";
import { KonfiguratoryHubView } from "@/components/KonfiguratoryHubView";

export const metadata: Metadata = {
  title: "Prywatne Konfiguratory Firmowe — CalcuPDF",
  description:
    "Zamknięta strefa dedykowanych konfiguratorów 3D dla firm. Zaloguj się uprawnionym kontem Google, aby otworzyć swój konfigurator.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function KonfiguratoryHubPage() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col">
      <SiteNavbar />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-8 space-y-8">
        <KonfiguratoryHubView />

        <AdSlot variant="leaderboard" slotId="configurators-hub-leaderboard" />
      </main>

      <SiteFooter />
      <CookieConsentBar />
    </div>
  );
}
