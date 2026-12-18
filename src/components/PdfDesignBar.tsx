"use client";

import React from "react";
import { Palette } from "lucide-react";
import { STYLE_PALETTES } from "@/types/offer";

interface PdfDesignBarProps {
  accentColor: string;
  badgeBg: string;
  onSelectPalette: (accentColor: string, badgeBg: string) => void;
  showWatermark?: boolean;
  onToggleWatermark?: (v: boolean) => void;
  watermarkText?: string;
  onWatermarkTextChange?: (v: string) => void;
}

/**
 * Compact Norvil-style PDF Design Bar reusable across Invoice, Protocol, and Document generators.
 */
export function PdfDesignBar({
  accentColor,
  onSelectPalette,
  showWatermark = false,
  onToggleWatermark,
  watermarkText = "",
  onWatermarkTextChange,
}: PdfDesignBarProps) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 mr-1">
          <Palette className="h-3.5 w-3.5 text-amber-600" />
          Styl PDF:
        </span>
        {STYLE_PALETTES.slice(0, 6).map((p) => {
          const active = accentColor === p.accentColor;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPalette(p.accentColor, p.badgeBg)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                active
                  ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: p.accentColor }}
              />
              {p.name}
            </button>
          );
        })}
      </div>

      {onToggleWatermark && (
        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={showWatermark}
              onChange={(e) => onToggleWatermark(e.target.checked)}
              className="rounded border-slate-300"
            />
            Znak wodny
          </label>
          {showWatermark && onWatermarkTextChange && (
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => onWatermarkTextChange(e.target.value)}
              placeholder="np. KOPIA / OPŁACONO"
              className="w-32 rounded-lg border border-slate-300 px-2 py-1 text-xs"
            />
          )}
        </div>
      )}
    </div>
  );
}
