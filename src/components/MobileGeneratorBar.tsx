"use client";

import React from "react";
import { Download, Eye, FileEdit } from "lucide-react";

interface MobileGeneratorBarProps {
  activeMode: "form" | "preview";
  onSelectForm: () => void;
  onSelectPreview: () => void;
  onDownloadPdf: () => void;
  downloading?: boolean;
  totalLabel?: string;
  lang?: "pl" | "en";
}

/**
 * Compact thumb-zone bottom bar on mobile (< lg) keeping total fixed height well under 15% of mobile viewport.
 */
export function MobileGeneratorBar({
  activeMode,
  onSelectForm,
  onSelectPreview,
  onDownloadPdf,
  downloading = false,
  totalLabel,
  lang = "pl",
}: MobileGeneratorBarProps) {
  const pl = lang === "pl";
  return (
    <div
      data-testid="mobile-generator-bar"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-white/10 obsidian-2k27 px-2.5 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden shadow-[0_-10px_28px_-12px_rgba(2,6,23,0.45)]"
    >
      <div className="mx-auto flex max-w-md items-center gap-1.5">
        <button
          type="button"
          onClick={onSelectForm}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors whitespace-nowrap touch-manipulation cursor-pointer ${
            activeMode === "form"
              ? "bg-white text-slate-950 shadow-xs"
              : "bg-white/10 text-slate-200 hover:bg-white/15"
          }`}
        >
          <FileEdit className="h-3.5 w-3.5 shrink-0" />
          <span>{pl ? "Formularz" : "Form"}</span>
        </button>

        <button
          type="button"
          onClick={onSelectPreview}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors whitespace-nowrap touch-manipulation cursor-pointer ${
            activeMode === "preview"
              ? "bg-white text-slate-950 shadow-xs"
              : "bg-white/10 text-slate-200 hover:bg-white/15"
          }`}
        >
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span>{pl ? "Podgląd A4" : "A4 Preview"}</span>
        </button>

        <button
          type="button"
          disabled={downloading}
          onClick={onDownloadPdf}
          className="flex flex-[1.2] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_16px_-4px_rgba(245,158,11,0.55)] whitespace-nowrap touch-manipulation active:scale-[0.98] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {downloading ? "PDF..." : totalLabel ? `PDF · ${totalLabel}` : "PDF A4"}
          </span>
        </button>
      </div>
    </div>
  );
}
