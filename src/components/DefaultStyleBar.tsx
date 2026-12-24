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
    <div className="rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Star className="h-3.5 w-3.5 shrink-0 fill-[#E98636] text-[#A94D0E]" />
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#20252B]">
            Domyślny Styl Firmy
          </span>
          {activePreset && (
            <span className="rounded-lg border border-[#1F4E4A]/20 bg-[#DCE8E6] px-2 py-0.5 text-[11px] font-bold text-[#1F4E4A]">
              Aktywny: {activePreset.name}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onSaveCurrentStyle}
          className="min-h-[32px] rounded-xl bg-[#20252B] px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#313840] cursor-pointer"
        >
          + Zapisz obecny jako styl
        </button>
      </div>

      {savedStyles.length === 0 ? (
        <p className="mt-2 text-xs text-[#5A626C]">
          Zapisz swój pierwszy styl firmy (logo, kolor, pieczątka), aby przypiąć go jako{" "}
          <strong className="text-[#20252B]">★ Domyślny</strong> dla wszystkich ofert i faktur.
        </p>
      ) : (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {savedStyles.map((preset) => {
            const isDefault = defaultStyleId === preset.id;
            const isJustSet = justSetId === preset.id;
            return (
              <div
                key={preset.id}
                className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs transition-colors ${
                  isDefault
                    ? "border-[#E98636] bg-[#FDF2E7] text-[#20252B] shadow-2xs"
                    : "border-[#D8D1C6] bg-white text-[#20252B] hover:border-[#A94D0E]/60"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="inline-flex items-center gap-1.5 font-semibold cursor-pointer"
                  title="Zastosuj ten styl w bieżącym dokumencie"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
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
                  className={`ml-1 inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                    isDefault
                      ? "bg-[#E98636]/20 text-[#A94D0E]"
                      : "bg-[#F3EFE8] text-[#5A626C] hover:bg-[#FDF2E7] hover:text-[#A94D0E]"
                  }`}
                >
                  {isJustSet ? (
                    <>
                      <Check className="h-2.5 w-2.5 text-[#1F4E4A]" />
                      <span>OK</span>
                    </>
                  ) : (
                    <>
                      <Star
                        className={`h-2.5 w-2.5 ${
                          isDefault ? "fill-[#E98636] text-[#A94D0E]" : ""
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
