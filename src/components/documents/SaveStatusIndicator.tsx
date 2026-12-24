"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, CloudOff, Loader2, PencilLine } from "lucide-react";
import {
  DocumentSaveStatus,
  resolveSaveStatusMeta,
} from "@/lib/documentStudio";

interface SaveStatusIndicatorProps {
  status: DocumentSaveStatus;
  lang?: "pl" | "en";
  compact?: boolean;
}

/**
 * Clean, zero-pill typographic save status indicator for Local-First editors.
 * Always reflects actual write outcomes - never claims "saved" on failure.
 */
export function SaveStatusIndicator({
  status,
  lang = "pl",
  compact = false,
}: SaveStatusIndicatorProps) {
  const meta = resolveSaveStatusMeta(status, lang);

  const toneCls =
    meta.tone === "error"
      ? "text-[#9A2C22]"
      : meta.tone === "sage"
        ? "text-[#1F4E4A]"
        : meta.tone === "amber"
          ? "text-[#A94D0E]"
          : "text-[#626C7A]";

  const icon =
    status === "saving" ? (
      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
    ) : status === "saved" ? (
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    ) : status === "dirty" ? (
      <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    ) : status === "error" ? (
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    ) : (
      <CloudOff className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
    );

  return (
    <span
      role={status === "error" ? "alert" : "status"}
      aria-live={status === "error" ? "assertive" : "polite"}
      aria-label={meta.ariaLabel}
      data-testid="save-status-indicator"
      data-save-status={status}
      className={`inline-flex items-center gap-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors duration-200 ${toneCls}`}
    >
      {icon}
      <span className={compact ? "hidden sm:inline" : ""}>{meta.label}</span>
    </span>
  );
}
