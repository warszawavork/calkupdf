"use client";

import React from "react";
import { Maximize2 } from "lucide-react";

interface PreviewMetric {
  label: string;
  value: string;
  highlight?: boolean;
}

interface DocumentPreviewPanelProps {
  title: string;
  subtitle?: string;
  metrics?: PreviewMetric[];
  headerControls?: React.ReactNode;
  onExpand?: () => void;
  expandLabel?: string;
  children: React.ReactNode;
}

/**
 * Sticky right-column drafting-board preview panel for CalcuPDF Studio.
 * Wraps the real A4 sheet inside a warm neutral drafting mat with live tabular totals.
 */
export function DocumentPreviewPanel({
  title,
  subtitle,
  metrics,
  headerControls,
  onExpand,
  expandLabel = "Powiększ",
  children,
}: DocumentPreviewPanelProps) {
  return (
    <div className="space-y-3">
      {/* Studio Preview Header */}
      <div className="rounded-2xl border border-[#20252B]/10 bg-white p-3.5 shadow-[0_1px_2px_rgba(32,37,43,0.03)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2
              className="truncate text-sm font-extrabold tracking-tight text-[#20252B]"
              title={title}
            >
              {title}
            </h2>
            {subtitle && (
              <p
                className="mt-0.5 truncate text-[11px] font-medium text-[#4E5866]"
                title={subtitle}
              >
                {subtitle}
              </p>
            )}
          </div>
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-lg border border-[#20252B]/12 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] transition-colors duration-150 hover:border-[#E98636] hover:bg-[#FDF1E5] cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="h-3 w-3 text-[#A94D0E]" aria-hidden="true" />
              <span>{expandLabel}</span>
            </button>
          )}
        </div>

        {headerControls && <div className="mt-3">{headerControls}</div>}

        {metrics && metrics.length > 0 && (
          <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-[#20252B]/8 pt-3">
            {metrics.map((m) => (
              <div
                key={m.label}
                className={`rounded-xl px-2.5 py-1.5 ${
                  m.highlight
                    ? "bg-[#DCE8E6] text-[#1F4E4A]"
                    : "bg-[#FAF8F4] text-[#20252B]"
                }`}
              >
                <dt className="truncate text-[10px] font-semibold opacity-80">
                  {m.label}
                </dt>
                <dd className="truncate text-xs font-extrabold tracking-tight tabular-nums">
                  {m.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {/* Warm Drafting-Board Mat framing the real A4 sheet */}
      <div className="rounded-2xl border border-[#20252B]/10 bg-[#ECE7DF] p-2.5 sm:p-3.5 shadow-inner">
        {children}
      </div>
    </div>
  );
}
