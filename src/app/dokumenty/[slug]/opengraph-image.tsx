import { ImageResponse } from "next/og";
import { getPolishDocTemplate } from "@/data/polishDocuments";

export const alt = "Wzór dokumentu A4 - CalcuPDF";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function DocumentOpengraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tpl = getPolishDocTemplate(slug);
  const title = tpl?.shortTitle || "Wzór dokumentu A4";
  const subtitle = tpl?.seoDescription || "Wypełnij online i pobierz gotowy plik PDF A4.";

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
          background: "linear-gradient(135deg, #fffdf9 0%, #f8fafc 100%)",
          color: "#0f172a",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 28, fontWeight: 800 }}>
            <span>Calcu</span>
            <span style={{ color: "#d97706" }}>PDF</span>
            <span style={{ marginLeft: 8 }}>· Dokumenty A4</span>
          </div>
          <div style={{ fontSize: 18, color: "#475569", fontWeight: 700 }}>
            PDF / JPG · Local-First
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.08, maxWidth: 980 }}>
            {title}
          </div>
          <div style={{ fontSize: 24, color: "#475569", maxWidth: 920 }}>{subtitle}</div>
        </div>

        <div
          style={{
            borderTop: "1px solid #cbd5e1",
            paddingTop: 22,
            fontSize: 20,
            color: "#334155",
            fontWeight: 600,
          }}
        >
          Wypełnij lokalnie w przeglądarce bez zakładania konta
        </div>
      </div>
    ),
    { ...size }
  );
}
