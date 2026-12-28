"use client";

import React from "react";
import {
  computeOfferExpiryDate,
  formatPln,
  kwotaSlowniePl,
} from "@/lib/norvil/norvilEngine";
import type {
  NorvilCompanyData,
  NorvilConfigurationState,
  NorvilCostCalculationResult,
} from "@/lib/norvil/norvilTypes";
import {
  DEFAULT_OFFER_DESIGN,
  type ConfiguratorOfferDesign,
} from "@/lib/offerDesignConfig";

interface NorvilOfferDocumentProps {
  config: NorvilConfigurationState;
  result: NorvilCostCalculationResult;
  companyData: NorvilCompanyData;
  logoDataUrl: string;
  design?: ConfiguratorOfferDesign;
}

export const NorvilOfferDocument = React.forwardRef<HTMLDivElement, NorvilOfferDocumentProps>(
  function NorvilOfferDocument({ config, result, companyData, logoDataUrl, design }, ref) {
    const d = design || DEFAULT_OFFER_DESIGN;
    const primary = d.primaryColor || "#20252B";
    const accent = d.accentColor || "#E98636";
    const isModernDark = d.templateStyle === "modern_dark";
    const isMinimal = d.templateStyle === "minimal_scandi";
    const isArch = d.templateStyle === "architect_grid";
    const isCompact = d.density === "compact";

    const fontCls =
      d.fontStyle === "serif"
        ? "font-serif"
        : d.fontStyle === "mono_tech"
          ? "font-mono"
          : "font-sans";

    const expiryDate = computeOfferExpiryDate(config.quoteDate, config.offerValidityDays);
    const hiddenPriceSet = new Set(config.hiddenItemPriceIds || []);
    const isTotalOnly = config.pdfPricingMode === "tylko_suma";

    const standardLabel =
      config.constructionStandard === "deweloperski"
        ? "Deweloperski"
        : "Pod Klucz (NORVIL)";
    const insulationLabel =
      config.insulationType === "rekreacyjny" ? "Rekreacyjny" : "Caloroczny WT2021";
    const storeyLabel =
      config.storeyType === "poddasze"
        ? "Poddasze uzytkowe"
        : config.storeyType === "pietro"
          ? "Pietro"
          : "Parter";

    const cellPad = isCompact ? "py-1.5 px-2" : "py-2 px-2.5";

    return (
      <div
        ref={ref}
        data-testid="norvil-a4-offer"
        className={`relative w-[794px] bg-white text-[#1E2329] shadow-sm border border-[#E5E0D8] overflow-hidden ${fontCls}`}
        style={{ padding: isModernDark ? "0 0 28px 0" : isCompact ? "24px 30px" : "34px 38px 30px 38px" }}
      >
        {/* OPTIONAL DIAGONAL WATERMARK */}
        {d.showWatermark && (d.watermarkText || companyData.brandName) && (
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <span
              className="text-[88px] font-black uppercase tracking-[0.2em] -rotate-[28deg]"
              style={{ color: primary, opacity: 0.045 }}
            >
              {d.watermarkText || companyData.brandName}
            </span>
          </div>
        )}

        {/* TOP HEADER */}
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
              (logoDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={logoDataUrl}
                  alt="NORVIL"
                  className={`h-14 w-auto object-contain ${
                    isModernDark ? "rounded-lg bg-white p-1" : ""
                  }`}
                />
              ) : (
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-xl text-lg font-black"
                  style={{
                    backgroundColor: isModernDark ? accent : primary,
                    color: isModernDark ? primary : accent,
                  }}
                >
                  N
                </div>
              ))}
            <div>
              <div
                className="text-[17px] font-black tracking-tight"
                style={{ color: isModernDark ? "#FFFFFF" : primary }}
              >
                {companyData.brandName}
              </div>
              <div className="text-[11px] font-bold" style={{ color: accent }}>
                {companyData.tagline}
              </div>
              <div
                className="mt-1 text-[10px]"
                style={{ color: isModernDark ? "#CBD5E1" : "#5A626C" }}
              >
                {companyData.showroomAddress} · {companyData.phone1} / {companyData.phone2}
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
              {d.documentBadge || "KOSZTORYS INWESTORSKI"}
            </div>
            <div
              className="mt-1.5 text-[15px] font-extrabold tabular-nums"
              style={{ color: isModernDark ? "#FFFFFF" : primary }}
            >
              Nr {config.quoteNumber || "NOR-2026-001"}
            </div>
            <div
              className="mt-0.5 text-[10.5px] tabular-nums"
              style={{ color: isModernDark ? "#CBD5E1" : "#5A626C" }}
            >
              Data: {config.quoteDate} · Waznosc do: {expiryDate}
            </div>
          </div>
        </div>

        {/* BODY WRAPPER */}
        <div className={`relative z-10 ${isModernDark ? "px-[38px]" : ""}`}>
          {/* INVESTOR & SPECS GRID */}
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
                Dane Inwestora
              </div>
              <div className="mt-1 text-[13px] font-extrabold" style={{ color: primary }}>
                {config.clientName.trim() || "Klient Indywidualny"}
              </div>
              <div className="mt-1 space-y-0.5 text-[10.5px] text-[#4E5866]">
                {config.clientPhone.trim() && <div>Tel.: {config.clientPhone.trim()}</div>}
                {config.clientEmail.trim() && <div>E-mail: {config.clientEmail.trim()}</div>}
                {config.clientLocation.trim() && (
                  <div>Lokalizacja: {config.clientLocation.trim()}</div>
                )}
                {!config.clientPhone.trim() &&
                  !config.clientEmail.trim() &&
                  !config.clientLocation.trim() && (
                    <div>Przygotowano w systemie konfiguracji NORVIL</div>
                  )}
              </div>
            </div>

            <div
              className={`px-4 py-3 ${
                isArch
                  ? "border border-[#20252B] bg-[#FAF8F4]"
                  : isMinimal
                    ? "rounded-xl border border-[#ECE7DF] bg-white"
                    : "rounded-xl border border-[#E5E0D8] bg-[#FAF8F4]"
              }`}
            >
              <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#1F4E4A]">
                Parametry Budynku
              </div>
              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px]">
                <div className="text-[#5A626C]">Powierzchnia:</div>
                <div className="font-bold text-right tabular-nums" style={{ color: primary }}>
                  {config.houseArea} m2
                </div>
                <div className="text-[#5A626C]">Standard:</div>
                <div className="font-bold text-right" style={{ color: primary }}>
                  {standardLabel}
                </div>
                <div className="text-[#5A626C]">Izolacja:</div>
                <div className="font-bold text-right" style={{ color: primary }}>
                  {insulationLabel}
                </div>
                <div className="text-[#5A626C]">Kondygnacje:</div>
                <div className="font-bold text-right" style={{ color: primary }}>
                  {storeyLabel}
                </div>
              </div>
            </div>
          </div>

          {/* OPTIONAL UPLOADED SKETCH */}
          {config.uploadedSketchUrl && (
            <div className="mt-4 rounded-xl border border-[#E5E0D8] bg-white p-3">
              <div className="mb-1.5 text-[9.5px] font-extrabold uppercase tracking-wider text-[#5A626C]">
                Zalaczony szkic / rzut koncepcji
                {config.uploadedSketchName ? ` - ${config.uploadedSketchName}` : ""}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={config.uploadedSketchUrl}
                alt="Szkic projektu"
                className="mx-auto max-h-[180px] w-auto object-contain rounded-lg"
              />
            </div>
          )}

          {/* COST SPECIFICATION TABLE */}
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <h2
                className="text-[12px] font-extrabold uppercase tracking-wider"
                style={{ color: primary }}
              >
                Specyfikacja zakresu i wycena
              </h2>
              {d.showWarranty && (
                <span className="text-[10px] font-semibold text-[#1F4E4A]">
                  {companyData.warrantyText}
                </span>
              )}
            </div>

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
                  <th className={`${cellPad} font-bold`}>Pozycja / Zakres prac</th>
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
                {result.items.map((item, idx) => {
                  const isDiscount = item.netPrice < 0;
                  const priceHidden = hiddenPriceSet.has(item.id);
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
                        <div
                          className="font-bold"
                          style={{ color: isDiscount ? accent : primary }}
                        >
                          {item.label}
                        </div>
                        {item.details && (
                          <div className="mt-0.5 text-[9.5px] text-[#5A626C] leading-snug">
                            {item.details}
                          </div>
                        )}
                        {d.showCalcDetails && item.calculationDetails && !priceHidden && (
                          <div className="mt-0.5 text-[9px] font-medium text-[#7A838E]">
                            {item.calculationDetails}
                          </div>
                        )}
                      </td>
                      {!isTotalOnly ? (
                        <>
                          <td className={`${cellPad} align-top text-right font-semibold tabular-nums whitespace-nowrap`}>
                            {priceHidden ? "W cenie" : formatPln(item.netPrice)}
                          </td>
                          <td className={`${cellPad} align-top text-center text-[#5A626C] tabular-nums`}>
                            {Math.round(item.vatRate * 100)}%
                          </td>
                          <td
                            className={`${cellPad} align-top text-right font-bold tabular-nums whitespace-nowrap`}
                            style={{ color: isDiscount ? accent : primary }}
                          >
                            {priceHidden ? "W cenie" : formatPln(item.grossPrice)}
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

          {/* FINANCIAL SUMMARY */}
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
              <div>
                {d.showAmountInWords && (
                  <>
                    <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#5A626C]">
                      Kwota brutto slownie
                    </div>
                    <div className="mt-1 text-[11px] font-bold leading-snug" style={{ color: primary }}>
                      {kwotaSlowniePl(result.totalGross)}
                    </div>
                  </>
                )}
                {config.houseArea > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-3 text-[10px] text-[#4E5866] tabular-nums">
                    <span>
                      Cena za m2 netto:{" "}
                      <strong style={{ color: primary }}>{formatPln(result.pricePerM2Net)}</strong>
                    </span>
                    <span>
                      Cena za m2 brutto:{" "}
                      <strong style={{ color: primary }}>{formatPln(result.pricePerM2Gross)}</strong>
                    </span>
                  </div>
                )}
              </div>

              {result.hasDiscount && (
                <div className="mt-2.5 rounded-lg border border-[#E98636]/35 bg-[#FDF3E8] px-2.5 py-1.5 text-[10px] text-[#8E3F0A]">
                  Uwzgledniono rabaty lacznie:{" "}
                  <strong className="tabular-nums">
                    {formatPln(Math.abs(result.totalDiscountGross))} brutto (-{result.discountPercent}%)
                  </strong>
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
                    {formatPln(result.totalNet)}
                  </span>
                </div>
                {result.vatAmount8 !== 0 && (
                  <div className="flex justify-between tabular-nums">
                    <span>VAT 8%:</span>
                    <span>{formatPln(result.vatAmount8)}</span>
                  </div>
                )}
                {result.vatAmount23 !== 0 && (
                  <div className="flex justify-between tabular-nums">
                    <span>VAT 23%:</span>
                    <span>{formatPln(result.vatAmount23)}</span>
                  </div>
                )}
                <div className="flex justify-between tabular-nums">
                  <span>Razem VAT:</span>
                  <span>{formatPln(result.totalVat)}</span>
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
                  {formatPln(result.totalGross)}
                </span>
              </div>
            </div>
          </div>

          {/* AGREEMENTS & NOTES */}
          {(config.customAgreements.length > 0 || config.notes.trim()) && (
            <div className="mt-4 rounded-xl border border-[#E5E0D8] bg-white p-3.5 text-[10px] text-[#4E5866] space-y-2">
              {config.customAgreements.length > 0 && (
                <div>
                  <div className="font-extrabold uppercase tracking-wider text-[9.5px] mb-1" style={{ color: primary }}>
                    Dodatkowe ustalenia ofertowe
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {config.customAgreements.map((agr, i) => (
                      <li key={i}>{agr}</li>
                    ))}
                  </ul>
                </div>
              )}
              {config.notes.trim() && (
                <div>
                  <div className="font-extrabold uppercase tracking-wider text-[9.5px] mb-0.5" style={{ color: primary }}>
                    Uwagi i notatki
                  </div>
                  <p className="whitespace-pre-line leading-relaxed">{config.notes.trim()}</p>
                </div>
              )}
            </div>
          )}

          {/* FOOTER & SIGNATURES */}
          <div className="mt-6 grid grid-cols-2 gap-8 border-t border-[#E5E0D8] pt-4 text-[9.5px] text-[#5A626C]">
            <div>
              <div className="font-bold" style={{ color: primary }}>
                {companyData.brandName}
              </div>
              <div>{companyData.showroomAddress}</div>
              <div>
                Tel.: {companyData.phone1} · {companyData.phone2} · {companyData.email}
              </div>
              <div className="mt-1 text-[8.5px] text-[#7A838E]">
                Oferta ma charakter informacyjny i nie stanowi oferty w rozumieniu art. 66 par. 1 KC.
              </div>
            </div>
            {d.showSignature && (
              <div className="flex flex-col justify-end text-right">
                <div className="ml-auto w-48 border-b border-dashed border-[#B7AFA2] pb-5 text-center text-[9px] text-[#7A838E]">
                  {d.signatureLabel || "Podpis opiekuna oferty NORVIL"}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);
