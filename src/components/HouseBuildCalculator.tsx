"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Home as HomeIcon,
  Image as ImageIcon,
  Printer,
  Save,
} from "lucide-react";
import { saveCalcToDesk, stageOfferItemsForNavigation } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";

interface BudgetItem {
  id: string;
  stage: string;
  name: string;
  enabled: boolean;
  cost: number;
}

interface HouseBuildCalculatorProps {
  onBack: () => void;
  onTransferToOffer?: (items: OfferItem[]) => void;
}

const STORAGE_KEY = "calcupdf_house_budget_v1";

const DEFAULT_ITEMS: BudgetItem[] = [
  // 1. Działka i Papierologia
  { id: "land", stage: "1. Działka i papierologia", name: "Zakup działki budowlanej (z notariuszem)", enabled: true, cost: 220000 },
  { id: "arch", stage: "1. Działka i papierologia", name: "Projekt domu + adaptacja + architekt", enabled: true, cost: 16000 },
  { id: "geo", stage: "1. Działka i papierologia", name: "Geodeta (mapa, tyczenie, inwentaryzacja) + geolog", enabled: true, cost: 8500 },
  { id: "mgr", stage: "1. Działka i papierologia", name: "Kierownik budowy, pozwolenie, opłaty urzędowe", enabled: true, cost: 7500 },

  // 2. Przyłącza i Media
  { id: "power", stage: "2. Przyłącza i media", name: "Przyłącze prądu (skrzynka / ZK + przyłącze budowlane)", enabled: true, cost: 8000 },
  { id: "water", stage: "2. Przyłącza i media", name: "Przyłącze wody lub studnia głębinowa", enabled: true, cost: 14000 },
  { id: "sewage", stage: "2. Przyłącza i media", name: "Kanalizacja lub szambo / oczyszczalnia przydomowa", enabled: true, cost: 16000 },
  { id: "gas", stage: "2. Przyłącza i media", name: "Przyłącze gazu (opcjonalnie)", enabled: false, cost: 9000 },

  // 3. Fundament i Stan Surowy
  { id: "found", stage: "3. Fundament i stan surowy", name: "Fundamenty (ławy lub płyta fundamentowa)", enabled: true, cost: 75000 },
  { id: "shell", stage: "3. Fundament i stan surowy", name: "Ściany, strop, więźba i dach (Stan Surowy Otwarty)", enabled: true, cost: 210000 },
  { id: "windows", stage: "3. Fundament i stan surowy", name: "Okna, drzwi zewnętrzne, brama (Stan Surowy Zamknięty)", enabled: true, cost: 68000 },

  // 4. Instalacje wewnętrzne
  { id: "elec", stage: "4. Instalacje i tynki", name: "Instalacja elektryczna + rozdzielnica + alarm", enabled: true, cost: 32000 },
  { id: "hvac", stage: "4. Instalacje i tynki", name: "Hydraulika, podłogówka + pompa ciepła / kocioł + rekuperacja", enabled: true, cost: 85000 },
  { id: "plaster", stage: "4. Instalacje i tynki", name: "Tynki wewnętrzne i wylewki podłogowe", enabled: true, cost: 42000 },

  // 5. Elewacja i Wykończenie
  { id: "facade", stage: "5. Elewacja i wykończenie", name: "Ocieplenie budynku (styropian + elewacja + podbitka)", enabled: true, cost: 62000 },
  { id: "interior", stage: "5. Elewacja i wykończenie", name: "Wykończenie pod klucz (łazienki, podłogi, drzwi, kuchnia)", enabled: true, cost: 145000 },

  // 6. Ogrodzenie i Działka
  { id: "fence", stage: "6. Ogrodzenie i otoczenie", name: "Ogrodzenie (płot, brama z napędem, furtka)", enabled: true, cost: 34000 },
  { id: "paving", stage: "6. Ogrodzenie i otoczenie", name: "Kostka brukowa (podjazd, taras, opaska) + ogród", enabled: true, cost: 38000 },
];

