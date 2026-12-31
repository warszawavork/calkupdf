"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  ArrowRight,
  ChevronDown,
  Lock,
  Mail,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { IndustryConfigurator } from "@/components/IndustryConfigurator";
import { Lang } from "@/lib/i18n";
import { isFirebaseConfigured, subscribeAuthState } from "@/lib/firebase";
import {
  getUserAllowedConfigurators,
  type PrivateConfiguratorRule,
} from "@/lib/adminConfig";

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
  const [expanded, setExpanded] = useState(false);
  const [allowedConfigs, setAllowedConfigs] = useState<PrivateConfiguratorRule[]>([]);
  const [loadingConfigs, setLoadingConfigs] = useState(false);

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

  useEffect(() => {
    if (standalone) return;
    if (!user?.email) {
      const clearTimer = window.setTimeout(() => {
        setAllowedConfigs([]);
        setLoadingConfigs(false);
      }, 0);
      return () => window.clearTimeout(clearTimer);
    }
    let active = true;
    const startTimer = window.setTimeout(() => {
      if (active) setLoadingConfigs(true);
    }, 0);
    void getUserAllowedConfigurators(user.email)
      .then((list) => {
        if (active) setAllowedConfigs(list);
      })
      .catch(() => {
        if (active) setAllowedConfigs([]);
      })
      .finally(() => {
        if (active) setLoadingConfigs(false);
      });
    return () => {
      active = false;
      window.clearTimeout(startTimer);
    };
  }, [standalone, user?.email]);

  if (standalone) {
    return <IndustryConfigurator lang={lang} />;
  }

  const hasAssigned = allowedConfigs.length > 0;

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
              {hasAssigned ? (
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
                  {pl ? "Konfiguratory Firmowe -> PDF" : "Custom Company Configurators -> PDF"}
                </h2>
                <span className="text-xs font-medium text-[#6B7482]">
                  ·{" "}
                  {hasAssigned
                    ? pl
                      ? `${allowedConfigs.length} przypisane do Twojego konta`
                      : `${allowedConfigs.length} assigned to your account`
                    : pl
                      ? "Dedykowane rozwiązania B2B"
                      : "Dedicated B2B solutions"}
                </span>
              </div>
              {!expanded && (
                <p className="mt-0.5 text-xs text-[#4E5866] truncate">
                  {hasAssigned
                    ? allowedConfigs.map((c) => c.title).join(" · ")
                    : pl
                      ? "Konfiguratory ofert, domów modułowych i wyposażenia szyte na miarę dla Twojej firmy"
                      : "Custom quote, modular home, and product configurators tailored for your business"}
                </p>
              )}
            </div>
          </div>

          <span className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#20252B] whitespace-nowrap shrink-0">
            {!hasAssigned && <Lock className="h-3.5 w-3.5 text-[#A94D0E]" />}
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

        {/* Expanded body: ONLY user's assigned configurators, or custom B2B CTA */}
        {expanded && (
          <div className="border-t border-[#20252B]/8 bg-[#FAF8F4] px-4 py-4 sm:px-6 sm:py-5">
            <div className="flex flex-col lg:flex-row lg:items-stretch gap-4">
              <div className="flex-1 min-w-0 space-y-3.5">
                {loadingConfigs ? (
                  <div className="rounded-2xl border border-[#20252B]/10 bg-white p-5 text-xs font-semibold text-[#5A626C]">
                    {pl
                      ? "Sprawdzam przypisane konfiguratory dla Twojego konta..."
                      : "Checking configurators assigned to your account..."}
                  </div>
                ) : hasAssigned ? (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {allowedConfigs.map((cfg) => (
                        <Link
                          key={cfg.id}
                          href="/konfiguratory"
                          className="group flex flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-white p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636] hover:shadow-sm motion-reduce:hover:translate-y-0"
                        >
                          <div>
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] text-[#20252B] transition-colors group-hover:border-[#E98636]/40 group-hover:bg-[#FDF1E5] group-hover:text-[#A94D0E]">
                                <SlidersHorizontal className="h-4 w-4" />
                              </div>
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#14532D]">
                                {pl ? "Dostępne" : "Available"}
                              </span>
                            </div>
                            <h3 className="text-sm font-extrabold text-[#20252B] group-hover:text-[#A94D0E] transition-colors">
                              {cfg.title}
                            </h3>
                            {(cfg.notes || cfg.clientCompany) && (
                              <p className="mt-1 text-xs text-[#4E5866] leading-relaxed">
                                {cfg.notes || cfg.clientCompany}
                              </p>
                            )}
                          </div>
                          <div className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-[#A94D0E]">
                            <span>{pl ? "Otwórz konfigurator" : "Open configurator"}</span>
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </div>
                        </Link>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-white px-4 py-3">
                      <span className="text-xs text-[#4E5866]">
                        {pl
                          ? "Masz aktywny dostęp do przypisanych konfiguratorów firmowych."
                          : "You have active access to your assigned company configurators."}
                      </span>
                      <Link
                        href="/konfiguratory"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#323A44] whitespace-nowrap shrink-0"
                      >
                        <span>{pl ? "Otwórz moje konfiguratory" : "Open my configurators"}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#E98636]" />
                      </Link>
                    </div>
                  </>
                ) : (
                  <div className="rounded-2xl border border-[#E98636]/30 bg-white p-5 sm:p-6">
                    <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#FFF7EE] border border-[#E98636]/35 px-3 py-1 text-[11px] font-extrabold text-[#A94D0E]">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {pl ? "Konfigurator szyty na miarę (no-code / low-code)" : "Tailored B2B Configurator (no-code / low-code)"}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-black tracking-tight text-[#20252B]">
                      {pl
                        ? "Potrzebujesz konfiguratora dowolnej złożoności dla swojej firmy?"
                        : "Need a custom configurator of any complexity for your business?"}
                    </h3>
                    <p className="mt-2 text-xs sm:text-[13px] leading-relaxed text-[#4E5866]">
                      {pl
                        ? "Szybkie zbieranie danych od klienta do oferty, konfigurator domu modułowego, wyposażenia, usług lub dowolnego produktu - również na bazie no-code / low-code z automatycznym eksportem gotowej wyceny PDF A4. Zbudujemy go dokładnie pod Twój cennik i proces sprzedaży."
                        : "Fast client quote intake, modular home configurator, equipment packages, or any custom product - built on our no-code / low-code engine with instant A4 PDF proposals tailored to your pricing."}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <a
                        href="mailto:kontakt@calcupdf.com?subject=Konfigurator%20dla%20mojej%20firmy%20-%20CalcuPDF"
                        className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#A94D0E]"
                      >
                        <Mail className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                        <span>
                          {pl ? "Skontaktuj się: kontakt@calcupdf.com" : "Contact us: kontakt@calcupdf.com"}
                        </span>
                      </a>
                      {!user && (
                        <Link
                          href="/konfiguratory"
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-white"
                        >
                          <Lock className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                          <span>
                            {pl ? "Mam już dostęp - zaloguj się" : "Already have access - Sign in"}
                          </span>
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Compact right Architect 3D Fox accent */}
              <div className="hidden sm:flex shrink-0 items-end justify-center lg:w-[162px] xl:w-[174px] lg:border-l lg:border-[#20252B]/8 lg:pl-3 bg-[#FAF8F4]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-scenes/fox-scene-configurators.jpg"
                  alt={
                    pl
                      ? "Lisek CalcuPDF z projektem i tabletem konfiguratora"
                      : "CalcuPDF Fox with blueprint scroll and configurator tablet"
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
