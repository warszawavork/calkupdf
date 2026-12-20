"use client";

import React, { useEffect, useState } from "react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

const CONSENT_KEY = "calcupdf_consent_v1";

interface AdSlotProps {
  variant?: "leaderboard" | "rectangle";
  slotId?: string;
  className?: string;
}

type ConsentLevel = "all" | "essential" | "unset";

/**
 * CLS-safe, GDPR & Google AdSense policy-compliant ad container.
 * - Clearly labeled REKLAMA / ADVERTISEMENT in active language.
 * - Generous spacing away from interactive controls.
 * - Reflects live consent state from calcupdf_consent_v1.
 * Replace inner placeholder with <ins className="adsbygoogle" ... /> once AdSense is approved.
 */
export function AdSlot({
  variant = "leaderboard",
  slotId = "auto",
  className = "",
}: AdSlotProps) {
  const [lang, setLang] = useState<Lang>("pl");
  const [consent, setConsent] = useState<ConsentLevel>("unset");

  useEffect(() => {
    const syncState = () => {
      try {
        if (window.location.pathname.startsWith("/en")) {
          setLang("en");
        } else {
          const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
          if (savedLang === "en" || savedLang === "pl") setLang(savedLang);
        }

        const raw = localStorage.getItem(CONSENT_KEY);
        if (!raw) {
          setConsent("unset");
        } else {
          const parsed = JSON.parse(raw) as { level?: string };
          setConsent(parsed.level === "all" ? "all" : "essential");
        }
      } catch {
        setConsent("unset");
      }
    };

    const timer = window.setTimeout(syncState, 0);
    window.addEventListener("calcupdf-lang-change", syncState);
    window.addEventListener("calcupdf-consent-change", syncState);
    window.addEventListener("storage", syncState);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-lang-change", syncState);
      window.removeEventListener("calcupdf-consent-change", syncState);
      window.removeEventListener("storage", syncState);
    };
  }, []);

  const pl = lang === "pl";
  const heightClass =
    variant === "leaderboard" ? "min-h-[92px]" : "min-h-[250px]";

  return (
    <aside
      data-ad-slot={slotId}
      aria-label={pl ? "Reklama" : "Advertisement"}
      className={`w-full py-2 ${className}`}
    >
      <div className="mb-2 flex items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400 dark:text-[#6F7B8E]">
        <span className="h-px w-6 bg-slate-200 dark:bg-white/10" aria-hidden="true" />
        <span>{pl ? "Reklama" : "Advertisement"}</span>
        <span className="h-px w-6 bg-slate-200 dark:bg-white/10" aria-hidden="true" />
      </div>
      <div
        className={`flex w-full items-center justify-center rounded-2xl border border-slate-200/80 dark:border-white/[0.07] bg-gradient-to-b from-slate-50/90 to-white dark:from-[#0E1218] dark:to-[#10141B] px-5 py-4 text-center ${heightClass}`}
      >
        <div className="max-w-lg space-y-1">
          <div className="text-[11px] font-semibold text-slate-600 dark:text-[#A7B1C2]">
            {pl
              ? "Przestrzeń reklamowa wspierająca darmowy dostęp (Google AdSense)"
              : "Ad space supporting free access (Google AdSense)"}
          </div>
          <div className="text-[11px] text-slate-400 dark:text-[#7E899B] leading-relaxed">
            {consent === "all"
              ? pl
                ? "Zgoda reklamowa aktywna — po zatwierdzeniu konta pojawi się tu responsywna reklama."
                : "Advertising consent active — responsive ad unit will display here once approved."
              : pl
                ? "Opcjonalne cookies reklamowe są wyłączone do czasu akceptacji w ustawieniach prywatności."
                : "Optional advertising cookies stay off until enabled in privacy settings."}
          </div>
        </div>
      </div>
    </aside>
  );
}
