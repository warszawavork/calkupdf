"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Image as ImageIcon,
  Percent,
  Printer,
  Save,
  TrendingUp,
} from "lucide-react";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import { computeMarginVat } from "@/lib/calcMath";
import { buildCalcScenarioId, saveCalcToDesk, stageOfferItemsForNavigation } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";

interface MarginVatCalculatorProps {
  onBack: () => void;
  onTransferToOffer?: (items: OfferItem[]) => void;
}

export function MarginVatCalculator({ onBack, onTransferToOffer }: MarginVatCalculatorProps) {
  const router = useRouter();
  const [productName, setProductName] = useState("Produkt / Usługa");
  const [costNet, setCostNet] = useState(1000);
  const [sellNet, setSellNet] = useState(1450);
  const [vatRate, setVatRate] = useState(23);
  const [monthlyUnits, setMonthlyUnits] = useState(20);
  const [savedNotice, setSavedNotice] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const res = computeMarginVat(costNet, sellNet, vatRate, monthlyUnits);

  const safeGross = res.sellGross > 0 ? res.sellGross : 1;
  const costShare = Math.max(0, Math.min(100, (costNet / safeGross) * 100));
  const profitShare = Math.max(0, Math.min(100, (Math.max(0, res.profitNet) / safeGross) * 100));
  const vatShare = Math.max(0, Math.min(100, (res.vatAmount / safeGross) * 100));

  const applyTargetMargin = (targetPct: number) => {
    if (costNet <= 0 || targetPct >= 100) return;
    setSellNet(Math.round((costNet / (1 - targetPct / 100)) * 100) / 100);
  };

  const handleSaveToDesk = () => {
    saveCalcToDesk({
      id: buildCalcScenarioId("margin", productName),
      toolSlug: "margin",
      title: `Marża i VAT · ${productName || "Produkt"}`,
      meta: `Marża ${res.marginPct.toFixed(1)}% · Brutto ${res.sellGross.toFixed(2)} zł`,
      href: "/kalkulator-marzy-vat",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleTransfer = () => {
    const items: OfferItem[] = [
      {
        id: `mrg-${Date.now()}`,
        title: productName || "Produkt / Usługa",
        description: `Cena skalkulowana (marża ${res.marginPct.toFixed(1)}%, narzut ${res.markupPct.toFixed(1)}%)`,
        quantity: Math.max(1, monthlyUnits),
        unit: "szt.",
        netPrice: Number(sellNet.toFixed(2)),
        vatRate,
      },
    ];
    if (onTransferToOffer) {
      onTransferToOffer(items);
    } else {
      stageOfferItemsForNavigation(items);
      router.push("/generator-ofert?fromTransfer=1");
    }
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `marza_vat_${productName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `marza_vat_${productName}`);
    } finally {
      setExporting(null);
    }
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
              Pricing B2B · Marża vs Narzut · VAT
            </div>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              Kalkulator Marży, Narzutu i VAT → PDF / JPG
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#9CA6B8]">
              Wizualna struktura ceny brutto, szybkie progi marży i prognoza miesięcznego zysku.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveToDesk}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 dark:border-white/15 bg-slate-950 dark:bg-[#1B2230] px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:hover:border-[#DFA44C]/50 cursor-pointer"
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

      {/* Live Visual Breakdown Bar */}
      <div className="mb-6 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-5 text-white shadow-lg">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-amber-300 uppercase tracking-wider">
            Struktura ceny sprzedaży brutto ({res.sellGross.toFixed(2)} zł)
          </span>
          <span className="text-slate-300 tabular-nums">
            Marża: <strong className="text-white">{res.marginPct.toFixed(1)}%</strong> · Narzut:{" "}
            <strong className="text-white">{res.markupPct.toFixed(1)}%</strong>
          </span>
        </div>

        <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-800 ring-1 ring-white/10">
          <div style={{ width: `${costShare}%` }} className="bg-slate-500 transition-all duration-300" />
          <div style={{ width: `${profitShare}%` }} className="bg-emerald-500 transition-all duration-300" />
          <div style={{ width: `${vatShare}%` }} className="bg-amber-500 transition-all duration-300" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-5 text-[11px] text-slate-300 tabular-nums">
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
        <section className="card-3d rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
              Nazwa produktu / usługi
            </label>
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/14 bg-white dark:bg-[#0D1118] px-3 py-2 text-sm text-slate-950 dark:text-[#F4F5F7] focus:border-amber-500 dark:focus:border-[#E4AB52] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Koszt zakupu netto (zł)
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={costNet}
                onChange={(e) => setCostNet(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/14 bg-white dark:bg-[#0D1118] px-3 py-2 text-sm font-bold text-slate-950 dark:text-[#F4F5F7] tabular-nums focus:border-amber-500 dark:focus:border-[#E4AB52] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Cena sprzedaży netto (zł)
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={sellNet}
                onChange={(e) => setSellNet(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/14 bg-white dark:bg-[#0D1118] px-3 py-2 text-sm font-bold text-slate-950 dark:text-[#F4F5F7] tabular-nums focus:border-amber-500 dark:focus:border-[#E4AB52] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-semibold text-slate-500 dark:text-[#9CA6B8]">
              Ustaw docelową marżę 1 kliknięciem:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[15, 25, 35, 50].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyTargetMargin(pct)}
                  className="rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0E131B] px-3 py-1 text-xs font-semibold text-slate-700 dark:text-[#C5CDD9] hover:border-amber-500 dark:hover:border-[#DFA44C]/60 hover:bg-amber-50 dark:hover:bg-[#DFA44C]/12 hover:text-amber-800 dark:hover:text-[#F5DCAB] transition-colors cursor-pointer"
                >
                  Marża {pct}%
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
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
                  setVatRate(Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)))
                }
                placeholder="np. 23"
                className="w-full rounded-xl border border-slate-300 dark:border-white/14 bg-white dark:bg-[#0D1118] px-3 py-2 text-sm font-bold text-slate-950 dark:text-[#F4F5F7] tabular-nums focus:border-amber-500 dark:focus:border-[#E4AB52] focus:outline-none"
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
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Wolumen (szt. / mies.)
              </label>
              <input
                type="number"
                min={1}
                value={monthlyUnits}
                onChange={(e) => setMonthlyUnits(parseInt(e.target.value, 10) || 1)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/14 bg-white dark:bg-[#0D1118] px-3 py-2 text-sm font-bold text-slate-950 dark:text-[#F4F5F7] tabular-nums focus:border-amber-500 dark:focus:border-[#E4AB52] focus:outline-none"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#9CA6B8] leading-relaxed">
            Stawki VAT w Polsce (art. 41 i 146ef ustawy o VAT): 23% podstawowa, 8% obniżona (m.in. budownictwo mieszkaniowe), 5% (podstawowa żywność, książki), 0% (WDT / eksport). Obliczenia mają charakter pomocniczy.
          </p>
        </section>

        <section className="rounded-2xl border-2 border-slate-950 dark:border-[#E4AB52]/40 bg-white dark:bg-[#141923] p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-[#F6F5F2]">
            <Percent className="h-4 w-4 text-amber-600" />
            Wynik kalkulacji
          </div>
          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div className="rounded-xl bg-amber-50 dark:bg-[#DFB36B]/15 border border-amber-200 dark:border-[#E4AB52]/30 p-3.5 text-center">
              <div className="text-[11px] font-bold text-amber-800 dark:text-[#F2D59B]">MARŻA</div>
              <div className="text-2xl font-extrabold text-slate-950 dark:text-[#F6F5F2]">
                {res.marginPct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-[#141923] border border-slate-200 dark:border-white/10 p-3.5 text-center">
              <div className="text-[11px] font-bold text-slate-600 dark:text-[#A7B1C2]">NARZUT</div>
              <div className="text-2xl font-extrabold text-slate-950 dark:text-[#F6F5F2]">
                {res.markupPct.toFixed(1)}%
              </div>
            </div>
          </div>
          <div className="space-y-2 text-sm pt-1 tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Zysk netto (1 szt.):</span>
              <strong className={res.profitNet >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-rose-400"}>
                {res.profitNet.toFixed(2)} zł
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Kwota VAT ({vatRate}%):</span>
              <strong>{res.vatAmount.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-white/10 text-base">
              <span className="font-bold text-slate-950 dark:text-[#F6F5F2]">Cena sprzedaży brutto:</span>
              <strong className="text-amber-700 dark:text-[#E4AB52]">{res.sellGross.toFixed(2)} zł</strong>
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-400/28 p-3.5 flex items-center justify-between tabular-nums">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
              <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Zysk miesięczny ({monthlyUnits} szt.):
            </div>
            <strong className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
              {Math.round(res.monthlyProfitNet).toLocaleString("pl-PL")} zł
            </strong>
          </div>

          <button
            type="button"
            onClick={handleTransfer}
            className="premium-cta inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E9C37E] dark:to-[#C98930] px-4 py-3 text-xs sm:text-sm font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:brightness-105 transition-colors cursor-pointer"
          >
            Przenieś pozycję do Oferty A4
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      </div>

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <CalculatorPdfSheet
          ref={exportRef}
          badge="CALCUPDF · KALKULACJA CENY, MARŻY I VAT"
          title={`Marża, Narzut i VAT — ${productName}`}
          subtitle="Analiza rentowności jednostkowej, struktury ceny brutto oraz szacowanego wyniku miesięcznego."
          metrics={[
            { label: "Marża handlowa", value: `${res.marginPct.toFixed(1)}%`, highlight: true },
            { label: "Narzut (Markup)", value: `${res.markupPct.toFixed(1)}%` },
            { label: "Cena sprzedaży brutto", value: `${res.sellGross.toFixed(2)} zł` },
          ]}
          rows={[
            { label: "Koszt zakupu / wytworzenia netto", value: `${costNet.toFixed(2)} zł` },
            { label: "Cena sprzedaży netto", value: `${sellNet.toFixed(2)} zł` },
            { label: "Zysk netto na 1 sztuce", value: `${res.profitNet.toFixed(2)} zł` },
            { label: `Podatek VAT (${vatRate}%)`, value: `${res.vatAmount.toFixed(2)} zł` },
            {
              label: "Cena sprzedaży brutto dla klienta",
              value: `${res.sellGross.toFixed(2)} zł`,
              strong: true,
            },
          ]}
          summaryTitle={`Prognoza miesięcznego zysku netto (${monthlyUnits} szt.)`}
          summaryLeft="Suma marży jednostkowej przemnożona przez planowany miesięczny wolumen."
          summaryRight={`${Math.round(res.monthlyProfitNet).toLocaleString("pl-PL")} zł netto`}
        />
      </div>
    </div>
  );
}
