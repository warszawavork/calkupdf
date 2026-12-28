"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import type { User } from "firebase/auth";
import {
  ArrowLeft,
  Building2,
  Home,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import { IndustryConfigurator } from "@/components/IndustryConfigurator";
import { TallyConfiguratorFrame } from "@/components/TallyConfiguratorFrame";
import type { NorvilBootstrapPayload } from "@/lib/norvil/norvilTypes";

const NorvilConfiguratorStudio = dynamic(
  () =>
    import("@/components/norvil/NorvilConfiguratorStudio").then(
      (m) => m.NorvilConfiguratorStudio
    ),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-3xl border border-[#D8D1C6] bg-white p-8 text-center text-sm font-bold text-[#20252B]">
        Ladowanie konfiguratora NORVIL...
      </div>
    ),
  }
);

const PipelineConfiguratorRuntime = dynamic(
  () =>
    import("@/components/pipeline/PipelineConfiguratorRuntime").then(
      (m) => m.PipelineConfiguratorRuntime
    ),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-3xl border border-[#D8D1C6] bg-white p-8 text-center text-sm font-bold text-[#20252B]">
        Ladowanie silnika konfiguratora...
      </div>
    ),
  }
);
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";
import { ConfiguratorModuleId } from "@/lib/configuratorMath";
import {
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  subscribeAuthState,
} from "@/lib/firebase";
import {
  CONFIGURATOR_CATEGORY_LABELS,
  ConfiguratorCategory,
  getAppAccessSettings,
  getUserAllowedConfigurators,
  isAdminEmail,
  MODULE_SCOPE_LABELS,
  NORVIL_CONFIGURATOR_DOC_ID,
  PrivateConfiguratorRule,
} from "@/lib/adminConfig";

