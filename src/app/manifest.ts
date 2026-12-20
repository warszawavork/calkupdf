import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CalcuPDF — Generator Ofert PDF/JPG i Kalkulatory",
    short_name: "CalcuPDF",
    description:
      "Darmowy generator ofert A4 PDF/JPG z własnym logo i znakiem wodnym oraz kalkulatory budowlane i biznesowe 100% w przeglądarce.",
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
        src: "/assets/fox-logo-3d.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "any",
      },
      {
        src: "/assets/fox-favicon.png",
        sizes: "64x64",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
