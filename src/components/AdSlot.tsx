"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { ShieldCheck, SlidersHorizontal } from "lucide-react";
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
 * - Refined editorial architectural frame with warm obsidian-amber accent.
 * - Reflects live consent state from calcupdf_consent_v2 + Consent Mode v2 + GPC.
 * - Hidden on print via `no-print`.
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
  const isLeaderboard = variant === "leaderboard";
  const heightClass = isLeaderboard ? "min-h-[96px]" : "min-h-[248px]";

  const openPrivacySettings = () => {
    try {
      window.dispatchEvent(new Event("calcupdf-open-consent"));
    } catch {
      /* ignore */
    }
  };

  return (
    <aside
      data-ad-slot={slotId}
      aria-label={pl ? "Reklama" : "Advertisement"}
      className={`no-print w-full py-2 ${className}`}
    >
      {/* Editorial Section Label */}
      <div className="mb-2 flex items-center justify-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400 dark:text-[#7E899B]">
        <span
          className="h-px w-8 bg-gradient-to-r from-transparent to-slate-300 dark:to-white/15"
          aria-hidden="true"
        />
        <span>{pl ? "Reklama · Przestrzeń partnerska" : "Advertisement · Partner Space"}</span>
        <span
          className="h-px w-8 bg-gradient-to-l from-transparent to-slate-300 dark:to-white/15"
          aria-hidden="true"
        />
      </div>

      {/* Architectural Editorial Frame */}
      <div
        className={`relative overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/[0.09] bg-[linear-gradient(135deg,#ffffff_0%,#faf8f4_55%,#f6f1e7_100%)] dark:bg-[linear-gradient(135deg,#121720_0%,#0f131b_60%,#161822_100%)] shadow-[0_10px_28px_-22px_rgba(15,23,42,0.28)] ${heightClass}`}
      >
        {/* Subtle top hairline gold accent */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-transparent via-amber-500/70 to-transparent"
        />

        {/* Subtle geometric studio grid watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.14] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px]"
        />

        <div
          className={`relative flex w-full ${
            isLeaderboard
              ? "flex-col items-start justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center sm:px-6"
              : "h-full min-h-[244px] flex-col items-center justify-center gap-4 px-6 py-6 text-center"
          }`}
        >
          {/* Left / Main Identity & Status */}
          <div
            className={`flex ${
              isLeaderboard
                ? "items-start sm:items-center gap-3.5 text-left"
                : "flex-col items-center gap-3 text-center"
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-300/60 dark:border-[#DFA44C]/35 bg-slate-950 shadow-xs">
              <Image
                src="/icon-96.png"
                alt="CalcuPDF"
                width={40}
                height={40}
                unoptimized
                className="h-full w-full object-cover"
              />
            </div>

            <div className="max-w-xl space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-extrabold tracking-tight text-slate-900 dark:text-[#F4F5F7]">
                <span>
                  {pl
                    ? "Przestrzeń reklamowa wspierająca rozwój CalcuPDF"
                    : "Partner ad placement supporting CalcuPDF"}
                </span>
                <span className="text-[11px] font-semibold text-amber-700 dark:text-[#E4AB52]">
                  · Google AdSense
                </span>
              </div>
              <p className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-slate-600 dark:text-[#9CA6B8]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {consent === "all"
                    ? pl
                      ? "Zgoda reklamowa aktywna (Consent Mode v2) — responsywna jednostka pojawi się tutaj po weryfikacji konta."
                      : "Advertising consent active (Consent Mode v2) — responsive unit displays here once account verification completes."
                    : pl
                      ? "Cookies reklamowe są domyślnie wstrzymane (RODO / Consent Mode v2) do czasu Twojej decyzji."
                      : "Advertising cookies remain paused by default (GDPR / Consent Mode v2) until you choose to enable them."}
                </span>
              </p>
            </div>
          </div>

          {/* Right / Privacy Control Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={openPrivacySettings}
              className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200/90 dark:border-white/15 bg-white/90 dark:bg-[#141923] px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-[#DCE2EC] shadow-xs transition-colors hover:border-amber-400 hover:text-slate-950 dark:hover:border-[#E4AB52] dark:hover:text-white cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
              {pl ? "Ustawienia prywatności" : "Privacy preferences"}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
