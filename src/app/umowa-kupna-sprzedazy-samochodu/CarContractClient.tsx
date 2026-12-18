"use client";

import { useRouter } from "next/navigation";
import { CarSaleContractGenerator } from "@/components/CarSaleContractGenerator";

export function CarContractClient() {
  const router = useRouter();
  return <CarSaleContractGenerator onBack={() => router.push("/")} />;
}
