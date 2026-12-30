"use client";

import React, { useRef, useState } from "react";
import { ArrowRight, Layers } from "lucide-react";
import { CalculatorHeader } from "@/components/calculators/CalculatorHeader";
import { CalculatorHistoryPanel } from "@/components/CalculatorHistoryPanel";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { computeFlooringNeeds } from "@/lib/constructionMath";
import { formatCurrency } from "@/lib/formatters";
import { buildCalcScenarioId, saveCalcToDesk } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";

interface FlooringCalculatorProps {
  onBack: () => void;
  onTransferToOffer: (items: OfferItem[]) => void;
}

const fmtIntPln = (value: number) =>
  formatCurrency("PLN", Math.round(value), { alwaysTwoDecimals: false });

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
  const transferSeqRef = useRef(1);

  const {
    netM2,
    withWasteM2,
    packsNeeded,
    purchasedM2,
    perimeterM,
    skirtingPieces,
    underlayM2,
    estimatedCost,
  } = computeFlooringNeeds({ lengthM, widthM, wastePct, packM2, pricePerM2 });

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
    const seq = transferSeqRef.current;
    transferSeqRef.current += 2;
    onTransferToOffer([
      {
        id: `floor-${seq}`,
        title: `Panele podłogowe - ${roomName}`,
        description: `Powierzchnia ${netM2.toFixed(2)} m² + zapas ${wastePct}% = ${packsNeeded} paczek (${purchasedM2.toFixed(2)} m²)`,
        quantity: Number(purchasedM2.toFixed(2)),
        unit: "m²",
        netPrice: pricePerM2 > 0 ? pricePerM2 : 75,
        vatRate: 23,
      },
      {
        id: `floor-${seq + 1}`,
        title: "Podkład pod panele i listwy przypodłogowe",
        description: `Podkład ok. ${underlayM2} m² oraz ${skirtingPieces} szt. listew (2,4 m)`,
        quantity: skirtingPieces,
        unit: "szt.",
        netPrice: 28,
        vatRate: 23,
      },
    ]);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      <CalculatorHeader
        eyebrow="Wykończenie wnętrz · Podłogi i listwy"
        title="Kalkulator Paneli i Podłóg → PDF / JPG"
        description="Policz paczki paneli, zapas na docinki, podkład i listwy przypodłogowe."
        onBack={onBack}
        onSave={handleSaveToDesk}
        saved={savedNotice}
        onExportJPG={handleExportJPG}
        onExportPDF={handleExportPDF}
        exporting={exporting}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)] space-y-5">
          <div>
            <label
              htmlFor="floor-room-name"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
            >
              Nazwa pomieszczenia
            </label>
            <input
              id="floor-room-name"
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="floor-length-m"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Długość pokoju (m)
              </label>
              <input
                id="floor-length-m"
                type="number"
                min={0}
                step="0.1"
                value={lengthM}
                onChange={(e) => setLengthM(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="floor-width-m"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Szerokość pokoju (m)
              </label>
              <input
                id="floor-width-m"
                type="number"
                min={0}
                step="0.1"
                value={widthM}
                onChange={(e) => setWidthM(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="floor-waste-pct"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Zapas / odpad (%)
              </label>
              <input
                id="floor-waste-pct"
                type="number"
                min={0}
                max={30}
                value={wastePct}
                onChange={(e) => setWastePct(Math.max(0, Math.min(30, parseFloat(e.target.value) || 0)))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="floor-pack-m2"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                m² w 1 paczce
              </label>
              <input
                id="floor-pack-m2"
                type="number"
                min={0.1}
                step="0.01"
                value={packM2}
                onChange={(e) => setPackM2(Math.max(0.1, parseFloat(e.target.value) || 0.1))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="floor-price-m2"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Cena (zł / m²)
              </label>
              <input
                id="floor-price-m2"
                type="number"
                min={0}
                value={pricePerM2}
                onChange={(e) => setPricePerM2(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </section>

        <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar space-y-4">
          <div className="rounded-3xl border border-[#20252B]/10 bg-white p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)] space-y-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#20252B]">
              <Layers className="h-4 w-4 text-[#A94D0E]" />
              Podsumowanie paneli
            </div>
            <div className="rounded-2xl border border-[#F1C9A3] bg-[#FDF1E5] p-5 text-center">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A94D0E]">
                Do zakupu
              </div>
              <div className="mt-1 text-3xl font-extrabold text-[#20252B] tabular-nums">
                {packsNeeded} paczek
              </div>
              <div className="mt-1 text-xs text-[#4E5866] tabular-nums">
                łącznie <strong className="text-[#20252B]">{purchasedM2.toFixed(2)} m²</strong>
              </div>
            </div>
            <div className="space-y-2.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Powierzchnia netto:</span>
                <strong className="text-[#20252B]">{netM2.toFixed(2)} m²</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Z zapasem (+{wastePct}%):</span>
                <strong className="text-[#20252B]">{withWasteM2.toFixed(2)} m²</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Podkład pod panele:</span>
                <strong className="text-[#20252B]">ok. {underlayM2} m²</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Listwy (obwód {perimeterM.toFixed(1)} m):</span>
                <strong className="text-[#20252B]">{skirtingPieces} szt. (2,4 m)</strong>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#20252B]/10">
                <span className="font-bold text-[#20252B]">Szacowany koszt paneli:</span>
                <strong className="text-[#A94D0E]">{fmtIntPln(estimatedCost)}</strong>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTransfer}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-4 py-3 text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(32,37,43,0.45)] transition-colors hover:bg-[#2E353E] cursor-pointer"
            >
              Przenieś do Generatora Ofert
              <ArrowRight className="h-4 w-4 text-[#E98636]" />
            </button>
          </div>

          {/* Live Scaled A4 PDF Preview - standard CalcuPDF right-column document view */}
          <div className="rounded-3xl border border-[#20252B]/12 bg-white p-4 shadow-[0_14px_34px_rgba(32,37,43,0.06)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-2.5">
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
                badge="CALCUPDF · KALKULACJA PANELI I PODŁÓG"
                title={`Zapotrzebowanie na Panele - ${roomName}`}
                subtitle="Kompletna specyfikacja zakupowa podłóg warstwowych/laminowanych, podkładu oraz listew przypodłogowych."
                metrics={[
                  { label: "Liczba paczek", value: `${packsNeeded} paczek`, highlight: true },
                  { label: "Łączny zakup", value: `${purchasedM2.toFixed(2)} m²` },
                  { label: "Szacowany koszt", value: fmtIntPln(estimatedCost) },
                ]}
                rows={[
                  { label: "Wymiary pomieszczenia", value: `${lengthM} × ${widthM} m` },
                  { label: "Powierzchnia netto podłogi", value: `${netM2.toFixed(2)} m²` },
                  { label: `Zapas montażowy (+${wastePct}%)`, value: `${withWasteM2.toFixed(2)} m²` },
                  { label: `Paczki po ${packM2} m²`, value: `${packsNeeded} paczek (${purchasedM2.toFixed(2)} m²)` },
                  { label: "Podkład akustyczny / paroizolacja", value: `ok. ${underlayM2} m²` },
                  { label: `Listwy przypodłogowe (obwód ${perimeterM.toFixed(1)} m)`, value: `${skirtingPieces} szt. (dł. 2,4 m)` },
                  { label: "Szacunkowa wartość paneli", value: fmtIntPln(estimatedCost), strong: true },
                ]}
              />
            </ScaledA4Preview>
          </div>
        </aside>
      </div>

      <CalculatorHistoryPanel
        calculator="flooring"
        lang="pl"
        currentTitle={roomName.trim() || "Kalkulacja paneli"}
        currentPrimaryLabel="Liczba paczek"
        currentPrimaryValue={`${packsNeeded} paczek`}
        currentMetrics={[
          { key: "netM2", labelPl: "Powierzchnia netto", labelEn: "Net area", value: Number(netM2.toFixed(2)), unit: "m²", formatted: `${netM2.toFixed(2)} m²` },
          { key: "purchasedM2", labelPl: "Zakup z zapasem", labelEn: "Purchased area", value: Number(purchasedM2.toFixed(2)), unit: "m²", formatted: `${purchasedM2.toFixed(2)} m²` },
          { key: "packs", labelPl: "Liczba paczek", labelEn: "Boxes", value: packsNeeded, unit: "paczek", formatted: `${packsNeeded} paczek` },
          { key: "cost", labelPl: "Szacowany koszt", labelEn: "Estimated cost", value: Math.round(estimatedCost), unit: "PLN", formatted: fmtIntPln(estimatedCost) },
        ]}
        currentInputs={{ roomName, lengthM, widthM, wastePct, packM2, pricePerM2 }}
        onRestore={(saved) => {
          if (typeof saved.roomName === "string") setRoomName(saved.roomName);
          if (typeof saved.lengthM === "number") setLengthM(saved.lengthM);
          if (typeof saved.widthM === "number") setWidthM(saved.widthM);
          if (typeof saved.wastePct === "number") setWastePct(saved.wastePct);
          if (typeof saved.packM2 === "number") setPackM2(saved.packM2);
          if (typeof saved.pricePerM2 === "number") setPricePerM2(saved.pricePerM2);
        }}
      />

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <CalculatorPdfSheet
          ref={exportRef}
          badge="CALCUPDF · KALKULACJA PANELI I PODŁÓG"
          title={`Zapotrzebowanie na Panele - ${roomName}`}
          subtitle="Kompletna specyfikacja zakupowa podłóg warstwowych/laminowanych, podkładu oraz listew przypodłogowych."
          metrics={[
            { label: "Liczba paczek", value: `${packsNeeded} paczek`, highlight: true },
            { label: "Łączny zakup", value: `${purchasedM2.toFixed(2)} m²` },
            { label: "Szacowany koszt", value: fmtIntPln(estimatedCost) },
          ]}
          rows={[
            { label: "Wymiary pomieszczenia", value: `${lengthM} × ${widthM} m` },
            { label: "Powierzchnia netto podłogi", value: `${netM2.toFixed(2)} m²` },
            { label: `Zapas montażowy (+${wastePct}%)`, value: `${withWasteM2.toFixed(2)} m²` },
            { label: `Paczki po ${packM2} m²`, value: `${packsNeeded} paczek (${purchasedM2.toFixed(2)} m²)` },
            { label: "Podkład akustyczny / paroizolacja", value: `ok. ${underlayM2} m²` },
            { label: `Listwy przypodłogowe (obwód ${perimeterM.toFixed(1)} m)`, value: `${skirtingPieces} szt. (dł. 2,4 m)` },
            { label: "Szacunkowa wartość paneli", value: fmtIntPln(estimatedCost), strong: true },
          ]}
        />
      </div>
    </div>
  );
}
