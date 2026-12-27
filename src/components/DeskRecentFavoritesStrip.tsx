"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, SlidersHorizontal, Star, X } from "lucide-react";
import type { Lang } from "@/lib/i18n";
import {
  DEFAULT_TOOL_PREFERENCES,
  getSuggestedToolIds,
  loadToolPreferences,
  recordToolUsageInState,
  saveToolPreferences,
  TOOL_BY_ID,
  TOOL_PREFS_EVENT,
  toggleFavoriteToolInState,
  ToolPreferencesState,
} from "@/lib/toolPreferences";
import { loadRecentTools, RecentToolEntry } from "@/lib/recentTools";

interface DeskRecentFavoritesStripProps {
  lang: Lang;
}

const DEFAULT_FALLBACK_SHORTCUTS = [
  { href: "/generator-ofert", labelPl: "Generator Ofert A4", labelEn: "A4 Quote Generator" },
  { href: "/generator-faktur", labelPl: "Faktura VAT + KSeF", labelEn: "VAT Invoice + KSeF" },
  { href: "/kalkulator-marzy-vat", labelPl: "Kalkulator Marży i VAT", labelEn: "Margin & VAT Calculator" },
  { href: "/asystenci-ai", labelPl: "Studio Asystentów AI", labelEn: "AI Assistants Studio" },
] as const;

/**
 * Scandinavian color-separated "Ostatnio używane i ulubione" strip inside Moje Biurko.
 * Harmonizes warm sand/oat & soft sage surfaces with the perched Roof Fox and pill navbar.
 */
export function DeskRecentFavoritesStrip({ lang }: DeskRecentFavoritesStripProps) {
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
    const timer = window.setTimeout(sync, 0);
    window.addEventListener(TOOL_PREFS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(timer);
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

  const handleTogglePersonalization = () => {
    const next = {
      ...prefs,
      personalizationEnabled: !prefs.personalizationEnabled,
    };
    setPrefs(next);
    saveToolPreferences(next);
  };

  const handleUnstar = (toolId: string) => {
    const next = toggleFavoriteToolInState(prefs, toolId);
    setPrefs(next);
    saveToolPreferences(next);
  };

  const handleTrackVisit = (toolId: string) => {
    const next = recordToolUsageInState(prefs, toolId);
    setPrefs(next);
    saveToolPreferences(next);
  };

  const hasRecentOrSuggested = recentTools.length > 0 || suggestedTools.length > 0;

  return (
    <div
      aria-label={pl ? "Ostatnio używane i ulubione narzędzia" : "Recently used and favorite tools"}
      className="border-b border-[#20252B]/10 dark:border-white/[0.08] bg-gradient-to-r from-[#F3ECE1] via-[#F7F3EC] to-[#EDF4F2] dark:from-[#141A24] dark:via-[#121720] dark:to-[#101C1B] px-5 py-3.5 sm:px-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E98636]/35 bg-white/90 px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[#A94D0E] shadow-[0_2px_6px_-4px_rgba(32,37,43,0.16)]">
            <Star className="h-3 w-3 fill-[#E98636] text-[#E98636]" aria-hidden="true" />
            <span>{pl ? "Ostatnio używane i ulubione" : "Recent & Favorites"}</span>
          </span>
          <span className="hidden sm:inline text-[11px] font-medium text-[#5B6470] dark:text-[#9CA6B8]">
            {pl ? "Zapisane lokalnie na tym urządzeniu" : "Saved locally on this device"}
          </span>
        </div>

        <button
          type="button"
          onClick={handleTogglePersonalization}
          aria-pressed={prefs.personalizationEnabled}
          className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
            prefs.personalizationEnabled
              ? "border-[#1F4E4A]/30 bg-[#DCE8E6]/90 text-[#1F4E4A] hover:bg-[#DCE8E6]"
              : "border-[#20252B]/12 bg-white/80 text-[#5B6470] hover:text-[#20252B]"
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

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {/* Favorite starred pills */}
        {favoriteTools.map((tool) => (
          <div
            key={`fav-${tool.id}`}
            className="group inline-flex items-center rounded-full border border-[#E98636]/45 bg-[#FFFBF5] pl-3 pr-1.5 py-1 shadow-[0_2px_8px_-6px_rgba(169,77,14,0.28)] transition-all hover:border-[#E98636] hover:bg-white"
          >
            <Link
              href={tool.href}
              onClick={() => handleTrackVisit(tool.id)}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#20252B] hover:text-[#A94D0E]"
            >
              <Star className="h-3 w-3 fill-[#E98636] text-[#E98636]" aria-hidden="true" />
              <span>{pl ? tool.titlePl : tool.titleEn}</span>
            </Link>
            <button
              type="button"
              onClick={() => handleUnstar(tool.id)}
              aria-label={pl ? `Usuń z ulubionych: ${tool.titlePl}` : `Remove favorite: ${tool.titleEn}`}
              className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full text-[#8B6B4A] hover:bg-[#FDF1E5] hover:text-[#A94D0E] cursor-pointer"
            >
              <X className="h-2.5 w-2.5" aria-hidden="true" />
            </button>
          </div>
        ))}

        {/* Recently used tools */}
        {recentTools.slice(0, 5).map((item) => (
          <Link
            key={`recent-${item.href}`}
            href={item.href}
            className="group inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/10 bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#20252B] shadow-[0_2px_8px_-6px_rgba(32,37,43,0.16)] transition-all hover:-translate-y-0.5 hover:border-[#1F4E4A]/45 hover:bg-white"
          >
            <Clock className="h-3 w-3 text-[#1F4E4A]" aria-hidden="true" />
            <span>{pl ? item.titlePl : item.titleEn}</span>
            <ArrowRight className="h-3 w-3 text-[#6B7482] transition-transform group-hover:translate-x-0.5 group-hover:text-[#A94D0E]" aria-hidden="true" />
          </Link>
        ))}

        {/* Personalized suggestions if no recents */}
        {recentTools.length === 0 &&
          suggestedTools.map((tool) => (
            <Link
              key={`sug-${tool.id}`}
              href={tool.href}
              onClick={() => handleTrackVisit(tool.id)}
              className="group inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/10 bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#20252B] shadow-[0_2px_8px_-6px_rgba(32,37,43,0.16)] transition-all hover:-translate-y-0.5 hover:border-[#E98636] hover:bg-white"
            >
              <span>{pl ? tool.titlePl : tool.titleEn}</span>
              <ArrowRight className="h-3 w-3 text-[#A94D0E] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          ))}

        {/* Calm Scandinavian starter pills when user has neither favorites nor history yet */}
        {favoriteTools.length === 0 &&
          !hasRecentOrSuggested &&
          DEFAULT_FALLBACK_SHORTCUTS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/10 bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#20252B] shadow-[0_2px_8px_-6px_rgba(32,37,43,0.16)] transition-all hover:-translate-y-0.5 hover:border-[#E98636] hover:bg-white"
            >
              <span>{pl ? item.labelPl : item.labelEn}</span>
              <ArrowRight className="h-3 w-3 text-[#A94D0E] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          ))}
      </div>
    </div>
  );
}
