"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Download,
  Image as ImageIcon,
  Printer,
  Save,
} from "lucide-react";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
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
      meta: `${Math.ceil(res.hourlyNet)} zł netto/h · Dniówka ${Math.ceil(res.dailyNet8h)} zł`,
      href: "/kalkulator-stawki-godzinowej",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleTransfer = () => {
    const items: OfferItem[] = [
      {
        id: `b2b-${Date.now()}`,
        title: `Usługi specjalistyczne — ${roleName}`,
        description: `Rozliczenie godzinowe (stawka skalkulowana dla ${billableHoursPerWeek} h/tydz. z uwzględnieniem ${vacationWeeksPerYear} tyg. urlopu)`,
        quantity: billableHoursPerWeek * 4,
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
              {(() => {
                const yr = getWarsawYear() >= 2027 ? 2027 : 2026;
                const params = getPayrollParamsByYear(yr);
                return `Wycena czasu pracy B2B · PL ${params.year} (min. zlecenie ${formatCurrency("PLN", params.minHourlyGross)}/h)`;
              })()}
            </div>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              Kalkulator Stawki Godzinowej Freelancera / B2B → PDF
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#9CA6B8]">
              Policz minimalną stawkę godzinową i dniówkę netto/brutto uwzględniając ZUS, koszty, podatki (Skala 12%/32%, Ryczałt, Liniowy) i urlop.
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
              Stanowisko / Specjalizacja
            </label>
            <input
              type="text"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Cel zarobków „na rękę” (zł / mies.)
              </label>
              <input
                type="number"
                min={0}
                step="500"
                value={targetNetMonthly}
                onChange={(e) => setTargetNetMonthly(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Koszty stałe: ZUS, księgowość, biuro (zł / mies.)
              </label>
              <input
                type="number"
                min={0}
                step="100"
                value={monthlyCosts}
                onChange={(e) => setMonthlyCosts(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Podatek dochodowy (%)
              </label>
              <select
                value={taxRatePct}
                onChange={(e) => setTaxRatePct(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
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
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Rozliczane godz. / tydz.
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={billableHoursPerWeek}
                onChange={(e) => setBillableHoursPerWeek(parseFloat(e.target.value) || 1)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
                Urlop + choroba (tyg./rok)
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={vacationWeeksPerYear}
                onChange={(e) => setVacationWeeksPerYear(parseFloat(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-sm font-bold tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/75 dark:bg-[#0D1118] px-3.5 py-2.5 text-[11px] text-slate-600 dark:text-[#9CA6B8] leading-relaxed">
            <strong className="text-slate-900 dark:text-[#F4F5F7]">Wskazówka ZUS 2026 (JDG):</strong>{" "}
            Duży ZUS społeczny bez chorobowej: <strong>1 788,29 zł/mies.</strong> (z chorobową: 1 926,76 zł) + składka zdrowotna min. <strong>432,54 zł</strong> (skala/liniowy) lub <strong>498,35 / 830,58 / 1 495,04 zł</strong> (ryczałt). Kalkulator stosuje bezpieczny model narzutu podatku od przychodu — wynik ma charakter poglądowy.
          </div>
        </section>

        <aside className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-6 text-white shadow-xl space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Clock className="h-4 w-4" />
            Twoja minimalna stawka B2B
          </div>
          <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-center">
            <div className="text-[11px] uppercase tracking-wider text-slate-300">
              Stawka godzinowa netto
            </div>
            <div className="text-4xl font-extrabold text-amber-400 mt-1 tabular-nums">
              {Math.ceil(res.hourlyNet)} zł{" "}
              <span className="text-base font-semibold text-white">/ h</span>
            </div>
            <div className="text-xs text-slate-300 mt-1 tabular-nums">
              Brutto (23% VAT): <strong>{Math.ceil(res.hourlyGross23)} zł / h</strong>
            </div>
          </div>
          <div className="space-y-2 text-sm tabular-nums">
            <div className="flex justify-between text-slate-300">
              <span>Dniówka (8h netto):</span>
              <strong className="text-white">{Math.ceil(res.dailyNet8h).toLocaleString("pl-PL")} zł</strong>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Wymagana faktura / mies.:</span>
              <strong className="text-white">{Math.ceil(res.monthlyRevenueNet).toLocaleString("pl-PL")} zł netto</strong>
            </div>
            <div className="flex justify-between text-slate-300 pt-2 border-t border-white/10">
              <span>Rozliczane godz. / rok:</span>
              <strong className="text-amber-300">{res.annualBillableHours} h</strong>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTransfer}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-500 transition-colors"
          >
            Przenieś stawkę do Oferty A4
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
          badge="CALCUPDF · KALKULACJA STAWKI B2B"
          title={`Stawka Godzinowa — ${roleName}`}
          subtitle="Kalkulacja minimalnej stawki godzinowej i dniówki netto/brutto uwzględniająca koszty prowadzenia działalności, podatki i urlop."
          metrics={[
            { label: "Stawka godzinowa netto", value: `${Math.ceil(res.hourlyNet)} zł/h`, highlight: true },
            { label: "Stawka brutto (23% VAT)", value: `${Math.ceil(res.hourlyGross23)} zł/h` },
            { label: "Dniówka (8h netto)", value: `${Math.ceil(res.dailyNet8h).toLocaleString("pl-PL")} zł` },
          ]}
          rows={[
            { label: "Cel wynagrodzenia na rękę", value: `${targetNetMonthly.toLocaleString("pl-PL")} zł / mies.` },
            { label: "Koszty stałe firmy (ZUS, księgowość, biuro)", value: `${monthlyCosts.toLocaleString("pl-PL")} zł / mies.` },
            { label: "Stawka podatku dochodowego", value: `${taxRatePct}%` },
            { label: "Czas pracy i urlop", detail: `${billableHoursPerWeek} h/tydz. × ${52 - vacationWeeksPerYear} tyg. roboczych`, value: `${res.annualBillableHours} h / rok` },
            { label: "Wymagana kwota faktury B2B miesięcznie", value: `${Math.ceil(res.monthlyRevenueNet).toLocaleString("pl-PL")} zł netto`, strong: true },
          ]}
          summaryTitle="Rekomendowana stawka do ofert dla klientów"
          summaryLeft="Zaokrąglona w górę dla pełnego pokrycia bufora urlopowego i podatkowego."
          summaryRight={`${Math.ceil(res.hourlyNet)} zł netto / h`}
        />
      </div>
    </div>
  );
}
