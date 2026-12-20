"use client";

import { useRouter } from "next/navigation";
import { FlooringCalculator } from "@/components/FlooringCalculator";
import { stageOfferItemsForNavigation } from "@/lib/calcStorage";

export function FlooringCalcClient() {
  const router = useRouter();
  return (
    <FlooringCalculator
      onBack={() => router.push("/")}
      onTransferToOffer={(items) => {
        stageOfferItemsForNavigation(items);
        router.push("/generator-ofert?fromTransfer=1");
      }}
    />
  );
}
