"use client";

import React from "react";
import { formatPln } from "@/lib/norvil/norvilEngine";
import type {
  PipelineConfiguratorSchema,
  PipelineEstimateResult,
} from "@/lib/pipelineConfigurator";
import {
  DEFAULT_OFFER_DESIGN,
  type ConfiguratorOfferDesign,
} from "@/lib/offerDesignConfig";

interface PipelineOfferDocumentProps {
  schema: PipelineConfiguratorSchema;
  estimate: PipelineEstimateResult;
  quoteNumber: string;
  quoteDate: string;
  pricingView: "pelny" | "tylko_suma";
  designOverride?: ConfiguratorOfferDesign;
}

export const PipelineOfferDocument = React.forwardRef<HTMLDivElement, PipelineOfferDocumentProps>(
  function PipelineOfferDocument(
    { schema, estimate, quoteNumber, quoteDate, pricingView, designOverride },
    ref
  ) {
    const { branding } = schema;
    const d: ConfiguratorOfferDesign = designOverride || schema.design || {
      ...DEFAULT_OFFER_DESIGN,
      accentColor: branding.accentColor || "#E98636",
      documentBadge: "OFERTA HANDLOWA",
    };

    const primary = d.primaryColor || "#20252B";
    const accent = d.accentColor || branding.accentColor || "#E98636";
    const isModernDark = d.templateStyle === "modern_dark";
    const isMinimal = d.templateStyle === "minimal_scandi";
    const isArch = d.templateStyle === "architect_grid";
    const isCompact = d.density === "compact";
    const isTotalOnly = pricingView === "tylko_suma";

    const fontCls =
      d.fontStyle === "serif"
        ? "font-serif"
        : d.fontStyle === "mono_tech"
          ? "font-mono"
          : "font-sans";
    const cellPad = isCompact ? "py-1.5 px-2" : "py-2 px-2.5";

    return (
      <div
        ref={ref}
        data-testid="pipeline-a4-offer"
        className={`relative w-[794px] bg-white text-[#1E2329] shadow-sm border border-[#E5E0D8] overflow-hidden ${fontCls}`}
        style={{ padding: isModernDark ? "0 0 28px 0" : isCompact ? "24px 30px" : "34px 38px 30px 38px" }}
      >
        {d.showWatermark && (d.watermarkText || branding.brandName) && (
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <span
              className="text-[88px] font-black uppercase tracking-[0.2em] -rotate-[28deg]"
              style={{ color: primary, opacity: 0.045 }}
            >
              {d.watermarkText || branding.brandName}
            </span>
          </div>
        )}

        {/* HEADER */}
        <div
          className={`relative z-10 flex items-start justify-between gap-6 ${
            isModernDark
              ? "px-[38px] py-[26px] text-white"
              : isMinimal
                ? "border-b border-[#E5E0D8] pb-4"
                : isArch
                  ? "border-2 border-[#20252B] p-4"
                  : "border-b-2 pb-4"
          }`}
          style={
            isModernDark
              ? { backgroundColor: primary }
              : !isMinimal && !isArch
                ? { borderColor: primary }
                : undefined
          }
        >
          <div className="flex items-center gap-3.5">
            {d.showLogo &&
              (branding.logoDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={branding.logoDataUrl}
                  alt={branding.brandName}
                  className={`h-14 w-auto object-contain ${
                    isModernDark ? "rounded-lg bg-white p-1" : ""
                  }`}
                />
              ) : (
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl text-lg font-black"
                  style={{
                    backgroundColor: isModernDark ? accent : primary,
                    color: isModernDark ? primary : "#FFFFFF",
                  }}
                >
                  {branding.brandName.slice(0, 1).toUpperCase() || "O"}
                </div>
              ))}
            <div>
              <div
                className="text-[17px] font-black tracking-tight"
                style={{ color: isModernDark ? "#FFFFFF" : primary }}
              >
                {branding.brandName}
              </div>
              {branding.tagline && (
                <div className="text-[11px] font-bold" style={{ color: accent }}>
                  {branding.tagline}
                </div>
              )}
              <div
                className="mt-1 text-[10px]"
                style={{ color: isModernDark ? "#CBD5E1" : "#5A626C" }}
              >
                {[branding.address, branding.phone, branding.email].filter(Boolean).join(" · ")}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div
              className="inline-block rounded-md px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider"
              style={{
                backgroundColor: isModernDark ? accent : isMinimal ? "#FAF8F4" : primary,
                color: isModernDark ? primary : isMinimal ? accent : "#F5D6B8",
                border: isMinimal ? `1px solid ${accent}40` : undefined,
              }}
            >
              {d.documentBadge || "OFERTA HANDLOWA"}
            </div>
            <div
              className="mt-1.5 text-[15px] font-extrabold tabular-nums"
              style={{ color: isModernDark ? "#FFFFFF" : primary }}
            >
              Nr {quoteNumber}
            </div>
            <div
              className="mt-0.5 text-[10.5px] tabular-nums"
              style={{ color: isModernDark ? "#CBD5E1" : "#5A626C" }}
            >
              Data: {quoteDate} · Waznosc do: {estimate.expiryDate}
            </div>
          </div>
        </div>

        {/* BODY */}
        <div className={`relative z-10 ${isModernDark ? "px-[38px]" : ""}`}>
          {/* CLIENT & SUMMARY STRIP */}
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div
              className={`px-4 py-3 ${
                isArch
                  ? "border border-[#20252B] bg-white"
                  : isMinimal
                    ? "rounded-xl border border-[#ECE7DF] bg-white"
                    : "rounded-xl border border-[#E5E0D8] bg-[#FAF8F4]"
              }`}
            >
              <div
                className="text-[9.5px] font-extrabold uppercase tracking-wider"
                style={{ color: accent }}
              >
                Dla Klienta / Inwestora
              </div>
              <div className="mt-1 text-[13px] font-extrabold" style={{ color: primary }}>
                {estimate.boundClient.clientName || "Klient Indywidualny"}
              </div>
              <div className="mt-1 space-y-0.5 text-[10.5px] text-[#4E5866]">
                {estimate.boundClient.clientPhone && <div>Tel.: {estimate.boundClient.clientPhone}</div>}
                {estimate.boundClient.clientEmail && <div>E-mail: {estimate.boundClient.clientEmail}</div>}
                {estimate.boundClient.clientLocation && (
                  <div>Lokalizacja: {estimate.boundClient.clientLocation}</div>
                )}
              </div>
            </div>

            <div
              className={`px-4 py-3 flex flex-col justify-between ${
                isArch
                  ? "border border-[#20252B] bg-[#FAF8F4]"
                  : isMinimal
                    ? "rounded-xl border border-[#ECE7DF] bg-white"
                    : "rounded-xl border border-[#E5E0D8] bg-[#FAF8F4]"
              }`}
            >
              <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#1F4E4A]">
                Podsumowanie dokumentu
              </div>
              <div className="mt-1 space-y-1 text-[10.5px]">
                <div className="flex justify-between">
                  <span className="text-[#5A626C]">Liczba pozycji:</span>
                  <span className="font-bold tabular-nums" style={{ color: primary }}>
                    {estimate.items.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A626C]">Waznosc oferty:</span>
                  <span className="font-bold tabular-nums" style={{ color: primary }}>
                    {estimate.expiryDate}
                  </span>
                </div>
                {d.showWarranty && branding.warrantyText && (
                  <div className="pt-1 text-[10px] font-bold text-[#1F4E4A]">
                    {branding.warrantyText}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SPECIFICATION TABLE */}
          <div className="mt-5">
            <h2
              className="mb-2 text-[12px] font-extrabold uppercase tracking-wider"
              style={{ color: primary }}
            >
              Specyfikacja wybranych pozycji
            </h2>
            <table
              className={`w-full border-collapse text-left text-[10.5px] ${
                isArch ? "border border-[#20252B]" : ""
              }`}
            >
              <thead>
                <tr
                  style={
                    isMinimal
                      ? { borderBottom: `2px solid ${primary}`, color: primary }
                      : { backgroundColor: primary, color: "#FFFFFF" }
                  }
                >
                  <th className={`${cellPad} font-bold ${!isMinimal && !isArch ? "rounded-tl-lg" : ""} w-7`}>
                    Lp.
                  </th>
                  <th className={`${cellPad} font-bold`}>Zakres / Element</th>
                  {!isTotalOnly ? (
                    <>
                      <th className={`${cellPad} font-bold text-right w-24`}>Netto</th>
                      <th className={`${cellPad} font-bold text-center w-14`}>VAT</th>
                      <th
                        className={`${cellPad} font-bold text-right ${
                          !isMinimal && !isArch ? "rounded-tr-lg" : ""
                        } w-24`}
                      >
                        Brutto
                      </th>
                    </>
                  ) : (
                    <th
                      className={`${cellPad} font-bold text-right ${
                        !isMinimal && !isArch ? "rounded-tr-lg" : ""
                      } w-28`}
                    >
                      Status
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className={`divide-y ${isArch ? "divide-[#20252B]/25" : "divide-[#ECE7DF]"}`}>
                {estimate.items.map((item, idx) => {
                  const isDiscount = item.netPrice < 0;
                  return (
                    <tr
                      key={item.id}
                      className={
                        isDiscount
                          ? "bg-[#FDF3E8]/70"
                          : !isMinimal && idx % 2 === 1
                            ? "bg-[#FAF8F4]/60"
                            : "bg-white"
                      }
                    >
                      <td className={`${cellPad} align-top font-semibold text-[#5A626C] tabular-nums`}>
                        {idx + 1}.
                      </td>
                      <td className={`${cellPad} align-top`}>
                        <div className="font-bold" style={{ color: isDiscount ? accent : primary }}>
                          {item.label}
                        </div>
                        {item.details && (
                          <div className="mt-0.5 text-[9.5px] text-[#5A626C]">{item.details}</div>
                        )}
                        {d.showCalcDetails && item.calculationDetails && !isTotalOnly && (
                          <div className="mt-0.5 text-[9px] text-[#7A838E]">
                            {item.calculationDetails}
                          </div>
                        )}
                      </td>
                      {!isTotalOnly ? (
                        <>
                          <td className={`${cellPad} align-top text-right font-semibold tabular-nums whitespace-nowrap`}>
                            {formatPln(item.netPrice)}
                          </td>
                          <td className={`${cellPad} align-top text-center text-[#5A626C] tabular-nums`}>
                            {Math.round(item.vatRate * 100)}%
                          </td>
                          <td
                            className={`${cellPad} align-top text-right font-bold tabular-nums whitespace-nowrap`}
                            style={{ color: isDiscount ? accent : primary }}
                          >
                            {formatPln(item.grossPrice)}
                          </td>
                        </>
                      ) : (
                        <td className={`${cellPad} align-top text-right font-semibold text-[#1F4E4A]`}>
                          W pakiecie
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* TOTALS */}
          <div className="mt-5 grid grid-cols-12 gap-4 items-stretch">
            <div
              className={`col-span-7 p-3.5 flex flex-col justify-between ${
                isArch
                  ? "border border-[#20252B] bg-white"
                  : isMinimal
                    ? "rounded-xl border border-[#ECE7DF] bg-white"
                    : "rounded-xl border border-[#E5E0D8] bg-[#FAF8F4]"
              }`}
            >
              {d.showAmountInWords && (
                <div>
                  <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#5A626C]">
                    Razem brutto slownie
                  </div>
                  <div className="mt-1 text-[11px] font-bold leading-snug" style={{ color: primary }}>
                    {estimate.grossInWords}
                  </div>
                </div>
              )}
              {estimate.appliedDiscountPercent > 0 && (
                <div className="mt-2 rounded-lg border border-[#E98636]/35 bg-[#FDF3E8] px-2.5 py-1.5 text-[10px] text-[#8E3F0A]">
                  Zastosowano rabat handlowy: <strong>-{estimate.appliedDiscountPercent}%</strong> (
                  {formatPln(Math.abs(estimate.discountGross))} brutto)
                </div>
              )}
            </div>

            <div
              className={`col-span-5 p-4 flex flex-col justify-between ${
                isMinimal ? "rounded-xl border-2 bg-white" : isArch ? "border-2 text-white" : "rounded-xl text-white"
              }`}
              style={
                isMinimal
                  ? { borderColor: primary, color: primary }
                  : { backgroundColor: primary, borderColor: primary }
              }
            >
              <div
                className="space-y-1 text-[10.5px]"
                style={{ color: isMinimal ? "#4E5866" : "#D2D6DC" }}
              >
                <div className="flex justify-between tabular-nums">
                  <span>Razem Netto:</span>
                  <span className="font-bold" style={{ color: isMinimal ? primary : "#FFFFFF" }}>
                    {formatPln(estimate.totalNet)}
                  </span>
                </div>
                {estimate.vatAmount8 !== 0 && (
                  <div className="flex justify-between tabular-nums">
                    <span>VAT 8%:</span>
                    <span>{formatPln(estimate.vatAmount8)}</span>
                  </div>
                )}
                {estimate.vatAmount23 !== 0 && (
                  <div className="flex justify-between tabular-nums">
                    <span>VAT 23%:</span>
                    <span>{formatPln(estimate.vatAmount23)}</span>
                  </div>
                )}
                <div className="flex justify-between tabular-nums">
                  <span>Razem VAT:</span>
                  <span>{formatPln(estimate.totalVat)}</span>
                </div>
              </div>
              <div
                className="mt-3 pt-2.5 flex items-baseline justify-between border-t"
                style={{ borderColor: isMinimal ? "#ECE7DF" : "rgba(255,255,255,0.16)" }}
              >
                <span
                  className="text-[11px] font-extrabold uppercase tracking-wider"
                  style={{ color: isMinimal ? primary : "#F5D6B8" }}
                >
                  Razem Brutto
                </span>
                <span className="text-[18px] font-black tabular-nums" style={{ color: accent }}>
                  {formatPln(estimate.totalGross)}
                </span>
              </div>
            </div>
          </div>

          {/* NOTES */}
          {estimate.boundClient.notes && (
            <div className="mt-4 rounded-xl border border-[#E5E0D8] bg-white p-3.5 text-[10px] text-[#4E5866]">
              <div className="font-extrabold uppercase tracking-wider text-[9.5px] mb-1" style={{ color: primary }}>
                Uwagi i ustalenia
              </div>
              <p className="whitespace-pre-line leading-relaxed">{estimate.boundClient.notes}</p>
            </div>
          )}

          {/* FOOTER */}
          <div className="mt-6 grid grid-cols-2 gap-8 border-t border-[#E5E0D8] pt-4 text-[9.5px] text-[#5A626C]">
            <div>
              <div className="font-bold" style={{ color: primary }}>
                {branding.brandName}
              </div>
              <div>{[branding.address, branding.phone, branding.email].filter(Boolean).join(" · ")}</div>
              {branding.footerDisclaimer && (
                <div className="mt-1 text-[8.5px] text-[#7A838E]">{branding.footerDisclaimer}</div>
              )}
            </div>
            {d.showSignature && (
              <div className="flex flex-col justify-end text-right">
                <div className="ml-auto w-48 border-b border-dashed border-[#B7AFA2] pb-5 text-center text-[9px] text-[#7A838E]">
                  {d.signatureLabel || "Podpis doradcy handlowego"}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);
