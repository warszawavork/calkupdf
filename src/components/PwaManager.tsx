"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, RefreshCw, Sparkles, Wifi, WifiOff, X } from "lucide-react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const INSTALL_DISMISSED_KEY = "calcupdf_pwa_dismissed_v1";
const PROBE_TIMEOUT_MS = 4500;
const RETRY_INTERVAL_MS = 8000;

/**
 * Verifies real internet connectivity against our lightweight /api/health endpoint.
 * Never trusts navigator.onLine alone — mobile browsers frequently report false
 * "offline" states on cellular (4G/5G) connections or during Wi-Fi → LTE handoffs.
 */
async function probeServerConnection(): Promise<boolean> {
  if (typeof window === "undefined") return true;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const res = await fetch(`/api/health?_t=${Date.now()}`, {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    });
    // Any HTTP response from origin means network connectivity is alive.
    return res.status > 0;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Lightweight bilingual PWA manager:
 * - Registers /sw.js silently in production/secure contexts
 * - Verifies actual network reachability before showing a compact, dismissible offline pill
 * - Auto-recovers when cellular/Wi-Fi returns even if the browser never fires "online"
 * - Surfaces a subtle dismissible install banner when browser fires beforeinstallprompt
 */
export function PwaManager() {
  const [lang, setLang] = useState<Lang>("pl");
  const [offline, setOffline] = useState(false);
  const [dismissedOffline, setDismissedOffline] = useState(false);
  const [checking, setChecking] = useState(false);
  const [reconnected, setReconnected] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const wasOfflineRef = useRef(false);
  const mountedRef = useRef(true);
  const probingRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showInstall, setShowInstall] = useState(false);

  const verifyConnection = useCallback(async (withRetryOnFail = false) => {
    if (probingRef.current || !mountedRef.current) return;
    probingRef.current = true;
    setChecking(true);

    try {
      let reachable = await probeServerConnection();
      // Give Wi-Fi -> LTE/5G handoffs a moment before declaring truly offline.
      if (!reachable && withRetryOnFail && mountedRef.current) {
        await new Promise((r) => window.setTimeout(r, 1500));
        if (mountedRef.current) {
          reachable = await probeServerConnection();
        }
      }

      if (!mountedRef.current) return;

      if (reachable) {
        setOffline(false);
        setDismissedOffline(false);
        if (wasOfflineRef.current) {
          wasOfflineRef.current = false;
          setReconnected(true);
          if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = window.setTimeout(() => {
            if (mountedRef.current) setReconnected(false);
          }, 2800);
        }
      } else {
        wasOfflineRef.current = true;
        setReconnected(false);
        setOffline(true);
      }
    } finally {
      probingRef.current = false;
      if (mountedRef.current) setChecking(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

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
    const langInitTimer = window.setTimeout(syncLang, 0);
    window.addEventListener("calcupdf-lang-change", syncLang);

    // Only verify if the browser initially claims offline (avoids unnecessary requests on normal loads).
    const initialProbeTimer =
      typeof navigator !== "undefined" && !navigator.onLine
        ? window.setTimeout(() => {
            void verifyConnection(true);
          }, 600)
        : null;

    const handleOfflineEvent = () => {
      // Never blindly trust "offline" event — verify against /api/health first.
      void verifyConnection(true);
    };

    const handleOnlineEvent = () => {
      setDismissedOffline(false);
      void verifyConnection(false);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible" && (wasOfflineRef.current || !navigator.onLine)) {
        void verifyConnection(false);
      }
    };

    window.addEventListener("online", handleOnlineEvent);
    window.addEventListener("offline", handleOfflineEvent);
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    let onControllerChange: (() => void) | null = null;
    if (
      "serviceWorker" in navigator &&
      (window.location.protocol === "https:" ||
        window.location.hostname === "localhost")
    ) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      onControllerChange = () => {
        if (hadController && mountedRef.current) {
          setUpdateAvailable(true);
        }
      };
      navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          if (reg.waiting && hadController && mountedRef.current) {
            setUpdateAvailable(true);
          }
          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                hadController &&
                mountedRef.current
              ) {
                setUpdateAvailable(true);
              }
            });
          });
        })
        .catch(() => {
          /* ignore SW registration errors in sandboxed iframes */
        });
    }

    const onBeforeInstall = (e: Event) => {
      try {
        if (localStorage.getItem(INSTALL_DISMISSED_KEY) === "1") return;
      } catch {
        /* ignore */
      }
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowInstall(true);
    };

    const onInstalled = () => {
      setShowInstall(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(langInitTimer);
      if (initialProbeTimer) window.clearTimeout(initialProbeTimer);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("online", handleOnlineEvent);
      window.removeEventListener("offline", handleOfflineEvent);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      if (onControllerChange && "serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      }
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [verifyConnection]);

  // Periodically re-check while offline so the pill clears automatically on cellular recovery.
  useEffect(() => {
    if (!offline) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void verifyConnection(false);
      }
    }, RETRY_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [offline, verifyConnection]);

  const pl = lang === "pl";

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowInstall(false);
      setDeferredPrompt(null);
    }
  };

  const dismissInstall = () => {
    setShowInstall(false);
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  return (
    <>
      {offline && !dismissedOffline && (
        <div
          role="status"
          aria-live="polite"
          title={
            pl
              ? "Brak połączenia z serwerem — lokalne generatory PDF działają. Biała Lista VAT, kursy NBP i asystent AI wymagają sieci."
              : "No server connection — local PDF generators work. VAT White List, NBP rates and AI assistant require network."
          }
          className="fixed top-[72px] right-3 z-40 inline-flex max-w-[calc(100vw-24px)] items-center gap-2 rounded-full border border-amber-300/90 bg-white/95 px-3 py-1.5 text-[11px] font-bold text-amber-950 shadow-md backdrop-blur-md print:hidden"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="truncate">
            {pl ? "Offline · generatory działają" : "Offline · generators work"}
          </span>
          <button
            type="button"
            onClick={() => void verifyConnection(false)}
            disabled={checking}
            aria-label={pl ? "Sprawdź połączenie ponownie" : "Recheck connection"}
            title={pl ? "Sprawdź połączenie ponownie" : "Recheck connection"}
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800 hover:bg-amber-200 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${checking ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setDismissedOffline(true)}
            aria-label={pl ? "Ukryj komunikat offline" : "Dismiss offline notice"}
            title={pl ? "Ukryj" : "Dismiss"}
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {!offline && reconnected && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[72px] right-3 z-40 inline-flex max-w-[calc(100vw-24px)] items-center gap-1.5 rounded-full border border-emerald-300 bg-white/95 px-3 py-1.5 text-[11px] font-bold text-emerald-900 shadow-md backdrop-blur-md print:hidden"
        >
          <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>{pl ? "Online — połączono" : "Online — connected"}</span>
        </div>
      )}

      {!offline && !reconnected && updateAvailable && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[72px] right-3 z-40 inline-flex max-w-[calc(100vw-24px)] items-center gap-2 rounded-full border border-slate-900/15 bg-slate-950 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-lg print:hidden"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate">
            {pl ? "Dostępna nowa wersja CalcuPDF" : "New CalcuPDF version available"}
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[10.5px] font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer shrink-0"
          >
            {pl ? "Odśwież" : "Refresh"}
          </button>
          <button
            type="button"
            onClick={() => setUpdateAvailable(false)}
            aria-label={pl ? "Ukryj powiadomienie o aktualizacji" : "Dismiss update notice"}
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {showInstall && deferredPrompt && (
        <div
          role="dialog"
          aria-label={pl ? "Zainstaluj CalcuPDF" : "Install CalcuPDF"}
          className="fixed bottom-4 left-4 z-40 hidden sm:flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur-md print:hidden"
        >
          <span className="text-xs font-semibold text-slate-800">
            {pl ? "Zainstaluj CalcuPDF jako aplikację" : "Install CalcuPDF as an app"}
          </span>
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-3 w-3 text-amber-400" />
            {pl ? "Zainstaluj" : "Install"}
          </button>
          <button
            type="button"
            aria-label={pl ? "Zamknij propozycję instalacji" : "Dismiss install prompt"}
            onClick={dismissInstall}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}
