"use client";

import React, { useEffect, useRef, useState } from "react";
import { Eraser, Undo2, PenTool } from "lucide-react";

interface SignaturePadProps {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
}

type Point = { x: number; y: number; t: number };
type Stroke = { color: string; points: Point[] };

const INK_COLORS = [
  { id: "navy", label: "Granatowy", hex: "#1E3A8A" },
  { id: "black", label: "Czarny", hex: "#0F172A" },
  { id: "slate", label: "Grafit", hex: "#334155" },
];

/**
 * Smooth HiDPI (640x200) handwritten signature pad with quadratic Bezier smoothing,
 * subtle velocity-based pen width, realistic ink colors, async hydration support, and Undo.
 */
export function SignaturePad({ value, onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [inkColor, setInkColor] = useState("#1E3A8A");
  const [liveStrokeCount, setLiveStrokeCount] = useState(0);

  // If parent clears signature externally (e.g. Reset stylu or Nowa), wipe the canvas DOM.
  useEffect(() => {
    if (value) return;
    strokesRef.current = [];
    currentStrokeRef.current = null;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [value]);

  const hasAnySignature = Boolean(value) || liveStrokeCount > 0 || drawing;
  const showRestoredPreview = Boolean(value) && liveStrokeCount === 0 && !drawing;

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, t: Date.now() };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      t: Date.now(),
    };
  };

  const redrawAll = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const stroke of strokesRef.current) {
      const pts = stroke.points;
      if (pts.length === 0) continue;
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, 2.2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const midX = (prev.x + curr.x) / 2;
        const midY = (prev.y + curr.y) / 2;
        const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
        const dt = Math.max(1, curr.t - prev.t);
        const velocity = dist / dt;
        ctx.lineWidth = Math.max(2.2, Math.min(5.2, 4.6 - velocity * 1.1));

        ctx.beginPath();
        if (i === 1) {
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(midX, midY);
        } else {
          const prevMidX = (pts[i - 2].x + prev.x) / 2;
          const prevMidY = (pts[i - 2].y + prev.y) / 2;
          ctx.moveTo(prevMidX, prevMidY);
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        }
        ctx.stroke();
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCoords(e);
    const stroke: Stroke = { color: inkColor, points: [pt] };
    currentStrokeRef.current = stroke;
    strokesRef.current = [...strokesRef.current, stroke];
    setLiveStrokeCount(strokesRef.current.length);
    setDrawing(true);
    redrawAll();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing || !currentStrokeRef.current) return;
    const pt = getCoords(e);
    const pts = currentStrokeRef.current.points;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.5) return;
    pts.push(pt);
    redrawAll();
  };

  const finishStroke = () => {
    if (!drawing) return;
    setDrawing(false);
    currentStrokeRef.current = null;
    const canvas = canvasRef.current;
    if (canvas && strokesRef.current.length > 0) {
      onChange(canvas.toDataURL("image/png"));
    }
  };

  const undo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setLiveStrokeCount(strokesRef.current.length);
    redrawAll();
    const canvas = canvasRef.current;
    if (strokesRef.current.length === 0) {
      onChange(null);
    } else if (canvas) {
      onChange(canvas.toDataURL("image/png"));
    }
  };

  const clear = () => {
    strokesRef.current = [];
    currentStrokeRef.current = null;
    setLiveStrokeCount(0);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChange(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-[#DFB36B]">
          <PenTool className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
          Podpis odręczny (pióro)
        </span>

        <div className="flex items-center gap-2">
          {/* Ink Color Picker */}
          <div className="flex items-center gap-1 rounded-full border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-1.5 py-0.5">
            {INK_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={`Kolor tuszu: ${c.label}`}
                title={`Tusz: ${c.label}`}
                onClick={() => setInkColor(c.hex)}
                className={`h-4 w-4 rounded-full transition-transform ${
                  inkColor === c.hex
                    ? "scale-110 ring-2 ring-amber-500 ring-offset-1 dark:ring-offset-[#141923]"
                    : "opacity-70 hover:opacity-100"
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          {hasAnySignature && (
            <>
              {liveStrokeCount > 0 && Boolean(value) && (
                <button
                  type="button"
                  onClick={undo}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#A7B1C2] hover:text-slate-900 dark:hover:text-white"
                >
                  <Undo2 className="h-3 w-3" />
                  Cofnij
                </button>
              )}
              <button
                type="button"
                onClick={clear}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#A7B1C2] hover:text-red-600 dark:hover:text-red-400"
              >
                <Eraser className="h-3 w-3" />
                Wyczyść
              </button>
            </>
          )}
        </div>
      </div>

      {/* Keep signing canvas pure white so ink renders accurately in both light & dark modes */}
      <div className="relative rounded-xl border border-slate-200 dark:border-[#E4AB52]/30 bg-gradient-to-b from-white to-slate-50/80 shadow-inner overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-5 left-5 right-5 border-b border-dashed border-slate-300/80"
        />
        {showRestoredPreview && value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt="Wczytany podpis odręczny"
            className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain p-2"
          />
        )}
        {!hasAnySignature && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400 select-none"
          >
            Podpisz tutaj myszką lub palcem…
          </div>
        )}
        <canvas
          ref={canvasRef}
          width={640}
          height={200}
          aria-label="Pole do podpisu odręcznego"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="relative z-20 h-28 w-full cursor-crosshair touch-none"
        />
      </div>

      <p className="text-[10.5px] text-slate-400 dark:text-[#8E99AD]">
        {showRestoredPreview
          ? "Wczytano zapisany podpis — kliknij „Wyczyść”, aby podpisać ponownie."
          : "Płynne wygładzanie linii (jak prawdziwe pióro) — podpis pojawia się od razu na dole kartki A4 PDF/JPG."}
      </p>
    </div>
  );
}
