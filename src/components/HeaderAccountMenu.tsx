"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  Package,
  Palette,
  RefreshCw,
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
import {
  CloudSyncStatusInfo,
  getCloudSyncStatus,
  reconcileCompanyOnSignIn,
  resetCloudSyncSessionState,
  subscribeCloudSyncStatus,
  WORKSPACE_SYNC_EVENT,
} from "@/lib/cloudSync";
import {
  SavedStylePreset,
  STORAGE_KEY_DEFAULT_STYLE_ID,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";
import {
  CompanyEmployee,
  loadActiveEmployeeId,
  loadCompanyEmployees,
  saveActiveEmployeeId,
} from "@/lib/companyTeam";
import { EmailPasswordAuthModal } from "@/components/EmailPasswordAuthModal";

interface HeaderAccountMenuProps {
  lang?: "pl" | "en";
}

export function HeaderAccountMenu({ lang = "pl" }: HeaderAccountMenuProps) {
  const pl = lang === "pl";
  const [open, setOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [styles, setStyles] = useState<SavedStylePreset[]>([]);
  const [defaultStyleId, setDefaultStyleId] = useState<string | null>(null);
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [activeEmployeeId, setActiveEmployeeId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudReady] = useState(() => isFirebaseConfigured());
  const [serverIsAdmin, setServerIsAdmin] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatusInfo>(() =>
    getCloudSyncStatus()
  );
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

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
    const unsubStatus = subscribeCloudSyncStatus((nextStatus) => {
      if (active) setCloudStatus(nextStatus);
    });
    return () => {
      active = false;
      if (unsub) unsub();
      unsubStatus();
    };
  }, [cloudReady]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void user
      .getIdToken()
      .then((token) =>
        fetch("/api/admin/access/me", {
          headers: { Authorization: `Bearer ${token}` },
        })
      )
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { ok?: boolean; principal?: { isAdmin?: boolean } } | null) => {
        if (active) {
          setServerIsAdmin(Boolean(body?.ok && body?.principal?.isAdmin));
        }
      })
      .catch(() => {
        if (active) setServerIsAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    try {
      const signedIn = await signInWithGoogle();
      if (!signedIn) {
        return;
      }
      const outcome = await reconcileCompanyOnSignIn(signedIn.uid);
      syncFromStorage();
      setFeedback(
        outcome === "pulled"
          ? pl
            ? "Zalogowano i pobrano dane z chmury Google!"
            : "Signed in & synced from Google Cloud!"
          : outcome === "pushed"
            ? pl
              ? "Zalogowano i zapisano Twoje dane w chmurze!"
              : "Signed in & backed up your local data!"
            : pl
              ? "Zalogowano - auto-synchronizacja aktywna!"
              : "Signed in - auto-sync active!"
      );
      window.setTimeout(() => setFeedback(null), 2800);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : pl ? "Nie udało się zalogować." : "Login failed."
      );
      window.setTimeout(() => setFeedback(null), 3200);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    resetCloudSyncSessionState();
    setUser(null);
    setServerIsAdmin(false);
    setFeedback(pl ? "Wylogowano - aktywny Tryb Gościa." : "Signed out - Guest Mode active.");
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
  };

  useEffect(() => {
    syncFromStorage();
    const onRemoteSync = () => syncFromStorage();
    window.addEventListener(WORKSPACE_SYNC_EVENT, onRemoteSync);
    return () => window.removeEventListener(WORKSPACE_SYNC_EVENT, onRemoteSync);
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
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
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
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={pl ? "Twoje konto, logowanie i ustawienia" : "Your account, login & settings"}
        className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-bold transition-all duration-150 cursor-pointer ${
          open
            ? "border-[#20252B] bg-[#20252B] text-white shadow-xs"
            : "border-[#20252B]/10 bg-white/85 text-[#20252B] shadow-[0_2px_8px_-6px_rgba(32,37,43,0.16)] hover:border-[#E98636] hover:bg-white"
        }`}
      >
        {user?.photoURL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.photoURL}
            alt=""
            className="h-4 w-4 shrink-0 rounded-full object-cover"
          />
        ) : (
          <UserCircle2 className={`h-4 w-4 shrink-0 ${open ? "text-[#E98636]" : "text-[#A94D0E]"}`} />
        )}
        <span className="hidden max-w-[105px] truncate sm:inline">{triggerLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={pl ? "Menu konta i ustawień" : "Account and settings menu"}
          className="fixed inset-x-3 top-16 z-50 max-h-[82vh] overflow-y-auto rounded-2xl border border-[#D8D1C6] bg-white p-3 shadow-[0_20px_48px_-14px_rgba(32,37,43,0.22)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[320px]"
        >
          {/* Account Status Header (Google Firebase Auth + Guest Mode) */}
          <div className="space-y-2 rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {user?.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.photoURL}
                    alt=""
                    className="h-7 w-7 shrink-0 rounded-full border border-[#D8D1C6] object-cover"
                  />
                ) : (
                  <UserCircle2 className="h-7 w-7 shrink-0 text-[#20252B]" />
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-[#20252B]">
                    {user?.displayName ||
                      activeEmp?.fullName ||
                      (pl ? "Tryb Gościa (Lokalny)" : "Guest Mode (Local)")}
                  </div>
                  <div className="truncate text-[10.5px] font-medium text-[#5A626C]">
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
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D8D1C6] bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#20252B] transition-colors hover:border-[#9A2C22]/40 hover:text-[#9A2C22] cursor-pointer"
                >
                  <LogOut className="h-3 w-3" />
                  <span>{pl ? "Wyjdź" : "Out"}</span>
                </button>
              ) : (
                <Link
                  href="/ustawienia-firmy"
                  onClick={() => setOpen(false)}
                  className="shrink-0 rounded-lg bg-[#20252B] px-2.5 py-1 text-[10.5px] font-bold text-white transition-colors hover:bg-[#313840]"
                >
                  {pl ? "Konfiguruj" : "Setup"}
                </Link>
              )}
            </div>

            {cloudReady && (
              user ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E0D8] bg-white px-2.5 py-1.5 text-[11px]">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[#20252B]">
                    {cloudStatus.state === "pushing" || cloudStatus.state === "pulling" ? (
                      <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-[#A94D0E]" />
                    ) : cloudStatus.state === "offline" || cloudStatus.state === "error" ? (
                      <CloudOff className="h-3.5 w-3.5 shrink-0 text-[#9A2C22]" />
                    ) : (
                      <Cloud className="h-3.5 w-3.5 shrink-0 text-[#1F4E4A]" />
                    )}
                    <span className="truncate">
                      {cloudStatus.state === "pushing"
                        ? pl
                          ? "Synchronizuję zmiany..."
                          : "Syncing changes..."
                        : cloudStatus.state === "pulling"
                          ? pl
                            ? "Aktualizuję z chmury..."
                            : "Updating from cloud..."
                          : cloudStatus.state === "offline"
                            ? pl
                              ? "Offline - zsynchronizuję po sieci"
                              : "Offline - syncs when online"
                            : cloudStatus.state === "pending"
                              ? pl
                                ? "Zapis w chmurze za chwilę..."
                                : "Syncing shortly..."
                              : cloudStatus.state === "error"
                                ? cloudStatus.errorMessage ||
                                  (pl ? "Ponawiam synchronizację..." : "Retrying sync...")
                                : pl
                                  ? "Chmura Google zsynchronizowana"
                                  : "Google Cloud synced"}
                    </span>
                  </span>
                  {cloudStatus.lastSyncedAt && (
                    <span className="shrink-0 font-mono text-[10px] text-[#5A626C] tabular-nums">
                      {new Date(cloudStatus.lastSyncedAt).toLocaleTimeString(
                        pl ? "pl-PL" : "en-US",
                        { hour: "2-digit", minute: "2-digit" }
                      )}
                    </span>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      setOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#20252B] px-3 py-1.5 text-[11.5px] font-bold text-white transition-colors hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5 text-[#E98636]" />
                    <span>{pl ? "Zaloguj się / Załóż konto" : "Sign in / Create account"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleGoogleLogin()}
                    className="inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#D8D1C6] bg-white px-3 py-1 text-[11px] font-bold text-[#20252B] transition-colors hover:border-[#E98636] disabled:opacity-50 cursor-pointer"
                  >
                    <span>{authBusy ? "Logowanie..." : pl ? "Kontynuuj przez Google" : "Continue with Google"}</span>
                  </button>
                </div>
              )
            )}
          </div>

          {feedback && (
            <div
              role="status"
              aria-live="polite"
              className="mt-2 flex items-center gap-1.5 rounded-lg border border-[#1F4E4A]/20 bg-[#DCE8E6] px-2.5 py-1.5 text-[11px] font-bold text-[#1F4E4A]"
            >
              <Check className="h-3.5 w-3.5 shrink-0 text-[#1F4E4A]" />
              <span className="truncate">{feedback}</span>
            </div>
          )}

          {/* Default Company Styles */}
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#5A626C]">
                <Star className="h-3 w-3 fill-[#E98636] text-[#A94D0E]" />
                {pl ? "Domyślny styl firmy" : "Default company style"}
              </span>
              <span className="text-[10px] font-semibold tabular-nums text-[#5A626C]">{styles.length}</span>
            </div>

            {styles.length === 0 ? (
              <Link
                href="/ustawienia-firmy"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-xl border border-dashed border-[#D8D1C6] px-3 py-2 text-xs font-medium text-[#4A525C] transition-colors hover:border-[#A94D0E] hover:bg-[#FDF2E7]/60 hover:text-[#20252B]"
              >
                <Palette className="h-3.5 w-3.5 text-[#A94D0E]" />
                <span>{pl ? "Ustaw styl firmy i logo →" : "Set company style & logo →"}</span>
              </Link>
            ) : (
              <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                {styles.map((preset) => {
                  const isDefault = defaultStyleId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSetDefaultStyle(preset)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                        isDefault
                          ? "border-[#E98636] bg-[#FDF2E7] text-[#20252B]"
                          : "border-[#E5E0D8] bg-[#FAF8F4] text-[#4A525C] hover:border-[#D8D1C6] hover:bg-[#F3EFE8] hover:text-[#20252B]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.style.accentColor }}
                        />
                        <span className="truncate">{preset.name}</span>
                      </span>
                      {isDefault ? (
                        <span className="shrink-0 rounded bg-[#E98636]/20 px-1.5 py-0.5 text-[10px] font-extrabold text-[#A94D0E]">
                          {pl ? "★ Domyślny" : "★ Default"}
                        </span>
                      ) : (
                        <span className="shrink-0 text-[10px] font-semibold text-[#5A626C]">
                          {pl ? "Ustaw" : "Set"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Employee / Advisor Switcher + Default Company */}
          {employees.length > 0 && (
            <div className="mt-3 border-t border-[#E5E0D8] pt-2.5">
              <div className="mb-1.5 flex items-center gap-1 px-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#5A626C]">
                <Users className="h-3 w-3 text-[#1F4E4A]" />
                {pl ? "Podpis na dokumentach" : "Document signature"}
              </div>
              <div className="max-h-36 space-y-1 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setActiveEmployeeId("");
                    saveActiveEmployeeId(null);
                    try {
                      window.dispatchEvent(new Event("calcupdf-company-update"));
                      window.dispatchEvent(new Event("storage"));
                    } catch {
                      /* ignore */
                    }
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    !activeEmployeeId
                      ? "border-[#E98636] bg-[#FDF2E7] text-[#20252B]"
                      : "border-[#E5E0D8] bg-[#FAF8F4] text-[#4A525C] hover:border-[#D8D1C6]"
                  }`}
                >
                  <span className="truncate">
                    {pl ? "Domyślnie: Firma" : "Default: Company"}{" "}
                    <span className="font-normal text-[#5A626C]">
                      · {pl ? "bez podpisu pracownika" : "no advisor signature"}
                    </span>
                  </span>
                  {!activeEmployeeId && <Check className="h-3.5 w-3.5 shrink-0 text-[#A94D0E]" />}
                </button>
                {employees.map((emp) => {
                  const isActive = activeEmployeeId === emp.id;
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => handleSelectEmployee(emp)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? "border-[#1F4E4A]/45 bg-[#DCE8E6]/60 text-[#1F4E4A]"
                          : "border-[#E5E0D8] bg-[#FAF8F4] text-[#4A525C] hover:border-[#1F4E4A]/30"
                      }`}
                    >
                      <span className="truncate">
                        {emp.fullName}{" "}
                        <span className="font-normal text-[#5A626C]">· {emp.role}</span>
                      </span>
                      {isActive && <Check className="h-3.5 w-3.5 shrink-0 text-[#1F4E4A]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Direct Navigation Links */}
          <div className="mt-3 space-y-1 border-t border-[#E5E0D8] pt-2">
            {Boolean(user) && (
              <Link
                href="/asystenci-ai"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-xl border border-[#1F4E4A]/30 bg-[#DCE8E6]/55 px-2.5 py-2 text-xs font-extrabold text-[#1F4E4A] transition-colors hover:bg-[#DCE8E6]"
              >
                <Bot className="h-4 w-4 shrink-0 text-[#1F4E4A]" />
                <span>{pl ? "Otwórz czat z moim asystentem" : "Open My AI Assistant Chat"}</span>
              </Link>
            )}
            {Boolean(user && serverIsAdmin) && (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-xl border border-[#E98636]/40 bg-[#FDF2E7] px-2.5 py-2 text-xs font-extrabold text-[#A94D0E] transition-colors hover:bg-[#FBE6D1]"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#A94D0E]" />
                <span>{pl ? "Panel Administratora (/admin)" : "Admin Panel (/admin)"}</span>
              </Link>
            )}
            <Link
              href="/ustawienia-firmy"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#FAF8F4] hover:text-[#A94D0E]"
            >
              <Settings2 className="h-4 w-4 shrink-0 text-[#A94D0E]" />
              <span>{pl ? "Ustawienia konta, stylu i firmy" : "Account, Style & Company Settings"}</span>
            </Link>
            <Link
              href="/ustawienia-firmy"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#DCE8E6]/50 hover:text-[#1F4E4A]"
            >
              <Package className="h-4 w-4 shrink-0 text-[#1F4E4A]" />
              <span>{pl ? "Firmowy Katalog Towarów i Usług" : "Services & Products Catalog"}</span>
            </Link>
          </div>
        </div>
      )}

      <EmailPasswordAuthModal
        open={authModalOpen}
        lang={lang}
        busy={authBusy}
        onClose={() => setAuthModalOpen(false)}
        onGoogleLogin={handleGoogleLogin}
        onEmailAuthSuccess={async (uid, mode) => {
          await reconcileCompanyOnSignIn(uid);
          syncFromStorage();
          setFeedback(
            mode === "register"
              ? pl ? "Konto utworzone i zalogowano!" : "Account created & signed in!"
              : pl ? "Zalogowano pomyślnie!" : "Signed in successfully!"
          );
          window.setTimeout(() => setFeedback(null), 2800);
        }}
      />
    </div>
  );
}
