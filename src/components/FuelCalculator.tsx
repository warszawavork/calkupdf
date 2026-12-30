"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Download, Fuel, Plus, Trash2, Zap } from "lucide-react";
import { CalculatorHeader } from "@/components/calculators/CalculatorHeader";
import { CalculatorHistoryPanel } from "@/components/CalculatorHistoryPanel";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { computeFuelLogSummary, computeFuelStats } from "@/lib/constructionMath";
import { formatCurrency } from "@/lib/formatters";
import { saveCalcToDesk } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

type FuelType = "petrol" | "diesel" | "ev";

interface FuelLogEntry {
  id: string;
  date: string;
  carBrandModel: string;
  fuelType: FuelType;
  distanceKm: number;
  amount: number;
  unitPrice: number;
  consumptionPer100: number;
  totalCost: number;
}

interface FuelCalculatorProps {
  onBack: () => void;
}

const FUEL_LOG_KEY = "calcupdf_fuel_log_v1";
const CAR_PROFILE_KEY = "calcupdf_car_profile_v1";

const FUEL_META: Record<
  FuelType,
  { label: string; unit: string; unitPriceLabel: string; defaultPrice: number }
> = {
  petrol: {
    label: "Benzyna",
    unit: "L",
    unitPriceLabel: "Cena benzyny (zł / L)",
    defaultPrice: 6.49,
  },
  diesel: {
    label: "Diesel",
    unit: "L",
    unitPriceLabel: "Cena diesla (zł / L)",
    defaultPrice: 6.59,
  },
  ev: {
    label: "Elektryk (EV)",
    unit: "kWh",
    unitPriceLabel: "Cena prądu (zł / kWh)",
    defaultPrice: 1.45,
  },
};

const fmtPln = (value: number) => formatCurrency("PLN", value);

