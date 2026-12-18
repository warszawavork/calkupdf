"use client";

import { useRouter } from "next/navigation";
import { SalaryCalculatorPL } from "@/components/SalaryCalculatorPL";

export function SalaryCalcClient() {
  const router = useRouter();
  return <SalaryCalculatorPL onBack={() => router.push("/kalkulatory")} />;
}
