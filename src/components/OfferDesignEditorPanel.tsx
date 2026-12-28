"use client";

import React from "react";
import { Check, Palette, Sparkles, Type } from "lucide-react";
import {
  OFFER_DESIGN_PALETTES,
  OFFER_TEMPLATE_META,
  type ConfiguratorOfferDesign,
  type OfferDensity,
  type OfferFontStyle,
  type OfferTemplateStyle,
} from "@/lib/offerDesignConfig";

interface OfferDesignEditorPanelProps {
  design: ConfiguratorOfferDesign;
  onChange: (next: ConfiguratorOfferDesign) => void;
}

export function OfferDesignEditorPanel({ design, onChange }: OfferDesignEditorPanelProps) {
  const patch = (p: Partial<ConfiguratorOfferDesign>) => onChange({ ...design, ...p });

  return (
    <div className="space-y-5">
      {/* PILLAR 1: VISUAL TEMPLATE STYLE */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>1. Szablon graficzny oferty (na stale)</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {(Object.keys(OFFER_TEMPLATE_META) as OfferTemplateStyle[]).map((styleId) => {
            const meta = OFFER_TEMPLATE_META[styleId];
            const active = design.templateStyle === styleId;
            return (
              <button
                key={styleId}
                type="button"
                onClick={() => patch({ templateStyle: styleId })}
                className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                  active
                    ? "border-[#E98636] bg-[#FDF3E8] shadow-2xs"
                    : "border-[#20252B]/10 bg-[#FAF8F4] hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#20252B]">{meta.title}</span>
                  {active && (
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#20252B] text-[#E98636]">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-[#5A626C] leading-snug">{meta.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* PILLAR 2: BRAND COLORS */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
          <Palette className="h-3.5 w-3.5" />
          <span>2. Paleta kolorow firmy</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {OFFER_DESIGN_PALETTES.map((pal) => (
            <button
              key={pal.id}
              type="button"
              onClick={() =>
                patch({ primaryColor: pal.primaryColor, accentColor: pal.accentColor })
              }
              className="inline-flex items-center gap-2 rounded-full border border-[#D8D1C6] bg-white px-3 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#20252B] cursor-pointer"
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/15"
                style={{ backgroundColor: pal.primaryColor }}
              />
              <span
                className="h-3.5 w-3.5 -ml-1.5 rounded-full border border-black/15"
                style={{ backgroundColor: pal.accentColor }}
              />
              <span>{pal.label}</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex items-center justify-between gap-2 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B]">
            <span>Kolor glowny</span>
            <input
              type="color"
              value={design.primaryColor}
              onChange={(e) => patch({ primaryColor: e.target.value })}
              className="h-7 w-10 rounded-lg border border-[#D8D1C6] bg-white p-0.5 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between gap-2 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B]">
            <span>Kolor akcentu</span>
            <input
              type="color"
              value={design.accentColor}
              onChange={(e) => patch({ accentColor: e.target.value })}
              className="h-7 w-10 rounded-lg border border-[#D8D1C6] bg-white p-0.5 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* PILLAR 3: TYPOGRAPHY & DENSITY */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
            <Type className="h-3.5 w-3.5" />
            <span>3. Typografia</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "sans", label: "Nowoczesna" },
                { id: "serif", label: "Klasyczna" },
                { id: "mono_tech", label: "Techniczna" },
              ] as Array<{ id: OfferFontStyle; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => patch({ fontStyle: f.id })}
                className={`rounded-xl border px-2.5 py-2 text-xs font-bold cursor-pointer ${
                  design.fontStyle === f.id
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : "border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
            Gestosc dokumentu A4
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: "comfortable", label: "Komfortowa" },
                { id: "compact", label: "Zwarta (wiecej pozycji)" },
              ] as Array<{ id: OfferDensity; label: string }>
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => patch({ density: d.id })}
                className={`rounded-xl border px-2.5 py-2 text-xs font-bold cursor-pointer ${
                  design.density === d.id
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : "border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866]"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* PILLAR 4: DOCUMENT ELEMENTS & LABELS */}
      <div className="space-y-3 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
        <div className="text-xs font-extrabold uppercase tracking-wider text-[#A94D0E]">
          4. Elementy i napisy na ofercie
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="block">
            <span className="text-[11px] font-bold text-[#4E5866]">Naglowek / etykieta dokumentu</span>
            <input
              type="text"
              value={design.documentBadge}
              onChange={(e) => patch({ documentBadge: e.target.value })}
              placeholder="np. KOSZTORYS INWESTORSKI"
              className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-3 py-1.5 text-xs font-bold"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-[#4E5866]">Podpis pod linia na dole</span>
            <input
              type="text"
              value={design.signatureLabel}
              onChange={(e) => patch({ signatureLabel: e.target.value })}
              placeholder="np. Podpis opiekuna oferty"
              className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-3 py-1.5 text-xs font-bold"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(
            [
              { key: "showLogo", label: "Pokaz logo firmy" },
              { key: "showWarranty", label: "Pasek gwarancji" },
              { key: "showAmountInWords", label: "Kwota slownie" },
              { key: "showCalcDetails", label: "Szczegoly obliczen" },
              { key: "showSignature", label: "Miejsce na podpis" },
              { key: "showWatermark", label: "Znak wodny w tle" },
            ] as const
          ).map((toggle) => (
            <label
              key={toggle.key}
              className="flex items-center gap-2 rounded-xl border border-[#20252B]/10 bg-white px-3 py-2 text-xs font-bold text-[#20252B] cursor-pointer"
            >
              <input
                type="checkbox"
                checked={design[toggle.key]}
                onChange={(e) => patch({ [toggle.key]: e.target.checked })}
                className="h-3.5 w-3.5 accent-[#E98636]"
              />
              <span>{toggle.label}</span>
            </label>
          ))}
        </div>

        {design.showWatermark && (
          <label className="block">
            <span className="text-[11px] font-bold text-[#4E5866]">Tekst znaku wodnego w tle A4</span>
            <input
              type="text"
              value={design.watermarkText}
              onChange={(e) => patch({ watermarkText: e.target.value })}
              placeholder="np. NORVIL lub OFERTA WSTEPNA"
              className="mt-1 w-full rounded-xl border border-[#D8D1C6] bg-white px-3 py-1.5 text-xs font-bold"
            />
          </label>
        )}
      </div>
    </div>
  );
}
