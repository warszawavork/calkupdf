"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Home as HomeIcon } from "lucide-react";
import { CalculatorHeader } from "@/components/calculators/CalculatorHeader";
import { CalculatorHistoryPanel } from "@/components/CalculatorHistoryPanel";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { computeHouseBudget } from "@/lib/constructionMath";
import { formatCurrency } from "@/lib/formatters";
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

const fmtIntPln = (value: number) =>
  formatCurrency("PLN", Math.round(value), { alwaysTwoDecimals: false });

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

  const stages = Array.from(new Set(items.map((i) => i.stage)));
  const activeItems = items.filter((i) => i.enabled);
  const { baseTotal, reservePctClamped, reserveAmount, grandTotal, costPerM2 } =
    computeHouseBudget(items, houseAreaM2, reservePct);

  const saveBudget = () => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ projectName, houseAreaM2, reservePct, items })
      );
      saveCalcToDesk({
        id: "calc-house",
        toolSlug: "house",
        title: `Budowa domu · ${projectName}`,
        meta: `${houseAreaM2} m² · Razem ${fmtIntPln(grandTotal)}`,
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
          .reduce((a, b) => a + Math.max(0, Number(b.cost) || 0), 0);
        if (stageSum <= 0) return null;
        return {
          id: `house-${st}`,
          title: `${st} (${projectName})`,
          description: `Szacunek etapowy dla domu ${houseAreaM2} m² (+ rezerwa ${reservePctClamped}% w kosztorysie)`,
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
      <CalculatorHeader
        eyebrow="Kosztorys Inwestorski · 6 Etapów"
        title="Kalkulator Budowy Domu (Kompletny Kosztorys A4)"
        description="Działka, papierologia, media, fundament, stan surowy, wykończenie i płot - pobierz budżet PDF/JPG lub wyeksportuj etapy do oferty."
        onBack={onBack}
        onSave={saveBudget}
        saved={savedNotice}
        onExportJPG={handleExportJPG}
        onExportPDF={handleExportPDF}
        pdfLabel="Pobierz PDF A4"
        exporting={exporting}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        {/* LEFT: 6 Stages */}
        <div className="space-y-5 min-w-0">
          {/* Basic Params */}
          <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)] grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="house-project-name"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Nazwa inwestycji
              </label>
              <input
                id="house-project-name"
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="house-area-m2"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Powierzchnia użytkowa (m²)
              </label>
              <input
                id="house-area-m2"
                type="number"
                min={20}
                value={houseAreaM2}
                onChange={(e) => setHouseAreaM2(Math.max(1, parseFloat(e.target.value) || 1))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="house-reserve-pct"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Rezerwa na nieprzewidziane (%)
              </label>
              <input
                id="house-reserve-pct"
                type="number"
                min={0}
                max={30}
                value={reservePct}
                onChange={(e) => setReservePct(Math.max(0, Math.min(30, parseFloat(e.target.value) || 0)))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </section>

          {stages.map((stage) => {
            const stageItems = items.filter((i) => i.stage === stage);
            const stageSum = stageItems
              .filter((i) => i.enabled)
              .reduce((s, i) => s + Math.max(0, Number(i.cost) || 0), 0);
            return (
              <section
                key={stage}
                className="rounded-3xl border border-[#20252B]/10 bg-white p-5 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]"
              >
                <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-[#20252B]/8 pb-2.5">
                  <h2 className="text-sm font-extrabold tracking-tight text-[#20252B]">
                    {stage}
                  </h2>
                  <span className="text-xs font-extrabold text-[#A94D0E] tabular-nums">
                    {fmtIntPln(stageSum)}
                  </span>
                </div>
                <div className="space-y-2">
                  {stageItems.map((item) => (
                    <div
                      key={item.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-colors ${
                        item.enabled
                          ? "border-[#20252B]/10 bg-[#FAF8F4]"
                          : "border-[#20252B]/6 bg-[#FAF8F4]/40 opacity-60"
                      }`}
                    >
                      <label
                        htmlFor={`house-item-check-${item.id}`}
                        className="flex flex-1 min-w-[200px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[#20252B]"
                      >
                        <input
                          id={`house-item-check-${item.id}`}
                          type="checkbox"
                          checked={item.enabled}
                          onChange={(e) =>
                            updateItem(item.id, { enabled: e.target.checked })
                          }
                          className="h-4 w-4 rounded accent-[#20252B]"
                        />
                        <span>{item.name}</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <label htmlFor={`house-item-cost-${item.id}`} className="sr-only">
                          Koszt dla {item.name} (zł)
                        </label>
                        <input
                          id={`house-item-cost-${item.id}`}
                          type="number"
                          min={0}
                          step="500"
                          disabled={!item.enabled}
                          value={item.cost}
                          onChange={(e) =>
                            updateItem(item.id, {
                              cost: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="min-h-[40px] w-32 rounded-xl border border-[#20252B]/16 bg-white px-3 py-1.5 text-right text-sm font-extrabold text-[#20252B] tabular-nums disabled:bg-[#EFEBE3] focus:border-[#E98636] focus:outline-none"
                        />
                        <span className="text-xs font-semibold text-[#4E5866]">zł</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* RIGHT: Sticky Investment Summary */}
        <aside className="lg:sticky lg:top-24 space-y-4">
          <div className="rounded-3xl bg-[#20252B] p-6 text-white shadow-[0_18px_40px_-24px_rgba(32,37,43,0.45)]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[#F4B179] mb-3">
              <HomeIcon className="h-4 w-4" />
              Podsumowanie inwestycji
            </div>
            <div className="text-3xl font-extrabold tracking-tight text-white tabular-nums">
              {fmtIntPln(grandTotal)}
            </div>
            <div className="mt-1.5 text-xs text-white/80 tabular-nums">
              Średnio:{" "}
              <strong className="text-[#F4B179]">{fmtIntPln(costPerM2)} / m²</strong>{" "}
              (dla {houseAreaM2} m²)
            </div>

            <div className="mt-5 space-y-2 border-t border-white/12 pt-4 text-xs tabular-nums">
              <div className="flex justify-between text-white/80">
                <span>Suma wybranych etapów ({activeItems.length}):</span>
                <strong className="text-white">{fmtIntPln(baseTotal)}</strong>
              </div>
              <div className="flex justify-between text-white/80">
                <span>Rezerwa bezpieczeństwa ({reservePctClamped}%):</span>
                <strong className="text-[#F4B179]">+{fmtIntPln(reserveAmount)}</strong>
              </div>
            </div>

            {/* Per-stage mini bars (largest-remainder rounded so visible integers always sum to 100%) */}
            <div className="mt-5 space-y-2.5 border-t border-white/12 pt-4">
              {(() => {
                const rawStages = stages.map((st) => {
                  const sum = items
                    .filter((i) => i.stage === st && i.enabled)
                    .reduce((a, b) => a + Math.max(0, Number(b.cost) || 0), 0);
                  const exact = baseTotal > 0 ? (sum / baseTotal) * 100 : 0;
                  const floor = Math.floor(exact);
                  return { st, exact, floor, rem: exact - floor };
                });
                const totalFloor = rawStages.reduce((acc, s) => acc + s.floor, 0);
                let deficit = baseTotal > 0 ? Math.max(0, 100 - totalFloor) : 0;
                const sortedIdx = rawStages
                  .map((s, idx) => ({ idx, rem: s.rem }))
                  .sort((a, b) => b.rem - a.rem);
                const roundedPcts = rawStages.map((s) => s.floor);
                for (let k = 0; k < sortedIdx.length && deficit > 0; k += 1) {
                  roundedPcts[sortedIdx[k].idx] += 1;
                  deficit -= 1;
                }
                return rawStages.map((entry, idx) => {
                  const pct = roundedPcts[idx];
                  return (
                    <div key={entry.st}>
                      <div className="flex justify-between text-[11px] text-white/80 mb-1">
                        <span className="truncate pr-2">{entry.st}</span>
                        <span className="font-bold text-white tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                        <div
                          style={{ width: `${entry.exact}%` }}
                          className="h-full rounded-full bg-[#E98636] transition-all duration-300"
                        />
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            <button
              type="button"
              onClick={handleTransfer}
              className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#E98636] px-4 py-3 text-xs sm:text-sm font-bold text-[#20252B] transition-colors hover:bg-[#DF7928] cursor-pointer"
            >
              Przenieś wybrane etapy do Oferty A4
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Live Scaled A4 PDF Preview - standard CalcuPDF right-column document view */}
          <div className="mt-4 rounded-3xl border border-[#20252B]/12 bg-white p-4 shadow-[0_14px_34px_rgba(32,37,43,0.06)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-2.5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E]">
                  Podgląd dokumentu PDF A4
                </p>
                <p className="text-xs font-semibold text-[#20252B]">
                  Dokładny widok kosztorysu, który pobierzesz
                </p>
              </div>
              <span className="rounded-full bg-[#FAF8F4] border border-[#20252B]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#4E5866]">
                Na żywo
              </span>
            </div>
            <ScaledA4Preview>
              <div
                style={{ width: "794px", minHeight: "1123px", backgroundColor: "#FFFFFF", color: "#20252B", padding: "36px 44px", fontFamily: "sans-serif" }}
              >
                <div style={{ fontSize: "20px", fontWeight: 800, borderBottom: "3px solid #E98636", paddingBottom: "10px" }}>
                  KOSZTORYS BUDOWY DOMU - {projectName} ({houseAreaM2} m²)
                </div>
                <table style={{ width: "100%", marginTop: "16px", borderCollapse: "collapse", fontSize: "10.5px", border: "1px solid #D8D2C8" }}>
                  <thead>
                    <tr style={{ backgroundColor: "#F6F3EE", borderBottom: "1px solid #D8D2C8" }}>
                      <th style={{ padding: "6px 8px", textAlign: "left" }}>Etap</th>
                      <th style={{ padding: "6px 8px", textAlign: "left" }}>Pozycja</th>
                      <th style={{ padding: "6px 8px", textAlign: "right" }}>Koszt (zł)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeItems.map((i) => (
                      <tr key={`live-${i.id}`} style={{ borderBottom: "1px solid #E5E0D8" }}>
                        <td style={{ padding: "5px 8px", color: "#4E5866" }}>{i.stage}</td>
                        <td style={{ padding: "5px 8px", fontWeight: 600 }}>{i.name}</td>
                        <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                          {fmtIntPln(Math.max(0, Number(i.cost) || 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ marginTop: "16px", padding: "14px 16px", border: "1.5px solid #20252B", backgroundColor: "#FAF8F4", borderRadius: "8px", fontSize: "13px" }}>
                  <div>Suma etapów: <strong>{fmtIntPln(baseTotal)}</strong> · Rezerwa ({reservePctClamped}%): <strong>{fmtIntPln(reserveAmount)}</strong></div>
                  <div style={{ fontSize: "18px", fontWeight: 800, color: "#A94D0E", marginTop: "6px" }}>
                    RAZEM INWESTYCJA: {fmtIntPln(grandTotal)} ({fmtIntPln(costPerM2)} / m²)
                  </div>
                </div>
              </div>
            </ScaledA4Preview>
          </div>
        </aside>
      </div>

      <CalculatorHistoryPanel
        calculator="house"
        lang="pl"
        currentTitle={`${projectName || "Dom"} (${houseAreaM2} m²)`}
        currentPrimaryLabel="Razem inwestycja"
        currentPrimaryValue={fmtIntPln(grandTotal)}
        currentMetrics={[
          {
            key: "grandTotal",
            labelPl: "Razem inwestycja",
            labelEn: "Total investment",
            value: Math.round(grandTotal),
            unit: "zł",
            formatted: fmtIntPln(grandTotal),
          },
          {
            key: "costPerM2",
            labelPl: "Koszt za m²",
            labelEn: "Cost per m²",
            value: Math.round(costPerM2),
            unit: "zł/m²",
            formatted: `${fmtIntPln(costPerM2)}/m²`,
          },
          {
            key: "baseTotal",
            labelPl: "Suma etapów",
            labelEn: "Stages subtotal",
            value: Math.round(baseTotal),
            unit: "zł",
            formatted: fmtIntPln(baseTotal),
          },
          {
            key: "reserveAmount",
            labelPl: "Rezerwa",
            labelEn: "Reserve",
            value: Math.round(reserveAmount),
            unit: "zł",
            formatted: fmtIntPln(reserveAmount),
          },
        ]}
        currentInputs={{ projectName, houseAreaM2, reservePct, items }}
        onRestore={(saved) => {
          if (typeof saved.projectName === "string") setProjectName(saved.projectName);
          if (typeof saved.houseAreaM2 === "number") setHouseAreaM2(saved.houseAreaM2);
          if (typeof saved.reservePct === "number") setReservePct(saved.reservePct);
          if (Array.isArray(saved.items)) setItems(saved.items as BudgetItem[]);
        }}
      />

      {/* Off-screen A4 PDF/JPG export */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <div
          ref={exportRef}
          style={{ width: "794px", minHeight: "1123px", backgroundColor: "#FFFFFF", color: "#20252B", padding: "36px 44px", fontFamily: "sans-serif" }}
        >
          <div style={{ fontSize: "20px", fontWeight: 800, borderBottom: "3px solid #E98636", paddingBottom: "10px" }}>
            KOSZTORYS BUDOWY DOMU - {projectName} ({houseAreaM2} m²)
          </div>
          <table style={{ width: "100%", marginTop: "16px", borderCollapse: "collapse", fontSize: "10.5px", border: "1px solid #D8D2C8" }}>
            <thead>
              <tr style={{ backgroundColor: "#F6F3EE", borderBottom: "1px solid #D8D2C8" }}>
                <th style={{ padding: "6px 8px", textAlign: "left" }}>Etap</th>
                <th style={{ padding: "6px 8px", textAlign: "left" }}>Pozycja</th>
                <th style={{ padding: "6px 8px", textAlign: "right" }}>Koszt (zł)</th>
              </tr>
            </thead>
            <tbody>
              {activeItems.map((i) => (
                <tr key={i.id} style={{ borderBottom: "1px solid #E5E0D8" }}>
                  <td style={{ padding: "5px 8px", color: "#4E5866" }}>{i.stage}</td>
                  <td style={{ padding: "5px 8px", fontWeight: 600 }}>{i.name}</td>
                  <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                    {fmtIntPln(Math.max(0, Number(i.cost) || 0))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: "16px", padding: "14px 16px", border: "1.5px solid #20252B", backgroundColor: "#FAF8F4", borderRadius: "8px", fontSize: "13px" }}>
            <div>Suma etapów: <strong>{fmtIntPln(baseTotal)}</strong> · Rezerwa ({reservePctClamped}%): <strong>{fmtIntPln(reserveAmount)}</strong></div>
            <div style={{ fontSize: "18px", fontWeight: 800, color: "#A94D0E", marginTop: "6px" }}>
              RAZEM INWESTYCJA: {fmtIntPln(grandTotal)} ({fmtIntPln(costPerM2)} / m²)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
