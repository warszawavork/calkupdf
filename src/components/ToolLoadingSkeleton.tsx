"use client";

import React from "react";
import { useSiteLang } from "@/lib/useSiteLang";

interface ToolLoadingSkeletonProps {
  label?: string;
}

/**
 * Lightweight, zero-jump loading skeleton for dynamically imported generators & calculators.
 */
export function ToolLoadingSkeleton({ label }: ToolLoadingSkeletonProps) {
  const lang = useSiteLang();
  const resolvedLabel =
    label ?? (lang === "en" ? "Loading workspace..." : "Wczytywanie narzędzia...");

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8"
    >
      <div className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)]">
        <div className="flex items-center justify-between gap-4 border-b border-[#20252B]/8 pb-5">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 animate-pulse motion-reduce:animate-none rounded-xl bg-[#EFEBE3]" />
            <div className="space-y-2">
              <div className="h-5 w-48 animate-pulse motion-reduce:animate-none rounded-lg bg-[#EFEBE3]" />
              <div className="h-3 w-32 animate-pulse motion-reduce:animate-none rounded-md bg-[#FAF8F4]" />
            </div>
          </div>
          <span className="text-xs font-semibold text-[#4E5866]">
            {resolvedLabel}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="h-28 animate-pulse motion-reduce:animate-none rounded-2xl bg-[#FAF8F4] border border-[#20252B]/6" />
            <div className="h-44 animate-pulse motion-reduce:animate-none rounded-2xl bg-[#FAF8F4] border border-[#20252B]/6" />
            <div className="h-32 animate-pulse motion-reduce:animate-none rounded-2xl bg-[#FAF8F4] border border-[#20252B]/6" />
          </div>
          <div className="lg:col-span-5">
            <div className="aspect-[794/1123] max-h-[540px] w-full animate-pulse motion-reduce:animate-none rounded-2xl bg-[#FAF8F4] border border-[#20252B]/6" />
          </div>
        </div>
      </div>
    </div>
  );
}
