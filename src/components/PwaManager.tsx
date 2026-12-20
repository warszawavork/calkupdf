"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Wifi, WifiOff, X } from "lucide-react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const INSTALL_DISMISSED_KEY = "calcupdf_pwa_dismissed_v1";

/**
 * Lightweight bilingual PWA manager:
 * - Registers /sw.js silently in production/secure contexts
 * - Shows a calm non-pulsing offline indicator when network drops, plus a brief "Back online" notice
 * - Surfaces a subtle dismissible install banner when browser fires beforeinstallprompt
 */
export function PwaManager() {
  const [lang, setLang] = useState<Lang>("pl");
  const [offline, setOffline] = useState(false);
  const [reconnected, setReconnected] = useState(false);
  const wasOfflineRef = useRef(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showInstall, setShowInstall] = useState(false);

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

    let reconnectTimer: number | null = null;
    const updateOnline = () => {
      const isOff = typeof navigator !== "undefined" ? !navigator.onLine : false;
      setOffline(isOff);
      if (isOff) {
        wasOfflineRef.current = true;
        setReconnected(false);
      } else if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setReconnected(true);
        reconnectTimer = window.setTimeout(() => setReconnected(false), 3200);
      }
    };
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);

    if (
      "serviceWorker" in navigator &&
      (window.location.protocol === "https:" ||
        window.location.hostname === "localhost")
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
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
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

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
      {offline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-3 left-1/2 z-50 -translate-x-1/2 inline-flex max-w-[92vw] items-center gap-2 rounded-xl border border-amber-300 dark:border-[#E4AB52]/40 bg-amber-50 dark:bg-[#10141B] px-4 py-2 text-xs font-semibold text-amber-950 dark:text-[#F5DCAB] shadow-md"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-[#E4AB52]" />
          <span>
            {pl
              ? "Tryb offline — lokalne generatory działają (Biała Lista VAT, NBP i asystent wymagają sieci)"
              : "Offline mode — local generators work (VAT White List, NBP rates and assistant require network)"}
          </span>
        </div>
      )}

      {!offline && reconnected && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-3 left-1/2 z-50 -translate-x-1/2 inline-flex max-w-[92vw] items-center gap-2 rounded-xl border border-emerald-300 dark:border-emerald-500/35 bg-emerald-50 dark:bg-[#10141B] px-4 py-2 text-xs font-semibold text-emerald-950 dark:text-emerald-200 shadow-md"
        >
          <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            {pl ? "Połączenie z siecią przywrócone" : "Network connection restored"}
          </span>
        </div>
      )}

      {showInstall && deferredPrompt && (
        <div
          role="dialog"
          aria-label={pl ? "Zainstaluj CalcuPDF" : "Install CalcuPDF"}
          className="fixed bottom-4 left-4 z-40 hidden sm:flex items-center gap-3 rounded-2xl border border-slate-200/90 dark:border-white/12 bg-white/95 dark:bg-[#10141B]/95 px-4 py-2.5 shadow-lg backdrop-blur-md"
        >
          <span className="text-xs font-semibold text-slate-800 dark:text-[#F4F5F7]">
            {pl ? "Zainstaluj CalcuPDF jako aplikację" : "Install CalcuPDF as an app"}
          </span>
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-slate-950 dark:bg-[#DFA44C] px-3 py-1.5 text-[11px] font-bold text-white dark:text-[#0B0D11] hover:bg-slate-800 dark:hover:bg-[#EBB661] cursor-pointer"
          >
            <Download className="h-3 w-3 text-amber-400 dark:text-[#0B0D11]" />
            {pl ? "Zainstaluj" : "Install"}
          </button>
          <button
            type="button"
            aria-label={pl ? "Zamknij propozycję instalacji" : "Dismiss install prompt"}
            onClick={dismissInstall}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}
