import type { Metadata } from "next";
import { HomeClient } from "@/components/HomeClient";
import { getHomeBlogPreviewPayload } from "@/lib/homeBlogPreview";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
    languages: {
      pl: "/",
      en: "/en",
      "x-default": "/en",
    },
  },
};

export default function Home() {
  const blogPreview = getHomeBlogPreviewPayload();
  return <HomeClient initialLang="pl" blogPreview={blogPreview} />;
}
