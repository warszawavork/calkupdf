"use client";

import React, { useState } from "react";
import { X, ArrowRight, Sparkles } from "lucide-react";
import { ActiveSection } from "./Navbar";
import { Lang } from "@/lib/i18n";

interface FoxHelperWidgetProps {
  lang: Lang;
  onNavigate: (section: ActiveSection) => void;
}

/**
 * 100% local, zero-API-cost interactive 3D Fox Helper widget.
 * Guides new visitors straight to the right A4 PDF/JPG tool in 1 click.
 */
export function FoxHelperWidget({ lang, onNavigate }: FoxHelperWidgetProps) {
  const [open, setOpen] = useState(false);

  const paths: {
    label: string;
    sub: string;
    target: ActiveSection;
  }[] =
    lang === "pl"
      ? [
          {
            label: "Wyślę ofertę / wycenę klientowi",
            sub: "Generator Ofert A4 (logo, znak wodny, pieczątka)",
            target: "offers-choice",
          },
          {
            label: "Wystawię fakturę VAT, rachunek lub CMR",
            sub: "Faktura Art. 106e, Proforma, Receipt, PO, CMR",
            target: "invoices-hub",
          },
          {
            label: "Planuję remont lub budowę domu",
            sub: "Kalkulator Płytek 3D, Budowy Domu, Farby, Paneli",
            target: "calc-house",
          },
          {
            label: "Policzę marżę, VAT lub spalanie auta",
            sub: "Kalkulator Marży/VAT + Dziennik Tankowań EV",
            target: "calc-fuel",
          },
        ]
      : [
          {
            label: "Send a client quote / estimate",
            sub: "A4 Quote Generator (logo, watermark, stamp)",
            target: "offers-choice",
          },
          {
            label: "Create a VAT Invoice, Receipt or CMR",
            sub: "Invoice, Proforma, Receipt, PO, Packing Slip",
            target: "invoices-hub",
          },
          {
            label: "Plan a renovation or house build",
            sub: "3D Tile Calculator, House Build, Paint, Flooring",
            target: "calc-house",
          },
          {
            label: "Calculate margin, VAT or car fuel/EV",
            sub: "Margin/VAT + Monthly Fuel/EV Log PDF",
            target: "calc-fuel",
          },
        ];

  const handlePick = (target: ActiveSection) => {
    setOpen(false);
    onNavigate(target);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 print:hidden">
      {open && (
        <div className="mb-3 w-[320px] sm:w-[350px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl ring-1 ring-slate-900/5 animate-fade-in">
          <div className="flex items-center justify-between bg-gradient-to-r from-slate-950 to-slate-800 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 overflow-hidden rounded-xl border border-amber-400/50 bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-logo-3d.jpg?v=3"
                  alt="Pomocnik Lisek CalcuPDF"
                  width={36}
                  height={36}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1 text-xs font-bold text-white">
                  <Sparkles className="h-3 w-3 text-amber-400" />
                  {lang === "pl" ? "Pomocnik CalcuPDF" : "CalcuPDF Assistant"}
                </div>
                <div className="text-[10px] text-slate-300">
                  {lang === "pl"
                    ? "W czym Ci dzisiaj pomóc?"
                    : "How can I help you today?"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Zamknij pomocnika"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-3 space-y-2">
            {paths.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handlePick(item.target)}
                className="group flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 text-left transition-all hover:border-amber-500 hover:bg-amber-50/50"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900 group-hover:text-amber-800">
                    {item.label}
                  </div>
                  <div className="text-[10.5px] text-slate-500">{item.sub}</div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-600" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Floating 3D Fox Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="group flex items-center gap-2.5 rounded-full border border-amber-300/80 bg-slate-950 pl-1.5 pr-4 py-1.5 text-white shadow-xl ring-2 ring-amber-500/20 transition-all hover:scale-105 hover:bg-slate-900"
        aria-label="Otwórz Pomocnika Liska CalcuPDF"
      >
        <div className="h-9 w-9 overflow-hidden rounded-full border border-amber-400/60 bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/fox-logo-3d.jpg?v=3"
            alt="Lisek 3D"
            width={36}
            height={36}
            className="h-full w-full object-cover"
          />
        </div>
        <span className="text-xs font-bold tracking-tight">
          {lang === "pl" ? "Pomocnik" : "Helper"}
        </span>
      </button>
    </div>
  );
}
