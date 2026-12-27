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
      <div className="rounded-3xl border border-[#20252B]/10 bg-white shadow-[0_14px_34px_-24px_rgba(32,37,43,0.12)] overflow-hidden">
        {/* Compact collapsible header bar */}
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
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 cursor-pointer select-none transition-colors hover:bg-[#FAF8F4]/75"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
              {user ? (
                <SlidersHorizontal className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-xs font-bold text-[#A94D0E] tabular-nums">
                  03.
                </span>
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#20252B]">
                  {pl ? "Konfiguratory Branżowe 3D → PDF" : "3D Industry Configurators → PDF"}
                </h2>
                <span className="text-xs font-medium text-[#6B7482]">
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
                <p className="mt-0.5 text-xs text-[#4E5866] truncate">
                  {pl
                    ? "Kuchnia i Meble · Okna i Rolety · Fotowoltaika i PC · Wykończenia Pod Klucz - opcja zamknięta (wymaga logowania)"
                    : "Kitchen & Cabinets · Windows & Blinds · Solar PV & Heat Pumps · Turnkey Fit-Outs - closed option (login required)"}
                </p>
              )}
            </div>
          </div>

          <span className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#20252B] whitespace-nowrap shrink-0">
            <Lock className="h-3.5 w-3.5 text-[#A94D0E]" />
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
              className={`h-3.5 w-3.5 text-[#A94D0E] transition-transform duration-200 motion-reduce:transition-none ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </span>
        </div>

        {/* Expanded 4-module list + compact 3D Architect Fox wing */}
        {expanded && (
          <div className="border-t border-[#20252B]/8 bg-[#FAF8F4] px-4 py-4 sm:px-6 sm:py-5">
            <div className="flex flex-col lg:flex-row lg:items-stretch gap-4">
              <div className="flex-1 min-w-0 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {CONFIGURATOR_MODULES.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <Link
                        key={mod.id}
                        href="/konfiguratory"
                        className="group flex flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-white p-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636] hover:shadow-sm motion-reduce:hover:translate-y-0"
                      >
                        <div>
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] text-[#20252B] transition-colors group-hover:border-[#E98636]/40 group-hover:bg-[#FDF1E5] group-hover:text-[#A94D0E]">
                              <Icon className="h-4 w-4" />
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A94D0E]">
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
                          <h3 className="text-sm font-bold text-[#20252B] group-hover:text-[#A94D0E] transition-colors">
                            {pl ? mod.titlePl : mod.titleEn}
                          </h3>
                          <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                            {pl ? mod.descPl : mod.descEn}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-white px-4 py-3">
                  <div className="flex items-center gap-2.5 text-xs text-[#4E5866]">
                    <Lock className="h-4 w-4 shrink-0 text-[#A94D0E]" />
                    <span>
                      {user
                        ? pl
                          ? "Jesteś zalogowany - otwórz strefę konfiguratorów 3D lub przypisane formularze firmowe."
                          : "You are signed in - open the 3D configurators zone or assigned company forms."
                        : pl
                          ? "Konfiguratory branżowe 3D to zamknięta strefa B2B. Wymagane jest logowanie uprawnionym kontem Google."
                          : "3D industry configurators are a closed B2B zone. Sign in with an authorized Google account to unlock."}
                    </span>
                  </div>
                  <Link
                    href="/konfiguratory"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#323A44] whitespace-nowrap shrink-0"
                  >
                    {!user && <Lock className="h-3.5 w-3.5 text-[#E98636]" />}
                    <span>
                      {user
                        ? pl
                          ? "Otwórz strefę 3D"
                          : "Open 3D Zone"
                        : pl
                          ? "Przejdź do logowania"
                          : "Go to Sign In"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#E98636]" />
                  </Link>
                </div>
              </div>

              {/* Compact right Architect 3D Fox accent (kept intentionally small) */}
              <div className="hidden sm:flex shrink-0 items-end justify-center lg:w-[162px] xl:w-[174px] lg:border-l lg:border-[#20252B]/8 lg:pl-3 bg-[#FAF8F4]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-scenes/fox-scene-configurators.jpg"
                  alt={
                    pl
                      ? "Lisek CalcuPDF z projektem 3D i tabletem konfiguratora"
                      : "CalcuPDF Fox with 3D blueprint scroll and configurator tablet"
                  }
                  width={760}
                  height={1100}
                  loading="lazy"
                  decoding="async"
                  className="w-[110px] sm:w-[122px] lg:w-[132px] xl:w-[142px] h-auto object-contain mix-blend-multiply select-none pointer-events-none"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
