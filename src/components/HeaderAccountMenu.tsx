"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  CloudDownload,
  CloudUpload,
  LogIn,
  LogOut,
  Package,
  Palette,
  Settings2,
  ShieldCheck,
  Star,
  UserCircle2,
  Users,
} from "lucide-react";
import type { User } from "firebase/auth";
import {
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  subscribeAuthState,
} from "@/lib/firebase";
import { pullCompanyFromCloud, pushCompanyToCloud } from "@/lib/cloudSync";
import { isAdminEmail } from "@/lib/adminConfig";
import {
  SavedStylePreset,
  STORAGE_KEY_DEFAULT_STYLE_ID,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";
import {
  CompanyAutoApplyPrefs,
  CompanyEmployee,
  DEFAULT_COMPANY_AUTO_APPLY_PREFS,
  loadActiveEmployeeId,
  loadCompanyAutoApplyPrefs,
  loadCompanyEmployees,
  saveActiveEmployeeId,
  saveCompanyAutoApplyPrefs,
} from "@/lib/companyTeam";

interface HeaderAccountMenuProps {
  lang?: "pl" | "en";
}

export function HeaderAccountMenu({ lang = "pl" }: HeaderAccountMenuProps) {
  const pl = lang === "pl";
  const [open, setOpen] = useState(false);
  const [styles, setStyles] = useState<SavedStylePreset[]>([]);
  const [defaultStyleId, setDefaultStyleId] = useState<string | null>(null);
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [activeEmployeeId, setActiveEmployeeId] = useState<string | null>(null);
  const [autoApplyPrefs, setAutoApplyPrefs] = useState<CompanyAutoApplyPrefs>(
    DEFAULT_COMPANY_AUTO_APPLY_PREFS
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudReady] = useState(() => isFirebaseConfigured());
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!cloudReady) return;
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState((nextUser) => {
      if (active) setUser(nextUser);
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [cloudReady]);

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    try {
      const signedIn = await signInWithGoogle();
      const pulled = await pullCompanyFromCloud(signedIn.uid);
      syncFromStorage();
      setFeedback(
        pulled
          ? pl
            ? "Zalogowano i pobrano ustawienia z chmury!"
            : "Signed in & synced from cloud!"
          : pl
            ? "Zalogowano przez Google!"
            : "Signed in with Google!"
      );
      window.setTimeout(() => setFeedback(null), 2600);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : pl ? "Nie udało się zalogować." : "Login failed."
      );
      window.setTimeout(() => setFeedback(null), 3200);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSyncToCloud = async () => {
    if (!user) return;
    setAuthBusy(true);
    try {
      await pushCompanyToCloud(user.uid);
      setFeedback(pl ? "Zapisano ustawienia firmy w chmurze!" : "Saved to Google Cloud!");
      window.setTimeout(() => setFeedback(null), 2600);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : pl ? "Błąd synchronizacji." : "Sync error."
      );
      window.setTimeout(() => setFeedback(null), 3500);
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePullFromCloud = async () => {
    if (!user) return;
    setAuthBusy(true);
    try {
      const pulled = await pullCompanyFromCloud(user.uid);
      syncFromStorage();
      window.dispatchEvent(new Event("storage"));
      setFeedback(
        pulled
          ? pl
            ? "Pobrano najnowsze ustawienia z chmury!"
            : "Pulled latest settings from cloud!"
          : pl
            ? "Brak zapisanych danych w chmurze."
            : "No saved cloud data yet."
      );
      window.setTimeout(() => setFeedback(null), 2600);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : pl ? "Błąd pobierania z chmury." : "Cloud pull error."
      );
      window.setTimeout(() => setFeedback(null), 3500);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    setUser(null);
    setFeedback(pl ? "Wylogowano — aktywny Tryb Gościa." : "Signed out — Guest Mode active.");
    window.setTimeout(() => setFeedback(null), 2500);
  };

  const syncFromStorage = () => {
    try {
      const rawStyles = localStorage.getItem(STORAGE_KEY_STYLES_LIST);
      if (rawStyles) {
        const parsed = JSON.parse(rawStyles);
        if (Array.isArray(parsed)) setStyles(parsed);
      }
      setDefaultStyleId(localStorage.getItem(STORAGE_KEY_DEFAULT_STYLE_ID));
    } catch {
      // ignore
    }
    setEmployees(loadCompanyEmployees());
    setActiveEmployeeId(loadActiveEmployeeId());
    setAutoApplyPrefs(loadCompanyAutoApplyPrefs());
  };

  useEffect(() => {
    syncFromStorage();
  }, []);

  useEffect(() => {
    if (!open) return;
    syncFromStorage();
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleSetDefaultStyle = (preset: SavedStylePreset) => {
    try {
      localStorage.setItem(STORAGE_KEY_DEFAULT_STYLE_ID, preset.id);
      localStorage.setItem(STORAGE_KEY_STYLE, JSON.stringify(preset.style));
    } catch {
      // ignore
    }
    setDefaultStyleId(preset.id);
    setFeedback(pl ? `Domyślny styl: ${preset.name}` : `Default style: ${preset.name}`);
    window.setTimeout(() => setFeedback(null), 2000);
  };

  const handleSelectEmployee = (emp: CompanyEmployee) => {
    setActiveEmployeeId(emp.id);
    saveActiveEmployeeId(emp.id);
    try {
      const raw = localStorage.getItem(STORAGE_KEY_STYLE);
      const curr = raw ? JSON.parse(raw) : {};
      const nextStyle = {
        ...curr,
        signatureDataUrl: emp.signatureDataUrl || curr.signatureDataUrl || null,
        showSignatures: true,
        showStamp: true,
        stampMode: "advisor",
        stampLine1: emp.role.toUpperCase() || "DORADCA KLIENTA",
        stampLine2: emp.fullName,
        stampLine3: emp.phone ? `Tel.: ${emp.phone}` : curr.stampLine3,
        stampLine4: emp.email || curr.stampLine4,
      };
      localStorage.setItem(STORAGE_KEY_STYLE, JSON.stringify(nextStyle));
    } catch {
      // ignore
    }
    setFeedback(pl ? `Aktywny profil: ${emp.fullName}` : `Active advisor: ${emp.fullName}`);
    window.setTimeout(() => setFeedback(null), 2000);
  };

  const activeEmp = employees.find((e) => e.id === activeEmployeeId);
  const triggerLabel = user?.displayName
    ? user.displayName.split(" ")[0]
    : activeEmp
      ? activeEmp.fullName.split(" ")[0]
      : pl
        ? "Twoje konto"
        : "Your Account";

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={pl ? "Twoje konto, logowanie i ustawienia" : "Your account, login & settings"}
        className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
          open
            ? "border-slate-900 bg-slate-950 text-white shadow-xs"
            : "border-slate-200 bg-white text-slate-800 hover:border-amber-400 hover:bg-amber-50/40"
        }`}
      >
        {user?.photoURL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.photoURL}
            alt=""
            className="h-4 w-4 rounded-full object-cover shrink-0"
          />
        ) : (
          <UserCircle2 className={`h-4 w-4 shrink-0 ${open ? "text-amber-400" : "text-indigo-600"}`} />
        )}
        <span className="hidden sm:inline max-w-[105px] truncate">{triggerLabel}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 sm:inset-x-auto sm:absolute sm:right-0 sm:top-11 z-50 sm:w-[320px] max-h-[82vh] overflow-y-auto rounded-2xl border border-slate-200/95 bg-white p-3 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.28)]">
          {/* Account Status Header (Google Firebase Auth + Guest Mode) */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {user?.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.photoURL}
                    alt=""
                    className="h-7 w-7 rounded-full border border-slate-200 object-cover shrink-0"
                  />
                ) : (
                  <UserCircle2 className="h-7 w-7 text-slate-700 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-slate-950">
                    {user?.displayName ||
                      activeEmp?.fullName ||
                      (pl ? "Tryb Gościa (Lokalny)" : "Guest Mode (Local)")}
                  </div>
                  <div className="truncate text-[10.5px] font-medium text-slate-500">
                    {user?.email ||
                      activeEmp?.role ||
                      (pl ? "Dane w przeglądarce · RODO OK" : "Local browser storage")}
                  </div>
                </div>
              </div>
              {user ? (
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  title={pl ? "Wyloguj się" : "Sign out"}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-bold text-slate-700 hover:border-red-300 hover:text-red-700 cursor-pointer shrink-0"
                >
                  <LogOut className="h-3 w-3" />
                  <span>{pl ? "Wyjdź" : "Out"}</span>
                </button>
              ) : (
                <Link
                  href="/ustawienia-firmy"
                  onClick={() => setOpen(false)}
                  className="rounded-lg bg-slate-900 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-amber-600 transition-colors shrink-0"
                >
                  {pl ? "Konfiguruj" : "Setup"}
                </Link>
              )}
            </div>

            {cloudReady && (
              user ? (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleSyncToCloud()}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    <CloudUpload className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{pl ? "Zapisz chmurę" : "Push Cloud"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handlePullFromCloud()}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-indigo-800 hover:bg-indigo-50 disabled:opacity-50 cursor-pointer"
                  >
                    <CloudDownload className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{pl ? "Pobierz nowe" : "Pull Latest"}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleGoogleLogin()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-600 disabled:opacity-50 cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5 text-amber-400" />
                  <span>{authBusy ? "Logowanie..." : pl ? "Zaloguj się przez Google" : "Sign in with Google"}</span>
                </button>
              )
            )}
          </div>

          {feedback && (
            <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800">
              <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">{feedback}</span>
            </div>
          )}

          {/* Default Company Styles */}
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                {pl ? "Domyślny styl firmy" : "Default company style"}
              </span>
              <span className="text-[10px] font-semibold text-slate-400">{styles.length}</span>
            </div>

            {styles.length === 0 ? (
              <Link
                href="/ustawienia-firmy"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-xl border border-dashed border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/40"
              >
                <Palette className="h-3.5 w-3.5 text-indigo-600" />
                <span>{pl ? "Ustaw styl firmy i logo →" : "Set company style & logo →"}</span>
              </Link>
            ) : (
              <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                {styles.map((preset) => {
                  const isDefault = defaultStyleId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSetDefaultStyle(preset)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                        isDefault
                          ? "border-amber-400 bg-amber-50/80 text-slate-950"
                          : "border-slate-100 bg-slate-50/60 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/40"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/15"
                          style={{ backgroundColor: preset.style.accentColor }}
                        />
                        <span className="truncate">{preset.name}</span>
                      </span>
                      {isDefault ? (
                        <span className="rounded bg-amber-400/30 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-950 shrink-0">
                          {pl ? "★ Domyślny" : "★ Default"}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                          {pl ? "Ustaw" : "Set"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick 1-click auto-apply document target pills */}
            <div className="mt-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2">
              <div className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                {pl ? "Używaj stylu i danych firmy w:" : "Apply style & company data to:"}
              </div>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { key: "offers", pl: "Oferty", en: "Offers" },
                    { key: "invoices", pl: "Faktury", en: "Invoices" },
                    { key: "protocols", pl: "Protokoły", en: "Protocols" },
                    { key: "contracts", pl: "Umowy", en: "Contracts" },
                    { key: "emails", pl: "Maile", en: "Emails" },
                  ] as const
                ).map((item) => {
                  const active = autoApplyPrefs.applyCompanyTo[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        const next: CompanyAutoApplyPrefs = {
                          ...autoApplyPrefs,
                          applyCompanyTo: {
                            ...autoApplyPrefs.applyCompanyTo,
                            [item.key]: !active,
                          },
                        };
                        setAutoApplyPrefs(next);
                        saveCompanyAutoApplyPrefs(next);
                      }}
                      className={`rounded-md border px-2 py-0.5 text-[10.5px] font-bold transition-colors cursor-pointer ${
                        active
                          ? "border-indigo-300 bg-indigo-50 text-indigo-900"
                          : "border-slate-200 bg-white text-slate-400 hover:text-slate-700"
                      }`}
                    >
                      {active ? "✓ " : ""}
                      {pl ? item.pl : item.en}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Employee / Advisor Switcher */}
          {employees.length > 0 && (
            <div className="mt-3 border-t border-slate-100 pt-2.5">
              <div className="mb-1.5 flex items-center gap-1 px-1 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                <Users className="h-3 w-3 text-sky-600" />
                {pl ? "Profil pracownika / doradcy" : "Advisor profile"}
              </div>
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {employees.map((emp) => {
                  const isActive = activeEmployeeId === emp.id;
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => handleSelectEmployee(emp)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? "border-sky-400 bg-sky-50 text-sky-950"
                          : "border-slate-100 bg-slate-50/60 text-slate-700 hover:border-sky-200"
                      }`}
                    >
                      <span className="truncate">
                        {emp.fullName}{" "}
                        <span className="font-normal text-slate-500">· {emp.role}</span>
                      </span>
                      {isActive && <Check className="h-3.5 w-3.5 text-sky-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Direct Navigation Links */}
          <div className="mt-3 border-t border-slate-100 pt-2 space-y-1">
            {isAdminEmail(user?.email) && (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-xl border border-amber-300/80 bg-amber-50/75 px-2.5 py-2 text-xs font-extrabold text-amber-950 hover:bg-amber-100/80 transition-colors"
              >
                <ShieldCheck className="h-4 w-4 text-amber-600 shrink-0" />
                <span>{pl ? "Panel Administratora (/admin)" : "Admin Panel (/admin)"}</span>
              </Link>
            )}
            <Link
              href="/ustawienia-firmy"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 hover:bg-indigo-50/60 hover:text-indigo-900 transition-colors"
            >
              <Settings2 className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>{pl ? "Ustawienia konta, stylu i firmy" : "Account, Style & Company Settings"}</span>
            </Link>
            <Link
              href="/ustawienia-firmy"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50/60 hover:text-emerald-900 transition-colors"
            >
              <Package className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{pl ? "Firmowy Katalog Towarów i Usług" : "Services & Products Catalog"}</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
