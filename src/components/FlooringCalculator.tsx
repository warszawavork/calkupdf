"use client";

import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Image as ImageIcon,
  Layers,
  Printer,
  Save,
} from "lucide-react";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import { buildCalcScenarioId, saveCalcToDesk } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";

interface FlooringCalculatorProps {
  onBack: () => void;
  onTransferToOffer: (items: OfferItem[]) => void;
}

export function FlooringCalculator({
  onBack,
  onTransferToOffer,
}: FlooringCalculatorProps) {
  const [roomName, setRoomName] = useState("Sypialnia + Salon");
  const [lengthM, setLengthM] = useState(5.5);
  const [widthM, setWidthM] = useState(4.2);
  const [wastePct, setWastePct] = useState(10);
  const [packM2, setPackM2] = useState(2.22);
  const [pricePerM2, setPricePerM2] = useState(79);
  const [savedNotice, setSavedNotice] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const netM2 = Math.max(0, lengthM * widthM);
  const withWasteM2 = netM2 * (1 + wastePct / 100);
  const packsNeeded = packM2 > 0 ? Math.ceil(withWasteM2 / packM2) : 0;
  const purchasedM2 = packsNeeded * packM2;
  const perimeterM = 2 * (lengthM + widthM);
  const skirtingPieces = Math.ceil(perimeterM / 2.4);
  const estimatedCost = purchasedM2 * pricePerM2;

  const handleSaveToDesk = () => {
    saveCalcToDesk({
      id: buildCalcScenarioId("flooring", roomName),
      toolSlug: "flooring",
      title: `Panele · ${roomName || "Podłoga"}`,
      meta: `${packsNeeded} paczek (${purchasedM2.toFixed(1)} m²) · ${skirtingPieces} listew`,
      href: "/kalkulator-paneli",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `kalkulator_paneli_${roomName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `kalkulator_paneli_${roomName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleTransfer = () => {
    onTransferToOffer([
      {
        id: String(Date.now()),
        title: `Panele podłogowe — ${roomName}`,
        description: `Powierzchnia ${netM2.toFixed(2)} m² + zapas ${wastePct}% = ${packsNeeded} paczek (${purchasedM2.toFixed(2)} m²)`,
        quantity: Number(purchasedM2.toFixed(2)),
        unit: "m²",
        netPrice: pricePerM2 > 0 ? pricePerM2 : 75,
        vatRate: 23,
      },
      {
        id: String(Date.now() + 1),
        title: "Podkład pod panele i listwy przypodłogowe",
        description: `Podkład ok. ${Math.ceil(netM2)} m² oraz ${skirtingPieces} szt. listew (2,4 m)`,
        quantity: skirtingPieces,
        unit: "szt.",
        netPrice: 28,
        vatRate: 23,
      },
    ]);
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
              Wykończenie wnętrz · Podłogi i listwy
            </div>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              Kalkulator Paneli i Podłóg → PDF / JPG
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#9CA6B8]">
              Policz paczki paneli, zapas na docinki, podkład i listwy przypodłogowe.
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
              Nazwa pomieszczenia
            </label>
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Długość pokoju (m)
              </label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={lengthM}
                onChange={(e) => setLengthM(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Szerokość pokoju (m)
              </label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={widthM}
                onChange={(e) => setWidthM(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Zapas / odpad (%)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={wastePct}
                onChange={(e) => setWastePct(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                m² w 1 paczce
              </label>
              <input
                type="number"
                min={0.1}
                step="0.01"
                value={packM2}
                onChange={(e) => setPackM2(parseFloat(e.target.value) || 0.1)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Cena (zł/m²)
              </label>
              <input
                type="number"
                min={0}
                value={pricePerM2}
                onChange={(e) => setPricePerM2(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>
        </section>

        <aside className="rounded-2xl border-2 border-slate-950 dark:border-[#E4AB52]/40 bg-white dark:bg-[#141923] p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-[#F6F5F2]">
            <Layers className="h-4 w-4 text-amber-600" />
            Podsumowanie paneli
          </div>
          <div className="rounded-xl bg-amber-50 dark:bg-[#DFB36B]/15 border border-amber-200 dark:border-[#E4AB52]/30 p-4 text-center">
            <div className="text-xs font-bold text-amber-800 dark:text-[#F2D59B]">DO ZAKUPU</div>
            <div className="text-3xl font-extrabold text-slate-950 dark:text-[#F6F5F2] mt-1 tabular-nums">
              {packsNeeded} paczek
            </div>
            <div className="text-xs text-slate-600 dark:text-[#A7B1C2] mt-1 tabular-nums">
              łącznie <strong>{purchasedM2.toFixed(2)} m²</strong>
            </div>
          </div>
          <div className="space-y-2 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Powierzchnia netto:</span>
              <strong>{netM2.toFixed(2)} m²</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Podkład pod panele:</span>
              <strong>ok. {Math.ceil(netM2)} m²</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Listwy (obwód {perimeterM.toFixed(1)} m):</span>
              <strong>{skirtingPieces} szt. (2,4 m)</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-white/10">
              <span className="font-semibold">Szacowany koszt paneli:</span>
              <strong className="text-amber-700 dark:text-[#E4AB52]">
                {Math.round(estimatedCost).toLocaleString("pl-PL")} zł
              </strong>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTransfer}
            className="premium-cta inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E9C37E] dark:to-[#C98930] px-4 py-3 text-sm font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:brightness-105 cursor-pointer"
          >
            Przenieś do Generatora Ofert
            <ArrowRight className="h-4 w-4" />
          </button>
        </aside>
      </div>

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <CalculatorPdfSheet
          ref={exportRef}
          badge="CALCUPDF · KALKULACJA PANELI I PODŁÓG"
          title={`Zapotrzebowanie na Panele — ${roomName}`}
          subtitle="Kompletna specyfikacja zakupowa podłóg warstwowych/laminowanych, podkładu oraz listew przypodłogowych."
          metrics={[
            { label: "Liczba paczek", value: `${packsNeeded} paczek`, highlight: true },
            { label: "Łączny zakup", value: `${purchasedM2.toFixed(2)} m²` },
            { label: "Szacowany koszt", value: `${Math.round(estimatedCost).toLocaleString("pl-PL")} zł` },
          ]}
          rows={[
            { label: "Wymiary pomieszczenia", value: `${lengthM} × ${widthM} m` },
            { label: "Powierzchnia netto podłogi", value: `${netM2.toFixed(2)} m²` },
            { label: `Zapas montażowy (+${wastePct}%)`, value: `${withWasteM2.toFixed(2)} m²` },
            { label: `Paczki po ${packM2} m²`, value: `${packsNeeded} paczek (${purchasedM2.toFixed(2)} m²)` },
            { label: "Podkład akustyczny / paroizolacja", value: `ok. ${Math.ceil(netM2)} m²` },
            { label: `Listwy przypodłogowe (obwód ${perimeterM.toFixed(1)} m)`, value: `${skirtingPieces} szt. (dł. 2,4 m)` },
            { label: "Szacunkowa wartość paneli", value: `${Math.round(estimatedCost).toLocaleString("pl-PL")} zł`, strong: true },
          ]}
        />
      </div>
    </div>
  );
}
