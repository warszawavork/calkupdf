"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import { ArrowRight, Lock, SlidersHorizontal } from "lucide-react";
import { IndustryConfigurator } from "@/components/IndustryConfigurator";
import { Lang } from "@/lib/i18n";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";

interface ConfiguratorsSectionProps {
  lang?: Lang;
  standalone?: boolean;
}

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

  return (
    <section
      id="konfiguratory"
      className="mt-6 scroll-mt-32 sm:scroll-mt-24 rounded-2xl border border-slate-200/90 dark:border-white/[0.09] bg-white/95 dark:bg-[#10141B]/95 px-4 py-3.5 sm:px-5 shadow-[0_8px_20px_-16px_rgba(15,23,42,0.12)] dark:shadow-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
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
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
                {pl ? "Konfiguratory Branżowe 3D → PDF" : "3D Industry Configurators → PDF"}
              </h2>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-[#9CA6B8]">
                · {pl ? "Strefa prywatna B2B" : "Private B2B zone"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-[#9CA6B8] truncate">
              {user
                ? pl
                  ? "Otwórz przypisane konfiguratory firmowe 3D lub formularze wycen online."
                  : "Open your assigned private 3D company configurators or quote forms."
                : pl
                  ? "Dedykowane konfiguratory firmowe dostępne po zalogowaniu uprawnionym kontem Google."
                  : "Dedicated company configurators available after signing in with an authorized Google account."}
            </p>
          </div>
        </div>

        <Link
          href="/konfiguratory"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E9C37E] dark:to-[#C98930] px-3.5 py-2 text-xs font-bold text-white dark:text-[#090B0F] transition-colors hover:bg-amber-600 dark:hover:brightness-105 whitespace-nowrap shrink-0"
        >
          {!user && <Lock className="h-3.5 w-3.5 text-amber-400 dark:text-[#090B0F]" />}
          <span>
            {user
              ? pl
                ? "Otwórz konfiguratory"
                : "Open Configurators"
              : pl
                ? "Zaloguj się"
                : "Sign in"}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-amber-400 dark:text-[#090B0F]" />
        </Link>
      </div>
    </section>
  );
}
