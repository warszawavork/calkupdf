"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock } from "lucide-react";
import { CalculatorHeader } from "@/components/calculators/CalculatorHeader";
import { CalculatorHistoryPanel } from "@/components/CalculatorHistoryPanel";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
import { computeFreelanceRate } from "@/lib/calcMath";
import { getPayrollParamsByYear } from "@/lib/payrollParams";
import { getWarsawYear } from "@/lib/warsawDate";
import { formatCurrency } from "@/lib/formatters";
import { saveCalcToDesk, stageOfferItemsForNavigation } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";
import { OfferItem } from "@/types/offer";

interface FreelanceRateCalculatorProps {
  onBack: () => void;
  onTransferToOffer?: (items: OfferItem[]) => void;
}

const fmtIntPln = (value: number) =>
  formatCurrency("PLN", Math.ceil(value), { alwaysTwoDecimals: false });

export function FreelanceRateCalculator({
  onBack,
  onTransferToOffer,
}: FreelanceRateCalculatorProps) {
  const router = useRouter();
  const [roleName, setRoleName] = useState("Specjalista B2B / Freelancer");
  const [targetNetMonthly, setTargetNetMonthly] = useState(12000);
  const [monthlyCosts, setMonthlyCosts] = useState(2400);
  const [taxRatePct, setTaxRatePct] = useState(12);
  const [billableHoursPerWeek, setBillableHoursPerWeek] = useState(30);
  const [vacationWeeksPerYear, setVacationWeeksPerYear] = useState(4);
  const [savedNotice, setSavedNotice] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const activeParams = getPayrollParamsByYear(getWarsawYear() >= 2027 ? 2027 : 2026);
  const res = computeFreelanceRate({
    targetNetMonthly,
    monthlyCosts,
    taxRatePct,
    billableHoursPerWeek,
    vacationWeeksPerYear,
  });

  const handleSaveToDesk = () => {
    saveCalcToDesk({
      id: "calc-freelance",
      toolSlug: "freelance",
      title: `Stawka B2B · ${roleName || "Specjalista"}`,
      meta: `${fmtIntPln(res.hourlyNet)} netto/h · Dniówka ${fmtIntPln(res.dailyNet8h)}`,
      href: "/kalkulator-stawki-godzinowej",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleTransfer = () => {
    const items: OfferItem[] = [
      {
        id: `b2b-${Date.now()}`,
        title: `Usługi specjalistyczne - ${roleName}`,
        description: `Rozliczenie godzinowe (stawka skalkulowana dla ${billableHoursPerWeek} h/tydz. z uwzględnieniem ${vacationWeeksPerYear} tyg. urlopu)`,
        quantity: Math.max(1, billableHoursPerWeek) * 4,
        unit: "godz.",
        netPrice: Math.ceil(res.hourlyNet),
        vatRate: 23,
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
      await exportElementToPdf(exportRef.current, `stawka_godzinowa_${roleName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `stawka_godzinowa_${roleName}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      <CalculatorHeader
        eyebrow={`Wycena czasu pracy B2B · PL ${activeParams.year} (min. zlecenie ${formatCurrency("PLN", activeParams.minHourlyGross)}/h)`}
        title="Kalkulator Stawki Godzinowej Freelancera / B2B → PDF"
        description="Policz minimalną stawkę godzinową i dniówkę netto/brutto uwzględniając ZUS, koszty, podatki (Skala 12%/32%, Ryczałt, Liniowy) i urlop."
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
              htmlFor="freelance-role-name"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
            >
              Stanowisko / Specjalizacja
            </label>
            <input
              id="freelance-role-name"
              type="text"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="freelance-target-net"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Cel zarobków „na rękę” (zł / mies.)
              </label>
              <input
                id="freelance-target-net"
                type="number"
                min={0}
                step="500"
                value={targetNetMonthly}
                onChange={(e) => setTargetNetMonthly(parseFloat(e.target.value) || 0)}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="freelance-monthly-costs"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Koszty stałe: ZUS, księgowość, biuro (zł / mies.)
              </label>
              <input
                id="freelance-monthly-costs"
                type="number"
                min={0}
                step="100"
                value={monthlyCosts}
                onChange={(e) => setMonthlyCosts(parseFloat(e.target.value) || 0)}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="freelance-tax-rate"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Podatek dochodowy (%)
              </label>
              <select
                id="freelance-tax-rate"
                value={taxRatePct}
                onChange={(e) => setTaxRatePct(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-2 text-sm font-semibold text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              >
                <option value={8.5}>Ryczałt 8,5%</option>
                <option value={12}>Ryczałt 12% / Skala 12%</option>
                <option value={14}>Ryczałt 14%</option>
                <option value={15}>Ryczałt 15%</option>
                <option value={19}>Liniowy 19%</option>
                <option value={32}>Skala II próg 32%</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="freelance-billable-hours"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Rozliczane godz. / tydz.
              </label>
              <input
                id="freelance-billable-hours"
                type="number"
                min={1}
                max={60}
                value={billableHoursPerWeek}
                onChange={(e) => setBillableHoursPerWeek(parseFloat(e.target.value) || 1)}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="freelance-vacation-weeks"
                className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
              >
                Urlop + choroba (tyg./rok)
              </label>
              <input
                id="freelance-vacation-weeks"
                type="number"
                min={0}
                max={20}
                value={vacationWeeksPerYear}
                onChange={(e) => setVacationWeeksPerYear(parseFloat(e.target.value) || 0)}
                className="min-h-[44px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] px-4 py-3 text-xs text-[#4E5866] leading-relaxed">
            <strong className="text-[#20252B]">
              Wskazówka ZUS {activeParams.provisionalCarriedFrom2026 ? `${activeParams.year} (poglądowo z 2026 r.)` : activeParams.year} (JDG):
            </strong>{" "}
            Duży ZUS społeczny bez chorobowej:{" "}
            <strong className="text-[#20252B] tabular-nums">
              {formatCurrency("PLN", activeParams.zusBigWithoutSickness)}/mies.
            </strong>{" "}
            (z chorobową: {formatCurrency("PLN", activeParams.zusBigWithSickness)}) + składka zdrowotna min.{" "}
            <strong className="text-[#20252B] tabular-nums">
              {formatCurrency("PLN", activeParams.minHealthMonthly)}
            </strong>{" "}
            (skala/liniowy) lub{" "}
            <strong className="text-[#20252B] tabular-nums">
              {formatCurrency("PLN", activeParams.ryczaltHealthTiers.tier1)} / {formatCurrency("PLN", activeParams.ryczaltHealthTiers.tier2)} / {formatCurrency("PLN", activeParams.ryczaltHealthTiers.tier3)}
            </strong>{" "}
            (ryczałt). Kalkulator stosuje bezpieczny model narzutu podatku od przychodu - wynik ma charakter poglądowy.
          </div>
        </section>

        <aside className="lg:sticky lg:top-24 rounded-3xl bg-[#20252B] p-6 text-white shadow-[0_18px_40px_-24px_rgba(32,37,43,0.45)] space-y-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[#F4B179]">
            <Clock className="h-4 w-4" />
            Twoja minimalna stawka B2B
          </div>
          <div className="rounded-2xl bg-white/8 border border-white/12 p-5 text-center">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-white/75">
              Stawka godzinowa netto
            </div>
            <div className="mt-1 text-4xl font-extrabold text-[#F4B179] tabular-nums">
              {formatCurrency("PLN", Math.ceil(res.hourlyNet), { alwaysTwoDecimals: false })}
              <span className="text-base font-semibold text-white"> / h</span>
            </div>
            <div className="mt-1.5 text-xs text-white/80 tabular-nums">
              Brutto (23% VAT): <strong>{fmtIntPln(res.hourlyGross23)} / h</strong>
            </div>
          </div>
          <div className="space-y-2.5 text-sm tabular-nums">
            <div className="flex justify-between text-white/80">
              <span>Dniówka (8h netto):</span>
              <strong className="text-white">{fmtIntPln(res.dailyNet8h)}</strong>
            </div>
            <div className="flex justify-between text-white/80">
              <span>Wymagana faktura / mies.:</span>
              <strong className="text-white">{fmtIntPln(res.monthlyRevenueNet)} netto</strong>
            </div>
            <div className="flex justify-between text-white/80 pt-2.5 border-t border-white/12">
              <span>Rozliczane godz. / rok:</span>
              <strong className="text-[#F4B179]">{res.annualBillableHours} h</strong>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTransfer}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#E98636] px-4 py-3 text-xs sm:text-sm font-bold text-[#20252B] transition-colors hover:bg-[#DF7928] cursor-pointer"
          >
            Przenieś stawkę do Oferty A4
            <ArrowRight className="h-4 w-4" />
          </button>

          {/* Live Scaled A4 PDF Preview - standard CalcuPDF right-column document view */}
          <div className="pt-4 border-t border-white/12">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F4B179]">
                  Podgląd dokumentu PDF A4
                </p>
                <p className="text-xs font-semibold text-white">
                  Dokładny widok karty, którą pobierzesz
                </p>
              </div>
              <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white/90">
                Na żywo
              </span>
            </div>
            <ScaledA4Preview>
              <CalculatorPdfSheet
                badge="CALCUPDF · KALKULACJA STAWKI B2B"
                title={`Stawka Godzinowa - ${roleName}`}
                subtitle="Kalkulacja minimalnej stawki godzinowej i dniówki netto/brutto uwzględniająca koszty prowadzenia działalności, podatki i urlop."
                metrics={[
                  { label: "Stawka godzinowa netto", value: `${fmtIntPln(res.hourlyNet)}/h`, highlight: true },
                  { label: "Stawka brutto (23% VAT)", value: `${fmtIntPln(res.hourlyGross23)}/h` },
                  { label: "Dniówka (8h netto)", value: fmtIntPln(res.dailyNet8h) },
                ]}
                rows={[
                  { label: "Cel wynagrodzenia na rękę", value: `${formatCurrency("PLN", targetNetMonthly, { alwaysTwoDecimals: false })} / mies.` },
                  { label: "Koszty stałe firmy (ZUS, księgowość, biuro)", value: `${formatCurrency("PLN", monthlyCosts, { alwaysTwoDecimals: false })} / mies.` },
                  { label: "Stawka podatku dochodowego", value: `${taxRatePct}%` },
                  {
                    label: "Czas pracy i urlop",
                    detail: `${billableHoursPerWeek} h/tydz. × ${res.workingWeeksPerYear} tyg. roboczych`,
                    value: `${res.annualBillableHours} h / rok`,
                  },
                  { label: "Wymagana kwota faktury B2B miesięcznie", value: `${fmtIntPln(res.monthlyRevenueNet)} netto`, strong: true },
                ]}
                summaryTitle="Rekomendowana stawka do ofert dla klientów"
                summaryLeft="Zaokrąglona w górę dla pełnego pokrycia bufora urlopowego i podatkowego."
                summaryRight={`${fmtIntPln(res.hourlyNet)} netto / h`}
              />
            </ScaledA4Preview>
          </div>
        </aside>
      </div>

      <CalculatorHistoryPanel
        calculator="b2b"
        lang="pl"
        currentTitle={`${roleName || "Stawka B2B"} (${taxRatePct}% podatek)`}
        currentPrimaryLabel="Stawka netto / h"
        currentPrimaryValue={`${fmtIntPln(res.hourlyNet)}/h`}
        currentMetrics={[
          {
            key: "hourlyNet",
            labelPl: "Stawka netto / h",
            labelEn: "Hourly net rate",
            value: Math.ceil(res.hourlyNet),
            unit: "zł/h",
            formatted: `${fmtIntPln(res.hourlyNet)}/h`,
          },
          {
            key: "hourlyGross23",
            labelPl: "Stawka brutto (23% VAT)",
            labelEn: "Hourly gross (23% VAT)",
            value: Math.ceil(res.hourlyGross23),
            unit: "zł/h",
            formatted: `${fmtIntPln(res.hourlyGross23)}/h`,
          },
          {
            key: "dailyNet8h",
            labelPl: "Dniówka 8h netto",
            labelEn: "Daily 8h net",
            value: Math.ceil(res.dailyNet8h),
            unit: "zł",
            formatted: fmtIntPln(res.dailyNet8h),
          },
          {
            key: "monthlyRevenueNet",
            labelPl: "Faktura netto / mies.",
            labelEn: "Monthly invoice net",
            value: Math.ceil(res.monthlyRevenueNet),
            unit: "zł",
            formatted: fmtIntPln(res.monthlyRevenueNet),
          },
        ]}
        currentInputs={{
          roleName,
          targetNetMonthly,
          monthlyCosts,
          taxRatePct,
          billableHoursPerWeek,
          vacationWeeksPerYear,
        }}
        onRestore={(saved) => {
          if (typeof saved.roleName === "string") setRoleName(saved.roleName);
          if (typeof saved.targetNetMonthly === "number") setTargetNetMonthly(saved.targetNetMonthly);
          if (typeof saved.monthlyCosts === "number") setMonthlyCosts(saved.monthlyCosts);
          if (typeof saved.taxRatePct === "number") setTaxRatePct(saved.taxRatePct);
          if (typeof saved.billableHoursPerWeek === "number") setBillableHoursPerWeek(saved.billableHoursPerWeek);
          if (typeof saved.vacationWeeksPerYear === "number") setVacationWeeksPerYear(saved.vacationWeeksPerYear);
        }}
      />

      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <CalculatorPdfSheet
          ref={exportRef}
          badge="CALCUPDF · KALKULACJA STAWKI B2B"
          title={`Stawka Godzinowa - ${roleName}`}
          subtitle="Kalkulacja minimalnej stawki godzinowej i dniówki netto/brutto uwzględniająca koszty prowadzenia działalności, podatki i urlop."
          metrics={[
            { label: "Stawka godzinowa netto", value: `${fmtIntPln(res.hourlyNet)}/h`, highlight: true },
            { label: "Stawka brutto (23% VAT)", value: `${fmtIntPln(res.hourlyGross23)}/h` },
            { label: "Dniówka (8h netto)", value: fmtIntPln(res.dailyNet8h) },
          ]}
          rows={[
            { label: "Cel wynagrodzenia na rękę", value: `${formatCurrency("PLN", targetNetMonthly, { alwaysTwoDecimals: false })} / mies.` },
            { label: "Koszty stałe firmy (ZUS, księgowość, biuro)", value: `${formatCurrency("PLN", monthlyCosts, { alwaysTwoDecimals: false })} / mies.` },
            { label: "Stawka podatku dochodowego", value: `${taxRatePct}%` },
            {
              label: "Czas pracy i urlop",
              detail: `${billableHoursPerWeek} h/tydz. × ${res.workingWeeksPerYear} tyg. roboczych`,
              value: `${res.annualBillableHours} h / rok`,
            },
            { label: "Wymagana kwota faktury B2B miesięcznie", value: `${fmtIntPln(res.monthlyRevenueNet)} netto`, strong: true },
          ]}
          summaryTitle="Rekomendowana stawka do ofert dla klientów"
          summaryLeft="Zaokrąglona w górę dla pełnego pokrycia bufora urlopowego i podatkowego."
          summaryRight={`${fmtIntPln(res.hourlyNet)} netto / h`}
        />
      </div>
    </div>
  );
}
