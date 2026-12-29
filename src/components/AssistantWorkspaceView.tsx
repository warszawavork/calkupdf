"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Edit3,
  Mail,
  MessageSquare,
  PanelLeft,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { AssistantMarkdownMessage } from "@/components/AssistantMarkdownMessage";
import { ASSISTANT_INDUSTRY_PRESETS } from "@/lib/assistantRolePresets";
import {
  getRoleLabel,
  type AssistantProfileRecord,
  type AssistantTeamBot,
} from "@/lib/assistantStudioTypes";
import { formatDailyUsageLabel, formatResponseTimeLabel } from "@/lib/aiDailyQuota";
import {
  buildGmailComposeUrl,
  buildMailtoDispatchUrl,
  buildWhatsAppDispatchUrl,
  extractClientContactFromText,
  formatReplyForClientDispatch,
} from "@/lib/clientContactExtractor";
import type { KnowledgeSourceCitation } from "@/lib/knowledgeBaseTypes";

interface ConversationSummaryItem {
  conversationId: string;
  channel: "customer" | "owner_test";
  status: "active" | "closed";
  messageCount: number;
  lastMessagePreview: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
}

interface WorkspaceMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  streaming?: boolean;
  meta?: string;
  sources?: KnowledgeSourceCitation[];
}

interface WorkspaceRuntimeStatus {
  runtimeEnabled: boolean;
  hasConfiguredProvider: boolean;
  gateAllowed: boolean;
}

const CUSTOM_TITLES_STORAGE_KEY = "calcupdf_ai_workspace_titles_v1";

function loadCustomTitles(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CUSTOM_TITLES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    /* ignore */
  }
  return {};
}

