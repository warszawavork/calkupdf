"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Scale } from "lucide-react";
import {
  InvoiceGenerator,
  InvoiceSubtypeId,
} from "@/components/InvoiceGenerator";
import { InvoiceData } from "@/types/invoice";
import { INVOICE_SUBTYPES } from "@/data/siteMap";
import { useSiteLang } from "@/lib/useSiteLang";
import { getLegalDisclaimer } from "@/lib/legalDisclaimers";

import { InvoiceDocumentTypeSelector } from "@/components/documents/InvoiceDocumentTypeSelector";

export function InvoicePageClient() {
  const router = useRouter();
  const lang = useSiteLang();
  const legal = getLegalDisclaimer("invoices", lang);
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
      {/* Dedicated CalcuPDF Studio 9-Type Document Selector */}
      <InvoiceDocumentTypeSelector
        activeSubtype={subtype}
        lang={lang}
        onSelect={(next) => {
          setSeededData(null);
          setSubtype(next);
        }}
      />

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

      {/* Protective Legal & KSeF Tax Disclaimer */}
      <div className="no-print mx-auto max-w-[1440px] px-4 pb-8 sm:px-8">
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
    </div>
  );
}
