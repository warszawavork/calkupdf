"use client";

import { useRouter } from "next/navigation";
import { TileCalculator } from "@/components/TileCalculator";

export function TileCalcClient() {
  const router = useRouter();
  return (
    <TileCalculator
      onBack={() => router.push("/")}
      onTransferToOffer={() => router.push("/generator-ofert")}
    />
  );
}
