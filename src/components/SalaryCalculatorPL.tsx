"use client";

import React, { useRef, useState } from "react";
import { ArrowLeft, BarChart3, Check, Download, Image as ImageIcon, Printer, Save, Wallet } from "lucide-react";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import {
  computePolishSalary,
  computeSalaryComparison2026,
  ContractType,
} from "@/lib/calcMath";
import { getPayrollParamsByYear } from "@/lib/payrollParams";
import { getWarsawYear } from "@/lib/warsawDate";
import { formatCurrency } from "@/lib/formatters";
import { saveCalcToDesk } from "@/lib/calcStorage";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

interface SalaryCalculatorPLProps {
  onBack: () => void;
}

export function SalaryCalculatorPL({ onBack }: SalaryCalculatorPLProps) {
  const [contract, setContract] = useState<ContractType>("uop");
  const [grossSalary, setGrossSalary] = useState(8500);
  const [under26, setUnder26] = useState(false);
  const [pit2, setPit2] = useState(true);
  const [commutingKup, setCommutingKup] = useState(false);
  const [ppkEnabled, setPpkEnabled] = useState(false);
  const [studentZlecenie, setStudentZlecenie] = useState(false);
  const [voluntaryChorobowe, setVoluntaryChorobowe] = useState(false);
  const [dzieloKup50, setDzieloKup50] = useState(false);
  const [higherBracket, setHigherBracket] = useState(false);
  const [viewMode, setViewMode] = useState<"single" | "compare">("single");
  const [b2bRyczaltPct, setB2bRyczaltPct] = useState(12);
  const [savedNotice, setSavedNotice] = useState(false);
  const [payrollYear, setPayrollYear] = useState<number>(() => (getWarsawYear() >= 2027 ? 2027 : 2026));
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const activeParams = getPayrollParamsByYear(payrollYear);
  const minWage = activeParams.minWageGrossMonthly;
  const minHourly = activeParams.minHourlyGross;
  const g = Math.max(0, Number(grossSalary) || 0);
  const res = computePolishSalary({
    contract,
    grossSalary: g,
    under26,
    pit2,
    commutingKup,
    ppkEnabled,
    studentZlecenie,
    voluntaryChoroboweZlecenie: voluntaryChorobowe,
    dzieloKup50,
    higherTaxBracket: higherBracket,
  });

  const safeG = g > 0 ? g : 1;
  const netPct = (res.netSalary / safeG) * 100;
  const zusPct = (res.zusTotal / safeG) * 100;
  const healthPct = (res.zdrowotna / safeG) * 100;
  const pitPct = (res.pit / safeG) * 100;
  const ppkPct = (res.ppkEmployee / safeG) * 100;
  const pitExemptByRelief =
    (contract !== "dzielo" && under26) || (contract === "zlecenie" && studentZlecenie);
  const comparisonRows = computeSalaryComparison2026(g, {
    under26,
    dzieloKup50: true,
    b2bRyczaltPct,
  });
  const maxCompNet = Math.max(1, ...comparisonRows.map((r) => r.netTakeHome));

  const contractLabels: Record<ContractType, string> = {
    uop: "Umowa o pracę (UoP)",
    zlecenie: "Umowa zlecenie",
    dzielo: "Umowa o dzieło",
  };

  const handleSaveToDesk = () => {
    saveCalcToDesk({
      id: "calc-salary",
      toolSlug: "salary",
      title: `Wynagrodzenie ${contractLabels[contract]}`,
      meta: `Brutto ${g.toLocaleString("pl-PL")} zł → Netto ${res.netSalary.toFixed(0)} zł`,
      href: "/kalkulator-wynagrodzen",
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `wynagrodzenie_${contract}_${g}zl`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    handleSaveToDesk();
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `wynagrodzenie_${contract}_${g}zl`);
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
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
              <span>
                Przepisy PL {activeParams.year} ({activeParams.legalAct}) · Płaca min. {formatCurrency("PLN", minWage)} · Zlecenie min. {formatCurrency("PLN", minHourly)}/h
              </span>
              <span className="inline-flex items-center gap-1 normal-case">
                {[2026, 2027].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setPayrollYear(yr)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      payrollYear === yr
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-amber-400"
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </span>
            </div>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
              Kalkulator Wynagrodzeń {activeParams.year} (Brutto → Netto)
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#9CA6B8]">
              UoP, zlecenie i dzieło — składki ZUS, zdrowotna 9%, PIT-2 (300 zł), II próg 32%, ulga do 26 lat i koszt pracodawcy.
              {activeParams.provisionalFieldsNote ? ` ${activeParams.provisionalFieldsNote}` : ""}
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

      {/* Mode & Contract Type Switcher */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {viewMode === "single" &&
            (["uop", "zlecenie", "dzielo"] as ContractType[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setContract(c)}
                className={`rounded-xl border px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                  contract === c
                    ? "border-slate-950 dark:border-[#DFA44C] bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F] shadow-sm"
                    : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-700 dark:text-[#C5CDD9] hover:border-amber-500"
                }`}
              >
                {contractLabels[c]}
              </button>
            ))}
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode("single")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              viewMode === "single"
                ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                : "text-slate-600 dark:text-[#A7B1C2] hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Pojedyncza kalkulacja
          </button>
          <button
            type="button"
            onClick={() => setViewMode("compare")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              viewMode === "compare"
                ? "bg-amber-500 dark:bg-[#DFA44C] text-slate-950 dark:text-[#090B0F]"
                : "text-slate-600 dark:text-[#A7B1C2] hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Porównaj formy (UoP/B2B)
          </button>
        </div>
      </div>

      {viewMode === "compare" && (
        <section className="mb-6 rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-950 dark:text-[#F6F5F2]">
                Porównanie 2026 dla jednego budżetu pracodawcy / klienta
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#9CA6B8]">
                Punkt odniesienia: UoP <strong>{g.toLocaleString("pl-PL")} zł brutto</strong>{" "}
                (koszt pracodawcy / faktura netto B2B:{" "}
                <strong className="text-slate-900 dark:text-[#F4F5F7] tabular-nums">
                  {Math.round(res.totalEmployerCost).toLocaleString("pl-PL")} zł/mies.
                </strong>
                ). Wartości B2B mają charakter poglądowy (Duży ZUS 2026 bez chorobowego).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-[#A7B1C2]">
                <span className="font-semibold">Ryczałt B2B:</span>
                {[8.5, 12, 15].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setB2bRyczaltPct(r)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold tabular-nums cursor-pointer ${
                      b2bRyczaltPct === r
                        ? "border-slate-950 dark:border-[#DFA44C] bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                        : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] text-slate-700 dark:text-[#C5CDD9] hover:border-amber-500"
                    }`}
                  >
                    {r}%
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={0}
                step={500}
                value={grossSalary}
                aria-label="Kwota brutto UoP do porównania"
                onChange={(e) => setGrossSalary(parseFloat(e.target.value) || 0)}
                className="w-32 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#10141B] px-3 py-1.5 text-sm font-extrabold text-slate-950 dark:text-[#F6F5F2] tabular-nums focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            {comparisonRows.map((row) => {
              const barPct = Math.max(4, (row.netTakeHome / maxCompNet) * 100);
              const isBest = row.netTakeHome === maxCompNet;
              return (
                <div
                  key={row.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isBest
                      ? "border-emerald-300 dark:border-emerald-400/35 bg-emerald-50/50 dark:bg-emerald-500/12"
                      : "border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#141923]/90"
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                    <div>
                      <span className="text-sm font-bold text-slate-950 dark:text-[#F6F5F2]">{row.label}</span>
                      <span className="ml-2 text-[11px] text-slate-500 dark:text-[#9CA6B8]">{row.subtitle}</span>
                    </div>
                    <div className="flex items-baseline gap-3 tabular-nums">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-[#9CA6B8]">
                        Zostaje: <strong className="text-slate-800 dark:text-[#E6E9EF]">{row.retentionPct.toFixed(1)}%</strong>
                      </span>
                      <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                        {row.netTakeHome.toLocaleString("pl-PL")} zł netto
                      </span>
                    </div>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-200/80 dark:bg-[#0C0F15] overflow-hidden">
                    <div
                      style={{ width: `${barPct}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        isBest ? "bg-emerald-500" : row.id.startsWith("b2b") ? "bg-amber-500" : "bg-slate-800"
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#9CA6B8]">
            * UoP obejmuje płatny urlop, L4 i okres wypowiedzenia; B2B nie uwzględnia kosztów księgowości, VAT ani urlopu. Wyliczenia mają charakter orientacyjny — skonsultuj wybór formy opodatkowania z księgowym.
          </p>
        </section>
      )}

      {/* Live Visual Breakdown Bar */}
      <div className="mb-6 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-5 text-white shadow-lg">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Podział wynagrodzenia brutto ({g.toLocaleString("pl-PL")} zł)
          </span>
          <span className="text-slate-300 tabular-nums">
            Na rękę:{" "}
            <strong className="text-emerald-400">
              {res.netSalary.toFixed(2)} zł ({netPct.toFixed(1)}%)
            </strong>
          </span>
        </div>
        <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-800 ring-1 ring-white/10">
          <div style={{ width: `${netPct}%` }} className="bg-emerald-500 transition-all duration-300" />
          <div style={{ width: `${zusPct}%` }} className="bg-sky-500 transition-all duration-300" />
          <div style={{ width: `${healthPct}%` }} className="bg-amber-500 transition-all duration-300" />
          <div style={{ width: `${pitPct}%` }} className="bg-rose-500 transition-all duration-300" />
          {ppkPct > 0 && (
            <div style={{ width: `${ppkPct}%` }} className="bg-violet-500 transition-all duration-300" />
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-300 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Na rękę ({netPct.toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
            ZUS ({zusPct.toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Zdrowotna 9% ({healthPct.toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Zaliczka PIT ({pitPct.toFixed(0)}%)
          </span>
          {ppkPct > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
              PPK ({ppkPct.toFixed(0)}%)
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_380px]">
        <section className="card-3d rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-[#A7B1C2]">
              Wynagrodzenie miesięczne brutto (zł)
            </label>
            <input
              type="number"
              min={0}
              step="100"
              value={grossSalary}
              onChange={(e) => setGrossSalary(parseFloat(e.target.value) || 0)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2.5 text-base font-extrabold text-slate-950 dark:text-[#F6F5F2] tabular-nums focus:border-amber-500 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[minWage, 6500, 8500, 12000, 15000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setGrossSalary(v)}
                  className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-[#A7B1C2] hover:border-amber-500 hover:text-amber-700 tabular-nums"
                >
                  {formatCurrency("PLN", v, { alwaysTwoDecimals: false })}
                  {v === minWage ? ` (min. ${activeParams.year})` : ""}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-2 text-xs text-slate-700 dark:text-[#C5CDD9]">
            {contract === "uop" && g > 0 && g < minWage && (
              <div className="rounded-xl border border-amber-200 dark:border-[#E4AB52]/30 bg-amber-50 dark:bg-[#DFB36B]/15 px-3 py-2 text-[11px] text-amber-900 dark:text-[#F2D59B]">
                Kwota poniżej płacy minimalnej {activeParams.year} ({formatCurrency("PLN", minWage)} brutto dla pełnego etatu, {activeParams.legalAct}). Dla niepełnego etatu obliczenie ma charakter poglądowy.
              </div>
            )}
            {contract === "zlecenie" && (
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] px-3 py-2 text-[11px] text-slate-600 dark:text-[#A7B1C2]">
                Minimalna stawka godzinowa w {activeParams.year} r. wynosi <strong>{formatCurrency("PLN", minHourly)}/h brutto</strong> ({activeParams.legalAct}, wymagane potwierdzanie liczby godzin — art. 8a–8b).
              </div>
            )}
            {contract !== "dzielo" && (
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={under26}
                  onChange={(e) => setUnder26(e.target.checked)}
                  className="h-4 w-4 accent-amber-600"
                />
                <span>Ulga dla młodych do 26 lat (0% PIT do limitu 85 528 zł/rok — art. 21 ust. 1 pkt 148)</span>
              </label>
            )}

            <label className={`flex items-center gap-2 ${pitExemptByRelief ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
              <input
                type="checkbox"
                checked={pit2}
                disabled={pitExemptByRelief}
                onChange={(e) => setPit2(e.target.checked)}
                className="h-4 w-4 accent-amber-600"
              />
              <span>
                Złożony PIT-2 (kwota zmniejszająca podatek 300 zł/mies.)
                {pitExemptByRelief ? " — nieaktywne przy zerowym PIT" : ""}
              </span>
            </label>

            <label className={`flex items-center gap-2 ${pitExemptByRelief ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
              <input
                type="checkbox"
                checked={higherBracket}
                disabled={pitExemptByRelief}
                onChange={(e) => setHigherBracket(e.target.checked)}
                className="h-4 w-4 accent-amber-600"
              />
              <span>
                II próg podatkowy PIT 32% (powyżej 120 000 zł/rok)
                {pitExemptByRelief ? " — nieaktywne przy zerowym PIT" : ""}
              </span>
            </label>

            {contract === "uop" && (
              <>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={commutingKup}
                    onChange={(e) => setCommutingKup(e.target.checked)}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <span>Praca poza miejscem zamieszkania (KUP 300 zł zamiast 250 zł)</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={ppkEnabled}
                    onChange={(e) => setPpkEnabled(e.target.checked)}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <span>Uczestnictwo w PPK (2% pracownik + 1,5% pracodawca)</span>
                </label>
              </>
            )}

            {contract === "zlecenie" && (
              <>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={studentZlecenie}
                    onChange={(e) => setStudentZlecenie(e.target.checked)}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <span>Status ucznia / studenta do 26 lat (Brutto = Netto, bez ZUS i PIT)</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={voluntaryChorobowe}
                    onChange={(e) => setVoluntaryChorobowe(e.target.checked)}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <span>Dobrowolna składka chorobowa ZUS (2,45%)</span>
                </label>
              </>
            )}

            {contract === "dzielo" && (
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={dzieloKup50}
                  onChange={(e) => setDzieloKup50(e.target.checked)}
                  className="h-4 w-4 accent-amber-600"
                />
                <span>Autorskie koszty uzyskania przychodu 50% (zamiast 20%)</span>
              </label>
            )}
          </div>
        </section>

        <aside className="rounded-2xl border-2 border-slate-950 dark:border-[#E4AB52]/40 bg-white dark:bg-[#141923] p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-[#F6F5F2]">
            <Wallet className="h-4 w-4 text-emerald-600" />
            Twoje wynagrodzenie „na rękę”
          </div>
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-400/30 p-4 text-center">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              NETTO MIESIĘCZNIE
            </div>
            <div className="text-3xl font-extrabold text-slate-950 dark:text-[#F6F5F2] mt-1 tabular-nums">
              {res.netSalary.toLocaleString("pl-PL", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              zł
            </div>
          </div>

          <div className="space-y-2 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Składka emerytalna (9,76%):</span>
              <strong>{res.zusEmerytalna.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Składka rentowa (1,50%):</span>
              <strong>{res.zusRentowa.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Składka chorobowa (2,45%):</span>
              <strong>{res.zusChorobowa.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Składka zdrowotna (9%):</span>
              <strong>{res.zdrowotna.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#9CA6B8]">Zaliczka na PIT ({higherBracket ? "32%" : "12%"}):</span>
              <strong>{res.pit.toFixed(2)} zł</strong>
            </div>
            {res.ppkEmployee > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-[#9CA6B8]">PPK pracownika (2%):</span>
                <strong>{res.ppkEmployee.toFixed(2)} zł</strong>
              </div>
            )}
            <div className="pt-2 border-t border-slate-100">
              <div className="flex justify-between text-sm">
                <span className="font-semibold text-slate-700 dark:text-[#C5CDD9]">Szac. koszt pracodawcy:</span>
                <strong className="text-amber-700 dark:text-[#E4AB52]">{res.totalEmployerCost.toFixed(2)} zł</strong>
              </div>
              {contract === "zlecenie" && !studentZlecenie && (
                <p className="mt-1 text-[10.5px] text-slate-500 dark:text-[#9CA6B8]">
                  Obejmuje maks. narzut (~20,48%, w tym FP/FGŚP przy przychodzie ≥ płacy minimalnej). Wypłata na zleceniu może podlegać też PPK.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Podstawa prawna 2026 (gov.pl / ZUS / MF) */}
      <section className="mt-6 rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#10141B] p-4 sm:p-5 text-xs text-slate-600 dark:text-[#9CA6B8]">
        <div className="font-bold uppercase tracking-wider text-[11px] text-slate-900 dark:text-[#F4F5F7] mb-2">
          Podstawa prawna i wskaźniki 2026 (gov.pl / ZUS / MF)
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
          <div>
            <span className="text-slate-500 dark:text-[#7E899B]">Płaca minimalna 2026:</span>{" "}
            <strong className="text-slate-900 dark:text-[#F4F5F7]">4 806 zł / 31,40 zł/h</strong>{" "}
            <span className="text-[10.5px]">(Dz.U. 2025 poz. 1242)</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-[#7E899B]">Limit 30-krotności ZUS:</span>{" "}
            <strong className="text-slate-900 dark:text-[#F4F5F7]">282 600 zł / rok</strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-[#7E899B]">Duży ZUS B2B 2026:</span>{" "}
            <strong className="text-slate-900 dark:text-[#F4F5F7]">1 788,29 zł</strong>{" "}
            <span className="text-[10.5px]">(z chor.: 1 926,76 zł)</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-[#7E899B]">Zdrowotna min. / Liniowy odlicz.:</span>{" "}
            <strong className="text-slate-900 dark:text-[#F4F5F7]">432,54 zł / 14 100 zł/rok</strong>
          </div>
        </div>
        <p className="mt-2.5 text-[11px] text-slate-500 dark:text-[#7E899B] leading-relaxed">
          Kalkulacja ma charakter informacyjno-poglądowy (ustawa o PIT, ustawa o systemie ubezpieczeń społecznych, ustawa o świadczeniach opieki zdrowotnej). Nie uwzględnia indywidualnych zwolnień (np. ulga dla rodzin 4+, na powrót, seniorów), składek wypadkowych różnicowanych dla pracodawcy ani przekroczenia limitu 30-krotności w trakcie roku. Nie stanowi porady podatkowej w rozumieniu ustawy o doradztwie podatkowym.
        </p>
      </section>

      {/* Off-screen Executive A4 Report */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <CalculatorPdfSheet
          ref={exportRef}
          badge={
            viewMode === "compare"
              ? "CALCUPDF · PORÓWNANIE FORM 2026"
              : "CALCUPDF · KALKULACJA PŁAC 2026"
          }
          title={
            viewMode === "compare"
              ? `Porównanie UoP / Zlecenie / Dzieło / B2B (2026)`
              : `Kalkulacja Wynagrodzenia — ${contractLabels[contract]}`
          }
          subtitle={
            viewMode === "compare"
              ? `Szacunkowe porównanie kwoty na rękę dla jednego budżetu miesięcznego (${Math.round(res.totalEmployerCost).toLocaleString("pl-PL")} zł). Wartości B2B są poglądowe.`
              : "Pełne rozbicie składek ZUS, ubezpieczenia zdrowotnego 9%, zaliczki PIT oraz łącznego kosztu pracodawcy wg stawek 2026."
          }
          metrics={
            viewMode === "compare"
              ? [
                  {
                    label: "Budżet miesięczny",
                    value: `${Math.round(res.totalEmployerCost).toLocaleString("pl-PL")} zł`,
                  },
                  {
                    label: "UoP na rękę",
                    value: `${comparisonRows[0].netTakeHome.toLocaleString("pl-PL")} zł`,
                  },
                  {
                    label: `B2B Ryczałt ${b2bRyczaltPct}%`,
                    value: `${comparisonRows[3].netTakeHome.toLocaleString("pl-PL")} zł`,
                    highlight: true,
                  },
                ]
              : [
                  { label: "Wynagrodzenie brutto", value: `${g.toLocaleString("pl-PL")} zł` },
                  { label: "Wypłata netto (na rękę)", value: `${res.netSalary.toFixed(2)} zł`, highlight: true },
                  { label: "Koszt pracodawcy", value: `${res.totalEmployerCost.toFixed(2)} zł` },
                ]
          }
          rows={
            viewMode === "compare"
              ? comparisonRows.map((row) => ({
                  label: row.label,
                  detail: `${row.subtitle} · zostaje ${row.retentionPct.toFixed(1)}% budżetu`,
                  value: `${row.netTakeHome.toLocaleString("pl-PL")} zł netto`,
                  strong: row.netTakeHome === maxCompNet,
                }))
              : [
                  { label: "Podstawa wynagrodzenia brutto", value: `${g.toFixed(2)} zł` },
                  { label: "Składka emerytalna (9,76%)", value: `-${res.zusEmerytalna.toFixed(2)} zł` },
                  { label: "Składka rentowa (1,50%)", value: `-${res.zusRentowa.toFixed(2)} zł` },
                  { label: "Składka chorobowa (2,45%)", value: `-${res.zusChorobowa.toFixed(2)} zł` },
                  { label: "Składka zdrowotna (9%)", value: `-${res.zdrowotna.toFixed(2)} zł` },
                  {
                    label: `Zaliczka PIT (${higherBracket ? "32%" : "12%"})${pit2 ? " z ulgą PIT-2" : ""}`,
                    value: `-${res.pit.toFixed(2)} zł`,
                  },
                  ...(res.ppkEmployee > 0
                    ? [{ label: "Wpłata pracownika PPK (2%)", value: `-${res.ppkEmployee.toFixed(2)} zł` }]
                    : []),
                  {
                    label: "Wynagrodzenie netto do wypłaty",
                    detail: `Stanowi ${netPct.toFixed(1)}% kwoty brutto`,
                    value: `${res.netSalary.toFixed(2)} zł`,
                    strong: true,
                  },
                ]
          }
          summaryTitle={
            viewMode === "compare"
              ? "Punkt odniesienia (budżet pracodawcy / faktura netto B2B)"
              : "Szacunkowy łączny koszt zatrudnienia po stronie pracodawcy / zleceniodawcy"
          }
          summaryLeft="Kalkulacja ma charakter poglądowy. Dla B2B przyjęto przybliżony Duży ZUS 2026 bez chorobowego; nie uwzględniono urlopu, L4 ani księgowości."
          summaryRight={`${Math.round(res.totalEmployerCost).toLocaleString("pl-PL")} zł`}
        />
      </div>
    </div>
  );
}
