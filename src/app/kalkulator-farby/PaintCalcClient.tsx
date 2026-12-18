"use client";

import { useRouter } from "next/navigation";
import { PaintCalculator } from "@/components/PaintCalculator";

export function PaintCalcClient() {
  const router = useRouter();
  return (
    <PaintCalculator
      onBack={() => router.push("/")}
      onTransferToOffer={() => router.push("/generator-ofert")}
    />
  );
}
