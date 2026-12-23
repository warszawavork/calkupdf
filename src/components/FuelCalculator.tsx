"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  Image as ImageIcon,
  Fuel,
  Zap,
  Plus,
  Trash2,
  Check,
  Printer,
  Save,
} from "lucide-react";
import { saveCalcToDesk } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

type FuelType = "petrol" | "diesel" | "ev";

interface FuelLogEntry {
  id: string;
  date: string;
  carBrandModel: string;
  fuelType: FuelType;
  distanceKm: number;
  amount: number; // L or kWh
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
  const exportRef = useRef<HTMLDivElement>(null);

  const [deskSaved, setDeskSaved] = useState(false);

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
  const consumptionPer100 = distanceKm > 0 ? (amount / distanceKm) * 100 : 0;
  const totalCost = amount * unitPrice;
  const costPer100Km = distanceKm > 0 ? (totalCost / distanceKm) * 100 : 0;

  const handleFuelTypeChange = (next: FuelType) => {
    setFuelType(next);
    setUnitPrice(FUEL_META[next].defaultPrice);
  };

  const handleSaveEntry = () => {
    const entry: FuelLogEntry = {
      id: String(Date.now()),
      date,
      carBrandModel: carBrandModel.trim() || "Moje auto",
      fuelType,
      distanceKm,
      amount,
      unitPrice,
      consumptionPer100: Math.round(consumptionPer100 * 100) / 100,
      totalCost: Math.round(totalCost * 100) / 100,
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
      // Ignore
    }
  };

