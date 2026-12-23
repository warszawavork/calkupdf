"use client";

import React, { useEffect, useRef, useState } from "react";
import { OfferData, OfferStyle } from "@/types/offer";
import { OfferPreviewA4 } from "./OfferPreviewA4";

interface ScaledA4PreviewProps {
  data?: OfferData;
  style?: OfferStyle;
  children?: React.ReactNode;
}

const A4_WIDTH = 794;
const A4_HEIGHT = 1123;

/**
 * Responsive A4 preview wrapper.
 * Automatically scales the 794x1123 A4 sheet to fit any container width
 * (mobile phones, split desktop panels, etc.) without horizontal scrollbars.
 */
export function ScaledA4Preview({ data, style, children }: ScaledA4PreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.65);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const availableWidth = el.clientWidth;
      if (availableWidth > 0) {
        const next = Math.round(Math.min(1, availableWidth / A4_WIDTH) * 1000) / 1000;
        setScale((prev) => (Math.abs(prev - next) >= 0.002 ? next : prev));
      }
    };

    const scheduleMeasure = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measure);
    };

    measure();
    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const [zoom, setZoom] = useState(1);

  const effectiveScale = scale * zoom;

  return (
    <div ref={containerRef} className="w-full">
      <div className="mb-2 flex items-center justify-end gap-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.8, Math.round((z - 0.2) * 10) / 10))}
          aria-label="Pomniejsz podgląd A4"
          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#20252B]/14 bg-white px-2.5 text-sm font-bold text-[#20252B] transition-colors hover:bg-[#FAF8F4] cursor-pointer"
        >
          −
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
      <div className="w-full overflow-x-auto">
        <div
          data-a4-paper="true"
          className="mx-auto bg-white text-slate-900 ring-1 ring-[#20252B]/12 shadow-[0_2px_6px_rgba(32,37,43,0.06),0_18px_38px_-20px_rgba(32,37,43,0.28)]"
          style={{
            width: `${Math.round(A4_WIDTH * effectiveScale)}px`,
            height: `${Math.round(A4_HEIGHT * effectiveScale)}px`,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${A4_WIDTH}px`,
              height: `${A4_HEIGHT}px`,
              transform: `scale(${effectiveScale})`,
              transformOrigin: "top left",
            }}
          >
            {children ? children : data && style ? <OfferPreviewA4 data={data} style={style} /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
