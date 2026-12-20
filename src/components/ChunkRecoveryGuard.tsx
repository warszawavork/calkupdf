"use client";

import { useEffect } from "react";

const RELOAD_STORAGE_KEY = "calcupdf_chunk_reload_at";
const RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadFailure(reason: unknown): boolean {
  if (!reason) return false;
  const message =
    typeof reason === "string"
      ? reason
      : reason instanceof Error
        ? `${reason.name} ${reason.message}`
        : typeof reason === "object" && "message" in reason
          ? String((reason as { message?: unknown }).message ?? "")
          : "";

  return (
    message.includes("ChunkLoadError") ||
    message.includes("Failed to load chunk") ||
    message.includes("Loading chunk")
  );
}

export function triggerSafeChunkReload(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const now = Date.now();
    const lastAttempt = Number(window.sessionStorage.getItem(RELOAD_STORAGE_KEY) || "0");
    if (Number.isFinite(lastAttempt) && now - lastAttempt < RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function ChunkRecoveryGuard() {
  useEffect(() => {
    const handleRejection = (event: PromiseRejectionEvent) => {
      if (!isChunkLoadFailure(event.reason)) return;
      event.preventDefault();
      triggerSafeChunkReload();
    };

    const handleError = (event: ErrorEvent) => {
      if (!isChunkLoadFailure(event.error ?? event.message)) return;
      event.preventDefault();
      triggerSafeChunkReload();
    };

    window.addEventListener("unhandledrejection", handleRejection);
    window.addEventListener("error", handleError);

    return () => {
      window.removeEventListener("unhandledrejection", handleRejection);
      window.removeEventListener("error", handleError);
    };
  }, []);

  return null;
}
