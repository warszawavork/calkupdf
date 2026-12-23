"use client";

import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Image as ImageIcon,
  PaintBucket,
  Printer,
  Save,
} from "lucide-react";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import { buildCalcScenarioId, saveCalcToDesk } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";

interface PaintCalculatorProps {
  onBack: () => void;
  onTransferToOffer: (items: OfferItem[]) => void;
}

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

  const netArea = Math.max(0, wallAreaM2 + ceilingAreaM2 - deductM2);
  const totalPaintArea = netArea * coats;
  const litersNeeded = coverageM2PerL > 0 ? totalPaintArea / coverageM2PerL : 0;
  const bucketsNeeded = bucketLiters > 0 ? Math.ceil(litersNeeded / bucketLiters) : 0;
  const primerLiters = Math.ceil(netArea / 10);
  const estimatedCost = bucketsNeeded * pricePerBucket;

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
    onTransferToOffer([
      {
        id: String(Date.now()),
        title: `Farba do malowania (${bucketLiters} L) — ${roomName}`,
        description: `Powierzchnia ${netArea.toFixed(1)} m² × ${coats} warstwy (wydajność ${coverageM2PerL} m²/L) = ${bucketsNeeded} wiader`,
        quantity: bucketsNeeded,
        unit: "szt.",
        netPrice: pricePerBucket > 0 ? pricePerBucket : 150,
        vatRate: 23,
      },
      {
        id: String(Date.now() + 1),
        title: `Usługa malowania (${coats} warstwy) — ${roomName}`,
        description: `Gruntowanie + malowanie ścian i sufitów`,
        quantity: Number(netArea.toFixed(1)),
        unit: "m²",
        netPrice: 35,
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
              Wykończenie wnętrz · Malowanie i grunt
            </div>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              Kalkulator Farby i Malowania → PDF / JPG
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#9CA6B8]">
              Policz litry farby, liczbę wiader i grunt — pobierz listę zakupów A4 lub przenieś do oferty.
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Ściany (m²)
              </label>
              <input
                type="number"
                min={0}
                value={wallAreaM2}
                onChange={(e) => setWallAreaM2(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Sufit (m²)
              </label>
              <input
                type="number"
                min={0}
                value={ceilingAreaM2}
                onChange={(e) => setCeilingAreaM2(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Otwory okna/drzwi (-m²)
              </label>
              <input
                type="number"
                min={0}
                value={deductM2}
                onChange={(e) => setDeductM2(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Liczba warstw
              </label>
              <select
                value={coats}
                onChange={(e) => setCoats(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              >
                <option value={1}>1 warstwa</option>
                <option value={2}>2 warstwy</option>
                <option value={3}>3 warstwy</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Wydajność (m²/L)
              </label>
              <input
                type="number"
                min={1}
                value={coverageM2PerL}
                onChange={(e) => setCoverageM2PerL(parseFloat(e.target.value) || 1)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Wiadro (L)
              </label>
              <select
                value={bucketLiters}
                onChange={(e) => setBucketLiters(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              >
                <option value={2.5}>2,5 L</option>
                <option value={5}>5 L</option>
                <option value={10}>10 L</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Cena wiadra (zł)
              </label>
              <input
                type="number"
                min={0}
                value={pricePerBucket}
                onChange={(e) => setPricePerBucket(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>
        </section>

        <aside className="rounded-2xl border-2 border-slate-950 dark:border-[#E4AB52]/40 bg-white dark:bg-[#141923] p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-[#F6F5F2]">
            <PaintBucket className="h-4 w-4 text-amber-600" />
            Podsumowanie malowania
          </div>
          <div className="rounded-xl bg-amber-50 dark:bg-[#DFB36B]/15 border border-amber-200 dark:border-[#E4AB52]/30 p-4 text-center">
            <div className="text-xs font-bold text-amber-800 dark:text-[#F2D59B]">DO ZAKUPU</div>
            <div className="text-3xl font-extrabold text-slate-950 dark:text-[#F6F5F2] mt-1 tabular-nums">
              {bucketsNeeded} × {bucketLiters} L
            </div>
            <div className="text-xs text-slate-600 dark:text-[#A7B1C2] mt-1 tabular-nums">
              Potrzeba ok. <strong>{litersNeeded.toFixed(1)} L</strong> farby
            </div>
          </div>
          <div className="space-y-2 text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Powierzchnia netto:</span>
              <strong>{netArea.toFixed(1)} m²</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Grunt (szac. 1L / 10 m²):</span>
              <strong>ok. {primerLiters} L</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-white/10">
              <span className="font-semibold">Szacowany koszt farby:</span>
              <strong className="text-amber-700 dark:text-[#E4AB52]">
                {estimatedCost.toLocaleString("pl-PL")} zł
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
          badge="CALCUPDF · KALKULACJA FARBY I MALOWANIA"
          title={`Zestawienie Malowania — ${roomName}`}
          subtitle="Szacunkowe zapotrzebowanie na farbę nawierzchniową, środek gruntujący oraz orientacyjny budżet zakupowy."
          metrics={[
            { label: "Liczba opakowań", value: `${bucketsNeeded} × ${bucketLiters} L`, highlight: true },
            { label: "Łącznie litrów farby", value: `${litersNeeded.toFixed(1)} L` },
            { label: "Koszt zakupu farby", value: `${estimatedCost.toLocaleString("pl-PL")} zł` },
          ]}
          rows={[
            { label: "Powierzchnia ścian + sufitów (po odjęciu otworów)", value: `${netArea.toFixed(1)} m²` },
            { label: "Liczba warstw malowania", value: `${coats} warstwy (łącznie ${totalPaintArea.toFixed(1)} m²)` },
            { label: "Wydajność katalogowa farby", value: `${coverageM2PerL} m² / L` },
            { label: "Zalecany grunt podłoża (1 L / 10 m²)", value: `ok. ${primerLiters} L` },
            { label: "Szacowany koszt zakupu farby", value: `${estimatedCost.toLocaleString("pl-PL")} zł`, strong: true },
          ]}
        />
      </div>
    </div>
  );
}
