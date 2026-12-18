import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CalcuPDF — Generator Ofert PDF/JPG i Kalkulatory",
    short_name: "CalcuPDF",
    description:
      "Darmowy generator ofert A4 PDF/JPG z własnym logo i znakiem wodnym oraz kalkulatory budowlane 100% w przeglądarce.",
    start_url: "/",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#0F172A",
    icons: [
      {
        src: "/assets/fox-logo-3d.jpg",
        sizes: "512x512",
        type: "image/jpeg",
      },
    ],
  };
}
