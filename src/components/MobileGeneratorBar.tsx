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
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[#20252B]/12 bg-white/95 px-2.5 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden shadow-[0_-10px_28px_-14px_rgba(32,37,43,0.18)]"
    >
      <div className="mx-auto flex max-w-md items-center gap-1.5">
        <button
          type="button"
          onClick={onSelectForm}
          aria-pressed={activeMode === "form"}
          className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors duration-150 whitespace-nowrap touch-manipulation cursor-pointer ${
            activeMode === "form"
              ? "bg-[#20252B] text-white"
              : "bg-[#F6F3EE] text-[#4E5866] hover:bg-[#EFEBE3] hover:text-[#20252B]"
          }`}
        >
          <FileEdit className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{pl ? "Formularz" : "Form"}</span>
        </button>

        <button
          type="button"
          onClick={onSelectPreview}
          aria-pressed={activeMode === "preview"}
          className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors duration-150 whitespace-nowrap touch-manipulation cursor-pointer ${
            activeMode === "preview"
              ? "bg-[#20252B] text-white"
              : "bg-[#F6F3EE] text-[#4E5866] hover:bg-[#EFEBE3] hover:text-[#20252B]"
          }`}
        >
          <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{pl ? "Podgląd" : "Preview"}</span>
        </button>

        <button
          type="button"
          disabled={downloading}
          onClick={onDownloadPdf}
          className="flex min-h-[44px] flex-[1.25] items-center justify-center gap-1.5 rounded-xl bg-[#E98636] px-3 text-xs font-extrabold text-[#20252B] shadow-[0_8px_18px_-8px_rgba(233,134,54,0.65)] transition-transform duration-150 active:scale-[0.98] disabled:opacity-55 whitespace-nowrap touch-manipulation cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate tabular-nums">
            {downloading ? "PDF..." : totalLabel ? `PDF · ${totalLabel}` : "PDF A4"}
          </span>
        </button>
      </div>
    </div>
  );
}
