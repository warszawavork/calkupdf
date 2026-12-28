"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  A4_SHEET_HEIGHT_PX,
  A4_SHEET_WIDTH_PX,
  computeVisualA4PageCount,
  formatPolishA4PageCount,
} from "@/lib/a4Pagination";

interface ScaledA4CanvasProps {
  /** Native pixel width of the A4 sheet (defaults to 794px) */
  sheetWidth?: number;
  children: React.ReactNode;
  pageBreakMode?: "auto" | "single";
  onPageBreakModeChange?: (mode: "auto" | "single") => void;
}

/**
 * Automatically scales a 794px-wide single or multi-page A4 offer sheet to fit any sticky
 * sidebar or modal container cleanly with zero horizontal overflow, accurate height,
 * and automatic A4 page-break visualization when content exceeds 1 A4 page (1123px).
 */
export function ScaledA4Canvas({
  sheetWidth = A4_SHEET_WIDTH_PX,
  children,
  pageBreakMode,
  onPageBreakModeChange,
}: ScaledA4CanvasProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<number>(0.58);
  const [innerHeight, setInnerHeight] = useState<number>(A4_SHEET_HEIGHT_PX);
  const [nativeSheetsCount, setNativeSheetsCount] = useState<number>(0);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    let rafId = 0;
    const recalc = () => {
      rafId = 0;
      const availWidth = outer.clientWidth;
      if (availWidth > 0) {
        const nextScale = Math.round(Math.min(1, availWidth / sheetWidth) * 1000) / 1000;
        setScale((prev) => (Math.abs(prev - nextScale) >= 0.002 ? nextScale : prev));
      }
      const h = Math.max(A4_SHEET_HEIGHT_PX, inner.scrollHeight || inner.offsetHeight || A4_SHEET_HEIGHT_PX);
      setInnerHeight((prev) => (Math.abs(prev - h) >= 2 ? h : prev));
      const sheets = inner.querySelectorAll('[data-a4-page="true"]').length;
      setNativeSheetsCount((prev) => (prev !== sheets ? sheets : prev));
    };

    const scheduleRecalc = () => {
      if (!rafId) rafId = window.requestAnimationFrame(recalc);
    };

    recalc();

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleRecalc) : null;
    if (ro) {
      ro.observe(outer);
      ro.observe(inner);
    }

    const mo = typeof MutationObserver !== "undefined" ? new MutationObserver(scheduleRecalc) : null;
    if (mo) {
      mo.observe(inner, { childList: true, subtree: true });
    }

    return () => {
      ro?.disconnect();
      mo?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [sheetWidth]);

  const [activePage, setActivePage] = useState(1);
  const hasNativeMultiSheets = nativeSheetsCount > 1;
  const totalPages = computeVisualA4PageCount(innerHeight, nativeSheetsCount, A4_SHEET_HEIGHT_PX);
  const showVirtualPageBreaks = !hasNativeMultiSheets && totalPages > 1;
  const virtualBreakIndices = showVirtualPageBreaks
    ? Array.from({ length: totalPages - 1 }, (_, idx) => idx + 1)
    : [];

  const jumpToPage = (pageNum: number) => {
    setActivePage(pageNum);
    const inner = innerRef.current;
    if (!inner) return;
    const sheets = inner.querySelectorAll<HTMLElement>('[data-a4-page="true"]');
    if (sheets.length >= pageNum && sheets[pageNum - 1]) {
      sheets[pageNum - 1].scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const rect = inner.getBoundingClientRect();
    const targetTop = Math.max(0, window.scrollY + rect.top + (pageNum - 1) * A4_SHEET_HEIGHT_PX * scale - 84);
    window.scrollTo({ top: targetTop, behavior: "smooth" });
  };

  const effectiveMode = pageBreakMode ?? "single";

  return (
    <div className="w-full">
      {(onPageBreakModeChange || totalPages > 1) && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {onPageBreakModeChange && (
              <div
                className="inline-flex items-center rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] p-0.5"
                role="group"
                aria-label="Tryb podziału stron A4"
              >
                <button
                  type="button"
                  onClick={() => onPageBreakModeChange("single")}
                  title="Mieści na 1 stronie A4 - jeśli braknie miejsca, automatycznie tworzy 2. stronę"
                  className={`inline-flex min-h-[28px] items-center rounded-lg px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    effectiveMode === "single"
                      ? "bg-[#20252B] text-white shadow-xs"
                      : "text-[#4E5866] hover:text-[#20252B]"
                  }`}
                >
                  1 strona A4
                </button>
                <button
                  type="button"
                  onClick={() => onPageBreakModeChange("auto")}
                  title="Swobodny podział wielostronicowy A4 (2, 3, 4+ strony)"
                  className={`inline-flex min-h-[28px] items-center rounded-lg px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    effectiveMode === "auto"
                      ? "bg-[#E98636] text-white shadow-xs"
                      : "text-[#4E5866] hover:text-[#20252B]"
                  }`}
                >
                  2+ strony A4
                </button>
              </div>
            )}

            {totalPages > 1 && (
              <>
                <div
                  data-a4-page-badge="true"
                  className="inline-flex items-center gap-2 rounded-full border border-[#E98636]/35 bg-[#FDF6EE] px-3 py-1 text-[11px] font-bold text-[#9A4B11]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E98636]" />
                  <span>{formatPolishA4PageCount(totalPages)}</span>
                </div>
                <div className="inline-flex flex-wrap items-center gap-1" role="navigation" aria-label="Przeskocz do strony A4">
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => jumpToPage(pageNum)}
                      className={`inline-flex min-h-[28px] items-center justify-center rounded-lg border px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                        activePage === pageNum
                          ? "border-[#20252B] bg-[#20252B] text-white"
                          : "border-[#20252B]/15 bg-white text-[#4E5866] hover:border-[#E98636]/60 hover:text-[#20252B]"
                      }`}
                    >
                      Str. {pageNum}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div
        ref={outerRef}
        data-a4-page-count={totalPages}
        className="relative w-full overflow-hidden"
        style={{ height: `${Math.ceil(innerHeight * scale)}px` }}
      >
        <div
          ref={innerRef}
          className="relative"
          style={{
            width: `${sheetWidth}px`,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          {children}

          {showVirtualPageBreaks &&
            virtualBreakIndices.map((pageIdx) => (
              <div
                key={pageIdx}
                data-html2canvas-ignore="true"
                data-a4-visual-break="true"
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 z-30 flex items-center justify-center"
                style={{ top: `${pageIdx * A4_SHEET_HEIGHT_PX - 14}px`, height: "28px" }}
              >
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[14px] bg-[#EFECE6] border-y border-dashed border-[#E98636]/70 shadow-[inset_0_3px_6px_rgba(32,37,43,0.12)]" />
                <span className="relative z-10 rounded-full border border-[#E98636]/50 bg-[#20252B] px-3.5 py-0.5 text-[11px] font-bold tracking-wide text-white shadow-sm">
                  Strona {pageIdx} / Strona {pageIdx + 1} z {totalPages} (A4)
                </span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
