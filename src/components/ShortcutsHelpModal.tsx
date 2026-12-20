"use client";

import React, { useEffect, useState } from "react";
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
        setOpen((v) => !v);
      }
    };
    const onOpenEvt = () => setOpen(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("calcupdf-open-shortcuts", onOpenEvt);
    return () => {
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("calcupdf-open-shortcuts", onOpenEvt);
    };
  }, []);

  if (!open) return null;

  const pl = lang === "pl";

  const renderGroup = (title: string, rows: ShortcutRow[]) => (
    <div className="space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#E4AB52]">
        {title}
      </h3>
      <div className="divide-y divide-slate-100 dark:divide-white/[0.06] rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#141923]">
        {rows.map((row, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs"
          >
            <span className="text-slate-700 dark:text-[#D1D7E2]">
              {pl ? row.labelPl : row.labelEn}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {row.keys.map((k, kIdx) => (
                <React.Fragment key={k}>
                  {kIdx > 0 && (
                    <span className="text-slate-400 dark:text-[#6F7B8E]">+</span>
                  )}
                  <kbd className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B0E14] px-2 py-0.5 font-mono text-[11px] font-bold text-slate-900 dark:text-[#F5DCAB] shadow-2xs">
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
      aria-label={pl ? "Skróty klawiszowe CalcuPDF" : "CalcuPDF Keyboard Shortcuts"}
      className="fixed inset-0 z-70 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 px-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#10141B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200 dark:border-[#DFA44C]/35 bg-amber-50 dark:bg-[#DFA44C]/12 text-amber-700 dark:text-[#E4AB52]">
              <Keyboard className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-950 dark:text-[#F4F5F7]">
                {pl ? "Skróty klawiszowe" : "Keyboard shortcuts"}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                {pl
                  ? "Na macOS użyj Cmd (⌘) zamiast Ctrl"
                  : "On macOS, use Cmd (⌘) instead of Ctrl"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={pl ? "Zamknij okno skrótów" : "Close shortcuts dialog"}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white cursor-pointer"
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
