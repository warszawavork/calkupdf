import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CalcuPDF — Generator Ofert PDF/JPG i Kalkulatory",
    short_name: "CalcuPDF",
    description:
      "Generator ofert A4 PDF/JPG z własnym logo i znakiem wodnym oraz kalkulatory budowlane i biznesowe 100% w przeglądarce.",
    start_url: "/",
    scope: "/",
    lang: "pl",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#FFFFFF",
    theme_color: "#0F172A",
    categories: ["business", "productivity", "finance"],
    icons: [
      {
        src: "/icon.svg?v=10",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon-48.png?v=10",
        sizes: "48x48",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-96.png?v=10",
        sizes: "96x96",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192.png?v=10",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png?v=10",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