  const handleDeleteEntry = (id: string) => {
    const next = entries.filter((e) => e.id !== id);
    setEntries(next);
    try {
      localStorage.setItem(FUEL_LOG_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const totalLogKm = entries.reduce((s, e) => s + e.distanceKm, 0);
  const totalLogCost = entries.reduce((s, e) => s + e.totalCost, 0);
  const avgLogConsumption =
    entries.length > 0
      ? entries.reduce((s, e) => s + e.consumptionPer100, 0) / entries.length
      : consumptionPer100;
  const avgCostPerKm = totalLogKm > 0 ? totalLogCost / totalLogKm : costPer100Km / 100;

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
      meta: `${consumptionPer100.toFixed(1)} ${meta.unit}/100 km · ${costPer100Km.toFixed(2)} zł/100 km`,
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
      await exportElementToPdf(
        exportRef.current,
        `dziennik_tankowan_${carBrandModel}`
      );
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(
        exportRef.current,
        `dziennik_tankowan_${carBrandModel}`
      );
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
            className="mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] shadow-xs hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F4F5F7]">
              Kalkulator Spalania i Dziennik Tankowań (Benzyna / Diesel / EV)
            </h1>
            <p className="text-sm text-slate-500 dark:text-[#9CA6B8]">
              Zapisuj każde tankowanie lub ładowanie w przeglądarce i raz w
              miesiącu pobierz gotowy raport A4 w PDF lub JPG.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveToDesk}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-slate-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            {deskSaved ? (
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
            title="Drukuj raport przez przeglądarkę"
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
            Raport JPG
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-amber-700 hover:to-orange-600"
          >
            <Download className="h-4 w-4" />
            Raport PDF A4
          </button>
        </div>
      </div>

      {/* Fuel Type Switcher */}
      <div className="mb-5 flex flex-wrap gap-2">
        {(["petrol", "diesel", "ev"] as FuelType[]).map((ft) => (
          <button
            key={ft}
            type="button"
            onClick={() => handleFuelTypeChange(ft)}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-all ${
              fuelType === ft
                ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-700 dark:text-[#C5CDD9] hover:border-amber-500"
            }`}
          >
            {ft === "ev" ? (
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Fuel className="h-3.5 w-3.5 text-amber-500" />
            )}
            {FUEL_META[ft].label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_360px]">
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-5 shadow-xs space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Marka i model auta
              </label>
              <input
                type="text"
                value={carBrandModel}
                onChange={(e) => setCarBrandModel(e.target.value)}
                placeholder="np. Toyota Corolla / Tesla Model 3"
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Data tankowania / ładowania
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Przejechany dystans (km)
              </label>
              <input
                type="number"
                min={1}
                value={distanceKm}
                onChange={(e) => setDistanceKm(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Ilość ({meta.unit})
              </label>
              <input
                type="number"
                min={0.1}
                step="0.1"
                value={amount}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                {meta.unitPriceLabel}
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={unitPrice}
                onChange={(e) => setUnitPrice(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveEntry}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
          >
            {savedNotice ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                Zapisano w dzienniku przeglądarki!
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Zapisz to tankowanie / ładowanie do dziennika
              </>
            )}
          </button>
        </section>

        <aside className="rounded-2xl border-2 border-slate-900 dark:border-[#E4AB52]/40 bg-white dark:bg-[#141923] p-6 shadow-sm space-y-4">
          <div className="text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
            Wynik bieżącego tankowania
          </div>
          <div className="rounded-xl bg-amber-50 dark:bg-[#DFB36B]/15 border border-amber-200 dark:border-[#E4AB52]/30 p-4 text-center">
            <div className="text-xs font-semibold text-amber-800 dark:text-[#F2D59B]">
              ŚREDNIE ZUŻYCIE
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-[#F4F5F7] mt-1">
              {consumptionPer100.toFixed(2)}{" "}
              <span className="text-base font-bold text-amber-700 dark:text-[#E4AB52]">
                {meta.unit}/100 km
              </span>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Koszt 100 km:</span>
              <strong>{costPer100Km.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <span className="font-semibold text-slate-800 dark:text-[#E6E9EF]">Koszt tankowania:</span>
              <strong className="text-amber-700 dark:text-[#E4AB52]">{totalCost.toFixed(2)} zł</strong>
            </div>
          </div>
        </aside>
      </div>

      {/* Saved Monthly Fuel Log (Retention Feature!) */}
      <section className="mt-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-[#E6E9EF]">
              Twój zapisany dziennik tankowań / ładowań ({entries.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#9CA6B8]">
              Wracaj przy kolejnym tankowaniu — dane zapisują się lokalnie, a
              raz w miesiącu pobierz gotowy raport PDF.
            </p>
          </div>
          {entries.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9]">
              <span>Łącznie: <strong className="tabular-nums">{totalLogKm} km</strong></span>
              <span>Koszt: <strong className="text-amber-700 dark:text-[#F5DCAB] tabular-nums">{totalLogCost.toFixed(2)} zł</strong></span>
              <span>Średnia: <strong className="tabular-nums">{avgLogConsumption.toFixed(2)}</strong></span>
              <span>Koszt/km: <strong className="tabular-nums">{avgCostPerKm.toFixed(2)} zł</strong></span>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1 text-[11px] font-bold text-slate-800 dark:text-[#F4F5F7] hover:border-amber-400 cursor-pointer"
              >
                <Download className="h-3 w-3" />
                CSV
              </button>
            </div>
          )}
        </div>

        {entries.length === 0 ? (
          <p className="text-xs text-slate-400">
            Brak zapisanych wpisów. Kliknij „Zapisz to tankowanie”, aby rozpocząć dziennik.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#9CA6B8]">
                  <th className="py-2 pr-3">Data</th>
                  <th className="py-2 pr-3">Auto</th>
                  <th className="py-2 pr-3">Napęd</th>
                  <th className="py-2 pr-3 text-right">Dystans</th>
                  <th className="py-2 pr-3 text-right">Zużycie</th>
                  <th className="py-2 pr-3 text-right">Koszt</th>
                  <th className="py-2 text-right">Usuń</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-mono">{e.date}</td>
                    <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-[#F4F5F7]">{e.carBrandModel}</td>
                    <td className="py-2 pr-3">{FUEL_META[e.fuelType].label}</td>
                    <td className="py-2 pr-3 text-right">{e.distanceKm} km</td>
                    <td className="py-2 pr-3 text-right font-semibold">
                      {e.consumptionPer100.toFixed(2)} {FUEL_META[e.fuelType].unit}/100
                    </td>
                    <td className="py-2 pr-3 text-right font-bold text-amber-700 dark:text-[#E4AB52]">
                      {e.totalCost.toFixed(2)} zł
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(e.id)}
                        className="text-slate-400 hover:text-red-600"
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

      {/* Off-screen A4 Monthly Report for PDF/JPG */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <div
          ref={exportRef}
          style={{ width: "794px", minHeight: "1123px", backgroundColor: "#FFFFFF", color: "#0F172A", padding: "44px", fontFamily: "sans-serif" }}
        >
          <div style={{ fontSize: "20px", fontWeight: 800, borderBottom: "2px solid #D97706", paddingBottom: "10px" }}>
            RAPORT SPALANIA I TANKOWAŃ — {carBrandModel}
          </div>
          <div style={{ marginTop: "14px", fontSize: "12px", color: "#475569" }}>
            Łączny dystans: <strong>{entries.length > 0 ? totalLogKm : distanceKm} km</strong> ·
            Łączny koszt: <strong>{(entries.length > 0 ? totalLogCost : totalCost).toFixed(2)} zł</strong> ·
            Średnie zużycie: <strong>{avgLogConsumption.toFixed(2)} {meta.unit}/100 km</strong>
          </div>
          <table style={{ width: "100%", marginTop: "20px", borderCollapse: "collapse", fontSize: "11px", border: "1px solid #CBD5E1" }}>
            <thead>
              <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1px solid #CBD5E1" }}>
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
                : [{ id: "cur", date, carBrandModel, fuelType, distanceKm, amount, unitPrice, consumptionPer100, totalCost }]
              ).map((e) => (
                <tr key={e.id} style={{ borderBottom: "1px solid #E2E8F0" }}>
                  <td style={{ padding: "7px 8px" }}>{e.date}</td>
                  <td style={{ padding: "7px 8px", fontWeight: 600 }}>{e.carBrandModel}</td>
                  <td style={{ padding: "7px 8px", textAlign: "right" }}>{e.distanceKm} km</td>
                  <td style={{ padding: "7px 8px", textAlign: "right" }}>
                    {e.consumptionPer100.toFixed(2)} {FUEL_META[e.fuelType].unit}/100
                  </td>
                  <td style={{ padding: "7px 8px", textAlign: "right", fontWeight: 700 }}>
                    {e.totalCost.toFixed(2)} zł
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
