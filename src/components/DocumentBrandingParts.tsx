"use client";

import React from "react";
import { OfferStyle } from "@/types/offer";

interface WatermarkProps {
  style: OfferStyle;
}

/**
 * Shared A4 watermark overlay (text or uploaded image) used by both
 * InvoicePreviewA4 and OfferPreviewA4 to prevent rendering drift.
 */
export function DocumentWatermarkOverlay({ style }: WatermarkProps) {
  if (
    !style.showWatermark ||
    !((style.watermarkMode === "text" && style.watermarkText.trim() !== "") ||
      (style.watermarkMode === "image" && style.watermarkImageDataUrl))
  ) {
    return null;
  }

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
  const rotImg = isCustom ? (style.watermarkRotate ?? 0) : pos === "center" ? -24 : 0;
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
}

interface StampBlockProps {
  style: OfferStyle;
  companyName: string;
  address: string;
  nip?: string;
  phone?: string;
}

/**
 * Shared company stamp block (uploaded PNG stamp or typographic rubber stamp)
 * used by both InvoicePreviewA4 and OfferPreviewA4.
 * Always prioritizes actual document NIP over template fallback stampNip.
 */
export function DocumentStampBlock({
  style,
  companyName,
  address,
  nip,
  phone,
}: StampBlockProps) {
  if (!style.showStamp) return null;

  if (style.stampImageDataUrl) {
    return (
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
    );
  }

  const sColor = style.stampColor || "#1E3A8A";
  const sShape = style.stampShape || "classic";
  const l1 = style.stampLine1?.trim() || companyName;
  const l2 = style.stampLine2?.trim() || (style.stampMode === "advisor" ? "" : address);
  const cleanNip = nip?.trim();
  const l3 =
    style.stampLine3?.trim() ||
    (cleanNip ? `NIP: ${cleanNip}` : style.stampNip);
  const l4 =
    style.stampLine4?.trim() ||
    (style.stampMode === "advisor" ? "" : phone ? `Tel.: ${phone}` : "");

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
      <div style={{ fontWeight: 800, fontSize: "8.5px", letterSpacing: "0.02em" }}>
        {l1}
      </div>
      {l2 && <div>{l2}</div>}
      {l3 && <div style={{ fontWeight: 700 }}>{l3}</div>}
      {l4 && <div>{l4}</div>}
    </div>
  );
}
