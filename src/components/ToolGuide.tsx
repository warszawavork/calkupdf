"use client";

import React from "react";
import { BookOpen, Lightbulb, ShieldCheck } from "lucide-react";
import { TOOL_GUIDES } from "@/data/toolGuides";
import { useSiteLang } from "@/lib/useSiteLang";

interface ToolGuideProps {
  slug: keyof typeof TOOL_GUIDES;
}

/**
 * Studio Warm Canvas step-by-step instruction & SEO guide block for every tool page.
 */
export function ToolGuide({ slug }: ToolGuideProps) {
  const lang = useSiteLang();
  const pl = lang === "pl";
  const guide = TOOL_GUIDES[slug];
  if (!guide) return null;

  return (
    <section className="mx-auto max-w-5xl px-4 pb-8 sm:px-8 print:hidden">
      <div className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-8 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)]">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-[#20252B]/8 pb-4">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#A94D0E]">
              <BookOpen className="h-3.5 w-3.5" />
              {pl ? "Instrukcja krok po kroku" : "Step-by-step guide"}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#20252B]">
              {guide.title}
            </h2>
            <p className="mt-1 text-sm text-[#4E5866]">{guide.subtitle}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#DCE8E6] px-3 py-1.5 text-[11px] font-semibold text-[#1F4E4A]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            {pl ? "Local-First · Bez rejestracji" : "Local-First · No signup"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {guide.steps.map((step, idx) => (
            <div
              key={step.title}
              className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4"
            >
              <div className="mb-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#20252B] text-xs font-extrabold text-[#E98636] tabular-nums">
                0{idx + 1}
              </div>
              <h3 className="text-sm font-bold text-[#20252B]">{step.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
                {step.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#E98636]/30 bg-[#FDF1E5]/70 px-4 py-3 text-xs text-[#4E5866]">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" />
          <p className="leading-relaxed">
            <strong className="text-[#20252B]">{pl ? "Wskazówka PRO:" : "PRO Tip:"}</strong>{" "}
            {guide.proTip}
          </p>
        </div>
      </div>
    </section>
  );
}
