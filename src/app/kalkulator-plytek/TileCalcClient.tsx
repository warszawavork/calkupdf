"use client";

import { useRouter } from "next/navigation";
import { TileCalculator } from "@/components/TileCalculator";
import { stageOfferItemsForNavigation } from "@/lib/calcStorage";

export function TileCalcClient() {
  const router = useRouter();
  return (
    <TileCalculator
      onBack={() => router.push("/")}
      onTransferToOffer={(items) => {
        stageOfferItemsForNavigation(items);
        router.push("/generator-ofert?fromTransfer=1");
      }}
    />
  );
}
