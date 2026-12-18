"use client";

import React, { useEffect, useRef, useState } from "react";
import { OfferData, OfferStyle } from "@/types/offer";
import { OfferPreviewA4 } from "./OfferPreviewA4";

interface ScaledA4PreviewProps {
  data: OfferData;
  style: OfferStyle;
}

const A4_WIDTH = 794;
const A4_HEIGHT = 1123;

/**
 * Responsive A4 preview wrapper.
 * Automatically scales the 794x1123 A4 sheet to fit any container width
 * (mobile phones, split desktop panels, etc.) without horizontal scrollbars.
 */
export function ScaledA4Preview({ data, style }: ScaledA4PreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.65);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const availableWidth = el.clientWidth;
      if (availableWidth > 0) {
        setScale(Math.min(1, availableWidth / A4_WIDTH));
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="w-full overflow-hidden">
      <div
        className="mx-auto shadow-xl ring-1 ring-slate-900/10 bg-white"
        style={{
          width: `${Math.round(A4_WIDTH * scale)}px`,
          height: `${Math.round(A4_HEIGHT * scale)}px`,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${A4_WIDTH}px`,
            height: `${A4_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <OfferPreviewA4 data={data} style={style} />
        </div>
      </div>
    </div>
  );
}
