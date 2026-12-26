"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Calculator,
  Clock,
  FileText,
  Monitor,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { Lang } from "@/lib/i18n";
import {
  getSuggestedToolIds,
  loadToolPreferences,
  saveToolPreferences,
  TOOL_BY_ID,
  TOOL_PREFS_EVENT,
  ToolPreferencesState,
  DEFAULT_TOOL_PREFERENCES,
  toggleFavoriteToolInState,
  recordToolUsageInState,
} from "@/lib/toolPreferences";
import { loadRecentTools, RecentToolEntry } from "@/lib/recentTools";

interface HomeRetentionStripProps {
  lang: Lang;
  onJumpToAnchor?: (anchorId: string) => void;
  onOpenSection?: (section: string) => void;
}

/**
 * Local-First Retention & Guidance Strip for the CalcuPDF Homepage:
 * 1. Dismissible Fox Onboarding Guide (4 clear first-visit entry points)
 * 2. Favorite Tools (starred) + Recently Used Tools + Gentle Local Personalization toggle
 */
export function HomeRetentionStrip({
  lang,
  onJumpToAnchor,
  onOpenSection,
}: HomeRetentionStripProps) {
  const pl = lang === "pl";
  const [hydrated, setHydrated] = useState(false);
  const [prefs, setPrefs] = useState<ToolPreferencesState>(DEFAULT_TOOL_PREFERENCES);
  const [recentTools, setRecentTools] = useState<RecentToolEntry[]>([]);

  useEffect(() => {
    const sync = () => {
      setPrefs(loadToolPreferences());
      setRecentTools(loadRecentTools());
      setHydrated(true);
    };
    sync();
    window.addEventListener(TOOL_PREFS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(TOOL_PREFS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  if (!hydrated) return null;

  const favoriteTools = prefs.favoriteToolIds
    .map((id) => TOOL_BY_ID[id])
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const suggestedTools = getSuggestedToolIds(prefs, 4)
    .map((id) => TOOL_BY_ID[id])
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const handleDismissGuide = () => {
    const next = { ...prefs, foxGuideDismissed: true };
    setPrefs(next);
    saveToolPreferences(next);
  };

  const handleRestoreGuide = () => {
    const next = { ...prefs, foxGuideDismissed: false };
    setPrefs(next);
    saveToolPreferences(next);
  };

  const handleTogglePersonalization = () => {
    const next = {
      ...prefs,
      personalizationEnabled: !prefs.personalizationEnabled,
    };
    setPrefs(next);
    saveToolPreferences(next);
  };

  const handleToggleFavorite = (toolId: string) => {
    const next = toggleFavoriteToolInState(prefs, toolId);
    setPrefs(next);
    saveToolPreferences(next);
  };

  const handleRecordVisit = (toolId: string) => {
    const next = recordToolUsageInState(prefs, toolId);
    setPrefs(next);
    saveToolPreferences(next);
  };

  const showQuickBar =
    favoriteTools.length > 0 ||
    recentTools.length > 0 ||
    suggestedTools.length > 0;

  return (
    <div className="mt-6 space-y-4">
      {/* 1. Dismissible Fox Onboarding Guide */}
      {!prefs.foxGuideDismissed && (
        <section
          aria-label={pl ? "Przewodnik Liska po CalcuPDF" : "Fox guide to CalcuPDF"}
          className="rounded-2xl border border-[#E98636]/30 bg-gradient-to-r from-[#FFFDF9] via-white to-[#FAF8F4] p-4 sm:p-5 shadow-[0_10px_28px_-22px_rgba(32,37,43,0.18)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F4] border border-[#20252B]/10 overflow-hidden">
                <img
                  src="/assets/fox-scenes/fox-scene-documents.jpg"
                  alt="Lisek CalcuPDF"
                  width={48}
                  height={48}
                  className="h-11 w-11 object-contain mix-blend-multiply animate-fox-scene-float"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                  {pl ? "Przewodnik Liska · Szybki start" : "Fox Guide · Quick Start"}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold text-[#20252B] leading-snug">
                  {pl
                    ? "Gdzie zaczniesz dzisiaj? Wybierz moduł lub wyłącz podpowiedzi."
                    : "Where would you like to start today?"}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismissGuide}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-white px-3 py-1.5 text-xs font-semibold text-[#4E5866] hover:border-[#20252B]/30 hover:text-[#20252B] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pl ? "Nie pokazuj ponownie" : "Don't show again"}</span>
            </button>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => onJumpToAnchor?.("generatory-dokumentow")}
              className="group flex items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-white px-3.5 py-2.5 text-left hover:border-[#E98636] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#20252B] truncate">
                    {pl ? "1. Utwórz dokument A4" : "1. Create A4 Document"}
                  </p>
                  <p className="text-[11px] text-[#4E5866] truncate">
                    {pl ? "Oferty, faktury VAT, CMR, umowy" : "Quotes, invoices, CMR, contracts"}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#A94D0E] transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={() => onJumpToAnchor?.("kalkulatory-sekcja")}
              className="group flex items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-white px-3.5 py-2.5 text-left hover:border-[#E98636] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Calculator className="h-4 w-4 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#20252B] truncate">
                    {pl ? "2. Policz koszty i materiały" : "2. Run Calculators"}
                  </p>
                  <p className="text-[11px] text-[#4E5866] truncate">
                    {pl ? "Marża, płytki, farba, transport" : "Margin, tiles, paint, freight"}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#A94D0E] transition-transform group-hover:translate-x-0.5" />
            </button>

            <Link
              href="/asystenci-ai"
              className="group flex items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-white px-3.5 py-2.5 text-left hover:border-[#E98636] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Bot className="h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#20252B] truncate">
                    {pl ? "3. Otwórz Studio AI" : "3. Open AI Studio"}
                  </p>
                  <p className="text-[11px] text-[#4E5866] truncate">
                    {pl ? "Asystent z bazą wiedzy (25/100)" : "Knowledge AI assistant (25/100)"}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#A94D0E] transition-transform group-hover:translate-x-0.5" />
            </Link>

            <button
              type="button"
              onClick={() => onJumpToAnchor?.("moje-biurko")}
              className="group flex items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-white px-3.5 py-2.5 text-left hover:border-[#E98636] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Monitor className="h-4 w-4 shrink-0 text-[#20252B]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#20252B] truncate">
                    {pl ? "4. Zarządzaj w Moim Biurku" : "4. Open My Desk"}
                  </p>
                  <p className="text-[11px] text-[#4E5866] truncate">
                    {pl ? "Dokumenty, szablony i kopie" : "Documents, templates & backups"}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#A94D0E] transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </section>
      )}

      {/* 2. Favorites + Recently Used + Local Personalization Bar */}
      {showQuickBar && (
        <section
          aria-label={pl ? "Ulubione i ostatnio używane narzędzia" : "Favorites and recently used tools"}
          className="rounded-2xl border border-[#20252B]/10 bg-white p-4 sm:p-5 shadow-[0_10px_24px_-20px_rgba(32,37,43,0.14)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#20252B]">
                <Star className="h-3.5 w-3.5 fill-[#E98636] text-[#E98636]" aria-hidden="true" />
                <span>
                  {pl ? "Ulubione i ostatnio używane" : "Favorites & Recently Used"}
                </span>
              </span>
              <span className="text-[11px] text-[#6B7482]">
                {pl ? "Zapisane lokalnie na tym urządzeniu" : "Stored locally on this device"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {prefs.foxGuideDismissed && (
                <button
                  type="button"
                  onClick={handleRestoreGuide}
                  className="text-[11px] font-semibold text-[#4E5866] hover:text-[#20252B] underline underline-offset-2 cursor-pointer"
                >
                  {pl ? "Pokaż przewodnik Liska" : "Show Fox guide"}
                </button>
              )}
              <button
                type="button"
                onClick={handleTogglePersonalization}
                className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  prefs.personalizationEnabled
                    ? "border-[#1F4E4A]/30 bg-[#DCE8E6]/60 text-[#1F4E4A]"
                    : "border-[#20252B]/15 bg-[#FAF8F4] text-[#4E5866]"
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                <span>
                  {pl
                    ? `Personalizacja: ${prefs.personalizationEnabled ? "Wł." : "Wył."}`
                    : `Personalization: ${prefs.personalizationEnabled ? "On" : "Off"}`}
                </span>
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-3">
            {/* Favorites Row */}
            {favoriteTools.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A94D0E]">
                  {pl ? "Twoje ulubione (★)" : "Your Favorites (★)"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {favoriteTools.map((tool) => {
                    const content = (
                      <>
                        <span className="truncate font-bold text-[#20252B]">
                          {pl ? tool.titlePl : tool.titleEn}
                        </span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-[#A94D0E]" />
                      </>
                    );

                    return (
                      <div
                        key={tool.id}
                        className="inline-flex items-center rounded-xl border border-[#E98636]/45 bg-[#FDF5EC]/75 pr-1 text-xs shadow-[0_4px_12px_-10px_rgba(169,77,14,0.35)]"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(tool.id)}
                          aria-label={pl ? `Usuń ${tool.titlePl} z ulubionych` : `Remove ${tool.titleEn} from favorites`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-l-xl text-[#E98636] hover:bg-[#FAE9D5] cursor-pointer"
                        >
                          <Star className="h-3.5 w-3.5 fill-current" />
                        </button>
                        {tool.homeSection && onOpenSection ? (
                          <button
                            type="button"
                            onClick={() => {
                              handleRecordVisit(tool.id);
                              onOpenSection(tool.homeSection!);
                            }}
                            className="inline-flex min-h-[32px] items-center gap-1.5 px-2.5 py-1 hover:text-[#A94D0E] cursor-pointer"
                          >
                            {content}
                          </button>
                        ) : (
                          <Link
                            href={tool.href}
                            onClick={() => handleRecordVisit(tool.id)}
                            className="inline-flex min-h-[32px] items-center gap-1.5 px-2.5 py-1 hover:text-[#A94D0E]"
                          >
                            {content}
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recently Used & Frequently Suggested Row */}
            {(recentTools.length > 0 || suggestedTools.length > 0) && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4E5866]">
                  <Clock className="h-3 w-3 text-[#6B7482]" aria-hidden="true" />
                  <span>
                    {recentTools.length > 0
                      ? pl
                        ? "Ostatnio używane"
                        : "Recently Used"
                      : pl
                        ? "Najczęściej otwierane przez Ciebie"
                        : "Your Most Used"}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {recentTools.map((entry) => (
                    <Link
                      key={`recent-${entry.id}`}
                      href={entry.href}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#20252B] hover:border-[#E98636] hover:bg-white transition-colors"
                    >
                      <span>{pl ? entry.titlePl : entry.titleEn}</span>
                      <ArrowRight className="h-3 w-3 text-[#A94D0E]" />
                    </Link>
                  ))}
                  {prefs.personalizationEnabled &&
                    suggestedTools
                      .filter(
                        (s) => !recentTools.some((r) => r.href === s.href)
                      )
                      .map((tool) => (
                        <Link
                          key={`sug-${tool.id}`}
                          href={tool.href}
                          onClick={() => handleRecordVisit(tool.id)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#1F4E4A]/20 bg-[#DCE8E6]/35 px-3 py-1.5 text-xs font-semibold text-[#1F4E4A] hover:border-[#1F4E4A]/50 hover:bg-[#DCE8E6]/60 transition-colors"
                        >
                          <span>{pl ? tool.titlePl : tool.titleEn}</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
