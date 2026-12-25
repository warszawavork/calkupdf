"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Download,
  Eye,
  MoreHorizontal,
  Printer,
  Save,
} from "lucide-react";
import { DocumentSaveStatus } from "@/lib/documentStudio";
import { SaveStatusIndicator } from "./SaveStatusIndicator";

export interface DocumentActionMenuItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

interface DocumentActionBarProps {
  lang?: "pl" | "en";
  totalLabel?: string;
  totalValue?: string;
  saveStatus: DocumentSaveStatus;
  savedJustNow?: boolean;
  onSave: () => void;
  onPreview?: () => void;
  onPrint: () => void;
  onDownloadPdf: () => void;
  exporting?: "pdf" | "jpg" | null;
  moreItems: DocumentActionMenuItem[];
  primaryLabel?: string;
  saveButtonTestId?: string;
  previewButtonTestId?: string;
}

/**
 * CalcuPDF Studio single-row desktop sticky action bar.
 * Prioritizes 1 dominant primary CTA (Pobierz PDF), 3 crisp controls (Zapisz, Podgląd, Drukuj),
 * and a collapsible "Więcej" menu so secondary actions never compete visually.
 */
export function DocumentActionBar({
  lang = "pl",
  totalLabel = "Razem brutto",
  totalValue,
  saveStatus,
  savedJustNow = false,
  onSave,
  onPreview,
  onPrint,
  onDownloadPdf,
  exporting = null,
  moreItems,
  primaryLabel = "Pobierz PDF",
  saveButtonTestId,
  previewButtonTestId,
}: DocumentActionBarProps) {
  const pl = lang === "pl";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="no-print hidden lg:block sticky bottom-3 z-30 mt-6 px-4 xl:px-6 pointer-events-none">
      <div className="pointer-events-auto mx-auto flex max-w-[1380px] items-center justify-between gap-4 rounded-2xl border border-[#20252B]/12 bg-white/95 px-4 py-2.5 shadow-[0_14px_34px_-16px_rgba(32,37,43,0.28)] backdrop-blur-md">
        {/* Left: Live Total + Honest Local Save Status */}
        <div className="flex items-center gap-4 min-w-0">
          {totalValue && (
            <div className="flex items-baseline gap-2 border-r border-[#20252B]/10 pr-4">
              <span className="text-[11px] font-semibold text-[#626C7A] whitespace-nowrap">
                {totalLabel}
              </span>
              <span className="text-base font-extrabold tracking-tight text-[#20252B] tabular-nums whitespace-nowrap">
                {totalValue}
              </span>
            </div>
          )}
          <SaveStatusIndicator status={saveStatus} lang={lang} />
        </div>

        {/* Right: Focused Actions (Save, Preview, Print, More, Primary PDF) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid={saveButtonTestId}
            onClick={onSave}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3.5 text-xs font-bold text-[#20252B] transition-colors duration-150 hover:border-[#E98636] hover:bg-[#FDF1E5] whitespace-nowrap cursor-pointer"
          >
            {savedJustNow ? (
              <Check className="h-3.5 w-3.5 text-[#1F4E4A] shrink-0" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5 text-[#A94D0E] shrink-0" aria-hidden="true" />
            )}
            <span>
              {savedJustNow ? (pl ? "Zapisano" : "Saved") : pl ? "Zapisz" : "Save"}
            </span>
          </button>

          {onPreview && (
            <button
              type="button"
              data-testid={previewButtonTestId}
              onClick={onPreview}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3.5 text-xs font-semibold text-[#20252B] transition-colors duration-150 hover:bg-[#F6F3EE] whitespace-nowrap cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-[#4E5866] shrink-0" aria-hidden="true" />
              <span>{pl ? "Podgląd" : "Preview"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onPrint}
            aria-label={pl ? "Drukuj dokument" : "Print document"}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3.5 text-xs font-semibold text-[#20252B] transition-colors duration-150 hover:bg-[#F6F3EE] whitespace-nowrap cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[#4E5866] shrink-0" aria-hidden="true" />
            <span>{pl ? "Drukuj" : "Print"}</span>
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label={pl ? "Więcej akcji dokumentu" : "More document actions"}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                menuOpen
                  ? "border-[#20252B] bg-[#EFEBE3] text-[#20252B]"
                  : "border-[#20252B]/14 bg-white text-[#20252B] hover:bg-[#F6F3EE]"
              }`}
            >
              <MoreHorizontal className="h-4 w-4 text-[#4E5866]" aria-hidden="true" />
              <span>{pl ? "Więcej" : "More"}</span>
              <ChevronDown
                className={`h-3 w-3 text-[#626C7A] transition-transform duration-150 ${
                  menuOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="studio-panel-reveal absolute right-0 bottom-full mb-2 w-64 overflow-hidden rounded-2xl border border-[#20252B]/12 bg-white p-1.5 shadow-[0_18px_40px_-14px_rgba(32,37,43,0.28)]"
              >
                {moreItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setMenuOpen(false);
                      item.onClick();
                    }}
                    className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[#F6F3EE] disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
                  >
                    <span className="mt-0.5 shrink-0 text-[#A94D0E]">{item.icon}</span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-[#20252B]">
                        {item.label}
                      </span>
                      {item.description && (
                        <span className="block text-[11px] text-[#626C7A]">
                          {item.description}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onDownloadPdf}
            disabled={exporting !== null}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#20252B] px-5 text-xs font-bold text-white shadow-[0_10px_22px_-10px_rgba(32,37,43,0.55)] transition-transform duration-150 ease-out hover:-translate-y-px hover:bg-[#2E353E] disabled:opacity-55 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#E98636] shrink-0" aria-hidden="true" />
            <span>
              {exporting === "pdf"
                ? pl
                  ? "Generuję PDF..."
                  : "Generating PDF..."
                : primaryLabel}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
