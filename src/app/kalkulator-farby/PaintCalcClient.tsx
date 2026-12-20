"use client";

import { useRouter } from "next/navigation";
import { PaintCalculator } from "@/components/PaintCalculator";
import { stageOfferItemsForNavigation } from "@/lib/calcStorage";

export function PaintCalcClient() {
  const router = useRouter();
  return (
    <PaintCalculator
      onBack={() => router.push("/")}
      onTransferToOffer={(items) => {
        stageOfferItemsForNavigation(items);
        router.push("/generator-ofert?fromTransfer=1");
      }}
    />
  );
}
