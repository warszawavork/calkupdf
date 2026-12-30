"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Truck } from "lucide-react";
import { CalculatorHeader } from "@/components/calculators/CalculatorHeader";
import { CalculatorHistoryPanel } from "@/components/CalculatorHistoryPanel";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { computeTransportCost } from "@/lib/calcMath";
import { formatCurrency } from "@/lib/formatters";
import { buildCalcScenarioId, saveCalcToDesk, stageOfferItemsForNavigation } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";

interface TransportCostCalculatorProps {
  onBack: () => void;
  onTransferToOffer?: (items: OfferItem[]) => void;
}

const fmtPln = (value: number) => formatCurrency("PLN", value);
const fmtIntPln = (value: number) =>
  formatCurrency("PLN", Math.round(value), { alwaysTwoDecimals: false });

export function TransportCostCalculator({
  onBack,
  onTransferToOffer,
}: TransportCostCalculatorProps) {
  const router = useRouter();
  const [routeName, setRouteName] = useState("Warszawa → Berlin");
  const [distanceKm, setDistanceKm] = useState(575);
  const [fuelPer100Km, setFuelPer100Km] = useState(31);
  const [fuelPricePerL, setFuelPricePerL] = useState(6.45);
  const [tollsCost, setTollsCost] = useState(420);
  const [driverAndOtherCost, setDriverAndOtherCost] = useState(650);
  const [targetMarginPct, setTargetMarginPct] = useState(20);
  const [savedNotice, setSavedNotice] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const res = computeTransportCost(
    distanceKm,
    fuelPer100Km,
    fuelPricePerL,
    tollsCost,
    driverAndOtherCost,
    targetMarginPct
  );

  const handleSaveToDesk = () => {
    saveCalcToDesk({
      id: buildCalcScenarioId("transport", routeName),
      toolSlug: "transport",
      title: `Trasa TSL · ${routeName || "Fracht"}`,
      meta: `${distanceKm} km · Fracht ${fmtIntPln(res.suggestedFreightNet)} (${fmtPln(res.ratePerKm)}/km)`,
      href: "/kalkulator-transportu",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleTransfer = () => {
    const items: OfferItem[] = [
      {
        id: `tsl-${Date.now()}`,
        title: `Usługa transportowa - trasa ${routeName}`,
        description: `Dystans ${distanceKm} km · stawka ${fmtPln(res.ratePerKm)}/km netto (wliczono myto i koszty przejazdu)`,
        quantity: 1,
        unit: "fracht",
        netPrice: Math.round(res.suggestedFreightNet),
        vatRate: 23,
      },
    ];
    if (onTransferToOffer) {
      onTransferToOffer(items);
    } else {
      stageOfferItemsForNavigation(items);
      router.push("/generator-ofert?fromTransfer=1");
    }
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `kalkulacja_trasy_${routeName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `kalkulacja_trasy_${routeName}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      <CalculatorHeader
        eyebrow="Spedycja i Transport TSL · Stawka za km"
        title="Kalkulator Kosztu Transportu i Frachtu → PDF / JPG"
        description="Policz paliwo, opłaty drogowe, stawkę za km i sugerowany fracht netto dla trasy TSL."
        onBack={onBack}
        onSave={handleSaveToDesk}
        saved={savedNotice}
        onExportJPG={handleExportJPG}
        onExportPDF={handleExportPDF}
        exporting={exporting}
      />

      {/* Visual Cost Structure Breakdown Bar (ETAP 7) */}
      {(() => {
        const total = Math.max(1, res.suggestedFreightNet);
        const fuelPct = Math.max(0, Math.min(100, (res.fuelCost / total) * 100));
        const tollsPct = Math.max(0, Math.min(100, (tollsCost / total) * 100));
        const driverPct = Math.max(0, Math.min(100, (driverAndOtherCost / total) * 100));
        const profitPct = Math.max(0, Math.min(100, (res.profitNet / total) * 100));
        return (
          <div className="mb-6 rounded-3xl bg-[#20252B] p-5 sm:p-6 text-white shadow-[0_18px_40px_-24px_rgba(32,37,43,0.45)]">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#F4B179] uppercase tracking-[0.08em]">
                Struktura frachtu netto ({fmtIntPln(res.suggestedFreightNet)})
              </span>
              <span className="text-white/80 tabular-nums">
                Stawka: <strong className="text-white">{fmtPln(res.ratePerKm)}/km</strong> · Zysk:{" "}
                <strong className="text-[#7CD4C8]">{fmtIntPln(res.profitNet)}</strong>
              </span>
            </div>
            <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/12">
              <div style={{ width: `${fuelPct}%` }} className="bg-[#E98636]" title="Paliwo" />
              <div style={{ width: `${tollsPct}%` }} className="bg-[#F4B179]" title="Opłaty drogowe / myto" />
              <div style={{ width: `${driverPct}%` }} className="bg-slate-400" title="Kierowca i amortyzacja" />
              <div style={{ width: `${profitPct}%` }} className="bg-[#34D399]" title="Zysk netto" />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/80 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#E98636]" />
                Paliwo {fuelPct.toFixed(0)}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F4B179]" />
                Myto {tollsPct.toFixed(0)}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                Kierowca {driverPct.toFixed(0)}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                Zysk {profitPct.toFixed(0)}%
              </span>
            </div>
          </div>
        );
      })()}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)] space-y-5">
          <div>
            <label
              htmlFor="tsl-route-name"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
            >
              Nazwa trasy
            </label>
            <input
              id="tsl-route-name"
              type="text"
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="tsl-distance"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Dystans (km)
              </label>
              <input
                id="tsl-distance"
                type="number"
                min={1}
                value={distanceKm}
                onChange={(e) => setDistanceKm(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="tsl-fuel-100"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Spalanie (L / 100 km)
              </label>
              <input
                id="tsl-fuel-100"
                type="number"
                min={1}
                step="0.5"
                value={fuelPer100Km}
                onChange={(e) => setFuelPer100Km(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="tsl-fuel-price"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Cena paliwa (zł / L)
              </label>
              <input
                id="tsl-fuel-price"
                type="number"
                min={0}
                step="0.05"
                value={fuelPricePerL}
                onChange={(e) => setFuelPricePerL(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="tsl-tolls"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Opłaty drogowe / myto (zł)
              </label>
              <input
                id="tsl-tolls"
                type="number"
                min={0}
                value={tollsCost}
                onChange={(e) => setTollsCost(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="tsl-driver"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Kierowca + amortyzacja (zł)
              </label>
              <input
                id="tsl-driver"
                type="number"
                min={0}
                value={driverAndOtherCost}
                onChange={(e) => setDriverAndOtherCost(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="tsl-margin"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Docelowa marża (%)
              </label>
              <input
                id="tsl-margin"
                type="number"
                min={0}
                max={80}
                value={targetMarginPct}
                onChange={(e) =>
                  setTargetMarginPct(Math.max(0, Math.min(80, parseFloat(e.target.value) || 0)))
                }
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </section>

        <aside className="lg:sticky lg:top-24 rounded-3xl border border-[#20252B]/10 bg-white p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)] space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#20252B]">
            <Truck className="h-4 w-4 text-[#A94D0E]" />
            Kalkulacja trasy TSL
          </div>
          <div className="rounded-2xl border border-[#F1C9A3] bg-[#FDF1E5] p-5 text-center">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A94D0E]">
              Sugerowany fracht netto
            </div>
            <div className="mt-1 text-3xl font-extrabold text-[#20252B] tabular-nums">
              {fmtIntPln(res.suggestedFreightNet)}
            </div>
            <div className="mt-1 text-xs text-[#4E5866] tabular-nums">
              Stawka: <strong className="text-[#20252B]">{fmtPln(res.ratePerKm)} / km</strong>
            </div>
          </div>
          <div className="space-y-2.5 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Paliwo ({res.litersTotal.toFixed(1)} L):</span>
              <strong className="text-[#20252B]">{fmtIntPln(res.fuelCost)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Opłaty drogowe:</span>
              <strong className="text-[#20252B]">{fmtIntPln(tollsCost)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Kierowca + amortyzacja:</span>
              <strong className="text-[#20252B]">{fmtIntPln(driverAndOtherCost)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Łączny koszt własny:</span>
              <strong className="text-[#20252B]">{fmtIntPln(res.totalCost)}</strong>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#20252B]/10">
              <span className="font-bold text-[#1F4E4A]">Zysk netto ({targetMarginPct}%):</span>
              <strong className="text-[#1F4E4A]">{fmtIntPln(res.profitNet)}</strong>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTransfer}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(32,37,43,0.45)] transition-colors hover:bg-[#2E353E] cursor-pointer"
          >
            Przenieś fracht do Oferty A4
            <ArrowRight className="h-4 w-4 text-[#E98636]" />
          </button>
          <button
            type="button"
            onClick={() => router.push("/generator-cmr")}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-4 py-2.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FDF1E5] cursor-pointer"
          >
            Otwórz List Przewozowy CMR
          </button>

          {/* Live Scaled A4 PDF Preview - standard CalcuPDF right-column document view */}
          <div className="pt-4 border-t border-[#20252B]/10">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E]">
                  Podgląd dokumentu PDF A4
                </p>
                <p className="text-xs font-semibold text-[#20252B]">
                  Dokładny widok karty, którą pobierzesz
                </p>
              </div>
              <span className="rounded-full bg-[#FAF8F4] border border-[#20252B]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#4E5866]">
                Na żywo
              </span>
            </div>
            <ScaledA4Preview>
              <CalculatorPdfSheet
                badge="CALCUPDF · KALKULACJA FRACHTU TSL"
                title={`Kalkulacja Transportu - ${routeName}`}
                subtitle="Pełne zestawienie kosztów przejazdu, zużycia paliwa, opłat drogowych oraz sugerowanej stawki frachtowej netto."
                metrics={[
                  { label: "Sugerowany fracht netto", value: fmtIntPln(res.suggestedFreightNet), highlight: true },
                  { label: "Stawka za 1 km", value: `${fmtPln(res.ratePerKm)}/km` },
                  { label: "Zysk netto przewozu", value: fmtIntPln(res.profitNet) },
                ]}
                rows={[
                  { label: "Dystans trasy", value: `${distanceKm} km` },
                  {
                    label: "Zużycie paliwa",
                    detail: `Średnie spalanie ${fuelPer100Km} L/100 km × ${fmtPln(fuelPricePerL)}/L`,
                    value: `${res.litersTotal.toFixed(1)} L (${fmtIntPln(res.fuelCost)})`,
                  },
                  { label: "Opłaty drogowe / myto / winiety", value: fmtIntPln(tollsCost) },
                  { label: "Koszt pracy kierowcy i amortyzacja", value: fmtIntPln(driverAndOtherCost) },
                  { label: "Łączny koszt własny realizacji", value: fmtIntPln(res.totalCost) },
                  {
                    label: `Sugerowany fracht netto (marża ${targetMarginPct}%)`,
                    value: `${fmtIntPln(res.suggestedFreightNet)} netto`,
                    strong: true,
                  },
                ]}
                summaryTitle="Wskaźnik rentowności na kilometr"
                summaryLeft="Kwota bazowa netto do wyceny zlecenia spedycyjnego lub oferty dla klienta."
                summaryRight={`${fmtPln(res.ratePerKm)} / km`}
              />
            </ScaledA4Preview>
          </div>
        </aside>
      </div>

      <CalculatorHistoryPanel
        calculator="transport"
        lang="pl"
        currentTitle={routeName.trim() || "Kalkulacja trasy TSL"}
        currentPrimaryLabel="Fracht netto"
        currentPrimaryValue={fmtIntPln(res.suggestedFreightNet)}
        currentMetrics={[
          { key: "freightNet", labelPl: "Sugerowany fracht netto", labelEn: "Suggested freight net", value: Math.round(res.suggestedFreightNet), unit: "PLN", formatted: fmtIntPln(res.suggestedFreightNet) },
          { key: "ratePerKm", labelPl: "Stawka za 1 km", labelEn: "Rate per km", value: Number(res.ratePerKm.toFixed(2)), unit: "PLN/km", formatted: `${fmtPln(res.ratePerKm)}/km` },
          { key: "fuelCost", labelPl: "Koszt paliwa", labelEn: "Fuel cost", value: Math.round(res.fuelCost), unit: "PLN", formatted: fmtIntPln(res.fuelCost) },
          { key: "totalCost", labelPl: "Koszt własny", labelEn: "Own cost", value: Math.round(res.totalCost), unit: "PLN", formatted: fmtIntPln(res.totalCost) },
          { key: "profitNet", labelPl: "Zysk netto", labelEn: "Net profit", value: Math.round(res.profitNet), unit: "PLN", formatted: fmtIntPln(res.profitNet) },
        ]}
        currentInputs={{ routeName, distanceKm, fuelPer100Km, fuelPricePerL, tollsCost, driverAndOtherCost, targetMarginPct }}
        onRestore={(saved) => {
          if (typeof saved.routeName === "string") setRouteName(saved.routeName);
          if (typeof saved.distanceKm === "number") setDistanceKm(saved.distanceKm);
          if (typeof saved.fuelPer100Km === "number") setFuelPer100Km(saved.fuelPer100Km);
          if (typeof saved.fuelPricePerL === "number") setFuelPricePerL(saved.fuelPricePerL);
          if (typeof saved.tollsCost === "number") setTollsCost(saved.tollsCost);
          if (typeof saved.driverAndOtherCost === "number") setDriverAndOtherCost(saved.driverAndOtherCost);
          if (typeof saved.targetMarginPct === "number") setTargetMarginPct(saved.targetMarginPct);
        }}
      />

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <CalculatorPdfSheet
          ref={exportRef}
          badge="CALCUPDF · KALKULACJA FRACHTU TSL"
          title={`Kalkulacja Transportu - ${routeName}`}
          subtitle="Pełne zestawienie kosztów przejazdu, zużycia paliwa, opłat drogowych oraz sugerowanej stawki frachtowej netto."
          metrics={[
            { label: "Sugerowany fracht netto", value: fmtIntPln(res.suggestedFreightNet), highlight: true },
            { label: "Stawka za 1 km", value: `${fmtPln(res.ratePerKm)}/km` },
            { label: "Zysk netto przewozu", value: fmtIntPln(res.profitNet) },
          ]}
          rows={[
            { label: "Dystans trasy", value: `${distanceKm} km` },
            {
              label: "Zużycie paliwa",
              detail: `Średnie spalanie ${fuelPer100Km} L/100 km × ${fmtPln(fuelPricePerL)}/L`,
              value: `${res.litersTotal.toFixed(1)} L (${fmtIntPln(res.fuelCost)})`,
            },
            { label: "Opłaty drogowe / myto / winiety", value: fmtIntPln(tollsCost) },
            { label: "Koszt pracy kierowcy i amortyzacja", value: fmtIntPln(driverAndOtherCost) },
            { label: "Łączny koszt własny realizacji", value: fmtIntPln(res.totalCost) },
            {
              label: `Sugerowany fracht netto (marża ${targetMarginPct}%)`,
              value: `${fmtIntPln(res.suggestedFreightNet)} netto`,
              strong: true,
            },
          ]}
          summaryTitle="Wskaźnik rentowności na kilometr"
          summaryLeft="Kwota bazowa netto do wyceny zlecenia spedycyjnego lub oferty dla klienta."
          summaryRight={`${fmtPln(res.ratePerKm)} / km`}
        />
      </div>
    </div>
  );
}
