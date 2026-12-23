"use client";

import React from "react";
import { Scale } from "lucide-react";
import { useSiteLang } from "@/lib/useSiteLang";
import { getLegalDisclaimer, LegalDisclaimerKind } from "@/lib/legalDisclaimers";

export function LegalDisclaimerBanner({
  kind = "documents",
  className = "",
}: {
  kind?: LegalDisclaimerKind;
  className?: string;
}) {
  const lang = useSiteLang();
  const legal = getLegalDisclaimer(kind, lang);

  return (
    <div className={`no-print mx-auto max-w-[1440px] px-4 pb-8 sm:px-8 ${className}`}>
      <div className="rounded-2xl border border-slate-200/90 bg-slate-50/85 p-4 sm:p-5 text-xs text-slate-600">
        <div className="flex items-start gap-2.5">
          <Scale className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="space-y-1">
            <div className="font-bold text-slate-900">{legal.title}</div>
            <p className="leading-relaxed">{legal.body}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
