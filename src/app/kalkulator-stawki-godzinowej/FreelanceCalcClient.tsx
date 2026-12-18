"use client";

import { useRouter } from "next/navigation";
import { FreelanceRateCalculator } from "@/components/FreelanceRateCalculator";

export function FreelanceCalcClient() {
  const router = useRouter();
  return <FreelanceRateCalculator onBack={() => router.push("/")} />;
}
