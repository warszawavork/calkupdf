"use client";

import { useRouter } from "next/navigation";
import { FuelCalculator } from "@/components/FuelCalculator";

export function FuelCalcClient() {
  const router = useRouter();
  return <FuelCalculator onBack={() => router.push("/")} />;
}