export function HouseBuildCalculator({
  onBack,
  onTransferToOffer,
}: HouseBuildCalculatorProps) {
  const router = useRouter();
  const [projectName, setProjectName] = useState("Budowa domu jednorodzinnego");
  const [houseAreaM2, setHouseAreaM2] = useState(120);
  const [reservePct, setReservePct] = useState(10);
  const [items, setItems] = useState<BudgetItem[]>(DEFAULT_ITEMS);
  const [savedNotice, setSavedNotice] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.projectName) setProjectName(parsed.projectName);
          if (typeof parsed.houseAreaM2 === "number") setHouseAreaM2(parsed.houseAreaM2);
          if (typeof parsed.reservePct === "number") setReservePct(parsed.reservePct);
          if (Array.isArray(parsed.items)) setItems(parsed.items);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const saveBudget = () => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ projectName, houseAreaM2, reservePct, items })
      );
      const act = items.filter((i) => i.enabled);
      const sum = act.reduce((s, i) => s + (Number(i.cost) || 0), 0);
      const grand = sum * (1 + reservePct / 100);
      saveCalcToDesk({
        id: "calc-house",
        toolSlug: "house",
        title: `Budowa domu · ${projectName}`,
        meta: `${houseAreaM2} m² · Razem ${Math.round(grand).toLocaleString("pl-PL")} zł`,
        href: "/kalkulator-budowy-domu",
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2400);
    } catch {
      /* ignore */
    }
  };

  const updateItem = (id: string, patch: Partial<BudgetItem>) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, ...patch } : i))
    );
  };

  const stages = Array.from(new Set(items.map((i) => i.stage)));
  const activeItems = items.filter((i) => i.enabled);
  const baseTotal = activeItems.reduce((s, i) => s + (Number(i.cost) || 0), 0);
  const reserveAmount = (baseTotal * reservePct) / 100;
  const grandTotal = baseTotal + reserveAmount;
  const costPerM2 = houseAreaM2 > 0 ? grandTotal / houseAreaM2 : 0;

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `budzet_budowy_${projectName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `budzet_budowy_${projectName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleTransfer = () => {
    const offerItems: OfferItem[] = stages
      .map((st) => {
        const stageSum = items
          .filter((i) => i.stage === st && i.enabled)
          .reduce((a, b) => a + (Number(b.cost) || 0), 0);
        if (stageSum <= 0) return null;
        return {
          id: `house-${st}`,
          title: `${st} (${projectName})`,
          description: `Szacunek etapowy dla domu ${houseAreaM2} m² (+ rezerwa ${reservePct}% w kosztorysie)`,
          quantity: 1,
          unit: "etap",
          netPrice: Math.round(stageSum),
          vatRate: 8,
        };
      })
      .filter((x): x is OfferItem => x !== null);
    if (offerItems.length === 0) return;
    if (onTransferToOffer) {
      onTransferToOffer(offerItems);
    } else {
      stageOfferItemsForNavigation(offerItems);
      router.push("/generator-ofert?fromTransfer=1");
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 pb-28 sm:px-8 lg:pb-12">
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
              Kosztorys Inwestorski · 6 Etapów
            </div>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              Kalkulator Budowy Domu (Kompletny Kosztorys A4)
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#9CA6B8]">
              Działka, papierologia, media, fundament, stan surowy, wykończenie i płot — pobierz budżet PDF/JPG lub wyeksportuj do oferty.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={saveBudget}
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
            title="Drukuj kosztorys przez przeglądarkę"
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
            Pobierz Budżet PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        {/* LEFT: 6 Stages */}
        <div className="space-y-5">
          {/* Basic Params */}
          <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-5 shadow-xs grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Nazwa inwestycji
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Powierzchnia użytkowa domu (m²)
              </label>
              <input
                type="number"
                min={20}
                value={houseAreaM2}
                onChange={(e) => setHouseAreaM2(parseFloat(e.target.value) || 1)}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Rezerwa na nieprzewidziane (%)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={reservePct}
                onChange={(e) => setReservePct(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm"
              />
            </div>
          </section>

          {stages.map((stage) => {
            const stageItems = items.filter((i) => i.stage === stage);
            const stageSum = stageItems
              .filter((i) => i.enabled)
              .reduce((s, i) => s + (Number(i.cost) || 0), 0);
            return (
              <section
                key={stage}
                className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-5 shadow-xs"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-[#E6E9EF]">
                    {stage}
                  </h2>
                  <span className="text-xs font-extrabold text-amber-700 dark:text-[#E4AB52]">
                    {stageSum.toLocaleString("pl-PL")} zł
                  </span>
                </div>
                <div className="space-y-2">
                  {stageItems.map((item) => (
                    <div
                      key={item.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                        item.enabled
                          ? "border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#141923]"
                          : "border-slate-100 dark:border-white/[0.05] bg-slate-50/30 dark:bg-[#0F131B]/60 opacity-55"
                      }`}
                    >
                      <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-[#E6E9EF]">
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={(e) =>
                            updateItem(item.id, { enabled: e.target.checked })
                          }
                          className="rounded border-slate-300 dark:border-white/15"
                        />
                        <span>{item.name}</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          step="500"
                          disabled={!item.enabled}
                          value={item.cost}
                          onChange={(e) =>
                            updateItem(item.id, {
                              cost: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-28 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1 text-right text-sm font-bold text-slate-900 dark:text-[#F4F5F7] disabled:bg-slate-100"
                        />
                        <span className="text-xs text-slate-500 dark:text-[#9CA6B8]">zł</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* RIGHT: Sticky Investment Summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-6 text-white shadow-xl ring-1 ring-inset ring-white/10">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300 mb-3">
              <HomeIcon className="h-4 w-4" />
              Podsumowanie inwestycji
            </div>
            <div className="text-3xl font-extrabold tracking-tight text-white">
              {Math.round(grandTotal).toLocaleString("pl-PL")} zł
            </div>
            <div className="mt-1 text-xs text-slate-300">
              Średnio:{" "}
              <strong className="text-amber-300">
                {Math.round(costPerM2).toLocaleString("pl-PL")} zł / m²
              </strong>{" "}
              (dla {houseAreaM2} m²)
            </div>

            <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Suma wybranych etapów ({activeItems.length}):</span>
                <strong className="text-white">
                  {Math.round(baseTotal).toLocaleString("pl-PL")} zł
                </strong>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Rezerwa bezpieczeństwa ({reservePct}%):</span>
                <strong className="text-amber-300">
                  +{Math.round(reserveAmount).toLocaleString("pl-PL")} zł
                </strong>
              </div>
            </div>

            {/* Per-stage mini bars */}
            <div className="mt-5 space-y-2 border-t border-white/10 pt-4">
              {stages.map((st) => {
                const sum = items
                  .filter((i) => i.stage === st && i.enabled)
                  .reduce((a, b) => a + b.cost, 0);
                const pct = baseTotal > 0 ? (sum / baseTotal) * 100 : 0;
                return (
                  <div key={st}>
                    <div className="flex justify-between text-[10.5px] text-slate-300 mb-0.5">
                      <span className="truncate pr-2">{st}</span>
                      <span className="font-mono font-semibold text-white">
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-amber-500 transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleTransfer}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-500 transition-colors"
            >
              Przenieś wybrane etapy do Oferty A4
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </aside>
      </div>

      {/* Off-screen A4 PDF/JPG export */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <div
          ref={exportRef}
          style={{ width: "794px", minHeight: "1123px", backgroundColor: "#FFFFFF", color: "#0F172A", padding: "36px 44px", fontFamily: "sans-serif" }}
        >
          <div style={{ fontSize: "20px", fontWeight: 800, borderBottom: "2px solid #D97706", paddingBottom: "10px" }}>
            KOSZTORYS BUDOWY DOMU — {projectName} ({houseAreaM2} m²)
          </div>
          <table style={{ width: "100%", marginTop: "16px", borderCollapse: "collapse", fontSize: "10.5px", border: "1px solid #CBD5E1" }}>
            <thead>
              <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1px solid #CBD5E1" }}>
                <th style={{ padding: "6px 8px", textAlign: "left" }}>Etap</th>
                <th style={{ padding: "6px 8px", textAlign: "left" }}>Pozycja</th>
                <th style={{ padding: "6px 8px", textAlign: "right" }}>Koszt (zł)</th>
              </tr>
            </thead>
            <tbody>
              {activeItems.map((i) => (
                <tr key={i.id} style={{ borderBottom: "1px solid #E2E8F0" }}>
                  <td style={{ padding: "5px 8px", color: "#64748B" }}>{i.stage}</td>
                  <td style={{ padding: "5px 8px", fontWeight: 600 }}>{i.name}</td>
                  <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 700 }}>
                    {i.cost.toLocaleString("pl-PL")} zł
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: "16px", padding: "12px 16px", border: "1.5px solid #0F172A", borderRadius: "6px", fontSize: "13px" }}>
            <div>Suma etapów: <strong>{Math.round(baseTotal).toLocaleString("pl-PL")} zł</strong> · Rezerwa ({reservePct}%): <strong>{Math.round(reserveAmount).toLocaleString("pl-PL")} zł</strong></div>
            <div style={{ fontSize: "18px", fontWeight: 800, color: "#D97706", marginTop: "6px" }}>
              RAZEM INWESTYCJA: {Math.round(grandTotal).toLocaleString("pl-PL")} zł ({Math.round(costPerM2).toLocaleString("pl-PL")} zł / m²)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
