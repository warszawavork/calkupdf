"use client";

import { useRouter } from "next/navigation";
import { CmrGenerator } from "@/components/CmrGenerator";

export function CmrPageClient() {
  const router = useRouter();
  return <CmrGenerator onBack={() => router.push("/")} />;
}
