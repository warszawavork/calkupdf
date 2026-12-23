"use client";

import { useRouter } from "next/navigation";
import { CarSaleContractGenerator } from "@/components/CarSaleContractGenerator";
import { LegalDisclaimerBanner } from "@/components/LegalDisclaimerBanner";

export function CarContractClient() {
  const router = useRouter();
  return (
    <>
      <CarSaleContractGenerator onBack={() => router.push("/")} />
      <LegalDisclaimerBanner kind="documents" />
    </>
  );
}
