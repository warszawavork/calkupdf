"use client";

import { useRouter } from "next/navigation";
import { MarginVatCalculator } from "@/components/MarginVatCalculator";

export function MarginCalcClient() {
  const router = useRouter();
  return <MarginVatCalculator onBack={() => router.push("/")} />;
}
