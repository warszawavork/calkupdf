"use client";

import React from "react";
import { Palette, Printer } from "lucide-react";
import { STYLE_PALETTES } from "@/types/offer";

export interface PdfPrintPreset {
  id: string;
  label: string;
  accentColor: string;
  badgeBg: string;
}

export const PDF_PRINT_PRESETS: PdfPrintPreset[] = [
  { id: "classic", label: "Klasyczny Księgowy", accentColor: "#0f172a", badgeBg: "#f1f5f9" },
  { id: "minimal", label: "Minimal B2B", accentColor: "#334155", badgeBg: "#f8fafc" },
  { id: "legal", label: "Kancelaria Prawna", accentColor: "#1e3a8a", badgeBg: "#eff6ff" },
  { id: "tech", label: "Nowoczesny Techniczny", accentColor: "#b45309", badgeBg: "#fffbeb" },
];

interface PdfDesignBarProps {
  accentColor: string;
  badgeBg: string;
  onSelectPalette: (accentColor: string, badgeBg: string) => void;
  showWatermark?: boolean;
  onToggleWatermark?: (v: boolean) => void;
  watermarkText?: string;
  onWatermarkTextChange?: (v: string) => void;
  grayscalePreview?: boolean;
  onToggleGrayscale?: (v: boolean) => void;
}

/**
 * Reusable PDF Design Bar with 4 typographic print presets, color palettes,
 * watermark control, and optional B&W laser printer preview toggle.
 */
export function PdfDesignBar({
  accentColor,
  onSelectPalette,
  showWatermark = false,
  onToggleWatermark,
  watermarkText = "",
  onWatermarkTextChange,
  grayscalePreview = false,
  onToggleGrayscale,
}: PdfDesignBarProps) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#10141B] px-4 py-3 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#9CA6B8] mr-1">
          <Palette className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
          Styl PDF:
        </span>
        {PDF_PRINT_PRESETS.map((preset) => {
          const active = accentColor === preset.accentColor;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPalette(preset.accentColor, preset.badgeBg)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? "border-slate-900 dark:border-[#E4AB52]/70 bg-slate-900 dark:bg-[#DFA44C] text-white dark:text-[#0B0D11] shadow-xs"
                  : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] text-slate-700 dark:text-[#D5DCE6] hover:border-slate-300 dark:hover:border-white/25"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                style={{ backgroundColor: preset.accentColor }}
              />
              {preset.label}
            </button>
          );
        })}
        {STYLE_PALETTES.slice(0, 4).map((p) => {
          const active = accentColor === p.accentColor;
          if (PDF_PRINT_PRESETS.some((pr) => pr.accentColor === p.accentColor)) return null;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPalette(p.accentColor, p.badgeBg)}
              aria-label={`Paleta ${p.name}`}
              title={p.name}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-all cursor-pointer ${
                active
                  ? "border-slate-900 dark:border-[#E4AB52] ring-2 ring-amber-400 dark:ring-[#E4AB52]/50"
                  : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] hover:border-slate-400 dark:hover:border-white/25"
              }`}
            >
              <span
                className="h-3.5 w-3.5 rounded-full"
                style={{ backgroundColor: p.accentColor }}
              />
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {onToggleGrayscale && (
          <button
            type="button"
            onClick={() => onToggleGrayscale(!grayscalePreview)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              grayscalePreview
                ? "border-slate-900 dark:border-[#E4AB52]/70 bg-slate-900 dark:bg-[#DFA44C] text-white dark:text-[#0B0D11]"
                : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141923] text-slate-700 dark:text-[#D5DCE6] hover:border-slate-400 dark:hover:border-white/25"
            }`}
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Druk cz.-b.</span>
          </button>
        )}

        {onToggleWatermark && (
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-[#C5CDD9]">
              <input
                type="checkbox"
                checked={showWatermark}
                onChange={(e) => onToggleWatermark(e.target.checked)}
                className="rounded border-slate-300 dark:border-white/20"
              />
              Znak wodny
            </label>
            {showWatermark && onWatermarkTextChange && (
              <input
                type="text"
                value={watermarkText}
                onChange={(e) => onWatermarkTextChange(e.target.value)}
                placeholder="np. KOPIA / OPŁACONO"
                className="w-32 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2 py-1 text-xs text-slate-900 dark:text-[#F4F5F7]"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
