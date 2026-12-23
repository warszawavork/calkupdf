"use client";

import React, { useEffect, useState } from "react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

import {
  ConsentLevel,
  isGlobalPrivacyControlEnabled,
  readStoredConsent,
} from "@/lib/consent";

interface AdSlotProps {
  variant?: "leaderboard" | "rectangle";
  slotId?: string;
  className?: string;
}

/**
 * CLS-safe, GDPR & Google AdSense policy-compliant ad container.
 * - Clearly labeled REKLAMA / ADVERTISEMENT in active language.
 * - Generous spacing away from interactive controls.
 * - Reflects live consent state from calcupdf_consent_v2 + Consent Mode v2 + GPC.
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

        if (isGlobalPrivacyControlEnabled()) {
          setConsent("essential");
          return;
        }
        const stored = readStoredConsent();
        if (!stored) {
          setConsent("unset");
        } else {
          setConsent(stored.ads ? "all" : "essential");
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
      <div className="mb-2 flex items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
        <span className="h-px w-6 bg-slate-200" aria-hidden="true" />
        <span>{pl ? "Reklama" : "Advertisement"}</span>
        <span className="h-px w-6 bg-slate-200" aria-hidden="true" />
      </div>
      <div
        className={`flex w-full items-center justify-center rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-50/90 to-white px-5 py-4 text-center ${heightClass}`}
      >
        <div className="max-w-lg space-y-1">
          <div className="text-[11px] font-semibold text-slate-600">
            {pl
              ? "Przestrzeń reklamowa wspierająca rozwój narzędzi (Google AdSense)"
              : "Ad space supporting tool development (Google AdSense)"}
          </div>
          <div className="text-[11px] text-slate-400 leading-relaxed">
            {consent === "all"
              ? pl
                ? "Zgoda reklamowa aktywna (Consent Mode v2) — po zatwierdzeniu konta pojawi się tu responsywna reklama."
                : "Advertising consent active (Consent Mode v2) — responsive ad unit will display here once approved."
              : pl
                ? "Opcjonalne cookies reklamowe są wyłączone do czasu akceptacji w ustawieniach prywatności."
                : "Optional advertising cookies stay off until enabled in privacy settings."}
          </div>
        </div>
      </div>
    </aside>
  );
}
