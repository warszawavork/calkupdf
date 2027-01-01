"use client";

import React, { useEffect, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact" | "flexible";
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      remove?: (widgetId: string) => void;
    };
  }
}

interface CloudflareTurnstileWidgetProps {
  onTokenChange: (token: string | null) => void;
  lang?: "pl" | "en";
}

const TURNSTILE_SCRIPT_ID = "calcupdf-cf-turnstile-script";

export function isTurnstileConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim());
}

export function CloudflareTurnstileWidget({
  onTokenChange,
  lang = "pl",
}: CloudflareTurnstileWidgetProps) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [status, setStatus] = useState<"idle" | "verified" | "error">("idle");
  const pl = lang === "pl";

  useEffect(() => {
    if (!siteKey) {
      onTokenChange("turnstile-bypass-not-configured");
      return;
    }

    let cancelled = false;
    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current && window.turnstile.remove) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          /* ignore */
        }
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "light",
        size: "flexible",
        callback: (token: string) => {
          if (cancelled) return;
          setStatus("verified");
          onTokenChange(token);
        },
        "expired-callback": () => {
          if (cancelled) return;
          setStatus("idle");
          onTokenChange(null);
        },
        "error-callback": () => {
          if (cancelled) return;
          setStatus("error");
          onTokenChange(null);
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let script = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement("script");
        script.id = TURNSTILE_SCRIPT_ID;
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", renderWidget);
      return () => {
        cancelled = true;
        script?.removeEventListener("load", renderWidget);
      };
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          /* ignore */
        }
      }
    };
  }, [siteKey, onTokenChange]);

  if (!siteKey) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-[#1F4E4A]/20 bg-[#F4F8F7] px-3 py-2 text-[11px] font-semibold text-[#1F4E4A]">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {pl
            ? "Ochrona Cloudflare Turnstile gotowa (dodaj klucz NEXT_PUBLIC_TURNSTILE_SITE_KEY w Cloudflare)."
            : "Cloudflare Turnstile protection ready (add NEXT_PUBLIC_TURNSTILE_SITE_KEY in Cloudflare)."}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div ref={containerRef} className="min-h-[65px] w-full" />
      {status === "error" && (
        <p className="text-[11px] font-bold text-rose-600">
          {pl
            ? "Weryfikacja anty-bot nie powiodła się. Odśwież stronę i spróbuj ponownie."
            : "Bot verification failed. Please refresh and try again."}
        </p>
      )}
    </div>
  );
}
