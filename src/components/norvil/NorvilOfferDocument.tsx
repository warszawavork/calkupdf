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

interface NorvilOfferDocumentProps {
  config: NorvilConfigurationState;
  result: NorvilCostCalculationResult;
  companyData: NorvilCompanyData;
  logoDataUrl: string;
}

export const NorvilOfferDocument = React.forwardRef<HTMLDivElement, NorvilOfferDocumentProps>(
  function NorvilOfferDocument({ config, result, companyData, logoDataUrl }, ref) {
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

    return (
      <div
        ref={ref}
        data-testid="norvil-a4-offer"
        className="w-[794px] bg-white text-[#1E2329] font-sans shadow-sm border border-[#E5E0D8]"
        style={{ padding: "34px 38px 30px 38px" }}
      >
        {/* TOP HEADER */}
        <div className="flex items-start justify-between gap-6 border-b-2 border-[#20252B] pb-4">
          <div className="flex items-center gap-3.5">
            {logoDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={logoDataUrl}
                alt="NORVIL"
                className="h-14 w-auto object-contain"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#20252B] text-lg font-black text-[#E98636]">
                N
              </div>
            )}
            <div>
              <div className="text-[17px] font-black tracking-tight text-[#20252B]">
                {companyData.brandName}
              </div>
              <div className="text-[11px] font-semibold text-[#A94D0E]">
                {companyData.tagline}
              </div>
              <div className="mt-1 text-[10px] text-[#5A626C]">
                {companyData.showroomAddress} · {companyData.phone1} / {companyData.phone2}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="inline-block rounded-md bg-[#20252B] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#F5D6B8]">
              Kosztorys Inwestorski
            </div>
            <div className="mt-1.5 text-[15px] font-extrabold text-[#20252B] tabular-nums">
              Nr {config.quoteNumber || "NOR-2026-001"}
            </div>
            <div className="mt-0.5 text-[10.5px] text-[#5A626C] tabular-nums">
              Data: {config.quoteDate} · Waznosc do: {expiryDate}
            </div>
          </div>
        </div>

        {/* INVESTOR & SPECS GRID */}
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3">
            <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
              Dane Inwestora
            </div>
            <div className="mt-1 text-[13px] font-extrabold text-[#20252B]">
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

          <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-4 py-3">
            <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#1F4E4A]">
              Parametry Budynku
            </div>
            <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px]">
              <div className="text-[#5A626C]">Powierzchnia:</div>
              <div className="font-bold text-[#20252B] text-right tabular-nums">
                {config.houseArea} m2
              </div>
              <div className="text-[#5A626C]">Standard:</div>
              <div className="font-bold text-[#20252B] text-right">{standardLabel}</div>
              <div className="text-[#5A626C]">Izolacja:</div>
              <div className="font-bold text-[#20252B] text-right">{insulationLabel}</div>
              <div className="text-[#5A626C]">Kondygnacje:</div>
              <div className="font-bold text-[#20252B] text-right">{storeyLabel}</div>
            </div>
          </div>
        </div>

        {/* OPTIONAL UPLOADED SKETCH */}
        {config.uploadedSketchUrl && (
          <div className="mt-4 rounded-xl border border-[#E5E0D8] bg-white p-3">
            <div className="mb-1.5 text-[9.5px] font-extrabold uppercase tracking-wider text-[#5A626C]">
              Zalaczony szkic / rzut koncepcji{config.uploadedSketchName ? ` - ${config.uploadedSketchName}` : ""}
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
            <h2 className="text-[12px] font-extrabold uppercase tracking-wider text-[#20252B]">
              Specyfikacja zakresu i wycena
            </h2>
            <span className="text-[10px] font-semibold text-[#1F4E4A]">
              {companyData.warrantyText}
            </span>
          </div>

          <table className="w-full border-collapse text-left text-[10.5px]">
            <thead>
              <tr className="bg-[#20252B] text-white">
                <th className="py-2 px-2.5 font-bold rounded-tl-lg w-7">Lp.</th>
                <th className="py-2 px-2.5 font-bold">Pozycja / Zakres prac</th>
                {!isTotalOnly && (
                  <>
                    <th className="py-2 px-2.5 font-bold text-right w-24">Netto</th>
                    <th className="py-2 px-2 font-bold text-center w-14">VAT</th>
                    <th className="py-2 px-2.5 font-bold text-right rounded-tr-lg w-24">
                      Brutto
                    </th>
                  </>
                )}
                {isTotalOnly && (
                  <th className="py-2 px-2.5 font-bold text-right rounded-tr-lg w-28">
                    Status
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECE7DF]">
              {result.items.map((item, idx) => {
                const isDiscount = item.netPrice < 0;
                const priceHidden = hiddenPriceSet.has(item.id);
                return (
                  <tr
                    key={item.id}
                    className={
                      isDiscount
                        ? "bg-[#FDF3E8]/70"
                        : idx % 2 === 1
                          ? "bg-[#FAF8F4]/60"
                          : "bg-white"
                    }
                  >
                    <td className="py-2 px-2.5 align-top font-semibold text-[#5A626C] tabular-nums">
                      {idx + 1}.
                    </td>
                    <td className="py-2 px-2.5 align-top">
                      <div
                        className={`font-bold ${
                          isDiscount ? "text-[#A94D0E]" : "text-[#20252B]"
                        }`}
                      >
                        {item.label}
                      </div>
                      {item.details && (
                        <div className="mt-0.5 text-[9.5px] text-[#5A626C] leading-snug">
                          {item.details}
                        </div>
                      )}
                      {item.calculationDetails && !priceHidden && (
                        <div className="mt-0.5 text-[9px] font-medium text-[#7A838E]">
                          {item.calculationDetails}
                        </div>
                      )}
                    </td>
                    {!isTotalOnly ? (
                      <>
                        <td className="py-2 px-2.5 align-top text-right font-semibold tabular-nums whitespace-nowrap">
                          {priceHidden ? "W cenie" : formatPln(item.netPrice)}
                        </td>
                        <td className="py-2 px-2 align-top text-center text-[#5A626C] tabular-nums">
                          {Math.round(item.vatRate * 100)}%
                        </td>
                        <td
                          className={`py-2 px-2.5 align-top text-right font-bold tabular-nums whitespace-nowrap ${
                            isDiscount ? "text-[#A94D0E]" : "text-[#20252B]"
                          }`}
                        >
                          {priceHidden ? "W cenie" : formatPln(item.grossPrice)}
                        </td>
                      </>
                    ) : (
                      <td className="py-2 px-2.5 align-top text-right font-semibold text-[#1F4E4A]">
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
          <div className="col-span-7 rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] p-3.5 flex flex-col justify-between">
            <div>
              <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#5A626C]">
                Kwota brutto slownie
              </div>
              <div className="mt-1 text-[11px] font-bold text-[#20252B] leading-snug">
                {kwotaSlowniePl(result.totalGross)}
              </div>
              {config.houseArea > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-3 text-[10px] text-[#4E5866] tabular-nums">
                  <span>
                    Cena za m2 netto:{" "}
                    <strong className="text-[#20252B]">{formatPln(result.pricePerM2Net)}</strong>
                  </span>
                  <span>
                    Cena za m2 brutto:{" "}
                    <strong className="text-[#20252B]">{formatPln(result.pricePerM2Gross)}</strong>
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

          <div className="col-span-5 rounded-xl bg-[#20252B] p-4 text-white flex flex-col justify-between">
            <div className="space-y-1 text-[10.5px] text-[#D2D6DC]">
              <div className="flex justify-between tabular-nums">
                <span>Razem Netto:</span>
                <span className="font-bold text-white">{formatPln(result.totalNet)}</span>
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
            <div className="mt-3 border-t border-white/15 pt-2.5 flex items-baseline justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F5D6B8]">
                Razem Brutto
              </span>
              <span className="text-[18px] font-black text-[#E98636] tabular-nums">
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
                <div className="font-extrabold uppercase tracking-wider text-[#20252B] text-[9.5px] mb-1">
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
                <div className="font-extrabold uppercase tracking-wider text-[#20252B] text-[9.5px] mb-0.5">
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
            <div className="font-bold text-[#20252B]">{companyData.brandName}</div>
            <div>{companyData.showroomAddress}</div>
            <div>
              Tel.: {companyData.phone1} · {companyData.phone2} · {companyData.email}
            </div>
            <div className="mt-1 text-[8.5px] text-[#7A838E]">
              Oferta ma charakter informacyjny i nie stanowi oferty w rozumieniu art. 66 par. 1 KC.
            </div>
          </div>
          <div className="flex flex-col justify-end text-right">
            <div className="ml-auto w-48 border-b border-dashed border-[#B7AFA2] pb-5 text-center text-[9px] text-[#7A838E]">
              Podpis opiekuna oferty NORVIL
            </div>
          </div>
        </div>
      </div>
    );
  }
);
