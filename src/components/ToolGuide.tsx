import React from "react";
import { BookOpen, Lightbulb, ShieldCheck } from "lucide-react";
import { TOOL_GUIDES } from "@/data/toolGuides";

interface ToolGuideProps {
  slug: keyof typeof TOOL_GUIDES;
}

/**
 * Clean 2k27 step-by-step instruction & SEO guide block for every tool page.
 */
export function ToolGuide({ slug }: ToolGuideProps) {
  const guide = TOOL_GUIDES[slug];
  if (!guide) return null;

  return (
    <section className="mx-auto max-w-5xl px-4 pb-8 sm:px-8 print:hidden">
      <div className="card-3d rounded-3xl border border-white/80 bg-white/90 p-6 sm:p-8 backdrop-blur-md">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-800">
              <BookOpen className="h-3.5 w-3.5" />
              Instrukcja krok po kroku
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
              {guide.title}
            </h2>
            <p className="mt-1 text-sm text-slate-500">{guide.subtitle}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            100% lokalnie w przeglądarce
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {guide.steps.map((step, idx) => (
            <div
              key={step.title}
              className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4"
            >
              <div className="mb-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-xs font-extrabold text-amber-400">
                0{idx + 1}
              </div>
              <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {step.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200/70 bg-amber-50/50 px-4 py-3 text-xs text-slate-700">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="leading-relaxed">
            <strong className="text-slate-900">Wskazówka PRO:</strong>{" "}
            {guide.proTip}
          </p>
        </div>
      </div>
    </section>
  );
}
