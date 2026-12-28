"use client";

import React, { useEffect, useRef, useState } from "react";

interface ScaledA4CanvasProps {
  /** Native pixel width of the A4 sheet (defaults to 794px) */
  sheetWidth?: number;
  children: React.ReactNode;
}

/**
 * Automatically scales a 794px-wide A4 offer sheet to fit any sticky sidebar
 * or modal container cleanly with zero horizontal overflow and accurate height.
 */
export function ScaledA4Canvas({ sheetWidth = 794, children }: ScaledA4CanvasProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<number>(0.58);
  const [innerHeight, setInnerHeight] = useState<number>(1123);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const recalc = () => {
      const availWidth = outer.clientWidth;
      if (availWidth > 0) {
        setScale(Math.min(1, availWidth / sheetWidth));
      }
      const h = inner.scrollHeight || inner.offsetHeight;
      if (h > 0) {
        setInnerHeight(h);
      }
    };

    recalc();

    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => recalc());
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [sheetWidth]);

  return (
    <div
      ref={outerRef}
      className="relative w-full overflow-hidden"
      style={{ height: `${Math.ceil(innerHeight * scale)}px` }}
    >
      <div
        ref={innerRef}
        style={{
          width: `${sheetWidth}px`,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}
