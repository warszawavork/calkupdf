"use client";

import React, { useRef, useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon, Percent, TrendingUp } from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

interface MarginVatCalculatorProps {
  onBack: () => void;
}

export function MarginVatCalculator({ onBack }: MarginVatCalculatorProps) {
  const [productName, setProductName] = useState("Produkt / Usługa");
  const [costNet, setCostNet] = useState(1000);
  const [sellNet, setSellNet] = useState(1450);
  const [vatRate, setVatRate] = useState(23);
  const [monthlyUnits, setMonthlyUnits] = useState(20);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const profitNet = sellNet - costNet;
  const marginPct = sellNet > 0 ? (profitNet / sellNet) * 100 : 0;
  const markupPct = costNet > 0 ? (profitNet / costNet) * 100 : 0;
  const vatAmount = (sellNet * vatRate) / 100;
  const sellGross = sellNet + vatAmount;
  const monthlyProfitNet = profitNet * monthlyUnits;

  // Visual proportions of gross selling price
  const safeGross = sellGross > 0 ? sellGross : 1;
  const costShare = Math.max(0, Math.min(100, (costNet / safeGross) * 100));
  const profitShare = Math.max(0, Math.min(100, (Math.max(0, profitNet) / safeGross) * 100));
  const vatShare = Math.max(0, Math.min(100, (vatAmount / safeGross) * 100));

  const applyTargetMargin = (targetPct: number) => {
    if (costNet <= 0 || targetPct >= 100) return;
    setSellNet(Math.round((costNet / (1 - targetPct / 100)) * 100) / 100);
  };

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
              Kalkulator Marży, Narzutu i VAT → PDF / JPG
            </h1>
            <p className="text-sm text-slate-500">
              Wizualna struktura ceny brutto, szybkie progi marży i prognoza miesięcznego zysku.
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:from-amber-700 hover:to-orange-600"
          >
            <Download className="h-4 w-4" />
            Pobierz PDF
          </button>
        </div>
      </div>

      {/* Live Visual Breakdown Bar (Instant Visual Hook) */}
      <div className="mb-6 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-5 text-white shadow-lg">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-amber-300 uppercase tracking-wider">
            Struktura ceny sprzedaży brutto ({sellGross.toFixed(2)} zł)
          </span>
          <span className="text-slate-300">
            Marża: <strong className="text-white">{marginPct.toFixed(1)}%</strong> · Narzut:{" "}
            <strong className="text-white">{markupPct.toFixed(1)}%</strong>
          </span>
        </div>

        <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-800 ring-1 ring-white/10">
          <div
            style={{ width: `${costShare}%` }}
            className="bg-slate-500 transition-all duration-300"
            title={`Koszt zakupu: ${costShare.toFixed(1)}%`}
          />
          <div
            style={{ width: `${profitShare}%` }}
            className="bg-emerald-500 transition-all duration-300"
            title={`Zysk netto: ${profitShare.toFixed(1)}%`}
          />
          <div
            style={{ width: `${vatShare}%` }}
            className="bg-amber-500 transition-all duration-300"
            title={`Podatek VAT: ${vatShare.toFixed(1)}%`}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-5 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
            Koszt ({costShare.toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Zysk netto ({profitShare.toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Podatek VAT ({vatShare.toFixed(0)}%)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Koszt zakupu netto (zł)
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
          </div>

          {/* Quick Target Margin Presets */}
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold text-slate-500">
              Ustaw docelową marżę 1 kliknięciem:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[15, 25, 35, 50].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyTargetMargin(pct)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-amber-500 hover:bg-amber-50 hover:text-amber-800"
                >
                  Marża {pct}%
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Stawka VAT (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                list="calcupdf-margin-vat-presets"
                value={vatRate}
                onChange={(e) =>
                  setVatRate(
                    Math.max(0, Math.min(100, parseFloat(e.target.value) || 0))
                  )
                }
                placeholder="np. 23"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <datalist id="calcupdf-margin-vat-presets">
                <option value="23">23% (PL)</option>
                <option value="8">8% (PL)</option>
                <option value="5">5% (PL / UK)</option>
                <option value="0">0%</option>
                <option value="21">21% (LT / CZ / NL / ES)</option>
                <option value="20">20% (UK / FR / AT)</option>
                <option value="19">19% (DE)</option>
                <option value="9">9% (LT / NL)</option>
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Wolumen (szt. / mies.)
              </label>
              <input
                type="number"
                min={1}
                value={monthlyUnits}
                onChange={(e) => setMonthlyUnits(parseInt(e.target.value, 10) || 1)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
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
          <div className="space-y-2 text-sm pt-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Zysk netto (1 szt.):</span>
              <strong className={profitNet >= 0 ? "text-emerald-700" : "text-red-600"}>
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

          {/* Monthly Profit Projection */}
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              Zysk miesięczny ({monthlyUnits} szt.):
            </div>
            <strong className="text-base font-extrabold text-emerald-700">
              {Math.round(monthlyProfitNet).toLocaleString("pl-PL")} zł
            </strong>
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
            <div>Zysk netto (1 szt.): <strong>{profitNet.toFixed(2)} zł</strong></div>
            <div>Marża: <strong>{marginPct.toFixed(2)}%</strong> · Narzut: <strong>{markupPct.toFixed(2)}%</strong></div>
            <div>VAT ({vatRate}%): <strong>{vatAmount.toFixed(2)} zł</strong></div>
            <div style={{ fontSize: "18px", marginTop: "12px", color: "#D97706" }}>
              Cena sprzedaży brutto: <strong>{sellGross.toFixed(2)} zł</strong>
            </div>
            <div style={{ marginTop: "12px", color: "#15803D" }}>
              Prognoza zysku miesięcznego ({monthlyUnits} szt.): <strong>{Math.round(monthlyProfitNet).toLocaleString("pl-PL")} zł netto</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
