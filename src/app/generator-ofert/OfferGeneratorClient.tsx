"use client";

import { useRouter } from "next/navigation";
import { OfferGenerator } from "@/components/OfferGenerator";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";

export function OfferGeneratorClient() {
  const router = useRouter();
  return (
    <>
      <OfferGenerator
        initialMode="custom"
        onBack={() => router.push("/")}
      />
      <LegalDisclaimerBanner kind="documents" />
    </>
  );
}
