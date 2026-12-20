"use client";

import React from "react";

interface ToolLoadingSkeletonProps {
  label?: string;
}

/**
 * Lightweight, zero-jump loading skeleton for dynamically imported generators & calculators.
 */
export function ToolLoadingSkeleton({
  label = "Wczytywanie narzędzia...",
}: ToolLoadingSkeletonProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8"
    >
      <div className="rounded-3xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-8 shadow-xs">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-white/[0.07] pb-5">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/[0.07]" />
            <div className="space-y-2">
              <div className="h-5 w-48 animate-pulse rounded-lg bg-slate-200/80 dark:bg-white/[0.07]" />
              <div className="h-3 w-32 animate-pulse rounded-md bg-slate-100 dark:bg-white/[0.05]" />
            </div>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-[#9CA6B8]">
            {label}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="h-28 animate-pulse rounded-2xl bg-slate-100/90 dark:bg-[#141923]" />
            <div className="h-44 animate-pulse rounded-2xl bg-slate-100/90 dark:bg-[#141923]" />
            <div className="h-32 animate-pulse rounded-2xl bg-slate-100/90 dark:bg-[#141923]" />
          </div>
          <div className="lg:col-span-5">
            <div className="aspect-[794/1123] max-h-[540px] w-full animate-pulse rounded-2xl bg-slate-100/90 dark:bg-[#141923]" />
          </div>
        </div>
      </div>
    </div>
  );
}
