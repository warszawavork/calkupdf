"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Clock,
  Copy,
  GitCompareArrows,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import {
  CALC_HISTORY_EVENT,
  CalcHistoryEntry,
  CalcHistoryMetric,
  CalculatorKind,
  compareCalcHistoryEntries,
  formatCalcHistorySummaryText,
  loadCalcHistory,
  removeCalcHistoryEntry,
  saveCalcHistoryEntry,
} from "@/lib/calcHistory";
import { Lang } from "@/lib/i18n";

interface CalculatorHistoryPanelProps<TInput extends Record<string, unknown>> {
  calculator: CalculatorKind;
  lang: Lang;
  currentTitle: string;
  currentPrimaryLabel: string;
  currentPrimaryValue: string;
  currentMetrics: CalcHistoryMetric[];
  currentInputs: TInput;
  onRestore: (inputs: TInput) => void;
}

export function CalculatorHistoryPanel<TInput extends Record<string, unknown>>({
  calculator,
  lang,
  currentTitle,
  currentPrimaryLabel,
  currentPrimaryValue,
  currentMetrics,
  currentInputs,
  onRestore,
}: CalculatorHistoryPanelProps<TInput>) {
  const pl = lang === "pl";
  const [entries, setEntries] = useState<CalcHistoryEntry[]>([]);
  const [customNote, setCustomNote] = useState("");
  const [justSaved, setJustSaved] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setEntries(loadCalcHistory(calculator));
    sync();
    window.addEventListener(CALC_HISTORY_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CALC_HISTORY_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [calculator]);

  const handleSave = () => {
    const title = customNote.trim() || currentTitle;
    const next = saveCalcHistoryEntry({
      calculator,
      title,
      primaryLabel: currentPrimaryLabel,
      primaryValue: currentPrimaryValue,
      metrics: currentMetrics,
      inputs: currentInputs,
    });
    setEntries(next);
    setCustomNote("");
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  const handleDelete = (id: string) => {
    const next = removeCalcHistoryEntry(id, calculator);
    setEntries(next);
    setCompareIds((prev) => prev.filter((item) => item !== id));
  };

  const handleCopy = async (entry: CalcHistoryEntry) => {
    const text = formatCalcHistorySummaryText(entry, lang);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      /* clipboard blocked */
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const comparison = useMemo(() => {
    if (compareIds.length !== 2) return null;
    const entryA = entries.find((e) => e.id === compareIds[0]);
    const entryB = entries.find((e) => e.id === compareIds[1]);
    if (!entryA || !entryB) return null;
    return {
      entryA,
      entryB,
      rows: compareCalcHistoryEntries(entryA, entryB),
    };
  }, [compareIds, entries]);

  return (
    <section
      aria-label={pl ? "Historia obliczeń i porównywanie wyników" : "Calculation history and comparison"}
      className="mt-6 rounded-3xl border border-[#20252B]/10 bg-white p-4 sm:p-6 shadow-[0_12px_28px_-22px_rgba(32,37,43,0.14)] print:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#20252B]/8 pb-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F4] border border-[#20252B]/10 text-[#A94D0E]">
            <Clock className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[#20252B]">
              {pl ? "Historia obliczeń (Local-First)" : "Calculation History (Local-First)"}
            </h3>
            <p className="text-xs text-[#4E5866]">
              {pl
                ? "Zapisuj warianty lokalnie w przeglądarce, wracaj do nich jednym kliknięciem i porównuj po 2 wyniki."
                : "Save runs locally in your browser, reopen anytime, and compare any 2 results side-by-side."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder={pl ? "Nazwa wariantu (opcjonalnie)..." : "Variant name (optional)..."}
            maxLength={60}
            className="min-h-[38px] flex-1 sm:w-52 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 py-1.5 text-xs text-[#20252B] placeholder:text-[#6B7482] focus:border-[#E98636] focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#323A44] transition-colors cursor-pointer whitespace-nowrap"
          >
            {justSaved ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#E98636]" />
                <span>{pl ? "Zapisano w historii" : "Saved to history"}</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="h-3.5 w-3.5 text-[#E98636]" />
                <span>{pl ? "Zapisz wynik" : "Save result"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Comparison View */}
      {comparison && (
        <div className="mt-4 rounded-2xl border border-[#1F4E4A]/25 bg-[#F5F9F8] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#1F4E4A]/15">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#1F4E4A]">
              <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
              <span>
                {pl ? "Porównanie 2 zapisanych wariantów" : "Side-by-side comparison"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="inline-flex items-center gap-1 rounded-lg border border-[#1F4E4A]/25 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1F4E4A] hover:bg-[#DCE8E6]/40 cursor-pointer"
            >
              <X className="h-3 w-3" />
              <span>{pl ? "Zamknij porównanie" : "Close compare"}</span>
            </button>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#1F4E4A]/15 text-[11px] font-bold uppercase tracking-wider text-[#4E5866]">
                  <th className="py-2 pr-3">{pl ? "Parametr" : "Metric"}</th>
                  <th className="py-2 px-3">
                    <span className="mr-1 rounded bg-[#1F4E4A]/12 px-1.5 py-0.5 text-[10px] font-extrabold text-[#1F4E4A]">
                      A
                    </span>
                    {comparison.entryA.title}
                  </th>
                  <th className="py-2 px-3">
                    <span className="mr-1 rounded bg-[#E98636]/18 px-1.5 py-0.5 text-[10px] font-extrabold text-[#A94D0E]">
                      B
                    </span>
                    {comparison.entryB.title}
                  </th>
                  <th className="py-2 pl-3 text-right">{pl ? "Różnica (B - A)" : "Delta (B - A)"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F4E4A]/10">
                {comparison.rows.map((row) => {
                  const sign = row.delta > 0 ? "+" : "";
                  const deltaClass =
                    row.delta > 0
                      ? "text-[#1F4E4A]"
                      : row.delta < 0
                        ? "text-[#A94D0E]"
                        : "text-[#4E5866]";
                  return (
                    <tr key={row.key}>
                      <td className="py-2 pr-3 font-semibold text-[#20252B]">
                        {pl ? row.labelPl : row.labelEn}
                      </td>
                      <td className="py-2 px-3 tabular-nums text-[#4E5866]">
                        {row.formattedA}
                      </td>
                      <td className="py-2 px-3 tabular-nums font-bold text-[#20252B]">
                        {row.formattedB}
                      </td>
                      <td className={`py-2 pl-3 text-right tabular-nums font-bold ${deltaClass}`}>
                        {sign}
                        {row.delta.toLocaleString(pl ? "pl-PL" : "en-US", {
                          maximumFractionDigits: 2,
                        })}{" "}
                        {row.unit}
                        {row.deltaPercent !== null && (
                          <span className="ml-1 text-[11px] font-semibold opacity-80">
                            ({sign}
                            {row.deltaPercent}%)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Saved Entries List */}
      {entries.length === 0 ? (
        <p className="mt-3.5 text-xs text-[#6B7482]">
          {pl
            ? "Brak zapisanych obliczeń dla tego kalkulatora. Kliknij „Zapisz wynik”, aby zachować bieżący wariant na tym urządzeniu."
            : "No saved runs for this calculator yet. Click “Save result” to keep the current calculation on this device."}
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {entries.slice(0, 9).map((entry) => {
            const selected = compareIds.includes(entry.id);
            const dateLabel = new Date(entry.createdAt).toLocaleString(
              pl ? "pl-PL" : "en-GB",
              {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              }
            );
            return (
              <div
                key={entry.id}
                className={`flex flex-col justify-between rounded-2xl border p-3.5 transition-colors ${
                  selected
                    ? "border-[#1F4E4A] bg-[#F5F9F8]"
                    : "border-[#20252B]/10 bg-[#FAF8F4]/70"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#20252B]">
                        {entry.title}
                      </p>
                      <p className="text-[11px] text-[#6B7482] tabular-nums">
                        {dateLabel}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-white border border-[#20252B]/10 px-2 py-0.5 text-xs font-extrabold text-[#A94D0E] tabular-nums">
                      {entry.primaryValue}
                    </span>
                  </div>

                  <div className="mt-2 space-y-0.5 text-[11.5px] text-[#4E5866]">
                    {entry.metrics.slice(0, 3).map((m) => (
                      <div key={m.key} className="flex justify-between gap-2">
                        <span className="truncate">{pl ? m.labelPl : m.labelEn}</span>
                        <span className="font-semibold text-[#20252B] tabular-nums shrink-0">
                          {m.formatted}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#20252B]/8 pt-2.5">
                  <button
                    type="button"
                    onClick={() => onRestore(entry.inputs as TInput)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-white border border-[#20252B]/15 px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] hover:text-[#A94D0E] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{pl ? "Otwórz" : "Load"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(entry.id)}
                    className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      selected
                        ? "border-[#1F4E4A] bg-[#1F4E4A] text-white"
                        : "border-[#20252B]/15 bg-white text-[#1F4E4A] hover:bg-[#DCE8E6]/50"
                    }`}
                  >
                    <GitCompareArrows className="h-3 w-3" />
                    <span>{selected ? (pl ? "Wybrano" : "Selected") : (pl ? "Porównaj" : "Compare")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(entry)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#20252B]/15 bg-white px-2 py-1 text-[11px] font-semibold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
                    title={pl ? "Kopiuj podsumowanie" : "Copy summary"}
                  >
                    {copiedId === entry.id ? (
                      <Check className="h-3 w-3 text-[#1F4E4A]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(entry.id)}
                    className="ml-auto inline-flex min-h-[30px] items-center justify-center rounded-lg border border-transparent px-1.5 py-1 text-[#6B7482] hover:border-[#9A2C22]/25 hover:bg-[#FBEAE8] hover:text-[#9A2C22] cursor-pointer"
                    aria-label={pl ? "Usuń wpis z historii" : "Delete history entry"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
