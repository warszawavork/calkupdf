"use client";

import { useState } from "react";
import {
  InvoiceGenerator,
  InvoiceSubtypeId,
} from "@/components/InvoiceGenerator";
import { INVOICE_SUBTYPES } from "@/data/siteMap";

export function InvoicePageClient() {
  const [subtype, setSubtype] = useState<InvoiceSubtypeId>("vat-invoice");

  return (
    <div>
      {/* Quick Subtype Switcher Bar */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 py-3 sm:px-8">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">
            Typ dokumentu:
          </span>
          {INVOICE_SUBTYPES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubtype(item.id as InvoiceSubtypeId)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                subtype === item.id
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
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
        onBack={() => {
          window.location.href = "/";
        }}
      />
    </div>
  );
}
