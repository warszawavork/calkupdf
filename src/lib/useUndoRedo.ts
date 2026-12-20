"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface UndoHistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createUndoHistory<T>(initial: T): UndoHistoryState<T> {
  return { past: [], present: initial, future: [] };
}

export function pushHistorySnapshot<T>(
  history: UndoHistoryState<T>,
  next: T,
  maxPast = 40
): UndoHistoryState<T> {
  if (Object.is(history.present, next)) return history;
  const past = [...history.past, history.present].slice(-Math.max(1, maxPast));
  return { past, present: next, future: [] };
}

export function undoHistoryStep<T>(history: UndoHistoryState<T>): UndoHistoryState<T> {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future].slice(0, 40),
  };
}

export function redoHistoryStep<T>(history: UndoHistoryState<T>): UndoHistoryState<T> {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present].slice(-40),
    present: next,
    future: history.future.slice(1),
  };
}

interface UseUndoRedoOptions<T> {
  value: T;
  onChange: (next: T) => void;
  enabled?: boolean;
  debounceMs?: number;
  maxPast?: number;
}

/**
 * Tracks debounced snapshots of an external state value and binds Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z
 * when the user is not actively typing inside a text input (or via toolbar buttons anytime).
 */
export function useUndoRedo<T>({
  value,
  onChange,
  enabled = true,
  debounceMs = 600,
  maxPast = 40,
}: UseUndoRedoOptions<T>) {
  const [history, setHistory] = useState<UndoHistoryState<T>>(() =>
    createUndoHistory(value)
  );
  const skipNextRef = useRef(false);
  const lastSerializedRef = useRef<string>("");
  const onChangeRef = useRef(onChange);
  const historyRef = useRef(history);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => {
    if (!enabled) return;
    if (skipNextRef.current) {
      skipNextRef.current = false;
      try {
        lastSerializedRef.current = JSON.stringify(value);
      } catch {
        /* ignore */
      }
      return;
    }

    const timer = window.setTimeout(() => {
      let serialized = "";
      try {
        serialized = JSON.stringify(value);
      } catch {
        return;
      }
      if (!lastSerializedRef.current) {
        lastSerializedRef.current = serialized;
        setHistory(createUndoHistory(value));
        return;
      }
      if (serialized === lastSerializedRef.current) return;
      lastSerializedRef.current = serialized;
      setHistory((prev) => pushHistorySnapshot(prev, value, maxPast));
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [value, enabled, debounceMs, maxPast]);

  const undo = useCallback(() => {
    const current = historyRef.current;
    if (current.past.length === 0) return false;
    const next = undoHistoryStep(current);
    skipNextRef.current = true;
    setHistory(next);
    onChangeRef.current(next.present);
    return true;
  }, []);

  const redo = useCallback(() => {
    const current = historyRef.current;
    if (current.future.length === 0) return false;
    const next = redoHistoryStep(current);
    skipNextRef.current = true;
    setHistory(next);
    onChangeRef.current(next.present);
    return true;
  }, []);

  const resetHistory = useCallback((fresh: T) => {
    skipNextRef.current = true;
    try {
      lastSerializedRef.current = JSON.stringify(fresh);
    } catch {
      lastSerializedRef.current = "";
    }
    setHistory(createUndoHistory(fresh));
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const isTextField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTextField) return;

      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        if (historyRef.current.past.length > 0) {
          e.preventDefault();
          undo();
        }
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        if (historyRef.current.future.length > 0) {
          e.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [enabled, undo, redo]);

  return {
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undoCount: history.past.length,
    redoCount: history.future.length,
    undo,
    redo,
    resetHistory,
  };
}
