"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Percent, TrendingUp } from "lucide-react";
import { CalculatorHeader } from "@/components/calculators/CalculatorHeader";
import { CalculatorHistoryPanel } from "@/components/CalculatorHistoryPanel";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { computeMarginVat } from "@/lib/calcMath";
import { formatCurrency } from "@/lib/formatters";
import { buildCalcScenarioId, saveCalcToDesk, stageOfferItemsForNavigation } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";

interface MarginVatCalculatorProps {
  onBack: () => void;
  onTransferToOffer?: (items: OfferItem[]) => void;
}

const fmtPln = (value: number) => formatCurrency("PLN", value);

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

  const safeUnits = Math.max(1, Number(monthlyUnits) || 1);
  const res = computeMarginVat(costNet, sellNet, vatRate, safeUnits);

  const safeGross = res.sellGross > 0 ? res.sellGross : 1;
  const costShare = Math.max(0, Math.min(100, (Math.max(0, costNet) / safeGross) * 100));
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
      meta: `Marża ${res.marginPct.toFixed(1)}% · Brutto ${fmtPln(res.sellGross)}`,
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
        quantity: safeUnits,
        unit: "szt.",
        netPrice: Number(Math.max(0, sellNet).toFixed(2)),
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
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      <CalculatorHeader
        eyebrow="Pricing B2B · Marża vs Narzut · VAT"
        title="Kalkulator Marży, Narzutu i VAT → PDF / JPG"
        description="Wizualna struktura ceny brutto, szybkie progi marży i prognoza miesięcznego zysku."
        onBack={onBack}
        onSave={handleSaveToDesk}
        saved={savedNotice}
        onExportJPG={handleExportJPG}
        onExportPDF={handleExportPDF}
        exporting={exporting}
      />

      {/* Live Visual Breakdown Bar */}
      <div className="mb-6 rounded-3xl bg-[#20252B] p-5 sm:p-6 text-white shadow-[0_18px_40px_-24px_rgba(32,37,43,0.45)]">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#F4B179] uppercase tracking-[0.08em]">
            Struktura ceny sprzedaży brutto ({fmtPln(res.sellGross)})
          </span>
          <span className="text-white/80 tabular-nums">
            Marża: <strong className="text-white">{res.marginPct.toFixed(1)}%</strong> · Narzut:{" "}
            <strong className="text-white">{res.markupPct.toFixed(1)}%</strong>
          </span>
        </div>

        <div className="flex h-4 w-full overflow-hidden rounded-full bg-white/12">
          <div style={{ width: `${costShare}%` }} className="bg-[#7D8FA3] transition-all duration-300" />
          <div style={{ width: `${profitShare}%` }} className="bg-[#5BA49E] transition-all duration-300" />
          <div style={{ width: `${vatShare}%` }} className="bg-[#E98636] transition-all duration-300" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-white/80 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#7D8FA3]" />
            Koszt ({costShare.toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#5BA49E]" />
            Zysk netto ({profitShare.toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E98636]" />
            Podatek VAT ({vatShare.toFixed(0)}%)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)] space-y-5">
          <div>
            <label
              htmlFor="margin-product-name"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
            >
              Nazwa produktu / usługi
            </label>
            <input
              id="margin-product-name"
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="margin-cost-net"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Koszt zakupu netto (zł)
              </label>
              <input
                id="margin-cost-net"
                type="number"
                min={0}
                step="1"
                value={costNet}
                onChange={(e) => setCostNet(parseFloat(e.target.value) || 0)}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="margin-sell-net"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Cena sprzedaży netto (zł)
              </label>
              <input
                id="margin-sell-net"
                type="number"
                min={0}
                step="1"
                value={sellNet}
                onChange={(e) => setSellNet(parseFloat(e.target.value) || 0)}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#4E5866]">
              Ustaw docelową marżę 1 kliknięciem:
            </span>
            <div className="flex flex-wrap gap-2">
              {[15, 25, 35, 50].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyTargetMargin(pct)}
                  className="min-h-[38px] rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FDF1E5] hover:text-[#A94D0E] cursor-pointer"
                >
                  Marża {pct}%
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="margin-vat-rate"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Stawka VAT (%)
              </label>
              <input
                id="margin-vat-rate"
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
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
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
              <label
                htmlFor="margin-monthly-units"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Wolumen (szt. / mies., min. 1)
              </label>
              <input
                id="margin-monthly-units"
                type="number"
                min={1}
                value={monthlyUnits}
                onChange={(e) => setMonthlyUnits(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <p className="text-[11px] text-[#4E5866] leading-relaxed border-t border-[#20252B]/8 pt-3.5">
            Stawki VAT w Polsce (art. 41 i 146ef ustawy o VAT): 23% podstawowa, 8% obniżona (m.in. budownictwo mieszkaniowe), 5% (podstawowa żywność, książki), 0% (WDT / eksport). Obliczenia mają charakter pomocniczy.
          </p>
        </section>

        <section className="rounded-3xl border border-[#20252B]/10 bg-white p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)] space-y-5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#20252B]">
            <Percent className="h-4 w-4 text-[#A94D0E]" />
            Wynik kalkulacji
          </div>

          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div className="rounded-2xl border border-[#F1C9A3] bg-[#FDF1E5] p-4 text-center">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A94D0E]">
                Marża
              </div>
              <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#20252B]">
                {res.marginPct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 text-center">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#4E5866]">
                Narzut
              </div>
              <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#20252B]">
                {res.markupPct.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-sm pt-1 tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Zysk netto (1 szt.):</span>
              <strong className={res.profitNet >= 0 ? "text-[#1F4E4A]" : "text-[#B42318]"}>
                {fmtPln(res.profitNet)}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Kwota VAT ({vatRate}%):</span>
              <strong className="text-[#20252B]">{fmtPln(res.vatAmount)}</strong>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#20252B]/10 text-base">
              <span className="font-bold text-[#20252B]">Cena sprzedaży brutto:</span>
              <strong className="text-[#A94D0E]">{fmtPln(res.sellGross)}</strong>
            </div>
          </div>

          <div className="rounded-2xl bg-[#DCE8E6] p-4 flex items-center justify-between gap-2 tabular-nums">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1F4E4A]">
              <TrendingUp className="h-4 w-4 shrink-0" />
              <span>Zysk miesięczny ({safeUnits} szt.):</span>
            </div>
            <strong className="text-base font-extrabold text-[#1F4E4A] whitespace-nowrap">
              {formatCurrency("PLN", Math.round(res.monthlyProfitNet), { alwaysTwoDecimals: false })}
            </strong>
          </div>

          <button
            type="button"
            onClick={handleTransfer}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(32,37,43,0.45)] transition-colors hover:bg-[#2E353E] cursor-pointer"
          >
            Przenieś pozycję do Oferty A4
            <ArrowRight className="h-4 w-4 text-[#E98636]" />
          </button>

          {/* Live Scaled A4 PDF Preview - standard CalcuPDF right-column document view */}
          <div className="pt-4 border-t border-[#20252B]/10">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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
                badge="CALCUPDF · KALKULACJA CENY, MARŻY I VAT"
                title={`Marża, Narzut i VAT - ${productName}`}
                subtitle="Analiza rentowności jednostkowej, struktury ceny brutto oraz szacowanego wyniku miesięcznego."
                metrics={[
                  { label: "Marża handlowa", value: `${res.marginPct.toFixed(1)}%`, highlight: true },
                  { label: "Narzut (Markup)", value: `${res.markupPct.toFixed(1)}%` },
                  { label: "Cena sprzedaży brutto", value: fmtPln(res.sellGross) },
                ]}
                rows={[
                  { label: "Koszt zakupu / wytworzenia netto", value: fmtPln(costNet) },
                  { label: "Cena sprzedaży netto", value: fmtPln(sellNet) },
                  { label: "Zysk netto na 1 sztuce", value: fmtPln(res.profitNet) },
                  { label: `Podatek VAT (${vatRate}%)`, value: fmtPln(res.vatAmount) },
                  {
                    label: "Cena sprzedaży brutto dla klienta",
                    value: fmtPln(res.sellGross),
                    strong: true,
                  },
                ]}
                summaryTitle={`Prognoza miesięcznego zysku netto (${safeUnits} szt.)`}
                summaryLeft="Suma marży jednostkowej przemnożona przez planowany miesięczny wolumen."
                summaryRight={`${formatCurrency("PLN", Math.round(res.monthlyProfitNet), { alwaysTwoDecimals: false })} netto`}
              />
            </ScaledA4Preview>
          </div>
        </section>
      </div>

      <CalculatorHistoryPanel
        calculator="margin"
        lang="pl"
        currentTitle={productName.trim() || "Kalkulacja marży i VAT"}
        currentPrimaryLabel="Marża handlowa"
        currentPrimaryValue={`${res.marginPct.toFixed(1)}%`}
        currentMetrics={[
          { key: "marginPct", labelPl: "Marża handlowa", labelEn: "Margin", value: Number(res.marginPct.toFixed(2)), unit: "%", formatted: `${res.marginPct.toFixed(1)}%` },
          { key: "markupPct", labelPl: "Narzut (Markup)", labelEn: "Markup", value: Number(res.markupPct.toFixed(2)), unit: "%", formatted: `${res.markupPct.toFixed(1)}%` },
          { key: "profitNet", labelPl: "Zysk netto / szt.", labelEn: "Net profit / unit", value: Number(res.profitNet.toFixed(2)), unit: "PLN", formatted: fmtPln(res.profitNet) },
          { key: "sellGross", labelPl: "Cena brutto", labelEn: "Gross price", value: Number(res.sellGross.toFixed(2)), unit: "PLN", formatted: fmtPln(res.sellGross) },
          { key: "monthlyProfit", labelPl: "Zysk miesięczny netto", labelEn: "Monthly profit", value: Math.round(res.monthlyProfitNet), unit: "PLN", formatted: fmtPln(res.monthlyProfitNet) },
        ]}
        currentInputs={{ productName, costNet, sellNet, vatRate, monthlyUnits }}
        onRestore={(saved) => {
          if (typeof saved.productName === "string") setProductName(saved.productName);
          if (typeof saved.costNet === "number") setCostNet(saved.costNet);
          if (typeof saved.sellNet === "number") setSellNet(saved.sellNet);
          if (typeof saved.vatRate === "number") setVatRate(saved.vatRate);
          if (typeof saved.monthlyUnits === "number") setMonthlyUnits(saved.monthlyUnits);
        }}
      />

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <CalculatorPdfSheet
          ref={exportRef}
          badge="CALCUPDF · KALKULACJA CENY, MARŻY I VAT"
          title={`Marża, Narzut i VAT - ${productName}`}
          subtitle="Analiza rentowności jednostkowej, struktury ceny brutto oraz szacowanego wyniku miesięcznego."
          metrics={[
            { label: "Marża handlowa", value: `${res.marginPct.toFixed(1)}%`, highlight: true },
            { label: "Narzut (Markup)", value: `${res.markupPct.toFixed(1)}%` },
            { label: "Cena sprzedaży brutto", value: fmtPln(res.sellGross) },
          ]}
          rows={[
            { label: "Koszt zakupu / wytworzenia netto", value: fmtPln(costNet) },
            { label: "Cena sprzedaży netto", value: fmtPln(sellNet) },
            { label: "Zysk netto na 1 sztuce", value: fmtPln(res.profitNet) },
            { label: `Podatek VAT (${vatRate}%)`, value: fmtPln(res.vatAmount) },
            {
              label: "Cena sprzedaży brutto dla klienta",
              value: fmtPln(res.sellGross),
              strong: true,
            },
          ]}
          summaryTitle={`Prognoza miesięcznego zysku netto (${safeUnits} szt.)`}
          summaryLeft="Suma marży jednostkowej przemnożona przez planowany miesięczny wolumen."
          summaryRight={`${formatCurrency("PLN", Math.round(res.monthlyProfitNet), { alwaysTwoDecimals: false })} netto`}
        />
      </div>
    </div>
  );
}
