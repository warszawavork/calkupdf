"use client";

import { useRouter } from "next/navigation";
import { TransportCostCalculator } from "@/components/TransportCostCalculator";

export function TransportCalcClient() {
  const router = useRouter();
  return <TransportCostCalculator onBack={() => router.push("/")} />;
}
