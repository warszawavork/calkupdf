"use client";

import React, { useRef, useState } from "react";
import { BarChart3, Info, Wallet } from "lucide-react";
import { CalculatorHeader } from "@/components/calculators/CalculatorHeader";
import { CalculatorHistoryPanel } from "@/components/CalculatorHistoryPanel";
import { CalculatorPdfSheet } from "@/components/CalculatorPdfSheet";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";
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

const fmtPln = (value: number) => formatCurrency("PLN", value);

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
  const [payrollYear, setPayrollYear] = useState<number>(() =>
    getWarsawYear() >= 2027 ? 2027 : 2026
  );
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
      meta: `Brutto ${formatCurrency("PLN", g, { alwaysTwoDecimals: false })} → Netto ${formatCurrency("PLN", res.netSalary, { alwaysTwoDecimals: false })}`,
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
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-8 lg:pb-12">
      <CalculatorHeader
        eyebrow={`Przepisy PL ${activeParams.year} (${activeParams.legalAct}) · Min. ${formatCurrency("PLN", minWage, { alwaysTwoDecimals: false })} · Zlecenie ${fmtPln(minHourly)}/h`}
        title={`Kalkulator Wynagrodzeń ${activeParams.year} (Brutto → Netto)`}
        description="UoP, zlecenie i dzieło - składki ZUS, zdrowotna 9%, PIT-2 (300 zł), II próg 32%, ulga do 26 lat i łączny koszt pracodawcy."
        onBack={onBack}
        onSave={handleSaveToDesk}
        saved={savedNotice}
        onExportJPG={handleExportJPG}
        onExportPDF={handleExportPDF}
        exporting={exporting}
        metaSlot={
          <div className="inline-flex items-center gap-1" role="group" aria-label="Wybór roku podatkowego">
            {[2026, 2027].map((yr) => (
              <button
                key={yr}
                type="button"
                aria-pressed={payrollYear === yr}
                onClick={() => setPayrollYear(yr)}
                className={`min-h-[30px] rounded-lg px-2.5 py-0.5 text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${
                  payrollYear === yr
                    ? "bg-[#20252B] text-white"
                    : "border border-[#20252B]/14 bg-white text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        }
      />

      {activeParams.provisionalCarriedFrom2026 && activeParams.provisionalFieldsNote && (
        <div
          role="note"
          className="mb-5 flex items-start gap-2.5 rounded-2xl border border-[#F1C9A3] bg-[#FDF1E5] px-4 py-3 text-xs text-[#20252B] leading-relaxed"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" />
          <div>
            <strong className="font-bold text-[#A94D0E]">Dane wstępne dla {activeParams.year} r.: </strong>
            {activeParams.provisionalFieldsNote}
          </div>
        </div>
      )}

      {/* Mode & Contract Type Switcher */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Rodzaj umowy">
          {viewMode === "single" &&
            (["uop", "zlecenie", "dzielo"] as ContractType[]).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={contract === c}
                onClick={() => setContract(c)}
                className={`min-h-[42px] rounded-xl border px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  contract === c
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : "border-[#20252B]/12 bg-white text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
                }`}
              >
                {contractLabels[c]}
              </button>
            ))}
        </div>

        <div
          className="inline-flex rounded-xl border border-[#20252B]/12 bg-white p-1"
          role="group"
          aria-label="Tryb widoku"
        >
          <button
            type="button"
            aria-pressed={viewMode === "single"}
            onClick={() => setViewMode("single")}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              viewMode === "single"
                ? "bg-[#20252B] text-white"
                : "text-[#4E5866] hover:text-[#20252B]"
            }`}
          >
            Pojedyncza kalkulacja
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "compare"}
            onClick={() => setViewMode("compare")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              viewMode === "compare"
                ? "bg-[#E98636] text-[#20252B]"
                : "text-[#4E5866] hover:text-[#20252B]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Porównaj formy (UoP/B2B)
          </button>
        </div>
      </div>

      {viewMode === "compare" && (
        <section className="mb-6 rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)] space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="text-base sm:text-lg font-extrabold text-[#20252B]">
                Porównanie {activeParams.year} dla jednego budżetu pracodawcy / klienta
              </h2>
              <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                Punkt odniesienia: UoP{" "}
                <strong className="text-[#20252B]">{formatCurrency("PLN", g, { alwaysTwoDecimals: false })} brutto</strong>{" "}
                (budżet pracodawcy / faktura netto B2B:{" "}
                <strong className="text-[#20252B] tabular-nums">
                  {formatCurrency("PLN", Math.round(res.totalEmployerCost), { alwaysTwoDecimals: false })}/mies.
                </strong>
                ). Wartości B2B mają charakter poglądowy (Duży ZUS{" "}
                {activeParams.provisionalCarriedFrom2026 ? "przeniesiony poglądowo z 2026 r." : "2026"} bez chorobowego).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-[#4E5866]">
                <span className="font-bold">Ryczałt B2B:</span>
                {[8.5, 12, 15].map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={b2bRyczaltPct === r}
                    onClick={() => setB2bRyczaltPct(r)}
                    className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-[11px] font-bold tabular-nums cursor-pointer transition-colors ${
                      b2bRyczaltPct === r
                        ? "border-[#20252B] bg-[#20252B] text-white"
                        : "border-[#20252B]/12 bg-[#FAF8F4] text-[#20252B] hover:border-[#E98636]"
                    }`}
                  >
                    {r}%
                  </button>
                ))}
              </div>
              <label htmlFor="salary-compare-gross" className="sr-only">
                Kwota brutto UoP do porównania
              </label>
              <input
                id="salary-compare-gross"
                type="number"
                min={0}
                step={500}
                value={grossSalary}
                onChange={(e) => setGrossSalary(parseFloat(e.target.value) || 0)}
                className="min-h-[40px] w-32 rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3 py-1.5 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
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
                  className={`rounded-2xl border p-4 transition-colors ${
                    isBest
                      ? "border-[#1F4E4A]/30 bg-[#DCE8E6]/55"
                      : "border-[#20252B]/8 bg-[#FAF8F4]"
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                    <div>
                      <span className="text-sm font-extrabold text-[#20252B]">{row.label}</span>
                      <span className="ml-2 text-[11px] text-[#4E5866]">{row.subtitle}</span>
                    </div>
                    <div className="flex items-baseline gap-3 tabular-nums">
                      <span className="text-[11px] font-medium text-[#4E5866]">
                        Zostaje: <strong className="text-[#20252B]">{row.retentionPct.toFixed(1).replace(".", ",")}%</strong>
                      </span>
                      <span className="text-base font-extrabold text-[#1F4E4A]">
                        {formatCurrency("PLN", row.netTakeHome, { alwaysTwoDecimals: false })} netto
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#20252B]/10 overflow-hidden">
                    <div
                      style={{ width: `${barPct}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${
                        isBest ? "bg-[#1F4E4A]" : row.id.startsWith("b2b") ? "bg-[#E98636]" : "bg-[#20252B]"
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-[#4E5866] leading-relaxed">
            * UoP obejmuje płatny urlop, L4 i okres wypowiedzenia; B2B nie uwzględnia kosztów księgowości, VAT ani urlopu. Wyliczenia mają charakter orientacyjny - skonsultuj wybór formy opodatkowania z księgowym.
          </p>
        </section>
      )}

      {/* Live Visual Breakdown Bar */}
      <div className="mb-6 rounded-3xl bg-[#20252B] p-5 sm:p-6 text-white shadow-[0_18px_40px_-24px_rgba(32,37,43,0.45)]">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold uppercase tracking-[0.08em] text-[#F4B179]">
            Podział wynagrodzenia brutto ({formatCurrency("PLN", g, { alwaysTwoDecimals: false })})
          </span>
          <span className="text-white/80 tabular-nums">
            Na rękę:{" "}
            <strong className="text-[#B8DCD7]">
              {fmtPln(res.netSalary)} ({netPct.toFixed(1).replace(".", ",")}%)
            </strong>
          </span>
        </div>
        <div className="flex h-4 w-full overflow-hidden rounded-full bg-white/12">
          <div style={{ width: `${netPct}%` }} className="bg-[#5BA49E] transition-all duration-300" />
          <div style={{ width: `${zusPct}%` }} className="bg-[#7D8FA3] transition-all duration-300" />
          <div style={{ width: `${healthPct}%` }} className="bg-[#E98636] transition-all duration-300" />
          <div style={{ width: `${pitPct}%` }} className="bg-[#C96B5C] transition-all duration-300" />
          {ppkPct > 0 && (
            <div style={{ width: `${ppkPct}%` }} className="bg-[#B8A9C9] transition-all duration-300" />
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-white/80 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#5BA49E]" />
            Na rękę ({netPct.toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#7D8FA3]" />
            ZUS ({zusPct.toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E98636]" />
            Zdrowotna 9% ({healthPct.toFixed(0)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C96B5C]" />
            Zaliczka PIT ({pitPct.toFixed(0)}%)
          </span>
          {ppkPct > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B8A9C9]" />
              PPK ({ppkPct.toFixed(0)}%)
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <section className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.12)] space-y-5">
          <div>
            <label
              htmlFor="salary-gross-input"
              className="mb-1.5 block text-xs font-bold uppercase tracking-[0.06em] text-[#4E5866]"
            >
              Wynagrodzenie miesięczne brutto (zł)
            </label>
            <input
              id="salary-gross-input"
              type="number"
              min={0}
              step="100"
              value={grossSalary}
              onChange={(e) => setGrossSalary(parseFloat(e.target.value) || 0)}
              className="min-h-[46px] w-full rounded-xl border border-[#20252B]/16 bg-[#FAF8F4] px-3.5 py-2.5 text-lg font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:bg-white focus:outline-none"
            />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {[minWage, 6500, 8500, 12000, 15000].map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={g === v}
                  onClick={() => setGrossSalary(v)}
                  className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${
                    g === v
                      ? "border-[#20252B] bg-[#20252B] text-white"
                      : "border-[#20252B]/12 bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:text-[#A94D0E]"
                  }`}
                >
                  {formatCurrency("PLN", v, { alwaysTwoDecimals: false })}
                  {v === minWage ? ` (min. ${activeParams.year})` : ""}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#20252B]/8 text-xs sm:text-[13px] text-[#20252B]">
            {contract === "uop" && g > 0 && g < minWage && (
              <div className="rounded-xl border border-[#F1C9A3] bg-[#FDF1E5] px-3.5 py-2.5 text-xs text-[#20252B] leading-relaxed">
                Kwota poniżej płacy minimalnej {activeParams.year} (
                <strong>{fmtPln(minWage)}</strong> brutto dla pełnego etatu, {activeParams.legalAct}).
                Dla niepełnego etatu obliczenie ma charakter poglądowy.
              </div>
            )}
            {contract === "zlecenie" && (
              <div className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3.5 py-2.5 text-xs text-[#4E5866] leading-relaxed">
                Minimalna stawka godzinowa w {activeParams.year} r. wynosi{" "}
                <strong className="text-[#20252B]">{fmtPln(minHourly)}/h brutto</strong> (
                {activeParams.legalAct}, wymagane potwierdzanie liczby godzin - art. 8a-8b).
              </div>
            )}

            {contract !== "dzielo" && (
              <label htmlFor="salary-under26" className="flex min-h-[36px] cursor-pointer items-center gap-2.5">
                <input
                  id="salary-under26"
                  type="checkbox"
                  checked={under26}
                  onChange={(e) => setUnder26(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#20252B]"
                />
                <span>Ulga dla młodych do 26 lat (0% PIT do limitu 85 528 zł/rok - art. 21 ust. 1 pkt 148)</span>
              </label>
            )}

            <label
              htmlFor="salary-pit2"
              className={`flex min-h-[36px] items-center gap-2.5 ${pitExemptByRelief ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <input
                id="salary-pit2"
                type="checkbox"
                checked={pit2}
                disabled={pitExemptByRelief}
                onChange={(e) => setPit2(e.target.checked)}
                className="h-4 w-4 rounded accent-[#20252B]"
              />
              <span>
                Złożony PIT-2 (kwota zmniejszająca podatek 300 zł/mies.)
                {pitExemptByRelief ? " - nieaktywne przy zerowym PIT" : ""}
              </span>
            </label>

            <label
              htmlFor="salary-higher-bracket"
              className={`flex min-h-[36px] items-center gap-2.5 ${pitExemptByRelief ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <input
                id="salary-higher-bracket"
                type="checkbox"
                checked={higherBracket}
                disabled={pitExemptByRelief}
                onChange={(e) => setHigherBracket(e.target.checked)}
                className="h-4 w-4 rounded accent-[#20252B]"
              />
              <span>
                II próg podatkowy PIT 32% (powyżej 120 000 zł/rok)
                {pitExemptByRelief ? " - nieaktywne przy zerowym PIT" : ""}
              </span>
            </label>

            {contract === "uop" && (
              <>
                <label htmlFor="salary-commuting-kup" className="flex min-h-[36px] cursor-pointer items-center gap-2.5">
                  <input
                    id="salary-commuting-kup"
                    type="checkbox"
                    checked={commutingKup}
                    onChange={(e) => setCommutingKup(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#20252B]"
                  />
                  <span>Praca poza miejscem zamieszkania (KUP 300 zł zamiast 250 zł)</span>
                </label>
                <label htmlFor="salary-ppk" className="flex min-h-[36px] cursor-pointer items-center gap-2.5">
                  <input
                    id="salary-ppk"
                    type="checkbox"
                    checked={ppkEnabled}
                    onChange={(e) => setPpkEnabled(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#20252B]"
                  />
                  <span>Uczestnictwo w PPK (2% pracownik + 1,5% pracodawca)</span>
                </label>
              </>
            )}

            {contract === "zlecenie" && (
              <>
                <label htmlFor="salary-student-zlecenie" className="flex min-h-[36px] cursor-pointer items-center gap-2.5">
                  <input
                    id="salary-student-zlecenie"
                    type="checkbox"
                    checked={studentZlecenie}
                    onChange={(e) => setStudentZlecenie(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#20252B]"
                  />
                  <span>Status ucznia / studenta do 26 lat (Brutto = Netto, bez ZUS i PIT)</span>
                </label>
                <label htmlFor="salary-voluntary-chorobowe" className="flex min-h-[36px] cursor-pointer items-center gap-2.5">
                  <input
                    id="salary-voluntary-chorobowe"
                    type="checkbox"
                    checked={voluntaryChorobowe}
                    onChange={(e) => setVoluntaryChorobowe(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#20252B]"
                  />
                  <span>Dobrowolna składka chorobowa ZUS (2,45%)</span>
                </label>
              </>
            )}

            {contract === "dzielo" && (
              <label htmlFor="salary-dzielo-kup50" className="flex min-h-[36px] cursor-pointer items-center gap-2.5">
                <input
                  id="salary-dzielo-kup50"
                  type="checkbox"
                  checked={dzieloKup50}
                  onChange={(e) => setDzieloKup50(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#20252B]"
                />
                <span>Autorskie koszty uzyskania przychodu 50% (zamiast 20%)</span>
              </label>
            )}
          </div>
        </section>

        <aside className="lg:sticky lg:top-24 rounded-3xl border border-[#20252B]/10 bg-white p-6 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)] space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#20252B]">
            <Wallet className="h-4 w-4 text-[#1F4E4A]" />
            Twoje wynagrodzenie „na rękę”
          </div>
          <div className="rounded-2xl bg-[#DCE8E6] p-5 text-center">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#1F4E4A]">
              Netto miesięcznie
            </div>
            <div className="mt-1 text-3xl font-extrabold tracking-tight text-[#1F4E4A] tabular-nums">
              {fmtPln(res.netSalary)}
            </div>
          </div>

          <div className="space-y-2.5 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Składka emerytalna (9,76%):</span>
              <strong className="text-[#20252B]">{fmtPln(res.zusEmerytalna)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Składka rentowa (1,50%):</span>
              <strong className="text-[#20252B]">{fmtPln(res.zusRentowa)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Składka chorobowa (2,45%):</span>
              <strong className="text-[#20252B]">{fmtPln(res.zusChorobowa)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Składka zdrowotna (9%):</span>
              <strong className="text-[#20252B]">{fmtPln(res.zdrowotna)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4E5866]">Zaliczka na PIT ({higherBracket ? "32%" : "12%"}):</span>
              <strong className="text-[#20252B]">{fmtPln(res.pit)}</strong>
            </div>
            {res.ppkEmployee > 0 && (
              <div className="flex justify-between">
                <span className="text-[#4E5866]">PPK pracownika (2%):</span>
                <strong className="text-[#20252B]">{fmtPln(res.ppkEmployee)}</strong>
              </div>
            )}
            <div className="pt-3 border-t border-[#20252B]/10">
              <div className="flex justify-between text-sm">
                <span className="font-bold text-[#20252B]">Szac. koszt pracodawcy:</span>
                <strong className="text-[#A94D0E]">{fmtPln(res.totalEmployerCost)}</strong>
              </div>
              {contract === "zlecenie" && !studentZlecenie && (
                <p className="mt-1.5 text-[11px] text-[#4E5866] leading-relaxed">
                  Obejmuje maks. narzut (~20,48%, w tym FP/FGŚP przy przychodzie ≥ płacy minimalnej). Wypłata na zleceniu może podlegać też PPK.
                </p>
              )}
            </div>
          </div>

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
                badge={
                  viewMode === "compare"
                    ? `CALCUPDF · PORÓWNANIE FORM ${activeParams.year}`
                    : `CALCUPDF · KALKULACJA PŁAC ${activeParams.year}`
                }
                title={
                  viewMode === "compare"
                    ? `Porównanie UoP / Zlecenie / Dzieło / B2B (${activeParams.year})`
                    : `Kalkulacja Wynagrodzenia - ${contractLabels[contract]}`
                }
                subtitle={
                  viewMode === "compare"
                    ? `Szacunkowe porównanie kwoty na rękę dla jednego budżetu miesięcznego (${formatCurrency("PLN", Math.round(res.totalEmployerCost), { alwaysTwoDecimals: false })}). Wartości B2B są poglądowe.`
                    : `Pełne rozbicie składek ZUS, ubezpieczenia zdrowotnego 9%, zaliczki PIT oraz łącznego kosztu pracodawcy wg parametrów ${activeParams.year}${activeParams.provisionalCarriedFrom2026 ? " (ZUS/zdrowotna poglądowo z 2026)" : ""}.`
                }
                metrics={
                  viewMode === "compare"
                    ? [
                        {
                          label: "Budżet miesięczny",
                          value: formatCurrency("PLN", Math.round(res.totalEmployerCost), { alwaysTwoDecimals: false }),
                        },
                        {
                          label: "UoP na rękę",
                          value: formatCurrency("PLN", comparisonRows[0].netTakeHome, { alwaysTwoDecimals: false }),
                        },
                        {
                          label: `B2B Ryczałt ${b2bRyczaltPct}%`,
                          value: formatCurrency("PLN", comparisonRows[3].netTakeHome, { alwaysTwoDecimals: false }),
                          highlight: true,
                        },
                      ]
                    : [
                        { label: "Wynagrodzenie brutto", value: formatCurrency("PLN", g, { alwaysTwoDecimals: false }) },
                        { label: "Wypłata netto (na rękę)", value: fmtPln(res.netSalary), highlight: true },
                        { label: "Koszt pracodawcy", value: fmtPln(res.totalEmployerCost) },
                      ]
                }
                rows={
                  viewMode === "compare"
                    ? comparisonRows.map((row) => ({
                        label: row.label,
                        detail: `${row.subtitle} · zostaje ${row.retentionPct.toFixed(1).replace(".", ",")}% budżetu`,
                        value: `${formatCurrency("PLN", row.netTakeHome, { alwaysTwoDecimals: false })} netto`,
                        strong: row.netTakeHome === maxCompNet,
                      }))
                    : [
                        { label: "Podstawa wynagrodzenia brutto", value: fmtPln(g) },
                        { label: "Składka emerytalna (9,76%)", value: `-${fmtPln(res.zusEmerytalna)}` },
                        { label: "Składka rentowa (1,50%)", value: `-${fmtPln(res.zusRentowa)}` },
                        { label: "Składka chorobowa (2,45%)", value: `-${fmtPln(res.zusChorobowa)}` },
                        { label: "Składka zdrowotna (9%)", value: `-${fmtPln(res.zdrowotna)}` },
                        {
                          label: `Zaliczka PIT (${higherBracket ? "32%" : "12%"})${pit2 ? " z ulgą PIT-2" : ""}`,
                          value: `-${fmtPln(res.pit)}`,
                        },
                        ...(res.ppkEmployee > 0
                          ? [{ label: "Wpłata pracownika PPK (2%)", value: `-${fmtPln(res.ppkEmployee)}` }]
                          : []),
                        {
                          label: "Wynagrodzenie netto do wypłaty",
                          detail: `Stanowi ${netPct.toFixed(1).replace(".", ",")}% kwoty brutto`,
                          value: fmtPln(res.netSalary),
                          strong: true,
                        },
                      ]
                }
                summaryTitle={
                  viewMode === "compare"
                    ? "Punkt odniesienia (budżet pracodawcy / faktura netto B2B)"
                    : "Szacunkowy łączny koszt zatrudnienia po stronie pracodawcy / zleceniodawcy"
                }
                summaryLeft={
                  activeParams.provisionalCarriedFrom2026
                    ? `Kalkulacja ma charakter poglądowy. Dla ${activeParams.year} r. płaca minimalna wg ${activeParams.legalAct}; składki ZUS/zdrowotna B2B przeniesiono poglądowo z 2026 r.`
                    : "Kalkulacja ma charakter poglądowy. Dla B2B przyjęto Duży ZUS 2026 bez chorobowego; nie uwzględniono urlopu, L4 ani księgowości."
                }
                summaryRight={formatCurrency("PLN", Math.round(res.totalEmployerCost), { alwaysTwoDecimals: false })}
              />
            </ScaledA4Preview>
          </div>
        </aside>
      </div>

      <CalculatorHistoryPanel
        calculator="salary"
        lang="pl"
        currentTitle={`${contractLabels[contract]} - ${formatCurrency("PLN", g, { alwaysTwoDecimals: false })} brutto`}
        currentPrimaryLabel="Netto na rękę"
        currentPrimaryValue={fmtPln(res.netSalary)}
        currentMetrics={[
          {
            key: "netSalary",
            labelPl: "Netto na rękę",
            labelEn: "Net take-home",
            value: Number(res.netSalary.toFixed(2)),
            unit: "zł",
            formatted: fmtPln(res.netSalary),
          },
          {
            key: "grossSalary",
            labelPl: "Brutto",
            labelEn: "Gross salary",
            value: Number(g.toFixed(2)),
            unit: "zł",
            formatted: fmtPln(g),
          },
          {
            key: "zusTotal",
            labelPl: "Składki ZUS",
            labelEn: "ZUS contributions",
            value: Number(res.zusTotal.toFixed(2)),
            unit: "zł",
            formatted: fmtPln(res.zusTotal),
          },
          {
            key: "pit",
            labelPl: "Zaliczka PIT",
            labelEn: "PIT tax",
            value: Number(res.pit.toFixed(2)),
            unit: "zł",
            formatted: fmtPln(res.pit),
          },
          {
            key: "totalEmployerCost",
            labelPl: "Koszt pracodawcy",
            labelEn: "Employer cost",
            value: Number(res.totalEmployerCost.toFixed(2)),
            unit: "zł",
            formatted: fmtPln(res.totalEmployerCost),
          },
        ]}
        currentInputs={{
          contract,
          grossSalary,
          under26,
          pit2,
          commutingKup,
          ppkEnabled,
          studentZlecenie,
          voluntaryChorobowe,
          dzieloKup50,
          higherBracket,
          payrollYear,
          b2bRyczaltPct,
        }}
        onRestore={(saved) => {
          if (saved.contract === "uop" || saved.contract === "zlecenie" || saved.contract === "dzielo") {
            setContract(saved.contract);
          }
          if (typeof saved.grossSalary === "number") setGrossSalary(saved.grossSalary);
          if (typeof saved.under26 === "boolean") setUnder26(saved.under26);
          if (typeof saved.pit2 === "boolean") setPit2(saved.pit2);
          if (typeof saved.commutingKup === "boolean") setCommutingKup(saved.commutingKup);
          if (typeof saved.ppkEnabled === "boolean") setPpkEnabled(saved.ppkEnabled);
          if (typeof saved.studentZlecenie === "boolean") setStudentZlecenie(saved.studentZlecenie);
          if (typeof saved.voluntaryChorobowe === "boolean") setVoluntaryChorobowe(saved.voluntaryChorobowe);
          if (typeof saved.dzieloKup50 === "boolean") setDzieloKup50(saved.dzieloKup50);
          if (typeof saved.higherBracket === "boolean") setHigherBracket(saved.higherBracket);
          if (typeof saved.payrollYear === "number") setPayrollYear(saved.payrollYear);
          if (typeof saved.b2bRyczaltPct === "number") setB2bRyczaltPct(saved.b2bRyczaltPct);
        }}
      />

      {/* Podstawa prawna - dynamiczna względem wybranego roku */}
      <section className="mt-6 rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] p-5 text-xs text-[#4E5866]">
        <div className="font-bold uppercase tracking-[0.1em] text-[11px] text-[#20252B] mb-2.5">
          Podstawa prawna i wskaźniki {activeParams.year} (gov.pl / ZUS / MF)
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
          <div>
            <span>Płaca minimalna {activeParams.year}:</span>{" "}
            <strong className="text-[#20252B]">
              {formatCurrency("PLN", minWage, { alwaysTwoDecimals: false })} / {fmtPln(minHourly)}/h
            </strong>{" "}
            <span className="text-[11px]">({activeParams.legalAct})</span>
          </div>
          <div>
            <span>Limit 30-krotności ZUS{activeParams.provisionalCarriedFrom2026 ? "*" : ""}:</span>{" "}
            <strong className="text-[#20252B]">
              {formatCurrency("PLN", activeParams.zus30xLimit, { alwaysTwoDecimals: false })} / rok
            </strong>
          </div>
          <div>
            <span>Duży ZUS B2B{activeParams.provisionalCarriedFrom2026 ? "*" : ""}:</span>{" "}
            <strong className="text-[#20252B]">{fmtPln(activeParams.zusBigWithoutSickness)}</strong>{" "}
            <span className="text-[11px]">(z chor.: {fmtPln(activeParams.zusBigWithSickness)})</span>
          </div>
          <div>
            <span>Zdrowotna min. / Liniowy odlicz.{activeParams.provisionalCarriedFrom2026 ? "*" : ""}:</span>{" "}
            <strong className="text-[#20252B]">
              {fmtPln(activeParams.minHealthMonthly)} / {formatCurrency("PLN", activeParams.liniowyHealthDeductionAnnual, { alwaysTwoDecimals: false })}/rok
            </strong>
          </div>
        </div>
        {activeParams.provisionalCarriedFrom2026 && (
          <p className="mt-2 text-[11px] font-medium text-[#A94D0E]">
            * Wartości ZUS i składki zdrowotnej dla {activeParams.year} r. przeniesione poglądowo z 2026 r. do czasu publikacji finalnych obwieszczeń.
          </p>
        )}
        <p className="mt-2 text-[11px] text-[#4E5866] leading-relaxed">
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
              ? `CALCUPDF · PORÓWNANIE FORM ${activeParams.year}`
              : `CALCUPDF · KALKULACJA PŁAC ${activeParams.year}`
          }
          title={
            viewMode === "compare"
              ? `Porównanie UoP / Zlecenie / Dzieło / B2B (${activeParams.year})`
              : `Kalkulacja Wynagrodzenia - ${contractLabels[contract]}`
          }
          subtitle={
            viewMode === "compare"
              ? `Szacunkowe porównanie kwoty na rękę dla jednego budżetu miesięcznego (${formatCurrency("PLN", Math.round(res.totalEmployerCost), { alwaysTwoDecimals: false })}). Wartości B2B są poglądowe.`
              : `Pełne rozbicie składek ZUS, ubezpieczenia zdrowotnego 9%, zaliczki PIT oraz łącznego kosztu pracodawcy wg parametrów ${activeParams.year}${activeParams.provisionalCarriedFrom2026 ? " (ZUS/zdrowotna poglądowo z 2026)" : ""}.`
          }
          metrics={
            viewMode === "compare"
              ? [
                  {
                    label: "Budżet miesięczny",
                    value: formatCurrency("PLN", Math.round(res.totalEmployerCost), { alwaysTwoDecimals: false }),
                  },
                  {
                    label: "UoP na rękę",
                    value: formatCurrency("PLN", comparisonRows[0].netTakeHome, { alwaysTwoDecimals: false }),
                  },
                  {
                    label: `B2B Ryczałt ${b2bRyczaltPct}%`,
                    value: formatCurrency("PLN", comparisonRows[3].netTakeHome, { alwaysTwoDecimals: false }),
                    highlight: true,
                  },
                ]
              : [
                  { label: "Wynagrodzenie brutto", value: formatCurrency("PLN", g, { alwaysTwoDecimals: false }) },
                  { label: "Wypłata netto (na rękę)", value: fmtPln(res.netSalary), highlight: true },
                  { label: "Koszt pracodawcy", value: fmtPln(res.totalEmployerCost) },
                ]
          }
          rows={
            viewMode === "compare"
              ? comparisonRows.map((row) => ({
                  label: row.label,
                  detail: `${row.subtitle} · zostaje ${row.retentionPct.toFixed(1).replace(".", ",")}% budżetu`,
                  value: `${formatCurrency("PLN", row.netTakeHome, { alwaysTwoDecimals: false })} netto`,
                  strong: row.netTakeHome === maxCompNet,
                }))
              : [
                  { label: "Podstawa wynagrodzenia brutto", value: fmtPln(g) },
                  { label: "Składka emerytalna (9,76%)", value: `-${fmtPln(res.zusEmerytalna)}` },
                  { label: "Składka rentowa (1,50%)", value: `-${fmtPln(res.zusRentowa)}` },
                  { label: "Składka chorobowa (2,45%)", value: `-${fmtPln(res.zusChorobowa)}` },
                  { label: "Składka zdrowotna (9%)", value: `-${fmtPln(res.zdrowotna)}` },
                  {
                    label: `Zaliczka PIT (${higherBracket ? "32%" : "12%"})${pit2 ? " z ulgą PIT-2" : ""}`,
                    value: `-${fmtPln(res.pit)}`,
                  },
                  ...(res.ppkEmployee > 0
                    ? [{ label: "Wpłata pracownika PPK (2%)", value: `-${fmtPln(res.ppkEmployee)}` }]
                    : []),
                  {
                    label: "Wynagrodzenie netto do wypłaty",
                    detail: `Stanowi ${netPct.toFixed(1).replace(".", ",")}% kwoty brutto`,
                    value: fmtPln(res.netSalary),
                    strong: true,
                  },
                ]
          }
          summaryTitle={
            viewMode === "compare"
              ? "Punkt odniesienia (budżet pracodawcy / faktura netto B2B)"
              : "Szacunkowy łączny koszt zatrudnienia po stronie pracodawcy / zleceniodawcy"
          }
          summaryLeft={
            activeParams.provisionalCarriedFrom2026
              ? `Kalkulacja ma charakter poglądowy. Dla ${activeParams.year} r. płaca minimalna wg ${activeParams.legalAct}; składki ZUS/zdrowotna B2B przeniesiono poglądowo z 2026 r.`
              : "Kalkulacja ma charakter poglądowy. Dla B2B przyjęto Duży ZUS 2026 bez chorobowego; nie uwzględniono urlopu, L4 ani księgowości."
          }
          summaryRight={formatCurrency("PLN", Math.round(res.totalEmployerCost), { alwaysTwoDecimals: false })}
        />
      </div>
    </div>
  );
}