export function FuelCalculator({ onBack }: FuelCalculatorProps) {
  const [fuelType, setFuelType] = useState<FuelType>("petrol");
  const [carBrandModel, setCarBrandModel] = useState("Toyota Corolla 1.8");
  const [date, setDate] = useState("2026-12-18");
  const [distanceKm, setDistanceKm] = useState(620);
  const [amount, setAmount] = useState(42);
  const [unitPrice, setUnitPrice] = useState(6.49);
  const [entries, setEntries] = useState<FuelLogEntry[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [deskSaved, setDeskSaved] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDate(new Date().toISOString().slice(0, 10));
      try {
        const savedLog = localStorage.getItem(FUEL_LOG_KEY);
        if (savedLog) setEntries(JSON.parse(savedLog));
        const savedCar = localStorage.getItem(CAR_PROFILE_KEY);
        if (savedCar) {
          const parsed = JSON.parse(savedCar);
          if (parsed.carBrandModel) setCarBrandModel(parsed.carBrandModel);
          if (parsed.fuelType) setFuelType(parsed.fuelType);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const meta = FUEL_META[fuelType];
  const stats = computeFuelStats({ distanceKm, amount, unitPrice });
  const { totalLogKm, totalLogCost, avgLogConsumption, avgCostPerKm } =
    computeFuelLogSummary(entries, stats);

  const handleFuelTypeChange = (next: FuelType) => {
    setFuelType(next);
    setUnitPrice(FUEL_META[next].defaultPrice);
  };

  const handleSaveEntry = () => {
    const safeDist = Math.max(0, Number(distanceKm) || 0);
    const safeAmount = Math.max(0, Number(amount) || 0);
    const safePrice = Math.max(0, Number(unitPrice) || 0);
    const entry: FuelLogEntry = {
      id: String(Date.now()),
      date,
      carBrandModel: carBrandModel.trim() || "Moje auto",
      fuelType,
      distanceKm: safeDist,
      amount: safeAmount,
      unitPrice: safePrice,
      consumptionPer100: Math.round(stats.consumptionPer100 * 100) / 100,
      totalCost: Math.round(stats.totalCost * 100) / 100,
    };
    const next = [entry, ...entries].slice(0, 50);
    setEntries(next);
    try {
      localStorage.setItem(FUEL_LOG_KEY, JSON.stringify(next));
      localStorage.setItem(
        CAR_PROFILE_KEY,
        JSON.stringify({ carBrandModel: entry.carBrandModel, fuelType })
      );
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const handleDeleteEntry = (id: string) => {
    const next = entries.filter((e) => e.id !== id);
    setEntries(next);
    try {
      localStorage.setItem(FUEL_LOG_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const handleExportCsv = () => {
    if (entries.length === 0) return;
    const header = "data;pojazd;typ;dystans_km;ilosc;cena_jedn;spalanie_100;koszt_pln";
    const rows = entries.map((e) =>
      [
        e.date,
        `"${e.carBrandModel.replace(/"/g, '""')}"`,
        e.fuelType,
        e.distanceKm,
        e.amount,
        e.unitPrice,
        e.consumptionPer100.toFixed(2),
        e.totalCost.toFixed(2),
      ].join(";")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dziennik_paliwa_${carBrandModel.replace(/[^a-zA-Z0-9_-]/g, "_") || "auto"}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSaveToDesk = () => {
    saveCalcToDesk({
      id: "calc-fuel",
      toolSlug: "fuel",
      title: `Spalanie · ${carBrandModel || "Pojazd"}`,
      meta: `${stats.consumptionPer100.toFixed(1)} ${meta.unit}/100 km · ${fmtPln(stats.costPer100Km)}/100 km`,
      href: "/kalkulator-spalania",
    });
    setDeskSaved(true);
    window.setTimeout(() => setDeskSaved(false), 2400);
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `dziennik_tankowan_${carBrandModel}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `dziennik_tankowan_${carBrandModel}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      <CalculatorHeader
        eyebrow="Auto i Transport · Benzyna / Diesel / EV"
        title="Kalkulator Spalania i Dziennik Tankowań"
        description="Zapisuj każde tankowanie lub ładowanie lokalnie w przeglądarce i raz w miesiącu pobierz gotowy raport A4 w PDF, JPG lub CSV."
        onBack={onBack}
        onSave={handleSaveToDesk}
        saved={deskSaved}
        onExportJPG={handleExportJPG}
        jpgLabel="Raport JPG"
        onExportPDF={handleExportPDF}
        pdfLabel="Raport PDF A4"
        exporting={exporting}
      />

      {/* Fuel Type Switcher */}
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Rodzaj napędu">
        {(["petrol", "diesel", "ev"] as FuelType[]).map((ft) => {
          const active = fuelType === ft;
          return (
            <button
              key={ft}
              type="button"
              aria-pressed={active}
              onClick={() => handleFuelTypeChange(ft)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? "border-[#20252B] bg-[#20252B] text-white"
                  : "border-[#20252B]/12 bg-white text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
              }`}
            >
              {ft === "ev" ? (
                <Zap className={`h-3.5 w-3.5 ${active ? "text-[#B8DCD7]" : "text-[#1F4E4A]"}`} />
              ) : (
                <Fuel className={`h-3.5 w-3.5 ${active ? "text-[#F4B179]" : "text-[#A94D0E]"}`} />
              )}
              {FUEL_META[ft].label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)] space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="fuel-car-model"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Marka i model auta
              </label>
              <input
                id="fuel-car-model"
                type="text"
                value={carBrandModel}
                onChange={(e) => setCarBrandModel(e.target.value)}
                placeholder="np. Toyota Corolla / Tesla Model 3"
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="fuel-date"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Data tankowania / ładowania
              </label>
              <input
                id="fuel-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="fuel-distance"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Dystans (km)
              </label>
              <input
                id="fuel-distance"
                type="number"
                min={1}
                value={distanceKm}
                onChange={(e) => setDistanceKm(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="fuel-amount"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Ilość ({meta.unit})
              </label>
              <input
                id="fuel-amount"
                type="number"
                min={0.1}
                step="0.1"
                value={amount}
                onChange={(e) => setAmount(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="fuel-unit-price"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                {meta.unitPriceLabel}
              </label>
              <input
                id="fuel-unit-price"
                type="number"
                min={0}
                step="0.01"
                value={unitPrice}
                onChange={(e) => setUnitPrice(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveEntry}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-4 py-3 text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(32,37,43,0.45)] transition-colors hover:bg-[#2E353E] cursor-pointer"
          >
            {savedNotice ? (
              <>
                <Check className="h-4 w-4 text-[#B8DCD7]" />
                Zapisano w dzienniku przeglądarki!
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 text-[#E98636]" />
                Zapisz to tankowanie / ładowanie do dziennika
              </>
            )}
          </button>
        </section>

        <aside className="rounded-3xl border border-[#20252B]/10 bg-white p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)] space-y-4">
          <div className="text-sm font-extrabold text-[#20252B]">
            Wynik bieżącego tankowania
          </div>
          <div className="rounded-2xl border border-[#F1C9A3] bg-[#FDF1E5] p-5 text-center">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A94D0E]">
              Średnie zużycie
            </div>
            <div className="mt-1 text-3xl font-extrabold text-[#20252B] tabular-nums">
              {stats.consumptionPer100.toFixed(2)}{" "}
              <span className="text-base font-bold text-[#A94D0E]">
                {meta.unit}/100 km
              </span>
            </div>
          </div>
          <div className="space-y-2.5 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Koszt 100 km:</span>
              <strong className="text-[#20252B]">{fmtPln(stats.costPer100Km)}</strong>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#20252B]/10">
              <span className="font-bold text-[#20252B]">Koszt tankowania:</span>
              <strong className="text-[#A94D0E]">{fmtPln(stats.totalCost)}</strong>
            </div>
          </div>

          {/* Live Scaled A4 PDF Preview - standard CalcuPDF right-column document view */}
          <div className="pt-4 border-t border-[#20252B]/10">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E]">
                  Podgląd dokumentu PDF A4
                </p>
                <p className="text-xs font-semibold text-[#20252B]">
                  Dokładny widok raportu, który pobierzesz
                </p>
              </div>
              <span className="rounded-full bg-[#FAF8F4] border border-[#20252B]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#4E5866]">
                Na żywo
              </span>
            </div>
            <ScaledA4Preview>
              <div
                style={{ width: "794px", minHeight: "1123px", backgroundColor: "#FFFFFF", color: "#20252B", padding: "44px", fontFamily: "sans-serif" }}
              >
                <div style={{ fontSize: "20px", fontWeight: 800, borderBottom: "3px solid #E98636", paddingBottom: "10px" }}>
                  RAPORT SPALANIA I TANKOWAŃ - {carBrandModel}
                </div>
                <div style={{ marginTop: "14px", fontSize: "12px", color: "#4E5866" }}>
                  Łączny dystans: <strong>{entries.length > 0 ? totalLogKm : distanceKm} km</strong> ·
                  Łączny koszt: <strong>{fmtPln(entries.length > 0 ? totalLogCost : stats.totalCost)}</strong> ·
                  Średnie zużycie: <strong>{avgLogConsumption.toFixed(2)} {meta.unit}/100 km</strong>
                </div>
                <table style={{ width: "100%", marginTop: "20px", borderCollapse: "collapse", fontSize: "11px", border: "1px solid #D8D2C8" }}>
                  <thead>
                    <tr style={{ backgroundColor: "#F6F3EE", borderBottom: "1px solid #D8D2C8" }}>
                      <th style={{ padding: "8px", textAlign: "left" }}>Data</th>
                      <th style={{ padding: "8px", textAlign: "left" }}>Auto</th>
                      <th style={{ padding: "8px", textAlign: "right" }}>Dystans</th>
                      <th style={{ padding: "8px", textAlign: "right" }}>Zużycie</th>
                      <th style={{ padding: "8px", textAlign: "right" }}>Koszt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(entries.length > 0
                      ? entries
                      : [
                          {
                            id: "cur-live",
                            date,
                            carBrandModel,
                            fuelType,
                            distanceKm,
                            amount,
                            unitPrice,
                            consumptionPer100: stats.consumptionPer100,
                            totalCost: stats.totalCost,
                          },
                        ]
                    ).map((e) => (
                      <tr key={`live-${e.id}`} style={{ borderBottom: "1px solid #E5E0D8" }}>
                        <td style={{ padding: "7px 8px" }}>{e.date}</td>
                        <td style={{ padding: "7px 8px", fontWeight: 600 }}>{e.carBrandModel}</td>
                        <td style={{ padding: "7px 8px", textAlign: "right" }}>{e.distanceKm} km</td>
                        <td style={{ padding: "7px 8px", textAlign: "right" }}>
                          {e.consumptionPer100.toFixed(2)} {FUEL_META[e.fuelType].unit}/100
                        </td>
                        <td style={{ padding: "7px 8px", textAlign: "right", fontWeight: 700 }}>
                          {fmtPln(e.totalCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ScaledA4Preview>
          </div>
        </aside>
      </div>

      {/* Saved Monthly Fuel Log */}
      <section className="mt-6 rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold tracking-tight text-[#20252B]">
              Twój zapisany dziennik tankowań / ładowań ({entries.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#4E5866]">
              Wracaj przy kolejnym tankowaniu - dane zapisują się lokalnie, a raz w miesiącu pobierz gotowy raport PDF.
            </p>
          </div>
          {entries.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#4E5866] tabular-nums">
              <span>Łącznie: <strong className="text-[#20252B]">{totalLogKm} km</strong></span>
              <span>Koszt: <strong className="text-[#A94D0E]">{fmtPln(totalLogCost)}</strong></span>
              <span>Średnia: <strong className="text-[#20252B]">{avgLogConsumption.toFixed(2)}</strong></span>
              <span>Koszt/km: <strong className="text-[#20252B]">{fmtPln(avgCostPerKm)}</strong></span>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 py-1.5 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>
          )}
        </div>

        {entries.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#20252B]/18 bg-[#FAF8F4] px-4 py-6 text-center text-xs text-[#4E5866]">
            Brak zapisanych wpisów. Kliknij „Zapisz to tankowanie”, aby rozpocząć dziennik.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[#20252B]/12 text-[#4E5866]">
                  <th className="py-2.5 pr-3">Data</th>
                  <th className="py-2.5 pr-3">Auto</th>
                  <th className="py-2.5 pr-3">Napęd</th>
                  <th className="py-2.5 pr-3 text-right">Dystans</th>
                  <th className="py-2.5 pr-3 text-right">Zużycie</th>
                  <th className="py-2.5 pr-3 text-right">Koszt</th>
                  <th className="py-2.5 text-right">Usuń</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-b border-[#20252B]/8">
                    <td className="py-2.5 pr-3 font-mono text-[#4E5866]">{e.date}</td>
                    <td className="py-2.5 pr-3 font-bold text-[#20252B]">{e.carBrandModel}</td>
                    <td className="py-2.5 pr-3 text-[#4E5866]">{FUEL_META[e.fuelType].label}</td>
                    <td className="py-2.5 pr-3 text-right text-[#20252B]">{e.distanceKm} km</td>
                    <td className="py-2.5 pr-3 text-right font-bold text-[#20252B]">
                      {e.consumptionPer100.toFixed(2)} {FUEL_META[e.fuelType].unit}/100
                    </td>
                    <td className="py-2.5 pr-3 text-right font-extrabold text-[#A94D0E]">
                      {fmtPln(e.totalCost)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(e.id)}
                        aria-label={`Usuń wpis z ${e.date}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4E5866] hover:bg-[#FEF3F2] hover:text-[#B42318] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CalculatorHistoryPanel
        calculator="fuel"
        lang="pl"
        currentTitle={`${carBrandModel || "Pojazd"} (${meta.label}) - ${distanceKm} km`}
        currentPrimaryLabel="Średnie zużycie"
        currentPrimaryValue={`${stats.consumptionPer100.toFixed(2)} ${meta.unit}/100 km`}
        currentMetrics={[
          {
            key: "consumptionPer100",
            labelPl: "Średnie zużycie",
            labelEn: "Avg consumption",
            value: Number(stats.consumptionPer100.toFixed(2)),
            unit: `${meta.unit}/100 km`,
            formatted: `${stats.consumptionPer100.toFixed(2)} ${meta.unit}/100 km`,
          },
          {
            key: "costPer100Km",
            labelPl: "Koszt 100 km",
            labelEn: "Cost per 100 km",
            value: Number(stats.costPer100Km.toFixed(2)),
            unit: "zł",
            formatted: fmtPln(stats.costPer100Km),
          },
          {
            key: "totalCost",
            labelPl: "Koszt tankowania",
            labelEn: "Total cost",
            value: Number(stats.totalCost.toFixed(2)),
            unit: "zł",
            formatted: fmtPln(stats.totalCost),
          },
        ]}
        currentInputs={{ carBrandModel, fuelType, distanceKm, amount, unitPrice }}
        onRestore={(saved) => {
          if (typeof saved.carBrandModel === "string") setCarBrandModel(saved.carBrandModel);
          if (saved.fuelType === "petrol" || saved.fuelType === "diesel" || saved.fuelType === "ev") {
            setFuelType(saved.fuelType);
          }
          if (typeof saved.distanceKm === "number") setDistanceKm(saved.distanceKm);
          if (typeof saved.amount === "number") setAmount(saved.amount);
          if (typeof saved.unitPrice === "number") setUnitPrice(saved.unitPrice);
        }}
      />

      {/* Off-screen A4 Monthly Report for PDF/JPG */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <div
          ref={exportRef}
          style={{ width: "794px", minHeight: "1123px", backgroundColor: "#FFFFFF", color: "#20252B", padding: "44px", fontFamily: "sans-serif" }}
        >
          <div style={{ fontSize: "20px", fontWeight: 800, borderBottom: "3px solid #E98636", paddingBottom: "10px" }}>
            RAPORT SPALANIA I TANKOWAŃ - {carBrandModel}
          </div>
          <div style={{ marginTop: "14px", fontSize: "12px", color: "#4E5866" }}>
            Łączny dystans: <strong>{entries.length > 0 ? totalLogKm : distanceKm} km</strong> ·
            Łączny koszt: <strong>{fmtPln(entries.length > 0 ? totalLogCost : stats.totalCost)}</strong> ·
            Średnie zużycie: <strong>{avgLogConsumption.toFixed(2)} {meta.unit}/100 km</strong>
          </div>
          <table style={{ width: "100%", marginTop: "20px", borderCollapse: "collapse", fontSize: "11px", border: "1px solid #D8D2C8" }}>
            <thead>
              <tr style={{ backgroundColor: "#F6F3EE", borderBottom: "1px solid #D8D2C8" }}>
                <th style={{ padding: "8px", textAlign: "left" }}>Data</th>
                <th style={{ padding: "8px", textAlign: "left" }}>Auto</th>
                <th style={{ padding: "8px", textAlign: "right" }}>Dystans</th>
                <th style={{ padding: "8px", textAlign: "right" }}>Zużycie</th>
                <th style={{ padding: "8px", textAlign: "right" }}>Koszt</th>
              </tr>
            </thead>
            <tbody>
              {(entries.length > 0
                ? entries
                : [
                    {
                      id: "cur",
                      date,
                      carBrandModel,
                      fuelType,
                      distanceKm,
                      amount,
                      unitPrice,
                      consumptionPer100: stats.consumptionPer100,
                      totalCost: stats.totalCost,
                    },
                  ]
              ).map((e) => (
                <tr key={e.id} style={{ borderBottom: "1px solid #E5E0D8" }}>
                  <td style={{ padding: "7px 8px" }}>{e.date}</td>
                  <td style={{ padding: "7px 8px", fontWeight: 600 }}>{e.carBrandModel}</td>
                  <td style={{ padding: "7px 8px", textAlign: "right" }}>{e.distanceKm} km</td>
                  <td style={{ padding: "7px 8px", textAlign: "right" }}>
                    {e.consumptionPer100.toFixed(2)} {FUEL_META[e.fuelType].unit}/100
                  </td>
                  <td style={{ padding: "7px 8px", textAlign: "right", fontWeight: 700 }}>
                    {fmtPln(e.totalCost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
