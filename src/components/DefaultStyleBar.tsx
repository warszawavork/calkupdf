"use client";

import React, { useEffect, useState } from "react";
import { Check, Star } from "lucide-react";
import {
  OfferStyle,
  SavedStylePreset,
  STORAGE_KEY_DEFAULT_STYLE_ID,
  STORAGE_KEY_STYLE,
} from "@/types/offer";

interface DefaultStyleBarProps {
  savedStyles: SavedStylePreset[];
  currentStyle: OfferStyle;
  onApplyPreset: (preset: SavedStylePreset) => void;
  onSaveCurrentStyle: () => void;
}

export function DefaultStyleBar({
  savedStyles,
  currentStyle,
  onApplyPreset,
  onSaveCurrentStyle,
}: DefaultStyleBarProps) {
  const [defaultStyleId, setDefaultStyleId] = useState<string | null>(null);
  const [justSetId, setJustSetId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_DEFAULT_STYLE_ID);
        if (saved) setDefaultStyleId(saved);
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [savedStyles.length]);

  const handleSetDefault = (preset: SavedStylePreset) => {
    try {
      localStorage.setItem(STORAGE_KEY_DEFAULT_STYLE_ID, preset.id);
      localStorage.setItem(STORAGE_KEY_STYLE, JSON.stringify(preset.style));
    } catch {
      // ignore
    }
    setDefaultStyleId(preset.id);
    onApplyPreset(preset);
    setJustSetId(preset.id);
    window.setTimeout(() => setJustSetId((prev) => (prev === preset.id ? null : prev)), 2000);
  };

  const activePreset = savedStyles.find(
    (p) =>
      p.style.paletteId === currentStyle.paletteId &&
      p.style.accentColor === currentStyle.accentColor &&
      (p.style.logoDataUrl ?? null) === (currentStyle.logoDataUrl ?? null)
  );

  return (
    <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500 shrink-0" />
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-950">
            Domyślny Styl Firmy
          </span>
          {activePreset && (
            <span className="rounded-full bg-white border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
              Aktywny: {activePreset.name}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onSaveCurrentStyle}
          className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          + Zapisz obecny jako styl
        </button>
      </div>

      {savedStyles.length === 0 ? (
        <p className="mt-2 text-xs text-slate-600">
          Zapisz swój pierwszy styl firmy (logo, kolor, pieczątka), aby przypiąć go jako{" "}
          <strong className="text-slate-900">★ Domyślny</strong> dla wszystkich ofert i faktur.
        </p>
      ) : (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {savedStyles.map((preset) => {
            const isDefault = defaultStyleId === preset.id;
            const isJustSet = justSetId === preset.id;
            return (
              <div
                key={preset.id}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs transition-all ${
                  isDefault
                    ? "border-amber-400 bg-amber-50/90 text-slate-950 shadow-2xs"
                    : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="inline-flex items-center gap-1.5 font-semibold cursor-pointer"
                  title="Zastosuj ten styl w bieżącym dokumencie"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/10"
                    style={{ backgroundColor: preset.style.accentColor }}
                  />
                  <span className="max-w-[130px] truncate">{preset.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetDefault(preset)}
                  title={
                    isDefault
                      ? "To jest Twój domyślny styl dla wszystkich dokumentów"
                      : "Ustaw jako domyślny styl dla wszystkich dokumentów"
                  }
                  className={`ml-1 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                    isDefault
                      ? "bg-amber-400/25 text-amber-900"
                      : "bg-slate-100 text-slate-500 hover:bg-amber-100 hover:text-amber-900"
                  }`}
                >
                  {isJustSet ? (
                    <>
                      <Check className="h-2.5 w-2.5 text-emerald-700" />
                      <span>OK</span>
                    </>
                  ) : (
                    <>
                      <Star
                        className={`h-2.5 w-2.5 ${
                          isDefault ? "fill-amber-500 text-amber-600" : ""
                        }`}
                      />
                      <span>{isDefault ? "Domyślny" : "Ustaw"}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
