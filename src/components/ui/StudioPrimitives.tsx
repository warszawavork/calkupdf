"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * CalcuPDF Studio - Reusable Editorial UI Primitives
 * Palette: Warm Canvas (#F6F3EE), Graphite (#20252B), Fox Amber (#E98636 / #A94D0E text), Soft Sage (#DCE8E6).
 * Enforces WCAG AA contrast, zero-pill metadata discipline, and compositor-only subtle motion.
 */

export type StudioButtonVariant = "primary" | "secondary" | "accent" | "ghost" | "danger";

export const STUDIO_INPUT_CLS =
  "w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#20252B] placeholder:text-[#626C7A] transition-colors focus:border-[#A94D0E] focus:bg-white focus:outline-none";

export const STUDIO_LABEL_CLS =
  "mb-1.5 block text-xs font-bold tracking-tight text-[#20252B]";

export const STUDIO_FIELD_ERROR_CLS =
  "mt-1 text-xs font-semibold text-[#9A2C22]";

const BUTTON_VARIANTS: Record<StudioButtonVariant, string> = {
  primary:
    "bg-[#20252B] text-white hover:bg-[#2E353E] shadow-[0_12px_26px_-14px_rgba(32,37,43,0.45)]",
  secondary:
    "border border-[#20252B]/14 bg-white text-[#20252B] hover:border-[#E98636]/70 hover:bg-[#FAF8F4]",
  accent:
    "bg-[#E98636] text-[#20252B] hover:bg-[#DF7928] shadow-[0_12px_24px_-14px_rgba(233,134,54,0.6)]",
  ghost: "text-[#4E5866] hover:bg-[#EFEBE3] hover:text-[#20252B]",
  danger:
    "border border-[#9A2C22]/25 bg-[#FEF2F1] text-[#9A2C22] hover:bg-[#FDE2DF]",
};

export interface StudioButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: StudioButtonVariant;
  size?: "sm" | "md" | "lg";
}

export function StudioButton({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: StudioButtonProps) {
  const sizeCls =
    size === "sm"
      ? "min-h-[36px] px-3 py-1.5 text-xs"
      : size === "lg"
        ? "min-h-[48px] px-6 py-3 text-sm"
        : "min-h-[42px] px-4 py-2 text-xs sm:text-sm";
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-bold whitespace-nowrap shrink-0 transition-transform duration-150 ease-out hover:-translate-y-px motion-reduce:hover:translate-y-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeCls} ${BUTTON_VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function StudioCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-3xl border border-[#20252B]/10 bg-white shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)] ${className}`}
    >
      {children}
    </div>
  );
}

export function StudioSectionHeader({
  eyebrow,
  title,
  description,
  actionHref,
  actionLabel,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#20252B]/8 pb-4">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A94D0E] tabular-nums">
            {eyebrow}
          </p>
        )}
        <h2 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-[#20252B]">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-xs sm:text-sm text-[#4E5866] leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FDF1E5] whitespace-nowrap shrink-0"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#A94D0E]" />
        </Link>
      )}
    </div>
  );
}

export function StudioEmptyState({
  icon,
  title,
  description,
  actions,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#20252B]/18 bg-[#FAF8F4] px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCE8E6] text-[#1F4E4A]">
        {icon}
      </div>
      <h3 className="text-base font-extrabold tracking-tight text-[#20252B]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-xs sm:text-sm text-[#4E5866] leading-relaxed">
        {description}
      </p>
      {actions && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}

export function ToolPageShell({
  eyebrow,
  title,
  description,
  children,
  resultSummary,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  resultSummary?: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <header className="mb-6">
        {eyebrow && (
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A94D0E]">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#20252B]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-3xl text-sm text-[#4E5866] leading-relaxed">
            {description}
          </p>
        )}
      </header>
      <div
        className={
          resultSummary
            ? "grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start"
            : "space-y-6"
        }
      >
        <div className="min-w-0">{children}</div>
        {resultSummary && (
          <aside className="lg:sticky lg:top-24 rounded-3xl border border-[#20252B]/10 bg-white p-5 shadow-[0_1px_2px_rgba(32,37,43,0.03),0_16px_34px_-24px_rgba(32,37,43,0.14)]">
            {resultSummary}
          </aside>
        )}
      </div>
    </div>
  );
}

export function ResultSummaryCard({
  label,
  value,
  sublabel,
  highlight = false,
}: {
  label: string;
  value: string;
  sublabel?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-4 ${
        highlight
          ? "bg-[#DCE8E6] text-[#1F4E4A]"
          : "bg-[#FAF8F4] text-[#20252B]"
      }`}
    >
      <div className="text-[11px] font-bold uppercase tracking-[0.08em] opacity-80">
        {label}
      </div>
      <div className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums">
        {value}
      </div>
      {sublabel && (
        <div className="mt-0.5 text-xs opacity-80">{sublabel}</div>
      )}
    </div>
  );
}
