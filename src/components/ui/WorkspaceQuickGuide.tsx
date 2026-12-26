"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Compass } from "lucide-react";

export interface WorkspaceQuickGuideStep {
  label: string;
  detail: string;
}

interface WorkspaceQuickGuideProps {
  /** Stable identifier persisted in localStorage so users can dismiss it once per module. */
  guideId: string;
  title: string;
  steps: readonly [WorkspaceQuickGuideStep, WorkspaceQuickGuideStep, WorkspaceQuickGuideStep];
  dismissLabel?: string;
  restoreLabel?: string;
  /** When true, starts collapsed into a single compact disclosure bar until the user expands it. */
  defaultCollapsed?: boolean;
  className?: string;
}

const STORAGE_PREFIX = "calcupdf_quick_guide_dismissed_v1_";

/**
 * Lightweight, collapsible 3-step micro-onboarding strip answering:
 * 1) what you can do here, 2) what to do first, 3) what output you get.
 * Uses Gold Design System 2.0 surfaces with zero decorative pills.
 */
export function WorkspaceQuickGuide({
  guideId,
  title,
  steps,
  dismissLabel = "Zwiń wskazówki",
  restoreLabel = "Jak zacząć?",
  defaultCollapsed = false,
  className = "",
}: WorkspaceQuickGuideProps) {
  const [dismissed, setDismissed] = useState(defaultCollapsed);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(`${STORAGE_PREFIX}${guideId}`);
        if (stored === "1") {
          setDismissed(true);
        } else if (stored === "0") {
          setDismissed(false);
        }
      } catch {
        // Ignore storage access errors (private browsing)
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [guideId]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(`${STORAGE_PREFIX}${guideId}`, "1");
    } catch {
      // Ignore storage write errors
    }
  };

  const handleRestore = () => {
    setDismissed(false);
    try {
      window.localStorage.setItem(`${STORAGE_PREFIX}${guideId}`, "0");
    } catch {
      // Ignore storage write errors
    }
  };

  if (dismissed) {
    return (
      <div className={`no-print flex items-center justify-between gap-2 ${className}`}>
        <button
          type="button"
          onClick={handleRestore}
          aria-expanded={false}
          data-testid={`workspace-quick-guide-toggle-${guideId}`}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border border-[#20252B]/10 bg-white px-3 py-1 text-[11.5px] font-bold text-[#4E5866] transition-colors hover:border-[#A94D0E]/50 hover:text-[#20252B] cursor-pointer"
        >
          <Compass className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
          <span>{restoreLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 text-[#626C7A]" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label={title}
      data-testid={`workspace-quick-guide-${guideId}`}
      className={`no-print rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] px-4 py-3 shadow-[0_1px_2px_rgba(32,37,43,0.02)] ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
          <p className="text-xs font-extrabold tracking-tight text-[#20252B] truncate">
            {title}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-expanded={true}
          aria-label={dismissLabel}
          title={dismissLabel}
          data-testid={`workspace-quick-guide-toggle-${guideId}`}
          className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#4E5866] transition-colors hover:bg-[#EFEBE3] hover:text-[#20252B] cursor-pointer"
        >
          <span>{dismissLabel}</span>
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <ol className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li
            key={step.label}
            className="rounded-xl border border-[#20252B]/8 bg-white px-3 py-2.5"
          >
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] font-extrabold tabular-nums text-[#A94D0E]">
                0{index + 1}.
              </span>
              <span className="text-xs font-extrabold text-[#20252B]">
                {step.label}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#4E5866]">
              {step.detail}
            </p>
          </li>
        ))}
      </ol>
    </aside>
  );
}
