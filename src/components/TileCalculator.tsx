"use client";

import React, { useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Plus,
  Trash2,
  Download,
  Image as ImageIcon,
  ArrowRight,
  ArrowLeft,
  Grid2x2,
  Info,
  Save,
  Check,
  Printer,
} from "lucide-react";
import { buildCalcScenarioId, saveCalcToDesk } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";
import { AdSlot } from "./AdSlot";

const RoomVisualizer3D = dynamic(
  () => import("./RoomVisualizer3D").then((m) => m.RoomVisualizer3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[240px] items-center justify-center rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-[#141923] text-xs font-semibold text-slate-500 dark:text-[#9CA6B8]">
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
  deductM2: number; // doors / windows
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

  // Calculations
  const surfaceRows = surfaces.map((s) => {
    const raw = Math.max(0, (Number(s.widthM) || 0) * (Number(s.heightM) || 0));
    const net = Math.max(0, raw - (Number(s.deductM2) || 0));
    return { ...s, raw, net };
  });

  const totalNetM2 = surfaceRows.reduce((sum, s) => sum + s.net, 0);
  const wasteFactor = 1 + (Number(wastePercent) || 0) / 100;
  const totalWithWasteM2 = totalNetM2 * wasteFactor;

  const singleTileM2 =
    ((Number(tileWidthCm) || 1) / 100) * ((Number(tileHeightCm) || 1) / 100);
  const tilesCount = singleTileM2 > 0 ? Math.ceil(totalWithWasteM2 / singleTileM2) : 0;

  const safeBoxM2 = Number(boxAreaM2) > 0 ? Number(boxAreaM2) : 1;
  const boxesNeeded = Math.ceil(totalWithWasteM2 / safeBoxM2);
  const purchasedM2 = boxesNeeded * safeBoxM2;

  const glueKg = Math.ceil(totalNetM2 * 5); // ~5 kg/m2
  const glueBags25kg = Math.ceil(glueKg / 25);
  const groutKg = Math.max(1, Math.ceil(totalNetM2 * 0.5)); // ~0.5 kg/m2
  const estimatedCost = purchasedM2 * (Number(pricePerM2) || 0);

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
      meta: `${boxesNeeded} paczek (${purchasedM2.toFixed(1)} m²) · Klej ${glueBags25kg} worków`,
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
        title: `Płytki ${tileWidthCm}×${tileHeightCm} cm — ${projectName}`,
        description: `Powierzchnia netto ${totalNetM2.toFixed(2)} m² + odpad ${wastePercent}% = ${boxesNeeded} paczek (${purchasedM2.toFixed(2)} m²)`,
        quantity: Number(purchasedM2.toFixed(2)),
        unit: "m²",
        netPrice: pricePerM2 > 0 ? pricePerM2 : 120,
        vatRate: 23,
      },
      {
        id: `tile-${baseId + 1}`,
        title: "Klej do płytek i fuga (materiały montażowe)",
        description: `Szacunkowo ok. ${glueBags25kg} worków kleju (25 kg) oraz ${groutKg} kg fugi`,
        quantity: glueBags25kg,
        unit: "worków",
        netPrice: 55,
        vatRate: 23,
      },
    ];
    onTransferToOffer(items);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] shadow-xs hover:bg-slate-50 hover:text-slate-900"
            title="Wróć"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F4F5F7]">
              Kalkulator Płytek → PDF / JPG
            </h1>
            <p className="text-sm text-slate-500 dark:text-[#9CA6B8]">
              Policz metraż, odpad, paczki i klej — potem pobierz gotową listę
              zakupów w PDF/JPG lub przenieś prosto do oferty.
            </p>
            {uiError && (
              <div role="alert" className="mt-2 inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">
                <span>{uiError}</span>
                <button type="button" onClick={() => setUiError(null)} className="underline">
                  Zamknij
                </button>
              </div>
            )}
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
            className="no-print inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] shadow-xs hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Drukuj
          </button>

          <button
            type="button"
            onClick={handleExportJPG}
            disabled={exporting !== null}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] shadow-xs hover:bg-slate-50 disabled:opacity-50"
          >
            <ImageIcon className="h-4 w-4" />
            {exporting === "jpg" ? "Generowanie..." : "Pobierz JPG"}
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-amber-700 hover:to-orange-600 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {exporting === "pdf" ? "Generowanie..." : "Pobierz PDF"}
          </button>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_420px]">
        {/* LEFT: Inputs */}
        <div className="space-y-5">
          {/* Project Name & Surfaces */}
          <section className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-[#C5CDD9]">
                  1. Powierzchnie (ściany i podłoga)
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#9CA6B8]">
                  Podaj szerokość i wysokość w metrach. Opcjonalnie odejmij
                  otwory (np. drzwi 1,6 m², okno).
                </p>
              </div>
              <button
                type="button"
                onClick={addSurface}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Dodaj ścianę / podłogę
              </button>
            </div>

            <div className="mb-4">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                Nazwa pomieszczenia / projektu (na wydruk PDF)
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full max-w-md rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div className="space-y-2.5">
              {surfaces.map((s) => {
                const netArea = Math.max(
                  0,
                  (Number(s.widthM) || 0) * (Number(s.heightM) || 0) -
                    (Number(s.deductM2) || 0)
                );
                return (
                  <div
                    key={s.id}
                    onClick={() => setActiveSurfaceId(s.id)}
                    className={`grid grid-cols-1 gap-2.5 rounded-lg border p-3 sm:grid-cols-[1fr_92px_92px_100px_76px_36px] items-end transition-colors cursor-pointer ${
                      activeSurfaceId === s.id
                        ? "border-amber-500 bg-amber-50/60 dark:bg-[#DFB36B]/12 ring-1 ring-amber-400/50"
                        : "border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#141923] hover:border-slate-300"
                    }`}
                  >
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8]">
                        Nazwa
                      </label>
                      <input
                        type="text"
                        value={s.name}
                        onChange={(e) =>
                          updateSurface(s.id, { name: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-sm font-medium text-slate-900 dark:text-[#F4F5F7]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8]">
                        Szer. (m)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.05"
                        value={s.widthM}
                        onChange={(e) =>
                          updateSurface(s.id, {
                            widthM: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-sm text-slate-900 dark:text-[#F4F5F7]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8]">
                        Wys./Dł. (m)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.05"
                        value={s.heightM}
                        onChange={(e) =>
                          updateSurface(s.id, {
                            heightM: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-sm text-slate-900 dark:text-[#F4F5F7]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-[#9CA6B8]">
                        Otwory (-m²)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.1"
                        value={s.deductM2}
                        onChange={(e) =>
                          updateSurface(s.id, {
                            deductM2: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1.5 text-sm text-slate-900 dark:text-[#F4F5F7]"
                      />
                    </div>
                    <div className="pb-1.5 text-right text-xs font-bold text-slate-700 dark:text-[#C5CDD9]">
                      {netArea.toFixed(2)} m²
                    </div>
                    <button
                      type="button"
                      onClick={() => removeSurface(s.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Usuń powierzchnię"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Tile format, waste & box */}
          <section className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-5 shadow-xs">
            <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-[#C5CDD9]">
              2. Format płytki, odpad i paczka
            </h2>

            <div className="mb-4 flex flex-wrap gap-2">
              {TILE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTileWidthCm(p.w);
                    setTileHeightCm(p.h);
                    setBoxAreaM2(p.boxM2);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    tileWidthCm === p.w && tileHeightCm === p.h
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] text-slate-700 dark:text-[#C5CDD9] hover:border-slate-300"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                  Szer. płytki (cm)
                </label>
                <input
                  type="number"
                  min={1}
                  value={tileWidthCm}
                  onChange={(e) =>
                    setTileWidthCm(parseFloat(e.target.value) || 1)
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                  Wys. płytki (cm)
                </label>
                <input
                  type="number"
                  min={1}
                  value={tileHeightCm}
                  onChange={(e) =>
                    setTileHeightCm(parseFloat(e.target.value) || 1)
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                  Odpad / Zapas (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={wastePercent}
                  onChange={(e) =>
                    setWastePercent(parseFloat(e.target.value) || 0)
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                  m² w 1 paczce
                </label>
                <input
                  type="number"
                  min={0.1}
                  step="0.01"
                  value={boxAreaM2}
                  onChange={(e) =>
                    setBoxAreaM2(parseFloat(e.target.value) || 0.1)
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#A7B1C2]">
                  Cena (zł / m²)
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={pricePerM2}
                  onChange={(e) =>
                    setPricePerM2(parseFloat(e.target.value) || 0)
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7]"
                />
              </div>
            </div>
          </section>

          {/* SEO Guide & FAQ (for Google AdSense & helpfulness) */}
          <section className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-5 shadow-xs">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
              <Info className="h-4 w-4 text-amber-600" />
              Jak poprawnie policzyć płytki z odpadem? (Poradnik)
            </div>
            <div className="grid grid-cols-1 gap-4 text-xs text-slate-600 dark:text-[#A7B1C2] leading-relaxed sm:grid-cols-2">
              <div>
                <h3 className="font-bold text-slate-800 dark:text-[#E6E9EF] mb-1">
                  Jaki zapas (odpad %) wybrać?
                </h3>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong>10%</strong> — standardowe układanie proste (najczęstszy wybór).
                  </li>
                  <li>
                    <strong>15%</strong> — układanie w karo, jodełkę lub w małych łazienkach z dużą liczbą docinek.
                  </li>
                  <li>
                    <strong>5–7%</strong> — duże, proste powierzchnie bez wnęk.
                  </li>
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 dark:text-[#E6E9EF] mb-1">
                  Dlaczego warto kupić pełne paczki?
                </h3>
                <p>
                  Sklepy budowlane sprzedają płytki na pełne opakowania. Zawsze
                  warto zostawić 2–3 zapasowe płytki z tej samej partii (tonacji
                  i kalibru) na ewentualne naprawy w przyszłości.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT: Sticky 3D Room Visualizer + Live Summary Card */}
        <aside className="lg:sticky lg:top-24 lg:self-start space-y-4">
          <RoomVisualizer3D
            surfaces={surfaces}
            activeSurfaceId={activeSurfaceId}
            onSelectSurface={setActiveSurfaceId}
            tileWidthCm={tileWidthCm}
            tileHeightCm={tileHeightCm}
          />

          <div className="rounded-2xl border-2 border-slate-900 dark:border-[#E4AB52]/40 bg-white dark:bg-[#141923] p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
              <Grid2x2 className="h-4 w-4 text-amber-600" />
              Podsumowanie kalkulacji
            </div>

            <div className="rounded-xl bg-amber-50 dark:bg-[#DFB36B]/15 border border-amber-200 dark:border-[#E4AB52]/30 p-4 text-center mb-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-[#F2D59B]">
                Liczba paczek do zakupu
              </div>
              <div className="mt-1 text-4xl font-extrabold text-slate-900 dark:text-[#F4F5F7]">
                {boxesNeeded}{" "}
                <span className="text-lg font-bold text-amber-700 dark:text-[#E4AB52]">paczek</span>
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-[#A7B1C2]">
                łącznie <strong>{purchasedM2.toFixed(2)} m²</strong> (w tym zapas{" "}
                {wastePercent}%)
              </div>
            </div>

            <div className="space-y-2.5 text-sm border-b border-slate-100 pb-4 mb-4">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-[#9CA6B8]">Powierzchnia netto:</span>
                <strong className="text-slate-900 dark:text-[#F4F5F7]">
                  {totalNetM2.toFixed(2)} m²
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-[#9CA6B8]">
                  Z odpadem (+{wastePercent}%):
                </span>
                <strong className="text-slate-900 dark:text-[#F4F5F7]">
                  {totalWithWasteM2.toFixed(2)} m²
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-[#9CA6B8]">Liczba płytek:</span>
                <strong className="text-slate-900 dark:text-[#F4F5F7]">ok. {tilesCount} szt.</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-[#9CA6B8]">Klej (szac. 5 kg/m²):</span>
                <strong className="text-slate-900 dark:text-[#F4F5F7]">
                  {glueBags25kg} worków (25 kg)
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-[#9CA6B8]">Fuga (szacunkowo):</span>
                <strong className="text-slate-900 dark:text-[#F4F5F7]">ok. {groutKg} kg</strong>
              </div>
              {pricePerM2 > 0 && (
                <div className="flex justify-between pt-2 border-t border-slate-100">
                  <span className="font-semibold text-slate-700 dark:text-[#C5CDD9]">
                    Szacowany koszt płytek:
                  </span>
                  <strong className="text-amber-700 dark:text-[#E4AB52]">
                    {Math.round(estimatedCost).toLocaleString("pl-PL")} zł
                  </strong>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleSendToOffer}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 transition-colors"
              >
                Przenieś wynik do Generatora Ofert
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportPDF}
                  disabled={exporting !== null}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Lista PDF
                </button>
                <button
                  type="button"
                  onClick={handleExportJPG}
                  disabled={exporting !== null}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-bold text-slate-700 dark:text-[#C5CDD9] hover:bg-slate-50 disabled:opacity-50"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Lista JPG
                </button>
              </div>
            </div>
          </div>

          {/* AdSense-ready Sidebar Rectangle Slot */}
          <AdSlot variant="rectangle" slotId="tile-sidebar-rect" />
        </aside>
      </div>

      {/* Off-screen A4 Shopping List / Calculation Sheet for crisp PDF & JPG export */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-10000px",
          top: 0,
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        <div
          ref={exportRef}
          style={{
            width: "794px",
            minHeight: "1123px",
            backgroundColor: "#FFFFFF",
            color: "#0F172A",
            fontFamily:
              'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ height: "6px", backgroundColor: "#D97706" }} />
          <div style={{ padding: "36px 48px", flex: 1 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                borderBottom: "1px solid #E2E8F0",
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
                    color: "#D97706",
                    fontWeight: 700,
                    marginTop: "4px",
                  }}
                >
                  Projekt: {projectName}
                </div>
              </div>
              <div
                style={{
                  backgroundColor: "#0F172A",
                  color: "#FFFFFF",
                  fontSize: "11px",
                  fontWeight: 700,
                  padding: "6px 14px",
                  borderRadius: "4px",
                }}
              >
                CALCUPDF.COM
              </div>
            </div>

            {/* Key result highlight */}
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
                  border: "1.5px solid #D97706",
                  borderRadius: "8px",
                  padding: "14px",
                  backgroundColor: "#FFFBEB",
                }}
              >
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#92400E" }}>
                  DO ZAKUPU (PACZKI)
                </div>
                <div style={{ fontSize: "24px", fontWeight: 800, marginTop: "4px" }}>
                  {boxesNeeded} paczek
                </div>
                <div style={{ fontSize: "11px", color: "#64748B" }}>
                  ({purchasedM2.toFixed(2)} m² łącznie)
                </div>
              </div>

              <div
                style={{
                  border: "1px solid #E2E8F0",
                  borderRadius: "8px",
                  padding: "14px",
                }}
              >
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#64748B" }}>
                  FORMAT PŁYTKI / ODPAD
                </div>
                <div style={{ fontSize: "20px", fontWeight: 800, marginTop: "4px" }}>
                  {tileWidthCm} × {tileHeightCm} cm
                </div>
                <div style={{ fontSize: "11px", color: "#64748B" }}>
                  Odpad: +{wastePercent}% · ok. {tilesCount} szt.
                </div>
              </div>

              <div
                style={{
                  border: "1px solid #E2E8F0",
                  borderRadius: "8px",
                  padding: "14px",
                }}
              >
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#64748B" }}>
                  KLEJ I FUGA (SZAC.)
                </div>
                <div style={{ fontSize: "18px", fontWeight: 800, marginTop: "4px" }}>
                  {glueBags25kg} worków kleju
                </div>
                <div style={{ fontSize: "11px", color: "#64748B" }}>
                  (25 kg) + ok. {groutKg} kg fugi
                </div>
              </div>
            </div>

            {/* Surfaces table */}
            <div style={{ marginTop: "26px" }}>
              <div style={{ fontSize: "13px", fontWeight: 700, marginBottom: "8px" }}>
                Zestawienie zmierzonych powierzchni
              </div>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "11.5px",
                  border: "1px solid #CBD5E1",
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "#F8FAFC", borderBottom: "1.5px solid #CBD5E1" }}>
                    <th style={{ padding: "8px 10px", textAlign: "left" }}>Powierzchnia</th>
                    <th style={{ padding: "8px 10px", textAlign: "right" }}>Wymiary (m)</th>
                    <th style={{ padding: "8px 10px", textAlign: "right" }}>Otwory (-m²)</th>
                    <th style={{ padding: "8px 10px", textAlign: "right" }}>Netto (m²)</th>
                  </tr>
                </thead>
                <tbody>
                  {surfaceRows.map((s) => (
                    <tr key={s.id} style={{ borderBottom: "1px solid #E2E8F0" }}>
                      <td style={{ padding: "8px 10px", fontWeight: 600 }}>{s.name}</td>
                      <td style={{ padding: "8px 10px", textAlign: "right" }}>
                        {s.widthM} × {s.heightM} m
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right" }}>
                        -{s.deductM2} m²
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700 }}>
                        {s.net.toFixed(2)} m²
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
                  border: "1.5px solid #0F172A",
                  borderRadius: "6px",
                  padding: "14px 18px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: "13px", fontWeight: 700 }}>
                  Szacowany koszt zakupu płytek ({purchasedM2.toFixed(2)} m² × {pricePerM2} zł):
                </span>
                <span style={{ fontSize: "18px", fontWeight: 800, color: "#D97706" }}>
                  {Math.round(estimatedCost).toLocaleString("pl-PL")} zł
                </span>
              </div>
            )}
          </div>

          <div
            style={{
              padding: "12px 48px",
              borderTop: "1px solid #E2E8F0",
              fontSize: "10px",
              color: "#64748B",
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