function saveCustomTitles(next: Record<string, string>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CUSTOM_TITLES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

function formatShortTime(iso: string): string {
  if (!iso) return "-";
  return iso.slice(0, 16).replace("T", " ");
}

function deriveThreadTitle(
  conv: ConversationSummaryItem,
  customTitles: Record<string, string>
): string {
  const custom = customTitles[conv.conversationId]?.trim();
  if (custom) return custom;
  const preview = conv.lastMessagePreview?.trim();
  if (preview) {
    return preview.length > 44 ? `${preview.slice(0, 44)}...` : preview;
  }
  return conv.channel === "customer" ? "Rozmowa z klientem" : "Rozmowa testowa";
}

export interface AssistantWorkspaceViewProps {
  user: User;
  profileRecord: AssistantProfileRecord;
  activeBot?: AssistantTeamBot | null;
  dailyMessageLimit?: number | null;
  onEditProfile?: () => void;
  onOpenKnowledge?: () => void;
}

export function AssistantWorkspaceView({
  user,
  profileRecord,
  activeBot = null,
  dailyMessageLimit = null,
  onEditProfile,
  onOpenKnowledge,
}: AssistantWorkspaceViewProps) {
  const [dailyUsedCount, setDailyUsedCount] = useState(0);
  const [clientPhoneOverride, setClientPhoneOverride] = useState("");
  const [clientEmailOverride, setClientEmailOverride] = useState("");
  const [clientNameOverride, setClientNameOverride] = useState("");

  useEffect(() => {
    if (!dailyMessageLimit) return;
    const timer = window.setTimeout(() => {
      try {
        const todayKey = `calcupdf_asst_daily_${user.uid}_${new Date().toISOString().slice(0, 10)}`;
        const saved = Number(localStorage.getItem(todayKey) || "0");
        if (Number.isFinite(saved) && saved >= 0) setDailyUsedCount(saved);
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [dailyMessageLimit, user.uid]);

  const [conversations, setConversations] = useState<ConversationSummaryItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState<"all" | "owner_test" | "customer">("all");
  const [customTitles, setCustomTitles] = useState<Record<string, string>>({});

  // Active thread state: null means a fresh "Nowa rozmowa" sandbox thread
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeChannel, setActiveChannel] = useState<"owner_test" | "customer">("owner_test");
  const [activeStatus, setActiveStatus] = useState<"active" | "closed">("active");
  const [messages, setMessages] = useState<WorkspaceMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [retryPayload, setRetryPayload] = useState<string | null>(null);

  // Rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  // Mobile drawer state
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const handleCopyMessage = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(id);
      window.setTimeout(() => setCopiedMsgId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      /* ignore clipboard block */
    }
  };

  // Runtime status snapshot
  const [runtimeStatus, setRuntimeStatus] = useState<WorkspaceRuntimeStatus | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const msgSeqRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCustomTitles(loadCustomTitles());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!mobileListOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileListOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileListOpen]);

  const loadRuntimeStatus = useCallback(async () => {
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/publish", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        flags?: { AI_RUNTIME_ENABLED?: boolean };
        hasConfiguredProvider?: boolean;
        releaseGate?: { allowed?: boolean };
      };
      if (data.ok) {
        setRuntimeStatus({
          runtimeEnabled: Boolean(data.flags?.AI_RUNTIME_ENABLED),
          hasConfiguredProvider: Boolean(data.hasConfiguredProvider),
          gateAllowed: Boolean(data.releaseGate?.allowed),
        });
      }
    } catch {
      /* non-fatal */
    }
  }, [user]);

  const loadConversations = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const token = await user.getIdToken();
      const params = new URLSearchParams();
      if (channelFilter !== "all") params.set("channel", channelFilter);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      params.set("limit", "50");

      const res = await fetch(`/api/ai-assistants/conversations?${params.toString()}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        conversations?: ConversationSummaryItem[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setListError(data.error || "Nie udalo sie pobrac listy rozmow.");
        return;
      }
      setConversations(Array.isArray(data.conversations) ? data.conversations : []);
    } catch {
      setListError("Blad polaczenia podczas ladowania listy rozmow.");
    } finally {
      setLoadingList(false);
    }
  }, [user, channelFilter, searchQuery]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadRuntimeStatus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadRuntimeStatus]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadConversations();
    }, 120);
    return () => window.clearTimeout(t);
  }, [loadConversations]);

  useEffect(() => {
    if (messages.length > 0) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages]);

  const openConversation = useCallback(
    async (conv: ConversationSummaryItem) => {
      setActiveConversationId(conv.conversationId);
      setActiveChannel(conv.channel);
      setActiveStatus(conv.status);
      setChatError(null);
      setRetryPayload(null);
      setMobileListOpen(false);
      setLoadingThread(true);
      try {
        const token = await user.getIdToken();
        const res = await fetch(
          `/api/ai-assistants/conversations/${encodeURIComponent(conv.conversationId)}`,
          {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }
        );
        const data = (await res.json()) as {
          ok?: boolean;
          conversation?: {
            status: "active" | "closed";
            messages: { id: string; role: "user" | "assistant"; content: string; createdAt?: string }[];
          };
          error?: string;
        };
        if (!res.ok || !data.ok || !data.conversation) {
          setChatError(data.error || "Nie udalo sie odczytac historii tej rozmowy.");
          setMessages([]);
          return;
        }
        setActiveStatus(data.conversation.status);
        setMessages(
          data.conversation.messages.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            createdAt: m.createdAt,
          }))
        );
      } catch {
        setChatError("Blad sieci podczas pobierania tresci rozmowy.");
        setMessages([]);
      } finally {
        setLoadingThread(false);
      }
    },
    [user]
  );

  const handleNewConversation = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setSending(false);
    setActiveConversationId(null);
    setActiveChannel("owner_test");
    setActiveStatus("active");
    setMessages([]);
    setChatError(null);
    setRetryPayload(null);
    setMobileListOpen(false);
  };

  const handleToggleArchiveConversation = async (conv: ConversationSummaryItem) => {
    const nextStatus = conv.status === "closed" ? "active" : "closed";
    try {
      const token = await user.getIdToken();
      const res = await fetch(
        `/api/ai-assistants/conversations/${encodeURIComponent(conv.conversationId)}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      if (res.ok) {
        setConversations((prev) =>
          prev.map((c) =>
            c.conversationId === conv.conversationId ? { ...c, status: nextStatus } : c
          )
        );
        if (activeConversationId === conv.conversationId) {
          setActiveStatus(nextStatus);
        }
      }
    } catch {
      /* ignore */
    }
  };

  const handleDeleteConversation = async (conv: ConversationSummaryItem) => {
    try {
      const token = await user.getIdToken();
      const res = await fetch(
        `/api/ai-assistants/conversations/${encodeURIComponent(conv.conversationId)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok) {
        setConversations((prev) =>
          prev.filter((c) => c.conversationId !== conv.conversationId)
        );
        if (activeConversationId === conv.conversationId) {
          handleNewConversation();
        }
      }
    } catch {
      /* ignore */
    }
  };

  const commitRename = (conversationId: string) => {
    const trimmed = renameDraft.trim().slice(0, 64);
    const next = { ...customTitles };
    if (trimmed) next[conversationId] = trimmed;
    else delete next[conversationId];
    setCustomTitles(next);
    saveCustomTitles(next);
    setRenamingId(null);
  };

  const stopGeneration = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setSending(false);
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    setChatError(null);
    setRetryPayload(null);

    msgSeqRef.current += 1;
    const userMsg: WorkspaceMessage = {
      id: `u_${msgSeqRef.current}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [
      ...messages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
      { role: "user" as const, content: trimmed },
    ];

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setSending(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/chat", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId: activeConversationId,
          messages: nextHistory,
          stream: false,
          testMode: true,
          ...(activeBot?.id ? { activeBotId: activeBot.id } : {}),
        }),
        signal: controller.signal,
      });

      const data = (await res.json()) as {
        ok?: boolean;
        conversationId?: string;
        error?: string;
        message?: { content?: string };
        sources?: KnowledgeSourceCitation[];
        meta?: {
          provider?: string;
          model?: string;
          latencyMs?: number;
          usage?: { totalTokens?: number | null; usageSource?: string };
        };
      };

      if (!res.ok || !data.ok || !data.message?.content) {
        setChatError(
          data.error || "Nie udalo sie wygenerowac odpowiedzi asystenta."
        );
        setRetryPayload(trimmed);
        return;
      }

      if (data.conversationId) {
        setActiveConversationId(data.conversationId);
      }

      const metaLabel = formatResponseTimeLabel(data.meta?.latencyMs, "pl") ?? undefined;

      msgSeqRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${msgSeqRef.current}`,
          role: "assistant",
          content: data.message!.content!,
          createdAt: new Date().toISOString(),
          meta: metaLabel,
          sources: Array.isArray(data.sources) && data.sources.length > 0 ? data.sources : undefined,
        },
      ]);
      if (dailyMessageLimit) {
        setDailyUsedCount((prev) => {
          const next = prev + 1;
          try {
            const todayKey = `calcupdf_asst_daily_${user.uid}_${new Date().toISOString().slice(0, 10)}`;
            localStorage.setItem(todayKey, String(next));
          } catch {
            /* ignore */
          }
          return next;
        });
      }
      void loadConversations();
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setChatError("Przerwano polaczenie z serwerem. Sprawdz siec i ponow probe.");
        setRetryPayload(trimmed);
      }
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  const activeTiles = useMemo(
    () => (profileRecord.profile.knowledgeTiles ?? []).filter((t) => t.active !== false),
    [profileRecord.profile.knowledgeTiles]
  );
  const activeBooks = useMemo(
    () => (profileRecord.profile.knowledgeBooks ?? []).filter((b) => b.active !== false),
    [profileRecord.profile.knowledgeBooks]
  );

  const sampleQuestions = useMemo(() => {
    const questions: string[] = [];
    if (activeBooks.length > 0) {
      const latestBook = activeBooks[0];
      questions.push(
        `Streść najważniejsze rozdziały i wnioski z dokumentu: "${latestBook.title}"`
      );
    }
    if (activeTiles.length > 0) {
      const latestTile = activeTiles[0];
      questions.push(
        `Jakie są aktualne zasady i stawki w temacie: "${latestTile.title}"?`
      );
    }
    const fromFaq = profileRecord.profile.faq
      .filter((f) => f.question.trim().length > 4)
      .slice(0, 3)
      .map((f) => f.question.trim());
    for (const q of fromFaq) {
      if (questions.length < 3) questions.push(q);
    }
    if (questions.length >= 3) return questions;
    const presetMatch = ASSISTANT_INDUSTRY_PRESETS.find(
      (p) => p.patch.roleCategory === profileRecord.profile.roleCategory
    );
    const defaults = [
      presetMatch?.sampleTestQuestion ||
        "Jak wygląda współpraca z Waszą firmą i co znajduje się w ofercie?",
      "Jakie informacje potrzebujesz ode mnie do przygotowania wyceny?",
      "W jakich godzinach pracujecie i jak mogę skontaktować się z doradcą?",
    ];
    for (const d of defaults) {
      if (questions.length < 3 && !questions.includes(d)) {
        questions.push(d);
      }
    }
    return questions;
  }, [profileRecord, activeTiles, activeBooks]);

  const activeConversationRecord = conversations.find(
    (c) => c.conversationId === activeConversationId
  );
  const activeWorkTitle = activeConversationRecord
    ? deriveThreadTitle(activeConversationRecord, customTitles)
    : messages.length > 0
      ? messages[0].content.slice(0, 48)
      : "Nowa rozmowa testowa";

  const statusBadge = !runtimeStatus
    ? { label: "Sprawdzanie...", cls: "border-[#20252B]/15 bg-[#FAF8F4] text-[#4E5866]" }
    : !runtimeStatus.runtimeEnabled
      ? { label: "DISABLED - Silnik AI wylaczony", cls: "border-[#20252B]/18 bg-[#F6F3EE] text-[#4E5866]" }
      : !runtimeStatus.hasConfiguredProvider
        ? { label: "BLOCKED - Brak klucza dostawcy", cls: "border-[#A94D0E]/35 bg-[#FDF5EC] text-[#7F3609]" }
        : { label: "READY - Sandbox aktywny", cls: "border-[#1F4E4A]/35 bg-[#DCE8E6] text-[#1F4E4A]" };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#FAF8F4]">
      <div className="border-b border-[#20252B]/10 p-3.5 space-y-2.5">
        {dailyMessageLimit !== null && dailyMessageLimit > 0 && (
          <div className="flex items-center justify-between rounded-xl border border-[#E98636]/35 bg-[#FDF2E7] px-3 py-1.5 text-[11px] font-bold text-[#A94D0E]">
            <span>Limit dzisiaj (plan darmowy)</span>
            <span className="tabular-nums">
              {Math.min(dailyUsedCount, dailyMessageLimit)} / {dailyMessageLimit}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleNewConversation}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#A94D0E] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
            <span>Nowa rozmowa</span>
          </button>
          <button
            type="button"
            onClick={() => void loadConversations()}
            aria-label="Odśwież listę rozmów"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/15 bg-white text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7380]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Szukaj w rozmowach..."
            className="w-full rounded-xl border border-[#20252B]/15 bg-white py-2 pl-8 pr-3 text-xs text-[#20252B] placeholder:text-[#6B7380] focus:border-[#A94D0E] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: "all", label: "Wszystkie" },
              { id: "owner_test", label: "Testy" },
              { id: "customer", label: "Klienci" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setChannelFilter(f.id)}
              className={`min-h-[30px] rounded-lg px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                channelFilter === f.id
                  ? "bg-[#20252B] text-white"
                  : "border border-[#20252B]/12 bg-white text-[#4E5866] hover:text-[#20252B]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {listError && (
          <div className="rounded-xl border border-[#9A2C22]/25 bg-[#FBEAE8] p-2.5 text-[11px] font-semibold text-[#9A2C22]">
            {listError}
          </div>
        )}

        {loadingList && conversations.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#4E5866]">Ładowanie rozmów...</p>
        ) : conversations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#20252B]/18 bg-white/75 p-4 text-center space-y-1.5">
            <MessageSquare className="mx-auto h-5 w-5 text-[#A94D0E]" aria-hidden="true" />
            <p className="text-xs font-bold text-[#20252B]">Brak zapisanych rozmów</p>
            <p className="text-[11px] leading-relaxed text-[#4E5866]">
              Rozpocznij pierwszą rozmowę po prawej stronie - historia zapisze się automatycznie.
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isSelected = conv.conversationId === activeConversationId;
            const title = deriveThreadTitle(conv, customTitles);
            const isEditing = renamingId === conv.conversationId;

            return (
              <div
                key={conv.conversationId}
                className={`group rounded-2xl border p-2.5 transition-colors ${
                  isSelected
                    ? "border-[#20252B] bg-white shadow-xs"
                    : "border-transparent bg-white/60 hover:border-[#20252B]/15 hover:bg-white"
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename(conv.conversationId);
                        if (e.key === "Escape") setRenamingId(null);
                      }}
                      autoFocus
                      className="min-w-0 flex-1 rounded-lg border border-[#20252B]/25 bg-white px-2 py-1 text-xs font-semibold text-[#20252B]"
                    />
                    <button
                      type="button"
                      onClick={() => commitRename(conv.conversationId)}
                      aria-label="Zapisz nazwe rozmowy"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1F4E4A] text-white cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void openConversation(conv)}
                    className="w-full text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-extrabold text-[#20252B]" title={title}>
                        {title}
                      </span>
                      <span className="shrink-0 text-[10px] font-bold text-[#5B6470]">
                        {conv.messageCount} wiad.
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#4E5866]">
                      {conv.lastMessagePreview || "Brak podgladu wiadomosci."}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] font-semibold text-[#6B7380]">
                      <span>
                        {conv.channel === "customer" ? "Klient" : "Test"}
                        {conv.status === "closed" ? " - Zamknieta" : ""}
                      </span>
                      <span>{formatShortTime(conv.updatedAt)}</span>
                    </div>
                  </button>
                )}

                {!isEditing && (
                  <div className="mt-2 flex items-center justify-end gap-1 border-t border-[#20252B]/8 pt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(conv.conversationId);
                        setRenameDraft(title);
                      }}
                      aria-label={`Zmień nazwę rozmowy: ${title}`}
                      title="Zmień nazwę rozmowy"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5B6470] hover:bg-[#FAF8F4] hover:text-[#20252B] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleArchiveConversation(conv)}
                      aria-label={
                        conv.status === "closed"
                          ? `Przywróć rozmowę: ${title}`
                          : `Zamknij lub archiwizuj rozmowę: ${title}`
                      }
                      title={conv.status === "closed" ? "Przywróć rozmowę" : "Zamknij / archiwizuj"}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5B6470] hover:bg-[#FAF8F4] hover:text-[#A94D0E] cursor-pointer"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteConversation(conv)}
                      aria-label={`Usuń rozmowę: ${title}`}
                      title="Usuń rozmowę"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5B6470] hover:bg-[#FBEAE8] hover:text-[#9A2C22] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const isReadOnlyCustomerThread = activeConversationId !== null && activeChannel === "customer";

  return (
    <section className="relative overflow-hidden rounded-3xl border border-[#20252B]/14 bg-white shadow-[0_24px_60px_-34px_rgba(32,37,43,0.18)]">
      <div className="grid h-[calc(100dvh-13.5rem)] min-h-[520px] max-h-[820px] grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* Desktop Left Sidebar */}
        <aside className="hidden min-h-0 overflow-hidden border-r border-[#20252B]/12 lg:block">
          {sidebarContent}
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileListOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Lista rozmów">
            <div
              className="fixed inset-0 bg-[#20252B]/55 backdrop-blur-[2px]"
              onClick={() => setMobileListOpen(false)}
            />
            <div className="relative z-10 flex h-full w-[86vw] max-w-[320px] flex-col bg-[#FAF8F4] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#20252B]/12 bg-[#20252B] px-4 py-3 text-white">
                <span className="text-xs font-extrabold uppercase tracking-[0.12em]">
                  Historia rozmów
                </span>
                <button
                  type="button"
                  onClick={() => setMobileListOpen(false)}
                  aria-label="Zamknij listę rozmów"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">{sidebarContent}</div>
            </div>
          </div>
        )}

        {/* Right Panel: Active Conversation */}
        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-white">
          {/* Active Workspace Header */}
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#20252B]/10 bg-white px-4 py-2.5 sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileListOpen(true)}
                aria-label="Otwórz listę rozmów"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/15 bg-white text-[#20252B] lg:hidden cursor-pointer"
              >
                <PanelLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] text-[#A94D0E]">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  className="truncate text-sm font-extrabold tracking-tight text-[#20252B] sm:text-base"
                  title={`${profileRecord.profile.name} - ${activeWorkTitle}`}
                >
                  {activeWorkTitle}
                </h2>
                <p className="truncate text-[11px] font-semibold text-[#5B6470]">
                  {profileRecord.profile.name} ·{" "}
                  {getRoleLabel(
                    profileRecord.profile.roleCategory,
                    profileRecord.profile.customRoleTitle
                  )}
                  {activeStatus === "closed" ? " (Rozmowa zamknięta)" : ""}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <div className="hidden items-center gap-2 text-[11px] font-semibold text-[#5B6470] tabular-nums xl:flex">
                {dailyMessageLimit !== null && dailyMessageLimit > 0 && (
                  <span className="font-bold text-[#A94D0E]">
                    {formatDailyUsageLabel(dailyUsedCount, dailyMessageLimit, true, "pl")}
                  </span>
                )}
                {dailyMessageLimit !== null && dailyMessageLimit > 0 && (
                  <span aria-hidden="true" className="text-[#20252B]/25">
                    ·
                  </span>
                )}
                <span className="font-bold text-[#1F4E4A]">{statusBadge.label}</span>
              </div>
              {onOpenKnowledge && (
                <button
                  type="button"
                  onClick={onOpenKnowledge}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#1F4E4A]/25 bg-[#DCE8E6] px-3 py-1.5 text-xs font-extrabold text-[#1F4E4A] transition-colors hover:bg-[#CFE1DE] cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Baza wiedzy (
                    {activeBooks.length > 0
                      ? `${activeBooks.length} dok. · ${activeTiles.length}`
                      : activeTiles.length}
                    )
                  </span>
                </button>
              )}
              {onEditProfile && (
                <button
                  type="button"
                  onClick={onEditProfile}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                >
                  <span>Edytuj asystenta</span>
                </button>
              )}
            </div>
          </header>

          {/* Runtime Disabled Honest Notice */}
          {runtimeStatus && !runtimeStatus.runtimeEnabled && (
            <div className="border-b border-[#A94D0E]/25 bg-[#FDF5EC] px-4 py-2.5 text-xs text-[#7F3609] sm:px-6">
              <span className="font-extrabold">Silnik AI wyłączony (AI_RUNTIME_ENABLED=false):</span>{" "}
              można przeglądać zapisane rozmowy i edytować konfigurację, a odpowiedzi na żywo uruchomią się po włączeniu runtime po stronie serwera.
            </div>
          )}

          {/* Message Stream */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain calcu-scrollbar px-4 py-3.5 sm:px-6 space-y-3.5">
            {loadingThread ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs font-semibold text-[#4E5866]">
                <RefreshCw className="h-4 w-4 animate-spin text-[#A94D0E]" aria-hidden="true" />
                <span>Wczytywanie historii rozmowy...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="mx-auto my-auto max-w-2xl py-1 sm:py-2 space-y-3.5">
                <div className="overflow-hidden rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] px-4 py-3 sm:px-5 sm:py-3.5">
                  <div className="flex flex-col items-center gap-3.5 text-center sm:flex-row sm:items-center sm:gap-5 sm:text-left">
                    <div className="w-[104px] shrink-0 aspect-[705/833] sm:w-[120px]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/assets/fox-scenes/fox-scene-ai-studio.jpg"
                        alt={profileRecord.profile.name}
                        width={705}
                        height={833}
                        decoding="async"
                        className="h-full w-full object-contain mix-blend-multiply"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                          Powitanie asystenta
                        </p>
                        {activeBot && (
                          <span className="rounded-full bg-[#20252B] px-2 py-0.5 text-[10px] font-bold text-white">
                            {activeBot.voicePerspective === "advisor" ? "Glos doradcy" : "Glos firmy"}
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-extrabold tracking-tight text-[#20252B] sm:text-lg">
                        {activeBot?.name || profileRecord.profile.name}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#3C4552]">
                        {activeBot?.greeting || profileRecord.profile.greeting}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#4E5866]">
                    Szybkie pytania testowe
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {sampleQuestions.map((q, idx) => (
                      <button
                        key={`${idx}-${q.slice(0, 14)}`}
                        type="button"
                        disabled={sending || (runtimeStatus !== null && !runtimeStatus.runtimeEnabled)}
                        onClick={() => void sendMessage(q)}
                        className="group flex items-center justify-between gap-3 rounded-2xl border border-[#20252B]/12 bg-white px-4 py-2.5 text-left text-xs sm:text-[13px] font-semibold text-[#20252B] shadow-[0_2px_8px_-6px_rgba(32,37,43,0.12)] transition-all hover:-translate-y-0.5 hover:border-[#E98636] hover:bg-[#FDF8F1] disabled:opacity-50 cursor-pointer"
                      >
                        <span>{q}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#6B7482] transition-transform group-hover:translate-x-0.5 group-hover:text-[#A94D0E]" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`flex max-w-[92%] items-start gap-2.5 sm:max-w-[82%] ${
                      msg.role === "user" ? "flex-row-reverse" : "flex-row"
                    }`}
                  >
                    {msg.role === "assistant" && (
                      <div className="mt-0.5 hidden h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] sm:flex">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/assets/fox-ai-avatar.webp"
                          alt=""
                          width={64}
                          height={64}
                          decoding="async"
                          className="h-full w-full object-cover object-center"
                        />
                      </div>
                    )}
                    <article
                      className={`min-w-0 break-words rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === "user"
                          ? "whitespace-pre-wrap rounded-tr-sm bg-[#20252B] text-white shadow-[0_8px_20px_-12px_rgba(32,37,43,0.45)]"
                          : "rounded-tl-sm border border-[#20252B]/10 bg-white text-[#20252B] shadow-[0_6px_18px_-14px_rgba(32,37,43,0.18)]"
                      }`}
                    >
                      {msg.role === "assistant" ? (
                        <>
                          <AssistantMarkdownMessage content={msg.content} tone="light" />
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#20252B]/8 pt-2.5">
                            {(() => {
                              const detected = extractClientContactFromText(
                                [...messages.filter((x) => x.role === "user").map((x) => x.content), inputValue].join("\n")
                              );
                              const effectivePhone = clientPhoneOverride.trim() || detected.phoneRaw;
                              const effectiveEmail = clientEmailOverride.trim() || detected.email;
                              const mailSubject = `Odpowiedz na zapytanie - ${profileRecord.profile.companyName || activeBot?.name || profileRecord.profile.name}`;
                              const waHref = buildWhatsAppDispatchUrl({
                                phone: effectivePhone,
                                message: msg.content,
                              });
                              const mailtoHref = buildMailtoDispatchUrl({
                                email: effectiveEmail,
                                subject: mailSubject,
                                body: msg.content,
                              });
                              const gmailHref = buildGmailComposeUrl({
                                email: effectiveEmail,
                                subject: mailSubject,
                                body: msg.content,
                              });
                              return (
                                <>
                                  <a
                                    href={waHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={effectivePhone ? `Wyslij na WhatsApp do: ${effectivePhone}` : "Otworz w WhatsApp z gotowa wiadomoscia"}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs hover:bg-[#166534]"
                                  >
                                    <Phone className="h-3 w-3" />
                                    <span>Wyslij WhatsApp</span>
                                  </a>
                                  <a
                                    href={mailtoHref}
                                    title={effectiveEmail ? `Wyslij e-mail do: ${effectiveEmail}` : "Otworz domyslna poczte z gotowa wiadomoscia"}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#20252B] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs hover:bg-[#313840]"
                                  >
                                    <Mail className="h-3 w-3" />
                                    <span>Wyslij E-mail</span>
                                  </a>
                                  <a
                                    href={gmailHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={effectiveEmail ? `Otworz w Gmail dla: ${effectiveEmail}` : "Otworz gotowa wiadomosc w Gmail"}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/15 bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636]/60 hover:bg-[#FDF6EE]"
                                  >
                                    <span>Gmail</span>
                                  </a>
                                </>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof navigator !== "undefined" && navigator.clipboard) {
                                  void navigator.clipboard.writeText(formatReplyForClientDispatch(msg.content));
                                  setCopiedMsgId(msg.id);
                                  window.setTimeout(() => {
                                    setCopiedMsgId((prev) => (prev === msg.id ? null : prev));
                                  }, 2200);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636]/60 hover:bg-[#FDF6EE] cursor-pointer"
                            >
                              {copiedMsgId === msg.id ? (
                                <>
                                  <Check className="h-3 w-3 text-[#15803D]" />
                                  <span>Skopiowano</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3 text-[#4E5866]" />
                                  <span>Kopiuj</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={sending}
                              onClick={() =>
                                void sendMessage(
                                  "Przepisz powyzsza odpowiedz na krotka, uprzejma wiadomosc gotowa na WhatsApp z idealna interpunkcja."
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11px] font-bold text-[#4E5866] hover:border-[#E98636]/50 hover:text-[#20252B] disabled:opacity-50 cursor-pointer"
                            >
                              <span>Krotko (WA)</span>
                            </button>
                            <button
                              type="button"
                              disabled={sending}
                              onClick={() =>
                                void sendMessage(
                                  "Przepisz powyzsza odpowiedz jako profesjonalnego, gotowego do wyslania maila firmowego z poprawna interpunkcja, powitaniem i zakonczeniem."
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11px] font-bold text-[#4E5866] hover:border-[#E98636]/50 hover:text-[#20252B] disabled:opacity-50 cursor-pointer"
                            >
                              <span>Oficjalnie (Mail)</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        msg.content
                      )}

                      {msg.role === "assistant" && msg.sources && msg.sources.length > 0 && (
                        <details className="mt-3 border-t border-[#20252B]/10 pt-2.5 text-xs">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-[#1F4E4A]">
                            <span className="inline-flex items-center gap-1.5">
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Źródła z bazy wiedzy ({msg.sources.length})</span>
                            </span>
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </summary>
                          <ul className="mt-2 space-y-1.5">
                            {msg.sources.map((src) => (
                              <li
                                key={`${msg.id}-${src.chunkId}`}
                                className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2 text-[11px] text-[#4E5866]"
                              >
                                <p className="font-extrabold text-[#20252B]">
                                  {src.documentTitle}
                                  {src.sourcePage !== null ? ` · strona ${src.sourcePage}` : ""}
                                </p>
                                <p className="mt-0.5 leading-relaxed">{src.excerpt}</p>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}

                      {msg.role === "assistant" && !msg.streaming && msg.content.trim().length > 0 && (
                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#20252B]/6 pt-1.5">
                          <span className="text-[10.5px] font-semibold text-[#6B7482] tabular-nums">
                            {msg.meta || ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.content)}
                            aria-label="Kopiuj odpowiedź"
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold text-[#4E5866] transition-colors hover:bg-[#FAF8F4] hover:text-[#20252B] cursor-pointer"
                          >
                            {copiedMsgId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-[#1F4E4A]" aria-hidden="true" />
                                <span className="text-[#1F4E4A]">Skopiowano</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                <span>Kopiuj</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </article>
                  </div>
                </div>
              ))
            )}
            <div ref={scrollEndRef} />
          </div>

          {chatError && (
            <div
              role="alert"
              className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#9A2C22]/30 bg-[#FBEAE8] px-4 py-2.5 text-xs font-semibold text-[#9A2C22] sm:mx-6"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="break-words">{chatError}</span>
              </div>
              {retryPayload && !sending && (
                <button
                  type="button"
                  onClick={() => void sendMessage(retryPayload)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#9A2C22]/40 bg-white px-2.5 py-1 text-[11px] font-bold text-[#9A2C22] cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Ponów</span>
                </button>
              )}
            </div>
          )}

          {/* Composer */}
          <footer className="border-t border-[#20252B]/12 bg-white px-4 py-3 sm:px-5">
            {isReadOnlyCustomerThread ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-3.5 py-2.5 text-xs text-[#4E5866]">
                <span>Podgląd rozmowy klienta (tylko do odczytu).</span>
                <button
                  type="button"
                  onClick={handleNewConversation}
                  className="font-extrabold text-[#A94D0E] hover:underline cursor-pointer"
                >
                  Przejdź do nowej rozmowy testowej
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {(() => {
                  const detected = extractClientContactFromText(
                    [...messages.filter((x) => x.role === "user").map((x) => x.content), inputValue].join("\n")
                  );
                  const hasAnyDetected = Boolean(detected.name || detected.phoneRaw || detected.email);
                  const showBar = hasAnyDetected || Boolean(activeBot?.replyScript?.enabled) || Boolean(clientPhoneOverride || clientEmailOverride || clientNameOverride);
                  if (!showBar) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2 text-[11px]">
                      {activeBot?.replyScript?.enabled && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-extrabold text-emerald-800">
                          Skrypt 1. odp. aktywny
                        </span>
                      )}
                      <span className="font-bold text-[#4E5866]">Kontakt klienta (do wysylki WA / Mail):</span>
                      <input
                        type="text"
                        value={clientNameOverride || detected.name}
                        onChange={(e) => setClientNameOverride(e.target.value)}
                        placeholder="Imie klienta"
                        aria-label="Imie klienta"
                        className="w-28 rounded-lg border border-[#20252B]/14 bg-white px-2 py-1 text-[11px] text-[#20252B] focus:border-[#E98636] focus:outline-none"
                      />
                      <input
                        type="tel"
                        value={clientPhoneOverride || detected.phoneRaw}
                        onChange={(e) => setClientPhoneOverride(e.target.value)}
                        placeholder="Tel. WhatsApp"
                        aria-label="Telefon klienta do WhatsApp"
                        className="w-32 rounded-lg border border-[#20252B]/14 bg-white px-2 py-1 text-[11px] text-[#20252B] focus:border-[#E98636] focus:outline-none"
                      />
                      <input
                        type="email"
                        value={clientEmailOverride || detected.email}
                        onChange={(e) => setClientEmailOverride(e.target.value)}
                        placeholder="E-mail klienta"
                        aria-label="Adres e-mail klienta"
                        className="w-44 rounded-lg border border-[#20252B]/14 bg-white px-2 py-1 text-[11px] text-[#20252B] focus:border-[#E98636] focus:outline-none"
                      />
                    </div>
                  );
                })()}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(inputValue);
                }}
                className="flex items-end gap-2"
              >
                <label htmlFor="workspace-chat-input" className="sr-only">
                  Napisz wiadomość testową do asystenta
                </label>
                <textarea
                  id="workspace-chat-input"
                  rows={2}
                  maxLength={4000}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage(inputValue);
                    }
                  }}
                  disabled={sending || (runtimeStatus !== null && !runtimeStatus.runtimeEnabled)}
                  placeholder={
                    runtimeStatus && !runtimeStatus.runtimeEnabled
                      ? "Silnik AI_RUNTIME_ENABLED jest wyłączony po stronie serwera..."
                      : "Napisz pytanie testowe (Enter = wyślij, Shift+Enter = nowa linia)..."
                  }
                  className="min-h-[48px] max-h-36 flex-1 resize-none rounded-2xl border border-[#20252B]/18 bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#20252B] placeholder:text-[#6B7380] focus:border-[#A94D0E] focus:bg-white focus:outline-none disabled:opacity-60"
                />
                {sending ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-[#9A2C22] px-4 py-2.5 text-xs font-extrabold text-white cursor-pointer"
                    aria-label="Zatrzymaj generowanie"
                  >
                    <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span className="hidden sm:inline">Stop</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={
                      !inputValue.trim() ||
                      (runtimeStatus !== null && !runtimeStatus.runtimeEnabled)
                    }
                    className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-[#20252B] px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#A94D0E] disabled:opacity-40 cursor-pointer"
                    aria-label="Wyślij wiadomość"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Wyślij</span>
                  </button>
                )}
              </form>
              </div>
            )}
          </footer>
        </div>
      </div>
    </section>
  );
}
