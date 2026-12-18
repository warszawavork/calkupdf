"use client";

import React, { useRef, useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon, Truck } from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

interface TransportCostCalculatorProps {
  onBack: () => void;
}

export function TransportCostCalculator({
  onBack,
}: TransportCostCalculatorProps) {
  const [routeName, setRouteName] = useState("Warszawa → Berlin");
  const [distanceKm, setDistanceKm] = useState(575);
  const [fuelPer100Km, setFuelPer100Km] = useState(31);
  const [fuelPricePerL, setFuelPricePerL] = useState(6.45);
  const [tollsCost, setTollsCost] = useState(420);
  const [driverAndOtherCost, setDriverAndOtherCost] = useState(650);
  const [targetMarginPct, setTargetMarginPct] = useState(20);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const litersTotal = (distanceKm / 100) * fuelPer100Km;
  const fuelCost = litersTotal * fuelPricePerL;
  const totalCost = fuelCost + tollsCost + driverAndOtherCost;
  const suggestedFreightNet =
    targetMarginPct < 99 ? totalCost / (1 - targetMarginPct / 100) : totalCost;
  const profitNet = suggestedFreightNet - totalCost;
  const ratePerKm = distanceKm > 0 ? suggestedFreightNet / distanceKm : 0;

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `kalkulacja_trasy_${routeName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `kalkulacja_trasy_${routeName}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Kalkulator Kosztu Transportu i Frachtu → PDF / JPG
            </h1>
            <p className="text-sm text-slate-500">
              Policz paliwo, opłaty drogowe, stawkę za km i sugerowany fracht netto dla trasy TSL.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJPG}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ImageIcon className="h-4 w-4" />
            JPG
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Download className="h-4 w-4" />
            Pobierz PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_360px]">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Nazwa trasy
            </label>
            <input
              type="text"
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Dystans (km)
              </label>
              <input
                type="number"
                min={1}
                value={distanceKm}
                onChange={(e) => setDistanceKm(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Spalanie (L / 100 km)
              </label>
              <input
                type="number"
                min={1}
                step="0.5"
                value={fuelPer100Km}
                onChange={(e) => setFuelPer100Km(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Cena paliwa (zł / L)
              </label>
              <input
                type="number"
                min={0}
                step="0.05"
                value={fuelPricePerL}
                onChange={(e) => setFuelPricePerL(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Opłaty drogowe / myto (zł)
              </label>
              <input
                type="number"
                min={0}
                value={tollsCost}
                onChange={(e) => setTollsCost(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Kierowca + amortyzacja (zł)
              </label>
              <input
                type="number"
                min={0}
                value={driverAndOtherCost}
                onChange={(e) =>
                  setDriverAndOtherCost(parseFloat(e.target.value) || 0)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Docelowa marża (%)
              </label>
              <input
                type="number"
                min={0}
                max={80}
                value={targetMarginPct}
                onChange={(e) =>
                  setTargetMarginPct(parseFloat(e.target.value) || 0)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </section>

        <aside className="rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Truck className="h-4 w-4 text-blue-700" />
            Kalkulacja trasy TSL
          </div>
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 text-center">
            <div className="text-xs font-semibold text-blue-800">
              SUGEROWANY FRACHT NETTO
            </div>
            <div className="text-3xl font-extrabold text-slate-900 mt-1">
              {Math.round(suggestedFreightNet).toLocaleString("pl-PL")} zł
            </div>
            <div className="text-xs text-slate-600 mt-1">
              Stawka: <strong>{ratePerKm.toFixed(2)} zł / km</strong>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Paliwo ({litersTotal.toFixed(1)} L):</span>
              <strong>{Math.round(fuelCost).toLocaleString("pl-PL")} zł</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Łączny koszt własny:</span>
              <strong>{Math.round(totalCost).toLocaleString("pl-PL")} zł</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <span className="font-semibold text-emerald-700">Zysk netto ({targetMarginPct}%):</span>
              <strong className="text-emerald-700">
                {Math.round(profitNet).toLocaleString("pl-PL")} zł
              </strong>
            </div>
          </div>
        </aside>
      </div>

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <div
          ref={exportRef}
          style={{ width: "794px", minHeight: "1123px", backgroundColor: "#FFFFFF", color: "#0F172A", padding: "48px", fontFamily: "sans-serif" }}
        >
          <div style={{ fontSize: "22px", fontWeight: 800, borderBottom: "2px solid #1D4ED8", paddingBottom: "12px" }}>
            KALKULACJA KOSZTU TRANSPORTU — {routeName}
          </div>
          <div style={{ marginTop: "24px", fontSize: "14px", lineHeight: 2 }}>
            <div>Dystans: <strong>{distanceKm} km</strong> · Spalanie: <strong>{fuelPer100Km} L/100 km</strong> ({litersTotal.toFixed(1)} L)</div>
            <div>Koszt paliwa: <strong>{Math.round(fuelCost)} zł</strong> · Opłaty drogowe: <strong>{tollsCost} zł</strong> · Kierowca/inne: <strong>{driverAndOtherCost} zł</strong></div>
            <div>Łączny koszt własny: <strong>{Math.round(totalCost)} zł</strong></div>
            <div style={{ fontSize: "18px", color: "#1D4ED8", marginTop: "10px" }}>
              Sugerowany fracht netto ({targetMarginPct}% marży): <strong>{Math.round(suggestedFreightNet)} zł</strong> ({ratePerKm.toFixed(2)} zł/km)
            </div>
            <div>Zysk netto: <strong>{Math.round(profitNet)} zł</strong></div>
          </div>
        </div>
      </div>
    </div>
  );
}
