"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Image as ImageIcon,
  Printer,
  Save,
  Truck,
} from "lucide-react";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import { computeTransportCost } from "@/lib/calcMath";
import { buildCalcScenarioId, saveCalcToDesk, stageOfferItemsForNavigation } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";

interface TransportCostCalculatorProps {
  onBack: () => void;
  onTransferToOffer?: (items: OfferItem[]) => void;
}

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
      meta: `${distanceKm} km · Fracht ${Math.round(res.suggestedFreightNet).toLocaleString("pl-PL")} zł (${res.ratePerKm.toFixed(2)} zł/km)`,
      href: "/kalkulator-transportu",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleTransfer = () => {
    const items: OfferItem[] = [
      {
        id: `tsl-${Date.now()}`,
        title: `Usługa transportowa — trasa ${routeName}`,
        description: `Dystans ${distanceKm} km · stawka ${res.ratePerKm.toFixed(2)} zł/km netto (wliczono myto i koszty przejazdu)`,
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
    <div className="mx-auto max-w-5xl px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] shadow-xs hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
              Spedycja i Transport TSL · Stawka za km
            </div>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              Kalkulator Kosztu Transportu i Frachtu → PDF / JPG
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#9CA6B8]">
              Policz paliwo, opłaty drogowe, stawkę za km i sugerowany fracht netto dla trasy TSL.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveToDesk}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-slate-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            {savedNotice ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Zapisano w Moim Biurku
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5 text-amber-400" />
                Zapisz w Biurku
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            title="Drukuj kalkulację przez przeglądarkę"
            className="no-print inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Drukuj
          </button>
          <button
            type="button"
            onClick={handleExportJPG}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-50"
          >
            <ImageIcon className="h-4 w-4" />
            JPG
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-amber-700 hover:to-orange-600"
          >
            <Download className="h-4 w-4" />
            Pobierz PDF A4
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_360px]">
        <section className="card-3d rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
              Nazwa trasy
            </label>
            <input
              type="text"
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Dystans (km)
              </label>
              <input
                type="number"
                min={1}
                value={distanceKm}
                onChange={(e) => setDistanceKm(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Spalanie (L / 100 km)
              </label>
              <input
                type="number"
                min={1}
                step="0.5"
                value={fuelPer100Km}
                onChange={(e) => setFuelPer100Km(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Cena paliwa (zł / L)
              </label>
              <input
                type="number"
                min={0}
                step="0.05"
                value={fuelPricePerL}
                onChange={(e) => setFuelPricePerL(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Opłaty drogowe / myto (zł)
              </label>
              <input
                type="number"
                min={0}
                value={tollsCost}
                onChange={(e) => setTollsCost(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Kierowca + amortyzacja (zł)
              </label>
              <input
                type="number"
                min={0}
                value={driverAndOtherCost}
                onChange={(e) => setDriverAndOtherCost(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Docelowa marża (%)
              </label>
              <input
                type="number"
                min={0}
                max={80}
                value={targetMarginPct}
                onChange={(e) => setTargetMarginPct(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>
        </section>

        <aside className="rounded-2xl border-2 border-slate-950 dark:border-[#E4AB52]/40 bg-white dark:bg-[#141923] p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-[#F6F5F2]">
            <Truck className="h-4 w-4 text-amber-600" />
            Kalkulacja trasy TSL
          </div>
          <div className="rounded-xl bg-amber-50 dark:bg-[#DFB36B]/15 border border-amber-200 dark:border-[#E4AB52]/30 p-4 text-center">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-[#F2D59B]">
              SUGEROWANY FRACHT NETTO
            </div>
            <div className="text-3xl font-extrabold text-slate-950 dark:text-[#F6F5F2] mt-1 tabular-nums">
              {Math.round(res.suggestedFreightNet).toLocaleString("pl-PL")} zł
            </div>
            <div className="text-xs text-slate-600 dark:text-[#A7B1C2] mt-1 tabular-nums">
              Stawka: <strong>{res.ratePerKm.toFixed(2)} zł / km</strong>
            </div>
          </div>
          <div className="space-y-2 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Paliwo ({res.litersTotal.toFixed(1)} L):</span>
              <strong>{Math.round(res.fuelCost).toLocaleString("pl-PL")} zł</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Łączny koszt własny:</span>
              <strong>{Math.round(res.totalCost).toLocaleString("pl-PL")} zł</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <span className="font-semibold text-emerald-700">
                Zysk netto ({targetMarginPct}%):
              </span>
              <strong className="text-emerald-700">
                {Math.round(res.profitNet).toLocaleString("pl-PL")} zł
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTransfer}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 dark:bg-[#DFA44C] px-4 py-3 text-xs sm:text-sm font-bold text-white dark:text-[#0B0D11] hover:bg-slate-800 dark:hover:bg-[#EBB661] transition-colors cursor-pointer"
          >
            Przenieś fracht do Oferty A4
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => router.push("/generator-cmr")}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#141923] px-4 py-2.5 text-xs font-bold text-slate-800 dark:text-[#F4F5F7] hover:border-amber-400 dark:hover:border-[#E4AB52]/50 transition-colors cursor-pointer"
          >
            Otwórz List Przewozowy CMR
          </button>
        </aside>
      </div>

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <CalculatorPdfSheet
          ref={exportRef}
          badge="CALCUPDF · KALKULACJA FRACHTU TSL"
          title={`Kalkulacja Transportu — ${routeName}`}
          subtitle="Pełne zestawienie kosztów przejazdu, zużycia paliwa, opłat drogowych oraz sugerowanej stawki frachtowej netto."
          metrics={[
            { label: "Sugerowany fracht netto", value: `${Math.round(res.suggestedFreightNet).toLocaleString("pl-PL")} zł`, highlight: true },
            { label: "Stawka za 1 km", value: `${res.ratePerKm.toFixed(2)} zł/km` },
            { label: "Zysk netto przewozu", value: `${Math.round(res.profitNet).toLocaleString("pl-PL")} zł` },
          ]}
          rows={[
            { label: "Dystans trasy", value: `${distanceKm} km` },
            { label: "Zużycie paliwa", detail: `Średnie spalanie ${fuelPer100Km} L/100 km × ${fuelPricePerL.toFixed(2)} zł/L`, value: `${res.litersTotal.toFixed(1)} L (${Math.round(res.fuelCost).toLocaleString("pl-PL")} zł)` },
            { label: "Opłaty drogowe / myto / winiety", value: `${tollsCost.toLocaleString("pl-PL")} zł` },
            { label: "Koszt pracy kierowcy i amortyzacja", value: `${driverAndOtherCost.toLocaleString("pl-PL")} zł` },
            { label: "Łączny koszt własny realizacji", value: `${Math.round(res.totalCost).toLocaleString("pl-PL")} zł` },
            { label: `Sugerowany fracht netto (marża ${targetMarginPct}%)`, value: `${Math.round(res.suggestedFreightNet).toLocaleString("pl-PL")} zł netto`, strong: true },
          ]}
          summaryTitle="Wskaźnik rentowności na kilometr"
          summaryLeft="Kwota bazowa netto do wyceny zlecenia spedycyjnego lub oferty dla klienta."
          summaryRight={`${res.ratePerKm.toFixed(2)} zł / km`}
        />
      </div>
    </div>
  );
}
