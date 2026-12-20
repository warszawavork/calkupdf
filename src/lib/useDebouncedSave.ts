"use client";

import { useEffect, useRef } from "react";

/**
 * Debounces a persistence callback (e.g. localStorage autosave) so rapid typing
 * does not block the main thread with synchronous JSON writes, while guaranteeing
 * an immediate flush on `pagehide` / unmount so no edits are lost.
 */
export function useDebouncedSave(
  enabled: boolean,
  signature: string,
  onSave: () => void,
  delayMs = 450
): void {
  const saveRef = useRef(onSave);
  const dirtyRef = useRef(false);
  const lastSavedRef = useRef<string | null>(null);

  useEffect(() => {
    saveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    if (!enabled) return;
    if (lastSavedRef.current === signature) return;
    dirtyRef.current = true;

    const timer = window.setTimeout(() => {
      dirtyRef.current = false;
      lastSavedRef.current = signature;
      saveRef.current();
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [enabled, signature, delayMs]);

  useEffect(() => {
    if (!enabled) return;
    const flush = () => {
      if (dirtyRef.current) {
        dirtyRef.current = false;
        saveRef.current();
      }
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [enabled]);
}
