"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { X, Move, Check, RotateCw } from "lucide-react";
import { OfferData, OfferStyle } from "@/types/offer";
import { ScaledA4Preview } from "./ScaledA4Preview";

interface WatermarkConstructorModalProps {
  open: boolean;
  data?: OfferData;
  style: OfferStyle;
  sheet?: React.ReactNode;
  onChange: (next: OfferStyle) => void;
  onClose: () => void;
}

/**
 * Interactive visual A4 Watermark Constructor.
 * Users click or drag directly on their live A4 document to place their
 * watermark/logo anywhere, adjust size, opacity, and rotation in real time.
 */
export function WatermarkConstructorModal({
  open,
  data,
  style,
  sheet,
  onChange,
  onClose,
}: WatermarkConstructorModalProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const uid = useId();
  const titleId = `${uid}-title`;
  const scaleId = `${uid}-scale`;
  const opacityId = `${uid}-opacity`;
  const rotateId = `${uid}-rotate`;

  useEffect(() => {
    if (!open) return;
    lastFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    const timer = window.setTimeout(() => closeBtnRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      if (lastFocusedRef.current && document.contains(lastFocusedRef.current)) {
        lastFocusedRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const updatePositionFromPointer = (
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    const el = sheetRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.round(
      Math.min(92, Math.max(8, ((e.clientX - rect.left) / rect.width) * 100))
    );
    const y = Math.round(
      Math.min(92, Math.max(8, ((e.clientY - rect.top) / rect.height) * 100))
    );
    onChange({
      ...style,
      showWatermark: true,
      watermarkPosition: "custom",
      watermarkX: x,
      watermarkY: y,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/68 p-3 sm:p-6 backdrop-blur-sm animate-fade-in motion-reduce:animate-none"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[#D8D1C6] bg-[#FAF8F4] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-[#E5E0D8] bg-[#20252B] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E98636] text-[#20252B]">
              <Move className="h-4 w-4" />
            </div>
            <div>
              <h2 id={titleId} className="text-sm font-extrabold tracking-tight">
                Konstruktor Znaku Wodnego na Twoim Dokumencie A4
              </h2>
              <p className="text-[11px] text-[#D2D6DC]">
                Kliknij lub przeciągnij palcem/myszką w dowolne miejsce na kartce A4, aby ustawić znak wodny.
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#D2D6DC] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Zamknij konstruktor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body: Left Interactive A4 Sheet + Right Controls */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Interactive A4 Canvas */}
          <div className="flex items-center justify-center bg-[#F1EDE4] p-4 sm:p-6 lg:col-span-7">
            <div
              ref={sheetRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(true);
                updatePositionFromPointer(e);
              }}
              onPointerMove={(e) => {
                if (dragging) updatePositionFromPointer(e);
              }}
              onPointerUp={() => setDragging(false)}
              onPointerCancel={() => setDragging(false)}
              className="relative w-full max-w-[460px] cursor-crosshair select-none touch-none rounded-lg shadow-xl ring-2 ring-[#E98636]/70"
              title="Kliknij lub przeciągnij, aby przesunąć znak wodny"
            >
              {sheet ? (
                <ScaledA4Preview>{sheet}</ScaledA4Preview>
              ) : (
                <ScaledA4Preview data={data} style={style} />
              )}
              <div className="pointer-events-none absolute left-2.5 top-2.5 rounded-lg bg-[#20252B]/88 px-2.5 py-1 text-[10.5px] font-bold text-[#F5D6B8] backdrop-blur-xs">
                Kliknij lub przeciągnij po kartce A4
              </div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-col justify-between border-t border-[#E5E0D8] bg-white p-5 lg:col-span-5 lg:border-l lg:border-t-0">
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#5A626C]">
                  Szybkie ustawienie pozycji
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "right", label: "Prawy bok", x: 78, y: 50, rot: 0 },
                      { id: "left", label: "Lewy bok", x: 22, y: 50, rot: 0 },
                      { id: "center", label: "Na środku", x: 50, y: 50, rot: -24 },
                      { id: "bottom-right", label: "Prawy dół", x: 78, y: 80, rot: 0 },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={style.watermarkPosition === p.id}
                      onClick={() =>
                        onChange({
                          ...style,
                          showWatermark: true,
                          watermarkPosition: p.id,
                          watermarkX: p.x,
                          watermarkY: p.y,
                          watermarkRotate: p.rot,
                        })
                      }
                      className={`min-h-[38px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                        style.watermarkPosition === p.id
                          ? "border-[#20252B] bg-[#20252B] text-white"
                          : "border-[#D8D1C6] bg-[#FAF8F4] text-[#20252B] hover:border-[#20252B]/40 hover:bg-[#F3EFE8]"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-[#4A525C]">
                  <label htmlFor={scaleId}>Rozmiar znaku</label>
                  <span className="tabular-nums font-bold text-[#20252B]">
                    {Math.round((style.watermarkScale || 1) * 100)}%
                  </span>
                </div>
                <input
                  id={scaleId}
                  type="range"
                  min={0.4}
                  max={10}
                  step={0.1}
                  value={style.watermarkScale || 1}
                  onChange={(e) =>
                    onChange({
                      ...style,
                      watermarkScale: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-[#A94D0E]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-[#4A525C]">
                  <label htmlFor={opacityId}>Widoczność (przezroczystość)</label>
                  <span className="tabular-nums font-bold text-[#20252B]">
                    {Math.round(style.watermarkOpacity * 100)}%
                  </span>
                </div>
                <input
                  id={opacityId}
                  type="range"
                  min={0.04}
                  max={0.35}
                  step={0.01}
                  value={style.watermarkOpacity}
                  onChange={(e) =>
                    onChange({
                      ...style,
                      watermarkOpacity: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-[#A94D0E]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-[#4A525C]">
                  <label htmlFor={rotateId} className="inline-flex items-center gap-1">
                    <RotateCw className="h-3.5 w-3.5" />
                    Obrót (kąt)
                  </label>
                  <span className="tabular-nums font-bold text-[#20252B]">
                    {style.watermarkRotate ?? 0}°
                  </span>
                </div>
                <input
                  id={rotateId}
                  type="range"
                  min={-90}
                  max={90}
                  step={3}
                  value={style.watermarkRotate ?? 0}
                  onChange={(e) =>
                    onChange({
                      ...style,
                      watermarkPosition: "custom",
                      watermarkX: style.watermarkX ?? 75,
                      watermarkY: style.watermarkY ?? 50,
                      watermarkRotate: parseInt(e.target.value, 10),
                    })
                  }
                  className="w-full accent-[#A94D0E]"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#E98636] px-4 py-3 text-sm font-bold text-[#20252B] shadow-xs transition-colors hover:bg-[#DC7524] cursor-pointer"
            >
              <Check className="h-4 w-4" />
              Zatwierdź pozycję na dokumencie A4
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
