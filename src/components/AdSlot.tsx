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
 * - Harmonized with CalcuPDF Studio Warm Canvas architectural frame.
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
      <div className="mb-2 flex items-center justify-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#646C76]">
        <span
          className="h-px w-8 bg-gradient-to-r from-transparent to-[#D8D1C6]"
          aria-hidden="true"
        />
        <span>{pl ? "Reklama · Przestrzeń partnerska" : "Advertisement · Partner Space"}</span>
        <span
          className="h-px w-8 bg-gradient-to-l from-transparent to-[#D8D1C6]"
          aria-hidden="true"
        />
      </div>

      {/* Architectural Editorial Frame */}
      <div
        className={`relative overflow-hidden rounded-2xl border border-[#D8D1C6] bg-[#FAF8F4] shadow-[0_10px_28px_-22px_rgba(32,37,43,0.18)] ${heightClass}`}
      >
        {/* Subtle top hairline accent */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#E98636]/75 to-transparent"
        />

        {/* Subtle geometric studio grid watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.28] bg-[radial-gradient(#D8D1C6_1px,transparent_1px)] [background-size:18px_18px]"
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
                ? "items-start gap-3.5 text-left sm:items-center"
                : "flex-col items-center gap-3 text-center"
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E98636]/55 bg-[#20252B] shadow-xs">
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
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-extrabold tracking-tight text-[#20252B]">
                <span>
                  {pl
                    ? "Przestrzeń reklamowa wspierająca rozwój CalcuPDF"
                    : "Partner ad placement supporting CalcuPDF"}
                </span>
                <span className="text-[11px] font-semibold text-[#A94D0E]">
                  · Google AdSense
                </span>
              </div>
              <p className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-[#5A626C]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F4E4A]" />
                <span>
                  {consent === "all"
                    ? pl
                      ? "Zgoda reklamowa aktywna (Consent Mode v2) - responsywna jednostka pojawi się tutaj po weryfikacji konta."
                      : "Advertising consent active (Consent Mode v2) - responsive unit displays here once account verification completes."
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
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8D1C6] bg-white px-3.5 py-1.5 text-[11.5px] font-bold text-[#20252B] shadow-xs transition-colors hover:border-[#A94D0E] hover:bg-[#FDF2E7]/60 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#A94D0E]" />
              {pl ? "Ustawienia prywatności" : "Privacy preferences"}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
