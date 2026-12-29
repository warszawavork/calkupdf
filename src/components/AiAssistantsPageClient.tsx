"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Inbox,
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
} from "lucide-react";
import { AiAssistantWizardPreview } from "@/components/AiAssistantWizardPreview";
import { AssistantKnowledgeBasePanel } from "@/components/AssistantKnowledgeBasePanel";
import { AssistantKnowledgeBooksLibrary } from "@/components/AssistantKnowledgeBooksLibrary";
import { AssistantKnowledgeTilesPanel } from "@/components/AssistantKnowledgeTilesPanel";
import { AssistantOwnerRuntimePanel } from "@/components/AssistantOwnerRuntimePanel";
import { AssistantProfileView } from "@/components/AssistantProfileView";
import { AssistantStudioWizard } from "@/components/AssistantStudioWizard";
import { AssistantTeamBotsBar } from "@/components/AssistantTeamBotsBar";
import { AssistantVisualFlowHub } from "@/components/AssistantVisualFlowHub";
import { AssistantWorkspaceView } from "@/components/AssistantWorkspaceView";
import { FoxAiStudioCard } from "@/components/FoxAiStudioCard";
import { StudioAdSlot } from "@/components/StudioAdSlot";
import type { AiAccessStatusResponse } from "@/lib/aiAssistantsContracts";
import {
  MAX_KNOWLEDGE_TILES,
  MAX_TEAM_BOTS,
  resolveActiveTeamBot,
  resolveEffectiveTeamBots,
  TEAM_BOT_ROLE_PRESETS,
  type AssistantKnowledgeTile,
  type AssistantProfileConfig,
  type AssistantProfileRecord,
  type AssistantTeamBot,
  type BusinessProfileConfig,
  type BusinessProfileRecord,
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
  const [headerCollapsed, setHeaderCollapsed] = useState(false);

  const cloudReady = isFirebaseConfigured();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (localStorage.getItem("calcupdf_ai_studio_header_collapsed_v1") === "1") {
          setHeaderCollapsed(true);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const toggleHeaderCollapsed = () => {
    setHeaderCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("calcupdf_ai_studio_header_collapsed_v1", next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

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

  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);

  const handleSaveTeamBots = async (
    nextBots: AssistantTeamBot[],
    nextActiveBotId: string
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
      const primaryBot = nextBots[0];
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
            ...(primaryBot
              ? {
                  name: primaryBot.name,
                  greeting: primaryBot.greeting,
                  voicePerspective: primaryBot.voicePerspective,
                }
              : {}),
            teamBots: nextBots.slice(0, MAX_TEAM_BOTS),
            activeBotId: nextActiveBotId,
          },
        }),
      });
      const data = (await res.json()) as ProfileApiResponse;
      if (!res.ok || !data.ok || !data.profile) {
        setServerError(data.error || "Nie udalo sie zapisac zespolu botow AI.");
        return false;
      }
      setProfileRecord(data.profile);
      setSelectedBotId(nextActiveBotId);
      showTempNotice("Zapisano ustawienia zespolu botow AI - zmiany sa juz aktywne.");
      return true;
    } catch {
      setServerError("Blad sieci podczas zapisywania zespolu botow AI.");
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
      <div className="mx-auto max-w-2xl min-h-[640px] flex items-center justify-center py-16">
        <div className="w-full space-y-3 rounded-3xl border border-[#20252B]/12 bg-white p-8 text-center">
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

    const activeTileCount = (profileRecord?.profile.knowledgeTiles ?? []).filter(
      (t) => t.active !== false
    ).length;
    const activeBookCount = (profileRecord?.profile.knowledgeBooks ?? []).filter(
      (b) => b.active !== false
    ).length;
    const knowledgeCountSummary =
      activeBookCount > 0
        ? `${activeBookCount} dok. · ${activeTileCount}/${MAX_KNOWLEDGE_TILES}`
        : `${activeTileCount}/${MAX_KNOWLEDGE_TILES}`;
    const showStudioTabs =
      Boolean(profileRecord) &&
      !profileLoading &&
      studioMode === "view" &&
      !(isAdminSession && showFoundationTab);

    const studioNavItems = [
      {
        id: "workspace" as const,
        label: pl ? "1. Czat z asystentem" : "1. Assistant Chat",
        shortLabel: pl ? "Czat" : "Chat",
        icon: <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: "knowledge" as const,
        label: pl
          ? `2. Baza wiedzy (${knowledgeCountSummary})`
          : `2. Knowledge (${knowledgeCountSummary})`,
        shortLabel: pl
          ? `Wiedza (${activeBookCount > 0 ? `${activeBookCount}+${activeTileCount}` : activeTileCount})`
          : `Knowledge (${activeBookCount > 0 ? `${activeBookCount}+${activeTileCount}` : activeTileCount})`,
        icon: <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: "publish" as const,
        label: pl
          ? "3. Jak pracować w przestrzeni rozmów AI"
          : "3. How to Use AI Workspace",
        shortLabel: pl ? "Jak pracować" : "Guide",
        icon: <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: "profile" as const,
        label: pl ? "4. Profil i styl" : "4. Profile & Tone",
        shortLabel: pl ? "Profil" : "Profile",
        icon: <Settings2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
    ];

    const assistantDisplayName = profileRecord?.profile.name
      ? profileRecord.profile.name
      : pl
        ? "Twój Asystent Firmowy AI"
        : "Your Business AI Assistant";

    return (
      <div className="space-y-2">
        {/* Compact Collapsible Studio Header + Integrated Navigation */}
        <header className="relative overflow-hidden rounded-2xl border border-[#20252B]/10 bg-white shadow-[0_10px_28px_-24px_rgba(32,37,43,0.18)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#20252B] via-[#E98636] to-[#1F4E4A]"
          />

          {headerCollapsed ? (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#20252B]/10 bg-[#FAF8F4]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/assets/fox-ai-avatar.webp"
                    alt={pl ? "Lisek CalcuPDF Studio AI" : "CalcuPDF AI Studio Fox"}
                    width={64}
                    height={64}
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <h1 className="truncate text-sm font-extrabold tracking-tight text-[#20252B]">
                  {assistantDisplayName}
                </h1>
              </div>

              {showStudioTabs && (
                <nav
                  aria-label="Sekcje obszaru roboczego Asystenci AI"
                  className="flex flex-wrap items-center gap-1"
                >
                  {studioNavItems.map((item) => {
                    const active = workspaceTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setWorkspaceTab(item.id)}
                        className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? "bg-[#20252B] text-white"
                            : "text-[#4E5866] hover:bg-[#FAF8F4] hover:text-[#20252B]"
                        }`}
                      >
                        <span className={active ? "text-[#E98636]" : "text-[#A94D0E]"}>
                          {item.icon}
                        </span>
                        <span>{item.shortLabel}</span>
                      </button>
                    );
                  })}
                </nav>
              )}

              <div className="flex items-center gap-1.5">
                <Link
                  href="/asystenci-ai/sprawy"
                  className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-[#E98636]/35 bg-[#FDF1E5] px-2.5 py-1 text-xs font-bold text-[#A94D0E] transition-colors hover:bg-[#FAE4CE]"
                >
                  <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {pl ? "Skrzynka" : "Inbox"}
                    {unreadInboxCount > 0 ? ` (${unreadInboxCount})` : ""}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={toggleHeaderCollapsed}
                  aria-expanded={false}
                  data-testid="studio-header-toggle"
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1 text-xs font-bold text-[#20252B] transition-colors hover:border-[#A94D0E] cursor-pointer"
                >
                  <ChevronDown className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                  <span>{pl ? "Rozwiń" : "Expand"}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#20252B]/10 bg-[#FAF8F4]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/assets/fox-ai-avatar.webp"
                      alt={pl ? "Lisek CalcuPDF Studio AI" : "CalcuPDF AI Studio Fox"}
                      width={80}
                      height={80}
                      className="h-full w-full object-cover object-center"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h1 className="truncate text-base font-extrabold tracking-tight text-[#20252B] sm:text-lg">
                        {assistantDisplayName}
                      </h1>
                      <span className="text-[11px] font-bold text-[#1F4E4A]">{planLabel}</span>
                    </div>
                    <p
                      className="truncate text-[11px] text-[#5B6470] tabular-nums"
                      title={`UID: ${accessInfo.uid}`}
                    >
                      {pl ? "Studio AI" : "AI Studio"} · {user.email || accessInfo.uid} · {slotText}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    href="/asystenci-ai/sprawy"
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#E98636]/40 bg-[#FDF1E5] px-3 py-1.5 text-xs font-extrabold text-[#A94D0E] transition-colors hover:bg-[#FAE4CE]"
                  >
                    <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {pl ? "Skrzynka spraw" : "Cases Inbox"}
                      {unreadInboxCount > 0 ? ` (${unreadInboxCount})` : ""}
                    </span>
                  </Link>

                  {isAdminSession && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowFoundationTab((v) => !v)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#20252B]/35 cursor-pointer"
                      >
                        <Layers className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                        <span>
                          {showFoundationTab
                            ? pl
                              ? "Wróć do czatu"
                              : "Back to Chat"
                            : pl
                              ? "Ustawienia Twojego pomocnika AI"
                              : "AI Helper Settings"}
                        </span>
                      </button>
                      <Link
                        href="/admin"
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-[#313840]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                        <span>{pl ? "Panel Admina" : "Admin"}</span>
                      </Link>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    disabled={busy}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3 py-1.5 text-xs font-bold text-[#4E5866] transition-colors hover:border-[#20252B]/30 hover:text-[#20252B] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{pl ? "Wyloguj" : "Sign out"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleHeaderCollapsed}
                    aria-expanded={true}
                    data-testid="studio-header-toggle"
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-bold text-[#4E5866] transition-colors hover:border-[#A94D0E] hover:text-[#20252B] cursor-pointer"
                    title={pl ? "Zwiń pasek nagłówka" : "Collapse studio header"}
                  >
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{pl ? "Zwiń" : "Collapse"}</span>
                  </button>
                </div>
              </div>

              {showStudioTabs && (
                <nav
                  aria-label="Sekcje obszaru roboczego Asystenci AI"
                  className="grid grid-cols-2 gap-1.5 border-t border-[#20252B]/8 bg-[#FAF8F4] px-3 py-1.5 sm:grid-cols-4 sm:px-4"
                >
                  {studioNavItems.map((item) => {
                    const active = workspaceTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setWorkspaceTab(item.id)}
                        className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer sm:justify-start ${
                          active
                            ? "bg-[#20252B] text-white"
                            : "border border-[#20252B]/10 bg-white text-[#20252B] hover:border-[#E98636]/55"
                        }`}
                      >
                        <span className={active ? "text-[#E98636]" : "text-[#A94D0E]"}>
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              )}
            </>
          )}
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
        ) : profileRecord ? (() => {
          const teamBots = resolveEffectiveTeamBots(profileRecord.profile);
          const activeBot = resolveActiveTeamBot(profileRecord.profile, selectedBotId);
          const handleQuickCreateCalculationBot = async () => {
            const existingCalc = teamBots.find((b) => b.rolePreset === "calculation_assistant");
            if (existingCalc) {
              setSelectedBotId(existingCalc.id);
              setWorkspaceTab("workspace");
              return;
            }
            if (teamBots.length >= MAX_TEAM_BOTS) {
              setServerError(`Osiagnieto limit ${MAX_TEAM_BOTS} botow na koncie. Usun jednego lub zmien role istniejacego bota na Kalkulacje.`);
              return;
            }
            const calcPreset = TEAM_BOT_ROLE_PRESETS.find((p) => p.id === "calculation_assistant")!;
            const newId = `bot_calc_${Date.now().toString(36)}`;
            const newCalcBot: AssistantTeamBot = {
              id: newId,
              name: calcPreset.defaultName,
              rolePreset: "calculation_assistant",
              voicePerspective: calcPreset.defaultPerspective,
              roleSubtitle: calcPreset.defaultSubtitle,
              instructions: calcPreset.defaultInstructions,
              greeting: calcPreset.defaultGreeting,
              avatarTone: calcPreset.avatarTone,
              active: true,
              updatedAt: new Date().toISOString(),
            };
            const ok = await handleSaveTeamBots([...teamBots, newCalcBot], newId);
            if (ok) {
              setWorkspaceTab("workspace");
            }
          };
          return (
          <div className="space-y-3.5">
            <AssistantVisualFlowHub
              bots={teamBots}
              activeBotId={activeBot.id}
              activeTab={workspaceTab}
              tiles={profileRecord.profile.knowledgeTiles ?? []}
              books={profileRecord.profile.knowledgeBooks ?? []}
              saving={saving}
              onSelectModeReply={() => {
                const replyBot = teamBots.find((b) => b.rolePreset !== "calculation_assistant") ?? teamBots[0];
                if (replyBot) setSelectedBotId(replyBot.id);
                setWorkspaceTab("workspace");
              }}
              onSelectModeCalculation={() => {
                const calcBot = teamBots.find((b) => b.rolePreset === "calculation_assistant");
                if (calcBot) {
                  setSelectedBotId(calcBot.id);
                  setWorkspaceTab("workspace");
                }
              }}
              onOpenKnowledge={() => setWorkspaceTab("knowledge")}
              onSelectBot={(id) => {
                setSelectedBotId(id);
                setWorkspaceTab("workspace");
              }}
              onQuickCreateCalculationBot={handleQuickCreateCalculationBot}
            />

            <AssistantTeamBotsBar
              bots={teamBots}
              activeBotId={activeBot.id}
              knowledgeTiles={profileRecord.profile.knowledgeTiles ?? []}
              saving={saving}
              onSelectBot={(id) => setSelectedBotId(id)}
              onSaveTeamBots={handleSaveTeamBots}
            />

            {workspaceTab === "workspace" && (
              <AssistantWorkspaceView
                user={user}
                profileRecord={profileRecord}
                activeBot={activeBot}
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
                <AssistantKnowledgeBooksLibrary
                  user={user}
                  books={profileRecord.profile.knowledgeBooks ?? []}
                  onProfileUpdated={(next) => setProfileRecord(next)}
                  onOpenChat={() => setWorkspaceTab("workspace")}
                />
                <AssistantKnowledgeTilesPanel
                  mode="workspace"
                  user={user}
                  tiles={profileRecord.profile.knowledgeTiles ?? []}
                  roleCategory={profileRecord.profile.roleCategory}
                  saving={saving}
                  teamBots={teamBots}
                  activeBotId={activeBot.id}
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
              <div className="space-y-3">
                <section className="overflow-hidden rounded-3xl border border-[#20252B]/12 bg-white p-5 sm:p-6 shadow-[0_20px_50px_-34px_rgba(32,37,43,0.16)] space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#20252B]/8 pb-4">
                    <div className="space-y-1">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
                        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{pl ? "Przewodnik po przestrzeni AI" : "AI Workspace Guide"}</span>
                      </p>
                      <h2 className="text-lg font-extrabold tracking-tight text-[#20252B] sm:text-xl">
                        {pl
                          ? "Jak pracować w przestrzeni rozmów AI"
                          : "How to work in the AI conversation workspace"}
                      </h2>
                      <p className="text-xs leading-relaxed text-[#4E5866]">
                        {pl
                          ? "Krótki schemat 4 kroków, dzięki któremu Twój pomocnik AI odpowiada precyzyjnie w oparciu o aktualne zasady firmy."
                          : "A simple 4-step workflow to keep your AI helper grounded in your current company rules."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab("workspace")}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#313840] cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                        <span>{pl ? "Wróć do czatu" : "Back to chat"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab("knowledge")}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#1F4E4A]/30 bg-[#DCE8E6] px-4 py-2 text-xs font-extrabold text-[#1F4E4A] transition-colors hover:bg-[#CFE1DE] cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{pl ? "Otwórz bazę wiedzy" : "Open knowledge base"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-1.5">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#20252B] text-[11px] font-extrabold text-[#E98636]">
                        1
                      </span>
                      <h3 className="text-sm font-extrabold text-[#20252B]">
                        {pl ? "Testuj asystenta w czacie" : "Test your assistant in chat"}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#4E5866]">
                        {pl
                          ? "Zadawaj realne pytania klientów (o ceny, dostawę, terminy) w zakładce 1. Czat z asystentem i sprawdzaj, czy odpowiedzi są zgodne ze standardem firmy."
                          : "Ask real customer questions (pricing, delivery, lead times) in tab 1 and verify replies match your company standards."}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-1.5">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#1F4E4A] text-[11px] font-extrabold text-white">
                        2
                      </span>
                      <h3 className="text-sm font-extrabold text-[#20252B]">
                        {pl ? "Rozbudowuj bazę wiedzy (do 200 kafelków)" : "Grow your knowledge base (up to 200 tiles)"}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#4E5866]">
                        {pl
                          ? "W zakładce 2. Baza wiedzy dodawaj kafelki (np. Dostawa, Cennik, Gwarancja) lub wklej PDF/tekst - AI samo wyciągnie gotowe reguły z datą aktualizacji."
                          : "Add tiles (Delivery, Pricing, Warranty) or paste a PDF/text in tab 2 so AI extracts structured rules automatically."}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-1.5">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#E98636] text-[11px] font-extrabold text-[#20252B]">
                        3
                      </span>
                      <h3 className="text-sm font-extrabold text-[#20252B]">
                        {pl ? "Porządkuj wątki i skrzynkę spraw" : "Organize threads and cases inbox"}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#4E5866]">
                        {pl
                          ? "W lewym panelu czatu filtruj rozmowy (Wszystkie / Testy / Klienci), nadawaj własne nazwy wątkom i archiwizuj zakończone tematy."
                          : "Filter threads in the left sidebar, rename important conversations, and archive completed topics."}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-1.5">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[#20252B]/15 bg-white text-[11px] font-extrabold text-[#20252B]">
                        4
                      </span>
                      <h3 className="text-sm font-extrabold text-[#20252B]">
                        {pl ? "Dopasuj ton i rolę asystenta" : "Fine-tune tone and role"}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#4E5866]">
                        {pl
                          ? "W zakładce 4. Profil i styl w każdej chwili zmienisz powitanie, długość odpowiedzi, zasady bezpieczeństwa i styl komunikacji z klientem."
                          : "Use tab 4 anytime to refine greeting, reply length, safety guardrails, and communication style."}
                      </p>
                    </div>
                  </div>
                </section>

                {isAdminSession && (
                  <details className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                    <summary className="cursor-pointer text-xs font-bold text-[#4E5866] hover:text-[#20252B]">
                      {pl
                        ? "Zaawansowane (tylko admin): Runtime, zużycie i udostępnianie linku publicznego"
                        : "Advanced (admin only): Runtime, usage & public link sharing"}
                    </summary>
                    <div className="mt-4">
                      <AssistantOwnerRuntimePanel
                        user={user}
                        assistantStatus={profileRecord.status}
                        isAdmin={isAdminSession}
                      />
                    </div>
                  </details>
                )}
              </div>
            )}

            <StudioAdSlot lang={lang} />
          </div>
          );
        })() : (
          /* Empty state: Warm Fox-guided 2-column Welcome before creating up to 3 specialized bots */
          <div className="space-y-6">
            <section className="rounded-3xl border border-[#20252B]/10 bg-white p-6 sm:p-8 shadow-[0_24px_60px_-34px_rgba(32,37,43,0.16)]">
              {canCreateNew ? (
                <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-6">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#1F4E4A]">
                      Do {MAX_TEAM_BOTS} wyspecjalizowanych botów AI · do {MAX_KNOWLEDGE_TILES} kafelków wiedzy
                    </p>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#20252B] sm:text-3xl">
                      Stwórz swojego pierwszego Asystenta AI
                    </h2>
                    <p className="text-sm leading-relaxed text-[#4E5866]">
                      W kilka minut wybierzesz rolę bota, wkleisz cennik lub plik PDF (AI samo
                      wyciągnie kafelki z zasadami i stawkami) i od razu przetestujesz go w czacie.
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={Boolean(rulesPendingNotice)}
                        onClick={() => {
                          setServerError(null);
                          setStudioMode("create");
                        }}
                        className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#20252B] px-6 py-3 text-sm font-extrabold text-white shadow-[0_12px_26px_-14px_rgba(32,37,43,0.65)] transition-colors hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
                      >
                        <Plus className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                        <span>Rozpocznij tworzenie asystenta</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-3">
                      <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                        <p className="text-xs font-extrabold text-[#20252B]">1. Prosty kreator</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#4E5866]">
                          Wybierz branżę i ton odpowiedzi w 1 minutę.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                        <p className="text-xs font-extrabold text-[#20252B]">2. PDF / tekst na kafelki AI</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#4E5866]">
                          Wklej cennik lub PDF, a AI samo wyciągnie kafelki wiedzy.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                        <p className="text-xs font-extrabold text-[#20252B]">3. Ciągłe aktualizacje</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#4E5866]">
                          Dopisz nową stawkę z datą w dowolnym momencie.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="lg:col-span-6">
                    <FoxAiStudioCard lang={lang} />
                  </div>
                </div>
              ) : (
                <div className="mx-auto max-w-xl text-center space-y-4 py-4">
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
                </div>
              )}
            </section>
            <StudioAdSlot lang={lang} />
          </div>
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
          ? `Darmowe konto - do ${MAX_TEAM_BOTS} botów AI i 100 odpowiedzi dziennie łącznie`
          : "Free Account - 1 Assistant & 100 Daily Replies"
        : pl
          ? "Dostęp kontrolowany przez administratora"
          : "Administrator-Controlled Access";

  const headingText = isSuspended
    ? pl
      ? "Dostęp do Studia Asystentów AI jest zawieszony"
      : "AI Assistants Studio Access Suspended"
    : isRevoked
      ? pl
        ? "Dostęp do Studia Asystentów AI został cofnięty"
        : "AI Assistants Studio Access Revoked"
      : isNotGranted
        ? pl
          ? "Nie udało się potwierdzić dostępu"
          : "Access Verification Required"
        : pl
          ? "Twój własny Asystent AI, który zna cennik i zasady Twojej firmy"
          : "Your own AI Assistant that knows your pricing and rules";

  const descriptionText = isUnconfigured
    ? accessInfo?.error ||
      (pl
        ? "Weryfikacja uprawnień po stronie serwera jest chwilowo niedostępna. Odśwież stronę za chwilę."
        : "Server-side access verification is temporarily unavailable. Please retry in a moment.")
    : isSuspended
      ? pl
        ? "Twój dostęp do Studia Asystentów AI został tymczasowo zawieszony przez administratora. Twoja zapisana konfiguracja asystenta pozostaje bezpiecznie zachowana."
        : "Your AI Assistants access is temporarily suspended by the administrator. Your saved assistant profile remains safely preserved."
      : isRevoked
        ? pl
          ? "Twój dostęp do Studia Asystentów AI został cofnięty. Zapisane dane nie zostały utracone i mogą zostać przywrócone przez administratora."
          : "Your AI Assistants access has been revoked. Saved profile data is preserved until restored by an administrator."
        : isNotGranted
          ? pl
            ? `Konto ${user?.email || ""} jest zalogowane, ale serwer nie potwierdził aktywnego dostępu. Odśwież stronę lub przekaż administratorowi swój identyfikator poniżej.`
            : `Account ${user?.email || ""} is signed in, but server access verification did not complete. Refresh or share your ID below.`
          : pl
            ? "Wklej cennik, ofertę lub plik PDF, a AI samo zamieni je w uporządkowane kafelki wiedzy. Twój asystent odpowiada klientom 24/7 dokładnie według Twoich stawek."
            : "Paste your price list, offer, or PDF and AI automatically turns it into structured knowledge tiles. Your assistant replies to clients 24/7 using your exact rules.";

  return (
    <div className="mx-auto max-w-6xl py-2 sm:py-5">
      <div className="relative overflow-hidden rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-8 lg:p-10 shadow-[0_24px_64px_-34px_rgba(32,37,43,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#20252B] via-[#E98636] to-[#1F4E4A]"
        />

        <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: CTA-First Psychology */}
          <div className="space-y-4 lg:col-span-6">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
              {!isGuest && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>
                {isGuest
                  ? pl
                    ? "Studio Asystentów AI · Za darmo z kontem Google"
                    : "AI Assistants Studio · Free with Google"
                  : badgeText}
              </span>
            </p>

            <h1 className="text-balance text-2xl font-extrabold tracking-tight text-[#20252B] leading-[1.14] sm:text-3xl lg:text-[34px]">
              {headingText}
            </h1>

            <p className="text-sm leading-relaxed text-[#4E5866]">{descriptionText}</p>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#9A2C22]/25 bg-[#FBEAE8] p-3 text-xs font-semibold text-[#9A2C22]"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            {/* Primary CTA placed immediately after value proposition */}
            <div className="space-y-2.5 pt-1">
              {!user ? (
                <button
                  type="button"
                  disabled={busy || !cloudReady}
                  onClick={() => void handleLogin()}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-5 py-3 text-sm font-extrabold text-white shadow-[0_14px_28px_-14px_rgba(32,37,43,0.65)] transition-colors hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
                >
                  <LogIn className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                  <span>
                    {busy
                      ? pl
                        ? "Logowanie..."
                        : "Signing in..."
                      : pl
                        ? "Uruchom Asystenta AI przez Google (za darmo)"
                        : "Start Your AI Assistant with Google (Free)"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSignOut()}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-5 py-3 text-sm font-extrabold text-white transition-colors hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
                >
                  <LogOut className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                  <span>
                    {pl ? "Wyloguj i przełącz konto Google" : "Sign out and switch account"}
                  </span>
                </button>
              )}

              {isGuest && (
                <p className="text-center text-[11.5px] font-semibold text-[#626C7A] sm:text-left">
                  {pl
                    ? `Do ${MAX_TEAM_BOTS} botów AI · do ${MAX_KNOWLEDGE_TILES} kafelków wiedzy (wspólnych i per-bot) · 100 odpowiedzi dziennie łącznie · bez karty`
                    : `Up to ${MAX_TEAM_BOTS} AI bots · up to ${MAX_KNOWLEDGE_TILES} knowledge tiles (shared & per-bot) · 100 replies/day pooled · no card`}
                </p>
              )}
            </div>

            {/* Show Firebase UID box ONLY for suspended/revoked or unverified signed-in states */}
            {user && (
              <div className="rounded-2xl border border-[#20252B]/14 bg-[#FAF8F4] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#4E5866]">
                    Twój identyfikator konta (UID)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#20252B]/18 bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                  >
                    {copiedUid ? (
                      <>
                        <Check className="h-3 w-3 text-[#1F4E4A]" aria-hidden="true" />
                        <span>Skopiowano</span>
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
              </div>
            )}

            {/* 3 Unmistakable Human Steps */}
            <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                <p className="text-xs font-extrabold text-[#20252B]">
                  {pl ? "1. Przetestuj czat" : "1. Test chat"}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#4E5866]">
                  {pl
                    ? "Sprawdź od razu, jak bot odpowiada klientom."
                    : "See how your bot replies to real questions."}
                </p>
              </div>
              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                <p className="text-xs font-extrabold text-[#20252B]">
                  {pl ? "2. Naucz z PDF/tekstu" : "2. Teach via PDF"}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#4E5866]">
                  {pl
                    ? "Wklej cennik lub PDF - AI zrobi kafelki."
                    : "Paste pricing or PDF - AI builds tiles."}
                </p>
              </div>
              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                <p className="text-xs font-extrabold text-[#20252B]">
                  {pl ? "3. Udostępnij link" : "3. Share link"}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#4E5866]">
                  {pl
                    ? "Odbieraj gotowe zapytania w Skrzynce spraw."
                    : "Receive client inquiries in your Inbox."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t border-[#20252B]/10 pt-3 text-xs font-bold text-[#4E5866]">
              <Link href="/" className="inline-flex items-center gap-1 hover:text-[#20252B]">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pl ? "Wróć na Start" : "Back to Home"}</span>
              </Link>
              <Link
                href="/asystenci-ai/sprawy"
                className="inline-flex items-center gap-1 text-[#A94D0E] hover:underline"
              >
                <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pl ? "Skrzynka spraw" : "Cases Inbox"}</span>
              </Link>
              <Link href="/blog" className="inline-flex items-center gap-1 hover:text-[#20252B]">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pl ? "Poradniki" : "Guides"}</span>
              </Link>
            </div>
          </div>

          {/* Right Column: Bespoke Signature 3D Fox Studio Visual Showcase */}
          <div className="lg:col-span-6">
            <FoxAiStudioCard lang={lang} />
          </div>
        </div>
      </div>

      <StudioAdSlot lang={lang} />
    </div>
  );
}
