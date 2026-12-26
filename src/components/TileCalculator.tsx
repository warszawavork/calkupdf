"use client";

import React, { useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  Download,
  Grid2x2,
  Image as ImageIcon,
  Info,
  Plus,
  Trash2,
} from "lucide-react";
import { CalculatorHeader } from "@/components/calculators/CalculatorHeader";
import { CalculatorHistoryPanel } from "@/components/CalculatorHistoryPanel";
import { computeTileNeeds } from "@/lib/constructionMath";
import { formatCurrency } from "@/lib/formatters";
import { buildCalcScenarioId, saveCalcToDesk } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";
import { AdSlot } from "./AdSlot";

const RoomVisualizer3D = dynamic(
  () => import("./RoomVisualizer3D").then((m) => m.RoomVisualizer3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[240px] items-center justify-center rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] text-xs font-semibold text-[#4E5866]">
        Ładowanie podglądu 3D pomieszczenia…
      </div>
    ),
  }
);

interface Surface {
  id: string;
  name: string;
  widthM: number;
  heightM: number;
  deductM2: number;
}

interface TileCalculatorProps {
  onBack: () => void;
  onTransferToOffer: (items: OfferItem[]) => void;
}

const TILE_PRESETS = [
  { label: "60 × 60 cm", w: 60, h: 60, boxM2: 1.44 },
  { label: "60 × 120 cm", w: 60, h: 120, boxM2: 1.44 },
  { label: "30 × 60 cm", w: 30, h: 60, boxM2: 1.08 },
  { label: "30 × 30 cm", w: 30, h: 30, boxM2: 1.0 },
];

const fmtIntPln = (value: number) =>
  formatCurrency("PLN", Math.round(value), { alwaysTwoDecimals: false });

