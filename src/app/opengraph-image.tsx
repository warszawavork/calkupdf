import { ImageResponse } from "next/og";

export const alt = "CalcuPDF — Dokumenty A4 PDF/JPG, KSeF FA(3) XML i Kalkulatory";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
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
          background:
            "linear-gradient(135deg, #fffdf9 0%, #ffffff 48%, #eef4ff 100%)",
          color: "#0f172a",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: "#0f172a",
              color: "#fbbf24",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            C
          </div>
          <div style={{ display: "flex", alignItems: "center", fontSize: 32, fontWeight: 800, letterSpacing: "-0.03em" }}>
            <span>Calcu</span>
            <span style={{ color: "#d97706" }}>PDF</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 960 }}>
          <div
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: "#b45309",
              textTransform: "uppercase",
              letterSpacing: "0.14em",
            }}
          >
            Dokumenty A4 · KSeF FA(3) XML · Kalkulatory dla firm
          </div>
          <div
            style={{
              fontSize: 62,
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.04em",
            }}
          >
            Profesjonalne dokumenty A4 w kilka minut — 100% w przeglądarce
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #e2e8f0",
            paddingTop: 24,
            fontSize: 22,
            color: "#475569",
          }}
        >
          <div>Oferty · Faktury VAT · CMR · 14 wzorów · 9 kalkulatorów</div>
          <div style={{ color: "#0f172a", fontWeight: 700 }}>Bez rejestracji</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
