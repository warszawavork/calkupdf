"use client";

import { useRouter } from "next/navigation";
import { CmrGenerator } from "@/components/CmrGenerator";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";

export function CmrPageClient() {
  const router = useRouter();
  return (
    <>
      <CmrGenerator onBack={() => router.push("/")} />
      <LegalDisclaimerBanner kind="documents" />
    </>
  );
}
