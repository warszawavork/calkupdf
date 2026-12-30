"use client";

import React, { useRef, useState } from "react";
import { ArrowRight, PaintBucket } from "lucide-react";
import { CalculatorHeader } from "@/components/calculators/CalculatorHeader";
import { CalculatorHistoryPanel } from "@/components/CalculatorHistoryPanel";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { computePaintNeeds } from "@/lib/constructionMath";
import { formatCurrency } from "@/lib/formatters";
import { buildCalcScenarioId, saveCalcToDesk } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";

interface PaintCalculatorProps {
  onBack: () => void;
  onTransferToOffer: (items: OfferItem[]) => void;
}

const fmtIntPln = (value: number) =>
  formatCurrency("PLN", Math.round(value), { alwaysTwoDecimals: false });

export function PaintCalculator({
  onBack,
  onTransferToOffer,
}: PaintCalculatorProps) {
  const [roomName, setRoomName] = useState("Salon + korytarz");
  const [wallAreaM2, setWallAreaM2] = useState(54);
  const [ceilingAreaM2, setCeilingAreaM2] = useState(22);
  const [deductM2, setDeductM2] = useState(6);
  const [coats, setCoats] = useState(2);
  const [coverageM2PerL, setCoverageM2PerL] = useState(12);
  const [bucketLiters, setBucketLiters] = useState(10);
  const [pricePerBucket, setPricePerBucket] = useState(189);
  const [savedNotice, setSavedNotice] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const transferSeqRef = useRef(1);

  const { netArea, totalPaintArea, litersNeeded, bucketsNeeded, primerLiters, estimatedCost } =
    computePaintNeeds({
      wallAreaM2,
      ceilingAreaM2,
      deductM2,
      coats,
      coverageM2PerL,
      bucketLiters,
      pricePerBucket,
    });

  const handleSaveToDesk = () => {
    saveCalcToDesk({
      id: buildCalcScenarioId("paint", roomName),
      toolSlug: "paint",
      title: `Malowanie · ${roomName || "Wnętrze"}`,
      meta: `${bucketsNeeded} × ${bucketLiters}L (${litersNeeded.toFixed(1)} L) · ${netArea.toFixed(0)} m²`,
      href: "/kalkulator-farby",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `kalkulator_farby_${roomName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `kalkulator_farby_${roomName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleTransfer = () => {
    const seq = transferSeqRef.current;
    transferSeqRef.current += 2;
    onTransferToOffer([
      {
        id: `paint-${seq}`,
        title: `Farba do malowania (${bucketLiters} L) - ${roomName}`,
        description: `Powierzchnia ${netArea.toFixed(1)} m² × ${coats} warstwy (wydajność ${coverageM2PerL} m²/L) = ${bucketsNeeded} wiader`,
        quantity: bucketsNeeded,
        unit: "szt.",
        netPrice: pricePerBucket > 0 ? pricePerBucket : 150,
        vatRate: 23,
      },
      {
        id: `paint-${seq + 1}`,
        title: `Usługa malowania (${coats} warstwy) - ${roomName}`,
        description: "Gruntowanie + malowanie ścian i sufitów",
        quantity: Number(netArea.toFixed(1)),
        unit: "m²",
        netPrice: 35,
        vatRate: 23,
      },
    ]);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      <CalculatorHeader
        eyebrow="Wykończenie wnętrz · Malowanie i grunt"
        title="Kalkulator Farby i Malowania → PDF / JPG"
        description="Policz litry farby, liczbę wiader i grunt - pobierz listę zakupów A4 lub przenieś prosto do oferty."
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
              htmlFor="paint-room-name"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
            >
              Nazwa pomieszczenia
            </label>
            <input
              id="paint-room-name"
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="paint-wall-area"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Ściany (m²)
              </label>
              <input
                id="paint-wall-area"
                type="number"
                min={0}
                value={wallAreaM2}
                onChange={(e) => setWallAreaM2(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="paint-ceiling-area"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Sufit (m²)
              </label>
              <input
                id="paint-ceiling-area"
                type="number"
                min={0}
                value={ceilingAreaM2}
                onChange={(e) => setCeilingAreaM2(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="paint-deduct-area"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Otwory okna/drzwi (-m²)
              </label>
              <input
                id="paint-deduct-area"
                type="number"
                min={0}
                value={deductM2}
                onChange={(e) => setDeductM2(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label
                htmlFor="paint-coats"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Liczba warstw
              </label>
              <select
                id="paint-coats"
                value={coats}
                onChange={(e) => setCoats(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-semibold text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              >
                <option value={1}>1 warstwa</option>
                <option value={2}>2 warstwy</option>
                <option value={3}>3 warstwy</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="paint-coverage"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Wydajność (m²/L)
              </label>
              <input
                id="paint-coverage"
                type="number"
                min={1}
                value={coverageM2PerL}
                onChange={(e) => setCoverageM2PerL(Math.max(1, parseFloat(e.target.value) || 1))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="paint-bucket"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Wiadro (L)
              </label>
              <select
                id="paint-bucket"
                value={bucketLiters}
                onChange={(e) => setBucketLiters(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-semibold text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              >
                <option value={2.5}>2,5 L</option>
                <option value={5}>5 L</option>
                <option value={10}>10 L</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="paint-price"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Cena wiadra (zł)
              </label>
              <input
                id="paint-price"
                type="number"
                min={0}
                value={pricePerBucket}
                onChange={(e) => setPricePerBucket(Math.max(0, parseFloat(e.target.value) || 0))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </section>

        <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar space-y-4">
          <div className="rounded-3xl border border-[#20252B]/10 bg-white p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)] space-y-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#20252B]">
              <PaintBucket className="h-4 w-4 text-[#A94D0E]" />
              Podsumowanie malowania
            </div>
            <div className="rounded-2xl border border-[#F1C9A3] bg-[#FDF1E5] p-5 text-center">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A94D0E]">
                Do zakupu
              </div>
              <div className="mt-1 text-3xl font-extrabold text-[#20252B] tabular-nums">
                {bucketsNeeded} × {bucketLiters} L
              </div>
              <div className="mt-1 text-xs text-[#4E5866] tabular-nums">
                Potrzeba ok. <strong className="text-[#20252B]">{litersNeeded.toFixed(1)} L</strong> farby
              </div>
            </div>
            <div className="space-y-2.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Powierzchnia netto:</span>
                <strong className="text-[#20252B]">{netArea.toFixed(1)} m²</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Łącznie do malowania ({coats}×):</span>
                <strong className="text-[#20252B]">{totalPaintArea.toFixed(1)} m²</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5866]">Grunt (szac. 1L / 10 m²):</span>
                <strong className="text-[#20252B]">ok. {primerLiters} L</strong>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#20252B]/10">
                <span className="font-bold text-[#20252B]">Szacowany koszt farby:</span>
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
                badge="CALCUPDF · KALKULACJA FARBY I MALOWANIA"
                title={`Zestawienie Malowania - ${roomName}`}
                subtitle="Szacunkowe zapotrzebowanie na farbę nawierzchniową, środek gruntujący oraz orientacyjny budżet zakupowy."
                metrics={[
                  { label: "Liczba opakowań", value: `${bucketsNeeded} × ${bucketLiters} L`, highlight: true },
                  { label: "Łącznie litrów farby", value: `${litersNeeded.toFixed(1)} L` },
                  { label: "Koszt zakupu farby", value: fmtIntPln(estimatedCost) },
                ]}
                rows={[
                  { label: "Powierzchnia ścian + sufitów (po odjęciu otworów)", value: `${netArea.toFixed(1)} m²` },
                  { label: "Liczba warstw malowania", value: `${coats} warstwy (łącznie ${totalPaintArea.toFixed(1)} m²)` },
                  { label: "Wydajność katalogowa farby", value: `${coverageM2PerL} m² / L` },
                  { label: "Zalecany grunt podłoża (1 L / 10 m²)", value: `ok. ${primerLiters} L` },
                  { label: "Szacowany koszt zakupu farby", value: fmtIntPln(estimatedCost), strong: true },
                ]}
              />
            </ScaledA4Preview>
          </div>
        </aside>
      </div>

      <CalculatorHistoryPanel
        calculator="paint"
        lang="pl"
        currentTitle={roomName.trim() || "Kalkulacja malowania"}
        currentPrimaryLabel="Liczba opakowań"
        currentPrimaryValue={`${bucketsNeeded} × ${bucketLiters} L`}
        currentMetrics={[
          { key: "netArea", labelPl: "Powierzchnia netto", labelEn: "Net area", value: Number(netArea.toFixed(2)), unit: "m²", formatted: `${netArea.toFixed(1)} m²` },
          { key: "liters", labelPl: "Litry farby", labelEn: "Paint liters", value: Number(litersNeeded.toFixed(2)), unit: "L", formatted: `${litersNeeded.toFixed(1)} L` },
          { key: "buckets", labelPl: "Opakowania", labelEn: "Buckets", value: bucketsNeeded, unit: "szt.", formatted: `${bucketsNeeded} szt.` },
          { key: "cost", labelPl: "Szacowany koszt", labelEn: "Estimated cost", value: Math.round(estimatedCost), unit: "PLN", formatted: fmtIntPln(estimatedCost) },
        ]}
        currentInputs={{ roomName, wallAreaM2, ceilingAreaM2, deductM2, coats, coverageM2PerL, bucketLiters, pricePerBucket }}
        onRestore={(saved) => {
          if (typeof saved.roomName === "string") setRoomName(saved.roomName);
          if (typeof saved.wallAreaM2 === "number") setWallAreaM2(saved.wallAreaM2);
          if (typeof saved.ceilingAreaM2 === "number") setCeilingAreaM2(saved.ceilingAreaM2);
          if (typeof saved.deductM2 === "number") setDeductM2(saved.deductM2);
          if (typeof saved.coats === "number") setCoats(saved.coats);
          if (typeof saved.coverageM2PerL === "number") setCoverageM2PerL(saved.coverageM2PerL);
          if (typeof saved.bucketLiters === "number") setBucketLiters(saved.bucketLiters);
          if (typeof saved.pricePerBucket === "number") setPricePerBucket(saved.pricePerBucket);
        }}
      />

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <CalculatorPdfSheet
          ref={exportRef}
          badge="CALCUPDF · KALKULACJA FARBY I MALOWANIA"
          title={`Zestawienie Malowania - ${roomName}`}
          subtitle="Szacunkowe zapotrzebowanie na farbę nawierzchniową, środek gruntujący oraz orientacyjny budżet zakupowy."
          metrics={[
            { label: "Liczba opakowań", value: `${bucketsNeeded} × ${bucketLiters} L`, highlight: true },
            { label: "Łącznie litrów farby", value: `${litersNeeded.toFixed(1)} L` },
            { label: "Koszt zakupu farby", value: fmtIntPln(estimatedCost) },
          ]}
          rows={[
            { label: "Powierzchnia ścian + sufitów (po odjęciu otworów)", value: `${netArea.toFixed(1)} m²` },
            { label: "Liczba warstw malowania", value: `${coats} warstwy (łącznie ${totalPaintArea.toFixed(1)} m²)` },
            { label: "Wydajność katalogowa farby", value: `${coverageM2PerL} m² / L` },
            { label: "Zalecany grunt podłoża (1 L / 10 m²)", value: `ok. ${primerLiters} L` },
            { label: "Szacowany koszt zakupu farby", value: fmtIntPln(estimatedCost), strong: true },
          ]}
        />
      </div>
    </div>
  );
}
