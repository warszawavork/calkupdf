"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  Copy,
  Inbox,
  KeyRound,
  Layers,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Globe,
} from "lucide-react";
import { AiAssistantWizardPreview } from "@/components/AiAssistantWizardPreview";
import { AssistantKnowledgeBasePanel } from "@/components/AssistantKnowledgeBasePanel";
import { AssistantKnowledgeTilesPanel } from "@/components/AssistantKnowledgeTilesPanel";
import { AssistantOwnerRuntimePanel } from "@/components/AssistantOwnerRuntimePanel";
import { AssistantProfileView } from "@/components/AssistantProfileView";
import { AssistantStudioWizard } from "@/components/AssistantStudioWizard";
import { AssistantWorkspaceView } from "@/components/AssistantWorkspaceView";
import type { AiAccessStatusResponse } from "@/lib/aiAssistantsContracts";
import type {
  AssistantKnowledgeTile,
  AssistantProfileConfig,
  AssistantProfileRecord,
  BusinessProfileConfig,
  BusinessProfileRecord,
} from "@/lib/assistantStudioTypes";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";
import {
  clearLastRedirectAuthError,
  formatFirebaseAuthError,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  subscribeAuthState,
} from "@/lib/firebase";

interface ProfileApiResponse {
  ok: boolean;
  uid?: string;
  isAdmin?: boolean;
  code?: string;
  error?: string;
  access?: {
    status: "not_granted" | "active" | "suspended" | "revoked";
    entitlementSlots: number;
    entitlementConsumed: boolean;
    entitlementGeneration: number;
    grantedAt?: string | null;
    updatedAt?: string;
  };
  profile?: AssistantProfileRecord | null;
  businessProfile?: BusinessProfileRecord | null;
}

