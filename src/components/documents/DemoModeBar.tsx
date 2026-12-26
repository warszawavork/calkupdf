"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eraser,
  Eye,
  FileCheck2,
  FilePlus2,
  Sparkles,
  X,
} from "lucide-react";
import {
  focusValidationField,
  GeneratorValidationResult,
  ValidationIssue,
} from "@/lib/demoMode";

interface DemoModeBarProps {
  isDemoMode: boolean;
  onLoadDemo: () => void;
  onStartOwnDocument: () => void;
  onClearExample: () => void;
  validation?: GeneratorValidationResult | null;
  showValidationErrors?: boolean;
  onJumpToIssue?: (issue: ValidationIssue) => void;
  documentLabel?: string;
}

/**
 * Unified CalcuPDF Studio DEMO & Validation Bar mounted across all document generators.
 * - Lets visitors test any generator with 1-click realistic DEMO data.
 * - Clearly flags DEMO mode so sample data can never be confused with a real document.
 * - Shows real required-field completion & clickable missing-field validation hints.
 */
export function DemoModeBar({
  isDemoMode,
  onLoadDemo,
  onStartOwnDocument,
  onClearExample,
  validation,
  showValidationErrors = false,
  onJumpToIssue,
  documentLabel = "dokumentu",
}: DemoModeBarProps) {
  const handleIssueClick = (issue: ValidationIssue) => {
    onJumpToIssue?.(issue);
    focusValidationField(issue.fieldId);
  };

  return (
    <div className="space-y-2.5 print:hidden">
      {isDemoMode ? (
        <div
          role="status"
          className="rounded-2xl border-2 border-[#E98636] bg-gradient-to-r from-[#FFF7ED] via-[#FFFBF5] to-white p-3.5 sm:px-5 sm:py-4 shadow-[0_10px_28px_-20px_rgba(233,134,54,0.45)]"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E98636] text-white">
                <Eye className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-md bg-[#20252B] px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#E98636]">
                    TRYB DEMONSTRACYJNY
                  </span>
                  <span className="text-xs font-bold text-[#A94D0E]">
                    Przykładowe dane - nie do oficjalnego użycia
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                  Oglądasz gotowy przykład {documentLabel} z fikcyjnymi danymi, aby przetestować edytor i podgląd A4. Przed pobraniem dokumentu dla klienta rozpocznij własny dokument.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onStartOwnDocument}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#323A44] transition-colors cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                <span>Rozpocznij własny dokument</span>
              </button>
              <button
                type="button"
                onClick={onClearExample}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-white px-3 py-2 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] hover:text-[#A94D0E] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Wyczyść przykład</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#20252B]/10 bg-white px-3.5 py-2.5 sm:px-4 shadow-[0_1px_2px_rgba(32,37,43,0.03)]">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#4E5866] min-w-0">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#20252B]">
              <FileCheck2 className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
              <span>Tryb własnego dokumentu</span>
            </span>
            {validation && (
              <>
                <span aria-hidden="true" className="text-[#20252B]/25">·</span>
                <span className="tabular-nums font-semibold">
                  Wymagane pola: {validation.completedRequired}/{validation.totalRequired} ({validation.progressPercent}%)
                </span>
                {validation.isValid && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCE8E6] px-2 py-0.5 text-[11px] font-bold text-[#1F4E4A]">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Gotowy do eksportu
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#E98636]/55 bg-[#FDF5EC] px-3 py-1.5 text-xs font-bold text-[#A94D0E] hover:bg-[#FAE9D5] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Zobacz przykład DEMO</span>
            </button>
            <button
              type="button"
              onClick={onClearExample}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-semibold text-[#4E5866] hover:border-[#20252B]/30 hover:text-[#20252B] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Wyczyść pola</span>
            </button>
          </div>
        </div>
      )}

      {/* Plain-Polish Field Validation Summary */}
      {validation && !validation.isValid && !isDemoMode && (
        <div
          role={showValidationErrors ? "alert" : "status"}
          className={`rounded-2xl border px-3.5 py-2.5 sm:px-4 text-xs ${
            showValidationErrors
              ? "border-[#9A2C22]/35 bg-[#FBEAE8] text-[#7A2018]"
              : "border-[#20252B]/10 bg-[#FAF8F4] text-[#4E5866]"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <AlertTriangle
                className={`h-3.5 w-3.5 shrink-0 ${
                  showValidationErrors ? "text-[#9A2C22]" : "text-[#A94D0E]"
                }`}
                aria-hidden="true"
              />
              <span>
                {showValidationErrors
                  ? "Uzupełnij brakujące pola przed pobraniem:"
                  : "Do uzupełnienia w formularzu:"}
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {validation.issues.map((issue) => (
                <button
                  key={issue.fieldId}
                  type="button"
                  onClick={() => handleIssueClick(issue)}
                  className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    showValidationErrors
                      ? "border-[#9A2C22]/30 bg-white text-[#9A2C22] hover:bg-[#FDF2F2]"
                      : "border-[#20252B]/14 bg-white text-[#20252B] hover:border-[#E98636] hover:text-[#A94D0E]"
                  }`}
                >
                  {issue.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Unmistakable top ribbon placed inside the A4 preview paper when DEMO mode is active,
 * guaranteeing a DEMO preview or file is never confused with a real business document.
 */
export function DemoPreviewRibbon() {
  return (
    <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-[#E98636] bg-[#FFF7ED] px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
      <span>PODGLĄD DEMONSTRACYJNY - DANE PRZYKŁADOWE</span>
      <span>CALCUPDF DEMO</span>
    </div>
  );
}

interface DemoExportGuardModalProps {
  open: boolean;
  actionLabel: string;
  onClose: () => void;
  onStartOwnDocument: () => void;
  onConfirmDemoExport: () => void;
}

/**
 * Safety modal intercepting accidental PDF/JPG/Print exports of DEMO documents.
 * Requires the user to either switch to their own clean document or explicitly
 * confirm that they intend to download a sample DEMO preview.
 */
export function DemoExportGuardModal({
  open,
  actionLabel,
  onClose,
  onStartOwnDocument,
  onConfirmDemoExport,
}: DemoExportGuardModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-export-guard-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-3xl border border-[#20252B]/15 bg-white p-5 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF7ED] border border-[#E98636]/40 text-[#A94D0E]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                Ochrona przed pomyłką · Tryb DEMO
              </p>
              <h2
                id="demo-export-guard-title"
                className="text-base font-extrabold text-[#20252B]"
              >
                Dokument zawiera dane demonstracyjne
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij okno"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#4E5866] hover:bg-[#FAF8F4] hover:text-[#20252B] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3.5 text-sm text-[#4E5866] leading-relaxed">
          Ten podgląd ma wpisane fikcyjne dane przykładowe (np. dane firmy, klienta lub pozycje DEMO). Aby uniknąć wysłania klientowi próbnego pliku, przejdź najpierw do własnego dokumentu.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartOwnDocument();
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#323A44] transition-colors cursor-pointer"
          >
            <FilePlus2 className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
            <span>Rozpocznij własny dokument (Zalecane)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onConfirmDemoExport();
            }}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#E98636]/50 bg-[#FDF5EC] px-4 py-2 text-xs font-bold text-[#A94D0E] hover:bg-[#FAE9D5] transition-colors cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Rozumiem - pobierz plik jako przykład DEMO ({actionLabel})</span>
          </button>
        </div>
      </div>
    </div>
  );
}
