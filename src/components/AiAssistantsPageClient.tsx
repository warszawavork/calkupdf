"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Database,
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
  Sparkles,
  Workflow,
} from "lucide-react";
import { AiAssistantWizardPreview } from "@/components/AiAssistantWizardPreview";
import { AssistantGuardrailsCard } from "@/components/AssistantGuardrailsCard";
import { AssistantKnowledgeBasePanel } from "@/components/AssistantKnowledgeBasePanel";
import { AssistantKnowledgeBooksLibrary } from "@/components/AssistantKnowledgeBooksLibrary";
import { AssistantKnowledgeLogicStudio } from "@/components/AssistantKnowledgeLogicStudio";
import { AssistantKnowledgeTilesPanel } from "@/components/AssistantKnowledgeTilesPanel";
import { AssistantOwnerRuntimePanel } from "@/components/AssistantOwnerRuntimePanel";
import { AssistantProfileView } from "@/components/AssistantProfileView";
import { AssistantStudioWizard } from "@/components/AssistantStudioWizard";
import { AssistantTeamBotsBar } from "@/components/AssistantTeamBotsBar";
import { AssistantVisualFlowHub } from "@/components/AssistantVisualFlowHub";
import { AssistantWorkspaceView } from "@/components/AssistantWorkspaceView";
import { BlnFlowStudio } from "@/components/BlnFlowStudio";
import { SmartContractFillerClient } from "@/components/SmartContractFillerClient";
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
  type AssistantLogicRule,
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
    "hub" | "reply_chat" | "calc_chat" | "knowledge" | "settings" | "blnflow" | "contracts"
  >("hub");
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
      setWorkspaceTab("reply_chat");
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
      setWorkspaceTab("reply_chat");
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

  const handleSaveLogicRules = async (
    nextRules: AssistantLogicRule[],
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
            logicRules: nextRules,
          },
        }),
      });
      const data = (await res.json()) as ProfileApiResponse;
      if (!res.ok || !data.ok || !data.profile) {
        setServerError(data.error || "Nie udało się zapisać reguł logicznych.");
        return false;
      }
      setProfileRecord(data.profile);
      showTempNotice(noticeMsg);
      return true;
    } catch {
      setServerError("Błąd sieci podczas zapisywania reguł logicznych.");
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
      setWorkspaceTab("reply_chat");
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
        id: "hub" as const,
        group: "work" as const,
        label: pl ? "Przegląd" : "Overview",
        shortLabel: pl ? "Przegląd" : "Overview",
        icon: <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: "reply_chat" as const,
        group: "work" as const,
        label: pl ? "Odpowiedzi" : "Replies",
        shortLabel: pl ? "Odpowiedzi" : "Replies",
        icon: <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: "calc_chat" as const,
        group: "work" as const,
        label: pl ? "Kalkulacje" : "Calc",
        shortLabel: pl ? "Kalkulacje" : "Calc",
        icon: <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: "blnflow" as const,
        group: "work" as const,
        label: "BLN FLOW",
        shortLabel: "BLN FLOW",
        icon: <Workflow className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: "contracts" as const,
        group: "work" as const,
        label: pl ? "Wypełniacz Umów" : "Contracts",
        shortLabel: pl ? "Umowy" : "Contracts",
        icon: <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: "knowledge" as const,
        group: "setup" as const,
        label: pl ? "Wiedza" : "Knowledge",
        shortLabel: pl ? "Wiedza" : "Knowledge",
        icon: <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
      {
        id: "settings" as const,
        group: "setup" as const,
        label: pl ? "Ustawienia" : "Settings",
        shortLabel: pl ? "Ustawienia" : "Settings",
        icon: <Settings2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
      },
    ];
    void knowledgeCountSummary;

    const assistantDisplayName = profileRecord?.profile.name
      ? profileRecord.profile.name
      : pl
        ? "Twój Asystent Firmowy AI"
        : "Your Business AI Assistant";

    const workNavItems = studioNavItems.filter((item) => item.group === "work");
    const setupNavItems = studioNavItems.filter((item) => item.group === "setup");
    const totalBotsCount = profileRecord
      ? resolveEffectiveTeamBots(profileRecord.profile).length
      : 0;
    const ruleWordPl =
      activeTileCount === 1
        ? "reguła"
        : activeTileCount % 10 >= 2 &&
            activeTileCount % 10 <= 4 &&
            (activeTileCount % 100 < 12 || activeTileCount % 100 > 14)
          ? "reguły"
          : "reguł";

    return (
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:gap-5">
        {/* MOBILE (< lg): Compact Scandinavian Studio AI Top Bar + Pill Tabs */}
        <header className="lg:hidden relative overflow-hidden rounded-2xl border border-[#20252B]/10 bg-white shadow-[0_8px_24px_-20px_rgba(32,37,43,0.16)]">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#20252B]/10 bg-[#FAF8F4]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-ai-avatar.webp"
                  alt={pl ? "Lisek CalcuPDF Studio AI" : "CalcuPDF AI Studio Fox"}
                  width={72}
                  height={72}
                  className="h-full w-full object-cover object-center"
                />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-extrabold text-[#20252B] leading-tight">
                  {assistantDisplayName}
                </h1>
                <p className="truncate text-[10.5px] font-medium text-[#6B7482]">
                  {pl ? `Studio AI · ${totalBotsCount}/${MAX_TEAM_BOTS} boty` : `AI Studio · ${totalBotsCount}/${MAX_TEAM_BOTS} bots`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href="/asystenci-ai/sprawy"
                className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-[#E98636]/35 bg-[#FDF5EC] px-2.5 py-1 text-[11px] font-bold text-[#A94D0E]"
              >
                <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                {unreadInboxCount > 0 ? <span>{unreadInboxCount}</span> : null}
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={busy}
                className="inline-flex min-h-[30px] items-center justify-center rounded-full border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11px] font-bold text-[#4E5866] cursor-pointer"
                title={pl ? "Wyloguj" : "Sign out"}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {showStudioTabs && (
            <nav
              aria-label="Sekcje Studio AI"
              className="border-t border-[#20252B]/8 bg-[#FAF8F4] px-3 py-2"
            >
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 calcu-scrollbar">
                {studioNavItems.map((item) => {
                  const active = workspaceTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? "page" : undefined}
                      onClick={() => setWorkspaceTab(item.id)}
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                        active
                          ? "bg-[#20252B] text-white"
                          : "bg-white text-[#4E5866] border border-[#20252B]/8"
                      }`}
                    >
                      <span className={active ? "text-[#E98636]" : "text-[#6B7482]"}>
                        {item.icon}
                      </span>
                      <span>{item.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          )}
        </header>

        {/* DESKTOP (lg+): Executive Premium Gold & Alternating Compact Left Sidebar */}
        <aside
          aria-label={pl ? "Menu boczne Studio AI" : "AI Studio sidebar navigation"}
          className={`hidden lg:flex lg:sticky lg:top-[86px] lg:max-h-[calc(100vh-104px)] shrink-0 flex-col overflow-hidden rounded-3xl border border-[#D4AF37]/30 bg-white shadow-[0_18px_44px_-28px_rgba(32,37,43,0.24)] transition-all duration-200 ${
            headerCollapsed ? "w-[68px]" : "w-[232px]"
          }`}
        >
          {/* Premium Rich Gold Executive Header */}
          <div className="relative overflow-hidden border-b border-[#D4AF37]/35 bg-gradient-to-br from-[#1C2026] via-[#252B33] to-[#171B20] px-3.5 py-3.5 text-white">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#B8860B] via-[#F2D078] to-[#C98930]"
            />
            <div className={`flex items-center ${headerCollapsed ? "justify-center" : "gap-2.5"}`}>
              <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#E9C37E]/55 bg-[#20252B] shadow-[0_4px_14px_-4px_rgba(233,195,126,0.4)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-ai-avatar.webp"
                  alt={pl ? "Lisek CalcuPDF Studio AI" : "CalcuPDF AI Studio Fox"}
                  width={72}
                  height={72}
                  className="h-full w-full object-cover object-center"
                />
                <span
                  aria-hidden="true"
                  className="absolute right-0.5 bottom-0.5 h-2 w-2 rounded-full border border-[#1C2026] bg-emerald-400"
                />
              </div>

              {!headerCollapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-[#F2D078]">
                    {pl ? "Studio AI · Premium" : "AI Studio · Premium"}
                  </p>
                  <h1 className="mt-0.5 truncate text-[13.5px] font-extrabold tracking-tight text-white leading-tight">
                    {assistantDisplayName}
                  </h1>
                  <p className="mt-0.5 truncate text-[10px] font-medium text-[#C5CCD6] tabular-nums">
                    {pl
                      ? `${totalBotsCount}/${MAX_TEAM_BOTS} boty · ${activeTileCount} ${ruleWordPl}`
                      : `${totalBotsCount}/${MAX_TEAM_BOTS} bots · ${activeTileCount} rules`}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Compact Alternating Color Tiles Navigation */}
          <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-3.5 calcu-scrollbar">
            {showStudioTabs && (
              <>
                <div className="space-y-1">
                  {!headerCollapsed && (
                    <p className="px-2.5 pb-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-[#A97C24]">
                      {pl ? "Praca z AI" : "Workspace"}
                    </p>
                  )}
                  {workNavItems.map((item, idx) => {
                    const active = workspaceTab === item.id;
                    const isAlt = idx % 2 === 1;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={active ? "page" : undefined}
                        title={headerCollapsed ? item.label : undefined}
                        onClick={() => setWorkspaceTab(item.id)}
                        className={`relative group flex w-full items-center ${
                          headerCollapsed ? "justify-center px-0" : "justify-between px-2.5"
                        } min-h-[33px] rounded-xl py-1.5 text-left text-[12px] transition-all duration-150 cursor-pointer ${
                          active
                            ? "bg-gradient-to-r from-[#20252B] to-[#2B323B] font-bold text-[#F7DF9C] shadow-[0_6px_14px_-8px_rgba(32,37,43,0.65)] ring-1 ring-[#D4AF37]/45"
                            : isAlt
                              ? "bg-[#FAF6EE] border border-[#E6D6B8]/55 font-semibold text-[#3C444F] hover:border-[#D4AF37]/70 hover:bg-[#FDF5E6] hover:text-[#20252B]"
                              : "bg-white border border-[#20252B]/8 font-semibold text-[#4E5866] hover:border-[#D4AF37]/60 hover:bg-[#FAF8F4] hover:text-[#20252B]"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`shrink-0 transition-colors ${
                              active
                                ? "text-[#F2D078]"
                                : isAlt
                                  ? "text-[#A97C24]"
                                  : "text-[#6B7482] group-hover:text-[#A94D0E]"
                            }`}
                          >
                            {item.icon}
                          </span>
                          {!headerCollapsed && <span className="truncate">{item.label}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1 border-t border-[#D4AF37]/20 pt-3">
                  {!headerCollapsed && (
                    <p className="px-2.5 pb-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-[#A97C24]">
                      {pl ? "Baza i ustawienia" : "Setup"}
                    </p>
                  )}
                  {setupNavItems.map((item, idx) => {
                    const active = workspaceTab === item.id;
                    const isAlt = idx % 2 === 1;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={active ? "page" : undefined}
                        title={headerCollapsed ? item.label : undefined}
                        onClick={() => setWorkspaceTab(item.id)}
                        className={`relative group flex w-full items-center ${
                          headerCollapsed ? "justify-center px-0" : "justify-between px-2.5"
                        } min-h-[33px] rounded-xl py-1.5 text-left text-[12px] transition-all duration-150 cursor-pointer ${
                          active
                            ? "bg-gradient-to-r from-[#20252B] to-[#2B323B] font-bold text-[#F7DF9C] shadow-[0_6px_14px_-8px_rgba(32,37,43,0.65)] ring-1 ring-[#D4AF37]/45"
                            : isAlt
                              ? "bg-[#FAF6EE] border border-[#E6D6B8]/55 font-semibold text-[#3C444F] hover:border-[#D4AF37]/70 hover:bg-[#FDF5E6] hover:text-[#20252B]"
                              : "bg-white border border-[#20252B]/8 font-semibold text-[#4E5866] hover:border-[#D4AF37]/60 hover:bg-[#FAF8F4] hover:text-[#20252B]"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`shrink-0 transition-colors ${
                              active
                                ? "text-[#F2D078]"
                                : isAlt
                                  ? "text-[#A97C24]"
                                  : "text-[#6B7482] group-hover:text-[#A94D0E]"
                            }`}
                          >
                            {item.icon}
                          </span>
                          {!headerCollapsed && <span className="truncate">{item.label}</span>}
                        </span>
                        {!headerCollapsed && item.id === "knowledge" && activeTileCount > 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                              active
                                ? "bg-white/15 text-[#F2D078]"
                                : "bg-[#FAF6EE] text-[#8A6118]"
                            }`}
                          >
                            {activeBookCount > 0
                              ? `${activeBookCount}+${activeTileCount}`
                              : activeTileCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Minimal Tools */}
            <div className="space-y-0.5 border-t border-[#20252B]/6 pt-4">
              {!headerCollapsed && (
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#8A929E]">
                  {pl ? "Narzędzia" : "Tools"}
                </p>
              )}
              <Link
                href="/asystenci-ai/sprawy"
                title={headerCollapsed ? (pl ? "Skrzynka spraw" : "Cases Inbox") : undefined}
                className={`group flex w-full items-center ${
                  headerCollapsed ? "justify-center px-0" : "justify-between px-3"
                } min-h-[36px] rounded-xl py-1.5 text-[13px] font-medium text-[#5B6472] transition-colors hover:bg-[#FDF5EC] hover:text-[#A94D0E]`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Inbox className="h-3.5 w-3.5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                  {!headerCollapsed && (
                    <span className="truncate">{pl ? "Skrzynka spraw" : "Cases Inbox"}</span>
                  )}
                </span>
                {!headerCollapsed && unreadInboxCount > 0 && (
                  <span className="rounded-full bg-[#FDF1E5] px-2 py-0.5 text-[10.5px] font-bold text-[#A94D0E] tabular-nums">
                    {unreadInboxCount}
                  </span>
                )}
              </Link>

              {isAdminSession && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowFoundationTab((v) => !v)}
                    title={headerCollapsed ? (pl ? "Podgląd AI" : "AI Preview") : undefined}
                    className={`flex w-full items-center ${
                      headerCollapsed ? "justify-center px-0" : "gap-2.5 px-3"
                    } min-h-[36px] rounded-xl py-1.5 text-left text-[13px] font-medium text-[#5B6472] transition-colors hover:bg-[#FAF8F5] hover:text-[#20252B] cursor-pointer`}
                  >
                    <Layers className="h-3.5 w-3.5 shrink-0 text-[#8A929E]" aria-hidden="true" />
                    {!headerCollapsed && (
                      <span className="truncate">
                        {showFoundationTab
                          ? pl
                            ? "Wróć do Studio"
                            : "Back to Studio"
                          : pl
                            ? "Podgląd AI"
                            : "AI Preview"}
                      </span>
                    )}
                  </button>
                  <Link
                    href="/admin"
                    title={headerCollapsed ? (pl ? "Panel Admina" : "Admin") : undefined}
                    className={`flex w-full items-center ${
                      headerCollapsed ? "justify-center px-0" : "gap-2.5 px-3"
                    } min-h-[36px] rounded-xl py-1.5 text-[13px] font-medium text-[#5B6472] transition-colors hover:bg-[#FAF8F5] hover:text-[#20252B]`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#8A929E]" aria-hidden="true" />
                    {!headerCollapsed && (
                      <span className="truncate">{pl ? "Panel Admina" : "Admin"}</span>
                    )}
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Calm Account Footer */}
          <div className="border-t border-[#20252B]/6 px-3 py-3 space-y-2">
            {!headerCollapsed && (
              <div className="px-1">
                <p className="truncate text-[10.5px] font-semibold text-[#1F4E4A]">
                  {planLabel}
                </p>
                <p
                  className="truncate text-[10.5px] text-[#7E8794]"
                  title={`UID: ${accessInfo.uid}`}
                >
                  {user.email || accessInfo.uid}
                </p>
              </div>
            )}
            <div className={`flex items-center ${headerCollapsed ? "flex-col gap-1.5" : "gap-1.5"}`}>
              <button
                type="button"
                onClick={toggleHeaderCollapsed}
                aria-expanded={!headerCollapsed}
                data-testid="studio-header-toggle"
                className="inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#20252B]/10 bg-[#FAF8F5] px-2 py-1 text-[11px] font-semibold text-[#5B6472] transition-colors hover:border-[#20252B]/25 hover:text-[#20252B] cursor-pointer"
                title={headerCollapsed ? (pl ? "Rozwiń menu" : "Expand sidebar") : (pl ? "Zwiń menu" : "Collapse sidebar")}
              >
                {headerCollapsed ? (
                  <ChevronDown className="h-3.5 w-3.5 -rotate-90 text-[#A94D0E]" aria-hidden="true" />
                ) : (
                  <>
                    <ChevronUp className="h-3 w-3 -rotate-90" aria-hidden="true" />
                    <span>{pl ? "Zwiń" : "Collapse"}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={busy}
                className="inline-flex min-h-[30px] items-center justify-center gap-1 rounded-lg border border-[#20252B]/10 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5B6472] transition-colors hover:border-[#9A2C22]/35 hover:text-[#9A2C22] cursor-pointer"
                title={pl ? "Wyloguj" : "Sign out"}
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                {!headerCollapsed && <span>{pl ? "Wyloguj" : "Out"}</span>}
              </button>
            </div>
          </div>
        </aside>

        {/* RIGHT MAIN WORKSPACE CANVAS */}
        <div className="min-w-0 flex-1 space-y-3">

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
          const calcBot = teamBots.find((b) => b.rolePreset === "calculation_assistant") ?? null;
          const replyBot =
            teamBots.find((b) => b.rolePreset !== "calculation_assistant") ?? teamBots[0];
          const activeBot =
            workspaceTab === "calc_chat" && calcBot
              ? calcBot
              : workspaceTab === "reply_chat" &&
                  selectedBotId &&
                  teamBots.some((b) => b.id === selectedBotId)
                ? resolveActiveTeamBot(profileRecord.profile, selectedBotId)
                : workspaceTab === "reply_chat"
                  ? replyBot
                  : resolveActiveTeamBot(profileRecord.profile, selectedBotId);

          const logicRules = profileRecord.profile.logicRules ?? [];
          const activeLogicCount = logicRules.filter((r) => r.active !== false).length;

          const handleQuickCreateCalculationBot = async () => {
            const existingCalc = teamBots.find((b) => b.rolePreset === "calculation_assistant");
            if (existingCalc) {
              setSelectedBotId(existingCalc.id);
              setWorkspaceTab("calc_chat");
              return;
            }
            if (teamBots.length >= MAX_TEAM_BOTS) {
              setServerError(
                `Osiągnięto limit ${MAX_TEAM_BOTS} botów na koncie. Usuń jednego w Ustawieniach lub zmień jego rolę na Kalkulacje.`
              );
              setWorkspaceTab("settings");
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
              setWorkspaceTab("calc_chat");
            }
          };

          const openCalcMode = () => {
            if (calcBot) {
              setSelectedBotId(calcBot.id);
              setWorkspaceTab("calc_chat");
            } else {
              void handleQuickCreateCalculationBot();
            }
          };

          const openReplyMode = () => {
            if (replyBot) setSelectedBotId(replyBot.id);
            setWorkspaceTab("reply_chat");
          };

          const isChatView = workspaceTab === "reply_chat" || workspaceTab === "calc_chat";

          return (
            <div className="space-y-3">
              {/* 1. BRIGHT, CALM ENTRY HUB (Real Readiness Meter + Visual Fox Studio Cards) */}
              {workspaceTab === "hub" && (() => {
                const readinessItems = [
                  {
                    id: "profile",
                    done: Boolean(profileRecord.profile.name?.trim()),
                    label: pl ? "Profil i ton" : "Profile & tone",
                    onClick: () => setWorkspaceTab("settings"),
                  },
                  {
                    id: "knowledge",
                    done: activeTileCount > 0 || activeBookCount > 0,
                    label: pl ? "Baza wiedzy" : "Knowledge base",
                    onClick: () => setWorkspaceTab("knowledge"),
                  },
                  {
                    id: "logic",
                    done: activeLogicCount > 0,
                    label: pl ? "Reguły JEŚLI -> TO" : "IF -> THEN rules",
                    onClick: () => setWorkspaceTab("knowledge"),
                  },
                  {
                    id: "calc",
                    done: Boolean(calcBot),
                    label: pl ? "Asystent Kalkulacji" : "Calc Assistant",
                    onClick: openCalcMode,
                  },
                ];
                const doneCount = readinessItems.filter((r) => r.done).length;
                const readinessPct = Math.round((doneCount / readinessItems.length) * 100);

                return (
                  <section
                    aria-label="Przegląd Studio AI"
                    className="space-y-4 scroll-mt-32"
                  >
                    <div className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_18px_46px_-34px_rgba(32,37,43,0.12)] space-y-6">
                      {/* 1. Full-Width Executive Gold Header ("Co chcesz dziś przygotować?") */}
                      <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-r from-[#1E232A] via-[#272D36] to-[#1C2128] px-5 py-4 sm:px-6 sm:py-5 text-white shadow-[0_14px_32px_-22px_rgba(32,37,43,0.45)]">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#B8860B] via-[#F2D078] to-[#C98930]"
                        />
                        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#F2D078]">
                          {pl ? "Studio AI · Centrum dowodzenia" : "AI Studio · Executive workspace"}
                        </p>
                        <h2 className="mt-1 text-xl font-extrabold tracking-tight text-white sm:text-[26px]">
                          {pl ? "Co chcesz dziś przygotować?" : "What would you like to work on today?"}
                        </h2>
                        <p className="mt-1 text-xs sm:text-[13px] text-[#C8CFD9]">
                          {pl
                            ? "Wybierz narzędzie poniżej - wszystkie dokumenty, reguły i odpowiedzi zapisują się bezpiecznie wyłącznie na Twoim koncie."
                            : "Choose a workspace below - all documents, rules, and replies stay securely inside your account."}
                        </p>
                      </div>

                      {/* 2. ROW 1: CODZIENNA PRACA (3 Equal-Height Flagship Cards, Unified White Surface) */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between px-0.5">
                          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#6B7482]">
                            {pl ? "01. Codzienna praca z klientem i dokumentem" : "01. Daily client & document work"}
                          </h3>
                          <span className="hidden sm:inline text-[11px] font-semibold text-[#7E8794]">
                            {pl ? "Kliknij, aby od razu rozpocząć" : "Click to jump straight in"}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                          {/* Card 1: Asystent Odpowiedzi */}
                          <button
                            type="button"
                            onClick={openReplyMode}
                            className="group flex h-full flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-white p-4 sm:p-5 text-left shadow-[0_2px_10px_-6px_rgba(32,37,43,0.08)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636]/75 hover:shadow-[0_16px_32px_-20px_rgba(233,134,54,0.28)] cursor-pointer"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF3E8] text-[#A94D0E]">
                                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                                </div>
                                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#20252B]/8 bg-[#FAF8F4] p-1">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src="/assets/fox-scenes/fox-scene-phone.jpg"
                                    alt=""
                                    width={80}
                                    height={80}
                                    loading="lazy"
                                    className="h-full w-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                                  />
                                </div>
                              </div>
                              <div className="mt-3 flex items-center gap-2">
                                <h4 className="text-[16px] font-extrabold tracking-tight text-[#20252B]">
                                  {pl ? "Asystent Odpowiedzi" : "Reply Assistant"}
                                </h4>
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-[#4E5866]">
                                {pl
                                  ? "Odpowiada klientowi po imieniu zgodnie z Twoim skryptem - gotowe pod WhatsApp i e-mail."
                                  : "Replies to clients by name using your script - ready for WhatsApp and email."}
                              </p>
                              <p className="mt-2.5 text-[11px] font-bold text-[#1F4E4A]">
                                {pl ? "Efekt: gotowa wiadomość do wysłania" : "Output: ready-to-send reply"}
                              </p>
                            </div>
                            <div className="mt-4 flex items-center justify-between border-t border-[#20252B]/8 pt-3 text-xs font-extrabold text-[#A94D0E] group-hover:text-[#20252B]">
                              <span>{pl ? "Otwórz czat" : "Open chat"}</span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                            </div>
                          </button>

                          {/* Card 2: Asystent Kalkulacji */}
                          <button
                            type="button"
                            disabled={saving}
                            onClick={openCalcMode}
                            className="group flex h-full flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-white p-4 sm:p-5 text-left shadow-[0_2px_10px_-6px_rgba(32,37,43,0.08)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#1F4E4A]/70 hover:shadow-[0_16px_32px_-20px_rgba(31,78,74,0.24)] disabled:opacity-60 cursor-pointer"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9F3F1] text-[#1F4E4A]">
                                  <Calculator className="h-4 w-4" aria-hidden="true" />
                                </div>
                                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#20252B]/8 bg-[#F4F8F7] p-1">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src="/assets/fox-scenes/fox-scene-calculators.jpg"
                                    alt=""
                                    width={80}
                                    height={80}
                                    loading="lazy"
                                    className="h-full w-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                                  />
                                </div>
                              </div>
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <h4 className="text-[16px] font-extrabold tracking-tight text-[#20252B]">
                                  {pl ? "Asystent Kalkulacji" : "Calculation Assistant"}
                                </h4>
                                <span className="rounded-full bg-[#E9F3F1] px-2 py-0.5 text-[10px] font-bold text-[#1F4E4A]">
                                  {calcBot ? (pl ? "Aktywny" : "Active") : (pl ? "1 klik" : "1 click")}
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-[#4E5866]">
                                {pl
                                  ? "Pobiera stawki z Twoich cenników i PDF-ów, liczy netto / VAT / brutto i wskazuje braki."
                                  : "Pulls rates from your price lists and PDFs, calculates net / VAT / gross, flags gaps."}
                              </p>
                              <p className="mt-2.5 text-[11px] font-bold text-[#1F4E4A]">
                                {pl ? "Efekt: tabela wyceny bez pomyłek" : "Output: accurate estimate table"}
                              </p>
                            </div>
                            <div className="mt-4 flex items-center justify-between border-t border-[#20252B]/8 pt-3 text-xs font-extrabold text-[#1F4E4A] group-hover:text-[#20252B]">
                              <span>
                                {calcBot
                                  ? pl ? "Otwórz kalkulacje" : "Open calculator"
                                  : pl ? "Uruchom asystenta" : "Launch assistant"}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                            </div>
                          </button>

                          {/* Card 3: Wypełniacz Umów AI */}
                          <button
                            type="button"
                            onClick={() => setWorkspaceTab("contracts")}
                            className="group flex h-full flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-white p-4 sm:p-5 text-left shadow-[0_2px_10px_-6px_rgba(32,37,43,0.08)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#20252B]/45 hover:shadow-[0_16px_32px_-20px_rgba(32,37,43,0.2)] cursor-pointer"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
                                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                                </div>
                                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#20252B]/8 bg-[#FAF8F4] p-1">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src="/assets/fox-scenes/fox-scene-documents.jpg"
                                    alt=""
                                    width={80}
                                    height={80}
                                    loading="lazy"
                                    className="h-full w-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                                  />
                                </div>
                              </div>
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <h4 className="text-[16px] font-extrabold tracking-tight text-[#20252B]">
                                  {pl ? "Wypełniacz Umów" : "Contract Filler"}
                                </h4>
                                <span className="rounded-full bg-[#FDF3E8] px-2 py-0.5 text-[10px] font-bold text-[#A94D0E]">
                                  {pl ? "Bez dubli" : "No dupes"}
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-[#4E5866]">
                                {pl
                                  ? "Wgraj PDF/DOCX lub szablon -> odpowiadasz raz na pytania -> równy dokument A4 z podpisem."
                                  : "Upload PDF/DOCX or template -> answer once -> clean paginated A4 with signature."}
                              </p>
                              <p className="mt-2.5 text-[11px] font-bold text-[#1F4E4A]">
                                {pl ? "Efekt: czysta umowa PDF A4" : "Output: signed A4 PDF contract"}
                              </p>
                            </div>
                            <div className="mt-4 flex items-center justify-between border-t border-[#20252B]/8 pt-3 text-xs font-extrabold text-[#20252B] group-hover:text-[#A94D0E]">
                              <span>{pl ? "Otwórz Wypełniacz" : "Open Filler"}</span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* 3. ROW 2: BLN FLOW - Clean Signature Automation Band */}
                      <div className="space-y-3">
                        <div className="px-0.5">
                          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#6B7482]">
                            {pl ? "02. Automatyczny przepływ pracy" : "02. Automated workflow"}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => setWorkspaceTab("blnflow")}
                          className="group w-full flex flex-col gap-4 rounded-2xl border border-[#E98636]/40 bg-gradient-to-r from-[#FFFDF9] via-white to-[#FDF4E9] p-4 sm:p-5 text-left shadow-[0_10px_28px_-22px_rgba(233,134,54,0.35)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E98636] cursor-pointer"
                        >
                          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                            <div className="flex items-center gap-3.5">
                              <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#E98636]/25 bg-white p-1 shadow-xs">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src="/assets/fox-scenes/fox-scene-inbox.jpg"
                                  alt=""
                                  width={80}
                                  height={80}
                                  loading="lazy"
                                  className="h-full w-full object-contain mix-blend-multiply"
                                />
                              </div>
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="text-[17px] font-extrabold tracking-tight text-[#20252B]">
                                    BLN FLOW
                                  </h4>
                                  <span className="rounded-full bg-[#FDF3E8] border border-[#E98636]/35 px-2.5 py-0.5 text-[10px] font-extrabold text-[#9A4B11]">
                                    {pl ? "Scenariusz warunkowy" : "Conditional flow"}
                                  </span>
                                  <span className="rounded-full bg-[#E9F3F1] px-2.5 py-0.5 text-[10px] font-bold text-[#1F4E4A]">
                                    {pl ? "Zawsze z Twoim OK" : "Human approval"}
                                  </span>
                                </div>
                                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#4E5866]">
                                  {pl
                                    ? "Jeden proces od wiadomości klienta do wysyłki: system sam rozpoznaje dane, decyduje czy potrzebna jest kalkulacja i daje gotowy szkic do zatwierdzenia."
                                    : "One flow from inquiry to send: extracts details, decides whether calculation is needed, and drafts a reply for your final approval."}
                                </p>
                              </div>
                            </div>
                            <span className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#20252B] px-5 py-2.5 text-xs font-extrabold text-white transition group-hover:bg-[#A94D0E]">
                              <span>{pl ? "Otwórz BLN FLOW" : "Open BLN FLOW"}</span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E98636]/20 pt-3 text-[10.5px] font-bold text-[#4E5866]">
                            {[
                              pl ? "1. Wiadomość" : "1. Inquiry",
                              pl ? "2. Dane (0 AI)" : "2. Data (0 AI)",
                              pl ? "3. Kalkulacja?" : "3. Calc?",
                              pl ? "4. Szkic AI" : "4. AI draft",
                              pl ? "5. Twoje OK" : "5. Approve",
                              pl ? "6. Wysyłka" : "6. Send",
                            ].map((label, i, arr) => (
                              <React.Fragment key={label}>
                                <span className="rounded-full border border-[#20252B]/10 bg-white px-2.5 py-0.5 text-[#20252B]">
                                  {label}
                                </span>
                                {i < arr.length - 1 && (
                                  <ArrowRight className="h-3 w-3 text-[#E98636]" aria-hidden="true" />
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        </button>
                      </div>

                      {/* 4. ROW 3: BAZA I KONFIGURACJA (2 Clean Compact Utility Tiles) */}
                      <div className="space-y-3">
                        <div className="px-0.5">
                          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#6B7482]">
                            {pl ? "03. Wiedza i ustawienia Twojego zespołu" : "03. Knowledge & team settings"}
                          </h3>
                        </div>

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <button
                            type="button"
                            onClick={() => setWorkspaceTab("knowledge")}
                            className="group flex items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/70 px-4 py-3.5 text-left transition-all hover:border-[#E98636]/65 hover:bg-white cursor-pointer"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E98636]/30 bg-white text-[#A94D0E]">
                                <Database className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="text-sm font-extrabold text-[#20252B]">
                                    {pl ? "Baza Wiedzy i Logika" : "Knowledge & Logic"}
                                  </h4>
                                  <span className="rounded-full bg-white border border-[#20252B]/10 px-2 py-0.5 text-[10px] font-bold text-[#5B6472] tabular-nums">
                                    {activeTileCount} reguł · {activeBookCount} PDF
                                  </span>
                                </div>
                                <p className="mt-0.5 truncate text-xs text-[#5B6472]">
                                  {pl
                                    ? "Wgraj cenniki, książki PDF i reguły JEŚLI -> TO."
                                    : "Upload price lists, PDF books, and IF -> THEN rules."}
                                </p>
                              </div>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-[#A94D0E] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setWorkspaceTab("settings")}
                            className="group flex items-center justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4]/70 px-4 py-3.5 text-left transition-all hover:border-[#20252B]/35 hover:bg-white cursor-pointer"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/12 bg-white text-[#20252B]">
                                <Settings2 className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="text-sm font-extrabold text-[#20252B]">
                                    {pl ? "Ustawienia i Zespół" : "Settings & Team"}
                                  </h4>
                                  <span className="rounded-full bg-white border border-[#20252B]/10 px-2 py-0.5 text-[10px] font-bold text-[#5B6472] tabular-nums">
                                    {teamBots.length}/{MAX_TEAM_BOTS} boty
                                  </span>
                                </div>
                                <p className="mt-0.5 truncate text-xs text-[#5B6472]">
                                  {pl
                                    ? "Role botów, skrypt odpowiedzi i głos Firmy."
                                    : "Bot roles, reply script, and company voice."}
                                </p>
                              </div>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-[#20252B] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {/* 5. Compact Bottom Knowledge Readiness Progress Strip (0 -> 100%) */}
                      <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#FAF6EE] px-4 py-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-[#20252B]">
                              {pl ? "Wypełnienie bazy i gotowość Studia" : "Knowledge & Studio readiness"}
                            </span>
                            <span className="rounded-full bg-[#20252B] px-2 py-0.5 text-[10px] font-extrabold text-[#F2D078] tabular-nums">
                              {readinessPct}% ({doneCount}/{readinessItems.length})
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {readinessItems.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={item.onClick}
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                                  item.done
                                    ? "bg-[#E9F3F1] text-[#1F4E4A] border border-[#1F4E4A]/20"
                                    : "bg-white text-[#5B6472] border border-[#20252B]/12 hover:border-[#D4AF37] hover:text-[#20252B]"
                                }`}
                              >
                                <span aria-hidden="true">{item.done ? "✓" : "○"}</span>
                                <span>{item.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#20252B]/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#B8860B] via-[#E9C37E] to-[#1F4E4A] transition-all duration-300"
                            style={{ width: `${Math.max(10, readinessPct)}%` }}
                          />
                        </div>
                      </div>

                      {/* 6. Calm 3-Pillar Trust & Safety Strip ("Od razu zaufanie") */}
                      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#1F4E4A]/15 bg-[#F4F8F7] px-4 py-3 text-[11.5px] font-semibold text-[#1F4E4A] sm:grid-cols-3">
                        <div className="flex items-center gap-2">
                          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{pl ? "Dane wyłącznie na Twoim koncie" : "Data stays inside your account"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{pl ? "Nic nie wychodzi bez Twojego OK" : "Nothing sends without approval"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                          <span>{pl ? "0 zużycia AI przed kliknięciem Uruchom" : "0 AI usage before you click Run"}</span>
                        </div>
                      </div>
                    </div>
                  </section>
                );
              })()}

              {/* 1B. DEDICATED BLN FLOW PROCESS ENGINE VIEW */}
              {workspaceTab === "blnflow" && (
                <div className="space-y-2.5 scroll-mt-32">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-0.5">
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab("hub")}
                        className="inline-flex items-center gap-1 font-bold text-[#5B6472] hover:text-[#20252B] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{pl ? "Przegląd" : "Overview"}</span>
                      </button>
                      <span className="text-[#20252B]/25">/</span>
                      <span className="font-extrabold text-[#20252B]">
                        BLN FLOW
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setWorkspaceTab("knowledge")}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/12 bg-white px-3 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
                    >
                      <Database className="h-3 w-3 text-[#A94D0E]" />
                      <span>{pl ? "Baza Wiedzy" : "Knowledge"}</span>
                    </button>
                  </div>

                  <BlnFlowStudio
                    user={user}
                    profileRecord={profileRecord}
                    teamBots={teamBots}
                    onOpenKnowledge={() => setWorkspaceTab("knowledge")}
                  />
                </div>
              )}

              {/* 1C. SMART CONTRACT FILLER INSIDE STUDIO AI */}
              {workspaceTab === "contracts" && (
                <div className="space-y-2.5 scroll-mt-32">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-0.5">
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab("hub")}
                        className="inline-flex items-center gap-1 font-bold text-[#5B6472] hover:text-[#20252B] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{pl ? "Przegląd" : "Overview"}</span>
                      </button>
                      <span className="text-[#20252B]/25">/</span>
                      <span className="font-extrabold text-[#20252B]">
                        {pl ? "Wypełniacz Umów" : "Smart Contract Filler"}
                      </span>
                    </div>
                  </div>
                  <SmartContractFillerClient />
                </div>
              )}

              {/* 2. CLEAN DISTRACTION-FREE CHAT VIEWS (Reply Assistant / Calculation Assistant) */}
              {isChatView && (
                <div className="space-y-2 scroll-mt-32">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab("hub")}
                        className="inline-flex items-center gap-1 font-bold text-[#5B6472] hover:text-[#20252B] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{pl ? "Przegląd" : "Overview"}</span>
                      </button>
                      <span className="text-[#20252B]/25">/</span>
                      <span className="font-extrabold text-[#20252B]">{activeBot.name}</span>

                      {teamBots.length > 1 && (
                        <div className="ml-1 flex flex-wrap items-center gap-1 rounded-full border border-[#20252B]/10 bg-white p-0.5">
                          {teamBots.map((b) => (
                            <button
                              key={`quick-bot-${b.id}`}
                              type="button"
                              onClick={() => {
                                setSelectedBotId(b.id);
                                setWorkspaceTab(
                                  b.rolePreset === "calculation_assistant"
                                    ? "calc_chat"
                                    : "reply_chat"
                                );
                              }}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                                activeBot.id === b.id
                                  ? "bg-[#FDF3E8] text-[#9A4B11] ring-1 ring-[#E98636]/40"
                                  : "text-[#5B6472] hover:text-[#20252B]"
                              }`}
                            >
                              {b.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab("knowledge")}
                        className="inline-flex items-center gap-1 rounded-full border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
                      >
                        <Database className="h-3 w-3 text-[#A94D0E]" />
                        <span className="hidden sm:inline">{pl ? "Wiedza" : "Knowledge"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab("settings")}
                        className="inline-flex items-center gap-1 rounded-full border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11px] font-bold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
                      >
                        <Settings2 className="h-3 w-3" />
                        <span className="hidden sm:inline">{pl ? "Ustawienia" : "Settings"}</span>
                      </button>
                    </div>
                  </div>

                  <AssistantWorkspaceView
                    user={user}
                    profileRecord={profileRecord}
                    activeBot={activeBot}
                    dailyMessageLimit={isAdminSession ? null : (accessInfo.dailyMessageLimit ?? null)}
                    onOpenKnowledge={() => setWorkspaceTab("knowledge")}
                    onEditProfile={() => setWorkspaceTab("settings")}
                  />
                </div>
              )}

              {/* 3. KNOWLEDGE BASE & VISUAL LOGIC STUDIO (Make/Voiceflow Heart) */}
              {workspaceTab === "knowledge" && (
                <div className="space-y-4 scroll-mt-32">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-0.5">
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab("hub")}
                        className="inline-flex items-center gap-1 font-bold text-[#5B6472] hover:text-[#20252B] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{pl ? "Przegląd" : "Overview"}</span>
                      </button>
                      <span className="text-[#20252B]/25">/</span>
                      <span className="font-extrabold text-[#20252B]">
                        {pl ? "Baza Wiedzy i Logika" : "Knowledge & Logic"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={openReplyMode}
                        className="rounded-full border border-[#20252B]/14 bg-white px-3 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
                      >
                        {pl ? "Testuj Odpowiedzi" : "Test Replies"}
                      </button>
                      <button
                        type="button"
                        onClick={openCalcMode}
                        className="rounded-full border border-[#1F4E4A]/25 bg-[#F3F8F7] px-3 py-1 text-[11px] font-bold text-[#1F4E4A] hover:border-[#1F4E4A] cursor-pointer"
                      >
                        {pl ? "Testuj Kalkulacje" : "Test Calc"}
                      </button>
                    </div>
                  </div>

                  {/* Interactive Make/n8n-Style Flow Map */}
                  <AssistantVisualFlowHub
                    bots={teamBots}
                    activeBotId={activeBot.id}
                    activeTab={workspaceTab}
                    tiles={profileRecord.profile.knowledgeTiles ?? []}
                    books={profileRecord.profile.knowledgeBooks ?? []}
                    saving={saving}
                    onSelectModeReply={openReplyMode}
                    onSelectModeCalculation={openCalcMode}
                    onOpenKnowledge={() => setWorkspaceTab("knowledge")}
                    onSelectBot={(id) => {
                      const target = teamBots.find((b) => b.id === id);
                      setSelectedBotId(id);
                      setWorkspaceTab(
                        target?.rolePreset === "calculation_assistant"
                          ? "calc_chat"
                          : "reply_chat"
                      );
                    }}
                    onQuickCreateCalculationBot={handleQuickCreateCalculationBot}
                  />

                  {/* Visual IF -> THEN Decision Logic Rules (Stack & Priority) */}
                  <AssistantKnowledgeLogicStudio
                    rules={logicRules}
                    teamBots={teamBots}
                    saving={saving}
                    onSaveRules={handleSaveLogicRules}
                  />

                  {/* Full PDF Books Library */}
                  <AssistantKnowledgeBooksLibrary
                    user={user}
                    books={profileRecord.profile.knowledgeBooks ?? []}
                    onProfileUpdated={(next) => setProfileRecord(next)}
                    onOpenChat={openReplyMode}
                  />

                  {/* Knowledge Tiles with P1/P2/P3 Priority Scoring & 1-Click Bot Routing */}
                  <AssistantKnowledgeTilesPanel
                    mode="workspace"
                    user={user}
                    tiles={profileRecord.profile.knowledgeTiles ?? []}
                    roleCategory={profileRecord.profile.roleCategory}
                    saving={saving}
                    teamBots={teamBots}
                    activeBotId={activeBot.id}
                    onSaveTiles={handleSaveKnowledgeTiles}
                    onOpenChat={openReplyMode}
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

              {/* 4. SETTINGS, TEAM BOTS, SCRIPTS & COMMERCIAL LINK READINESS */}
              {workspaceTab === "settings" && (
                <div className="space-y-4 scroll-mt-32">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-0.5">
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setWorkspaceTab("hub")}
                        className="inline-flex items-center gap-1 font-bold text-[#5B6472] hover:text-[#20252B] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{pl ? "Przegląd" : "Overview"}</span>
                      </button>
                      <span className="text-[#20252B]/25">/</span>
                      <span className="font-extrabold text-[#20252B]">
                        {pl ? "Ustawienia i Zespół" : "Settings & Team"}
                      </span>
                    </div>
                  </div>

                  {/* Team Bots Management (1-3 Bots + First-Reply Script + Voice) */}
                  <AssistantTeamBotsBar
                    bots={teamBots}
                    activeBotId={activeBot.id}
                    knowledgeTiles={profileRecord.profile.knowledgeTiles ?? []}
                    saving={saving}
                    onSelectBot={(id) => setSelectedBotId(id)}
                    onSaveTeamBots={handleSaveTeamBots}
                  />

                  {/* Guardrails & Human Handoff Card (Chatbase + Lindy pattern) */}
                  <AssistantGuardrailsCard
                    rules={logicRules}
                    saving={saving}
                    onSaveRules={handleSaveLogicRules}
                  />

                  {/* Commercial Bot Links Architecture Blueprint Card */}
                  <section className="rounded-3xl border border-[#20252B]/12 bg-white p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FDF3E8] text-[#A94D0E]">
                          <Sparkles className="h-5 w-5" />
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-extrabold text-[#20252B]">
                              Udostępnianie i komercyjna sprzedaż linków do botów (SaaS)
                            </h3>
                            <span className="rounded-full border border-[#E98636]/40 bg-[#FDF3E8] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#9A4B11]">
                              Dostęp linku publicznego: tylko Administrator
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#4E5866]">
                            Twoja baza wiedzy i logika JEŚLI -&gt; TO są już w pełni odizolowane per bot. Pozwala to w przyszłości sprzedawać klientom gotowe linki do ich własnych botów (model agencji AI / SaaS) z twardymi limitami dziennymi chroniącymi koszty API.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                      <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
                        <div className="font-extrabold text-[#20252B]">1. Izolacja wiedzy per bot</div>
                        <p className="mt-1 text-[11px] text-[#5B6472]">
                          Każdy bot ma własny zakres kafelków, priorytety P1-P3 oraz reguły JEŚLI -&gt; TO.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
                        <div className="font-extrabold text-[#20252B]">2. Ochrona marży (Limity)</div>
                        <p className="mt-1 text-[11px] text-[#5B6472]">
                          Twarde backendowe limity wiadomości (25 gość / 100 zalogowany) i automatyczny failover kluczy API.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5">
                        <div className="font-extrabold text-[#20252B]">3. Gotowy link /a/[id]</div>
                        <p className="mt-1 text-[11px] text-[#5B6472]">
                          Infrastruktura publicznych linków jest gotowa pod kłódką administratora na moment uruchomienia pakietów komercyjnych.
                        </p>
                      </div>
                    </div>

                    {isAdminSession && (
                      <details className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                        <summary className="cursor-pointer text-xs font-bold text-[#20252B]">
                          Panel Administratora: Publikacja i zarządzanie linkiem publicznym (/a/[publicId])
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
                  </section>

                  {/* Base Profile & Style */}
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
    <div className="mx-auto max-w-6xl py-2 sm:py-5 scroll-mt-32">
      <div className="relative overflow-hidden rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-8 lg:p-10 shadow-[0_24px_64px_-34px_rgba(32,37,43,0.14)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#20252B] via-[#E98636] to-[#1F4E4A]"
        />

        <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Calm, High-Trust Value Proposition */}
          <div className="space-y-4 lg:col-span-6">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
              {!isGuest && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>
                {isGuest
                  ? pl
                    ? "Studio Asystentów AI · Bezpłatnie z kontem Google"
                    : "AI Assistants Studio · Free with Google"
                  : badgeText}
              </span>
            </p>

            <h1 className="text-balance text-2xl font-extrabold tracking-tight text-[#20252B] leading-[1.15] sm:text-3xl lg:text-[34px]">
              {isGuest && pl ? (
                <>
                  Twój własny Asystent AI, który zna{" "}
                  <span className="text-[#A94D0E]">cennik i zasady Twojej firmy</span>
                </>
              ) : (
                headingText
              )}
            </h1>

            <p className="text-[15px] leading-relaxed text-[#4E5866]">{descriptionText}</p>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#9A2C22]/25 bg-[#FBEAE8] p-3 text-xs font-semibold text-[#9A2C22]"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            {/* Primary Pill CTA matching Homepage DNA */}
            <div className="space-y-2.5 pt-1">
              {!user ? (
                <button
                  type="button"
                  disabled={busy || !cloudReady}
                  onClick={() => void handleLogin()}
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#20252B] px-7 py-3 text-sm font-extrabold text-white shadow-[0_14px_28px_-14px_rgba(32,37,43,0.55)] transition-all hover:-translate-y-0.5 hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
                >
                  <LogIn className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                  <span>
                    {busy
                      ? pl
                        ? "Logowanie..."
                        : "Signing in..."
                      : pl
                        ? "Uruchom Asystenta AI przez Google"
                        : "Start Your AI Assistant with Google"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSignOut()}
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#20252B] px-7 py-3 text-sm font-extrabold text-white transition-colors hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
                >
                  <LogOut className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                  <span>
                    {pl ? "Wyloguj i przełącz konto Google" : "Sign out and switch account"}
                  </span>
                </button>
              )}

              {isGuest && (
                <p className="text-[12px] font-semibold text-[#626C7A]">
                  {pl
                    ? `Do ${MAX_TEAM_BOTS} botów AI · 100 odpowiedzi dziennie · bez karty`
                    : `Up to ${MAX_TEAM_BOTS} AI bots · 100 replies/day · no card`}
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

            {/* 3 Calm, Equal-Weight Informational Steps (Plain Polish, zero jargon) */}
            <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                <p className="text-xs font-extrabold text-[#20252B]">
                  {pl ? "1. Dodaj wiedzę" : "1. Add knowledge"}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#4E5866]">
                  {pl
                    ? "Wklej cennik lub PDF - AI utworzy kafelki."
                    : "Paste pricing or PDF - AI builds tiles."}
                </p>
              </div>
              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                <p className="text-xs font-extrabold text-[#20252B]">
                  {pl ? "2. Przetestuj czat" : "2. Test chat"}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#4E5866]">
                  {pl
                    ? "Sprawdź odpowiedzi i reguły przed wysyłką."
                    : "Check replies and rules before sending."}
                </p>
              </div>
              <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                <p className="text-xs font-extrabold text-[#20252B]">
                  {pl ? "3. Wyślij do klienta" : "3. Send to client"}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#4E5866]">
                  {pl
                    ? "Gmail, Outlook i WhatsApp jednym kliknięciem."
                    : "Gmail, Outlook and WhatsApp in one click."}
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
