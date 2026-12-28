"use client";

import React, { forwardRef, memo, useMemo } from "react";
import { OfferData, OfferStyle } from "@/types/offer";
import { computeOfferSummary, formatOfferMoney } from "@/lib/offerMath";
import {
  A4_SHEET_HEIGHT_PX,
  A4_SHEET_WIDTH_PX,
  estimateOfferItemRowHeightPx,
  estimateWrappedLines,
  paginateA4Document,
  type PaginatedClosingBlock,
} from "@/lib/a4Pagination";
import {
  DocumentStampBlock,
  DocumentWatermarkOverlay,
} from "@/components/DocumentBrandingParts";

interface OfferPreviewA4Props {
  data: OfferData;
  style: OfferStyle;
}

type OfferClosingBlockId = "summary" | "notes" | "attachment" | "signatures";

export const OfferPreviewA4 = memo(
  forwardRef<HTMLDivElement, OfferPreviewA4Props>(function OfferPreviewA4(
    { data, style },
    ref
  ) {
    const isVatExempt = Boolean(data.vatExempt);
    const summary = useMemo(() => computeOfferSummary(data), [data]);
    const {
      calculatedItems,
      subtotalNet,
      discountPct,
      discountNetAmount,
      totalNet,
      totalVat,
      totalGross,
      vatBreakdown,
    } = summary;

    const showContactBar =
      style.showContactBar &&
      Boolean(data.contactAddress || data.companyNip || data.contactPhone || data.contactEmail);
    const showInfoCards = Boolean(style.showClientCard || style.showParamsCard);
    const showNotesBox =
      (style.showNotes && data.notesText.trim() !== "") || Boolean(data.nonBindingEstimate);
    const showAttachmentBox = Boolean(data.attachment3dDataUrl);
    const showSignaturesBox = Boolean(style.showSignatures);

    const pages = useMemo(() => {
      const footerPx = style.showFooter ? 46 : 16;
      const topAccentPx = 6;
      const verticalPadPage1 = 56;
      const verticalPadCont = 48;

      // Measure Page 1 top blocks conservatively so nothing ever overflows 1123px
      let page1TopPx = 92; // header row
      if (style.showCompanySubtitle && data.companySubtitle) page1TopPx += 16;
      if (style.showGuaranteeLine && data.guaranteeLine) page1TopPx += 16;
      if (showContactBar) page1TopPx += 50;
      if (showInfoCards) {
        const paramCount = style.showParamsCard ? data.params.length : 0;
        const extraParamPx = Math.max(0, paramCount - 4) * 18;
        page1TopPx += 148 + extraParamPx;
      }

      const tableHeaderPx =
        22 + (style.showTableTitle && data.tableTitle.trim() !== "" ? 24 : 0) + 36;
      const contHeaderPx = 50;

      const page1BodyHeightPx =
        A4_SHEET_HEIGHT_PX - topAccentPx - verticalPadPage1 - footerPx - page1TopPx;
      const continuationBodyHeightPx =
        A4_SHEET_HEIGHT_PX - topAccentPx - verticalPadCont - footerPx - contHeaderPx;

      const indexedItems = calculatedItems.map((item, idx) => ({
        item: { ...item, displayIndex: idx + 1 },
        heightPx: estimateOfferItemRowHeightPx({
          title: item.title || "Pozycja bez nazwy",
          description: item.description,
          hasQtySubline: item.qty !== 1 || (item.itemDiscountPercent ?? 0) > 0,
          isVatExempt,
        }),
      }));

      const closingBlocks: PaginatedClosingBlock<OfferClosingBlockId>[] = [];

      // Summary box height
      const vatLineCount = isVatExempt ? 0 : Object.keys(vatBreakdown).length;
      const summaryHeightPx =
        24 +
        78 +
        (discountPct > 0 ? 40 : 0) +
        (isVatExempt ? (data.vatExemptReason ? 36 : 28) : 44 + vatLineCount * 18);
      closingBlocks.push({ id: "summary", heightPx: summaryHeightPx });

      if (showNotesBox) {
        const notesLines =
          style.showNotes && data.notesText.trim() !== ""
            ? estimateWrappedLines(data.notesText, 92)
            : 0;
        const notesHeightPx =
          16 +
          26 +
          (data.notesTitle && notesLines > 0 ? 18 : 0) +
          notesLines * 16 +
          (data.nonBindingEstimate ? 34 : 0);
        closingBlocks.push({ id: "notes", heightPx: notesHeightPx });
      }

      if (showAttachmentBox) {
        closingBlocks.push({ id: "attachment", heightPx: 255 });
      }

      if (showSignaturesBox) {
        const hasStampOrSig = Boolean(style.signatureDataUrl || style.showStamp);
        closingBlocks.push({ id: "signatures", heightPx: hasStampOrSig ? 128 : 84 });
      }

      return paginateA4Document({
        mode: style.pageBreakMode ?? "single",
        page1BodyHeightPx,
        continuationBodyHeightPx,
        tableHeaderHeightPx: tableHeaderPx,
        continuationTableHeaderHeightPx: 42,
        items: indexedItems,
        closingBlocks,
      });
    }, [
      calculatedItems,
      data.companySubtitle,
      data.guaranteeLine,
      data.notesText,
      data.notesTitle,
      data.nonBindingEstimate,
      data.params.length,
      data.tableTitle,
      data.vatExemptReason,
      discountPct,
      isVatExempt,
      showAttachmentBox,
      showContactBar,
      showInfoCards,
      showNotesBox,
      showSignaturesBox,
      style.pageBreakMode,
      style.showCompanySubtitle,
      style.showFooter,
      style.showGuaranteeLine,
      style.showNotes,
      style.showParamsCard,
      style.showStamp,
      style.showTableTitle,
      style.signatureDataUrl,
      vatBreakdown,
    ]);

    const isMultiPage = pages.length > 1;
    const isSingleOverride = style.pageBreakMode === "single";

    const renderTableHead = () => (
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
    );

    const renderClosingBlock = (blockId: OfferClosingBlockId, attachmentMaxHeight: string) => {
      if (blockId === "summary") {
        return (
          <div
            key="summary"
            data-pdf-block="summary"
            style={{
              marginTop: "20px",
              border: `1.5px solid ${style.badgeBg}`,
              borderRadius: "6px",
              padding: "14px 18px",
              backgroundColor: "#FFFFFF",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "11.5px" }}>
              {discountPct > 0 && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", color: "#64748B" }}>
                    <span>
                      {isVatExempt ? "Wartość przed rabatem:" : "Wartość netto przed rabatem:"}
                    </span>
                    <span>{formatOfferMoney(subtotalNet, data.currency)}</span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      color: "#15803D",
                      fontWeight: 600,
                    }}
                  >
                    <span>Rabat ({discountPct}%):</span>
                    <span>-{formatOfferMoney(discountNetAmount, data.currency)}</span>
                  </div>
                </>
              )}
              {!isVatExempt && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#334155" }}>Łączna wartość netto:</span>
                    <strong style={{ color: "#0F172A" }}>
                      {formatOfferMoney(totalNet, data.currency)}
                    </strong>
                  </div>
                  {Object.entries(vatBreakdown).map(([rate, amount]) => (
                    <div
                      key={rate}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "10.5px",
                        color: "#64748B",
                      }}
                    >
                      <span>• Podatek VAT {rate}%:</span>
                      <span>{formatOfferMoney(amount, data.currency)}</span>
                    </div>
                  ))}
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#334155" }}>Suma podatku VAT:</span>
                    <strong style={{ color: "#0F172A" }}>
                      {formatOfferMoney(totalVat, data.currency)}
                    </strong>
                  </div>
                </>
              )}
            </div>

            <div
              style={{
                marginTop: isVatExempt && discountPct === 0 ? "0px" : "10px",
                paddingTop: isVatExempt && discountPct === 0 ? "0px" : "10px",
                borderTop:
                  isVatExempt && discountPct === 0 ? "none" : `1.5px solid ${style.accentColor}`,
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
        );
      }

      if (blockId === "notes") {
        return (
          <div
            key="notes"
            data-pdf-block="notes"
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
            {style.showNotes && data.notesText.trim() !== "" && (
              <>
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
                <div style={{ whiteSpace: "pre-line" }}>{data.notesText}</div>
              </>
            )}
            {data.nonBindingEstimate && (
              <div
                style={{
                  marginTop: style.showNotes && data.notesText.trim() !== "" ? "6px" : "0px",
                  paddingTop: style.showNotes && data.notesText.trim() !== "" ? "6px" : "0px",
                  borderTop:
                    style.showNotes && data.notesText.trim() !== ""
                      ? "1px dashed #CBD5E1"
                      : "none",
                  fontSize: "9.5px",
                  color: "#64748B",
                  fontStyle: "italic",
                }}
              >
                Informacja handlowa / kalkulacja wstępna (art. 71 KC) - niniejszy dokument nie
                stanowi oferty w rozumieniu art. 66 § 1 Kodeksu cywilnego.
              </div>
            )}
          </div>
        );
      }

      if (blockId === "attachment" && data.attachment3dDataUrl) {
        return (
          <div
            key="attachment"
            data-pdf-block="attachment"
            style={{
              marginTop: "16px",
              padding: "12px 14px",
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
                marginBottom: "8px",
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
                maxHeight: attachmentMaxHeight,
                objectFit: "contain",
                borderRadius: "4px",
                backgroundColor: "#FFFFFF",
                border: "1px solid #E2E8F0",
                display: "block",
              }}
            />
          </div>
        );
      }

      return null;
    };

    return (
      <div
        ref={ref}
        style={{
          width: `${A4_SHEET_WIDTH_PX}px`,
          display: "flex",
          flexDirection: "column",
          gap: isMultiPage ? "22px" : "0px",
          backgroundColor: "transparent",
        }}
      >
        {pages.map((page) => {
          const hasSignaturesOnPage = page.closingBlocks.includes("signatures");
          const nonSigBlocks = page.closingBlocks.filter((b) => b !== "signatures");
          const attachmentMaxHeight =
            !page.isFirstPage && page.items.length === 0 ? "340px" : "195px";

          return (
            <div
              key={page.pageNumber}
              data-a4-page="true"
              data-a4-native-footer={style.showFooter ? "true" : "false"}
              data-page-number={page.pageNumber}
              data-page-total={page.totalPages}
              style={{
                width: `${A4_SHEET_WIDTH_PX}px`,
                height: isSingleOverride ? undefined : `${A4_SHEET_HEIGHT_PX}px`,
                minHeight: `${A4_SHEET_HEIGHT_PX}px`,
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
                boxShadow: isMultiPage
                  ? "0 2px 6px rgba(32,37,43,0.08), 0 16px 34px -20px rgba(32,37,43,0.28)"
                  : undefined,
                border: isMultiPage ? "1px solid #E2E8F0" : undefined,
              }}
            >
              {/* Optional Watermark on every A4 sheet */}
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
                  padding: page.isFirstPage
                    ? "30px 44px 20px 44px"
                    : "24px 44px 20px 44px",
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  position: "relative",
                  zIndex: 2,
                }}
              >
                {page.isFirstPage ? (
                  <>
                    {/* Header Row (Page 1) */}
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
                      {/* Left: Optional Logo + Company Name */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "14px",
                          maxWidth: "62%",
                        }}
                      >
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
                              backgroundColor: style.logoDataUrl
                                ? "transparent"
                                : `${style.accentColor}18`,
                              border: style.logoDataUrl
                                ? "none"
                                : `1.5px solid ${style.accentColor}40`,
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
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            flexWrap: "wrap",
                            justifyContent: "flex-end",
                            marginBottom: "8px",
                          }}
                        >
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
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            Nr oferty: {data.docNumber}
                          </div>
                        )}
                        <div
                          style={{
                            fontSize: "10.5px",
                            color: "#64748B",
                            marginTop: "2px",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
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
                    {showContactBar && (
                      <div
                        style={{
                          marginTop: "12px",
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
                            Adres:{" "}
                            <strong style={{ color: "#0F172A" }}>{data.contactAddress}</strong>
                          </span>
                        )}
                        {data.contactPhone && (
                          <span>
                            Tel.: <strong style={{ color: "#0F172A" }}>{data.contactPhone}</strong>
                          </span>
                        )}
                        {data.contactEmail && (
                          <span>
                            E-mail:{" "}
                            <strong style={{ color: "#0F172A" }}>{data.contactEmail}</strong>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Two Info Cards */}
                    {showInfoCards && (
                      <div
                        style={{
                          marginTop: "16px",
                          display: "grid",
                          gridTemplateColumns: style.showClientCard ? "1fr 1fr" : "1fr",
                          gap: "16px",
                        }}
                      >
                        {style.showClientCard && !style.showParamsCard && (
                          <div
                            style={{
                              border: "1px solid #E2E8F0",
                              borderLeft: `3px solid ${style.accentColor}`,
                              borderRadius: "8px",
                              padding: "13px 16px",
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
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "5px",
                                fontSize: "11px",
                              }}
                            >
                              {data.companyNip && data.companyNip.trim() !== "" && (
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: "8px",
                                  }}
                                >
                                  <span style={{ color: "#64748B" }}>NIP:</span>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "#0F172A",
                                      textAlign: "right",
                                    }}
                                  >
                                    {data.companyNip}
                                  </span>
                                </div>
                              )}
                              {data.contactAddress && (
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: "8px",
                                  }}
                                >
                                  <span style={{ color: "#64748B" }}>Adres:</span>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "#0F172A",
                                      textAlign: "right",
                                    }}
                                  >
                                    {data.contactAddress}
                                  </span>
                                </div>
                              )}
                              {data.contactPhone && (
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: "8px",
                                  }}
                                >
                                  <span style={{ color: "#64748B" }}>Telefon:</span>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "#0F172A",
                                      textAlign: "right",
                                    }}
                                  >
                                    {data.contactPhone}
                                  </span>
                                </div>
                              )}
                              {data.contactEmail && (
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: "8px",
                                  }}
                                >
                                  <span style={{ color: "#64748B" }}>E-mail:</span>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "#0F172A",
                                      textAlign: "right",
                                    }}
                                  >
                                    {data.contactEmail}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {style.showClientCard && (
                          <div
                            style={{
                              border: "1px solid #E2E8F0",
                              borderLeft: `3px solid ${
                                style.showParamsCard ? style.accentColor : "#94A3B8"
                              }`,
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
                              {data.clientName || "-"}
                            </div>
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "4px",
                                fontSize: "11px",
                              }}
                            >
                              {data.clientNip && data.clientNip.trim() !== "" && (
                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                  <span style={{ color: "#64748B" }}>NIP klienta:</span>
                                  <strong style={{ color: "#0F172A" }}>{data.clientNip}</strong>
                                </div>
                              )}
                              <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span style={{ color: "#64748B" }}>Telefon kontaktowy:</span>
                                <strong style={{ color: "#0F172A" }}>
                                  {data.clientPhone || "-"}
                                </strong>
                              </div>
                              <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span style={{ color: "#64748B" }}>Adres e-mail:</span>
                                <strong style={{ color: "#0F172A" }}>
                                  {data.clientEmail || "-"}
                                </strong>
                              </div>
                              <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span style={{ color: "#64748B" }}>Lokalizacja:</span>
                                <strong style={{ color: "#0F172A" }}>
                                  {data.clientLocation || "-"}
                                </strong>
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
                              {data.paramsHighlight || "-"}
                            </div>
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "4px",
                                fontSize: "11px",
                              }}
                            >
                              {data.params.map((p) => (
                                <div
                                  key={p.id}
                                  style={{ display: "flex", justifyContent: "space-between" }}
                                >
                                  <span style={{ color: "#64748B" }}>{p.label}:</span>
                                  <strong style={{ color: "#0F172A" }}>{p.value}</strong>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  /* Compact Continuation Header (Page 2, 3, 4...) */
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      paddingBottom: "12px",
                      marginBottom: "14px",
                      borderBottom: "1px solid #E2E8F0",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      {style.showLogo && style.logoDataUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={style.logoDataUrl}
                          alt="Logo"
                          style={{ width: "26px", height: "26px", objectFit: "contain" }}
                        />
                      )}
                      <div>
                        <span style={{ fontSize: "13px", fontWeight: 800, color: "#0F172A" }}>
                          {data.companyName || "Oferta"}
                        </span>
                        {data.clientName && data.clientName !== "-" && (
                          <span style={{ fontSize: "11px", color: "#64748B", marginLeft: "8px" }}>
                            · {data.clientName}
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", fontSize: "10.5px", color: "#475569" }}>
                      <strong style={{ color: style.accentColor }}>
                        {data.docNumber ? `Nr oferty: ${data.docNumber}` : data.docBadge || "Oferta"}
                      </strong>
                      <span style={{ marginLeft: "8px", color: "#64748B" }}>
                        (ciąg dalszy - str. {page.pageNumber} z {page.totalPages})
                      </span>
                    </div>
                  </div>
                )}

                {/* Items Table (Page 1 or any continuation page containing items) */}
                {(page.items.length > 0 || (page.isFirstPage && calculatedItems.length === 0)) && (
                  <div style={{ marginTop: page.isFirstPage ? "20px" : "4px" }}>
                    {page.isFirstPage &&
                      style.showTableTitle &&
                      data.tableTitle.trim() !== "" && (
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

                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: "11px",
                        border: "1px solid #CBD5E1",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {page.showTableHeader && renderTableHead()}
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
                              Brak pozycji w ofercie - dodaj co najmniej jedną pozycję w edytorze.
                            </td>
                          </tr>
                        ) : (
                          page.items.map((item) => (
                            <tr
                              key={item.id}
                              style={{
                                borderBottom: "1px solid #E2E8F0",
                                backgroundColor:
                                  item.displayIndex % 2 === 0 ? "#FCFDFE" : "#FFFFFF",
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
                                {item.displayIndex}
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
                                    {item.qty} {item.unit || "szt."} ×{" "}
                                    {formatOfferMoney(item.unitNet, data.currency)}
                                    {!isVatExempt && " netto"}
                                    {(item.itemDiscountPercent ?? 0) > 0 && (
                                      <span
                                        style={{
                                          color: "#15803D",
                                          marginLeft: "6px",
                                          fontWeight: 700,
                                        }}
                                      >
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
                )}

                {/* Atomic Closing Blocks Assigned to This Page */}
                {nonSigBlocks.map((bId) => renderClosingBlock(bId, attachmentMaxHeight))}

                {/* Spacer to anchor signatures neatly at bottom */}
                <div style={{ flex: 1, minHeight: "16px" }} />

                {/* Optional Signatures on their designated page */}
                {hasSignaturesOnPage && style.showSignatures && (
                  <div
                    data-pdf-block="signatures"
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "80px",
                      paddingTop: "20px",
                      paddingBottom: "8px",
                    }}
                  >
                    <div
                      style={{
                        textAlign: "center",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "flex-end",
                      }}
                    >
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
                            companyName={data.companyName}
                            address={data.contactAddress}
                            nip={data.companyNip}
                            phone={data.contactPhone}
                          />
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
                      <div
                        style={{
                          borderTop: "1px solid #94A3B8",
                          paddingTop: "6px",
                          fontSize: "10.5px",
                          fontWeight: 600,
                          color: "#475569",
                        }}
                      >
                        {data.issuerSignatureLabel || "Podpis i pieczęć wystawcy"}
                      </div>
                    </div>
                    <div
                      style={{
                        textAlign: "center",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "flex-end",
                      }}
                    >
                      <div
                        style={{
                          borderTop: "1px solid #94A3B8",
                          paddingTop: "6px",
                          fontSize: "10.5px",
                          fontWeight: 600,
                          color: "#475569",
                        }}
                      >
                        {data.clientSignatureLabel || "Akceptacja oferty przez Klienta"}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Footer with real Page X of Y numbering */}
              {style.showFooter && (
                <div
                  style={{
                    padding: "10px 44px 14px 44px",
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
                    Strona {page.pageNumber} z {page.totalPages}
                    {style.showFooterEmail && data.contactEmail
                      ? ` · ${data.contactEmail}`
                      : ""}
                    {style.showPoweredBy ? " · CalcuPDF.com" : ""}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  })
);
