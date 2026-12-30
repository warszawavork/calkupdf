"use client";

import React from "react";
import { Download, Image as ImageIcon } from "lucide-react";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";

interface CalculatorA4PreviewCardProps {
  subtitle?: string;
  exporting?: "pdf" | "jpg" | null;
  onExportPdf?: () => void;
  onExportJpg?: () => void;
  children: React.ReactNode;
}

/**
 * Unified CalcuPDF right-column A4 PDF preview card for all 9 calculators:
 * bright editorial header, live badge, and direct 1-click PDF / JPG buttons
 * positioned right above the scaled document preview.
 */
export function CalculatorA4PreviewCard({
  subtitle = "Dokładny widok karty, którą pobierzesz",
  exporting = null,
  onExportPdf,
  onExportJpg,
  children,
}: CalculatorA4PreviewCardProps) {
  return (
    <div className="rounded-3xl border border-[#20252B]/10 bg-white p-4 sm:p-5 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.14)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
              Podgląd dokumentu PDF A4
            </p>
          </div>
          <p className="mt-0.5 text-xs font-semibold text-[#20252B]">{subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5">
          {onExportPdf && (
            <button
              type="button"
              disabled={exporting !== null}
              onClick={onExportPdf}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#20252B] px-3 py-1 text-[11px] font-extrabold text-white transition hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3 w-3 text-[#E98636]" aria-hidden="true" />
              <span>{exporting === "pdf" ? "..." : "PDF"}</span>
            </button>
          )}
          {onExportJpg && (
            <button
              type="button"
              disabled={exporting !== null}
              onClick={onExportJpg}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] transition hover:border-[#E98636] hover:bg-white disabled:opacity-50 cursor-pointer"
            >
              <ImageIcon className="h-3 w-3 text-[#4E5866]" aria-hidden="true" />
              <span>{exporting === "jpg" ? "..." : "JPG"}</span>
            </button>
          )}
        </div>
      </div>

      <ScaledA4Preview>{children}</ScaledA4Preview>
    </div>
  );
}
