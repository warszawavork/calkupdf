"use client";

import React, { useEffect, useRef, useState } from "react";
import { OfferData, OfferStyle } from "@/types/offer";
import { OfferPreviewA4 } from "./OfferPreviewA4";
import {
  A4_SHEET_HEIGHT_PX,
  A4_SHEET_WIDTH_PX,
  computeVisualA4PageCount,
  formatPolishA4PageCount,
} from "@/lib/a4Pagination";

interface ScaledA4PreviewProps {
  data?: OfferData;
  style?: OfferStyle;
  children?: React.ReactNode;
  pageBreakMode?: "auto" | "single";
  onPageBreakModeChange?: (mode: "auto" | "single") => void;
}

const A4_WIDTH = A4_SHEET_WIDTH_PX;
const A4_HEIGHT = A4_SHEET_HEIGHT_PX;

/**
 * Responsive A4 preview wrapper.
 * Automatically scales 794px-wide single or multi-page (2, 3, 4+ sheets) A4 documents
 * to fit any container width (mobile phones, split desktop panels, etc.) without clipping
 * overflow pages or creating horizontal scrollbars.
 *
 * When a document exceeds 1 A4 page (1123px) without explicit [data-a4-page="true"] sheets,
 * renders clear visual A4 page-break dividers at every 1123px boundary so the user sees
 * exact pagination live next to the form.
 */
