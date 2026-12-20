"use client";

import { useEffect } from "react";

interface ShortcutOptions {
  onSave?: () => void;
  onPrint?: () => void;
}

/**
 * Registers standard pro desktop shortcuts (`Ctrl/Cmd+S` save to My Desk, `Ctrl/Cmd+P` print/PDF)
 * without breaking browser defaults when handlers are omitted.
 */
export function useGeneratorShortcuts({ onSave, onPrint }: ShortcutOptions) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod || e.shiftKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "s" && onSave) {
        e.preventDefault();
        onSave();
      } else if (key === "p" && onPrint) {
        e.preventDefault();
        onPrint();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onSave, onPrint]);
}
