"use client";

import { useRouter } from "next/navigation";
import { HouseBuildCalculator } from "@/components/HouseBuildCalculator";

export function HouseCalcClient() {
  const router = useRouter();
  return <HouseBuildCalculator onBack={() => router.push("/")} />;
}
