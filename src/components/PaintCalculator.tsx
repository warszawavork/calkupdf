"use client";

import React, { useRef, useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon, PaintBucket, ArrowRight } from "lucide-react";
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
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const netArea = Math.max(0, wallAreaM2 + ceilingAreaM2 - deductM2);
  const totalPaintArea = netArea * coats;
  const litersNeeded =
    coverageM2PerL > 0 ? totalPaintArea / coverageM2PerL : 0;
  const bucketsNeeded =
    bucketLiters > 0 ? Math.ceil(litersNeeded / bucketLiters) : 0;
  const primerLiters = Math.ceil(netArea / 10);
  const estimatedCost = bucketsNeeded * pricePerBucket;

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `kalkulator_farby_${roomName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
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
        description: `Gruntowanie + dwukrotne malowanie ścian i sufitów`,
        quantity: Number(netArea.toFixed(1)),
        unit: "m²",
        netPrice: 35,
        vatRate: 23,
      },
    ]);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-xs hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Kalkulator Farby i Malowania → PDF / JPG
            </h1>
            <p className="text-sm text-slate-500">
              Policz litry farby, liczbę wiader i grunt — pobierz listę zakupów A4 lub przenieś do oferty.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJPG}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ImageIcon className="h-4 w-4" />
            JPG
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
          >
            <Download className="h-4 w-4" />
            Pobierz PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_360px]">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Nazwa pomieszczenia
            </label>
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Ściany (m²)
              </label>
              <input
                type="number"
                min={0}
                value={wallAreaM2}
                onChange={(e) => setWallAreaM2(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Sufit (m²)
              </label>
              <input
                type="number"
                min={0}
                value={ceilingAreaM2}
                onChange={(e) => setCeilingAreaM2(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Otwory okna/drzwi (-m²)
              </label>
              <input
                type="number"
                min={0}
                value={deductM2}
                onChange={(e) => setDeductM2(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Liczba warstw
              </label>
              <select
                value={coats}
                onChange={(e) => setCoats(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value={1}>1 warstwa</option>
                <option value={2}>2 warstwy</option>
                <option value={3}>3 warstwy</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Wydajność (m²/L)
              </label>
              <input
                type="number"
                min={1}
                value={coverageM2PerL}
                onChange={(e) => setCoverageM2PerL(parseFloat(e.target.value) || 1)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Wiadro (L)
              </label>
              <select
                value={bucketLiters}
                onChange={(e) => setBucketLiters(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value={2.5}>2,5 L</option>
                <option value={5}>5 L</option>
                <option value={10}>10 L</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Cena wiadra (zł)
              </label>
              <input
                type="number"
                min={0}
                value={pricePerBucket}
                onChange={(e) => setPricePerBucket(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </section>

        <aside className="rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <PaintBucket className="h-4 w-4 text-amber-600" />
            Podsumowanie malowania
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-center">
            <div className="text-xs font-semibold text-amber-800">DO ZAKUPU</div>
            <div className="text-3xl font-extrabold text-slate-900 mt-1">
              {bucketsNeeded} × {bucketLiters} L
            </div>
            <div className="text-xs text-slate-600 mt-1">
              Potrzeba ok. <strong>{litersNeeded.toFixed(1)} L</strong> farby
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Powierzchnia netto:</span>
              <strong>{netArea.toFixed(1)} m²</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Grunt (szac. 1L / 10 m²):</span>
              <strong>ok. {primerLiters} L</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <span className="font-semibold">Szacowany koszt farby:</span>
              <strong className="text-amber-700">
                {estimatedCost.toLocaleString("pl-PL")} zł
              </strong>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTransfer}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800"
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
        <div
          ref={exportRef}
          style={{ width: "794px", minHeight: "1123px", backgroundColor: "#FFFFFF", color: "#0F172A", padding: "48px", fontFamily: "sans-serif" }}
        >
          <div style={{ fontSize: "22px", fontWeight: 800, borderBottom: "2px solid #D97706", paddingBottom: "12px" }}>
            KALKULACJA FARBY I MALOWANIA — {roomName}
          </div>
          <div style={{ marginTop: "24px", fontSize: "14px", lineHeight: 2 }}>
            <div>Powierzchnia do malowania netto: <strong>{netArea.toFixed(1)} m²</strong></div>
            <div>Liczba warstw: <strong>{coats}</strong> (wydajność: {coverageM2PerL} m²/L)</div>
            <div>Potrzebna ilość farby: <strong>{litersNeeded.toFixed(1)} L</strong></div>
            <div style={{ fontSize: "18px", color: "#D97706", marginTop: "8px" }}>
              Do zakupu: <strong>{bucketsNeeded} wiader × {bucketLiters} L</strong> (ok. {estimatedCost} zł)
            </div>
            <div>Zalecany grunt: <strong>ok. {primerLiters} L</strong></div>
          </div>
        </div>
      </div>
    </div>
  );
}
