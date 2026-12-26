"use client";

import React from "react";
import { Check, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import {
  computeStepProgressPercent,
  DocumentStepState,
} from "@/lib/documentStudio";

interface OfferStepHeaderProps {
  steps: DocumentStepState[];
  openSections: Record<DocumentStepState["key"], boolean>;
  activeKey: DocumentStepState["key"];
  onSelectStep: (key: DocumentStepState["key"]) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  ariaLabel?: string;
  overrideProgressPercent?: number;
  missingSummary?: string | null;
}

/**
 * Refined CalcuPDF Studio workflow stepper shared by Offer & Invoice generators.
 * Displays real completion checkmarks, a compositor-only progress rail, and
 * one-click jump/expand controls without horizontal overflow on mobile.
 */
export function OfferStepHeader({
  steps,
  openSections,
  activeKey,
  onSelectStep,
  onExpandAll,
  onCollapseAll,
  ariaLabel = "Etapy tworzenia dokumentu",
  overrideProgressPercent,
  missingSummary,
}: OfferStepHeaderProps) {
  const completedCount = steps.filter((s) => s.complete).length;
  const computedPct = computeStepProgressPercent(steps);
  const progressPct =
    typeof overrideProgressPercent === "number"
      ? Math.max(0, Math.min(100, overrideProgressPercent))
      : computedPct;
  const allExpanded = steps.every((s) => openSections[s.key]);

  return (
    <nav
      aria-label={ariaLabel}
      className="rounded-2xl border border-[#20252B]/10 bg-white p-3 sm:px-4 sm:py-3 shadow-[0_1px_2px_rgba(32,37,43,0.03)]"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#4E5866] tabular-nums">
          <span className="font-bold text-[#20252B]">
            Postęp: {completedCount}/{steps.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-bold text-[#A94D0E]">{progressPct}%</span>
          {missingSummary && (
            <>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="text-[11px] font-semibold text-[#4E5866]">
                {missingSummary}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={allExpanded ? onCollapseAll : onExpandAll}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#4E5866] transition-colors duration-150 hover:bg-[#EFEBE3] hover:text-[#20252B] cursor-pointer whitespace-nowrap"
        >
          {allExpanded ? (
            <>
              <ChevronsDownUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Zwiń sekcje</span>
            </>
          ) : (
            <>
              <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rozwiń wszystko</span>
            </>
          )}
        </button>
      </div>

      {/* Compositor-only progress bar */}
      <div
        aria-hidden="true"
        className="mb-3 h-1 w-full overflow-hidden rounded-full bg-[#EFEBE3]"
      >
        <div
          className="h-full w-full origin-left bg-[#E98636] transition-transform duration-300 ease-out"
          style={{ transform: `scaleX(${Math.max(0.06, progressPct / 100)})` }}
        />
      </div>

      {/* Stepper items - horizontally scrollable on phones & small tablets, grid on md+ */}
      <ol
        className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 md:grid md:gap-2 md:overflow-visible ${
          steps.length === 3
            ? "md:grid-cols-3"
            : steps.length === 4
              ? "md:grid-cols-4"
              : "md:grid-cols-5"
        }`}
      >
        {steps.map((step) => {
          const isOpen = openSections[step.key];
          const isCurrent = activeKey === step.key;
          return (
            <li key={step.key} className="shrink-0 md:min-w-0">
              <button
                type="button"
                onClick={() => onSelectStep(step.key)}
                aria-current={isCurrent ? "step" : undefined}
                aria-expanded={isOpen}
                className={`group flex w-full min-h-[44px] md:min-h-[40px] items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors duration-150 cursor-pointer whitespace-nowrap md:whitespace-normal ${
                  isCurrent
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : isOpen
                      ? "border-[#20252B]/18 bg-[#FAF8F4] text-[#20252B] hover:border-[#E98636]/60"
                      : step.complete
                        ? "border-[#DCE8E6] bg-[#DCE8E6]/45 text-[#1F4E4A] hover:border-[#1F4E4A]/30"
                        : "border-transparent bg-[#F6F3EE] text-[#4E5866] hover:border-[#20252B]/15 hover:text-[#20252B]"
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold tabular-nums transition-colors duration-150 ${
                    isCurrent
                      ? "bg-[#E98636] text-[#20252B]"
                      : step.complete
                        ? "bg-[#1F4E4A] text-white"
                        : "bg-white text-[#4E5866]"
                  }`}
                >
                  {step.complete && !isCurrent ? (
                    <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                  ) : (
                    step.number
                  )}
                </span>
                <span className="text-xs font-semibold md:truncate">
                  {step.shortLabel}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
