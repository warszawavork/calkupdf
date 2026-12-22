"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  InvoiceGenerator,
  InvoiceSubtypeId,
} from "@/components/InvoiceGenerator";
import { InvoiceData } from "@/types/invoice";
import { INVOICE_SUBTYPES } from "@/data/siteMap";

export function InvoicePageClient() {
  const router = useRouter();
  const [subtype, setSubtype] = useState<InvoiceSubtypeId>("vat-invoice");
  const [seededData, setSeededData] = useState<InvoiceData | null>(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active || typeof window === "undefined") return;
      const param = new URLSearchParams(window.location.search).get("subtype");
      if (param && INVOICE_SUBTYPES.some((s) => s.id === param)) {
        setSubtype(param as InvoiceSubtypeId);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      {/* Clean Subtype Switcher Bar — single-row scrollable on mobile */}
      <div className="border-b border-slate-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-[#0C0F15]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar snap-x px-3 py-2 sm:px-6 sm:py-2.5">
          <span className="mr-1 shrink-0 text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-[#9CA6B8]">
            Dokument:
          </span>
          {INVOICE_SUBTYPES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSeededData(null);
                setSubtype(item.id as InvoiceSubtypeId);
              }}
              className={`snap-start whitespace-nowrap shrink-0 min-h-[36px] sm:min-h-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors touch-manipulation cursor-pointer ${
                subtype === item.id
                  ? "bg-slate-900 dark:bg-[#DFA44C] text-white dark:text-[#0B0D11] shadow-xs"
                  : "bg-slate-100/90 dark:bg-[#141923] text-slate-600 dark:text-[#C5CDD9] hover:bg-amber-50 dark:hover:bg-[#1C2331] hover:text-amber-900 dark:hover:text-[#F5DCAB]"
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>
      </div>

      <InvoiceGenerator
        key={subtype}
        subtype={subtype}
        onBack={() => router.push("/")}
        initialSeedData={seededData}
        onClearSeedData={() => setSeededData(null)}
        onConvertToSubtype={(nextSubtype, nextData) => {
          setSeededData(nextData);
          setSubtype(nextSubtype);
        }}
      />
    </div>
  );
}
