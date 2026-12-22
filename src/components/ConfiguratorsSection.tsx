"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import { ArrowRight, Blinds, ChefHat, KeyRound, Lock, SlidersHorizontal, SunMedium } from "lucide-react";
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
    code: "01",
    icon: ChefHat,
    iconTint:
      "border-amber-200/90 bg-amber-50/85 text-amber-700 group-hover:border-amber-400 group-hover:bg-amber-600 group-hover:text-white",
    hoverBorder: "hover:border-amber-400/85",
    codeColor: "text-amber-700",
    titlePl: "Konfigurator Kuchni i Mebli na Wymiar",
    titleEn: "Custom Kitchen & Cabinetry Configurator",
    descPl:
      "Układ szafek L/U/wyspa w 3D, fronty, blaty i okucia — szybka specyfikacja oraz wycena montażu gotowa do oferty PDF.",
    descEn:
      "3D L/U/island layouts, fronts, countertops, and hardware — specification and quote ready for A4 PDF export.",
  },
  {
    id: "windows",
    code: "02",
    icon: Blinds,
    iconTint:
      "border-sky-200/90 bg-sky-50/85 text-sky-700 group-hover:border-sky-500 group-hover:bg-sky-700 group-hover:text-white",
    hoverBorder: "hover:border-sky-400/85",
    codeColor: "text-sky-700",
    titlePl: "Konfigurator Okien, Drzwi i Rolet",
    titleEn: "Windows, Doors & Shutters Configurator",
    descPl:
      "Podgląd 3D elewacji, pakiety 3-szybowe, drzwi tarasowe HST i rolety zewnętrzne z podsumowaniem do druku A4.",
    descEn:
      "3D facade preview, glazing, HST patio doors, exterior shutters, and installation summary for A4 quotes.",
  },
  {
    id: "solar",
    code: "03",
    icon: SunMedium,
    iconTint:
      "border-emerald-200/90 bg-emerald-50/85 text-emerald-700 group-hover:border-emerald-500 group-hover:bg-emerald-700 group-hover:text-white",
    hoverBorder: "hover:border-emerald-400/85",
    codeColor: "text-emerald-700",
    titlePl: "Konfigurator Fotowoltaiki i Pomp Ciepła",
    titleEn: "Solar PV & Heat Pump Configurator",
    descPl:
      "Model 3D dachu z panelami PV, magazynem energii i pompą ciepła wraz z okresem zwrotu w raporcie PDF.",
    descEn:
      "3D roof array sizing, battery storage, heat pump unit, and ROI payback formatted cleanly for clients.",
  },
  {
    id: "turnkey",
    code: "04",
    icon: KeyRound,
    iconTint:
      "border-indigo-200/90 bg-indigo-50/85 text-indigo-700 group-hover:border-indigo-500 group-hover:bg-indigo-700 group-hover:text-white",
    hoverBorder: "hover:border-indigo-400/85",
    codeColor: "text-indigo-700",
    titlePl: "Konfigurator Wykończenia Pod Klucz",
    titleEn: "Turnkey Interior Fit-Out Configurator",
    descPl:
      "Wybór standardu prac, metrażu i zakresu pomieszczeń w 3D przekładany 1 kliknięciem na kosztorys A4.",
    descEn:
      "Select finish tier, floor area, and room scope in 3D — converted into a structured A4 client estimate.",
  },
] as const;

export function ConfiguratorsSection({
  lang = "pl",
  standalone = false,
}: ConfiguratorsSectionProps) {
  const pl = lang === "pl";
  const [user, setUser] = useState<User | null>(null);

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

  // Completely hidden from unauthenticated guests
  if (!user) {
    return null;
  }

  return (
    <section
      id="konfiguratory"
      className="mt-10 sm:mt-12 scroll-mt-32 sm:scroll-mt-24 card-3d rounded-3xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#10141B] p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-white/[0.07] pb-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 dark:bg-[#DFA44C]/14 dark:ring-1 dark:ring-[#DFA44C]/30 text-amber-400 dark:text-[#E4AB52] shadow-[0_8px_18px_-10px_rgba(15,23,42,0.45)] dark:shadow-none">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="text-xs font-bold text-amber-700 dark:text-[#E4AB52] tabular-nums">
                03.
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950">
                {pl ? "Konfiguratory Branżowe 3D → PDF" : "3D Industry Configurators → PDF"}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                <Lock className="h-3 w-3 text-amber-700" />
                {pl ? "Dostęp prywatny (Logowanie)" : "Private Access (Login)"}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {pl
                ? "Dedykowane konfiguratory 3D są obecnie zamknięte dla gości — dostęp po zalogowaniu uprawnionym kontem Google firmy."
                : "Custom 3D configurators are locked for public visitors — sign in with an authorized company Google account to enter."}
            </p>
          </div>
        </div>

        <Link
          href="/konfiguratory"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-600 whitespace-nowrap shrink-0"
        >
          <Lock className="h-3.5 w-3.5 text-amber-400" />
          <span>{pl ? "Zaloguj się do konfiguratora" : "Sign in to Configurator"}</span>
          <ArrowRight className="h-3.5 w-3.5 text-amber-400" />
        </Link>
      </div>

      <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-700">
          <Lock className="h-5 w-5" />
        </div>
        <h3 className="text-base sm:text-lg font-extrabold text-slate-950">
          {pl ? "Opcja zamknięta — wymaga logowania" : "Option closed — login required"}
        </h3>
        <p className="mt-1.5 max-w-md text-xs sm:text-sm text-slate-600 leading-relaxed">
          {pl
            ? "Dostęp do dedykowanych konfiguratorów firmowych jest dostępny wyłącznie po zalogowaniu uprawnionym kontem."
            : "Access to dedicated company configurators is available only after signing in with an authorized account."}
        </p>
        <Link
          href="/konfiguratory"
          className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-950 px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-600"
        >
          <Lock className="h-3.5 w-3.5 text-amber-400" />
          <span>{pl ? "Przejdź do logowania" : "Go to login"}</span>
          <ArrowRight className="h-3.5 w-3.5 text-amber-400" />
        </Link>
      </div>
    </section>
  );
}
