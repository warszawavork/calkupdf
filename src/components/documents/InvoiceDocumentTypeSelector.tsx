"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  FileCheck2,
  FileMinus2,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Package,
  Percent,
  Receipt,
  Sparkles,
} from "lucide-react";
import { INVOICE_SUBTYPES } from "@/data/siteMap";
import type { InvoiceSubtypeId } from "@/components/InvoiceGenerator";

const SUBTYPE_EN_TITLES: Record<string, string> = {
  "vat-invoice": "VAT Invoice",
  "correction-invoice": "Credit Note / Correction",
  "advance-invoice": "Advance Invoice",
  "margin-invoice": "VAT Margin Invoice",
  proforma: "Proforma Invoice",
  receipt: "Receipt / Payment Proof",
  "purchase-order": "Purchase Order (PO)",
  "packing-slip": "Packing Slip / WZ",
  "custom-doc": "Universal Custom PDF",
};

const SUBTYPE_ICONS: Record<string, React.ReactNode> = {
  "vat-invoice": <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  "correction-invoice": <FileMinus2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  "advance-invoice": <FilePlus2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  "margin-invoice": <Percent className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  proforma: <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  receipt: <Receipt className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  "purchase-order": <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  "packing-slip": <Package className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  "custom-doc": <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
};

interface InvoiceDocumentTypeSelectorProps {
  activeSubtype: InvoiceSubtypeId;
  onSelect: (subtype: InvoiceSubtypeId) => void;
  lang: "pl" | "en";
}

/**
 * Dedicated CalcuPDF Studio selector exposing all 9 real invoice/document subtypes.
 * Compact scrollable strip by default, with an expandable 9-card overview grid on demand.
 */
export function InvoiceDocumentTypeSelector({
  activeSubtype,
  onSelect,
  lang,
}: InvoiceDocumentTypeSelectorProps) {
  const pl = lang === "pl";
  const [gridOpen, setGridOpen] = useState(false);

  return (
    <div className="no-print border-b border-[#20252B]/10 bg-[#FAF8F4]">
      <div className="mx-auto max-w-[1440px] px-3 py-2.5 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          {/* Compact scrollable single-row switcher with subtle scroll affordance */}
          <div className="relative min-w-0 flex-1">
            <div
              role="tablist"
              aria-label={pl ? "Typ dokumentu rozliczeniowego" : "Document type"}
              className="flex min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar snap-x pr-8 pb-0.5"
            >
              {INVOICE_SUBTYPES.map((item) => {
                const active = activeSubtype === item.id;
                const label = pl
                  ? item.title
                  : (SUBTYPE_EN_TITLES[item.id] ?? item.title);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      onSelect(item.id as InvoiceSubtypeId);
                      setGridOpen(false);
                    }}
                    className={`snap-start inline-flex min-h-[40px] sm:min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                      active
                        ? "border-[#20252B] bg-[#20252B] text-white shadow-[0_6px_16px_-10px_rgba(32,37,43,0.5)]"
                        : "border-[#20252B]/10 bg-white text-[#4E5866] hover:border-[#E98636]/70 hover:text-[#20252B]"
                    }`}
                  >
                    <span className={active ? "text-[#E98636]" : "text-[#626C7A]"}>
                      {SUBTYPE_ICONS[item.id]}
                    </span>
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#FAF8F4] to-transparent"
            />
          </div>

          {/* Toggle 9-card overview for quick discovery */}
          <button
            type="button"
            onClick={() => setGridOpen((v) => !v)}
            aria-expanded={gridOpen}
            className="hidden md:inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-white px-3 py-1.5 text-xs font-semibold text-[#20252B] transition-colors duration-150 hover:border-[#E98636] hover:bg-[#FDF1E5] whitespace-nowrap cursor-pointer"
          >
            <span>{pl ? `Wszystkie (${INVOICE_SUBTYPES.length})` : `All (${INVOICE_SUBTYPES.length})`}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-[#A94D0E] transition-transform duration-150 ${
                gridOpen ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Expandable 9-card Studio overview grid */}
        {gridOpen && (
          <div className="studio-panel-reveal mt-3 grid grid-cols-1 gap-2 border-t border-[#20252B]/8 pt-3 sm:grid-cols-2 lg:grid-cols-3">
            {INVOICE_SUBTYPES.map((item) => {
              const active = activeSubtype === item.id;
              const title = pl
                ? item.title
                : (SUBTYPE_EN_TITLES[item.id] ?? item.title);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.id as InvoiceSubtypeId);
                    setGridOpen(false);
                  }}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors duration-150 cursor-pointer ${
                    active
                      ? "border-[#20252B] bg-[#20252B] text-white"
                      : "border-[#20252B]/10 bg-white text-[#20252B] hover:border-[#E98636] hover:bg-[#FDF1E5]/45"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      active
                        ? "bg-[#E98636] text-[#20252B]"
                        : "bg-[#F6F3EE] text-[#A94D0E]"
                    }`}
                  >
                    {SUBTYPE_ICONS[item.id]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold">{title}</span>
                      {item.badge && (
                        <span
                          className={`shrink-0 text-[10px] font-semibold ${
                            active ? "text-[#F6D5B0]" : "text-[#626C7A]"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </span>
                    <span
                      className={`mt-0.5 line-clamp-2 block text-[11px] leading-snug ${
                        active ? "text-white/80" : "text-[#626C7A]"
                      }`}
                    >
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