export function KonfiguratoryHubView() {
  const [lang, setLang] = useState<Lang>("pl");
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingAccess, setLoadingAccess] = useState(true);
  const [lockedGlobally, setLockedGlobally] = useState(true);
  const [allowedRules, setAllowedRules] = useState<PrivateConfiguratorRule[]>([]);
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [requestedSlug, setRequestedSlug] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<"all" | ConfiguratorCategory>("all");
  const [showAdmin3dPreview, setShowAdmin3dPreview] = useState(false);
  const [norvilBootstrap, setNorvilBootstrap] = useState<NorvilBootstrapPayload | null>(null);
  const [showNorvilStudio, setShowNorvilStudio] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cloudReady = isFirebaseConfigured();

  useEffect(() => {
    const syncLang = () => {
      try {
        if (window.location.pathname.startsWith("/en")) {
          setLang("en");
          return;
        }
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        if (saved === "en" || saved === "pl") setLang(saved);
      } catch {
        /* ignore */
      }
    };
    const timer = window.setTimeout(() => {
      syncLang();
      const priv = new URLSearchParams(window.location.search).get("private");
      if (priv) setRequestedSlug(priv.trim().toLowerCase());
    }, 0);
    window.addEventListener("calcupdf-lang-change", syncLang);
    window.addEventListener("storage", syncLang);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("storage", syncLang);
    };
  }, []);

  useEffect(() => {
    if (!cloudReady) {
      const t = window.setTimeout(() => {
        setAuthReady(true);
        setLoadingAccess(false);
      }, 0);
      return () => window.clearTimeout(t);
    }
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState((nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthReady(true);
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [cloudReady]);

  useEffect(() => {
    if (!authReady) return;
    let active = true;
    const loadAccess = async () => {
      setLoadingAccess(true);
      setAuthError(null);
      try {
        const settings = await getAppAccessSettings();
        if (!active) return;
        setLockedGlobally(settings.configuratorsLocked);

        if (user?.email) {
          const [rules, idToken] = await Promise.all([
            getUserAllowedConfigurators(user.email),
            user.getIdToken().catch(() => null),
          ]);
          if (!active) return;
          setAllowedRules(rules);

          // Server-verified check for the closed NORVIL company configurator
          let resolvedNorvil: NorvilBootstrapPayload | null = null;
          if (idToken) {
            try {
              const res = await fetch("/api/norvil-configurator/bootstrap", {
                method: "GET",
                headers: {
                  Authorization: `Bearer ${idToken}`,
                },
                cache: "no-store",
              });
              if (res.ok) {
                const data = (await res.json()) as NorvilBootstrapPayload;
                if (data && data.authorized === true) {
                  resolvedNorvil = data;
                }
              }
            } catch {
              /* ignore network fallback */
            }
          }
          if (!active) return;
          setNorvilBootstrap(resolvedNorvil);

          const urlSlug = new URLSearchParams(window.location.search).get("private")?.trim().toLowerCase();
          const nonNorvilRules = rules.filter((r) => r.engine !== "norvil");
          if (
            (resolvedNorvil && (urlSlug === "norvil" || urlSlug === "norvil-domy-modulowe")) ||
            (resolvedNorvil?.role === "norvil_company" && nonNorvilRules.length === 0)
          ) {
            setShowNorvilStudio(true);
          } else {
            setShowNorvilStudio(false);
          }

          if (!urlSlug && !isAdminEmail(user.email) && rules.length > 1) {
            try {
              const savedId = localStorage.getItem(
                `calcupdf_last_private_cfg_${user.email.trim().toLowerCase()}`
              );
              if (savedId && rules.some((r) => r.id === savedId)) {
                setSelectedRuleId(savedId);
              }
            } catch {
              /* ignore */
            }
          }
        } else {
          setAllowedRules([]);
          setNorvilBootstrap(null);
          setShowNorvilStudio(false);
        }
      } catch (err) {
        if (!active) return;
        setAllowedRules([]);
        setAuthError(
          err instanceof Error
            ? err.message
            : "Nie udało się zweryfikować uprawnień w chmurze."
        );
      } finally {
        if (active) setLoadingAccess(false);
      }
    };
    void loadAccess();
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const pl = lang === "pl";
  const isAdmin = isAdminEmail(user?.email);

  // Unified list of ALL configurators accessible to this user (always includes built-in NORVIL when authorized)
  const effectiveRules = useMemo<PrivateConfiguratorRule[]>(() => {
    const hasNorvilInList = allowedRules.some(
      (r) => r.id === NORVIL_CONFIGURATOR_DOC_ID || r.engine === "norvil"
    );
    if (!norvilBootstrap || hasNorvilInList) {
      return allowedRules;
    }
    const builtInNorvil: PrivateConfiguratorRule = {
      id: NORVIL_CONFIGURATOR_DOC_ID,
      slug: "norvil",
      title: "NORVIL Domy Modulowe",
      clientCompany: norvilBootstrap.companyData.brandName || "NORVIL DOMY MODULOWE",
      engine: "norvil",
      category: "domy",
      tallyUrl: "",
      tallyFormId: "",
      moduleScope: "all",
      allowedEmails: [norvilBootstrap.userEmail],
      active: true,
      notes: "Dedykowany 10-krokowy konfigurator domow modulowych NORVIL z oferta A4 PDF.",
      createdAt: "",
      updatedAt: "",
    };
    return [builtInNorvil, ...allowedRules];
  }, [allowedRules, norvilBootstrap]);

  const selectedRule = useMemo(() => {
    if (effectiveRules.length === 0) return null;
    if (selectedRuleId) {
      return effectiveRules.find((r) => r.id === selectedRuleId) ?? null;
    }
    if (requestedSlug) {
      return (
        effectiveRules.find(
          (r) =>
            r.slug === requestedSlug ||
            (requestedSlug === "norvil" && r.engine === "norvil")
        ) ?? null
      );
    }
    // Auto-open ONLY when user has strictly 1 configurator in total (never hide a 2nd configurator!)
    return effectiveRules.length === 1 && !isAdmin ? effectiveRules[0] : null;
  }, [effectiveRules, selectedRuleId, requestedSlug, isAdmin]);

  const allowedModules = useMemo<ConfiguratorModuleId[] | undefined>(() => {
    if (isAdmin && !selectedRule) return undefined;
    if (!selectedRule || selectedRule.moduleScope === "all") return undefined;
    return [selectedRule.moduleScope];
  }, [isAdmin, selectedRule]);

  const availableCategories = useMemo(() => {
    const set = new Set<ConfiguratorCategory>();
    effectiveRules.forEach((r) => set.add(r.category));
    return Array.from(set);
  }, [effectiveRules]);

  const filteredRules = useMemo(() => {
    if (categoryFilter === "all") return effectiveRules;
    return effectiveRules.filter((r) => r.category === categoryFilter);
  }, [effectiveRules, categoryFilter]);

  const handleSelectRule = (rule: PrivateConfiguratorRule | null) => {
    setShowAdmin3dPreview(false);
    if (rule?.engine === "norvil" && norvilBootstrap) {
      setShowNorvilStudio(true);
      setSelectedRuleId(rule.id);
      setRequestedSlug(rule.slug);
      return;
    }
    setShowNorvilStudio(false);
    setSelectedRuleId(rule ? rule.id : null);
    setRequestedSlug(rule ? rule.slug : null);
    try {
      const emailKey = user?.email?.trim().toLowerCase();
      if (emailKey) {
        if (rule) {
          localStorage.setItem(`calcupdf_last_private_cfg_${emailKey}`, rule.id);
        } else {
          localStorage.removeItem(`calcupdf_last_private_cfg_${emailKey}`);
        }
      }
      const nextUrl = rule
        ? `/konfiguratory?private=${encodeURIComponent(rule.slug)}`
        : "/konfiguratory";
      window.history.replaceState(null, "", nextUrl);
    } catch {
      /* ignore */
    }
  };

  const handleLogin = async () => {
    setBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : pl
            ? "Nie udało się zalogować przez Google."
            : "Google sign-in failed."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    setBusy(true);
    try {
      await signOutUser();
      setSelectedRuleId(null);
      setAllowedRules([]);
      setNorvilBootstrap(null);
      setShowNorvilStudio(false);
    } finally {
      setBusy(false);
    }
  };

  // Loading state (calm non-pulsing studio card)
  if (!authReady || loadingAccess) {
    return (
      <div className="mx-auto max-w-2xl py-16">
        <div className="space-y-3 rounded-3xl border border-[#D8D1C6] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
            <Lock className="h-5 w-5" />
          </div>
          <p className="text-sm font-bold text-[#20252B]">
            {pl ? "Sprawdzam uprawnienia dostępu..." : "Checking access permissions..."}
          </p>
        </div>
      </div>
    );
  }

  // Unlocked publicly by Admin in /admin (only when explicitly toggled OFF)
  if (!lockedGlobally && !requestedSlug && !isAdmin && allowedRules.length === 0 && !norvilBootstrap) {
    return (
      <>
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] px-5 py-4 sm:px-7 sm:py-5">
          <div className="max-w-2xl">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#A94D0E]">
              {pl
                ? "WebGL Studio 3D · Specyfikacja A4 · 1-Click do Oferty"
                : "WebGL 3D Studio · A4 Spec Export · 1-Click to Quote"}
            </div>
            <h1 className="mt-1 text-balance text-2xl font-extrabold tracking-tight text-[#20252B] sm:text-3xl">
              {pl ? "Interaktywne Konfiguratory " : "Interactive 3D Industry "}
              <span className="text-[#A94D0E]">
                {pl ? "Branżowe 3D → PDF" : "Configurators → PDF"}
              </span>
            </h1>
          </div>
          <div className="hidden sm:flex shrink-0 items-end justify-center">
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
              decoding="async"
              className="w-[96px] sm:w-[110px] h-auto object-contain mix-blend-multiply select-none pointer-events-none"
            />
          </div>
        </div>
        <IndustryConfigurator lang={lang} />
      </>
    );
  }

  // CASE 1: NOT SIGNED IN -> PADLOCK LOGIN GATE
  if (!user) {
    return (
      <div className="mx-auto max-w-2xl py-8 sm:py-14">
        <div className="overflow-hidden rounded-3xl border border-[#20252B]/12 bg-white shadow-[0_24px_60px_-24px_rgba(32,37,43,0.16)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 border-b border-[#20252B]/10 bg-[#FAF8F4] px-6 py-6 sm:px-8 sm:py-7">
            <div className="space-y-2.5 text-left min-w-0">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#A94D0E]">
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                <span>{pl ? "Strefa Prywatna B2B" : "Private B2B Zone"}</span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#20252B] sm:text-[26px] leading-tight">
                {pl ? "Konfiguratory Firmowe - Dostęp Zamknięty" : "Private Company Configurators"}
              </h1>
              <p className="text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                {requestedSlug
                  ? pl
                    ? `Zaloguj się uprawnionym kontem Google, aby otworzyć prywatny konfigurator: ${requestedSlug}.`
                    : `Sign in with an authorized Google account to open private configurator: ${requestedSlug}.`
                  : pl
                    ? "Panel konfiguratorów jest obecnie zamknięty dla użytkowników publicznych. Zaloguj się kontem Google przypisanym do Twojej firmy, aby przejść do swojego konfiguratora."
                    : "The configurator studio is currently locked for public visitors. Sign in with your authorized company Google account to enter."}
              </p>
            </div>
            <div className="flex shrink-0 items-end justify-center self-center sm:self-end">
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
                decoding="async"
                className="w-[104px] sm:w-[122px] h-auto object-contain mix-blend-multiply select-none pointer-events-none"
              />
            </div>
          </div>

          <div className="space-y-4 p-6 sm:p-8">
            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#9A2C22]/25 bg-[#FBEAE8] p-3 text-xs font-semibold text-[#9A2C22]"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9A2C22]" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={busy || !cloudReady}
              onClick={() => void handleLogin()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#20252B] px-5 py-3.5 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
            >
              <LogIn className="h-4 w-4 text-[#E98636]" />
              <span>
                {busy
                  ? pl
                    ? "Logowanie..."
                    : "Signing in..."
                  : pl
                    ? "Zaloguj się uprawnionym kontem Google"
                    : "Sign in with Authorized Google Account"}
              </span>
            </button>

            <div className="grid grid-cols-1 gap-2 border-t border-[#E5E0D8] pt-3 sm:grid-cols-2">
              <a
                href="mailto:kontakt@calcupdf.com?subject=Dostep%20do%20konfiguratora%20firmowego"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3.5 py-2.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#A94D0E] hover:bg-[#FDF2E7]"
              >
                <Mail className="h-3.5 w-3.5 text-[#A94D0E]" />
                <span>{pl ? "Poproś o dostęp" : "Request Access"}</span>
              </a>
              <Link
                href="/"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#D8D1C6] bg-white px-3.5 py-2.5 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#FAF8F4]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{pl ? "Wróć na Start" : "Back to Home"}</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // CASE 2: SIGNED IN, NOT ADMIN, NO ASSIGNED CONFIGURATORS AND NOT NORVIL
  if (!isAdmin && allowedRules.length === 0 && !norvilBootstrap) {
    return (
      <div className="mx-auto max-w-xl py-10 sm:py-16">
        <div className="space-y-4 overflow-hidden rounded-3xl border border-[#20252B]/12 bg-[#FAF8F4] p-6 text-center shadow-xs sm:p-8">
          <div className="mx-auto flex justify-center">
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
              decoding="async"
              className="w-[104px] sm:w-[116px] h-auto object-contain mix-blend-multiply select-none pointer-events-none"
            />
          </div>
          <h1 className="text-xl font-extrabold text-[#20252B] sm:text-2xl">
            {pl ? "Brak przypisanego konfiguratora" : "No Private Configurator Assigned"}
          </h1>
          <p className="text-xs leading-relaxed text-[#5A626C] sm:text-sm">
            {pl ? (
              <>
                Twoje konto Google <strong className="text-[#20252B]">{user.email}</strong> nie ma
                jeszcze przypisanego dostępu do prywatnego konfiguratora firmowego
                {requestedSlug ? (
                  <>
                    {" "}
                    (<code className="font-mono text-[#A94D0E]">{requestedSlug}</code>)
                  </>
                ) : null}
                .
              </>
            ) : (
              <>
                Your Google account <strong className="text-[#20252B]">{user.email}</strong> does
                not yet have access to a private company configurator.
              </>
            )}
          </p>
          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-[#9A2C22]/25 bg-[#FBEAE8] p-3 text-xs font-semibold text-[#9A2C22]"
            >
              {authError}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => void handleSwitchAccount()}
              disabled={busy}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#313840] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{pl ? "Przełącz konto Google" : "Switch Google Account"}</span>
            </button>
            <a
              href={`mailto:kontakt@calcupdf.com?subject=Dostep%20dla%20${encodeURIComponent(
                user.email || ""
              )}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E98636]/50 bg-[#FDF2E7] px-4 py-2.5 text-xs font-bold text-[#A94D0E] transition-colors hover:bg-[#F9E2CC]"
            >
              <Mail className="h-3.5 w-3.5 text-[#A94D0E]" />
              <span>kontakt@calcupdf.com</span>
            </a>
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[#D8D1C6] bg-white px-4 py-2.5 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#FAF8F4]"
            >
              {pl ? "Wróć na Start" : "Back Home"}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // CASE 3: AUTHORIZED COMPANY USER OR ADMIN
  return (
    <div className="space-y-6">
      {/* Access Status Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-xs ${
          isAdmin
            ? "border-[#20252B] bg-[#20252B] text-white"
            : "border-[#1F4E4A]/20 bg-[#DCE8E6]/65 text-[#1F4E4A]"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isAdmin ? "bg-[#E98636]/20 text-[#E98636]" : "bg-[#1F4E4A] text-white"
            }`}
          >
            {isAdmin ? <ShieldCheck className="h-5 w-5" /> : <Building2 className="h-5 w-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-extrabold">
                {showNorvilStudio && norvilBootstrap
                  ? "NORVIL Domy Modulowe - Zamkniety Konfigurator Firmowy"
                  : selectedRule
                    ? selectedRule.title
                    : isAdmin
                      ? pl
                        ? "Tryb Administratora - Podgląd Wszystkich Konfiguratorów"
                        : "Admin Mode - All Configurators Preview"
                      : pl
                        ? "Twoje prywatne konfiguratory firmowe"
                        : "Your Private Company Configurators"}
              </span>
              <span
                className={`rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                  isAdmin
                    ? "bg-[#E98636]/20 text-[#F5D6B8]"
                    : "border border-[#1F4E4A]/25 bg-white text-[#1F4E4A]"
                }`}
              >
                {lockedGlobally
                  ? pl
                    ? "🔒 Zamek aktywny"
                    : "🔒 Locked"
                  : pl
                    ? "Otwarte"
                    : "Open"}
              </span>
            </div>
            <p className={`truncate text-xs ${isAdmin ? "text-[#D2D6DC]" : "text-[#1F4E4A]"}`}>
              {selectedRule?.clientCompany ? `${selectedRule.clientCompany} · ` : ""}
              {user.email}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {norvilBootstrap && !showNorvilStudio && (
            <button
              type="button"
              onClick={() => {
                setShowNorvilStudio(true);
                setShowAdmin3dPreview(false);
                setSelectedRuleId(null);
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#1F4E4A] px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-[#173B38] cursor-pointer"
            >
              <Home className="h-3.5 w-3.5 text-[#E98636]" />
              <span>Konfigurator NORVIL</span>
            </button>
          )}
          {showNorvilStudio && (isAdmin || effectiveRules.length > 1) && (
            <button
              type="button"
              onClick={() => {
                setShowNorvilStudio(false);
                setSelectedRuleId(null);
              }}
              className={`min-h-[34px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                isAdmin
                  ? "border border-white/20 bg-white/10 text-white hover:bg-white/20"
                  : "border border-[#1F4E4A]/25 bg-white text-[#1F4E4A] hover:bg-[#FAF8F4]"
              }`}
            >
              {isAdmin
                ? pl
                  ? "Wszystkie konfiguratory"
                  : "All configurators"
                : pl
                  ? `Zmień konfigurator (${effectiveRules.length})`
                  : `Switch configurator (${effectiveRules.length})`}
            </button>
          )}
          {selectedRule && !showNorvilStudio && (effectiveRules.length > 1 || isAdmin) && (
            <button
              type="button"
              onClick={() => handleSelectRule(null)}
              className={`min-h-[34px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                isAdmin
                  ? "border border-white/20 bg-white/10 text-white hover:bg-white/20"
                  : "border border-[#1F4E4A]/25 bg-white text-[#1F4E4A] hover:bg-[#FAF8F4]"
              }`}
            >
              {pl ? `Zmień konfigurator (${effectiveRules.length})` : `Switch configurator (${effectiveRules.length})`}
            </button>
          )}
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#E98636] px-3.5 py-1.5 text-xs font-extrabold text-[#20252B] transition-colors hover:bg-[#DC7524]"
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>{pl ? "Panel Admina" : "Admin Console"}</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => void handleSwitchAccount()}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              isAdmin
                ? "border border-white/15 bg-white/5 text-[#D2D6DC] hover:bg-white/15 hover:text-white"
                : "border border-[#D8D1C6] bg-white text-[#20252B] hover:bg-[#FAF8F4]"
            }`}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{pl ? "Wyjdź" : "Sign out"}</span>
          </button>
        </div>
      </div>

      {/* CLOSED SINGLE-COMPANY NORVIL STUDIO (server-verified for norvil.ndm.pl@gmail.com + owner admin) */}
      {showNorvilStudio && norvilBootstrap && (
        <NorvilConfiguratorStudio bootstrap={norvilBootstrap} />
      )}

      {/* Selector grid when user has multiple assigned private configurators */}
      {!showNorvilStudio && !selectedRule && !showAdmin3dPreview && (effectiveRules.length > 1 || (isAdmin && effectiveRules.length > 0)) && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={pl ? "Kategorie konfiguratorów" : "Configurator categories"}>
              <button
                type="button"
                aria-pressed={categoryFilter === "all"}
                onClick={() => setCategoryFilter("all")}
                className={`min-h-[34px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  categoryFilter === "all"
                    ? "bg-[#20252B] text-white"
                    : "border border-[#D8D1C6] bg-white text-[#20252B] hover:bg-[#FAF8F4]"
                }`}
              >
                {pl ? `Wszystkie (${effectiveRules.length})` : `All (${effectiveRules.length})`}
              </button>
              {availableCategories.map((cat) => {
                const meta = CONFIGURATOR_CATEGORY_LABELS[cat];
                const count = effectiveRules.filter((r) => r.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={categoryFilter === cat}
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[34px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      categoryFilter === cat
                        ? "bg-[#20252B] text-white"
                        : "border border-[#D8D1C6] bg-white text-[#20252B] hover:bg-[#FAF8F4]"
                    }`}
                  >
                    {pl ? meta.pl : meta.en} ({count})
                  </button>
                );
              })}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAdmin3dPreview(true)}
                className="min-h-[34px] rounded-xl border border-[#1F4E4A]/25 bg-[#DCE8E6] px-3.5 py-1.5 text-xs font-bold text-[#1F4E4A] transition-colors hover:bg-[#CDE0DD] cursor-pointer"
              >
                {pl ? "Podgląd wbudowanego studia 3D →" : "Preview built-in 3D Studio →"}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRules.map((rule) => {
              const catMeta = CONFIGURATOR_CATEGORY_LABELS[rule.category] || CONFIGURATOR_CATEGORY_LABELS.inne;
              const isTally = rule.engine === "tally";
              const isPipeline = rule.engine === "pipeline";
              const isNorvil = rule.engine === "norvil";
              return (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => handleSelectRule(rule)}
                  className="group flex flex-col justify-between rounded-2xl border border-[#D8D1C6] bg-white p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#A94D0E]/55 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 cursor-pointer"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-lg border px-2 py-0.5 text-[10.5px] font-bold ${catMeta.colorCls}`}
                      >
                        {pl ? catMeta.pl : catMeta.en}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            isTally
                              ? "bg-[#FDF2E7] text-[#A94D0E]"
                              : isPipeline
                                ? "bg-[#EDF4F2] text-[#1F4E4A]"
                                : "bg-[#20252B] text-[#E98636]"
                          }`}
                        >
                          {isPipeline ? "Pipeline PDF" : isNorvil ? "NORVIL" : isTally ? "Tally" : "3D"}
                        </span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                            rule.active
                              ? "bg-[#DCE8E6] text-[#1F4E4A]"
                              : "bg-[#EFEBE3] text-[#5A626C]"
                          }`}
                        >
                          {rule.active ? (pl ? "Aktywny" : "Active") : pl ? "Zablokowany" : "Locked"}
                        </span>
                      </div>
                    </div>
                    <h2 className="mt-2.5 text-base font-extrabold text-[#20252B] group-hover:text-[#A94D0E]">
                      {rule.title}
                    </h2>
                    <p className="mt-0.5 text-xs font-semibold text-[#5A626C]">
                      {rule.clientCompany || (pl ? "Konfigurator B2B" : "B2B Configurator")} ·{" "}
                      {isPipeline
                        ? pl
                          ? "Silnik pytań Pipeline -> Oferta PDF"
                          : "Pipeline Q&A -> PDF Offer"
                        : isNorvil
                          ? pl
                            ? "Konfigurator Domów Modułowych"
                            : "Modular House Configurator"
                          : isTally
                            ? pl
                              ? "Formularz online Tally"
                              : "Tally online form"
                            : pl
                              ? MODULE_SCOPE_LABELS[rule.moduleScope].pl
                              : MODULE_SCOPE_LABELS[rule.moduleScope].en}
                    </p>
                    {rule.notes && <p className="mt-2 line-clamp-2 text-xs text-[#4A525C]">{rule.notes}</p>}
                  </div>
                  <div className="mt-3.5 border-t border-[#E5E0D8] pt-2.5 text-xs font-extrabold text-[#20252B] group-hover:text-[#A94D0E]">
                    {pl ? "Otwórz konfigurator →" : "Open configurator →"}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Tally-style Pipeline Configurator */}
      {!showNorvilStudio &&
        selectedRule &&
        selectedRule.engine === "pipeline" &&
        selectedRule.pipelineSchema && (
          <PipelineConfiguratorRuntime
            configuratorId={selectedRule.id}
            title={selectedRule.title}
            schema={selectedRule.pipelineSchema}
            userEmail={user.email}
          />
        )}

      {/* Active Legacy Tally Configurator (fallback if any old rule still exists) */}
      {!showNorvilStudio && selectedRule && selectedRule.engine === "tally" && (
        <TallyConfiguratorFrame
          rule={selectedRule}
          userEmail={user.email}
          lang={lang}
          isAdmin={isAdmin}
          onResetOrBack={
            effectiveRules.length > 1 || isAdmin ? () => handleSelectRule(null) : undefined
          }
        />
      )}

      {/* Active Built-in 3D Configurator Workspace */}
      {!showNorvilStudio &&
        ((selectedRule &&
          selectedRule.engine !== "tally" &&
          selectedRule.engine !== "pipeline" &&
          selectedRule.engine !== "norvil") ||
          (isAdmin && (showAdmin3dPreview || effectiveRules.length === 0))) && (
        <div className="space-y-3">
          {isAdmin && showAdmin3dPreview && effectiveRules.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAdmin3dPreview(false)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D8D1C6] bg-white px-3.5 py-1.5 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#FAF8F4] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {pl ? "Wróć do listy konfiguratorów" : "Back to configurators list"}
            </button>
          )}
          <IndustryConfigurator lang={lang} allowedModules={allowedModules} />
        </div>
      )}
    </div>
  );
}
