"use client";

import React, { useRef, useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon, Percent } from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

interface MarginVatCalculatorProps {
  onBack: () => void;
}

export function MarginVatCalculator({ onBack }: MarginVatCalculatorProps) {
  const [productName, setProductName] = useState("Produkt / Usługa");
  const [costNet, setCostNet] = useState(1000);
  const [sellNet, setSellNet] = useState(1450);
  const [vatRate, setVatRate] = useState(23);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const profitNet = sellNet - costNet;
  const marginPct = sellNet > 0 ? (profitNet / sellNet) * 100 : 0;
  const markupPct = costNet > 0 ? (profitNet / costNet) * 100 : 0;
  const vatAmount = (sellNet * vatRate) / 100;
  const sellGross = sellNet + vatAmount;

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `marza_vat_${productName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `marza_vat_${productName}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8">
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
              Kalkulator Marży, Narzutu i VAT → PDF / JPG
            </h1>
            <p className="text-sm text-slate-500">
              Błyskawicznie policz zysk netto, marżę %, narzut % oraz cenę brutto z VAT.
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

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Nazwa produktu / usługi
            </label>
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Cena zakupu / koszt netto (zł)
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={costNet}
              onChange={(e) => setCostNet(parseFloat(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Cena sprzedaży netto (zł)
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={sellNet}
              onChange={(e) => setSellNet(parseFloat(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Stawka VAT (%)
            </label>
            <select
              value={vatRate}
              onChange={(e) => setVatRate(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value={23}>23%</option>
              <option value={8}>8%</option>
              <option value={5}>5%</option>
              <option value={0}>0%</option>
            </select>
          </div>
        </section>

        <section className="rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Percent className="h-4 w-4 text-amber-600" />
            Wynik kalkulacji
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-center">
              <div className="text-[11px] font-semibold text-amber-800">MARŻA</div>
              <div className="text-2xl font-extrabold text-slate-900">
                {marginPct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-center">
              <div className="text-[11px] font-semibold text-slate-600">NARZUT</div>
              <div className="text-2xl font-extrabold text-slate-900">
                {markupPct.toFixed(1)}%
              </div>
            </div>
          </div>
          <div className="space-y-2 text-sm pt-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Zysk netto:</span>
              <strong className="text-emerald-700">
                {profitNet.toFixed(2)} zł
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Kwota VAT ({vatRate}%):</span>
              <strong>{vatAmount.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 text-base">
              <span className="font-bold text-slate-900">Cena sprzedaży brutto:</span>
              <strong className="text-amber-700">{sellGross.toFixed(2)} zł</strong>
            </div>
          </div>
        </section>
      </div>

      {/* Off-screen A4 export */}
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
            color: "#0F172A",
            padding: "48px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ fontSize: "22px", fontWeight: 800, borderBottom: "2px solid #D97706", paddingBottom: "12px" }}>
            KALKULACJA MARŻY, NARZUTU I VAT — {productName}
          </div>
          <div style={{ marginTop: "24px", fontSize: "14px", lineHeight: 2 }}>
            <div>Cena zakupu netto: <strong>{costNet.toFixed(2)} zł</strong></div>
            <div>Cena sprzedaży netto: <strong>{sellNet.toFixed(2)} zł</strong></div>
            <div>Zysk netto: <strong>{profitNet.toFixed(2)} zł</strong></div>
            <div>Marża: <strong>{marginPct.toFixed(2)}%</strong></div>
            <div>Narzut: <strong>{markupPct.toFixed(2)}%</strong></div>
            <div>VAT ({vatRate}%): <strong>{vatAmount.toFixed(2)} zł</strong></div>
            <div style={{ fontSize: "18px", marginTop: "12px", color: "#D97706" }}>
              Cena sprzedaży brutto: <strong>{sellGross.toFixed(2)} zł</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
