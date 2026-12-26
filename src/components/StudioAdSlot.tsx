"use client";

import React from "react";
import Link from "next/link";

interface StudioAdSlotProps {
  lang?: "pl" | "en";
}

/**
 * Tasteful, calm, zero-CLS partner / AdSense placeholder slot positioned strictly
 * below primary workspace focus (never obstructing forms, buttons, or chat typing).
 */
export function StudioAdSlot({ lang = "pl" }: StudioAdSlotProps) {
  const pl = lang === "pl";
  return (
    <aside
      aria-label={pl ? "Przestrzeń partnerska i reklamowa" : "Partner & advertising space"}
      className="mt-8 overflow-hidden rounded-2xl border border-[#D8D1C6] bg-[#FAF8F4]"
    >
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#E98636]/55 to-transparent"
      />
      <div className="flex min-h-[96px] flex-col items-center justify-between gap-3 px-5 py-4 text-center sm:flex-row sm:text-left">
        <div className="space-y-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#7A7267]">
            {pl ? "Reklama · Przestrzeń partnerska CalcuPDF" : "Sponsored · CalcuPDF Partner Space"}
          </p>
          <p className="text-xs font-semibold text-[#4E5866]">
            {pl
              ? "To spokojne miejsce pomaga utrzymać darmowe generatory PDF i 100 odpowiedzi AI dziennie bez opłat."
              : "This quiet partner space helps keep CalcuPDF PDF generators and 100 daily AI replies free."}
          </p>
        </div>
        <Link
          href={pl ? "/kontakt" : "/en/contact"}
          className="inline-flex min-h-[34px] shrink-0 items-center rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:text-[#A94D0E]"
        >
          {pl ? "Współpraca i reklama" : "Partner with us"}
        </Link>
      </div>
    </aside>
  );
}
