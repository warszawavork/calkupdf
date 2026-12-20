import { ImageResponse } from "next/og";
import { getBlogArticleBySlug, getCategoryMeta } from "@/data/blogArticles";

export const alt = "Poradnik CalcuPDF";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function BlogOpengraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getBlogArticleBySlug(slug);
  const title = article?.titlePl || "Blog i Poradniki CalcuPDF";
  const category = article ? getCategoryMeta(article.category).labelPl : "Baza wiedzy";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 28, fontWeight: 800 }}>
            <span>Calcu</span>
            <span style={{ color: "#fbbf24" }}>PDF</span>
            <span style={{ marginLeft: 8 }}>· Blog</span>
          </div>
          <div style={{ fontSize: 20, color: "#fbbf24", fontWeight: 700 }}>{category}</div>
        </div>

        <div
          style={{
            fontSize: 52,
            fontWeight: 800,
            lineHeight: 1.12,
            letterSpacing: "-0.03em",
            maxWidth: 1000,
          }}
        >
          {title}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.16)",
            paddingTop: 24,
            fontSize: 21,
            color: "#cbd5e1",
          }}
        >
          <div>Redakcja CalcuPDF · Praktyczne poradniki i tabele</div>
          <div>{article ? `${article.readMinutes} min czytania` : "calcupdf.com"}</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
