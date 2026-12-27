"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Bell,
  Check,
  Inbox,
  Lock,
  LogIn,
  MessageSquare,
  MessageSquarePlus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wrench,
} from "lucide-react";
import type {
  OwnerConversationDetail,
  OwnerConversationSummary,
} from "@/lib/aiRuntimePublishing";
import {
  HANDOFF_STATUS_VALUES,
  LEAD_STATUS_VALUES,
  type AgentFeatureFlags,
  type AgentToolId,
  type CustomerLeadRecord,
  type HandoffStatus,
  type HumanHandoffRecord,
  type LeadStatus,
  type NotificationChannelConfig,
  type NotificationDeliveryRecord,
} from "@/lib/agentTypes";
import {
  isFirebaseConfigured,
  signInWithGoogle,
  subscribeAuthState,
} from "@/lib/firebase";

type InboxTab = "overview" | "leads" | "handoffs" | "conversations" | "notifications" | "tools";

interface ToolCatalogItem {
  toolId: AgentToolId;
  displayName: string;
  description: string;
  category: string;
  sideEffectLevel: "READ_ONLY" | "INTERNAL_WRITE" | "EXTERNAL_SIDE_EFFECT";
  confirmationRequired: boolean;
  requiredFlag: string;
  ownerEnabled: boolean;
  effectivelyAllowed: boolean;
  blockedReasonCode: string | null;
  blockedReasonMessage: string | null;
}

interface CasesApiPayload {
  ok: boolean;
  error?: string;
  assistantId?: string;
  assistantName?: string;
  flags?: AgentFeatureFlags;
  envStatus?: { resendReady: boolean; telegramReady: boolean };
  stats?: {
    totalLeads: number;
    newLeads: number;
    totalHandoffs: number;
    waitingHandoffs: number;
    inProgressHandoffs: number;
    resolvedHandoffs: number;
    sentNotifications: number;
    failedNotifications: number;
    deadLetterNotifications: number;
  };
  leads?: CustomerLeadRecord[];
  handoffs?: HumanHandoffRecord[];
  notificationConfig?: NotificationChannelConfig;
  deliveries?: NotificationDeliveryRecord[];
  tools?: ToolCatalogItem[];
}

const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "Nowy",
  reviewed: "Przejrzany",
  assigned: "Przypisany",
  contacted: "Skontaktowano",
  pending: "Oczekuje",
  resolved: "Rozwiazany",
  rejected: "Odrzucony",
  spam: "Spam",
};

const HANDOFF_STATUS_LABELS: Record<HandoffStatus, string> = {
  new: "Nowy",
  requested: "Zgloszone (oczekuje)",
  waiting_for_human: "Oczekuje na czlowieka",
  accepted: "Przyjete przez opiekuna",
  in_progress: "W trakcie",
  pending: "Oczekuje",
  resolved: "Rozwiazany",
  closed: "Zamkniety",
};

