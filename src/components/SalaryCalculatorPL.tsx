"use client";

import React, { useRef, useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon, Wallet } from "lucide-react";
import { exportElementToJpg, exportElementToPdf } from "@/lib/exportDocument";

type ContractType = "uop" | "zlecenie" | "dzielo";

interface SalaryCalculatorPLProps {
  onBack: () => void;
}

export function SalaryCalculatorPL({ onBack }: SalaryCalculatorPLProps) {
  const [contract, setContract] = useState<ContractType>("uop");
  const [grossSalary, setGrossSalary] = useState(8500);
  const [under26, setUnder26] = useState(false);
  const [pit2, setPit2] = useState(true);
  const [commutingKup, setCommutingKup] = useState(false); // 300 zł vs 250 zł
  const [ppkEnabled, setPpkEnabled] = useState(false);
  const [studentZlecenie, setStudentZlecenie] = useState(false);
  const [dzieloKup50, setDzieloKup50] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "jpg" | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  // Polish 2026 payroll calculations (Pracuj.pl standard)
  const g = Math.max(0, Number(grossSalary) || 0);

  let zusEmerytalna = 0;
  let zusRentowa = 0;
  let zusChorobowa = 0;
  let zdrowotna = 0;
  let pit = 0;
  let ppkEmployee = 0;
  let employerExtra = 0;

  if (contract === "uop") {
    zusEmerytalna = g * 0.0976;
    zusRentowa = g * 0.015;
    zusChorobowa = g * 0.0245;
    const zusSum = zusEmerytalna + zusRentowa + zusChorobowa;
    const healthBase = Math.max(0, g - zusSum);
    zdrowotna = healthBase * 0.09;
    const kup = commutingKup ? 300 : 250;
    const taxBase = Math.max(0, Math.round(healthBase - kup));
    const ppkEmployer = ppkEnabled ? g * 0.015 : 0;
    ppkEmployee = ppkEnabled ? g * 0.02 : 0;
    if (!under26) {
      const rawPit = Math.round((taxBase + ppkEmployer) * 0.12) - (pit2 ? 300 : 0);
      pit = Math.max(0, rawPit);
    }
    employerExtra = g * 0.2048 + ppkEmployer;
  } else if (contract === "zlecenie") {
    if (!studentZlecenie) {
      zusEmerytalna = g * 0.0976;
      zusRentowa = g * 0.015;
      const zusSum = zusEmerytalna + zusRentowa;
      const healthBase = Math.max(0, g - zusSum);
      zdrowotna = healthBase * 0.09;
      const kup = healthBase * 0.2;
      const taxBase = Math.max(0, Math.round(healthBase - kup));
      if (!under26) {
        pit = Math.max(0, Math.round(taxBase * 0.12) - (pit2 ? 300 : 0));
      }
      employerExtra = g * 0.2048;
    }
  } else {
    // Umowa o dzieło (brak ZUS)
    const kupRate = dzieloKup50 ? 0.5 : 0.2;
    const taxBase = Math.max(0, Math.round(g * (1 - kupRate)));
    pit = Math.max(0, Math.round(taxBase * 0.12));
  }

  const zusTotal = zusEmerytalna + zusRentowa + zusChorobowa;
  const netSalary = Math.max(0, g - zusTotal - zdrowotna - pit - ppkEmployee);
  const totalEmployerCost = g + employerExtra;

  const safeG = g > 0 ? g : 1;
  const netPct = (netSalary / safeG) * 100;
  const zusPct = (zusTotal / safeG) * 100;
  const healthPct = (zdrowotna / safeG) * 100;
  const pitPct = (pit / safeG) * 100;

  const handleExportPDF = async () => {
    if (!exportRef.current) return;
    setExporting("pdf");
    try {
      await exportElementToPdf(exportRef.current, `wynagrodzenie_${contract}_${g}zl`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportJPG = async () => {
    if (!exportRef.current) return;
    setExporting("jpg");
    try {
      await exportElementToJpg(exportRef.current, `wynagrodzenie_${contract}_${g}zl`);
    } finally {
      setExporting(null);
    }
  };

  const contractLabels: Record<ContractType, string> = {
    uop: "Umowa o pracę (UoP)",
    zlecenie: "Umowa zlecenie",
    dzielo: "Umowa o dzieło",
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
              Kalkulator Wynagrodzeń 2026 (Brutto → Netto)
            </h1>
            <p className="text-sm text-slate-500">
              Umowa o pracę, zlecenie i dzieło — pełne rozbicie ZUS, składki zdrowotnej 9%, PIT-2, ulgi do 26 lat i kosztu pracodawcy.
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

      {/* Contract Type Switcher */}
      <div className="mb-5 flex flex-wrap gap-2">
        {(["uop", "zlecenie", "dzielo"] as ContractType[]).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setContract(c)}
            className={`rounded-xl border px-4 py-2 text-xs font-bold transition-all ${
              contract === c
                ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-700 hover:border-amber-500"
            }`}
          >
            {contractLabels[c]}
          </button>
        ))}
      </div>

      {/* Live Visual Breakdown Bar */}
      <div className="mb-6 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-5 text-white shadow-lg">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Podział wynagrodzenia brutto ({g.toLocaleString("pl-PL")} zł)
          </span>
          <span className="text-slate-300">
            Na rękę: <strong className="text-emerald-400">{netSalary.toFixed(2)} zł ({netPct.toFixed(1)}%)</strong>
          </span>
        </div>
        <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-800 ring-1 ring-white/10">
          <div style={{ width: `${netPct}%` }} className="bg-emerald-500 transition-all duration-300" />
          <div style={{ width: `${zusPct}%` }} className="bg-blue-500 transition-all duration-300" />
          <div style={{ width: `${healthPct}%` }} className="bg-amber-500 transition-all duration-300" />
          <div style={{ width: `${pitPct}%` }} className="bg-rose-500 transition-all duration-300" />
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />Na rękę ({netPct.toFixed(0)}%)</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-500" />ZUS ({zusPct.toFixed(0)}%)</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />Zdrowotna 9% ({healthPct.toFixed(0)}%)</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" />Zaliczka PIT ({pitPct.toFixed(0)}%)</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_380px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Wynagrodzenie miesięczne brutto (zł)
            </label>
            <input
              type="number"
              min={0}
              step="100"
              value={grossSalary}
              onChange={(e) => setGrossSalary(parseFloat(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base font-bold text-slate-900"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[4666, 6500, 8500, 12000, 15000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setGrossSalary(v)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-amber-500 hover:text-amber-700"
                >
                  {v.toLocaleString("pl-PL")} zł
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-2 text-xs text-slate-700">
            {contract !== "dzielo" && (
              <>
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={under26} onChange={(e) => setUnder26(e.target.checked)} className="rounded border-slate-300" />
                  <span>Ulga dla młodych (do 26. roku życia — 0% PIT)</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={pit2} onChange={(e) => setPit2(e.target.checked)} className="rounded border-slate-300" />
                  <span>Złożony PIT-2 (kwota zmniejszająca podatek 300 zł/mies.)</span>
                </label>
              </>
            )}

            {contract === "uop" && (
              <>
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={commutingKup} onChange={(e) => setCommutingKup(e.target.checked)} className="rounded border-slate-300" />
                  <span>Praca poza miejscem zamieszkania (KUP 300 zł zamiast 250 zł)</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={ppkEnabled} onChange={(e) => setPpkEnabled(e.target.checked)} className="rounded border-slate-300" />
                  <span>Uczestnictwo w PPK (2% pracownik + 1,5% pracodawca)</span>
                </label>
              </>
            )}

            {contract === "zlecenie" && (
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={studentZlecenie} onChange={(e) => setStudentZlecenie(e.target.checked)} className="rounded border-slate-300" />
                <span>Status ucznia / studenta do 26 lat (Brutto = Netto, bez ZUS i PIT)</span>
              </label>
            )}

            {contract === "dzielo" && (
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={dzieloKup50} onChange={(e) => setDzieloKup50(e.target.checked)} className="rounded border-slate-300" />
                <span>Autorskie koszty uzyskania przychodu 50% (zamiast 20%)</span>
              </label>
            )}
          </div>
        </section>

        <aside className="rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Wallet className="h-4 w-4 text-emerald-600" />
            Twoje wynagrodzenie „na rękę”
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center">
            <div className="text-xs font-semibold text-emerald-800">NETTO MIESIĘCZNIE</div>
            <div className="text-3xl font-extrabold text-slate-900 mt-1">
              {netSalary.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Składka emerytalna (9,76%):</span>
              <strong>{zusEmerytalna.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Składka rentowa (1,50%):</span>
              <strong>{zusRentowa.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Składka chorobowa (2,45%):</span>
              <strong>{zusChorobowa.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Składka zdrowotna (9%):</span>
              <strong>{zdrowotna.toFixed(2)} zł</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Zaliczka na PIT:</span>
              <strong>{pit.toFixed(2)} zł</strong>
            </div>
            {ppkEmployee > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">PPK pracownika (2%):</span>
                <strong>{ppkEmployee.toFixed(2)} zł</strong>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-slate-100 text-sm">
              <span className="font-semibold text-slate-700">Całkowity koszt pracodawcy:</span>
              <strong className="text-amber-700">{totalEmployerCost.toFixed(2)} zł</strong>
            </div>
          </div>
        </aside>
      </div>

      {/* Off-screen A4 PDF/JPG */}
      <div
        aria-hidden="true"
        style={{ position: "fixed", left: "-10000px", top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <div
          ref={exportRef}
          style={{ width: "794px", minHeight: "1123px", backgroundColor: "#FFFFFF", color: "#0F172A", padding: "48px", fontFamily: "sans-serif" }}
        >
          <div style={{ fontSize: "22px", fontWeight: 800, borderBottom: "2px solid #D97706", paddingBottom: "12px" }}>
            KALKULACJA WYNAGRODZENIA 2026 — {contractLabels[contract]}
          </div>
          <div style={{ marginTop: "24px", fontSize: "14px", lineHeight: 2 }}>
            <div>Wynagrodzenie brutto: <strong>{g.toFixed(2)} zł</strong></div>
            <div>Składki ZUS pracownika: <strong>{zusTotal.toFixed(2)} zł</strong></div>
            <div>Składka zdrowotna (9%): <strong>{zdrowotna.toFixed(2)} zł</strong></div>
            <div>Zaliczka na podatek PIT: <strong>{pit.toFixed(2)} zł</strong></div>
            <div style={{ fontSize: "20px", color: "#15803D", marginTop: "12px", fontWeight: 800 }}>
              Wynagrodzenie netto (na rękę): {netSalary.toFixed(2)} zł
            </div>
            <div style={{ marginTop: "8px", color: "#475569" }}>
              Całkowity koszt pracodawcy: <strong>{totalEmployerCost.toFixed(2)} zł</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
