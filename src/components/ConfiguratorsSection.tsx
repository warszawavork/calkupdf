"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  ArrowRight,
  ChevronDown,
  Home,
  LayoutGrid,
  Lock,
  SlidersHorizontal,
  Sun,
  Wrench,
} from "lucide-react";
import { IndustryConfigurator } from "@/components/IndustryConfigurator";
import { Lang } from "@/lib/i18n";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";

interface ConfiguratorsSectionProps {
  lang?: Lang;
  standalone?: boolean;
}

const CONFIGURATOR_MODULES = [
  {
    id: "kitchen",
    icon: LayoutGrid,
    titlePl: "Kuchnia i Meble 3D",
    titleEn: "Kitchen & Cabinets 3D",
    descPl: "Zabudowy, fronty, blaty i AGD z automatycznym przeniesieniem do wyceny PDF.",
    descEn: "Cabinets, fronts, countertops, and appliances with 1-click PDF quote export.",
  },
  {
    id: "windows",
    icon: Home,
    titlePl: "Okna, Drzwi i Rolety",
    titleEn: "Windows, Doors & Blinds",
    descPl: "Konfiguracja wymiarów, pakietów szybowych, kolorów profili i montażu.",
    descEn: "Dimensions, glazing specs, frame colors, and installation pricing.",
  },
  {
    id: "solar",
    icon: Sun,
    titlePl: "Fotowoltaika i Pompy Ciepła",
    titleEn: "Solar PV & Heat Pumps",
    descPl: "Dobór mocy kWp, falownika, magazynu energii i szacunkowego uzysku.",
    descEn: "kWp sizing, inverter, battery storage, and estimated annual yield.",
  },
  {
    id: "turnkey",
    icon: Wrench,
    titlePl: "Wykończenia Pod Klucz",
    titleEn: "Turnkey Fit-Outs",
    descPl: "Pakiety wykończeniowe za m², robocizna i zestawienie materiałów dla inwestora.",
    descEn: "Per-m² finishing packages, labor scope, and bill of materials.",
  },
] as const;

export function ConfiguratorsSection({
  lang = "pl",
  standalone = false,
}: ConfiguratorsSectionProps) {
  const pl = lang === "pl";
  const [user, setUser] = useState<User | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (standalone || !isFirebaseConfigured()) return;
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState((u) => {
      if (active) setUser(u);
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [standalone]);

  if (standalone) {
    return <IndustryConfigurator lang={lang} />;
  }

  return (
    <section
      id="konfiguratory"
      className="mt-6 scroll-mt-32 sm:scroll-mt-24"
    >
      <div className="rounded-3xl border border-slate-200/90 dark:border-white/[0.09] bg-white dark:bg-[#10141B] card-3d overflow-hidden">
        {/* Compact collapsible header bar matching 04. Biała Lista VAT */}
        <div
          role="button"
          tabIndex={0}
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setExpanded((prev) => !prev);
            }
          }}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 cursor-pointer select-none transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-950 dark:bg-[#DFA44C]/14 dark:ring-1 dark:ring-[#DFA44C]/30 text-amber-400 dark:text-[#E4AB52]">
              {user ? (
                <SlidersHorizontal className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-xs font-bold text-amber-700 dark:text-[#E4AB52] tabular-nums">
                  03.
                </span>
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
                  {pl ? "Konfiguratory Branżowe 3D → PDF" : "3D Industry Configurators → PDF"}
                </h2>
                <span className="text-xs font-medium text-slate-500 dark:text-[#9CA6B8]">
                  ·{" "}
                  {user
                    ? pl
                      ? "4 moduły B2B · Zalogowano"
                      : "4 B2B modules · Signed in"
                    : pl
                      ? "Wymaga logowania · 4 moduły B2B"
                      : "Login required · 4 B2B modules"}
                </span>
              </div>
              {!expanded && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-[#9CA6B8] truncate">
                  {pl
                    ? "Kuchnia i Meble · Okna i Rolety · Fotowoltaika i PC · Wykończenia Pod Klucz — opcja zamknięta (wymaga logowania)"
                    : "Kitchen & Cabinets · Windows & Blinds · Solar PV & Heat Pumps · Turnkey Fit-Outs — closed option (login required)"}
                </p>
              )}
            </div>
          </div>

          <span className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#141923] px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-[#DCE2EC] whitespace-nowrap shrink-0">
            <Lock className="h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52]" />
            <span>
              {expanded
                ? pl
                  ? "Zwiń"
                  : "Collapse"
                : pl
                  ? "Rozwiń konfiguratory"
                  : "Show configurators"}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-amber-600 dark:text-[#E4AB52] transition-transform duration-200 ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </span>
        </div>

        {/* Expanded 4-module list + clear login / private B2B access CTA */}
        {expanded && (
          <div className="border-t border-slate-100 dark:border-white/[0.07] bg-slate-50/45 dark:bg-[#0D1118] px-4 py-4 sm:px-6 sm:py-5 space-y-4 animate-fade-in">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {CONFIGURATOR_MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <Link
                    key={mod.id}
                    href="/konfiguratory"
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-sm"
                  >
                    <div>
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50 text-slate-800 transition-colors group-hover:border-amber-300 group-hover:bg-amber-50 group-hover:text-amber-700">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                          {!user && <Lock className="h-3 w-3 shrink-0" />}
                          <span>
                            {user
                              ? pl
                                ? "Dostępne"
                                : "Open"
                              : pl
                                ? "Wymaga logowania"
                                : "Login required"}
                          </span>
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-950 dark:text-[#F6F5F2] group-hover:text-amber-800 transition-colors">
                        {pl ? mod.titlePl : mod.titleEn}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 dark:text-[#9CA6B8] leading-relaxed">
                        {pl ? mod.descPl : mod.descEn}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#141923] px-4 py-3">
              <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-[#9CA6B8]">
                <Lock className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {user
                    ? pl
                      ? "Jesteś zalogowany — otwórz strefę konfiguratorów 3D lub przypisane formularze firmowe."
                      : "You are signed in — open the 3D configurators zone or assigned company forms."
                    : pl
                      ? "Konfiguratory branżowe 3D to zamknięta strefa B2B. Wymagane jest logowanie uprawnionym kontem Google."
                      : "3D industry configurators are a closed B2B zone. Sign in with an authorized Google account to unlock."}
                </span>
              </div>
              <Link
                href="/konfiguratory"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E9C37E] dark:to-[#C98930] px-4 py-2 text-xs font-bold text-white dark:text-[#090B0F] transition-colors hover:bg-amber-600 whitespace-nowrap shrink-0"
              >
                {!user && <Lock className="h-3.5 w-3.5 text-amber-400" />}
                <span>
                  {user
                    ? pl
                      ? "Otwórz strefę 3D"
                      : "Open 3D Zone"
                    : pl
                      ? "Przejdź do logowania"
                      : "Go to Sign In"}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-amber-400" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
