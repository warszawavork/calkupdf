"use client";

import React, { useEffect, useRef, useState } from "react";
import { Keyboard, X } from "lucide-react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

interface ShortcutRow {
  keys: string[];
  labelPl: string;
  labelEn: string;
}

const GLOBAL_SHORTCUTS: ShortcutRow[] = [
  {
    keys: ["Ctrl", "K"],
    labelPl: "Otwórz paletę poleceń, wyszukiwarkę narzędzi i dokumentów",
    labelEn: "Open Command Palette, tool search & saved Desk documents",
  },
  {
    keys: ["?"],
    labelPl: "Pokaż lub zamknij tę listę skrótów klawiszowych",
    labelEn: "Toggle this keyboard shortcuts reference",
  },
  {
    keys: ["Esc"],
    labelPl: "Zamknij otwarte okno, wyszukiwarkę lub pomocnika Liska",
    labelEn: "Close active modal, Command Palette, or Fox helper",
  },
];

const GENERATOR_SHORTCUTS: ShortcutRow[] = [
  {
    keys: ["Ctrl", "S"],
    labelPl: "Zapisz bieżący dokument do Mojego Biurka",
    labelEn: "Save current document to My Desk",
  },
  {
    keys: ["Ctrl", "P"],
    labelPl: "Drukuj lub zapisz podgląd A4 jako PDF",
    labelEn: "Print or save A4 preview as PDF",
  },
  {
    keys: ["Ctrl", "Z"],
    labelPl: "Cofnij ostatnią zmianę w ofercie lub fakturze",
    labelEn: "Undo last change in offer or invoice",
  },
  {
    keys: ["Ctrl", "Y"],
    labelPl: "Ponów cofniętą zmianę",
    labelEn: "Redo undone change",
  },
];

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    target.isContentEditable
  );
}

/**
 * Global keyboard shortcuts cheatsheet modal.
 * Triggered by pressing `?` anywhere outside form fields, via `calcupdf-open-shortcuts`,
 * or from Command Palette / SiteFooter.
 */
export function ShortcutsHelpModal() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>("pl");
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const syncLang = () => {
      try {
        if (window.location.pathname.startsWith("/en")) {
          setLang("en");
          return;
        }
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "pl") setLang(saved);
      } catch {
        /* ignore */
      }
    };
    syncLang();
    window.addEventListener("calcupdf-lang-change", syncLang);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (
        e.key === "?" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isEditableTarget(e.target)
      ) {
        e.preventDefault();
        setOpen((v) => {
          if (!v) lastFocusedRef.current = document.activeElement as HTMLElement | null;
          return !v;
        });
      }
    };
    const onOpenEvt = () => {
      lastFocusedRef.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("calcupdf-open-shortcuts", onOpenEvt);
    return () => {
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("calcupdf-open-shortcuts", onOpenEvt);
    };
  }, []);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => closeBtnRef.current?.focus(), 0);
    } else if (lastFocusedRef.current && typeof lastFocusedRef.current.focus === "function") {
      const prev = lastFocusedRef.current;
      lastFocusedRef.current = null;
      window.setTimeout(() => prev.focus(), 0);
    }
  }, [open]);

  if (!open) return null;

  const pl = lang === "pl";

  const renderGroup = (title: string, rows: ShortcutRow[]) => (
    <div className="space-y-2">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A94D0E]">
        {title}
      </h3>
      <div className="divide-y divide-[#20252B]/8 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]">
        {rows.map((row, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs"
          >
            <span className="text-[#4E5866]">
              {pl ? row.labelPl : row.labelEn}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {row.keys.map((k, kIdx) => (
                <React.Fragment key={k}>
                  {kIdx > 0 && (
                    <span className="text-[#626C7A]">+</span>
                  )}
                  <kbd className="rounded-lg border border-[#20252B]/16 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#20252B] shadow-2xs">
                    {k}
                  </kbd>
                </React.Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-help-title"
      aria-label={pl ? "Skróty klawiszowe CalcuPDF" : "CalcuPDF Keyboard Shortcuts"}
      className="fixed inset-0 z-70 flex items-center justify-center bg-[#20252B]/60 px-4 backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="studio-panel-reveal w-full max-w-lg overflow-hidden rounded-3xl border border-[#20252B]/12 bg-white shadow-[0_32px_72px_-20px_rgba(32,37,43,0.42)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#20252B]/8 bg-[#FAF8F4] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
              <Keyboard className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="shortcuts-help-title" className="text-base font-extrabold text-[#20252B]">
                {pl ? "Skróty klawiszowe" : "Keyboard shortcuts"}
              </h2>
              <p className="text-[11px] text-[#626C7A]">
                {pl
                  ? "Na macOS użyj Cmd (⌘) zamiast Ctrl"
                  : "On macOS, use Cmd (⌘) instead of Ctrl"}
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label={pl ? "Zamknij okno skrótów" : "Close shortcuts dialog"}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#626C7A] hover:bg-[#EFEBE3] hover:text-[#20252B] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {renderGroup(pl ? "Nawigacja globalna" : "Global navigation", GLOBAL_SHORTCUTS)}
          {renderGroup(pl ? "W generatorach dokumentów" : "Inside document generators", GENERATOR_SHORTCUTS)}
        </div>
      </div>
    </div>
  );
}