export function ScaledA4Preview({
  data,
  style,
  children,
  pageBreakMode,
  onPageBreakModeChange,
}: ScaledA4PreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.65);
  const [contentHeight, setContentHeight] = useState(A4_HEIGHT);
  const [nativeSheetsCount, setNativeSheetsCount] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    const inner = innerRef.current;
    if (!el || !inner) return;

    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const availableWidth = el.clientWidth;
      if (availableWidth > 0) {
        const next = Math.round(Math.min(1, availableWidth / A4_WIDTH) * 1000) / 1000;
        setScale((prev) => (Math.abs(prev - next) >= 0.002 ? next : prev));
      }
      const nextH = Math.max(A4_HEIGHT, inner.scrollHeight || inner.offsetHeight || A4_HEIGHT);
      setContentHeight((prev) => (Math.abs(prev - nextH) >= 2 ? nextH : prev));
      const sheetsCount = inner.querySelectorAll('[data-a4-page="true"]').length;
      setNativeSheetsCount((prev) => (prev !== sheetsCount ? sheetsCount : prev));
    };

    const scheduleMeasure = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measure);
    };

    measure();
    const resizeObserver = new ResizeObserver(scheduleMeasure);
    resizeObserver.observe(el);
    resizeObserver.observe(inner);

    const mutationObserver = new MutationObserver(scheduleMeasure);
    mutationObserver.observe(inner, { childList: true, subtree: true });

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const [zoom, setZoom] = useState(1);
  const [activePage, setActivePage] = useState(1);

  const effectiveScale = scale * zoom;
  const hasNativeMultiSheets = nativeSheetsCount > 1;
  const totalPages = computeVisualA4PageCount(contentHeight, nativeSheetsCount, A4_HEIGHT);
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
    const targetTop = Math.max(0, window.scrollY + rect.top + (pageNum - 1) * A4_HEIGHT * effectiveScale - 84);
    window.scrollTo({ top: targetTop, behavior: "smooth" });
  };

  const effectiveMode = pageBreakMode ?? style?.pageBreakMode ?? "single";

  return (
    <div ref={containerRef} className="w-full">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {onPageBreakModeChange && (
            <div
              className="inline-flex items-center rounded-full border border-[#20252B]/12 bg-[#FAF8F4] p-0.5"
              role="group"
              aria-label="Tryb podziału stron A4"
            >
              <button
                type="button"
                onClick={() => onPageBreakModeChange("single")}
                title="Mieści na 1 stronie A4 - jeśli braknie miejsca, automatycznie tworzy 2. stronę"
                className={`inline-flex min-h-[28px] items-center rounded-full px-3 py-0.5 text-[11px] font-extrabold transition-all cursor-pointer ${
                  effectiveMode === "single"
                    ? "bg-white text-[#20252B] shadow-2xs ring-1 ring-[#20252B]/10"
                    : "text-[#5B6472] hover:text-[#20252B]"
                }`}
              >
                1 strona A4
              </button>
              <button
                type="button"
                onClick={() => onPageBreakModeChange("auto")}
                title="Swobodny podział wielostronicowy A4 (2, 3, 4+ strony)"
                className={`inline-flex min-h-[28px] items-center rounded-full px-3 py-0.5 text-[11px] font-extrabold transition-all cursor-pointer ${
                  effectiveMode === "auto"
                    ? "bg-[#FDF3E8] text-[#9A4B11] ring-1 ring-[#E98636]/45"
                    : "text-[#5B6472] hover:text-[#20252B]"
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
              {totalPages <= 6 ? (
                <div className="inline-flex flex-wrap items-center gap-1" role="navigation" aria-label="Przeskocz do strony A4">
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => jumpToPage(pageNum)}
                      className={`inline-flex min-h-[28px] items-center justify-center rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold transition-all cursor-pointer ${
                        activePage === pageNum
                          ? "border-[#E98636]/50 bg-[#FDF3E8] text-[#9A4B11]"
                          : "border-[#20252B]/12 bg-white text-[#4E5866] hover:border-[#E98636]/60 hover:text-[#20252B]"
                      }`}
                    >
                      Str. {pageNum}
                    </button>
                  ))}
                </div>
              ) : (
                <div
                  className="inline-flex items-center gap-1 rounded-full border border-[#20252B]/12 bg-white px-1 py-0.5"
                  role="navigation"
                  aria-label="Przeskocz do strony A4"
                >
                  <button
                    type="button"
                    disabled={activePage <= 1}
                    onClick={() => jumpToPage(Math.max(1, activePage - 1))}
                    aria-label="Poprzednia strona A4"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-black text-[#20252B] hover:bg-[#FAF8F4] disabled:opacity-35 cursor-pointer"
                  >
                    &lt;
                  </button>
                  <select
                    aria-label="Wybierz numer strony A4"
                    value={activePage}
                    onChange={(e) => jumpToPage(Number(e.target.value) || 1)}
                    className="bg-transparent px-1 text-[11px] font-extrabold text-[#20252B] focus:outline-none cursor-pointer tabular-nums"
                  >
                    {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                      <option key={pageNum} value={pageNum}>
                        Str. {pageNum} / {totalPages}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={activePage >= totalPages}
                    onClick={() => jumpToPage(Math.min(totalPages, activePage + 1))}
                    aria-label="Następna strona A4"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-black text-[#20252B] hover:bg-[#FAF8F4] disabled:opacity-35 cursor-pointer"
                  >
                    &gt;
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, Math.round((z - 0.2) * 10) / 10))}
            aria-label="Pomniejsz podgląd A4"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#20252B]/14 bg-white px-2.5 text-sm font-bold text-[#20252B] transition-colors hover:bg-[#FAF8F4] cursor-pointer"
          >
            -
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Resetuj powiększenie do 100%"
            className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#20252B]/14 bg-white px-3 text-xs font-bold text-[#4E5866] tabular-nums hover:bg-[#FAF8F4] cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.2) * 10) / 10))}
            aria-label="Powiększ podgląd A4"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#20252B]/14 bg-white px-2.5 text-sm font-bold text-[#20252B] transition-colors hover:bg-[#FAF8F4] cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      <div className={`w-full ${zoom > 1 ? "overflow-x-auto" : "overflow-x-hidden"}`}>
        <div
          data-a4-paper="true"
          data-a4-page-count={totalPages}
          className={
            hasNativeMultiSheets
              ? "mx-auto bg-transparent text-slate-900"
              : "mx-auto bg-white text-slate-900 ring-1 ring-[#20252B]/12 shadow-[0_2px_6px_rgba(32,37,43,0.06),0_18px_38px_-20px_rgba(32,37,43,0.28)]"
          }
          style={{
            width: `${Math.round(A4_WIDTH * effectiveScale)}px`,
            height: `${Math.ceil(contentHeight * effectiveScale)}px`,
            overflow: "hidden",
          }}
        >
          <div
            ref={innerRef}
            className="relative"
            style={{
              width: `${A4_WIDTH}px`,
              transform: `scale(${effectiveScale})`,
              transformOrigin: "top left",
            }}
          >
            {children ? children : data && style ? <OfferPreviewA4 data={data} style={style} /> : null}

            {showVirtualPageBreaks &&
              virtualBreakIndices.map((pageIdx) => (
                <div
                  key={pageIdx}
                  data-html2canvas-ignore="true"
                  data-a4-visual-break="true"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 right-0 z-30 flex items-center justify-center"
                  style={{ top: `${pageIdx * A4_HEIGHT - 14}px`, height: "28px" }}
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
    </div>
  );
}
