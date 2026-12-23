"use client";

import { useRouter } from "next/navigation";
import { ProtocolGenerator } from "@/components/ProtocolGenerator";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";

export function ProtocolPageClient() {
  const router = useRouter();
  return (
    <>
      <ProtocolGenerator onBack={() => router.push("/")} />
      <LegalDisclaimerBanner kind="documents" />
    </>
  );
}
