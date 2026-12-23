"use client";

import React from "react";

export interface PdfMetricCard {
  label: string;
  value: string;
  sublabel?: string;
  highlight?: boolean;
}

export interface PdfTableRow {
  label: string;
  detail?: string;
  value: string;
  strong?: boolean;
}

interface CalculatorPdfSheetProps {
  badge?: string;
  title: string;
  subtitle?: string;
  date?: string;
  metrics: PdfMetricCard[];
  rows: PdfTableRow[];
  summaryTitle?: string;
  summaryLeft?: string;
  summaryRight?: string;
  footnote?: string;
}

/**
 * Shared branded executive A4 report (794x1123) for CalcuPDF calculators & configurators.
 */
export const CalculatorPdfSheet = React.forwardRef<HTMLDivElement, CalculatorPdfSheetProps>(
  function CalculatorPdfSheet(
    {
      badge = "CALCUPDF · RAPORT KALKULACYJNY A4",
      title,
      subtitle,
      date,
      metrics,
      rows,
      summaryTitle,
      summaryLeft,
      summaryRight,
      footnote = "Wygenerowano lokalnie w CalcuPDF.com. Wynik ma charakter szacunkowy i informacyjny — nie stanowi porady podatkowej, prawnej ani kosztorysu wiążącego.",
    },
    ref
  ) {
    const [clientDate, setClientDate] = React.useState<string>("");

    React.useEffect(() => {
      if (!date) {
        setClientDate(new Date().toISOString().slice(0, 10));
      }
    }, [date]);

    const displayDate = date || clientDate;

    return (
      <div
        ref={ref}
        style={{
          width: "794px",
          minHeight: "1123px",
          backgroundColor: "#FFFFFF",
          color: "#0F172A",
          fontFamily:
            'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          boxSizing: "border-box",
        }}
      >
        <div>
          {/* Top Accent Bar */}
          <div style={{ height: "7px", backgroundColor: "#D97706" }} />

          <div style={{ padding: "40px 48px" }}>
            {/* Header */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                borderBottom: "2px solid #0F172A",
                paddingBottom: "16px",
                marginBottom: "22px",
              }}
            >
              <div style={{ maxWidth: "520px" }}>
                <div
                  style={{
                    fontSize: "10px",
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    color: "#B45309",
                    textTransform: "uppercase",
                  }}
                >
                  {badge}
                </div>
                <h2
                  style={{
                    margin: "5px 0 0 0",
                    fontSize: "23px",
                    fontWeight: 800,
                    color: "#0F172A",
                    lineHeight: 1.2,
                  }}
                >
                  {title}
                </h2>
                {subtitle && (
                  <p
                    style={{
                      margin: "6px 0 0 0",
                      fontSize: "12px",
                      color: "#475569",
                      lineHeight: 1.45,
                    }}
                  >
                    {subtitle}
                  </p>
                )}
              </div>

              <div style={{ textAlign: "right" }}>
                <div
                  style={{
                    backgroundColor: "#0F172A",
                    color: "#FFFFFF",
                    fontSize: "11px",
                    fontWeight: 800,
                    padding: "6px 12px",
                    borderRadius: "6px",
                    letterSpacing: "0.04em",
                  }}
                >
                  CalcuPDF.com
                </div>
                <div style={{ marginTop: "6px", fontSize: "10.5px", color: "#475569" }}>
                  Data: <strong>{displayDate}</strong>
                </div>
              </div>
            </div>

            {/* Key Metric Strip */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${Math.min(4, Math.max(1, metrics.length))}, 1fr)`,
                gap: "12px",
                marginBottom: "24px",
              }}
            >
              {metrics.map((m, i) => (
                <div
                  key={i}
                  style={{
                    borderRadius: "8px",
                    padding: "14px 16px",
                    backgroundColor: m.highlight ? "#0F172A" : "#FAF9F7",
                    color: m.highlight ? "#FFFFFF" : "#0F172A",
                    border: m.highlight ? "1px solid #0F172A" : "1px solid #E2E8F0",
                  }}
                >
                  <div
                    style={{
                      fontSize: "9.5px",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      color: m.highlight ? "#FBBF24" : "#64748B",
                    }}
                  >
                    {m.label}
                  </div>
                  <div
                    style={{
                      marginTop: "6px",
                      fontSize: "19px",
                      fontWeight: 800,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {m.value}
                  </div>
                  {m.sublabel && (
                    <div
                      style={{
                        marginTop: "4px",
                        fontSize: "10px",
                        color: m.highlight ? "#CBD5E1" : "#64748B",
                      }}
                    >
                      {m.sublabel}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Detailed Table */}
            <div
              style={{
                border: "1px solid #CBD5E1",
                borderRadius: "8px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  backgroundColor: "#F8FAFC",
                  borderBottom: "1px solid #CBD5E1",
                  padding: "10px 14px",
                  fontSize: "10.5px",
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: "#334155",
                }}
              >
                Szczegółowe zestawienie parametrów i kosztów
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11.5px" }}>
                <tbody>
                  {rows.map((row, idx) => (
                    <tr
                      key={idx}
                      style={{
                        borderBottom:
                          idx < rows.length - 1 ? "1px solid #E2E8F0" : "none",
                        backgroundColor: row.strong ? "#FFFBEB" : "#FFFFFF",
                      }}
                    >
                      <td
                        style={{
                          padding: "10px 14px",
                          color: "#0F172A",
                          fontWeight: row.strong ? 800 : 600,
                        }}
                      >
                        <div>{row.label}</div>
                        {row.detail && (
                          <div style={{ fontSize: "10px", color: "#64748B", fontWeight: 400, marginTop: "2px" }}>
                            {row.detail}
                          </div>
                        )}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          textAlign: "right",
                          fontWeight: row.strong ? 800 : 700,
                          color: row.strong ? "#B45309" : "#0F172A",
                          fontVariantNumeric: "tabular-nums",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Optional Executive Box */}
            {(summaryTitle || summaryLeft || summaryRight) && (
              <div
                style={{
                  marginTop: "20px",
                  borderRadius: "8px",
                  border: "1px solid #FDE68A",
                  backgroundColor: "#FFFBEB",
                  padding: "14px 18px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "16px",
                }}
              >
                <div>
                  {summaryTitle && (
                    <div style={{ fontSize: "11px", fontWeight: 800, color: "#92400E" }}>
                      {summaryTitle}
                    </div>
                  )}
                  {summaryLeft && (
                    <div style={{ marginTop: "3px", fontSize: "11px", color: "#78350F" }}>
                      {summaryLeft}
                    </div>
                  )}
                </div>
                {summaryRight && (
                  <div
                    style={{
                      fontSize: "18px",
                      fontWeight: 800,
                      color: "#0F172A",
                      whiteSpace: "nowrap",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {summaryRight}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "14px 48px 26px 48px",
            borderTop: "1px solid #E2E8F0",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "9.5px",
            color: "#64748B",
          }}
        >
          <span>{footnote}</span>
          <span>Strona 1 z 1 · CalcuPDF</span>
        </div>
      </div>
    );
  }
);
