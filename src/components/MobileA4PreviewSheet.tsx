"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Download, Eye, FileImage, X, ZoomIn, ZoomOut } from "lucide-react";
import { ScaledA4Preview } from "@/components/ScaledA4Preview";

interface MobileA4PreviewSheetProps {
  /** Trigger button label shown in floating mobile bar */
  triggerLabel?: string;
  /** Sheet header title */
  title?: string;
  /** Render function for the A4 document preview */
  children: React.ReactNode;
  /** Optional direct PDF export action */
  onDownloadPdf?: () => void;
  /** Optional direct JPG export action */
  onDownloadJpg?: () => void;
  /** Optional busy state for export buttons */
  busy?: "pdf" | "jpg" | null;
}

const ZOOM_LEVELS = [1, 1.3, 1.6] as const;

export function MobileA4PreviewSheet({
  triggerLabel = "Podgląd A4",
  title = "Podgląd dokumentu A4",
  children,
  onDownloadPdf,
  onDownloadJpg,
  busy = null,
}: MobileA4PreviewSheetProps) {
  const [open, setOpen] = useState(false);
  const [zoomIdx, setZoomIdx] = useState(0);
  const zoom = ZOOM_LEVELS[zoomIdx];
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          setOpen(false);
        }
      };
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", onKeyDown);
      const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 0);
      return () => {
        window.clearTimeout(focusTimer);
        document.body.style.overflow = prevOverflow;
        window.removeEventListener("keydown", onKeyDown);
      };
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  return (
    <>
      {/* Floating mobile trigger placed on bottom-left so it never overlaps the bottom-right Fox helper */}
      <div
        data-mobile-preview-trigger
        className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-3.5 z-40 print:hidden lg:hidden"
      >
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-[#E98636]/60 bg-[#20252B] px-4 py-2.5 text-xs font-extrabold text-white shadow-xl transition hover:bg-[#313840] active:scale-95 motion-reduce:transition-none cursor-pointer"
        >
          <Eye className="h-4 w-4 text-[#E98636]" />
          <span>{triggerLabel}</span>
        </button>
      </div>

      {/* Full-screen bottom sheet */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          data-mobile-preview-sheet
          className="fixed inset-0 z-50 flex flex-col justify-end print:hidden lg:hidden"
        >
          <button
            type="button"
            aria-label="Zamknij podgląd"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-[#20252B]/65 backdrop-blur-xs"
          />

          <div className="relative z-10 flex h-[90vh] max-h-[92vh] flex-col overflow-hidden rounded-t-3xl border-t border-[#D8D1C6] bg-[#F6F3EE] shadow-2xl">
            {/* Sheet header */}
            <div className="flex shrink-0 items-center justify-between gap-2 bg-[#20252B] px-4 py-3 text-white">
              <div className="flex min-w-0 items-center gap-2">
                <Eye className="h-4 w-4 shrink-0 text-[#E98636]" />
                <span id={titleId} className="truncate text-sm font-extrabold">
                  {title}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <div className="inline-flex items-center rounded-lg border border-white/15 bg-[#2B3139] p-0.5">
                  <button
                    type="button"
                    onClick={() => setZoomIdx((idx) => Math.max(0, idx - 1))}
                    disabled={zoomIdx === 0}
                    aria-label="Pomniejsz"
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-[#D2D6DC] transition hover:text-white disabled:opacity-35 cursor-pointer"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[40px] px-1.5 text-center text-[11px] font-bold tabular-nums text-[#F5D6B8]">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setZoomIdx((idx) => Math.min(ZOOM_LEVELS.length - 1, idx + 1))
                    }
                    disabled={zoomIdx === ZOOM_LEVELS.length - 1}
                    aria-label="Powiększ"
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-[#D2D6DC] transition hover:text-white disabled:opacity-35 cursor-pointer"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Zamknij podgląd A4"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Scrollable A4 canvas */}
            <div className="flex-1 overflow-auto p-3 sm:p-4">
              <div
                className="mx-auto transition-[width] duration-150 motion-reduce:transition-none"
                style={{
                  width: `${Math.round(zoom * 100)}%`,
                  minWidth: zoom > 1 ? `${Math.round(zoom * 100)}%` : "100%",
                }}
              >
                <ScaledA4Preview>{children}</ScaledA4Preview>
              </div>
            </div>

            {/* Footer actions */}
            {(onDownloadPdf || onDownloadJpg) && (
              <div className="flex shrink-0 items-center gap-2 border-t border-[#D8D1C6] bg-white px-4 py-3">
                {onDownloadPdf && (
                  <button
                    type="button"
                    onClick={onDownloadPdf}
                    disabled={busy !== null}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E98636] px-3 py-2.5 text-xs font-extrabold text-[#20252B] shadow-xs transition hover:bg-[#DC7524] disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    <span>{busy === "pdf" ? "Generowanie..." : "Pobierz PDF"}</span>
                  </button>
                )}
                {onDownloadJpg && (
                  <button
                    type="button"
                    onClick={onDownloadJpg}
                    disabled={busy !== null}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#20252B] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#313840] disabled:opacity-60 cursor-pointer"
                  >
                    <FileImage className="h-4 w-4" />
                    <span>{busy === "jpg" ? "Generowanie..." : "Pobierz JPG"}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
