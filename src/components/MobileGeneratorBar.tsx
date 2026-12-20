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
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 dark:border-white/[0.1] bg-white/95 dark:bg-[#0D1118]/95 px-2.5 py-2 backdrop-blur-md lg:hidden shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)]"
    >
      <div className="mx-auto flex max-w-md items-center gap-1.5">
        <button
          type="button"
          onClick={onSelectForm}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
            activeMode === "form"
              ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
              : "bg-slate-100 dark:bg-[#171D28] text-slate-700 dark:text-[#DCE2EC]"
          }`}
        >
          <FileEdit className="h-3.5 w-3.5 shrink-0" />
          <span>{pl ? "Formularz" : "Form"}</span>
        </button>

        <button
          type="button"
          onClick={onSelectPreview}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
            activeMode === "preview"
              ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
              : "bg-slate-100 dark:bg-[#171D28] text-slate-700 dark:text-[#DCE2EC]"
          }`}
        >
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span>{pl ? "Podgląd A4" : "A4 Preview"}</span>
        </button>

        <button
          type="button"
          disabled={downloading}
          onClick={onDownloadPdf}
          className="flex flex-[1.2] items-center justify-center gap-1.5 rounded-xl bg-amber-600 dark:bg-gradient-to-r dark:from-[#E4AB52] dark:to-[#C98B32] px-3 py-2.5 text-xs font-extrabold text-white dark:text-[#090B0F] whitespace-nowrap active:scale-[0.98]"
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
