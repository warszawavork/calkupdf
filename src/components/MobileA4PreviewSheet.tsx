"use client";

import { useEffect, useState } from "react";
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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      {/* Floating mobile trigger (hidden on desktop and in print) */}
      <div
        data-mobile-preview-trigger
        className="lg:hidden fixed bottom-20 right-4 z-40 print:hidden"
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-slate-950 text-white px-4 py-2.5 text-xs font-extrabold shadow-xl shadow-slate-950/30 border border-amber-500/40 hover:bg-slate-900 active:scale-95 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
        >
          <Eye className="w-4 h-4 text-amber-400" />
          <span>{triggerLabel}</span>
        </button>
      </div>

      {/* Full-screen bottom sheet */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          data-mobile-preview-sheet
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end print:hidden"
        >
          <button
            type="button"
            aria-label="Zamknij podgląd"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs"
          />

          <div className="relative z-10 flex flex-col max-h-[92vh] h-[90vh] bg-slate-100 dark:bg-[#090B0F] rounded-t-3xl shadow-2xl border-t border-white/40 dark:border-[#DFA44C]/25 overflow-hidden">
            {/* Sheet header */}
            <div className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-950 dark:bg-[#10141B] dark:border-b dark:border-white/[0.08] text-white shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-amber-400 dark:text-[#E4AB52] shrink-0" />
                <span className="text-sm font-extrabold truncate">{title}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <div className="inline-flex items-center rounded-lg bg-slate-900 dark:bg-[#171D28] border border-slate-800 dark:border-white/10 p-0.5">
                  <button
                    type="button"
                    onClick={() => setZoomIdx((idx) => Math.max(0, idx - 1))}
                    disabled={zoomIdx === 0}
                    aria-label="Pomniejsz"
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-slate-300 hover:text-white disabled:opacity-35 transition"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-1.5 text-[11px] font-bold tabular-nums text-amber-300 dark:text-[#F5DCAB] min-w-[40px] text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setZoomIdx((idx) => Math.min(ZOOM_LEVELS.length - 1, idx + 1))
                    }
                    disabled={zoomIdx === ZOOM_LEVELS.length - 1}
                    aria-label="Powiększ"
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-slate-300 hover:text-white disabled:opacity-35 transition"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Zamknij"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg bg-slate-800 dark:bg-[#1A2130] hover:bg-slate-700 text-slate-200 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable A4 canvas */}
            <div className="flex-1 overflow-auto p-3 sm:p-4">
              <div
                className="mx-auto transition-[width] duration-150"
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
              <div className="flex items-center gap-2 px-4 py-3 bg-white dark:bg-[#10141B] border-t border-slate-200 dark:border-white/[0.08] shrink-0">
                {onDownloadPdf && (
                  <button
                    type="button"
                    onClick={onDownloadPdf}
                    disabled={busy !== null}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 dark:bg-gradient-to-r dark:from-[#E4AB52] dark:to-[#C98B32] hover:bg-amber-400 text-slate-950 dark:text-[#090B0F] font-extrabold text-xs py-2.5 px-3 shadow-sm disabled:opacity-60 transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>{busy === "pdf" ? "Generowanie..." : "Pobierz PDF"}</span>
                  </button>
                )}
                {onDownloadJpg && (
                  <button
                    type="button"
                    onClick={onDownloadJpg}
                    disabled={busy !== null}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-[#19202D] dark:border dark:border-white/12 hover:bg-slate-800 dark:hover:bg-[#222B3C] text-white font-bold text-xs py-2.5 px-3 disabled:opacity-60 transition"
                  >
                    <FileImage className="w-4 h-4" />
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
