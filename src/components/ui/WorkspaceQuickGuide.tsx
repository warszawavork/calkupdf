"use client";

import React, { useEffect, useState } from "react";
import { Compass, X } from "lucide-react";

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
  className?: string;
}

const STORAGE_PREFIX = "calcupdf_quick_guide_dismissed_v1_";

/**
 * Lightweight, dismissible 3-step micro-onboarding strip answering:
 * 1) what you can do here, 2) what to do first, 3) what output you get.
 * Uses Gold Design System 2.0 surfaces with zero decorative pills.
 */
export function WorkspaceQuickGuide({
  guideId,
  title,
  steps,
  dismissLabel = "Ukryj wskazówkę",
  restoreLabel = "Jak zacząć?",
  className = "",
}: WorkspaceQuickGuideProps) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(`${STORAGE_PREFIX}${guideId}`);
        if (stored === "1") {
          setDismissed(true);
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
      window.localStorage.removeItem(`${STORAGE_PREFIX}${guideId}`);
    } catch {
      // Ignore storage write errors
    }
  };

  if (dismissed) {
    return (
      <div className={`no-print flex justify-end ${className}`}>
        <button
          type="button"
          onClick={handleRestore}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11px] font-bold text-[#4E5866] transition-colors hover:border-[#E98636] hover:text-[#20252B] cursor-pointer"
        >
          <Compass className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
          <span>{restoreLabel}</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label={title}
      data-testid={`workspace-quick-guide-${guideId}`}
      className={`no-print rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] px-4 py-3.5 shadow-[0_1px_2px_rgba(32,37,43,0.02)] ${className}`}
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
          aria-label={dismissLabel}
          title={dismissLabel}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#4E5866] transition-colors hover:bg-[#EFEBE3] hover:text-[#20252B] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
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
