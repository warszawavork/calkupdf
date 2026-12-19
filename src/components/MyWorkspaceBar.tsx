"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  FileText,
  Calculator,
  ArrowUpRight,
  X,
  Plus,
  Receipt,
  Car,
  Grid2x2,
  Wallet,
} from "lucide-react";
import {
  loadWorkspaceShortcuts,
  WorkspaceShortcut,
} from "@/lib/workspaceShortcuts";
import { STORAGE_KEY_HISTORY, STORAGE_KEY_STYLES_LIST } from "@/types/offer";
import { Lang } from "@/lib/i18n";

interface MyWorkspaceBarProps {
  lang: Lang;
}

/**
 * Always-visible interactive "Twoje Biuro" ecosystem command bar on Start.
 * - For new visitors: displays 1-click quick launchers (+ Oferta, + Faktura, + Umowa Auta, + Płytki 3D, + Wynagrodzenia)
 * - Once the user saves styles, offers, car details, fuel log, or house budget:
 *   their personal shortcuts appear right here for instant 1-click access.
 */
export function MyWorkspaceBar({ lang }: MyWorkspaceBarProps) {
  const [shortcuts, setShortcuts] = useState<WorkspaceShortcut[]>([]);

  useEffect(() => {
    setShortcuts(loadWorkspaceShortcuts());
  }, []);

  const removeShortcut = (item: WorkspaceShortcut) => {
    try {
      if (item.kind === "style") {
        const rawId = item.id.replace("style-", "");
        const raw = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
        if (raw) {
          const next = JSON.parse(raw).filter(
            (s: { id: string }) => s.id !== rawId
          );
          localStorage.setItem(STORAGE_KEY_STYLES_LIST, JSON.stringify(next));
        }
      } else if (item.kind === "offer") {
        const rawId = item.id.replace("offer-", "");
        const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
        if (raw) {
          const next = JSON.parse(raw).filter(
            (o: { id: string }) => o.id !== rawId
          );
          localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
        }
      }
    } catch {
      /* ignore */
    }
    setShortcuts(loadWorkspaceShortcuts());
  };

  const quickActions =
    lang === "pl"
      ? [
          { label: "Nowa Oferta A4", href: "/generator-ofert", icon: Plus, accent: true },
          { label: "Faktura VAT", href: "/generator-faktur", icon: Receipt },
          { label: "Umowa Auta", href: "/umowa-kupna-sprzedazy-samochodu", icon: Car },
          { label: "Płytki 3D", href: "/kalkulator-plytek", icon: Grid2x2 },
          { label: "Wynagrodzenia", href: "/kalkulator-wynagrodzen", icon: Wallet },
        ]
      : [
          { label: "New A4 Quote", href: "/generator-ofert", icon: Plus, accent: true },
          { label: "VAT Invoice", href: "/generator-faktur", icon: Receipt },
          { label: "Car Contract", href: "/umowa-kupna-sprzedazy-samochodu", icon: Car },
          { label: "3D Tiles", href: "/kalkulator-plytek", icon: Grid2x2 },
          { label: "Salary PL", href: "/kalkulator-wynagrodzen", icon: Wallet },
        ];

  return (
    <section id="moje-biurko" className="mb-6 scroll-mt-24 animate-fade-in">
      <div className="obsidian-2k27 relative overflow-hidden rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 text-white ring-1 ring-inset ring-white/10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-amber-500/20 blur-2xl"
        />

        {/* Header Row */}
        <div className="relative mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              {shortcuts.length > 0
                ? lang === "pl"
                  ? "Moje Biurko · Zapisane skróty i szybki start"
                  : "My Desk · Saved Shortcuts & Quick Start"
                : lang === "pl"
                  ? "Moje Biurko · Szybki Start"
                  : "My Desk · Quick Launch"}
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            {shortcuts.length > 0
              ? lang === "pl"
                ? `${shortcuts.length} zapisanych lokalnie`
                : `${shortcuts.length} saved locally`
              : lang === "pl"
                ? "Zapisz własny styl lub ofertę — pojawią się tutaj automatycznie"
                : "Save any style or offer — your shortcuts will appear here"}
          </span>
        </div>

        {/* Interactive Quick-Launch Row (always visible for every visitor) */}
        <div className="relative flex flex-wrap items-center gap-2">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.href}
                href={act.href}
                className={`group inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  act.accent
                    ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm hover:from-amber-600 hover:to-orange-600"
                    : "border border-white/15 bg-white/10 text-white hover:border-amber-400/60 hover:bg-white/20"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{act.label}</span>
              </Link>
            );
          })}

          {/* Personal Saved Shortcuts (when user has saved styles/offers/car/calcs) */}
          {shortcuts.length > 0 && (
            <>
              <span className="hidden sm:inline-block h-5 w-px bg-white/15 mx-1" />
              {shortcuts.map((item) => (
                <div
                  key={item.id}
                  className="inline-flex items-center overflow-hidden rounded-xl border border-amber-400/30 bg-amber-500/10 text-xs font-semibold text-amber-100 transition-all hover:border-amber-400/70"
                >
                  <Link
                    href={item.href}
                    className="group inline-flex items-center gap-2 px-3 py-1.5 hover:bg-white/10"
                  >
                    {item.kind === "style" ? (
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/60"
                        style={{
                          backgroundColor: item.accentColor || "#F59E0B",
                        }}
                      />
                    ) : item.kind === "offer" ? (
                      <FileText className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    ) : (
                      <Calculator className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}

                    <span className="max-w-[160px] truncate">{item.label}</span>

                    <ArrowUpRight className="h-3.5 w-3.5 text-amber-300/70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-300" />
                  </Link>

                  {(item.kind === "style" || item.kind === "offer") && (
                    <button
                      type="button"
                      onClick={() => removeShortcut(item)}
                      title={lang === "pl" ? "Usuń skrót" : "Remove shortcut"}
                      className="border-l border-white/10 px-2 py-1.5 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
