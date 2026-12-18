"use client";

import React, { useRef, useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon, Layers, ArrowRight } from "lucide-react";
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
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const netM2 = Math.max(0, lengthM * widthM);
  const withWasteM2 = netM2 * (1 + wastePct / 100);
  const packsNeeded = packM2 > 0 ? Math.ceil(withWasteM2 / packM2) : 0;
  const purchasedM2 = packsNeeded * packM2;
  const perimeterM = 2 * (lengthM + widthM);
  const skirtingPieces = Math.ceil(perimeterM / 2.4); // 2.4m standard skirting board
  const estimatedCost = purchasedM2 * pricePerM2;

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `kalkulator_paneli_${roomName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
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
              Kalkulator Paneli i Podłóg → PDF / JPG
            </h1>
            <p className="text-sm text-slate-500">
              Policz paczki paneli, zapas na docinki, podkład i listwy przypodłogowe.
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
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Długość pokoju (m)
              </label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={lengthM}
                onChange={(e) => setLengthM(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Szerokość pokoju (m)
              </label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={widthM}
                onChange={(e) => setWidthM(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Zapas / odpad (%)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={wastePct}
                onChange={(e) => setWastePct(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                m² w 1 paczce
              </label>
              <input
                type="number"
                min={0.1}
                step="0.01"
                value={packM2}
                onChange={(e) => setPackM2(parseFloat(e.target.value) || 0.1)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Cena (zł/m²)
              </label>
              <input
                type="number"
                min={0}
                value={pricePerM2}
                onChange={(e) => setPricePerM2(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </section>

        <aside className="rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Layers className="h-4 w-4 text-amber-600" />
            Podsumowanie paneli
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-center">
            <div className="text-xs font-semibold text-amber-800">DO ZAKUPU</div>
            <div className="text-3xl font-extrabold text-slate-900 mt-1">
              {packsNeeded} paczek
            </div>
            <div className="text-xs text-slate-600 mt-1">
              łącznie <strong>{purchasedM2.toFixed(2)} m²</strong>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Powierzchnia netto:</span>
              <strong>{netM2.toFixed(2)} m²</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Podkład pod panele:</span>
              <strong>ok. {Math.ceil(netM2)} m²</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Listwy (obwód {perimeterM.toFixed(1)} m):</span>
              <strong>{skirtingPieces} szt. (2,4 m)</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <span className="font-semibold">Szacowany koszt paneli:</span>
              <strong className="text-amber-700">
                {Math.round(estimatedCost).toLocaleString("pl-PL")} zł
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
            KALKULACJA PANELI PODŁOGOWYCH — {roomName}
          </div>
          <div style={{ marginTop: "24px", fontSize: "14px", lineHeight: 2 }}>
            <div>Wymiary pomieszczenia: <strong>{lengthM} × {widthM} m</strong> ({netM2.toFixed(2)} m² netto)</div>
            <div>Zapas na docinki: <strong>+{wastePct}%</strong> ({withWasteM2.toFixed(2)} m²)</div>
            <div style={{ fontSize: "18px", color: "#D97706", marginTop: "8px" }}>
              Do zakupu: <strong>{packsNeeded} paczek</strong> ({purchasedM2.toFixed(2)} m² · ok. {Math.round(estimatedCost)} zł)
            </div>
            <div>Podkład: <strong>{Math.ceil(netM2)} m²</strong> · Listwy przypodłogowe: <strong>{skirtingPieces} szt. (2,4 m)</strong></div>
          </div>
        </div>
      </div>
    </div>
  );
}
