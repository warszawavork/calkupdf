"use client";

import React from "react";
import { AlertTriangle, ArrowRight, Check, X } from "lucide-react";

interface SaveToastProps {
  message: string | null;
  variant?: "success" | "error";
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

/**
 * Unified top-positioned notification bar placed cleanly beneath the sticky header
 * (z-[60]) so it is never obscured by the Cookie Consent bar or bottom action docks.
 */
export function SaveToast({
  message,
  variant = "success",
  actionLabel,
  onAction,
  onDismiss,
}: SaveToastProps) {
  if (!message) return null;

  const isError = variant === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={`fixed top-20 left-1/2 z-[60] max-w-[calc(100vw-1.5rem)] -translate-x-1/2 animate-fade-in rounded-2xl border px-4 py-2.5 text-xs font-bold shadow-2xl backdrop-blur-md flex items-center gap-3 ${
        isError
          ? "border-red-300 dark:border-red-400/40 bg-red-950/95 text-red-50"
          : "border-amber-400/45 dark:border-[#DFA44C]/45 bg-slate-950/95 dark:bg-[#10141B]/95 text-white dark:text-[#F4F5F7]"
      }`}
    >
      <span className="inline-flex items-center gap-2 min-w-0">
        {isError ? (
          <AlertTriangle className="h-4 w-4 text-red-300 shrink-0" />
        ) : (
          <Check className="h-4 w-4 text-amber-400 dark:text-[#E4AB52] shrink-0" />
        )}
        <span className="truncate sm:whitespace-normal">{message}</span>
      </span>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
            isError
              ? "bg-red-200 text-red-950 hover:bg-white"
              : "bg-amber-500 dark:bg-[#DFA44C] text-slate-950 dark:text-[#090B0F] hover:bg-amber-400 dark:hover:bg-[#EFC073]"
          }`}
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3 w-3" />
        </button>
      )}

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Zamknij komunikat"
          className="shrink-0 rounded-md p-0.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
