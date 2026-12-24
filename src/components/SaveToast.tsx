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
 * (z-[60]) so it is never obscured by CookieConsentBar or bottom action docks.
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
      className={`fixed top-20 left-1/2 z-[60] max-w-[calc(100vw-1.5rem)] -translate-x-1/2 animate-fade-in rounded-2xl border px-4 py-2.5 text-xs font-bold shadow-[0_20px_40px_-14px_rgba(32,37,43,0.45)] backdrop-blur-md flex items-center gap-3 ${
        isError
          ? "border-[#9A2C22]/40 bg-[#4A1713]/95 text-white"
          : "border-[#E98636]/45 bg-[#20252B]/96 text-white"
      }`}
    >
      <span className="inline-flex items-center gap-2 min-w-0">
        {isError ? (
          <AlertTriangle className="h-4 w-4 text-[#FCA5A5] shrink-0" aria-hidden="true" />
        ) : (
          <Check className="h-4 w-4 text-[#E98636] shrink-0" aria-hidden="true" />
        )}
        <span className="truncate sm:whitespace-normal">{message}</span>
      </span>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
            isError
              ? "bg-white text-[#9A2C22] hover:bg-[#FEF2F1]"
              : "bg-[#E98636] text-[#20252B] hover:bg-[#DF7928]"
          }`}
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </button>
      )}

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Zamknij komunikat"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