export function TileCalculator({
  onBack,
  onTransferToOffer,
}: TileCalculatorProps) {
  const [projectName, setProjectName] = useState("Łazienka główna");
  const [activeSurfaceId, setActiveSurfaceId] = useState<string | null>("s1");
  const [surfaces, setSurfaces] = useState<Surface[]>([
    { id: "s1", name: "Ściana 1", widthM: 3.2, heightM: 2.6, deductM2: 1.6 },
    { id: "s2", name: "Ściana 2", widthM: 2.4, heightM: 2.6, deductM2: 0 },
    { id: "s3", name: "Ściana 3", widthM: 3.2, heightM: 2.6, deductM2: 0 },
    { id: "s4", name: "Ściana 4", widthM: 2.4, heightM: 2.6, deductM2: 0.8 },
    { id: "s5", name: "Podłoga", widthM: 3.2, heightM: 2.4, deductM2: 0 },
  ]);

  const [tileWidthCm, setTileWidthCm] = useState(60);
  const [tileHeightCm, setTileHeightCm] = useState(60);
  const [wastePercent, setWastePercent] = useState(10);
  const [boxAreaM2, setBoxAreaM2] = useState(1.44);
  const [pricePerM2, setPricePerM2] = useState(129);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [uiError, setUiError] = useState<string | null>(null);

  const exportRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(1);

  const calc = computeTileNeeds({
    surfaces,
    tileWidthCm,
    tileHeightCm,
    wastePercent,
    boxAreaM2,
    pricePerM2,
  });

  const surfaceRows = surfaces.map((s, idx) => ({
    ...s,
    raw: calc.surfaceRows[idx]?.raw ?? 0,
    net: calc.surfaceRows[idx]?.net ?? 0,
  }));

  const addSurface = () => {
    const id = `surf-${nextIdRef.current++}`;
    setSurfaces((prev) => [
      ...prev,
      {
        id,
        name: `Ściana ${prev.length + 1}`,
        widthM: 2.5,
        heightM: 2.6,
        deductM2: 0,
      },
    ]);
  };

  const updateSurface = (id: string, patch: Partial<Surface>) => {
    setSurfaces((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const removeSurface = (id: string) => {
    setSurfaces((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSaveToDesk = () => {
    saveCalcToDesk({
      id: buildCalcScenarioId("tiles", projectName),
      toolSlug: "tiles",
      title: `Płytki · ${projectName || "Projekt"}`,
      meta: `${calc.boxesNeeded} paczek (${calc.purchasedM2.toFixed(1)} m²) · Klej ${calc.glueBags25kg} worków`,
      href: "/kalkulator-plytek",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setUiError(null);
    handleSaveToDesk();
    setExporting("pdf");
    try {
      await exportElementToPdf(
        exportRef.current,
        `kalkulator_plytek_${projectName}`
      );
    } catch (err) {
      console.error(err);
      setUiError("Nie udało się wygenerować PDF. Spróbuj ponownie.");
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setUiError(null);
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(
        exportRef.current,
        `kalkulator_plytek_${projectName}`
      );
    } catch (err) {
      console.error(err);
      setUiError("Nie udało się wygenerować JPG. Spróbuj ponownie.");
    } finally {
      setExporting(null);
    }
  };

  const handleSendToOffer = () => {
    const baseId = nextIdRef.current;
    nextIdRef.current += 2;
    const items: OfferItem[] = [
      {
        id: `tile-${baseId}`,
        title: `Płytki ${tileWidthCm}×${tileHeightCm} cm - ${projectName}`,
        description: `Powierzchnia netto ${calc.totalNetM2.toFixed(2)} m² + odpad ${wastePercent}% = ${calc.boxesNeeded} paczek (${calc.purchasedM2.toFixed(2)} m²)`,
        quantity: Number(calc.purchasedM2.toFixed(2)),
        unit: "m²",
        netPrice: pricePerM2 > 0 ? pricePerM2 : 120,
        vatRate: 23,
      },
      {
        id: `tile-${baseId + 1}`,
        title: "Klej do płytek i fuga (materiały montażowe)",
        description: `Szacunkowo ok. ${calc.glueBags25kg} worków kleju (25 kg) oraz ${calc.groutKg} kg fugi`,
        quantity: calc.glueBags25kg,
        unit: "worków",
        netPrice: 55,
        vatRate: 23,
      },
    ];
    onTransferToOffer(items);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      <CalculatorHeader
        eyebrow="Wykończenie wnętrz · Podgląd 3D i lista zakupów"
        title="Kalkulator Płytek → PDF / JPG"
        description="Policz metraż, odpad, paczki, klej i fugę - potem pobierz gotową listę zakupów w PDF/JPG lub przenieś prosto do oferty."
        onBack={onBack}
        onSave={handleSaveToDesk}
        saved={savedNotice}
        onExportJPG={handleExportJPG}
        jpgLabel="Pobierz JPG"
        onExportPDF={handleExportPDF}
        pdfLabel="Pobierz PDF A4"
        exporting={exporting}
      />

      {uiError && (
        <div
          role="alert"
          className="mb-5 inline-flex items-center gap-3 rounded-xl border border-[#F1C9A3] bg-[#FDF1E5] px-4 py-2.5 text-xs font-semibold text-[#A94D0E]"
        >
          <span>{uiError}</span>
          <button
            type="button"
            onClick={() => setUiError(null)}
            className="underline cursor-pointer"
          >
            Zamknij
          </button>
        </div>
      )}

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
        {/* LEFT: Inputs */}
        <div className="space-y-5 min-w-0">
          {/* Project Name & Surfaces */}
          <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold tracking-tight text-[#20252B]">
                  1. Powierzchnie (ściany i podłoga)
                </h2>
                <p className="mt-0.5 text-xs text-[#4E5866]">
                  Podaj szerokość i wysokość w metrach. Opcjonalnie odejmij otwory (np. drzwi 1,6 m², okno).
                </p>
              </div>
              <button
                type="button"
                onClick={addSurface}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#2E353E] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#E98636]" />
                Dodaj ścianę / podłogę
              </button>
            </div>

            <div className="mb-4">
              <label
                htmlFor="tile-project-name"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Nazwa pomieszczenia / projektu (na wydruk PDF)
              </label>
              <input
                id="tile-project-name"
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="min-h-[44px] w-full max-w-md rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-2.5">
              {surfaceRows.map((s) => (
                <div
                  key={s.id}
                  onClick={() => setActiveSurfaceId(s.id)}
                  className={`grid grid-cols-1 gap-2.5 rounded-2xl border p-3 sm:grid-cols-[1fr_92px_92px_100px_76px_40px] items-end transition-colors ${
                    activeSurfaceId === s.id
                      ? "border-[#E98636] bg-[#FDF1E5]/65"
                      : "border-[#20252B]/10 bg-[#FAF8F4] hover:border-[#20252B]/25"
                  }`}
                >
                  <div>
                    <label
                      htmlFor={`tile-surf-name-${s.id}`}
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Nazwa
                    </label>
                    <input
                      id={`tile-surf-name-${s.id}`}
                      type="text"
                      value={s.name}
                      onChange={(e) => updateSurface(s.id, { name: e.target.value })}
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-medium text-[#20252B] focus:border-[#E98636] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`tile-surf-w-${s.id}`}
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Szer. (m)
                    </label>
                    <input
                      id={`tile-surf-w-${s.id}`}
                      type="number"
                      min={0}
                      step="0.05"
                      value={s.widthM}
                      onChange={(e) =>
                        updateSurface(s.id, { widthM: Math.max(0, parseFloat(e.target.value) || 0) })
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`tile-surf-h-${s.id}`}
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Wys./Dł. (m)
                    </label>
                    <input
                      id={`tile-surf-h-${s.id}`}
                      type="number"
                      min={0}
                      step="0.05"
                      value={s.heightM}
                      onChange={(e) =>
                        updateSurface(s.id, { heightM: Math.max(0, parseFloat(e.target.value) || 0) })
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`tile-surf-ded-${s.id}`}
                      className="mb-1 block text-[11px] font-bold text-[#4E5866]"
                    >
                      Otwory (-m²)
                    </label>
                    <input
                      id={`tile-surf-ded-${s.id}`}
                      type="number"
                      min={0}
                      step="0.1"
                      value={s.deductM2}
                      onChange={(e) =>
                        updateSurface(s.id, { deductM2: Math.max(0, parseFloat(e.target.value) || 0) })
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#20252B]/16 bg-white px-2.5 py-1.5 text-sm font-bold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none"
                    />
                  </div>
                  <div className="pb-2 text-right text-xs font-extrabold text-[#20252B] tabular-nums">
                    {s.net.toFixed(2).replace(".", ",")} m²
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeSurface(s.id);
                    }}
                    aria-label={`Usuń ${s.name}`}
                    title={`Usuń ${s.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#20252B]/12 bg-white text-[#4E5866] transition-colors hover:border-[#B42318]/40 hover:bg-[#FEF3F2] hover:text-[#B42318] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Tile format, waste & box */}
          <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)]">
            <h2 className="mb-4 text-sm font-extrabold tracking-tight text-[#20252B]">
              2. Format płytki, odpad i paczka
            </h2>

            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Popularne formaty płytek">
              {TILE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={tileWidthCm === p.w && tileHeightCm === p.h}
                  onClick={() => {
                    setTileWidthCm(p.w);
                    setTileHeightCm(p.h);
                    setBoxAreaM2(p.boxM2);
                  }}
                  className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    tileWidthCm === p.w && tileHeightCm === p.h
                      ? "border-[#20252B] bg-[#20252B] text-white"
                      : "border-[#20252B]/12 bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              <div>
                <label
                  htmlFor="tile-width-cm"
                  className="mb-1.5 block text-xs font-bold text-[#4E5866]"
                >
                  Szer. płytki (cm)
                </label>
                <input
                  id="tile-width-cm"
                  type="number"
                  min={1}
                  value={tileWidthCm}
                  onChange={(e) => setTileWidthCm(Math.max(1, parseFloat(e.target.value) || 1))}
                  className="min-h-[42px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="tile-height-cm"
                  className="mb-1.5 block text-xs font-bold text-[#4E5866]"
                >
                  Wys. płytki (cm)
                </label>
                <input
                  id="tile-height-cm"
                  type="number"
                  min={1}
                  value={tileHeightCm}
                  onChange={(e) => setTileHeightCm(Math.max(1, parseFloat(e.target.value) || 1))}
                  className="min-h-[42px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="tile-waste-pct"
                  className="mb-1.5 block text-xs font-bold text-[#4E5866]"
                >
                  Odpad (%)
                </label>
                <input
                  id="tile-waste-pct"
                  type="number"
                  min={0}
                  max={40}
                  value={wastePercent}
                  onChange={(e) =>
                    setWastePercent(Math.max(0, Math.min(40, parseFloat(e.target.value) || 0)))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="tile-box-m2"
                  className="mb-1.5 block text-xs font-bold text-[#4E5866]"
                >
                  m² w paczce
                </label>
                <input
                  id="tile-box-m2"
                  type="number"
                  min={0.1}
                  step="0.01"
                  value={boxAreaM2}
                  onChange={(e) => setBoxAreaM2(Math.max(0.1, parseFloat(e.target.value) || 0.1))}
                  className="min-h-[42px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="tile-price-m2"
                  className="mb-1.5 block text-xs font-bold text-[#4E5866]"
                >
                  Cena (zł/m²)
                </label>
                <input
                  id="tile-price-m2"
                  type="number"
                  min={0}
                  step="1"
                  value={pricePerM2}
                  onChange={(e) => setPricePerM2(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="min-h-[42px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Guide & FAQ */}
          <section className="rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#20252B]">
              <Info className="h-4 w-4 text-[#A94D0E]" />
              Jak poprawnie policzyć płytki z odpadem? (Poradnik)
            </div>
            <div className="grid grid-cols-1 gap-4 text-xs text-[#4E5866] leading-relaxed sm:grid-cols-2">
              <div>
                <h3 className="font-bold text-[#20252B] mb-1">
                  Jaki zapas (odpad %) wybrać?
                </h3>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong className="text-[#20252B]">10%</strong> - standardowe układanie proste (najczęstszy wybór).
                  </li>
                  <li>
                    <strong className="text-[#20252B]">15%</strong> - układanie w karo, jodełkę lub w małych łazienkach z dużą liczbą docinek.
                  </li>
                  <li>
                    <strong className="text-[#20252B]">5-7%</strong> - duże, proste powierzchnie bez wnęk.
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-[#20252B] mb-1">
                  Dlaczego warto kupić pełne paczki?
                </h3>
                <p>
                  Sklepy budowlane sprzedają płytki na pełne opakowania. Zawsze warto zostawić 2-3 zapasowe płytki z tej samej partii (tonacji i kalibru) na ewentualne naprawy w przyszłości.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT: Sticky 3D Room Visualizer + Live Summary Card */}
        <aside className="lg:sticky lg:top-24 space-y-4">
          <RoomVisualizer3D
            surfaces={surfaces}
            activeSurfaceId={activeSurfaceId}
            onSelectSurface={setActiveSurfaceId}
            tileWidthCm={tileWidthCm}
            tileHeightCm={tileHeightCm}
          />

          <div className="rounded-3xl border border-[#20252B]/10 bg-white p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)]">
            <div className="mb-4 flex items-center gap-2 text-sm font-extrabold text-[#20252B]">
              <Grid2x2 className="h-4 w-4 text-[#A94D0E]" />
              Podsumowanie kalkulacji
            </div>

            <div className="rounded-2xl border border-[#F1C9A3] bg-[#FDF1E5] p-5 text-center mb-4">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A94D0E]">
                Liczba paczek do zakupu
              </div>
              <div className="mt-1 text-4xl font-extrabold text-[#20252B] tabular-nums">
                {calc.boxesNeeded}{" "}
                <span className="text-lg font-bold text-[#A94D0E]">paczek</span>
              </div>
              <div className="mt-1 text-xs text-[#4E5866] tabular-nums">
                łącznie <strong className="text-[#20252B]">{calc.purchasedM2.toFixed(2).replace(".", ",")} m²</strong> (w tym zapas{" "}
                {wastePercent}%)
              </div>
            </div>

            <div className="space-y-2.5 text-sm border-b border-[#20252B]/10 pb-4 mb-4 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Powierzchnia netto:</span>
                <strong className="text-[#20252B]">{calc.totalNetM2.toFixed(2).replace(".", ",")} m²</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Z odpadem (+{wastePercent}%):</span>
                <strong className="text-[#20252B]">{calc.totalWithWasteM2.toFixed(2).replace(".", ",")} m²</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Liczba płytek:</span>
                <strong className="text-[#20252B]">ok. {calc.tilesCount} szt.</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Klej (szac. 5 kg/m²):</span>
                <strong className="text-[#20252B]">{calc.glueBags25kg} worków (25 kg)</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Fuga (szacunkowo):</span>
                <strong className="text-[#20252B]">ok. {calc.groutKg} kg</strong>
              </div>
              {pricePerM2 > 0 && (
                <div className="flex justify-between pt-2 border-t border-[#20252B]/8">
                  <span className="font-bold text-[#20252B]">Szacowany koszt płytek:</span>
                  <strong className="text-[#A94D0E]">{fmtIntPln(calc.estimatedCost)}</strong>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleSendToOffer}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-4 py-3 text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(32,37,43,0.45)] transition-colors hover:bg-[#2E353E] cursor-pointer"
              >
                Przenieś wynik do Generatora Ofert
                <ArrowRight className="h-4 w-4 text-[#E98636]" />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportPDF}
                  disabled={exporting !== null}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#E98636] px-3 py-2 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#DF7928] disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Lista PDF
                </button>
                <button
                  type="button"
                  onClick={handleExportJPG}
                  disabled={exporting !== null}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] disabled:opacity-50 cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-[#4E5866]" />
                  Lista JPG
                </button>
              </div>
            </div>
          </div>

          <AdSlot variant="rectangle" slotId="tile-sidebar-rect" />
        </aside>
      </div>

      <CalculatorHistoryPanel
        calculator="tiles"
        lang="pl"
        currentTitle={projectName.trim() || "Kalkulacja płytek 3D"}
        currentPrimaryLabel="Liczba paczek"
        currentPrimaryValue={`${calc.boxesNeeded} paczek`}
        currentMetrics={[
          { key: "netArea", labelPl: "Powierzchnia netto", labelEn: "Net area", value: Number(calc.totalNetM2.toFixed(2)), unit: "m²", formatted: `${calc.totalNetM2.toFixed(2)} m²` },
          { key: "withWaste", labelPl: "Z zapasem na docinki", labelEn: "With waste", value: Number(calc.totalWithWasteM2.toFixed(2)), unit: "m²", formatted: `${calc.totalWithWasteM2.toFixed(2)} m²` },
          { key: "boxes", labelPl: "Liczba paczek", labelEn: "Boxes", value: calc.boxesNeeded, unit: "paczek", formatted: `${calc.boxesNeeded} paczek` },
          { key: "cost", labelPl: "Szacowany koszt", labelEn: "Estimated cost", value: Math.round(calc.estimatedCost), unit: "PLN", formatted: fmtIntPln(calc.estimatedCost) },
        ]}
        currentInputs={{ projectName, tileWidthCm, tileHeightCm, wastePercent, boxAreaM2, pricePerM2, surfaces }}
        onRestore={(saved) => {
          if (typeof saved.projectName === "string") setProjectName(saved.projectName);
          if (typeof saved.tileWidthCm === "number") setTileWidthCm(saved.tileWidthCm);
          if (typeof saved.tileHeightCm === "number") setTileHeightCm(saved.tileHeightCm);
          if (typeof saved.wastePercent === "number") setWastePercent(saved.wastePercent);
          if (typeof saved.boxAreaM2 === "number") setBoxAreaM2(saved.boxAreaM2);
          if (typeof saved.pricePerM2 === "number") setPricePerM2(saved.pricePerM2);
          if (Array.isArray(saved.surfaces) && saved.surfaces.length > 0) {
            setSurfaces(saved.surfaces as Surface[]);
          }
        }}
      />

      {/* Off-screen A4 Shopping List / Calculation Sheet */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <div
          ref={exportRef}
          style={{
            width: "794px",
            minHeight: "1123px",
            backgroundColor: "#FFFFFF",
            color: "#20252B",
            fontFamily:
              'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ height: "7px", backgroundColor: "#E98636" }} />
          <div style={{ padding: "36px 48px", flex: 1 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                borderBottom: "2px solid #20252B",
                paddingBottom: "18px",
              }}
            >
              <div>
                <div style={{ fontSize: "22px", fontWeight: 800 }}>
                  KALKULACJA PŁYTEK I LISTA ZAKUPÓW
                </div>
                <div
                  style={{
                    fontSize: "13px",
                    color: "#A94D0E",
                    fontWeight: 700,
                    marginTop: "4px",
                  }}
                >
                  Projekt: {projectName}
                </div>
              </div>
              <div
                style={{
                  backgroundColor: "#20252B",
                  color: "#FFFFFF",
                  fontSize: "11px",
                  fontWeight: 700,
                  padding: "6px 14px",
                  borderRadius: "6px",
                }}
              >
                CALCUPDF.COM
              </div>
            </div>

            <div
              style={{
                marginTop: "22px",
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: "14px",
              }}
            >
              <div
                style={{
                  border: "1.5px solid #E98636",
                  borderRadius: "8px",
                  padding: "14px",
                  backgroundColor: "#FDF1E5",
                }}
              >
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#A94D0E" }}>
                  DO ZAKUPU (PACZKI)
                </div>
                <div style={{ fontSize: "24px", fontWeight: 800, marginTop: "4px" }}>
                  {calc.boxesNeeded} paczek
                </div>
                <div style={{ fontSize: "11px", color: "#4E5866" }}>
                  ({calc.purchasedM2.toFixed(2).replace(".", ",")} m² łącznie)
                </div>
              </div>

              <div
                style={{
                  border: "1px solid #D8D2C8",
                  borderRadius: "8px",
                  padding: "14px",
                  backgroundColor: "#F6F3EE",
                }}
              >
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#4E5866" }}>
                  FORMAT PŁYTKI / ODPAD
                </div>
                <div style={{ fontSize: "20px", fontWeight: 800, marginTop: "4px" }}>
                  {tileWidthCm} × {tileHeightCm} cm
                </div>
                <div style={{ fontSize: "11px", color: "#4E5866" }}>
                  Odpad: +{wastePercent}% · ok. {calc.tilesCount} szt.
                </div>
              </div>

              <div
                style={{
                  border: "1px solid #D8D2C8",
                  borderRadius: "8px",
                  padding: "14px",
                  backgroundColor: "#F6F3EE",
                }}
              >
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#4E5866" }}>
                  KLEJ I FUGA (SZAC.)
                </div>
                <div style={{ fontSize: "18px", fontWeight: 800, marginTop: "4px" }}>
                  {calc.glueBags25kg} worków kleju
                </div>
                <div style={{ fontSize: "11px", color: "#4E5866" }}>
                  (25 kg) + ok. {calc.groutKg} kg fugi
                </div>
              </div>
            </div>

            <div style={{ marginTop: "26px" }}>
              <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "8px" }}>
                Zestawienie zmierzonych powierzchni
              </div>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "11.5px",
                  border: "1px solid #D8D2C8",
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "#F6F3EE", borderBottom: "1.5px solid #D8D2C8" }}>
                    <th style={{ padding: "8px 10px", textAlign: "left" }}>Powierzchnia</th>
                    <th style={{ padding: "8px 10px", textAlign: "right" }}>Wymiary (m)</th>
                    <th style={{ padding: "8px 10px", textAlign: "right" }}>Otwory (-m²)</th>
                    <th style={{ padding: "8px 10px", textAlign: "right" }}>Netto (m²)</th>
                  </tr>
                </thead>
                <tbody>
                  {surfaceRows.map((s) => (
                    <tr key={s.id} style={{ borderBottom: "1px solid #E5E0D8" }}>
                      <td style={{ padding: "8px 10px", fontWeight: 600 }}>{s.name}</td>
                      <td style={{ padding: "8px 10px", textAlign: "right" }}>
                        {s.widthM} × {s.heightM} m
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right" }}>
                        -{s.deductM2} m²
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700 }}>
                        {s.net.toFixed(2).replace(".", ",")} m²
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pricePerM2 > 0 && (
              <div
                style={{
                  marginTop: "22px",
                  border: "1.5px solid #20252B",
                  borderRadius: "8px",
                  padding: "14px 18px",
                  backgroundColor: "#DCE8E6",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: "13px", fontWeight: 700, color: "#1F4E4A" }}>
                  Szacowany koszt zakupu płytek ({calc.purchasedM2.toFixed(2).replace(".", ",")} m² × {pricePerM2} zł):
                </span>
                <span style={{ fontSize: "18px", fontWeight: 800, color: "#1F4E4A" }}>
                  {fmtIntPln(calc.estimatedCost)}
                </span>
              </div>
            )}
          </div>

          <div
            style={{
              padding: "12px 48px",
              borderTop: "1px solid #E5E0D8",
              fontSize: "10px",
              color: "#4E5866",
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>Wygenerowano w CalcuPDF</span>
            <span>Strona 1 z 1</span>
          </div>
        </div>
      </div>
    </div>
  );
}
