"use client";

import React, { useState } from "react";
import { Lang } from "@/lib/i18n";

/**
 * Interactive mini-preview switcher inside the flagship homepage Document Generators card.
 * Stops click propagation so toggling tabs does not accidentally navigate away.
 */
export function HeroDocPreviewSwitcher({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState<"a4" | "xml">("a4");
  const pl = lang === "pl";

  return (
    <div
      className="mt-5 overflow-hidden rounded-xl border border-amber-200/85 dark:border-[#DFA44C]/30 bg-white/98 dark:bg-[#0D1118] shadow-[0_12px_26px_-16px_rgba(15,23,42,0.18)] dark:shadow-[inset_0_1px_0_rgba(245,220,171,0.08),0_18px_36px_-18px_rgba(0,0,0,0.88)]"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      role="presentation"
    >
      {/* Subtle architectural paper top accent rule */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-amber-500/80 via-amber-400/50 to-transparent dark:from-[#E4AB52] dark:via-[#C98B32]/50 dark:to-transparent"
      />
      <div className="p-3.5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.08] pb-2 text-[11px]">
          <span className="font-extrabold tracking-tight text-slate-900 dark:text-[#F4F5F7]">
            {tab === "a4"
              ? pl
                ? "Oferta Handlowa A4"
                : "A4 Business Quote"
              : "KSeF FA(3) · XML"}
          </span>
          <div
            className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-[#171D28] p-0.5 text-[10px] font-bold"
            role="tablist"
            aria-label={pl ? "Tryb podglądu dokumentu" : "Document preview mode"}
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "a4"}
              onClick={() => setTab("a4")}
              className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                tab === "a4"
                  ? "bg-white dark:bg-[#232B3A] text-slate-950 dark:text-[#F5DCAB] shadow-xs"
                  : "text-slate-500 dark:text-[#9CA6B8] hover:text-slate-900 dark:hover:text-[#F4F5F7]"
              }`}
            >
              A4 PDF
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "xml"}
              onClick={() => setTab("xml")}
              className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                tab === "xml"
                  ? "bg-slate-950 dark:bg-[#DFA44C] text-amber-300 dark:text-[#090B0F] shadow-xs"
                  : "text-slate-500 dark:text-[#9CA6B8] hover:text-slate-900 dark:hover:text-[#F4F5F7]"
              }`}
            >
              XML
            </button>
          </div>
        </div>

        {tab === "a4" ? (
          <>
            <div className="mt-2.5 space-y-1.5 text-[11px] text-slate-600 dark:text-[#A7B1C2]">
              <div className="flex items-center justify-between">
                <span className="truncate pr-2">
                  {pl ? "1. Przygotowanie i robocizna" : "1. Preparation & labor"}
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-[#F4F5F7] tabular-nums">
                  4 800 zł
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="truncate pr-2">
                  {pl ? "2. Materiały i wykończenie" : "2. Materials & finishing"}
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-[#F4F5F7] tabular-nums">
                  7 600 zł
                </span>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 dark:border-white/[0.08] pt-2 text-[11px]">
              <span className="font-medium text-slate-400 dark:text-[#8E98AB]">
                {pl ? "Logo · Podpis · Znak wodny" : "Logo · Signature · Watermark"}
              </span>
              <span className="font-bold text-amber-700 dark:text-[#E4AB52] tabular-nums">12 400 zł</span>
            </div>
          </>
        ) : (
          <pre className="mt-2.5 overflow-x-auto rounded-lg bg-slate-950 dark:bg-[#07090D] border border-slate-800 dark:border-white/[0.07] px-3 py-2 text-[10px] leading-relaxed font-mono tabular-nums">
            <span className="text-amber-300/90">&lt;KodFormularza&gt;</span>
            <span className="text-slate-100">FA (3)</span>
            <span className="text-amber-300/90">&lt;/KodFormularza&gt;</span>
            {"\n"}
            <span className="text-amber-300/90">&lt;P_2&gt;</span>
            <span className="text-slate-100">FV/2026/04</span>
            <span className="text-amber-300/90">&lt;/P_2&gt;</span>
            {"\n"}
            <span className="text-amber-300/90">&lt;P_13_1&gt;</span>
            <span className="text-emerald-300">10081.30</span>
            <span className="text-amber-300/90">&lt;/P_13_1&gt;</span>
            {"\n"}
            <span className="text-amber-300/90">&lt;P_14_1&gt;</span>
            <span className="text-emerald-300">2318.70</span>
            <span className="text-amber-300/90">&lt;/P_14_1&gt;</span>
            {"\n"}
            <span className="text-amber-300/90">&lt;P_15&gt;</span>
            <span className="text-amber-200 font-bold">12400.00</span>
            <span className="text-amber-300/90">&lt;/P_15&gt;</span>
          </pre>
        )}
      </div>
    </div>
  );
}
