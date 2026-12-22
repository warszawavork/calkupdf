"use client";

import React, { forwardRef, memo } from "react";
import { OfferData, OfferStyle } from "@/types/offer";
import { computeOfferSummary, formatOfferMoney } from "@/lib/offerMath";

interface OfferPreviewA4Props {
  data: OfferData;
  style: OfferStyle;
}

export const OfferPreviewA4 = memo(
  forwardRef<HTMLDivElement, OfferPreviewA4Props>(
    function OfferPreviewA4({ data, style }, ref) {
    const isVatExempt = Boolean(data.vatExempt);
    const {
      calculatedItems,
      subtotalNet,
      discountPct,
      discountNetAmount,
      totalNet,
      totalVat,
      totalGross,
      vatBreakdown,
    } = computeOfferSummary(data);

    return (
      <div
        ref={ref}
        style={{
          width: "794px",
          minHeight: "1123px",
          backgroundColor: "#FFFFFF",
          color: "#0F172A",
          fontFamily:
            'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        {/* Optional Watermark (Text or Uploaded Image) — auto-fitted to A4 margins */}
        {style.showWatermark &&
          ((style.watermarkMode === "text" && style.watermarkText.trim() !== "") ||
            (style.watermarkMode === "image" && style.watermarkImageDataUrl)) && (() => {
            const pos = style.watermarkPosition || "right";
            const isCustom = pos === "custom";
            const justifyContent =
              pos === "right" || pos === "bottom-right"
                ? "flex-end"
                : pos === "left"
                  ? "flex-start"
                  : "center";
            const alignItems =
              pos === "bottom-right" ? "flex-end" : "center";
            const padding =
              pos === "right"
                ? "40px 28px 40px 40px"
                : pos === "left"
                  ? "40px 40px 40px 28px"
                  : pos === "bottom-right"
                    ? "40px 36px 96px 40px"
                    : "40px";
            const baseSize = pos === "center" ? 360 : 250;
            const rotImg = isCustom
              ? (style.watermarkRotate ?? 0)
              : pos === "center"
                ? -24
                : 0;
            const rotTxt = isCustom
              ? (style.watermarkRotate ?? -24)
              : pos === "center"
                ? -32
                : pos === "right"
                  ? -90
                  : pos === "left"
                    ? 90
                    : 0;

            return (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: isCustom ? "block" : "flex",
                alignItems,
                justifyContent,
                padding: isCustom ? 0 : padding,
                pointerEvents: "none",
                zIndex: 10,
                mixBlendMode: "multiply",
                overflow: "hidden",
              }}
            >
              <div
                style={
                  isCustom
                    ? {
                        position: "absolute",
                        left: `${style.watermarkX ?? 75}%`,
                        top: `${style.watermarkY ?? 50}%`,
                        transform: `translate(-50%, -50%) rotate(${style.watermarkMode === "image" ? rotImg : rotTxt}deg)`,
                      }
                    : undefined
                }
              >
              {style.watermarkMode === "image" && style.watermarkImageDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={style.watermarkImageDataUrl}
                  alt="Znak wodny"
                  style={{
                    width: `${Math.round(baseSize * (style.watermarkScale || 1))}px`,
                    maxWidth: "none",
                    height: "auto",
                    objectFit: "contain",
                    opacity: style.watermarkOpacity,
                    transform: isCustom ? undefined : `rotate(${rotImg}deg)`,
                    userSelect: "none",
                    display: "block",
                  }}
                />
              ) : (
                <span
                  style={{
                    fontSize: `${Math.round((pos === "center" ? 84 : 54) * (style.watermarkScale || 1))}px`,
                    fontWeight: 800,
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                    color: style.accentColor,
                    opacity: style.watermarkOpacity,
                    transform: isCustom ? undefined : `rotate(${rotTxt}deg)`,
                    whiteSpace: "nowrap",
                    userSelect: "none",
                    display: "block",
                  }}
                >
                  {style.watermarkText}
                </span>
              )}
              </div>
            </div>
            );
          })()}

        {/* Top Accent Strip */}
        <div
          style={{
            height: "6px",
            width: "100%",
            backgroundColor: style.accentColor,
            flexShrink: 0,
          }}
        />

        {/* Main Content Area */}
        <div
          style={{
            padding: "32px 44px 24px 44px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            position: "relative",
            zIndex: 2,
          }}
        >
          {/* Header Row */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "24px",
              paddingBottom: "18px",
              borderBottom: "1px solid #E2E8F0",
            }}
          >
            {/* Left: Optional Logo + Company Name */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: "14px", maxWidth: "62%" }}>
              {style.showLogo && (
                <div
                  style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "8px",
                    overflow: "hidden",
                    flexShrink: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: style.logoDataUrl ? "transparent" : `${style.accentColor}18`,
                    border: style.logoDataUrl ? "none" : `1.5px solid ${style.accentColor}40`,
                  }}
                >
                  {style.logoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={style.logoDataUrl}
                      alt="Logo"
                      style={{ width: "100%", height: "100%", objectFit: "contain" }}
                    />
                  ) : (
                    <span
                      style={{
                        fontWeight: 800,
                        fontSize: "20px",
                        color: style.accentColor,
                      }}
                    >
                      {(data.companyName || "C").trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
              )}

              <div>
                <div
                  style={{
                    fontSize: "20px",
                    fontWeight: 800,
                    letterSpacing: "-0.02em",
                    color: "#0F172A",
                    lineHeight: 1.2,
                  }}
                >
                  {data.companyName || "Nazwa Twojej Firmy"}
                </div>
                {style.showCompanySubtitle && data.companySubtitle && (
                  <div
                    style={{
                      fontSize: "11px",
                      fontWeight: 600,
                      color: style.accentColor,
                      marginTop: "3px",
                    }}
                  >
                    {data.companySubtitle}
                  </div>
                )}
                {style.showGuaranteeLine && data.guaranteeLine && (
                  <div
                    style={{
                      fontSize: "10.5px",
                      fontWeight: 600,
                      color: "#15803D",
                      marginTop: "3px",
                    }}
                  >
                    {data.guaranteeLine}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Badge + Doc Meta */}
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end", marginBottom: "8px" }}>
                {data.variantLabel && data.variantLabel.trim() !== "" && (
                  <div
                    style={{
                      display: "inline-block",
                      border: `1px solid ${style.accentColor}`,
                      color: style.accentDark,
                      backgroundColor: `${style.accentColor}12`,
                      fontSize: "9.5px",
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      padding: "5px 10px",
                      borderRadius: "4px",
                    }}
                  >
                    {data.variantLabel}
                  </div>
                )}
                {data.docBadge && (
                  <div
                    style={{
                      display: "inline-block",
                      backgroundColor: style.badgeBg,
                      color: style.badgeText,
                      fontSize: "10px",
                      fontWeight: 700,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      padding: "6px 14px",
                      borderRadius: "4px",
                    }}
                  >
                    {data.docBadge}
                  </div>
                )}
              </div>
              {data.docNumber && (
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#0F172A",
                  }}
                >
                  Nr oferty: {data.docNumber}
                </div>
              )}
              <div style={{ fontSize: "10.5px", color: "#64748B", marginTop: "2px" }}>
                {data.issueDate && (
                  <>
                    Data wystawienia:{" "}
                    <strong style={{ color: "#334155" }}>{data.issueDate}</strong>
                  </>
                )}
                {data.issueDate && data.validityText && " · "}
                {data.validityText && (
                  <>
                    Ważność:{" "}
                    <strong style={{ color: "#334155" }}>{data.validityText}</strong>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Contact Bar */}
          {style.showContactBar &&
            (data.contactAddress || data.companyNip || data.contactPhone || data.contactEmail) && (
              <div
                style={{
                  marginTop: "14px",
                  padding: "8px 14px",
                  backgroundColor: "#F8FAFC",
                  border: "1px solid #E2E8F0",
                  borderRadius: "6px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "8px",
                  fontSize: "10.5px",
                  color: "#475569",
                }}
              >
                {data.companyNip && data.companyNip.trim() !== "" && (
                  <span>
                    NIP: <strong style={{ color: "#0F172A" }}>{data.companyNip}</strong>
                  </span>
                )}
                {data.contactAddress && (
                  <span>
                    Adres: <strong style={{ color: "#0F172A" }}>{data.contactAddress}</strong>
                  </span>
                )}
                {data.contactPhone && (
                  <span>
                    Tel.: <strong style={{ color: "#0F172A" }}>{data.contactPhone}</strong>
                  </span>
                )}
                {data.contactEmail && (
                  <span>
                    E-mail: <strong style={{ color: "#0F172A" }}>{data.contactEmail}</strong>
                  </span>
                )}
              </div>
            )}

          {/* Two Info Cards: Issuer + Client (Quick Mode) OR Client + Parameters (Custom Mode) */}
          {(style.showClientCard || style.showParamsCard) && (
            <div
              style={{
                marginTop: "18px",
                display: "grid",
                gridTemplateColumns:
                  style.showClientCard ? "1fr 1fr" : "1fr",
                gap: "16px",
              }}
            >
              {style.showClientCard && !style.showParamsCard && (
                <div
                  style={{
                    border: "1px solid #E2E8F0",
                    borderRadius: "8px",
                    padding: "14px 16px",
                    backgroundColor: "#F8FAFC",
                  }}
                >
                  <div
                    style={{
                      fontSize: "10px",
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      color: style.accentColor,
                    }}
                  >
                    WYSTAWCA / DANE FIRMY
                  </div>
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 800,
                      color: "#0F172A",
                      marginTop: "4px",
                      marginBottom: "10px",
                    }}
                  >
                    {data.companyName || "Nazwa Twojej Firmy"}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "11px" }}>
                    {data.companyNip && data.companyNip.trim() !== "" && (
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                        <span style={{ color: "#64748B" }}>NIP:</span>
                        <span style={{ fontWeight: 600, color: "#0F172A", textAlign: "right" }}>{data.companyNip}</span>
                      </div>
                    )}
                    {data.contactAddress && (
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                        <span style={{ color: "#64748B" }}>Adres:</span>
                        <span style={{ fontWeight: 600, color: "#0F172A", textAlign: "right" }}>{data.contactAddress}</span>
                      </div>
                    )}
                    {data.contactPhone && (
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                        <span style={{ color: "#64748B" }}>Telefon:</span>
                        <span style={{ fontWeight: 600, color: "#0F172A", textAlign: "right" }}>{data.contactPhone}</span>
                      </div>
                    )}
                    {data.contactEmail && (
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                        <span style={{ color: "#64748B" }}>E-mail:</span>
                        <span style={{ fontWeight: 600, color: "#0F172A", textAlign: "right" }}>{data.contactEmail}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {style.showClientCard && (
                <div
                  style={{
                    border: "1px solid #E2E8F0",
                    borderRadius: "8px",
                    padding: "14px 16px",
                    backgroundColor: "#FFFFFF",
                  }}
                >
                  <div
                    style={{
                      fontSize: "10px",
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      color: style.accentColor,
                    }}
                  >
                    {data.clientSectionTitle || "DANE KLIENTA"}
                  </div>
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 800,
                      color: "#0F172A",
                      marginTop: "4px",
                      marginBottom: "10px",
                    }}
                  >
                    {data.clientName || "—"}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px" }}>
                    {data.clientNip && data.clientNip.trim() !== "" && (
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "#64748B" }}>NIP klienta:</span>
                        <strong style={{ color: "#0F172A" }}>{data.clientNip}</strong>
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748B" }}>Telefon kontaktowy:</span>
                      <strong style={{ color: "#0F172A" }}>{data.clientPhone || "—"}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748B" }}>Adres e-mail:</span>
                      <strong style={{ color: "#0F172A" }}>{data.clientEmail || "—"}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748B" }}>Lokalizacja:</span>
                      <strong style={{ color: "#0F172A" }}>{data.clientLocation || "—"}</strong>
                    </div>
                  </div>
                </div>
              )}

              {style.showParamsCard && (
                <div
                  style={{
                    border: "1px solid #E2E8F0",
                    borderRadius: "8px",
                    padding: "14px 16px",
                    backgroundColor: "#FFFFFF",
                  }}
                >
                  <div
                    style={{
                      fontSize: "10px",
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      color: style.accentColor,
                    }}
                  >
                    {data.paramsSectionTitle || "PARAMETRY REALIZACJI"}
                  </div>
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 800,
                      color: "#0F172A",
                      marginTop: "4px",
                      marginBottom: "10px",
                    }}
                  >
                    {data.paramsHighlight || "—"}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px" }}>
                    {data.params.map((p) => (
                      <div key={p.id} style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "#64748B" }}>{p.label}:</span>
                        <strong style={{ color: "#0F172A" }}>{p.value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Table Title (Optional & Editable) */}
          <div style={{ marginTop: "22px" }}>
            {style.showTableTitle && data.tableTitle.trim() !== "" && (
              <div
                style={{
                  fontSize: "12.5px",
                  fontWeight: 700,
                  color: "#0F172A",
                  marginBottom: "8px",
                }}
              >
                {data.tableTitle}
              </div>
            )}

            {/* Line Items Table */}
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "11px",
                border: "1px solid #CBD5E1",
              }}
            >
              <thead>
                <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1.5px solid #CBD5E1" }}>
                  <th
                    style={{
                      padding: "8px 6px",
                      textAlign: "center",
                      width: "34px",
                      fontWeight: 700,
                      color: "#334155",
                      borderRight: "1px solid #E2E8F0",
                    }}
                  >
                    Lp.
                  </th>
                  <th
                    style={{
                      padding: "8px 10px",
                      textAlign: "left",
                      fontWeight: 700,
                      color: "#334155",
                      borderRight: "1px solid #E2E8F0",
                    }}
                  >
                    Pozycja kosztorysowa / Zakres prac
                  </th>
                  {!isVatExempt && (
                    <>
                      <th
                        style={{
                          padding: "8px 10px",
                          textAlign: "right",
                          width: "108px",
                          fontWeight: 700,
                          color: "#334155",
                          borderRight: "1px solid #E2E8F0",
                        }}
                      >
                        Wartość Netto
                      </th>
                      <th
                        style={{
                          padding: "8px 6px",
                          textAlign: "center",
                          width: "48px",
                          fontWeight: 700,
                          color: "#334155",
                          borderRight: "1px solid #E2E8F0",
                        }}
                      >
                        VAT
                      </th>
                      <th
                        style={{
                          padding: "8px 10px",
                          textAlign: "right",
                          width: "96px",
                          fontWeight: 700,
                          color: "#334155",
                          borderRight: "1px solid #E2E8F0",
                        }}
                      >
                        Kwota VAT
                      </th>
                    </>
                  )}
                  <th
                    style={{
                      padding: "8px 10px",
                      textAlign: "right",
                      width: isVatExempt ? "132px" : "114px",
                      fontWeight: 700,
                      color: "#334155",
                    }}
                  >
                    {isVatExempt ? "Wartość" : "Wartość Brutto"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {calculatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isVatExempt ? 3 : 6}
                      style={{
                        padding: "16px 12px",
                        textAlign: "center",
                        color: "#94A3B8",
                        fontSize: "11px",
                      }}
                    >
                      Brak pozycji w ofercie — dodaj co najmniej jedną pozycję w edytorze.
                    </td>
                  </tr>
                ) : (
                  calculatedItems.map((item, idx) => (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom: "1px solid #E2E8F0",
                        backgroundColor: idx % 2 === 1 ? "#FCFDFE" : "#FFFFFF",
                      }}
                    >
                      <td
                        style={{
                          padding: "8px 6px",
                          textAlign: "center",
                          color: "#64748B",
                          borderRight: "1px solid #E2E8F0",
                          verticalAlign: "top",
                        }}
                      >
                        {idx + 1}
                      </td>
                      <td
                        style={{
                          padding: "8px 10px",
                          borderRight: "1px solid #E2E8F0",
                          verticalAlign: "top",
                        }}
                      >
                        <div style={{ fontWeight: 700, color: "#0F172A" }}>
                          {item.title || "Pozycja bez nazwy"}
                        </div>
                        {(item.qty !== 1 || (item.itemDiscountPercent ?? 0) > 0) && (
                          <div
                            style={{
                              fontSize: "10px",
                              fontWeight: 600,
                              color: "#475569",
                              marginTop: "1px",
                            }}
                          >
                            {item.qty} {item.unit || "szt."} × {formatOfferMoney(item.unitNet, data.currency)}
                            {!isVatExempt && " netto"}
                            {(item.itemDiscountPercent ?? 0) > 0 && (
                              <span style={{ color: "#15803D", marginLeft: "6px", fontWeight: 700 }}>
                                (rabat -{item.itemDiscountPercent}%)
                              </span>
                            )}
                          </div>
                        )}
                        {item.description && (
                          <div
                            style={{
                              fontSize: "10px",
                              color: "#64748B",
                              marginTop: "2px",
                              lineHeight: 1.35,
                            }}
                          >
                            {item.description}
                          </div>
                        )}
                      </td>
                      {!isVatExempt && (
                        <>
                          <td
                            style={{
                              padding: "8px 10px",
                              textAlign: "right",
                              fontWeight: 700,
                              color: "#0F172A",
                              borderRight: "1px solid #E2E8F0",
                              whiteSpace: "nowrap",
                              verticalAlign: "top",
                            }}
                          >
                            {formatOfferMoney(item.net, data.currency)}
                          </td>
                          <td
                            style={{
                              padding: "8px 6px",
                              textAlign: "center",
                              color: "#475569",
                              borderRight: "1px solid #E2E8F0",
                              verticalAlign: "top",
                            }}
                          >
                            {item.vatRate}%
                          </td>
                          <td
                            style={{
                              padding: "8px 10px",
                              textAlign: "right",
                              color: "#475569",
                              borderRight: "1px solid #E2E8F0",
                              whiteSpace: "nowrap",
                              verticalAlign: "top",
                            }}
                          >
                            {formatOfferMoney(item.vatAmount, data.currency)}
                          </td>
                        </>
                      )}
                      <td
                        style={{
                          padding: "8px 10px",
                          textAlign: "right",
                          fontWeight: 700,
                          color: style.accentDark,
                          whiteSpace: "nowrap",
                          verticalAlign: "top",
                        }}
                      >
                        {formatOfferMoney(item.gross, data.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Summary Box */}
          <div
            style={{
              marginTop: "24px",
              border: `1.5px solid ${style.badgeBg}`,
              borderRadius: "6px",
              padding: "14px 18px",
              backgroundColor: "#FFFFFF",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "11.5px" }}>
              {discountPct > 0 && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", color: "#64748B" }}>
                    <span>{isVatExempt ? "Wartość przed rabatem:" : "Wartość netto przed rabatem:"}</span>
                    <span>{formatOfferMoney(subtotalNet, data.currency)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", color: "#15803D", fontWeight: 600 }}>
                    <span>Rabat ({discountPct}%):</span>
                    <span>-{formatOfferMoney(discountNetAmount, data.currency)}</span>
                  </div>
                </>
              )}
              {!isVatExempt && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#334155" }}>Łączna wartość netto:</span>
                    <strong style={{ color: "#0F172A" }}>{formatOfferMoney(totalNet, data.currency)}</strong>
                  </div>
                  {Object.entries(vatBreakdown).map(([rate, amount]) => (
                    <div
                      key={rate}
                      style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "#64748B" }}
                    >
                      <span>• Podatek VAT {rate}%:</span>
                      <span>{formatOfferMoney(amount, data.currency)}</span>
                    </div>
                  ))}
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#334155" }}>Suma podatku VAT:</span>
                    <strong style={{ color: "#0F172A" }}>{formatOfferMoney(totalVat, data.currency)}</strong>
                  </div>
                </>
              )}
            </div>

            <div
              style={{
                marginTop: isVatExempt && discountPct === 0 ? "0px" : "10px",
                paddingTop: isVatExempt && discountPct === 0 ? "0px" : "10px",
                borderTop: isVatExempt && discountPct === 0 ? "none" : `1.5px solid ${style.accentColor}`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
              }}
            >
              <span
                style={{
                  fontSize: "14px",
                  fontWeight: 800,
                  color: style.accentColor,
                  letterSpacing: "0.02em",
                }}
              >
                {isVatExempt ? "ŁĄCZNIE DO ZAPŁATY:" : "ŁĄCZNIE BRUTTO:"}
              </span>
              <span
                style={{
                  fontSize: "18px",
                  fontWeight: 800,
                  color: style.accentColor,
                }}
              >
                {formatOfferMoney(totalGross, data.currency)}
              </span>
            </div>

            {isVatExempt && (
              <div
                style={{
                  marginTop: "8px",
                  paddingTop: "8px",
                  borderTop: "1px dashed #CBD5E1",
                  fontSize: "10px",
                  color: "#475569",
                  fontWeight: 600,
                }}
              >
                {data.vatExemptReason?.trim() ||
                  "Sprzedawca zwolniony podmiotowo z podatku VAT (art. 113 ust. 1 i 9 ustawy o VAT)."}
              </div>
            )}
          </div>

          {/* Optional Notes / Payment Terms / Bank Account */}
          {style.showNotes && (data.notesText.trim() !== "" || data.nonBindingEstimate) && (
            <div
              style={{
                marginTop: "16px",
                padding: "10px 14px",
                borderRadius: "6px",
                backgroundColor: "#F8FAFC",
                border: "1px solid #E2E8F0",
                fontSize: "10.5px",
                color: "#475569",
                lineHeight: 1.45,
              }}
            >
              {data.notesTitle && (
                <div
                  style={{
                    fontWeight: 700,
                    color: "#0F172A",
                    marginBottom: "3px",
                    fontSize: "10.5px",
                  }}
                >
                  {data.notesTitle}
                </div>
              )}
              {data.notesText.trim() !== "" && (
                <div style={{ whiteSpace: "pre-line" }}>{data.notesText}</div>
              )}
              {data.nonBindingEstimate && (
                <div
                  style={{
                    marginTop: data.notesText.trim() !== "" ? "6px" : "0px",
                    paddingTop: data.notesText.trim() !== "" ? "6px" : "0px",
                    borderTop: data.notesText.trim() !== "" ? "1px dashed #CBD5E1" : "none",
                    fontSize: "9.5px",
                    color: "#64748B",
                    fontStyle: "italic",
                  }}
                >
                  Informacja handlowa / kalkulacja wstępna — niniejszy dokument nie stanowi oferty w rozumieniu art. 66 § 1 Kodeksu cywilnego.
                </div>
              )}
            </div>
          )}

          {/* Optional 3D Configurator Snapshot Attachment */}
          {data.attachment3dDataUrl && (
            <div
              style={{
                marginTop: "16px",
                padding: "10px 14px",
                borderRadius: "6px",
                backgroundColor: "#F8FAFC",
                border: "1px solid #CBD5E1",
              }}
            >
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  color: style.accentColor,
                  marginBottom: "6px",
                }}
              >
                {data.attachment3dCaption?.trim() || "Załącznik wizualny 3D (Konfiguracja)"}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.attachment3dDataUrl}
                alt="Wizualizacja 3D konfiguracji"
                style={{
                  width: "100%",
                  maxHeight: "190px",
                  objectFit: "contain",
                  borderRadius: "4px",
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  display: "block",
                }}
              />
            </div>
          )}

          {/* Spacer to push signatures to bottom */}
          <div style={{ flex: 1, minHeight: "24px" }} />

          {/* Optional Signatures */}
          {style.showSignatures && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "80px",
                paddingTop: "24px",
                paddingBottom: "8px",
              }}
            >
              <div style={{ textAlign: "center", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                {(style.signatureDataUrl || style.showStamp) && (
                  <div style={{ minHeight: "52px", display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", marginBottom: "6px" }}>
                    {style.showStamp && (
                      style.stampImageDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={style.stampImageDataUrl}
                          alt="Pieczątka firmowa"
                          style={{
                            maxHeight: "56px",
                            maxWidth: "185px",
                            objectFit: "contain",
                            opacity: 0.9,
                          }}
                        />
                      ) : (() => {
                        const sColor = style.stampColor || "#1E3A8A";
                        const sShape = style.stampShape || "classic";
                        const l1 = style.stampLine1?.trim() || data.companyName;
                        const l2 = style.stampLine2?.trim() || (style.stampMode === "advisor" ? "" : data.contactAddress);
                        const l3 = style.stampLine3?.trim() || style.stampNip;
                        const l4 = style.stampLine4?.trim() || (style.stampMode === "advisor" ? "" : (data.contactPhone ? `Tel.: ${data.contactPhone}` : ""));
                        return (
                        <div
                          style={{
                            border: sShape === "minimal" ? "none" : `1.5px solid ${sColor}`,
                            borderTop: sShape === "minimal" ? `2px solid ${sColor}` : undefined,
                            borderBottom: sShape === "minimal" ? `2px solid ${sColor}` : undefined,
                            outline: sShape === "classic" ? `1px solid ${sColor}` : "none",
                            outlineOffset: sShape === "classic" ? "2px" : undefined,
                            borderRadius: sShape === "modern" ? "8px" : "0px",
                            padding: "5px 10px",
                            color: sColor,
                            fontSize: "8px",
                            lineHeight: 1.28,
                            textAlign: "center",
                            transform: "rotate(-2.5deg)",
                            opacity: 0.85,
                            maxWidth: "175px",
                          }}
                        >
                          <div style={{ fontWeight: 800, fontSize: "8.5px", letterSpacing: "0.02em" }}>{l1}</div>
                          {l2 && <div>{l2}</div>}
                          {l3 && <div style={{ fontWeight: 700 }}>{l3}</div>}
                          {l4 && <div>{l4}</div>}
                        </div>
                        );
                      })()
                    )}
                    {style.signatureDataUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={style.signatureDataUrl}
                        alt="Podpis"
                        style={{ maxHeight: "44px", maxWidth: "140px", objectFit: "contain" }}
                      />
                    )}
                  </div>
                )}
                <div style={{ borderTop: "1px solid #94A3B8", paddingTop: "6px", fontSize: "10.5px", fontWeight: 600, color: "#475569" }}>
                  {data.issuerSignatureLabel || "Podpis i pieczęć wystawcy"}
                </div>
              </div>
              <div style={{ textAlign: "center", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                <div style={{ borderTop: "1px solid #94A3B8", paddingTop: "6px", fontSize: "10.5px", fontWeight: 600, color: "#475569" }}>
                  {data.clientSignatureLabel || "Akceptacja oferty przez Klienta"}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Optional Footer */}
        {style.showFooter && (
          <div
            style={{
              padding: "10px 44px 16px 44px",
              borderTop: "1px solid #E2E8F0",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "9.5px",
              color: "#64748B",
              position: "relative",
              zIndex: 2,
            }}
          >
            <span>
              {[
                data.companyName,
                data.contactAddress,
                style.showFooterPhone && data.contactPhone
                  ? `Tel.: ${data.contactPhone}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <span style={{ color: style.accentColor, fontWeight: 600 }}>
              Strona 1 z 1
              {style.showFooterEmail && data.contactEmail
                ? ` · ${data.contactEmail}`
                : ""}
              {style.showPoweredBy ? " · CalcuPDF.com" : ""}
            </span>
          </div>
        )}
      </div>
    );
  }
  )
);