export function OwnerCasesInboxClient() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [tab, setTab] = useState<InboxTab>("overview");
  const [data, setData] = useState<CasesApiPayload | null>(null);
  const [search, setSearch] = useState("");
  const [leadFilter, setLeadFilter] = useState<LeadStatus | "all">("all");
  const [handoffFilter, setHandoffFilter] = useState<HandoffStatus | "all">("all");
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [selectedHandoffId, setSelectedHandoffId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [assigneeInput, setAssigneeInput] = useState("");

  // Conversations state
  const [conversations, setConversations] = useState<OwnerConversationSummary[]>([]);
  const [convLoading, setConvLoading] = useState(false);
  const [convChannelFilter, setConvChannelFilter] = useState<"all" | "customer" | "owner_test">("all");
  const [convStatusFilter, setConvStatusFilter] = useState<"all" | "active" | "closed">("all");
  const [convSearch, setConvSearch] = useState("");
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [selectedConvDetail, setSelectedConvDetail] = useState<OwnerConversationDetail | null>(null);
  const [convDetailLoading, setConvDetailLoading] = useState(false);

  // Notification config form
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [emailRecipient, setEmailRecipient] = useState("");
  const [telegramEnabled, setTelegramEnabled] = useState(false);
  const [telegramChatId, setTelegramChatId] = useState("");
  const [requireApproval, setRequireApproval] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured()) {
      const t = window.setTimeout(() => setAuthReady(true), 0);
      return () => window.clearTimeout(t);
    }
    let active = true;
    let unsub: (() => void) | null = null;
    void subscribeAuthState((u) => {
      if (!active) return;
      setUser(u);
      setAuthReady(true);
    }).then((fn) => {
      if (active) unsub = fn;
      else fn();
    });
    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  const fetchCases = useCallback(async (currentUser: User) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await currentUser.getIdToken();
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (leadFilter !== "all") params.set("leadStatus", leadFilter);
      if (handoffFilter !== "all") params.set("handoffStatus", handoffFilter);
      const res = await fetch(`/api/ai-assistants/cases?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as CasesApiPayload;
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Nie udalo sie wczytac spraw asystenta.");
        setData(null);
      } else {
        setData(json);
        if (json.notificationConfig) {
          setEmailEnabled(json.notificationConfig.emailEnabled);
          setEmailRecipient(json.notificationConfig.emailRecipient ?? "");
          setTelegramEnabled(json.notificationConfig.telegramEnabled);
          setTelegramChatId(json.notificationConfig.telegramChatId ?? "");
          setRequireApproval(json.notificationConfig.requireOwnerApprovalBeforeSend);
        }
      }
    } catch {
      setErrorMsg("Blad polaczenia podczas pobierania spraw.");
    } finally {
      setLoading(false);
    }
  }, [search, leadFilter, handoffFilter]);

  const fetchConversations = useCallback(async (currentUser: User) => {
    setConvLoading(true);
    try {
      const token = await currentUser.getIdToken();
      const params = new URLSearchParams();
      if (convChannelFilter !== "all") params.set("channel", convChannelFilter);
      if (convStatusFilter !== "all") params.set("status", convStatusFilter);
      if (convSearch.trim()) params.set("search", convSearch.trim());
      const res = await fetch(`/api/ai-assistants/conversations?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as {
          ok: boolean;
          conversations?: OwnerConversationSummary[];
        };
        if (json.ok && Array.isArray(json.conversations)) {
          setConversations(json.conversations);
        }
      }
    } catch {
      /* non-fatal conversation list fetch error */
    } finally {
      setConvLoading(false);
    }
  }, [convChannelFilter, convStatusFilter, convSearch]);

  const fetchConversationDetail = useCallback(async (currentUser: User, conversationId: string) => {
    setConvDetailLoading(true);
    try {
      const token = await currentUser.getIdToken();
      const res = await fetch(`/api/ai-assistants/conversations/${encodeURIComponent(conversationId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        conversation?: OwnerConversationDetail;
        error?: string;
      };
      if (res.ok && json.ok && json.conversation) {
        setSelectedConvDetail(json.conversation);
      } else {
        setSelectedConvDetail(null);
      }
    } catch {
      setSelectedConvDetail(null);
    } finally {
      setConvDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const t = window.setTimeout(() => {
      void fetchCases(user);
    }, 0);
    return () => window.clearTimeout(t);
  }, [user, fetchCases]);

  useEffect(() => {
    if (!user) return;
    const t = window.setTimeout(() => {
      void fetchConversations(user);
    }, 0);
    return () => window.clearTimeout(t);
  }, [user, fetchConversations]);

  useEffect(() => {
    if (!user || !selectedConvId) {
      const t = window.setTimeout(() => setSelectedConvDetail(null), 0);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => {
      void fetchConversationDetail(user, selectedConvId);
    }, 0);
    return () => window.clearTimeout(t);
  }, [user, selectedConvId, fetchConversationDetail]);

  const patchCase = async (payload: Record<string, unknown>, busyKey: string, okMsg: string) => {
    if (!user) return;
    setBusy(busyKey);
    setErrorMsg(null);
    setNotice(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/cases", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Operacja nie powiodla sie.");
      } else {
        setNotice(okMsg);
        setNoteText("");
        await fetchCases(user);
      }
    } catch {
      setErrorMsg("Blad sieci podczas zapisu.");
    } finally {
      setBusy(null);
    }
  };

  const deleteCase = async (kind: "lead" | "handoff", id: string) => {
    if (!user) return;
    setBusy(`del:${id}`);
    setErrorMsg(null);
    setNotice(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/ai-assistants/cases?kind=${kind}&id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Nie udalo sie usunac zgloszenia.");
      } else {
        setNotice("Zgloszenie zostalo usuniete, a dane kontaktowe wyczyszczone.");
        if (kind === "lead") setSelectedLeadId(null);
        else setSelectedHandoffId(null);
        await fetchCases(user);
      }
    } catch {
      setErrorMsg("Blad sieci podczas usuwania.");
    } finally {
      setBusy(null);
    }
  };

  const toggleOwnerTool = async (toolId: AgentToolId, enabled: boolean) => {
    if (!user) return;
    setBusy(`tool:${toolId}`);
    setErrorMsg(null);
    setNotice(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/agent/tools", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ enabledTools: { [toolId]: enabled } }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Nie udalo sie zapisac ustawienia narzedzia.");
      } else {
        setNotice(`Zaktualizowano uprawnienie narzedzia ${toolId}.`);
        await fetchCases(user);
      }
    } catch {
      setErrorMsg("Blad sieci podczas zapisu narzedzi.");
    } finally {
      setBusy(null);
    }
  };

  const markCaseRead = async (kind: "lead_mark_read" | "handoff_mark_read", id: string) => {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      await fetch("/api/ai-assistants/cases", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ kind, id }),
      });
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          leads: prev.leads?.map((l) => (kind === "lead_mark_read" && l.leadId === id ? { ...l, unreadByOwner: false } : l)),
          handoffs: prev.handoffs?.map((h) => (kind === "handoff_mark_read" && h.handoffId === id ? { ...h, unreadByOwner: false } : h)),
        };
      });
    } catch {
      /* ignore non-fatal read marker failure */
    }
  };

  const updateConversationStatus = async (conversationId: string, status: "active" | "closed") => {
    if (!user) return;
    setBusy(`conv:${conversationId}`);
    setErrorMsg(null);
    setNotice(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/ai-assistants/conversations/${encodeURIComponent(conversationId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        conversation?: OwnerConversationDetail;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Nie udalo sie zaktualizowac statusu rozmowy.");
      } else {
        setNotice(status === "closed" ? "Rozmowa zostala zarchiwizowana." : "Rozmowa zostala przywrocona.");
        if (json.conversation) setSelectedConvDetail(json.conversation);
        await fetchConversations(user);
      }
    } catch {
      setErrorMsg("Blad sieci podczas aktualizacji rozmowy.");
    } finally {
      setBusy(null);
    }
  };

  const deleteConversation = async (conversationId: string) => {
    if (!user) return;
    setBusy(`convdel:${conversationId}`);
    setErrorMsg(null);
    setNotice(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/ai-assistants/conversations/${encodeURIComponent(conversationId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Nie udalo sie usunac rozmowy.");
      } else {
        setNotice("Historia rozmowy zostala trwale usunieta.");
        if (selectedConvId === conversationId) {
          setSelectedConvId(null);
          setSelectedConvDetail(null);
        }
        await fetchConversations(user);
      }
    } catch {
      setErrorMsg("Blad sieci podczas usuwania rozmowy.");
    } finally {
      setBusy(null);
    }
  };

  const handleSignIn = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch {
      setErrorMsg("Nie udalo sie zalogowac przez Google.");
    }
  };

  if (!authReady) {
    return (
      <div className="rounded-3xl border border-[#20252B]/14 bg-white p-8 text-center text-sm text-[#5B6470]">
        Sprawdzanie sesji...
      </div>
    );
  }

  if (!user) {
    const firebaseReady = isFirebaseConfigured();
    return (
      <section className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-[#20252B]/12 bg-white shadow-[0_24px_60px_-34px_rgba(32,37,43,0.18)]">
        <div className="flex flex-col sm:flex-row sm:items-stretch">
          <div className="flex-1 p-6 sm:p-9 space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#A94D0E]">
                  Strefa właściciela · Studio Asystentów AI
                </p>
                <h1 className="text-xl font-extrabold text-[#20252B]">
                  Skrzynka spraw i zapytań klientów
                </h1>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[#4E5866]">
              Zaloguj się kontem Google, aby przeglądać zapytania od klientów, kolejkę spraw przekazanych do człowieka, status powiadomień oraz ustawienia swojego asystenta.
            </p>
            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-900">
                {errorMsg}
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={!firebaseReady}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#20252B] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#323A44] disabled:opacity-50 cursor-pointer"
              >
                <LogIn className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                Zaloguj się przez Google
              </button>
              <Link
                href="/asystenci-ai"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-[#FAF8F4] px-4 py-2.5 text-sm font-bold text-[#20252B] hover:border-[#A94D0E]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Wróć do Studia
              </Link>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-center border-t sm:border-t-0 sm:border-l border-[#20252B]/8 bg-[#FAF8F4] px-6 py-6 sm:w-[228px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/fox-scenes/fox-scene-inbox.jpg"
              alt="Lisek CalcuPDF z kopertą i skrzynką spraw klientów"
              width={973}
              height={939}
              decoding="async"
              className="w-[136px] sm:w-[162px] h-auto object-contain mix-blend-multiply select-none pointer-events-none"
            />
          </div>
        </div>
      </section>
    );
  }

  const leads = data?.leads ?? [];
  const handoffs = data?.handoffs ?? [];
  const stats = data?.stats;
  const tools = data?.tools ?? [];
  const selectedLead = leads.find((l) => l.leadId === selectedLeadId) ?? leads[0] ?? null;
  const selectedHandoff =
    handoffs.find((h) => h.handoffId === selectedHandoffId) ?? handoffs[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="rounded-3xl bg-[#20252B] p-5 sm:p-7 text-white shadow-[0_24px_60px_-34px_rgba(32,37,43,0.45)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#E98636]">
              <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Centrum spraw i automatyzacji</span>
            </div>
            <h1 className="mt-1 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {data?.assistantName ? `Sprawy: ${data.assistantName}` : "Centrum spraw i leadów AI"}
            </h1>
            <p className="mt-1 text-xs text-[#C6CDD6]">
              Zgłoszenia klientów wymagają jawnej zgody. Podsumowania AI są zawsze oznaczane jako niezweryfikowane.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/asystenci-ai"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Studio
            </Link>
            <button
              type="button"
              onClick={() => void fetchCases(user)}
              disabled={loading}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#E98636] px-3.5 py-2 text-xs font-extrabold text-[#20252B] hover:bg-[#F29C54] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              Odswiez
            </button>
          </div>
        </div>
      </header>

      {/* Alerts */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-[#1F4E4A]/25 bg-[#DCE8E6] px-4 py-3 text-xs font-bold text-[#1F4E4A]"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Tabs */}
      <nav aria-label="Sekcje centrum spraw" className="flex flex-wrap gap-2">
        {(
          [
            { id: "overview", label: "Przeglad", icon: ShieldCheck },
            { id: "leads", label: `Leady (${stats?.totalLeads ?? 0})`, icon: MessageSquarePlus },
            { id: "handoffs", label: `Przekazania (${stats?.waitingHandoffs ?? 0})`, icon: UserCheck },
            { id: "conversations", label: `Rozmowy (${conversations.length})`, icon: MessageSquare },
            { id: "notifications", label: "Powiadomienia", icon: Bell },
            { id: "tools", label: "Narzedzia AI", icon: Wrench },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? "border-[#20252B] bg-[#20252B] text-white"
                  : "border-[#20252B]/14 bg-white text-[#20252B] hover:border-[#A94D0E]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}
      {tab === "overview" && (
        <section className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label="Nowe leady" value={stats?.newLeads ?? 0} tone="amber" />
            <KpiCard label="Czeka na czlowieka" value={stats?.waitingHandoffs ?? 0} tone="dark" />
            <KpiCard label="W trakcie obslugi" value={stats?.inProgressHandoffs ?? 0} tone="sage" />
            <KpiCard label="Bledy powiadomien" value={(stats?.failedNotifications ?? 0) + (stats?.deadLetterNotifications ?? 0)} tone="neutral" />
          </div>

          <div className="rounded-3xl border border-[#20252B]/14 bg-white p-5 sm:p-6 space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#20252B]">
              Bezpieczny status flag (fail-closed)
            </h2>
            <p className="text-xs text-[#5B6470]">
              Wszystkie funkcje agenta i powiadomien sa domyslnie wylaczone w srodowisku serwera dopoki wlasciciel nie wlaczy odpowiednich flag i nie skonfiguruje kanalow.
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {data?.flags &&
                Object.entries(data.flags).map(([key, enabled]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2 text-[11px]"
                  >
                    <code className="truncate font-mono text-[#20252B]">{key}</code>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 font-extrabold ${
                        enabled ? "bg-[#DCE8E6] text-[#1F4E4A]" : "bg-[#20252B]/10 text-[#4A535E]"
                      }`}
                    >
                      {enabled ? "ON" : "OFF"}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </section>
      )}

      {tab === "leads" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#20252B]/12 bg-white p-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7380]" aria-hidden="true" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Szukaj po imieniu, temacie lub e-mailu..."
                className="w-full min-h-[38px] rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] pl-9 pr-3 text-xs text-[#20252B] focus:border-[#A94D0E] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              aria-label="Filtruj status leada"
              value={leadFilter}
              onChange={(e) => setLeadFilter(e.target.value as LeadStatus | "all")}
              className="min-h-[38px] rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 text-xs font-bold text-[#20252B]"
            >
              <option value="all">Wszystkie statusy</option>
              {LEAD_STATUS_VALUES.map((st) => (
                <option key={st} value={st}>
                  {LEAD_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          {leads.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] px-6 py-8 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-scenes/fox-scene-inbox.jpg"
                alt="Lisek CalcuPDF z kopertą i skrzynką spraw klientów"
                width={973}
                height={939}
                loading="lazy"
                decoding="async"
                className="w-[128px] sm:w-[144px] h-auto object-contain mix-blend-multiply select-none pointer-events-none"
              />
              <p className="mt-3 text-sm font-bold text-[#20252B]">
                Skrzynka leadów jest pusta
              </p>
              <p className="mt-1 max-w-md text-xs text-[#4E5866]">
                Brak zapytań klientów (leadów) dla wybranych filtrów.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-5">
                {leads.map((lead) => (
                  <button
                    key={lead.leadId}
                    type="button"
                    onClick={() => {
                      setSelectedLeadId(lead.leadId);
                      setAssigneeInput(lead.assignedTo ?? "");
                      if (lead.unreadByOwner) void markCaseRead("lead_mark_read", lead.leadId);
                    }}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                      selectedLead?.leadId === lead.leadId
                        ? "border-[#A94D0E] bg-white shadow-sm"
                        : "border-[#20252B]/12 bg-white/80 hover:border-[#20252B]/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 truncate text-sm font-extrabold text-[#20252B]">
                        {lead.unreadByOwner && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full bg-[#A94D0E]"
                            aria-label="Nieprzeczytane"
                          />
                        )}
                        <span className="truncate">{lead.name}</span>
                      </span>
                      <span className="shrink-0 rounded-md bg-[#DCE8E6] px-2 py-0.5 text-[10px] font-extrabold text-[#1F4E4A]">
                        {LEAD_STATUS_LABELS[lead.status]}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-[#4A535E]">
                      {lead.subject}
                    </p>
                    <p className="mt-1 text-[11px] text-[#6B7380] tabular-nums">
                      {new Date(lead.createdAt).toLocaleString("pl-PL")}
                    </p>
                  </button>
                ))}
              </div>

              {selectedLead && (
                <div className="rounded-3xl border border-[#20252B]/14 bg-white p-5 sm:p-6 space-y-4 lg:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono text-[#6B7380]">{selectedLead.leadId}</p>
                      <h2 className="text-lg font-extrabold text-[#20252B]">{selectedLead.subject}</h2>
                      <p className="text-xs text-[#4A535E]">
                        {selectedLead.name}
                        {selectedLead.email ? ` | ${selectedLead.email}` : ""}
                        {selectedLead.phone ? ` | ${selectedLead.phone}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteCase("lead", selectedLead.leadId)}
                      disabled={busy === `del:${selectedLead.leadId}`}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-900 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Usun dane
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[#FAF8F4] p-4 text-sm text-[#20252B] whitespace-pre-wrap">
                    {selectedLead.message}
                  </div>

                  <p className="text-[11px] text-[#1F4E4A] font-semibold">
                    Zgoda klienta potwierdzona ({selectedLead.consentTextVersion}, bez zgody marketingowej).
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block space-y-1 text-xs font-bold text-[#20252B]">
                      <span>Status</span>
                      <select
                        value={selectedLead.status}
                        onChange={(e) =>
                          void patchCase(
                            {
                              kind: "lead_status",
                              id: selectedLead.leadId,
                              status: e.target.value,
                              assignedTo: assigneeInput.trim() || null,
                            },
                            `st:${selectedLead.leadId}`,
                            "Zaktualizowano status leada."
                          )
                        }
                        className="w-full min-h-[40px] rounded-xl border border-[#20252B]/18 bg-white px-3 text-xs"
                      >
                        {LEAD_STATUS_VALUES.map((st) => (
                          <option key={st} value={st}>
                            {LEAD_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1 text-xs font-bold text-[#20252B]">
                      <span>Przypisana osoba</span>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={assigneeInput}
                          onChange={(e) => setAssigneeInput(e.target.value)}
                          placeholder="np. Jan / Sprzedaz"
                          className="flex-1 min-h-[40px] rounded-xl border border-[#20252B]/18 bg-white px-3 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void patchCase(
                              {
                                kind: "lead_status",
                                id: selectedLead.leadId,
                                status: selectedLead.status,
                                assignedTo: assigneeInput.trim() || null,
                              },
                              `asg:${selectedLead.leadId}`,
                              "Zapisano przypisanie."
                            )
                          }
                          className="min-h-[40px] rounded-xl bg-[#20252B] px-3 text-xs font-bold text-white cursor-pointer"
                        >
                          Zapisz
                        </button>
                      </div>
                    </label>
                  </div>

                  {/* Notes */}
                  <div className="space-y-2 border-t border-[#20252B]/10 pt-4">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#20252B]">
                      Notatki wewnetrzne ({selectedLead.notes.length})
                    </h3>
                    {selectedLead.notes.map((n) => (
                      <div key={n.noteId} className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2 text-xs">
                        <p className="text-[#20252B]">{n.text}</p>
                        <p className="mt-1 text-[10px] text-[#6B7380]">
                          {new Date(n.createdAt).toLocaleString("pl-PL")}
                        </p>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Dodaj krotka notatke..."
                        className="flex-1 min-h-[40px] rounded-xl border border-[#20252B]/18 px-3 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void patchCase(
                            { kind: "lead_note", id: selectedLead.leadId, text: noteText },
                            `note:${selectedLead.leadId}`,
                            "Dodano notatke."
                          )
                        }
                        disabled={!noteText.trim()}
                        className="min-h-[40px] rounded-xl bg-[#A94D0E] px-4 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                      >
                        Dodaj
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {tab === "handoffs" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#20252B]/12 bg-white p-3">
            <select
              aria-label="Filtruj status handoff"
              value={handoffFilter}
              onChange={(e) => setHandoffFilter(e.target.value as HandoffStatus | "all")}
              className="min-h-[38px] rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 text-xs font-bold text-[#20252B]"
            >
              <option value="all">Wszystkie statusy</option>
              {HANDOFF_STATUS_VALUES.map((st) => (
                <option key={st} value={st}>
                  {HANDOFF_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          {handoffs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] px-6 py-8 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-scenes/fox-scene-inbox.jpg"
                alt="Lisek CalcuPDF z kopertą i skrzynką spraw klientów"
                width={973}
                height={939}
                loading="lazy"
                decoding="async"
                className="w-[128px] sm:w-[144px] h-auto object-contain mix-blend-multiply select-none pointer-events-none"
              />
              <p className="mt-3 text-sm font-bold text-[#20252B]">
                Wszystkie sprawy opanowane
              </p>
              <p className="mt-1 max-w-md text-xs text-[#4E5866]">
                Brak spraw oczekujących na człowieka (handoff).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-5">
                {handoffs.map((h) => (
                  <button
                    key={h.handoffId}
                    type="button"
                    onClick={() => {
                      setSelectedHandoffId(h.handoffId);
                      setAssigneeInput(h.assignedTo ?? "");
                      if (h.unreadByOwner) void markCaseRead("handoff_mark_read", h.handoffId);
                    }}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                      selectedHandoff?.handoffId === h.handoffId
                        ? "border-[#A94D0E] bg-white shadow-sm"
                        : "border-[#20252B]/12 bg-white/80 hover:border-[#20252B]/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 truncate text-sm font-extrabold text-[#20252B]">
                        {h.unreadByOwner && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full bg-[#A94D0E]"
                            aria-label="Nieprzeczytane"
                          />
                        )}
                        <span className="truncate">{h.subject}</span>
                      </span>
                      <span className="shrink-0 rounded-md bg-[#E98636]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#7D3608]">
                        {HANDOFF_STATUS_LABELS[h.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#4A535E] tabular-nums">
                      Priorytet: {h.priority} | {new Date(h.createdAt).toLocaleString("pl-PL")}
                    </p>
                  </button>
                ))}
              </div>

              {selectedHandoff && (
                <div className="rounded-3xl border border-[#20252B]/14 bg-white p-5 sm:p-6 space-y-4 lg:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono text-[#6B7380]">{selectedHandoff.handoffId}</p>
                      <h2 className="text-lg font-extrabold text-[#20252B]">{selectedHandoff.subject}</h2>
                      <p className="text-xs text-[#4A535E]">
                        Powod: {selectedHandoff.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteCase("handoff", selectedHandoff.handoffId)}
                      disabled={busy === `del:${selectedHandoff.handoffId}`}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-900 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Usun dane
                    </button>
                  </div>

                  <div className="rounded-2xl border border-[#E98636]/35 bg-[#FDF5EC] p-4 space-y-1.5">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                      Podsumowanie wygenerowane przez AI (niezweryfikowane)
                    </p>
                    <p className="text-sm text-[#20252B] whitespace-pre-wrap">
                      {selectedHandoff.aiSummary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block space-y-1 text-xs font-bold text-[#20252B]">
                      <span>Status sprawy</span>
                      <select
                        value={selectedHandoff.status}
                        onChange={(e) =>
                          void patchCase(
                            {
                              kind: "handoff_status",
                              id: selectedHandoff.handoffId,
                              status: e.target.value,
                              assignedTo: assigneeInput.trim() || null,
                            },
                            `hst:${selectedHandoff.handoffId}`,
                            "Zaktualizowano status sprawy handoff."
                          )
                        }
                        className="w-full min-h-[40px] rounded-xl border border-[#20252B]/18 bg-white px-3 text-xs"
                      >
                        {HANDOFF_STATUS_VALUES.map((st) => (
                          <option key={st} value={st}>
                            {HANDOFF_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1 text-xs font-bold text-[#20252B]">
                      <span>Kontakt zwrotny</span>
                      <p className="min-h-[40px] rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2.5 text-xs text-[#20252B]">
                        {[selectedHandoff.contactEmail, selectedHandoff.contactPhone]
                          .filter(Boolean)
                          .join(" | ") || "Nie podano"}
                      </p>
                    </label>
                  </div>

                  {/* Notes on Handoff */}
                  <div className="space-y-2 border-t border-[#20252B]/10 pt-4">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#20252B]">
                      Notatki wewnetrzne ({selectedHandoff.notes.length})
                    </h3>
                    {selectedHandoff.notes.map((n) => (
                      <div key={n.noteId} className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2 text-xs">
                        <p className="text-[#20252B]">{n.text}</p>
                        <p className="mt-1 text-[10px] text-[#6B7380] tabular-nums">
                          {new Date(n.createdAt).toLocaleString("pl-PL")}
                        </p>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Dodaj krotka notatke do sprawy..."
                        className="flex-1 min-h-[40px] rounded-xl border border-[#20252B]/18 px-3 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void patchCase(
                            { kind: "handoff_note", id: selectedHandoff.handoffId, text: noteText },
                            `hnote:${selectedHandoff.handoffId}`,
                            "Dodano notatke do sprawy."
                          )
                        }
                        disabled={!noteText.trim()}
                        className="min-h-[40px] rounded-xl bg-[#A94D0E] px-4 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                      >
                        Dodaj
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {tab === "conversations" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#20252B]/12 bg-white p-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7380]" aria-hidden="true" />
              <input
                type="text"
                value={convSearch}
                onChange={(e) => setConvSearch(e.target.value)}
                placeholder="Szukaj po tresci lub ID rozmowy..."
                className="w-full min-h-[38px] rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] pl-9 pr-3 text-xs text-[#20252B] focus:border-[#A94D0E] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              aria-label="Filtruj kanal rozmowy"
              value={convChannelFilter}
              onChange={(e) =>
                setConvChannelFilter(e.target.value as "all" | "customer" | "owner_test")
              }
              className="min-h-[38px] rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 text-xs font-bold text-[#20252B]"
            >
              <option value="all">Wszystkie kanaly</option>
              <option value="customer">Klienci (czat publiczny)</option>
              <option value="owner_test">Testy wlasciciela (Sandbox)</option>
            </select>
            <select
              aria-label="Filtruj status rozmowy"
              value={convStatusFilter}
              onChange={(e) =>
                setConvStatusFilter(e.target.value as "all" | "active" | "closed")
              }
              className="min-h-[38px] rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 text-xs font-bold text-[#20252B]"
            >
              <option value="all">Wszystkie statusy</option>
              <option value="active">Aktywne</option>
              <option value="closed">Zarchiwizowane</option>
            </select>
            <button
              type="button"
              onClick={() => user && void fetchConversations(user)}
              disabled={convLoading}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${convLoading ? "animate-spin" : ""}`} aria-hidden="true" />
              Odswiez
            </button>
          </div>

          {convLoading && conversations.length === 0 ? (
            <div className="rounded-3xl border border-[#20252B]/14 bg-white p-8 text-center text-sm text-[#5B6470]">
              Wczytywanie historii rozmow...
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-[#20252B]/10 bg-[#FAF8F4] px-6 py-8 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-scenes/fox-scene-inbox.jpg"
                alt="Lisek CalcuPDF z kopertą i skrzynką spraw klientów"
                width={973}
                height={939}
                loading="lazy"
                decoding="async"
                className="w-[128px] sm:w-[144px] h-auto object-contain mix-blend-multiply select-none pointer-events-none"
              />
              <p className="mt-3 text-sm font-bold text-[#20252B]">
                Brak zapisanych rozmów
              </p>
              <p className="mt-1 max-w-md text-xs text-[#4E5866]">
                Brak zapisanych rozmów dla wybranych filtrów. Upewnij się, że retencja rozmów nie jest ustawiona na tryb bez zapisu.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-5">
                {conversations.map((conv) => {
                  const selected = selectedConvId === conv.conversationId;
                  return (
                    <button
                      key={conv.conversationId}
                      type="button"
                      onClick={() => setSelectedConvId(conv.conversationId)}
                      className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                        selected
                          ? "border-[#A94D0E] bg-white shadow-sm"
                          : "border-[#20252B]/12 bg-white/80 hover:border-[#20252B]/30"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                            conv.channel === "owner_test"
                              ? "bg-[#E98636]/20 text-[#7D3608]"
                              : "bg-[#DCE8E6] text-[#1F4E4A]"
                          }`}
                        >
                          {conv.channel === "owner_test" ? "Test wlasciciela" : "Klient"}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            conv.status === "closed"
                              ? "bg-[#20252B]/10 text-[#4A535E]"
                              : "bg-[#20252B] text-white"
                          }`}
                        >
                          {conv.status === "closed" ? "Zarchiwizowana" : "Aktywna"}
                        </span>
                      </div>
                      <p className="mt-2 truncate text-xs font-semibold text-[#20252B]">
                        {conv.lastMessagePreview || "(Brak wiadomosci)"}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#6B7380] tabular-nums">
                        <span>Wiadomosci: {conv.messageCount}</span>
                        <span>{new Date(conv.updatedAt).toLocaleString("pl-PL")}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7">
                {!selectedConvId ? (
                  <div className="rounded-3xl border border-[#20252B]/14 bg-white p-8 text-center text-xs text-[#5B6470]">
                    Wybierz rozmowe z listy po lewej, aby podejrzec pelna transkrypcje i zarzadzac jej statusem.
                  </div>
                ) : convDetailLoading || !selectedConvDetail ? (
                  <div className="rounded-3xl border border-[#20252B]/14 bg-white p-8 text-center text-xs text-[#5B6470]">
                    Wczytywanie transkrypcji...
                  </div>
                ) : (
                  <div className="rounded-3xl border border-[#20252B]/14 bg-white p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#20252B]/10 pb-4">
                      <div>
                        <p className="text-[11px] font-mono text-[#6B7380]">
                          {selectedConvDetail.conversationId}
                        </p>
                        <h2 className="mt-0.5 text-base font-extrabold text-[#20252B]">
                          {selectedConvDetail.channel === "owner_test"
                            ? "Sesja testowa wlasciciela"
                            : "Rozmowa z klientem"}
                        </h2>
                        <p className="mt-1 text-[11px] text-[#5B6470] tabular-nums">
                          Ostatnia aktywnosc:{" "}
                          {new Date(selectedConvDetail.updatedAt).toLocaleString("pl-PL")} | Wygasa:{" "}
                          {new Date(selectedConvDetail.expiresAt).toLocaleString("pl-PL")}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedConvDetail.status === "active" ? (
                          <button
                            type="button"
                            onClick={() =>
                              void updateConversationStatus(selectedConvDetail.conversationId, "closed")
                            }
                            disabled={busy === `conv:${selectedConvDetail.conversationId}`}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-[#FAF8F4] px-3 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                          >
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            Archiwizuj
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              void updateConversationStatus(selectedConvDetail.conversationId, "active")
                            }
                            disabled={busy === `conv:${selectedConvDetail.conversationId}`}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#1F4E4A]/30 bg-[#DCE8E6] px-3 text-xs font-bold text-[#1F4E4A] hover:bg-[#C9DCD9] cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Przywroc
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void deleteConversation(selectedConvDetail.conversationId)
                          }
                          disabled={busy === `convdel:${selectedConvDetail.conversationId}`}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-900 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Usun
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                      {selectedConvDetail.messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`rounded-2xl border p-3.5 text-xs ${
                            msg.role === "user"
                              ? "border-[#20252B]/12 bg-[#FAF8F4] text-[#20252B]"
                              : "border-[#1F4E4A]/20 bg-[#F4F8F7] text-[#20252B]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-[#5B6470]">
                            <span>
                              {msg.role === "user"
                                ? selectedConvDetail.channel === "owner_test"
                                  ? "Wlasciciel (Test)"
                                  : "Klient"
                                : `Asystent${msg.model ? ` (${msg.model})` : ""}`}
                            </span>
                            <span className="tabular-nums font-normal">
                              {new Date(msg.createdAt).toLocaleTimeString("pl-PL")}
                            </span>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#20252B]">
                            {msg.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {tab === "notifications" && (
        <section className="rounded-3xl border border-[#20252B]/14 bg-white p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-extrabold text-[#20252B]">
              Opcjonalne powiadomienia wlasciciela
            </h2>
            <p className="mt-1 text-xs text-[#5B6470]">
              Wykorzystuja istniejace integracje Resend i Telegram CalcuPDF Studio. Domyslnie wylaczone - bez pelnej tresci rozmow w powiadomieniach.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className={`rounded-lg border px-2.5 py-1 font-bold ${data?.envStatus?.resendReady ? "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
              Resend env: {data?.envStatus?.resendReady ? "READY" : "NOT CONFIGURED"}
            </span>
            <span className={`rounded-lg border px-2.5 py-1 font-bold ${data?.envStatus?.telegramReady ? "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
              Telegram env: {data?.envStatus?.telegramReady ? "READY" : "NOT CONFIGURED"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
              <label className="flex items-center gap-2 text-xs font-extrabold text-[#20252B]">
                <input
                  type="checkbox"
                  checked={emailEnabled}
                  onChange={(e) => setEmailEnabled(e.target.checked)}
                />
                Powiadomienia e-mail (Resend)
              </label>
              <input
                type="email"
                value={emailRecipient}
                onChange={(e) => setEmailRecipient(e.target.value)}
                placeholder="Adres odbiorcy (wymagany do wysylki)"
                className="w-full min-h-[40px] rounded-xl border border-[#20252B]/18 bg-white px-3 text-xs"
              />
            </div>

            <div className="space-y-2 rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
              <label className="flex items-center gap-2 text-xs font-extrabold text-[#20252B]">
                <input
                  type="checkbox"
                  checked={telegramEnabled}
                  onChange={(e) => setTelegramEnabled(e.target.checked)}
                />
                Powiadomienia Telegram
              </label>
              <input
                type="text"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="Chat ID (np. -100123456789)"
                className="w-full min-h-[40px] rounded-xl border border-[#20252B]/18 bg-white px-3 text-xs"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#20252B]">
            <input
              type="checkbox"
              checked={requireApproval}
              onChange={(e) => setRequireApproval(e.target.checked)}
            />
            Wymagaj recznego zatwierdzenia przed wyslaniem zewnetrznego powiadomienia
          </label>

          <button
            type="button"
            onClick={() =>
              void patchCase(
                {
                  kind: "notification_config",
                  emailEnabled,
                  emailRecipient,
                  telegramEnabled,
                  telegramChatId,
                  requireOwnerApprovalBeforeSend: requireApproval,
                },
                "notif_cfg",
                "Zapisano ustawienia powiadomien."
              )
            }
            disabled={busy === "notif_cfg"}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#20252B] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
          >
            Zapisz konfiguracje
          </button>
        </section>
      )}

      {tab === "tools" && (
        <section className="rounded-3xl border border-[#20252B]/14 bg-white p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-[#20252B]">
              Uprawnienia zatwierdzonych narzedzi agenta (7/7)
            </h2>
            <p className="mt-1 text-xs text-[#5B6470]">
              Efektywne dzialanie narzedzia wymaga jednoczesnego spelnienia: flagi serwera, braku kill switcha administratora, wlaczenia przez wlasciciela oraz aktywnego asystenta.
            </p>
          </div>
          <div className="space-y-2.5">
            {tools.map((t) => (
              <div
                key={t.toolId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#20252B]">{t.displayName}</span>
                    <span className="rounded-md bg-[#20252B]/10 px-2 py-0.5 text-[10px] font-mono font-bold text-[#20252B]">
                      {t.sideEffectLevel}
                    </span>
                    {t.confirmationRequired && (
                      <span className="rounded-md bg-[#E98636]/25 px-2 py-0.5 text-[10px] font-extrabold text-[#7D3608]">
                        Wymaga potwierdzenia
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4A535E]">{t.description}</p>
                  {!t.effectivelyAllowed && t.blockedReasonMessage && (
                    <p className="text-[11px] font-semibold text-[#A94D0E]">
                      Zablokowane: {t.blockedReasonMessage}
                    </p>
                  )}
                </div>
                <label className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-[#20252B]/18 bg-white px-3 text-xs font-bold text-[#20252B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={t.ownerEnabled}
                    disabled={busy === `tool:${t.toolId}`}
                    onChange={(e) => void toggleOwnerTool(t.toolId, e.target.checked)}
                  />
                  {t.ownerEnabled ? "Wlaczone" : "Wylaczone"}
                </label>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "amber" | "dark" | "sage" | "neutral";
}) {
  const styles =
    tone === "amber"
      ? "border-[#E98636]/35 bg-[#FDF5EC] text-[#7D3608]"
      : tone === "dark"
      ? "border-[#20252B] bg-[#20252B] text-white"
      : tone === "sage"
      ? "border-[#1F4E4A]/25 bg-[#DCE8E6] text-[#1F4E4A]"
      : "border-[#20252B]/14 bg-white text-[#20252B]";

  return (
    <div className={`rounded-2xl border p-4 ${styles}`}>
      <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums">{value}</p>
    </div>
  );
}
