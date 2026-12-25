"use client";

import React from "react";
import { ArrowLeft, Check, Download, Image as ImageIcon, Printer, Save } from "lucide-react";

interface CalculatorHeaderProps {
  eyebrow: string;
  title: string;
  description: React.ReactNode;
  onBack: () => void;
  onSave?: () => void;
  saved?: boolean;
  saveLabel?: string;
  savedLabel?: string;
  onExportJPG?: () => void;
  jpgLabel?: string;
  onExportPDF?: () => void;
  pdfLabel?: string;
  exporting?: "pdf" | "jpg" | null;
  printTitle?: string;
  metaSlot?: React.ReactNode;
  lang?: "pl" | "en";
}

export function CalculatorHeader({
  eyebrow,
  title,
  description,
  onBack,
  onSave,
  saved = false,
  saveLabel,
  savedLabel,
  onExportJPG,
  jpgLabel = "JPG",
  onExportPDF,
  pdfLabel,
  exporting = null,
  printTitle,
  metaSlot,
  lang = "pl",
}: CalculatorHeaderProps) {
  const pl = lang === "pl";
  const resolvedBackLabel = pl ? "Wróć" : "Back";
  const resolvedSaveLabel = saveLabel ?? (pl ? "Zapisz w Biurku" : "Save to Desk");
  const resolvedSavedLabel = savedLabel ?? (pl ? "Zapisano w Moim Biurku" : "Saved in My Desk");
  const resolvedPdfLabel = pdfLabel ?? (pl ? "Pobierz PDF A4" : "Download A4 PDF");
  const resolvedPrintTitle =
    printTitle ?? (pl ? "Drukuj kalkulację przez przeglądarkę" : "Print calculation via browser");
  const resolvedPrintLabel = pl ? "Drukuj" : "Print";
  const resolvedBusyLabel = pl ? "Generowanie..." : "Generating...";

  return (
    <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex items-start gap-3 min-w-0">
        <button
          type="button"
          onClick={onBack}
          aria-label={resolvedBackLabel}
          title={resolvedBackLabel}
          className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/14 bg-white text-[#4E5866] shadow-[0_1px_2px_rgba(32,37,43,0.04)] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] hover:text-[#20252B] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-[#A94D0E]">
              {eyebrow}
            </p>
            {metaSlot}
          </div>
          <h1 className="mt-1 text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#20252B] leading-tight">
            {title}
          </h1>
          <div className="mt-1.5 text-sm text-[#4E5866] leading-relaxed max-w-3xl">
            {description}
          </div>
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
        {onSave && (
          <button
            type="button"
            onClick={onSave}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] cursor-pointer"
          >
            {saved ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
                <span>{resolvedSavedLabel}</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                <span>{resolvedSaveLabel}</span>
              </>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => window.print()}
          title={resolvedPrintTitle}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] cursor-pointer"
        >
          <Printer className="h-4 w-4 text-[#4E5866]" aria-hidden="true" />
          <span>{resolvedPrintLabel}</span>
        </button>
        {onExportJPG && (
          <button
            type="button"
            onClick={onExportJPG}
            disabled={exporting !== null}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <ImageIcon className="h-4 w-4 text-[#4E5866]" aria-hidden="true" />
            <span>{exporting === "jpg" ? resolvedBusyLabel : jpgLabel}</span>
          </button>
        )}
        {onExportPDF && (
          <button
            type="button"
            onClick={onExportPDF}
            disabled={exporting !== null}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#20252B] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(32,37,43,0.45)] transition-colors hover:bg-[#2E353E] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Download className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
            <span>{exporting === "pdf" ? resolvedBusyLabel : resolvedPdfLabel}</span>
          </button>
        )}
      </div>
    </header>
  );
}
