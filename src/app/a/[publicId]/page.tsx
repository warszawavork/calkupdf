import type { Metadata } from "next";
import { PublicAssistantChatClient } from "@/components/PublicAssistantChatClient";

export const metadata: Metadata = {
  title: "Asystent AI | CalcuPDF Studio",
  description: "Prywatny link do rozmowy z asystentem AI utworzonym w CalcuPDF Studio.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default async function PublicAssistantPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return <PublicAssistantChatClient publicId={publicId} />;
}
