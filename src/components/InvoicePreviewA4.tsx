"use client";

import React, { forwardRef, memo, useEffect, useMemo, useState } from "react";
import { OfferStyle } from "@/types/offer";
import {
  INVOICE_SUBTYPE_META,
  InvoiceData,
  InvoiceStyleToggles,
  MARGIN_SCHEME_LABELS,
} from "@/types/invoice";
import {
  computeInvoiceSummary,
  formatInvoiceMoney,
} from "@/lib/invoiceMath";
import { amountToPolishWords } from "@/lib/numberToPolishWords";
import { buildKsefFa3Xml } from "@/lib/ksefXml";
import {
  buildKsefQrUrl,
  computeSha256Base64Url,
  generateKsefQrDataUrl,
} from "@/lib/ksefQr";

interface InvoicePreviewA4Props {
  data: InvoiceData;
  style: OfferStyle;
  toggles: InvoiceStyleToggles;
}

export const InvoicePreviewA4 = memo(
  forwardRef<HTMLDivElement, InvoicePreviewA4Props>(
    function InvoicePreviewA4({ data, style, toggles }, ref) {
    const meta = INVOICE_SUBTYPE_META[data.subtype];
    const summary = useMemo(() => computeInvoiceSummary(data), [data]);

    const ksefQrEligible =
      (data.subtype === "vat-invoice" ||
        data.subtype === "correction-invoice" ||
        data.subtype === "advance-invoice" ||
        data.subtype === "margin-invoice") &&
      (Boolean(data.showKsefQr) || Boolean(data.ksefNumber?.trim()));

    const [ksefQrDataUrl, setKsefQrDataUrl] = useState<string | null>(null);
    const [ksefQrUrl, setKsefQrUrl] = useState<string | null>(null);

    useEffect(() => {
      let active = true;
      if (!ksefQrEligible) {
        queueMicrotask(() => {
          if (active) {
            setKsefQrDataUrl(null);
            setKsefQrUrl(null);
          }
        });
        return () => {
          active = false;
        };
      }
      void (async () => {
        try {
          const xml = buildKsefFa3Xml(data, summary);
          const hash = await computeSha256Base64Url(xml);
          const url = buildKsefQrUrl({
            sellerNip: data.sellerNip,
            issueDate: data.issueDate,
            xmlHashBase64Url: hash,
            env: data.ksefQrEnv || "prod",
          });
          if (!url) {
            if (active) {
              setKsefQrDataUrl(null);
              setKsefQrUrl(null);
            }
            return;
          }
          const img = await generateKsefQrDataUrl(url);
          if (active) {
            setKsefQrUrl(url);
            setKsefQrDataUrl(img);
          }
        } catch {
          if (active) {
            setKsefQrDataUrl(null);
            setKsefQrUrl(null);
          }
        }
      })();
      return () => {
        active = false;
      };
    }, [ksefQrEligible, data, summary]);

    const isMargin = data.subtype === "margin-invoice";
    const legalAnnotations: string[] = [];
    if (isMargin) {
      legalAnnotations.push(MARGIN_SCHEME_LABELS[data.marginScheme || "used-goods"]);
    }
    if (data.subtype === "vat-invoice" && data.isVatExempt && data.vatExemptBasis.trim()) {
      legalAnnotations.push(data.vatExemptBasis.trim());
    }
    if (
      (data.subtype === "vat-invoice" ||
        data.subtype === "correction-invoice" ||
        data.subtype === "advance-invoice") &&
      data.splitPayment
    ) {
      legalAnnotations.push("Mechanizm podzielonej płatności");
    }
    if (data.subtype === "vat-invoice" && data.cashAccounting) {
      legalAnnotations.push("Metoda kasowa");
    }
    if (data.subtype === "vat-invoice" && data.reverseCharge && data.euMode !== "eu-services") {
      legalAnnotations.push(
        data.bilingualPlEn ? "Odwrotne obciążenie / Reverse charge" : "Odwrotne obciążenie"
      );
    }
    if (data.euMode === "wdt") {
      legalAnnotations.push(
        "Wewnątrzwspólnotowa dostawa towarów (WDT) — Art. 138 Dyrektywy 2006/112/WE / Intra-Community supply of goods (0% VAT)"
      );
    }
    if (data.euMode === "eu-services") {
      legalAnnotations.push(
        "Odwrotne obciążenie / Reverse charge — Art. 196 Dyrektywy 2006/112/WE"
      );
    }
    if (data.ksefNumber && data.ksefNumber.trim() !== "") {
      legalAnnotations.push(`Nr KSeF: ${data.ksefNumber.trim()}`);
    }

    const showVatRateNoticeForExempt =
      !data.isVatExempt &&
      !isMargin &&
      data.subtype === "vat-invoice" &&
      summary.rows.some((r) => r.effectiveVatRate === "zw") &&
      data.vatExemptBasis.trim() !== "";
    if (showVatRateNoticeForExempt) {
      legalAnnotations.push(data.vatExemptBasis.trim());
    }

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
        {/* Optional Watermark (Text or Image — shared constructor with OfferGenerator) */}
        {style.showWatermark &&
          ((style.watermarkMode === "text" && style.watermarkText.trim() !== "") ||
            (style.watermarkMode === "image" && style.watermarkImageDataUrl)) &&
          (() => {
            const pos = style.watermarkPosition || "right";
            const isCustom = pos === "custom";
            const justifyContent =
              pos === "right" || pos === "bottom-right"
                ? "flex-end"
                : pos === "left"
                  ? "flex-start"
                  : "center";
            const alignItems = pos === "bottom-right" ? "flex-end" : "center";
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
                        maxWidth: `${Math.round(baseSize * (style.watermarkScale || 1))}px`,
                        maxHeight: `${Math.round(baseSize * (style.watermarkScale || 1))}px`,
                        width: "auto",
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
            padding: "32px 44px 22px 44px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            position: "relative",
            zIndex: 2,
          }}
        >
          {/* Header Row (Matching OfferPreviewA4 1:1 quality) */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "24px",
              paddingBottom: "16px",
              borderBottom: "1px solid #E2E8F0",
            }}
          >
            {/* Left: Logo + Badge + Document Number */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: "14px", maxWidth: "56%" }}>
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
                      {(data.sellerName || "F").trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
              )}

              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span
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
                    {summary.effectiveBadge}
                  </span>
                  {data.showPrices && data.paymentStatus === "Zapłacono" && (
                    <span
                      style={{
                        display: "inline-block",
                        border: "1.5px solid #15803D",
                        backgroundColor: "#F0FDF4",
                        color: "#15803D",
                        fontSize: "9.5px",
                        fontWeight: 800,
                        letterSpacing: "0.05em",
                        padding: "3px 8px",
                        borderRadius: "4px",
                      }}
                    >
                      ✓ OPŁACONO
                    </span>
                  )}
                </div>
                <div
                  style={{
                    fontSize: "18px",
                    fontWeight: 800,
                    letterSpacing: "-0.02em",
                    color: "#0F172A",
                    marginTop: "7px",
                  }}
                >
                  {meta.numberPrefix}: {data.docNumber || "—"}
                </div>
                {meta.legalSubtitle && (
                  <div
                    style={{
                      fontSize: "9.5px",
                      color: "#64748B",
                      marginTop: "3px",
                      lineHeight: 1.35,
                    }}
                  >
                    {meta.legalSubtitle}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Dates & Issue Place */}
            <div style={{ textAlign: "right", fontSize: "10.5px", color: "#475569", lineHeight: 1.65, flexShrink: 0 }}>
              {toggles.showIssuePlace && data.issuePlace && (
                <div>
                  {data.bilingualPlEn ? "Miejsce wystawienia / Issue place:" : "Miejsce wystawienia:"}{" "}
                  <strong style={{ color: "#0F172A" }}>{data.issuePlace}</strong>
                </div>
              )}
              <div>
                {data.bilingualPlEn ? "Data wystawienia / Issue date:" : "Data wystawienia:"}{" "}
                <strong style={{ color: "#0F172A" }}>{data.issueDate || "—"}</strong>
              </div>
              {toggles.showSaleDate && data.saleDate && (
                <div>
                  {data.bilingualPlEn ? "Data dostawy / Supply date:" : "Data dokonania dostawy / usługi:"}{" "}
                  <strong style={{ color: "#0F172A" }}>{data.saleDate}</strong>
                </div>
              )}
              {data.showPrices && data.dueDate && (
                <div>
                  {data.bilingualPlEn ? "Termin płatności / Due date:" : "Termin płatności:"}{" "}
                  <strong style={{ color: style.accentDark }}>{data.dueDate}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Two Info Cards: Seller & Buyer */}
          <div
            style={{
              marginTop: "18px",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "16px",
            }}
          >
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
                {data.bilingualPlEn ? `${meta.sellerLabel} / Seller` : meta.sellerLabel}
              </div>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: 800,
                  color: "#0F172A",
                  marginTop: "4px",
                }}
              >
                {data.sellerName || "—"}
              </div>
              <div style={{ fontSize: "11px", color: "#475569", marginTop: "4px", lineHeight: 1.45 }}>
                {data.sellerAddress || "—"}
              </div>
              {toggles.showNip && data.sellerNip && (
                <div style={{ fontSize: "11px", color: "#0F172A", marginTop: "5px" }}>
                  NIP: <strong>{data.sellerNip}</strong>
                </div>
              )}
              {toggles.showContactDetails && (data.sellerPhone || data.sellerEmail) && (
                <div style={{ fontSize: "10px", color: "#64748B", marginTop: "4px" }}>
                  {[data.sellerPhone ? `Tel.: ${data.sellerPhone}` : null, data.sellerEmail || null]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              )}
            </div>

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
                {data.bilingualPlEn ? `${meta.buyerLabel} / Buyer` : meta.buyerLabel}
              </div>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: 800,
                  color: "#0F172A",
                  marginTop: "4px",
                }}
              >
                {data.buyerName || "—"}
              </div>
              <div style={{ fontSize: "11px", color: "#475569", marginTop: "4px", lineHeight: 1.45 }}>
                {data.buyerAddress || "—"}
              </div>
              {toggles.showNip && data.buyerNip && (
                <div style={{ fontSize: "11px", color: "#0F172A", marginTop: "5px" }}>
                  NIP: <strong>{data.buyerNip}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Correction / Advance Reference Banner (Art. 106j / 106f) */}
          {data.subtype === "correction-invoice" && (
            <div
              style={{
                marginTop: "12px",
                padding: "9px 13px",
                borderRadius: "6px",
                backgroundColor: "#FFFBEB",
                border: "1px solid #FDE68A",
                fontSize: "10.5px",
                color: "#78350F",
                lineHeight: 1.45,
              }}
            >
              <strong>Dotyczy faktury pierwotnej:</strong>{" "}
              {data.correctionRefNumber?.trim() || "—"}
              {data.correctionRefDate ? ` z dnia ${data.correctionRefDate}` : ""}
              {data.correctionReason?.trim() ? (
                <>
                  {" · "}
                  <strong>Przyczyna korekty:</strong> {data.correctionReason.trim()}
                </>
              ) : null}
              {typeof data.advanceBeforeGross === "number" && data.advanceBeforeGross > 0 && (
                <>
                  {" · "}
                  <strong>
                    {data.bilingualPlEn ? "Przed korektą / Before:" : "Kwota przed korektą:"}
                  </strong>{" "}
                  {formatInvoiceMoney(data.advanceBeforeGross, data.currency)}
                  {" · "}
                  <strong>
                    {data.bilingualPlEn ? "Różnica / Diff:" : "Różnica (po − przed):"}
                  </strong>{" "}
                  {(() => {
                    const diff = Math.round((summary.totalGross - data.advanceBeforeGross) * 100) / 100;
                    const prefix = diff > 0 ? "+" : "";
                    return `${prefix}${formatInvoiceMoney(diff, data.currency)}`;
                  })()}
                </>
              )}
            </div>
          )}

          {data.subtype === "advance-invoice" && (
            <div
              style={{
                marginTop: "12px",
                padding: "9px 13px",
                borderRadius: "6px",
                backgroundColor: "#F0F9FF",
                border: "1px solid #BAE6FD",
                fontSize: "10.5px",
                color: "#0C4A6E",
                lineHeight: 1.45,
              }}
            >
              <strong>Dotyczy zamówienia / umowy:</strong>{" "}
              {data.advanceOrderRef?.trim() || "—"}
              {typeof data.advanceBeforeGross === "number" && data.advanceBeforeGross > 0 && (
                <>
                  {" · "}
                  <strong>Wcześniejsze zaliczki brutto:</strong>{" "}
                  {formatInvoiceMoney(data.advanceBeforeGross, data.currency)}
                </>
              )}
            </div>
          )}

          {/* Items Table (Art. 106e columns) */}
          <table
            style={{
              width: "100%",
              marginTop: "20px",
              borderCollapse: "collapse",
              fontSize: "10.5px",
              border: "1px solid #CBD5E1",
            }}
          >
            <thead>
              <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1.5px solid #CBD5E1" }}>
                <th style={{ padding: "8px 5px", textAlign: "center", width: "28px", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                  {data.bilingualPlEn ? "Lp." : "Lp."}
                </th>
                <th style={{ padding: "8px 8px", textAlign: "left", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                  {data.bilingualPlEn ? "Nazwa towaru / usługi (Description)" : "Nazwa towaru / usługi"}
                </th>
                <th style={{ padding: "8px 6px", textAlign: "right", width: "62px", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                  {data.bilingualPlEn ? "Ilość / Qty" : "Ilość"}
                </th>
                {data.showPrices && (
                  <>
                    <th style={{ padding: "8px 6px", textAlign: "right", width: "84px", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                      {data.bilingualPlEn ? "Cena netto / Net price" : "Cena netto"}
                    </th>
                    <th style={{ padding: "8px 6px", textAlign: "right", width: "88px", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                      {data.bilingualPlEn ? "Wart. netto / Net" : "Wart. netto"}
                    </th>
                    <th style={{ padding: "8px 5px", textAlign: "center", width: "42px", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                      VAT
                    </th>
                    <th style={{ padding: "8px 6px", textAlign: "right", width: "78px", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                      {data.bilingualPlEn ? "Kwota VAT / Tax" : "Kwota VAT"}
                    </th>
                    <th style={{ padding: "8px 8px", textAlign: "right", width: "92px", color: "#334155" }}>
                      {data.bilingualPlEn ? "Brutto / Gross" : "Wart. brutto"}
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {summary.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={data.showPrices ? 8 : 3}
                    style={{
                      padding: "16px 12px",
                      textAlign: "center",
                      color: "#94A3B8",
                    }}
                  >
                    Brak pozycji na dokumencie — dodaj pozycję w edytorze.
                  </td>
                </tr>
              ) : (
                summary.rows.map((r, idx) => (
                  <tr
                    key={r.id}
                    style={{
                      borderBottom: "1px solid #E2E8F0",
                      backgroundColor: idx % 2 === 1 ? "#FCFDFE" : "#FFFFFF",
                    }}
                  >
                    <td style={{ padding: "7px 5px", textAlign: "center", color: "#64748B", borderRight: "1px solid #E2E8F0", verticalAlign: "top" }}>
                      {idx + 1}
                    </td>
                    <td style={{ padding: "7px 8px", borderRight: "1px solid #E2E8F0", verticalAlign: "top" }}>
                      <div style={{ fontWeight: 700, color: "#0F172A" }}>
                        {r.name || "Pozycja"}
                        {(r.itemDiscountPercent ?? 0) > 0 && (
                          <span style={{ marginLeft: "6px", fontSize: "9.5px", fontWeight: 700, color: "#15803D" }}>
                            (-{r.itemDiscountPercent}%)
                          </span>
                        )}
                      </div>
                      {r.description && r.description.trim() !== "" && (
                        <div style={{ fontSize: "9.5px", color: "#64748B", marginTop: "2px", lineHeight: 1.35 }}>
                          {r.description}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "7px 6px", textAlign: "right", whiteSpace: "nowrap", borderRight: "1px solid #E2E8F0", verticalAlign: "top" }}>
                      {r.qty} {r.unit || "szt."}
                    </td>
                    {data.showPrices && (
                      <>
                        <td style={{ padding: "7px 6px", textAlign: "right", whiteSpace: "nowrap", borderRight: "1px solid #E2E8F0", verticalAlign: "top" }}>
                          {formatInvoiceMoney(r.unitNet, data.currency)}
                        </td>
                        <td style={{ padding: "7px 6px", textAlign: "right", whiteSpace: "nowrap", fontWeight: 600, borderRight: "1px solid #E2E8F0", verticalAlign: "top" }}>
                          {formatInvoiceMoney(r.net, data.currency)}
                        </td>
                        <td style={{ padding: "7px 5px", textAlign: "center", borderRight: "1px solid #E2E8F0", verticalAlign: "top" }}>
                          {r.vatLabel}
                        </td>
                        <td style={{ padding: "7px 6px", textAlign: "right", whiteSpace: "nowrap", borderRight: "1px solid #E2E8F0", verticalAlign: "top" }}>
                          {formatInvoiceMoney(r.vat, data.currency)}
                        </td>
                        <td
                          style={{
                            padding: "7px 8px",
                            textAlign: "right",
                            fontWeight: 700,
                            color: style.accentDark,
                            whiteSpace: "nowrap",
                            verticalAlign: "top",
                          }}
                        >
                          {formatInvoiceMoney(r.gross, data.currency)}
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* Multi-rate VAT Breakdown Table (Art. 106e ust. 1 pkt 13-14) or Margin Statutory Line */}
          {data.showPrices && isMargin && (
            <div
              style={{
                marginTop: "12px",
                padding: "8px 12px",
                borderRadius: "6px",
                backgroundColor: "#F8FAFC",
                border: "1px solid #CBD5E1",
                fontSize: "10.5px",
                color: "#0F172A",
              }}
            >
              Procedura marży — kwota podatku VAT nie podlega odrębnemu wykazaniu na fakturze.
            </div>
          )}
          {data.showPrices && !isMargin && toggles.showVatTable && summary.vatSummaryByRate.length > 0 && (
            <div style={{ marginTop: "14px", display: "flex", justifyContent: "flex-end" }}>
              <table
                style={{
                  width: summary.isForeignCurrencyVat && summary.nbpRate > 0 ? "500px" : "420px",
                  borderCollapse: "collapse",
                  fontSize: "10px",
                  border: "1px solid #CBD5E1",
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1px solid #CBD5E1" }}>
                    <th style={{ padding: "5px 8px", textAlign: "left" }}>Stawka VAT</th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>Wartość netto</th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>Kwota VAT</th>
                    {summary.isForeignCurrencyVat && summary.nbpRate > 0 && (
                      <th style={{ padding: "5px 8px", textAlign: "right" }}>VAT w PLN</th>
                    )}
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>Wartość brutto</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.vatSummaryByRate.map((row) => (
                    <tr key={row.rateKey} style={{ borderBottom: "1px solid #E2E8F0" }}>
                      <td style={{ padding: "5px 8px", fontWeight: 600 }}>{row.label}</td>
                      <td style={{ padding: "5px 8px", textAlign: "right" }}>
                        {formatInvoiceMoney(row.net, data.currency)}
                      </td>
                      <td style={{ padding: "5px 8px", textAlign: "right" }}>
                        {formatInvoiceMoney(row.vat, data.currency)}
                      </td>
                      {summary.isForeignCurrencyVat && summary.nbpRate > 0 && (
                        <td style={{ padding: "5px 8px", textAlign: "right", color: "#475569" }}>
                          {row.vatPln !== null ? formatInvoiceMoney(row.vatPln, "zł") : "—"}
                        </td>
                      )}
                      <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 600 }}>
                        {formatInvoiceMoney(row.gross, data.currency)}
                      </td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: "#F8FAFC", fontWeight: 800 }}>
                    <td style={{ padding: "6px 8px" }}>RAZEM</td>
                    <td style={{ padding: "6px 8px", textAlign: "right" }}>
                      {formatInvoiceMoney(summary.totalNet, data.currency)}
                    </td>
                    <td style={{ padding: "6px 8px", textAlign: "right" }}>
                      {formatInvoiceMoney(summary.totalVat, data.currency)}
                    </td>
                    {summary.isForeignCurrencyVat && summary.nbpRate > 0 && (
                      <td style={{ padding: "6px 8px", textAlign: "right", color: "#0F172A" }}>
                        {summary.totalVatPln !== null
                          ? formatInvoiceMoney(summary.totalVatPln, "zł")
                          : "—"}
                      </td>
                    )}
                    <td style={{ padding: "6px 8px", textAlign: "right", color: style.accentColor }}>
                      {formatInvoiceMoney(summary.totalGross, data.currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Mandatory Foreign Currency PLN Conversion Note (Art. 106e ust. 11) */}
          {data.showPrices && summary.isForeignCurrencyVat && summary.nbpRate > 0 && (
            <div
              style={{
                marginTop: "10px",
                padding: "7px 12px",
                borderRadius: "6px",
                backgroundColor: "#FFFBEB",
                border: "1px solid #FDE68A",
                fontSize: "10px",
                color: "#78350F",
              }}
            >
              Podatek VAT wykazany w PLN zgodnie z art. 106e ust. 11 ustawy o VAT:{" "}
              <strong>{formatInvoiceMoney(summary.totalVatPln || 0, "zł")}</strong>{" "}
              (kurs 1 {data.currency} = {summary.nbpRate.toLocaleString("pl-PL", { minimumFractionDigits: 4, maximumFractionDigits: 4 })} zł
              {data.nbpTableInfo.trim() ? ` · ${data.nbpTableInfo.trim()}` : ""})
            </div>
          )}

          {/* Mandatory Legal Annotations Box (Exempt / MPP / Cash / Reverse Charge) */}
          {legalAnnotations.length > 0 && (
            <div
              style={{
                marginTop: "12px",
                padding: "8px 12px",
                borderRadius: "6px",
                backgroundColor: "#F8FAFC",
                border: "1px solid #E2E8F0",
                fontSize: "10px",
                color: "#0F172A",
                lineHeight: 1.45,
              }}
            >
              <span style={{ fontWeight: 700, color: style.accentDark, marginRight: "6px" }}>
                Adnotacje prawne:
              </span>
              {legalAnnotations.join(" · ")}
            </div>
          )}

          {/* Financial Summary Box (Matching OfferPreviewA4) */}
          {data.showPrices && (
            <div
              style={{
                marginTop: "16px",
                border: `1.5px solid ${style.badgeBg}`,
                borderRadius: "6px",
                padding: "13px 16px",
                backgroundColor: "#FFFFFF",
              }}
            >
              {summary.discountPct > 0 && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748B", marginBottom: "3px" }}>
                    <span>Wartość netto przed rabatem:</span>
                    <span>{formatInvoiceMoney(summary.subtotalNet, data.currency)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#15803D", fontWeight: 600, marginBottom: "3px" }}>
                    <span>Udzielony opust / rabat ({summary.discountPct}%):</span>
                    <span>-{formatInvoiceMoney(summary.discountNetAmount, data.currency)}</span>
                  </div>
                </>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                <span style={{ color: "#334155" }}>
                  {data.bilingualPlEn ? "Razem wartość netto / Total net:" : "Razem wartość netto:"}
                </span>
                <strong style={{ color: "#0F172A" }}>{formatInvoiceMoney(summary.totalNet, data.currency)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginTop: "3px" }}>
                <span style={{ color: "#334155" }}>
                  {data.bilingualPlEn ? "Suma podatku VAT / Total VAT:" : "Suma podatku VAT:"}
                </span>
                <strong style={{ color: "#0F172A" }}>{formatInvoiceMoney(summary.totalVat, data.currency)}</strong>
              </div>

              {data.paymentStatus === "Częściowo opłacono" && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginTop: "3px", color: "#15803D" }}>
                  <span>{data.bilingualPlEn ? "Zapłacono / Paid:" : "Zapłacono dotychczas:"}</span>
                  <strong>{formatInvoiceMoney(summary.paidAmount, data.currency)}</strong>
                </div>
              )}

              <div
                style={{
                  marginTop: "9px",
                  paddingTop: "9px",
                  borderTop: `1.5px solid ${style.accentColor}`,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                }}
              >
                <span style={{ fontSize: "14px", fontWeight: 800, color: style.accentColor }}>
                  {data.paymentStatus === "Zapłacono"
                    ? data.bilingualPlEn
                      ? "ZAPŁACONO / PAID GROSS:"
                      : "ZAPŁACONO BRUTTO:"
                    : data.paymentStatus === "Częściowo opłacono"
                      ? data.bilingualPlEn
                        ? "DO ZAPŁATY / BALANCE DUE:"
                        : "POZOSTAŁO DO ZAPŁATY:"
                      : data.bilingualPlEn
                        ? "DO ZAPŁATY / TOTAL GROSS:"
                        : "DO ZAPŁATY BRUTTO:"}
                </span>
                <span style={{ fontSize: "18px", fontWeight: 800, color: style.accentColor }}>
                  {formatInvoiceMoney(
                    data.paymentStatus === "Zapłacono"
                      ? summary.totalGross
                      : summary.remainingToPay,
                    data.currency
                  )}
                </span>
              </div>

              {toggles.showAmountInWords && (
                <div style={{ marginTop: "6px", fontSize: "10.5px", color: "#334155" }}>
                  Słownie:{" "}
                  <strong>
                    {amountToPolishWords(
                      data.paymentStatus === "Zapłacono"
                        ? summary.totalGross
                        : summary.remainingToPay,
                      data.currency
                    )}
                  </strong>
                </div>
              )}

              <div style={{ marginTop: "6px", fontSize: "10.5px", color: "#475569" }}>
                {data.bilingualPlEn ? "Forma płatności / Payment:" : "Forma płatności:"}{" "}
                <strong>{data.paymentMethod}</strong> · Status:{" "}
                <strong>{data.paymentStatus}</strong>
                {toggles.showBankAccount && data.bankAccount.trim() !== "" && (
                  <>
                    {" "}
                    · {data.bilingualPlEn ? "IBAN:" : "Nr rachunku:"}{" "}
                    <strong style={{ color: "#0F172A" }}>{data.bankAccount}</strong>
                  </>
                )}
                {toggles.showBankAccount && data.swiftBic && data.swiftBic.trim() !== "" && (
                  <>
                    {" "}
                    · SWIFT/BIC:{" "}
                    <strong style={{ color: "#0F172A" }}>{data.swiftBic.trim().toUpperCase()}</strong>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Optional Notes */}
          {toggles.showNotes && data.notes.trim() !== "" && (
            <div
              style={{
                marginTop: "12px",
                padding: "9px 13px",
                borderRadius: "6px",
                backgroundColor: "#F8FAFC",
                border: "1px solid #E2E8F0",
                fontSize: "10px",
                color: "#475569",
                lineHeight: 1.45,
                whiteSpace: "pre-line",
              }}
            >
              <strong style={{ color: "#0F172A" }}>Uwagi: </strong>
              {data.notes}
            </div>
          )}

          {/* KSeF 2.0 Verification QR Code (Kod I — ISO/IEC 18004) */}
          {ksefQrEligible && ksefQrDataUrl && ksefQrUrl && (
            <div
              style={{
                marginTop: "12px",
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "9px 12px",
                borderRadius: "6px",
                border: "1px solid #CBD5E1",
                backgroundColor: "#FFFFFF",
                maxWidth: "430px",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ksefQrDataUrl}
                alt="Kod QR weryfikacji KSeF"
                width={82}
                height={82}
                style={{ width: "82px", height: "82px", display: "block", flexShrink: 0 }}
              />
              <div style={{ fontSize: "9.5px", lineHeight: 1.4, color: "#334155", minWidth: 0 }}>
                <div style={{ fontWeight: 800, color: "#0F172A", fontSize: "10px" }}>
                  {data.ksefNumber?.trim()
                    ? data.ksefNumber.trim()
                    : "OFFLINE"}
                </div>
                <div style={{ marginTop: "2px", fontWeight: 600, color: "#475569" }}>
                  Kod weryfikacyjny KSeF (Kod I · FA(3) · {(data.ksefQrEnv || "prod").toUpperCase()})
                </div>
                <div
                  style={{
                    marginTop: "2px",
                    fontSize: "8px",
                    color: "#64748B",
                    wordBreak: "break-all",
                  }}
                >
                  {ksefQrUrl}
                </div>
              </div>
            </div>
          )}

          {/* Spacer */}
          <div style={{ flex: 1, minHeight: "24px" }} />

          {/* Optional Signatures + Stamp + Handwritten Signature */}
          {toggles.showSignatures && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "80px",
                paddingTop: "18px",
                paddingBottom: "6px",
              }}
            >
              <div style={{ textAlign: "center", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                {(style.signatureDataUrl || style.showStamp) && (
                  <div
                    style={{
                      minHeight: "52px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "12px",
                      marginBottom: "6px",
                    }}
                  >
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
                        const l1 = style.stampLine1?.trim() || data.sellerName;
                        const l2 =
                          style.stampLine2?.trim() ||
                          (style.stampMode === "advisor" ? "" : data.sellerAddress);
                        const l3 =
                          style.stampLine3?.trim() ||
                          (data.sellerNip ? `NIP: ${data.sellerNip}` : style.stampNip);
                        const l4 =
                          style.stampLine4?.trim() ||
                          (style.stampMode === "advisor"
                            ? ""
                            : data.sellerPhone
                              ? `Tel.: ${data.sellerPhone}`
                              : "");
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
                            <div style={{ fontWeight: 800, fontSize: "8.5px" }}>{l1}</div>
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
                        alt="Podpis wystawcy"
                        style={{ maxHeight: "44px", maxWidth: "140px", objectFit: "contain" }}
                      />
                    )}
                  </div>
                )}
                <div
                  style={{
                    borderTop: "1px solid #94A3B8",
                    paddingTop: "6px",
                    fontSize: "10px",
                    fontWeight: 600,
                    color: "#475569",
                  }}
                >
                  {data.issuerSignatureLabel || "Osoba upoważniona do wystawienia"}
                </div>
              </div>
              <div style={{ textAlign: "center", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                <div
                  style={{
                    borderTop: "1px solid #94A3B8",
                    paddingTop: "6px",
                    fontSize: "10px",
                    fontWeight: 600,
                    color: "#475569",
                  }}
                >
                  {data.buyerSignatureLabel || "Osoba upoważniona do odbioru"}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Optional Footer */}
        {toggles.showFooter && (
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
                data.sellerName,
                data.sellerAddress,
                toggles.showFooterPhone && data.sellerPhone
                  ? `Tel.: ${data.sellerPhone}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <span style={{ color: style.accentColor, fontWeight: 600 }}>
              Strona 1 z 1
              {toggles.showFooterEmail && data.sellerEmail ? ` · ${data.sellerEmail}` : ""}
              {toggles.showPoweredBy ? " · CalcuPDF.com" : ""}
            </span>
          </div>
        )}
      </div>
    );
  }
  )
);