export function AiAssistantsPageClient() {
  const [lang, setLang] = useState<Lang>("pl");
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [verifyingServer, setVerifyingServer] = useState(false);
  const [accessInfo, setAccessInfo] = useState<AiAccessStatusResponse | null>(null);

  const [profileLoading, setProfileLoading] = useState(false);
  const [profileRecord, setProfileRecord] = useState<AssistantProfileRecord | null>(null);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfileRecord | null>(null);
  const [unreadInboxCount, setUnreadInboxCount] = useState<number>(0);
  const [entitlementState, setEntitlementState] = useState<{
    slots: number;
    consumed: boolean;
    generation: number;
  }>({ slots: 1, consumed: false, generation: 1 });
  const [rulesPendingNotice, setRulesPendingNotice] = useState<string | null>(null);

  const [studioMode, setStudioMode] = useState<"view" | "create" | "edit">("view");
  const [workspaceTab, setWorkspaceTab] = useState<
    "workspace" | "profile" | "knowledge" | "publish"
  >("workspace");
  const [showFoundationTab, setShowFoundationTab] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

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
    const timer = window.setTimeout(syncLang, 0);
    window.addEventListener("calcupdf-lang-change", syncLang);
    window.addEventListener("storage", syncLang);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("calcupdf-lang-change", syncLang);
      window.removeEventListener("storage", syncLang);
    };
  }, []);

  const langRef = React.useRef<Lang>(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    if (!cloudReady) {
      const t = window.setTimeout(() => {
        setAuthReady(true);
        setAccessInfo({ ok: false, access: "locked" });
      }, 0);
      return () => window.clearTimeout(t);
    }
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState(
      (nextUser) => {
        if (!active) return;
        setUser(nextUser);
        setAuthReady(true);
      },
      (redirectErr) => {
        if (!active) return;
        setAuthError(formatFirebaseAuthError(redirectErr, langRef.current));
      }
    ).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [cloudReady]);

  const loadUserProfile = useCallback(async (currentUser: User) => {
    setProfileLoading(true);
    setServerError(null);
    setRulesPendingNotice(null);
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/ai-assistants/profile", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
        cache: "no-store",
      });
      const data = (await res.json()) as ProfileApiResponse;

      if (!res.ok || !data.ok) {
        if (data.code === "FIRESTORE_RULES_PENDING") {
          setRulesPendingNotice(
            data.error ||
              "Reguly bezpieczenstwa Firestore dla kolekcji Asystenci AI nie zostaly jeszcze opublikowane przez administratora."
          );
          setProfileRecord(null);
          return;
        }
        setServerError(data.error || "Nie udalo sie pobrac profilu asystenta.");
        return;
      }

      setProfileRecord(data.profile ?? null);
      if (data.businessProfile !== undefined) {
        setBusinessProfile(data.businessProfile ?? null);
      }
      if (data.access) {
        setEntitlementState({
          slots: data.access.entitlementSlots,
          consumed: data.access.entitlementConsumed,
          generation: data.access.entitlementGeneration,
        });
      }
      setStudioMode("view");

      // Non-fatal check for unread leads/handoff cases
      try {
        const casesRes = await fetch("/api/ai-assistants/cases", {
          method: "GET",
          headers: { Authorization: `Bearer ${idToken}` },
          cache: "no-store",
        });
        if (casesRes.ok) {
          const casesData = (await casesRes.json()) as {
            leads?: { unreadByOwner?: boolean }[];
            handoffs?: { unreadByOwner?: boolean }[];
          };
          const unreadLeads = Array.isArray(casesData.leads)
            ? casesData.leads.filter((l) => l.unreadByOwner).length
            : 0;
          const unreadHandoffs = Array.isArray(casesData.handoffs)
            ? casesData.handoffs.filter((h) => h.unreadByOwner).length
            : 0;
          setUnreadInboxCount(unreadLeads + unreadHandoffs);
        }
      } catch {
        /* ignore non-fatal unread indicator failure */
      }
    } catch {
      setServerError("Blad polaczenia podczas pobierania profilu asystenta.");
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    let active = true;

    const runVerification = async () => {
      if (!user) {
        if (active) {
          setAccessInfo({ ok: false, access: "locked" });
          setProfileRecord(null);
          setVerifyingServer(false);
        }
        return;
      }

      try {
        const fetchAccess = async (refresh: boolean) => {
          const idToken = await user.getIdToken(refresh);
          if (!active) return null;
          return fetch("/api/ai-assistants/access", {
            method: "GET",
            headers: {
              Authorization: `Bearer ${idToken}`,
            },
            cache: "no-store",
          });
        };
        let res = await fetchAccess(false);
        if (!res || !active) return;
        if (res.status === 401) {
          res = await fetchAccess(true);
          if (!res || !active) return;
        }
        const data = (await res.json()) as AiAccessStatusResponse;
        if (!active) return;

        // Strictly trust server-verified access state (zero client-side allowlist bypass)
        const effectiveData: AiAccessStatusResponse =
          res.ok && data.ok
            ? data
            : {
                ...data,
                ok: false,
                access: data.access === "unconfigured" ? "unconfigured" : "locked",
              };

        setAccessInfo(effectiveData);
        if (effectiveData.firestoreRulesPending) {
          setRulesPendingNotice(
            "Reguly Firestore dla Asystentow AI oczekuja na publikacje przez wlasciciela. Panel zapisu uruchomi sie natychmiast po ich wdrozeniu."
          );
        }

        if (
          effectiveData.ok &&
          (effectiveData.access === "admin_preview" || effectiveData.access === "user_active")
        ) {
          await loadUserProfile(user);
        } else {
          setProfileRecord(null);
        }
      } catch {
        if (!active) return;
        setAccessInfo({
          ok: false,
          access: "locked",
          error: "Nie udalo sie zweryfikowac uprawnien po stronie serwera.",
        });
      } finally {
        if (active) setVerifyingServer(false);
      }
    };

    const timer = window.setTimeout(() => {
      if (!active) return;
      if (user) {
        setVerifyingServer(true);
        setAuthError(null);
        setServerError(null);
      }
      void runVerification();
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [authReady, user, loadUserProfile]);

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const handleLogin = async () => {
    setBusy(true);
    setAuthError(null);
    clearLastRedirectAuthError();
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err, lang));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOutUser();
      setAccessInfo({ ok: false, access: "locked" });
      setProfileRecord(null);
      setStudioMode("view");
      setRulesPendingNotice(null);
      setServerError(null);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyUid = () => {
    const uid = user?.uid || accessInfo?.uid;
    if (!uid) return;
    void navigator.clipboard.writeText(uid);
    setCopiedUid(true);
    window.setTimeout(() => setCopiedUid(false), 2000);
  };

  const handleCreateProfile = async (
    config: AssistantProfileConfig,
    saveMode: "draft" | "testing" | "active"
  ) => {
    if (!user) return;
    setSaving(true);
    setServerError(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/profile", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mode: saveMode,
          profile: config,
        }),
      });
      const data = (await res.json()) as ProfileApiResponse;
      if (!res.ok || !data.ok || !data.profile) {
        if (data.code === "FIRESTORE_RULES_PENDING") {
          setRulesPendingNotice(data.error || "Reguly Firestore nie sa jeszcze opublikowane.");
        }
        setServerError(data.error || "Nie udalo sie zapisac profilu asystenta.");
        return;
      }
      setProfileRecord(data.profile);
      if (data.access) {
        setEntitlementState({
          slots: data.access.entitlementSlots,
          consumed: data.access.entitlementConsumed,
          generation: data.access.entitlementGeneration,
        });
      }
      setStudioMode("view");
      setWorkspaceTab("workspace");
      showTempNotice(
        saveMode === "draft"
          ? "Szkic asystenta zostal zapisany na Twoim koncie."
          : saveMode === "testing"
            ? "Asystent zostal zapisany w trybie testowym (sandbox)."
            : "Profil Twojego darmowego asystenta zostal utworzony i zapisany."
      );
    } catch {
      setServerError("Blad sieci podczas zapisywania profilu.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateProfile = async (
    config: AssistantProfileConfig,
    saveMode: "draft" | "testing" | "active"
  ) => {
    if (!user) return;
    setSaving(true);
    setServerError(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/profile", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mode: saveMode,
          profile: config,
        }),
      });
      const data = (await res.json()) as ProfileApiResponse;
      if (!res.ok || !data.ok || !data.profile) {
        setServerError(data.error || "Nie udalo sie zaktualizowac profilu asystenta.");
        return;
      }
      setProfileRecord(data.profile);
      setStudioMode("view");
      setWorkspaceTab("workspace");
      showTempNotice("Zmiany w profilu asystenta zostały zapisane.");
    } catch {
      setServerError("Błąd sieci podczas zapisywania zmian.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveKnowledgeTiles = async (
    nextTiles: AssistantKnowledgeTile[],
    noticeMsg: string
  ): Promise<boolean> => {
    if (!user || !profileRecord) return false;
    setSaving(true);
    setServerError(null);
    try {
      const idToken = await user.getIdToken();
      const saveMode: "draft" | "testing" | "active" =
        profileRecord.status === "active" || profileRecord.status === "testing"
          ? profileRecord.status
          : "draft";
      const res = await fetch("/api/ai-assistants/profile", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mode: saveMode,
          profile: {
            ...profileRecord.profile,
            knowledgeTiles: nextTiles,
          },
        }),
      });
      const data = (await res.json()) as ProfileApiResponse;
      if (!res.ok || !data.ok || !data.profile) {
        setServerError(data.error || "Nie udało się zapisać bazy wiedzy asystenta.");
        return false;
      }
      setProfileRecord(data.profile);
      showTempNotice(noticeMsg);
      return true;
    } catch {
      setServerError("Błąd sieci podczas zapisywania kafelków bazy wiedzy.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (nextStatus: "draft" | "testing" | "paused" | "active") => {
    if (!user) return;
    setSaving(true);
    setServerError(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/profile", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "set_status", status: nextStatus }),
      });
      const data = (await res.json()) as ProfileApiResponse;
      if (!res.ok || !data.ok || !data.profile) {
        setServerError(data.error || "Nie udalo sie zmienic statusu asystenta.");
        return;
      }
      setProfileRecord(data.profile);
      showTempNotice(`Zmieniono status asystenta na: ${nextStatus}.`);
    } catch {
      setServerError("Blad sieci podczas zmiany statusu.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBusinessProfile = async (
    bizConfig: BusinessProfileConfig
  ): Promise<BusinessProfileRecord | null> => {
    if (!user) return null;
    setServerError(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/profile", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "save_business_profile",
          businessProfile: bizConfig,
        }),
      });
      const data = (await res.json()) as ProfileApiResponse;
      if (!res.ok || !data.ok || !data.businessProfile) {
        setServerError(data.error || "Nie udalo sie zapisac Profilu Firmy.");
        return null;
      }
      setBusinessProfile(data.businessProfile);
      showTempNotice("Wspolny Profil Firmy zostal zapisany.");
      return data.businessProfile;
    } catch {
      setServerError("Blad sieci podczas zapisu Profilu Firmy.");
      return null;
    }
  };

  const handleArchiveProfile = async () => {
    if (!user) return;
    setSaving(true);
    setServerError(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/profile", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "archive" }),
      });
      const data = (await res.json()) as ProfileApiResponse;
      if (!res.ok || !data.ok || !data.profile) {
        setServerError(data.error || "Nie udalo sie zarchiwizowac profilu.");
        return;
      }
      setProfileRecord(data.profile);
      setStudioMode("view");
      setWorkspaceTab("workspace");
      showTempNotice(
        "Profil asystenta zostal zarchiwizowany. Limit 1 darmowego asystenta pozostaje wykorzystany."
      );
    } catch {
      setServerError("Blad sieci podczas archiwizacji profilu.");
    } finally {
      setSaving(false);
    }
  };

  const pl = lang === "pl";
  const isUnlocked =
    Boolean(user) &&
    accessInfo?.ok === true &&
    (accessInfo.access === "admin_preview" || accessInfo.access === "user_active");
  const isAdminSession = isUnlocked && accessInfo?.isAdmin === true;

  if (!authReady || verifyingServer) {
    return (
      <div className="mx-auto max-w-2xl py-16">
        <div className="space-y-3 rounded-3xl border border-[#20252B]/12 bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-bold text-[#20252B]">
            {pl
              ? "Weryfikuję uprawnienia dostępu po stronie serwera..."
              : "Verifying server-side access permissions..."}
          </p>
        </div>
      </div>
    );
  }

  // ============================================================================
  // UNLOCKED WORKSPACE: AUTHORIZED USER OR ADMINISTRATOR
  // ============================================================================
  if (isUnlocked && user && accessInfo) {
    const canCreateNew = !profileRecord && !entitlementState.consumed;
    const slotText =
      profileRecord || entitlementState.consumed
        ? pl
          ? "Limit konta: 1 / 1 wykorzystany"
          : "Account limit: 1 / 1 used"
        : pl
          ? "Darmowy slot: 1 / 1 wolne miejsce"
          : "Free slot: 1 / 1 available";

    const isFreePlan =
      !isAdminSession &&
      (accessInfo.planTier === "free_25_daily" ||
        accessInfo.dailyMessageLimit === 100 ||
        accessInfo.dailyMessageLimit === 25);
    const planLabel = isAdminSession
      ? pl
        ? "Plan administratora"
        : "Admin access"
      : isFreePlan
        ? pl
          ? "Plan darmowy: 100 odpowiedzi AI / dzień"
          : "Free plan: 100 AI replies / day"
        : pl
          ? "Konto zaproszone: bez limitu dziennego planu"
          : "Invited account: no 100/day cap";

    return (
      <div className="space-y-6">
        {/* Studio Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#20252B] bg-[#20252B] p-6 text-white">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#E98636]/40 bg-[#E98636]/15 text-[#E98636]">
              {isAdminSession ? (
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              ) : (
                <UserCheck className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#F5D6B8]">
                <span>
                  {isAdminSession
                    ? pl
                      ? "Dostęp administratora zweryfikowany"
                      : "Admin Access Verified"
                    : pl
                      ? "Dostęp użytkownika aktywny"
                      : "User Access Active"}
                </span>
                <span aria-hidden="true">·</span>
                <span>{planLabel}</span>
              </div>
              <h1 className="mt-0.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {pl ? "Asystenci AI - Studio Kreatora" : "AI Assistants - Creator Studio"}
              </h1>
              <p className="mt-0.5 truncate text-xs text-[#C6CDD6]">
                {user.email || accessInfo.uid} · UID: {accessInfo.uid}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                canCreateNew
                  ? "border-[#DCE8E6]/40 bg-[#1F4E4A] text-[#DCE8E6]"
                  : "border-[#E98636]/40 bg-[#E98636]/15 text-[#F5D6B8]"
              }`}
            >
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{slotText}</span>
            </span>

            <Link
              href="/asystenci-ai/sprawy"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E98636]/45 bg-[#E98636] px-3.5 py-2 text-xs font-extrabold text-[#20252B] transition-colors hover:bg-[#F29C54]"
            >
              <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {pl ? "Centrum spraw i leadów" : "Cases & Leads"}
                {unreadInboxCount > 0 ? ` (${unreadInboxCount})` : ""}
              </span>
            </Link>

            {isAdminSession && (
              <>
                <button
                  type="button"
                  onClick={() => setShowFoundationTab((v) => !v)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20 cursor-pointer"
                >
                  <Layers className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                  <span>{showFoundationTab ? "Wróć do Studia" : "Architektura"}</span>
                </button>
                <Link
                  href="/admin"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#E98636] px-3.5 py-2 text-xs font-extrabold text-[#20252B] transition-colors hover:bg-[#DC7524]"
                >
                  <span>{pl ? "Panel Admina" : "Admin Console"}</span>
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={busy}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pl ? "Wyloguj" : "Sign out"}</span>
            </button>
          </div>
        </header>

        {/* Notices */}
        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-[#1F4E4A]/30 bg-[#DCE8E6] px-4 py-3 text-xs font-bold text-[#1F4E4A]"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {rulesPendingNotice && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[#A94D0E]/35 bg-[#FDF5EC] p-4 text-xs leading-relaxed text-[#7F3609]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-extrabold">Oczekiwanie na publikację reguł Firestore</p>
              <p>{rulesPendingNotice}</p>
            </div>
          </div>
        )}

        {serverError && studioMode === "view" && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[#9A2C22]/30 bg-[#FBEAE8] p-4 text-xs font-semibold text-[#9A2C22]"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        {/* Optional Admin Architecture Reference View */}
        {isAdminSession && showFoundationTab ? (
          <AiAssistantWizardPreview lang={lang} accessInfo={accessInfo} />
        ) : profileLoading ? (
          <div className="flex items-center justify-center gap-2.5 rounded-3xl border border-[#20252B]/12 bg-white p-12 text-sm font-semibold text-[#4E5866]">
            <RefreshCw className="h-4 w-4 animate-spin text-[#A94D0E]" aria-hidden="true" />
            <span>Wczytywanie profilu asystenta z serwera...</span>
          </div>
        ) : studioMode === "create" ? (
          <AssistantStudioWizard
            mode="create"
            user={user}
            businessProfile={businessProfile}
            onSaveBusinessProfile={handleSaveBusinessProfile}
            busy={saving}
            serverError={serverError}
            onCancel={() => {
              setServerError(null);
              setStudioMode("view");
            }}
            onSubmit={handleCreateProfile}
          />
        ) : studioMode === "edit" && profileRecord ? (
          <AssistantStudioWizard
            mode="edit"
            user={user}
            initialConfig={profileRecord.profile}
            initialStatus={profileRecord.status}
            businessProfile={businessProfile}
            onSaveBusinessProfile={handleSaveBusinessProfile}
            busy={saving}
            serverError={serverError}
            onCancel={() => {
              setServerError(null);
              setStudioMode("view");
            }}
            onSubmit={handleUpdateProfile}
          />
        ) : profileRecord ? (
          <div className="space-y-5">
            {/* Clean Workspace Navigation Tabs */}
            <nav
              aria-label="Sekcje obszaru roboczego Asystenci AI"
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#20252B]/12 bg-white p-2"
            >
              {(
                [
                  {
                    id: "workspace",
                    label: pl ? "Czat z asystentem" : "Assistant Chat",
                    icon: <MessageSquare className="h-4 w-4" aria-hidden="true" />,
                  },
                  {
                    id: "knowledge",
                    label: pl
                      ? `Baza wiedzy (${(profileRecord.profile.knowledgeTiles ?? []).filter((t) => t.active !== false).length})`
                      : `Knowledge Base (${(profileRecord.profile.knowledgeTiles ?? []).filter((t) => t.active !== false).length})`,
                    icon: <BookOpen className="h-4 w-4" aria-hidden="true" />,
                  },
                  {
                    id: "profile",
                    label: pl ? "Ustawienia i profil" : "Settings & Profile",
                    icon: <Settings2 className="h-4 w-4" aria-hidden="true" />,
                  },
                  {
                    id: "publish",
                    label: pl ? "Publikacja i zużycie" : "Publishing & Usage",
                    icon: <Globe className="h-4 w-4" aria-hidden="true" />,
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setWorkspaceTab(item.id)}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                    workspaceTab === item.id
                      ? "bg-[#20252B] text-white"
                      : "text-[#4E5866] hover:bg-[#FAF8F4] hover:text-[#20252B]"
                  }`}
                >
                  <span className={workspaceTab === item.id ? "text-[#E98636]" : ""}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>

            {workspaceTab === "workspace" && (
              <AssistantWorkspaceView
                user={user}
                profileRecord={profileRecord}
                dailyMessageLimit={isAdminSession ? null : (accessInfo.dailyMessageLimit ?? null)}
                onOpenKnowledge={() => setWorkspaceTab("knowledge")}
                onEditProfile={
                  profileRecord.status !== "archived"
                    ? () => {
                        setServerError(null);
                        setStudioMode("edit");
                      }
                    : undefined
                }
              />
            )}

            {workspaceTab === "profile" && (
              <AssistantProfileView
                record={profileRecord}
                busy={saving}
                onStatusChange={handleStatusChange}
                onEdit={
                  profileRecord.status !== "archived"
                    ? () => {
                        setServerError(null);
                        setStudioMode("edit");
                      }
                    : undefined
                }
                onArchive={
                  profileRecord.status !== "archived" ? handleArchiveProfile : undefined
                }
              />
            )}

            {workspaceTab === "knowledge" && (
              <div className="space-y-5">
                <AssistantKnowledgeTilesPanel
                  mode="workspace"
                  tiles={profileRecord.profile.knowledgeTiles ?? []}
                  roleCategory={profileRecord.profile.roleCategory}
                  saving={saving}
                  onSaveTiles={handleSaveKnowledgeTiles}
                  onOpenChat={() => setWorkspaceTab("workspace")}
                />
                {isAdminSession && (
                  <details className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                    <summary className="cursor-pointer text-xs font-bold text-[#4E5866] hover:text-[#20252B]">
                      Zaawansowane (tylko admin): zewnętrzne pliki PDF/DOCX (Cloudflare R2 / Vectorize)
                    </summary>
                    <div className="mt-4">
                      <AssistantKnowledgeBasePanel user={user} />
                    </div>
                  </details>
                )}
              </div>
            )}

            {workspaceTab === "publish" && (
              <AssistantOwnerRuntimePanel user={user} assistantStatus={profileRecord.status} />
            )}
          </div>
        ) : (
          /* Empty state: Either ready to create 1 free assistant OR slot already consumed */
          <section className="rounded-3xl border border-[#20252B]/14 bg-white p-6 sm:p-10 shadow-[0_24px_60px_-34px_rgba(32,37,43,0.18)]">
            <div className="mx-auto max-w-2xl text-center space-y-5">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
                <Sparkles className="h-7 w-7" aria-hidden="true" />
              </div>

              {canCreateNew ? (
                <>
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#DCE8E6] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#1F4E4A]">
                    <span>1 darmowy asystent na konto</span>
                  </div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[#20252B] sm:text-3xl">
                    Stwórz swojego pierwszego asystenta AI
                  </h2>
                  <p className="text-sm leading-relaxed text-[#4E5866]">
                    W 8 prostych krokach wybierzesz gotowy profil branżowy lub ustawisz od zera rolę,
                    12 parametrów stylu komunikacji, kafelki bazy wiedzy (cennik, dostawa, oferty) oraz zasady bezpieczeństwa.
                  </p>
                  <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-3 pt-2">
                    <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                      <p className="text-xs font-extrabold text-[#20252B]">1. Prowadzony kreator</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
                        Gotowe presety zadań, cech stylu, pytań FAQ i reguł bezpieczeństwa.
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                      <p className="text-xs font-extrabold text-[#20252B]">2. Żywa baza wiedzy</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
                        W każdej chwili dopiszesz nowe kafelki i aktualizacje z datą (np. koszt dostawy), a bot od razu się ich nauczy.
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
                      <p className="text-xs font-extrabold text-[#20252B]">3. Bezpieczny zapis</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
                        Profil jest przypisany wyłącznie do Twojego konta Google i dostępny z każdego urządzenia.
                      </p>
                    </div>
                  </div>
                  <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={Boolean(rulesPendingNotice)}
                      onClick={() => {
                        setServerError(null);
                        setStudioMode("create");
                      }}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#20252B] px-6 py-3 text-sm font-extrabold text-white transition-colors hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                      <span>Rozpocznij tworzenie asystenta</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#FDF5EC] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
                    <span>Limit darmowego konta wykorzystany</span>
                  </div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[#20252B]">
                    Darmowe miejsce na asystenta zostało już wykorzystane
                  </h2>
                  <p className="text-sm leading-relaxed text-[#4E5866]">
                    Każde uprawnione konto obejmuje 1 darmowego asystenta AI. Jeśli Twój poprzedni
                    profil został zarchiwizowany i potrzebujesz nowego miejsca, skontaktuj się z
                    administratorem.
                  </p>
                </>
              )}
            </div>
          </section>
        )}
      </div>
    );
  }

  // ============================================================================
  // GUEST SIGN-IN & LOCKED STATES: SUSPENDED, REVOKED, UNCONFIGURED
  // ============================================================================
  const accessStatus = accessInfo?.accessStatus ?? "not_granted";
  const isUnconfigured = accessInfo?.access === "unconfigured";
  const isSuspended = Boolean(user) && accessStatus === "suspended";
  const isRevoked = Boolean(user) && accessStatus === "revoked";
  const isNotGranted = Boolean(user) && !isSuspended && !isRevoked && !isUnconfigured;
  const isGuest = !user && !isUnconfigured;

  const badgeText = isSuspended
    ? pl
      ? "Dostęp tymczasowo zawieszony"
      : "Access Temporarily Suspended"
    : isRevoked
      ? pl
        ? "Dostęp cofnięty przez administratora"
        : "Access Revoked by Administrator"
      : isGuest
        ? pl
          ? "Darmowe konto - 1 asystent i 100 odpowiedzi dziennie"
          : "Free Account - 1 Assistant & 100 Daily Replies"
        : pl
          ? "Dostęp kontrolowany przez administratora"
          : "Administrator-Controlled Access";

  const headingText = isSuspended
    ? pl
      ? "Dostęp do Asystentów AI jest zawieszony"
      : "AI Assistants Access Suspended"
    : isRevoked
      ? pl
        ? "Dostęp do Asystentów AI został cofnięty"
        : "AI Assistants Access Revoked"
      : isNotGranted
        ? pl
          ? "Nie udało się potwierdzić dostępu"
          : "Access Verification Required"
        : pl
          ? "Asystenci AI - zaloguj się za darmo"
          : "AI Assistants - Sign In Free";

  const descriptionText = isUnconfigured
    ? accessInfo?.error ||
      (pl
        ? "Weryfikacja uprawnień po stronie serwera jest chwilowo niedostępna. Odśwież stronę za chwilę."
        : "Server-side access verification is temporarily unavailable. Please retry in a moment.")
    : isSuspended
      ? pl
        ? "Twój dostęp do modułu Asystenci AI został tymczasowo zawieszony przez administratora. Twoja zapisana konfiguracja asystenta pozostaje bezpiecznie zachowana."
        : "Your AI Assistants access is temporarily suspended by the administrator. Your saved assistant profile remains safely preserved."
      : isRevoked
        ? pl
          ? "Twój dostęp do modułu Asystenci AI został cofnięty. Zapisane dane nie zostały utracone i mogą zostać przywrócone przez administratora."
          : "Your AI Assistants access has been revoked. Saved profile data is preserved until restored by an administrator."
        : isNotGranted
          ? pl
            ? `Konto ${user?.email || ""} jest zalogowane, ale serwer nie potwierdził aktywnego dostępu. Możesz odświeżyć stronę lub przekazać administratorowi swój identyfikator Firebase UID poniżej.`
            : `Account ${user?.email || ""} is signed in, but server access verification did not complete. Refresh or share your Firebase UID below.`
          : pl
            ? "Twórz własnego asystenta AI dopasowanego do Twojej firmy w 8 prostych krokach. Każdy zalogowany użytkownik otrzymuje 1 darmowego asystenta oraz 100 odpowiedzi AI dziennie."
            : "Create your own company AI assistant in 8 guided steps. Every signed-in user gets 1 free assistant and 100 AI replies per day.";

  return (
    <div className="mx-auto max-w-2xl py-8 sm:py-14">
      <div className="overflow-hidden rounded-3xl border border-[#20252B]/14 bg-white shadow-[0_24px_60px_-30px_rgba(32,37,43,0.2)]">
        <div className="bg-[#20252B] px-6 py-9 text-center text-white sm:px-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E98636]/40 bg-[#E98636]/15 text-[#E98636]">
            {isGuest ? (
              <Bot className="h-7 w-7" aria-hidden="true" />
            ) : (
              <Lock className="h-7 w-7" aria-hidden="true" />
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E98636]/35 bg-[#E98636]/12 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#F5D6B8]">
            <KeyRound className="h-3 w-3" aria-hidden="true" />
            <span>{badgeText}</span>
          </div>

          <h1 className="mt-4 text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
            {headingText}
          </h1>

          <p className="mx-auto mt-3 max-w-lg text-xs leading-relaxed text-[#D2D6DC] sm:text-sm">
            {descriptionText}
          </p>
        </div>

        <div className="space-y-5 p-6 sm:p-8">
          {/* Show Firebase UID box only for suspended/revoked or unverified access states */}
          {user && (
            <div className="rounded-2xl border border-[#20252B]/14 bg-[#FAF8F4] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#4E5866]">
                  Twój identyfikator Firebase UID
                </span>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#20252B]/18 bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                >
                  {copiedUid ? (
                    <>
                      <Check className="h-3 w-3 text-[#1F4E4A]" aria-hidden="true" />
                      <span>Skopiowano UID</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3 text-[#A94D0E]" aria-hidden="true" />
                      <span>Kopiuj UID</span>
                    </>
                  )}
                </button>
              </div>
              <p className="break-all rounded-xl border border-[#20252B]/10 bg-white px-3 py-2 font-mono text-xs font-semibold text-[#20252B]">
                {user.uid}
              </p>
              <p className="text-[11px] text-[#4E5866]">
                Administrator może dodać zaproszenie e-mail (bez limitu dziennego planu) lub zarządzać dostępem na podstawie identyfikatora Firebase UID.
              </p>
            </div>
          )}

          {/* Honest preview of product scope */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#20252B]">
                <Sparkles className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
                <span>{pl ? "8-etapowy kreator + 7 presetów" : "8-Step Creator + 7 Presets"}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4E5866]">
                {pl
                  ? "Definiowanie roli, branży, 12 parametrów stylu komunikacji, wiedzy firmowej RAG i zasad bezpieczeństwa bez prompt engineeringu."
                  : "Define role, industry, 12 communication style settings, company RAG knowledge, and guardrails in a guided 8-step flow."}
              </p>
            </div>
            <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#20252B]">
                <ShieldCheck className="h-4 w-4 text-[#1F4E4A]" aria-hidden="true" />
                <span>
                  {pl
                    ? "1 asystent + 100 odpowiedzi dziennie"
                    : "1 Assistant + 100 Replies / Day"}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4E5866]">
                {pl
                  ? "Pełna izolacja danych konta, klucze API wyłącznie po stronie serwera oraz możliwość edycji własnego profilu. Konta zaproszone e-mail działają bez limitu 100/dzień."
                  : "Full tenant data isolation, server-only API keys, and profile edits. Email-invited accounts run without the 100/day cap."}
              </p>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#9A2C22]/25 bg-[#FBEAE8] p-3 text-xs font-semibold text-[#9A2C22]"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          {!user ? (
            <button
              type="button"
              disabled={busy || !cloudReady}
              onClick={() => void handleLogin()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-5 py-3 text-xs font-extrabold text-white transition-colors hover:bg-[#313840] disabled:opacity-50 cursor-pointer sm:text-sm"
            >
              <LogIn className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
              <span>
                {busy
                  ? pl
                    ? "Logowanie..."
                    : "Signing in..."
                  : pl
                    ? "Zaloguj się przez Google (za darmo)"
                    : "Sign in with Google (Free)"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSignOut()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-5 py-3 text-xs font-extrabold text-white transition-colors hover:bg-[#313840] disabled:opacity-50 cursor-pointer sm:text-sm"
            >
              <LogOut className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
              <span>
                {pl ? "Wyloguj i przełącz konto Google" : "Sign out and switch account"}
              </span>
            </button>
          )}

          <div className="grid grid-cols-1 gap-2.5 border-t border-[#20252B]/10 pt-4 sm:grid-cols-2">
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-4 py-2 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#FAF8F4]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pl ? "Wróć na stronę główną" : "Back to Home"}</span>
            </Link>
            <Link
              href="/blog"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-4 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#A94D0E]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
              <span>{pl ? "Przejdź do Bloga i Poradników" : "Explore Blog & Guides"}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
