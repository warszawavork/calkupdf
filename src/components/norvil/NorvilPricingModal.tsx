"use client";

import React, { useState } from "react";
import { RotateCcw, Save, SlidersHorizontal, X } from "lucide-react";
import type { NorvilPricingRates } from "@/lib/norvil/norvilTypes";

interface NorvilPricingModalProps {
  open: boolean;
  rates: NorvilPricingRates;
  defaultRates: NorvilPricingRates;
  onSave: (nextRates: NorvilPricingRates) => void;
  onReset: () => void;
  onClose: () => void;
}

export function NorvilPricingModal({
  open,
  rates,
  defaultRates,
  onSave,
  onReset,
  onClose,
}: NorvilPricingModalProps) {
  const [draft, setDraft] = useState<NorvilPricingRates>(() => structuredClone(rates));

  if (!open) return null;

  const numInput = (
    label: string,
    value: number,
    onChange: (val: number) => void,
    unit = "zl",
    step = 1
  ) => (
    <label className="block rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
      <span className="block text-[11px] font-bold text-[#4E5866]">{label}</span>
      <div className="mt-1.5 flex items-center gap-2">
        <input
          type="number"
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
          className="w-full rounded-lg border border-[#D8D1C6] bg-white px-2.5 py-1.5 text-sm font-extrabold text-[#20252B] tabular-nums focus:border-[#E98636] focus:outline-none"
        />
        <span className="text-xs font-semibold text-[#5A626C] shrink-0">{unit}</span>
      </div>
    </label>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cennik NORVIL"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#20252B]/60 p-3 sm:p-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#20252B]/15 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#20252B]/10 bg-[#FAF8F4] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#20252B]">
                Cennik bazowy NORVIL (stawki netto)
              </h2>
              <p className="text-xs text-[#5A626C]">
                Zmiany zapisuja sie lokalnie i natychmiast przeliczaja aktywna oferte.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij cennik"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#D8D1C6] bg-white text-[#4E5866] hover:text-[#20252B] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* 1. Standard i konstrukcja */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
              1. Konstrukcja bazowa i kondygnacje
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {numInput("Standard Pod Klucz", draft.baseM2Price.pod_klucz, (v) =>
                setDraft((p) => ({ ...p, baseM2Price: { ...p.baseM2Price, pod_klucz: v } })),
                "zl/m2"
              )}
              {numInput("Standard Deweloperski", draft.baseM2Price.deweloperski, (v) =>
                setDraft((p) => ({ ...p, baseM2Price: { ...p.baseM2Price, deweloperski: v } })),
                "zl/m2"
              )}
              {numInput("Roznica Rekreacyjny (np. -150)", draft.insulationM2Diff.rekreacyjny, (v) =>
                setDraft((p) => ({
                  ...p,
                  insulationM2Diff: { ...p.insulationM2Diff, rekreacyjny: v },
                })),
                "zl/m2"
              )}
              {numInput("Mnoznik: Parter", draft.storeyMultiplier.parter, (v) =>
                setDraft((p) => ({
                  ...p,
                  storeyMultiplier: { ...p.storeyMultiplier, parter: v },
                })),
                "x",
                0.05
              )}
              {numInput("Mnoznik: Poddasze", draft.storeyMultiplier.poddasze, (v) =>
                setDraft((p) => ({
                  ...p,
                  storeyMultiplier: { ...p.storeyMultiplier, poddasze: v },
                })),
                "x",
                0.05
              )}
              {numInput("Mnoznik: Pietro", draft.storeyMultiplier.pietro, (v) =>
                setDraft((p) => ({
                  ...p,
                  storeyMultiplier: { ...p.storeyMultiplier, pietro: v },
                })),
                "x",
                0.05
              )}
            </div>
          </section>

          {/* 2. Projekt architektoniczny */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
              2. Dokumentacja architektoniczna
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {numInput("Letniskowy do 70 m2", draft.architect.letniskowy, (v) =>
                setDraft((p) => ({ ...p, architect: { ...p.architect, letniskowy: v } }))
              )}
              {numInput("Mieszkalny do 70 m2", draft.architect.mieszkalny_70, (v) =>
                setDraft((p) => ({ ...p, architect: { ...p.architect, mieszkalny_70: v } }))
              )}
              {numInput("Mieszkalny 70-120 m2", draft.architect.mieszkalny_120, (v) =>
                setDraft((p) => ({ ...p, architect: { ...p.architect, mieszkalny_120: v } }))
              )}
              {numInput("Premium + formalnosci", draft.architect.premium, (v) =>
                setDraft((p) => ({ ...p, architect: { ...p.architect, premium: v } }))
              )}
            </div>
          </section>

          {/* 3. Ogrzewanie, fundamenty, lazienka */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
              3. Ogrzewanie, fundamenty i lazienka
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {numInput("Grzejnik WiFi", draft.radiatorUnit, (v) =>
                setDraft((p) => ({ ...p, radiatorUnit: v })),
                "zl/szt"
              )}
              {numInput("Klimatyzator Split", draft.acUnit, (v) =>
                setDraft((p) => ({ ...p, acUnit: v })),
                "zl/szt"
              )}
              {numInput("Ogrzewanie podlogowe", draft.underfloorHeatingM2, (v) =>
                setDraft((p) => ({ ...p, underfloorHeatingM2: v })),
                "zl/m2"
              )}
              {numInput("Fundament: Slupy", draft.foundationM2Price.slupy, (v) =>
                setDraft((p) => ({
                  ...p,
                  foundationM2Price: { ...p.foundationM2Price, slupy: v },
                })),
                "zl/m2"
              )}
              {numInput("Fundament: Lawy", draft.foundationM2Price.lawy, (v) =>
                setDraft((p) => ({
                  ...p,
                  foundationM2Price: { ...p.foundationM2Price, lawy: v },
                })),
                "zl/m2"
              )}
              {numInput("Fundament: Plyta", draft.foundationM2Price.plyta, (v) =>
                setDraft((p) => ({
                  ...p,
                  foundationM2Price: { ...p.foundationM2Price, plyta: v },
                })),
                "zl/m2"
              )}
              {numInput("Lazienka Podstawowa", draft.bathroom.podstawowy, (v) =>
                setDraft((p) => ({ ...p, bathroom: { ...p.bathroom, podstawowy: v } }))
              )}
              {numInput("Lazienka Premium", draft.bathroom.premium, (v) =>
                setDraft((p) => ({ ...p, bathroom: { ...p.bathroom, premium: v } }))
              )}
            </div>
          </section>

          {/* 4. Tarasy, transport i dodatki */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
              4. Tarasy, transport i opcje dodatkowe
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {numInput("Taras zadaszony", draft.coveredTerraceM2Price, (v) =>
                setDraft((p) => ({ ...p, coveredTerraceM2Price: v })),
                "zl/m2"
              )}
              {numInput("Taras otwarty", draft.openTerraceM2Price, (v) =>
                setDraft((p) => ({ ...p, openTerraceM2Price: v })),
                "zl/m2"
              )}
              {numInput("Transport (km / auto)", draft.transportKmPerTruck, (v) =>
                setDraft((p) => ({ ...p, transportKmPerTruck: v })),
                "zl/km"
              )}
              {numInput("Dach MPZP", draft.roofMpzpM2Price, (v) =>
                setDraft((p) => ({ ...p, roofMpzpM2Price: v })),
                "zl/m2"
              )}
              {numInput("Zabudowa: Kuchnia", draft.furniture.kuchnia, (v) =>
                setDraft((p) => ({ ...p, furniture: { ...p.furniture, kuchnia: v } }))
              )}
              {numInput("Kuchnia + Meble", draft.furniture.kuchnia_meble, (v) =>
                setDraft((p) => ({ ...p, furniture: { ...p.furniture, kuchnia_meble: v } }))
              )}
              {numInput("Tylko Meble", draft.furniture.meble, (v) =>
                setDraft((p) => ({ ...p, furniture: { ...p.furniture, meble: v } }))
              )}
              {numInput("Kominek Koza", draft.fireplace.koza, (v) =>
                setDraft((p) => ({ ...p, fireplace: { ...p.fireplace, koza: v } }))
              )}
              {numInput("Przygotowanie kominka", draft.fireplace.przygotowanie, (v) =>
                setDraft((p) => ({ ...p, fireplace: { ...p.fireplace, przygotowanie: v } }))
              )}
              {numInput("Rabat globalny (np. -5000)", draft.globalDiscountAmount, (v) =>
                setDraft((p) => ({ ...p, globalDiscountAmount: v })),
                "zl"
              )}
            </div>
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#20252B]/10 bg-[#FAF8F4] px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setDraft(structuredClone(defaultRates));
              onReset();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-white px-4 py-1.5 text-xs font-bold text-[#4E5866] hover:border-[#20252B] hover:text-[#20252B] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Przywroc domyslny cennik NORVIL</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[38px] items-center rounded-full border border-[#D8D1C6] bg-white px-4 py-1.5 text-xs font-bold text-[#20252B] hover:bg-[#EFEBE3] cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#20252B] px-5 py-1.5 text-xs font-extrabold text-white hover:bg-[#313840] cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-[#E98636]" />
              <span>Zapisz cennik</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
