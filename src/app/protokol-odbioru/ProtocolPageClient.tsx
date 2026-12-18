"use client";

import { useRouter } from "next/navigation";
import { ProtocolGenerator } from "@/components/ProtocolGenerator";

export function ProtocolPageClient() {
  const router = useRouter();
  return <ProtocolGenerator onBack={() => router.push("/")} />;
}
