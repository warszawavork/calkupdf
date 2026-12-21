"use client";

import React, { useEffect, useState } from "react";
import { Check, Star } from "lucide-react";
import {
  SavedStylePreset,
  STORAGE_KEY_DEFAULT_STYLE_ID,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";

export function WorkspaceDefaultStyleStrip() {
  const [styles, setStyles] = useState<SavedStylePreset[]>([]);
  const [defaultId, setDefaultId] = useState<string | null>(null);
  const [justSetId, setJustSetId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setStyles(parsed);
      }
      const def = localStorage.getItem(STORAGE_KEY_DEFAULT_STYLE_ID);
      if (def) setDefaultId(def);
    } catch {
      // ignore storage errors
    }
  }, []);

  if (styles.length === 0) return null;

  const handleSetDefault = (preset: SavedStylePreset) => {
    try {
      localStorage.setItem(STORAGE_KEY_DEFAULT_STYLE_ID, preset.id);
      localStorage.setItem(STORAGE_KEY_STYLE, JSON.stringify(preset.style));
    } catch {
      // ignore
    }
    setDefaultId(preset.id);
    setJustSetId(preset.id);
    window.setTimeout(() => setJustSetId((prev) => (prev === preset.id ? null : prev)), 2000);
  };

  return (
    <div className="mb-3 overflow-hidden rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/55 via-white to-amber-50/45 px-5 py-2.5 sm:px-7 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 mr-1">
          <Star className="h-4 w-4 fill-amber-400 text-amber-500 shrink-0" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
            Domyślny Styl Firmy:
          </span>
        </div>

        {styles.map((preset) => {
          const isDefault = defaultId === preset.id;
          const isJustSet = justSetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSetDefault(preset)}
              title={
                isDefault
                  ? "Aktywny domyślny styl dla wszystkich nowych ofert i faktur"
                  : "Kliknij, aby ustawić jako domyślny styl firmy"
              }
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                isDefault
                  ? "border-amber-400 bg-amber-50 text-slate-950 shadow-2xs ring-1 ring-amber-300/60"
                  : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40"
              }`}
            >
              {preset.style.logoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preset.style.logoDataUrl}
                  alt=""
                  className="h-4 w-4 rounded object-contain shrink-0"
                />
              ) : (
                <span
                  className="h-3 w-3 rounded-full shrink-0 border border-black/15"
                  style={{ backgroundColor: preset.style.accentColor }}
                />
              )}
              <span className="max-w-[160px] truncate">{preset.name}</span>
              {isJustSet ? (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700">
                  <Check className="h-3 w-3" /> OK
                </span>
              ) : isDefault ? (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-950">
                  ★ Domyślny
                </span>
              ) : (
                <span className="text-[10px] font-semibold text-slate-400">Ustaw</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
