"use client";

import React, { useRef, useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon, Clock } from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

interface FreelanceRateCalculatorProps {
  onBack: () => void;
}

export function FreelanceRateCalculator({
  onBack,
}: FreelanceRateCalculatorProps) {
  const [roleName, setRoleName] = useState("Specjalista B2B / Freelancer");
  const [targetNetMonthly, setTargetNetMonthly] = useState(12000);
  const [monthlyCosts, setMonthlyCosts] = useState(2400); // ZUS + księgowość + narzędzia
  const [taxRatePct, setTaxRatePct] = useState(12); // np. ryczałt 12% lub liniowy 19%
  const [billableHoursPerWeek, setBillableHoursPerWeek] = useState(30);
  const [vacationWeeksPerYear, setVacationWeeksPerYear] = useState(4);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const workingWeeksPerYear = Math.max(1, 52 - vacationWeeksPerYear);
  const annualBillableHours = workingWeeksPerYear * Math.max(1, billableHoursPerWeek);
  const annualTargetTakeHome = targetNetMonthly * 12;
  const annualCosts = monthlyCosts * 12;

  // Revenue needed before income tax so that after tax and fixed costs user keeps targetNetMonthly
  const taxFactor = Math.max(0.1, 1 - taxRatePct / 100);
  const annualRevenueNet = (annualTargetTakeHome + annualCosts) / taxFactor;
  const monthlyRevenueNet = annualRevenueNet / 12;

  const hourlyNet = annualRevenueNet / annualBillableHours;
  const hourlyGross23 = hourlyNet * 1.23;
  const dailyNet8h = hourlyNet * 8;

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `stawka_godzinowa_${roleName}`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `stawka_godzinowa_${roleName}`);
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
              Kalkulator Stawki Godzinowej Freelancera / B2B → PDF
            </h1>
            <p className="text-sm text-slate-500">
              Policz minimalną stawkę godzinową i dniówkę netto/brutto uwzględniając ZUS, koszty, podatki i urlop.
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

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_360px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Stanowisko / Specjalizacja
            </label>
            <input
              type="text"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Cel zarobków „na rękę” (zł / mies.)
              </label>
              <input
                type="number"
                min={0}
                step="500"
                value={targetNetMonthly}
                onChange={(e) => setTargetNetMonthly(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Koszty stałe: ZUS, księgowość, biuro (zł / mies.)
              </label>
              <input
                type="number"
                min={0}
                step="100"
                value={monthlyCosts}
                onChange={(e) => setMonthlyCosts(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Podatek dochodowy (%)
              </label>
              <select
                value={taxRatePct}
                onChange={(e) => setTaxRatePct(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value={8.5}>Ryczałt 8,5%</option>
                <option value={12}>Ryczałt 12%</option>
                <option value={15}>Ryczałt 15%</option>
                <option value={19}>Liniowy 19%</option>
                <option value={17}>Skala ~17%</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Rozliczane godz. / tydz.
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={billableHoursPerWeek}
                onChange={(e) => setBillableHoursPerWeek(parseFloat(e.target.value) || 1)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Urlop + choroba (tyg./rok)
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={vacationWeeksPerYear}
                onChange={(e) => setVacationWeeksPerYear(parseFloat(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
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
            <div className="text-4xl font-extrabold text-amber-400 mt-1">
              {Math.ceil(hourlyNet)} zł{" "}
              <span className="text-base font-semibold text-white">/ h</span>
            </div>
            <div className="text-xs text-slate-300 mt-1">
              Brutto (23% VAT): <strong>{Math.ceil(hourlyGross23)} zł / h</strong>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-300">
              <span>Dniówka (8h netto):</span>
              <strong className="text-white">{Math.ceil(dailyNet8h).toLocaleString("pl-PL")} zł</strong>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Wymagana faktura / mies.:</span>
              <strong className="text-white">{Math.ceil(monthlyRevenueNet).toLocaleString("pl-PL")} zł netto</strong>
            </div>
            <div className="flex justify-between text-slate-300 pt-2 border-t border-white/10">
              <span>Rozliczane godz. / rok:</span>
              <strong className="text-amber-300">{annualBillableHours} h</strong>
            </div>
          </div>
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
            KALKULACJA STAWKI GODZINOWEJ B2B — {roleName}
          </div>
          <div style={{ marginTop: "24px", fontSize: "14px", lineHeight: 2 }}>
            <div>Cel zarobków na rękę: <strong>{targetNetMonthly.toLocaleString("pl-PL")} zł / mies.</strong></div>
            <div>Koszty stałe firmy: <strong>{monthlyCosts.toLocaleString("pl-PL")} zł / mies.</strong> · Podatek: <strong>{taxRatePct}%</strong></div>
            <div>Czas pracy: <strong>{billableHoursPerWeek} h/tydz.</strong> · Urlop: <strong>{vacationWeeksPerYear} tyg./rok</strong> ({annualBillableHours} h/rok)</div>
            <div style={{ fontSize: "20px", color: "#D97706", marginTop: "12px", fontWeight: 800 }}>
              Minimalna stawka godzinowa: {Math.ceil(hourlyNet)} zł netto ({Math.ceil(hourlyGross23)} zł brutto)
            </div>
            <div>Dniówka (8h): <strong>{Math.ceil(dailyNet8h).toLocaleString("pl-PL")} zł netto</strong> · Przychód miesięczny: <strong>{Math.ceil(monthlyRevenueNet).toLocaleString("pl-PL")} zł netto</strong></div>
          </div>
        </div>
      </div>
    </div>
  );
}
