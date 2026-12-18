"use client";

import { useRouter } from "next/navigation";
import { OfferGenerator } from "@/components/OfferGenerator";

export function OfferGeneratorClient() {
  const router = useRouter();
  return (
    <OfferGenerator
      initialMode="custom"
      onBack={() => router.push("/")}
    />
  );
}
