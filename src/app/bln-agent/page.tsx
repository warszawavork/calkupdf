import type { Metadata } from "next";
import { BlnAgentStandaloneClient } from "@/components/BlnAgentStandaloneClient";

export const metadata: Metadata = {
  title: "BLN Agent - Personal AI Workspace",
  description:
    "Prywatny, autonomiczny agent AI administratora z podglądem ekranu na żywo i dostępem do folderu projektu.",
  manifest: "/bln-agent-manifest.webmanifest",
  robots: {
    index: false,
    follow: false,
  },
};

export default function BlnAgentStandalonePage() {
  return <BlnAgentStandaloneClient />;
}
