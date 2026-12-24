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
import {
  DocumentStampBlock,
  DocumentWatermarkOverlay,
} from "@/components/DocumentBrandingParts";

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
    const isTaxStandard =
      data.subtype === "vat-invoice" ||
      data.subtype === "correction-invoice" ||
      data.subtype === "advance-invoice";
    const legalAnnotations: string[] = [];
    if (isMargin) {
      legalAnnotations.push(MARGIN_SCHEME_LABELS[data.marginScheme || "used-goods"]);
    }
    if (data.subtype === "vat-invoice" && data.isVatExempt && data.vatExemptBasis.trim()) {
      legalAnnotations.push(data.vatExemptBasis.trim());
    }
    if (isTaxStandard && data.splitPayment) {
      legalAnnotations.push(
        data.bilingualPlEn
          ? "Mechanizm podzielonej płatności / Split payment"
          : "Mechanizm podzielonej płatności"
      );
    }
    if (isTaxStandard && data.cashAccounting) {
      legalAnnotations.push(
        data.bilingualPlEn ? "Metoda kasowa / Cash accounting" : "Metoda kasowa"
      );
    }
    if (isTaxStandard && data.reverseCharge && data.euMode !== "eu-services") {
      legalAnnotations.push(
        data.bilingualPlEn ? "Odwrotne obciążenie / Reverse charge" : "Odwrotne obciążenie"
      );
    }
    if (data.euMode === "wdt") {
      legalAnnotations.push(
        "Wewnątrzwspólnotowa dostawa towarów (WDT) - Art. 138 Dyrektywy 2006/112/WE / Intra-Community supply of goods (0% VAT)"
      );
    }
    if (data.euMode === "eu-services") {
      legalAnnotations.push(
        "Odwrotne obciążenie / Reverse charge - Art. 196 Dyrektywy 2006/112/WE"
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
        {/* Optional Watermark (shared component) */}
        <DocumentWatermarkOverlay style={style} />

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
                      {data.bilingualPlEn ? "✓ OPŁACONO / PAID" : "✓ OPŁACONO"}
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
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {data.bilingualPlEn ? `${meta.numberPrefix} / No.` : meta.numberPrefix}: {data.docNumber || "-"}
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
            <div style={{ textAlign: "right", fontSize: "10.5px", color: "#475569", lineHeight: 1.65, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
              {toggles.showIssuePlace && data.issuePlace && (
                <div>
                  {data.bilingualPlEn ? "Miejsce wystawienia / Issue place:" : "Miejsce wystawienia:"}{" "}
                  <strong style={{ color: "#0F172A" }}>{data.issuePlace}</strong>
                </div>
              )}
              <div>
                {data.bilingualPlEn ? "Data wystawienia / Issue date:" : "Data wystawienia:"}{" "}
                <strong style={{ color: "#0F172A" }}>{data.issueDate || "-"}</strong>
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
                borderLeft: `3px solid ${style.accentColor}`,
                borderRadius: "8px",
                padding: "13px 16px",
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
                {data.sellerName || "-"}
              </div>
              <div style={{ fontSize: "11px", color: "#475569", marginTop: "4px", lineHeight: 1.45 }}>
                {data.sellerAddress || "-"}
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
                borderLeft: "3px solid #94A3B8",
                borderRadius: "8px",
                padding: "13px 16px",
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
                {data.buyerName || "-"}
              </div>
              <div style={{ fontSize: "11px", color: "#475569", marginTop: "4px", lineHeight: 1.45 }}>
                {data.buyerAddress || "-"}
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
              {data.correctionRefNumber?.trim() || "-"}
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
              {data.advanceOrderRef?.trim() || "-"}
              {typeof data.advanceBeforeGross === "number" && data.advanceBeforeGross > 0 && (
                <>
                  {" · "}
                  <strong>Wcześniejsze zaliczki brutto:</strong>{" "}
                  {formatInvoiceMoney(data.advanceBeforeGross, data.currency)}
                </>
              )}
            </div>
          )}

          {/* Items Table (Art. 106e columns; gross-only columns for VAT Margin Scheme per Art. 106e ust. 3) */}
          <table
            style={{
              width: "100%",
              marginTop: "20px",
              borderCollapse: "collapse",
              fontSize: "10.5px",
              border: "1px solid #CBD5E1",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <thead>
              <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1.5px solid #CBD5E1", fontSize: "9.5px", letterSpacing: "0.02em" }}>
                <th style={{ padding: "8px 5px", textAlign: "center", width: "28px", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                  Lp.
                </th>
                <th style={{ padding: "8px 8px", textAlign: "left", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                  {data.bilingualPlEn ? "Nazwa towaru / usługi (Description)" : "Nazwa towaru / usługi"}
                </th>
                <th style={{ padding: "8px 6px", textAlign: "right", width: "62px", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                  {data.bilingualPlEn ? "Ilość / Qty" : "Ilość"}
                </th>
                {data.showPrices && isMargin && (
                  <>
                    <th style={{ padding: "8px 8px", textAlign: "right", width: "108px", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                      {data.bilingualPlEn ? "Cena jedn. brutto / Unit gross" : "Cena jedn. brutto"}
                    </th>
                    <th style={{ padding: "8px 8px", textAlign: "right", width: "112px", color: "#334155" }}>
                      {data.bilingualPlEn ? "Wart. brutto / Total gross" : "Wartość brutto"}
                    </th>
                  </>
                )}
                {data.showPrices && !isMargin && (
                  <>
                    <th style={{ padding: "8px 6px", textAlign: "right", width: "84px", borderRight: "1px solid #E2E8F0", color: "#334155" }}>
                      {data.bilingualPlEn ? "Cena netto / Net" : "Cena netto"}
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
                    colSpan={data.showPrices ? (isMargin ? 5 : 8) : 3}
                    style={{
                      padding: "16px 12px",
                      textAlign: "center",
                      color: "#94A3B8",
                    }}
                  >
                    Brak pozycji na dokumencie - dodaj pozycję w edytorze.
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
                    {data.showPrices && isMargin && (
                      <>
                        <td style={{ padding: "7px 8px", textAlign: "right", whiteSpace: "nowrap", borderRight: "1px solid #E2E8F0", verticalAlign: "top" }}>
                          {formatInvoiceMoney(r.unitNet, data.currency)}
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
                    {data.showPrices && !isMargin && (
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
              {data.bilingualPlEn
                ? "Procedura marży - kwota podatku VAT nie podlega odrębnemu wykazaniu na fakturze (art. 106e ust. 3 ustawy o VAT) / Margin scheme - VAT is not separately shown on this invoice."
                : "Procedura marży - kwota podatku VAT nie podlega odrębnemu wykazaniu na fakturze (art. 106e ust. 3 ustawy o VAT)."}
            </div>
          )}
          {data.showPrices && !isMargin && toggles.showVatTable && summary.vatSummaryByRate.length > 0 && (
            <div style={{ marginTop: "14px", display: "flex", justifyContent: "flex-end" }}>
              <table
                style={{
                  width: summary.isForeignCurrencyVat && summary.nbpRate > 0 ? "510px" : "430px",
                  borderCollapse: "collapse",
                  fontSize: "10px",
                  border: "1px solid #CBD5E1",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1px solid #CBD5E1" }}>
                    <th style={{ padding: "5px 8px", textAlign: "left" }}>
                      {data.bilingualPlEn ? "Stawka / Rate" : "Stawka VAT"}
                    </th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      {data.bilingualPlEn ? "Netto / Net" : "Wartość netto"}
                    </th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      {data.bilingualPlEn ? "VAT / Tax" : "Kwota VAT"}
                    </th>
                    {summary.isForeignCurrencyVat && summary.nbpRate > 0 && (
                      <th style={{ padding: "5px 8px", textAlign: "right" }}>
                        {data.bilingualPlEn ? "VAT (PLN)" : "VAT w PLN"}
                      </th>
                    )}
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      {data.bilingualPlEn ? "Brutto / Gross" : "Wartość brutto"}
                    </th>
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
                          {row.vatPln !== null ? formatInvoiceMoney(row.vatPln, "zł") : "-"}
                        </td>
                      )}
                      <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 600 }}>
                        {formatInvoiceMoney(row.gross, data.currency)}
                      </td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: "#F8FAFC", fontWeight: 800 }}>
                    <td style={{ padding: "6px 8px" }}>
                      {data.bilingualPlEn ? "RAZEM / TOTAL" : "RAZEM"}
                    </td>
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
                          : "-"}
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
                {data.bilingualPlEn ? "Adnotacje prawne / Legal notes:" : "Adnotacje prawne:"}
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
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {summary.discountPct > 0 && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748B", marginBottom: "3px" }}>
                    <span>
                      {isMargin
                        ? data.bilingualPlEn
                          ? "Wartość brutto przed rabatem / Gross before discount:"
                          : "Wartość brutto przed rabatem:"
                        : data.bilingualPlEn
                          ? "Wartość netto przed rabatem / Net before discount:"
                          : "Wartość netto przed rabatem:"}
                    </span>
                    <span>{formatInvoiceMoney(summary.subtotalNet, data.currency)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#15803D", fontWeight: 600, marginBottom: "3px" }}>
                    <span>
                      {data.bilingualPlEn
                        ? `Udzielony rabat / Discount (${summary.discountPct}%):`
                        : `Udzielony opust / rabat (${summary.discountPct}%):`}
                    </span>
                    <span>-{formatInvoiceMoney(summary.discountNetAmount, data.currency)}</span>
                  </div>
                </>
              )}

              {!isMargin && (
                <>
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
                </>
              )}

              {data.paymentStatus === "Częściowo opłacono" && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginTop: "3px", color: "#15803D" }}>
                  <span>{data.bilingualPlEn ? "Zapłacono / Paid:" : "Zapłacono dotychczas:"}</span>
                  <strong>{formatInvoiceMoney(summary.paidAmount, data.currency)}</strong>
                </div>
              )}

              <div
                style={{
                  marginTop: isMargin && summary.discountPct === 0 && data.paymentStatus !== "Częściowo opłacono" ? "0px" : "9px",
                  paddingTop: isMargin && summary.discountPct === 0 && data.paymentStatus !== "Częściowo opłacono" ? "0px" : "9px",
                  borderTop: isMargin && summary.discountPct === 0 && data.paymentStatus !== "Częściowo opłacono" ? "none" : `1.5px solid ${style.accentColor}`,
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
                  {data.bilingualPlEn ? "Słownie / In words:" : "Słownie:"}{" "}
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
              <strong style={{ color: "#0F172A" }}>
                {data.bilingualPlEn ? "Uwagi / Notes: " : "Uwagi: "}
              </strong>
              {data.notes}
            </div>
          )}

          {/* KSeF 2.0 Verification QR Code (Kod I - ISO/IEC 18004) */}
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
                    <DocumentStampBlock
                      style={style}
                      companyName={data.sellerName}
                      address={data.sellerAddress}
                      nip={data.sellerNip}
                      phone={data.sellerPhone}
                    />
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
              {data.bilingualPlEn ? "Strona 1 z 1 / Page 1 of 1" : "Strona 1 z 1"}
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
