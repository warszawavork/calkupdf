"use client";

import { useRouter } from "next/navigation";
import { FlooringCalculator } from "@/components/FlooringCalculator";

export function FlooringCalcClient() {
  const router = useRouter();
  return (
    <FlooringCalculator
      onBack={() => router.push("/")}
      onTransferToOffer={() => router.push("/generator-ofert")}
    />
  );
}
