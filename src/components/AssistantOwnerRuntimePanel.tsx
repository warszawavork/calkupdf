"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Globe,
  Link2Off,
  Lock,
  MessageSquare,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { AssistantMarkdownMessage } from "@/components/AssistantMarkdownMessage";
import type { AiRuntimeFeatureFlags, PublicReleaseGateResult } from "@/lib/aiRuntimeFlags";
import type { ConversationRetentionMode } from "@/lib/aiRuntimePublishing";
import type { AssistantProfileStatus } from "@/lib/assistantStudioTypes";
import type { KnowledgeSourceCitation } from "@/lib/knowledgeBaseTypes";

interface PublishSummaryResponse {
  ok: boolean;
  error?: string;
  publication?: {
    status: "draft" | "unpublished" | "published" | "paused" | "suspended" | "revoked";
    tokenPrefix: string | null;
    retentionMode: ConversationRetentionMode;
    termsAcceptedAt?: string | null;
    publishedAt: string | null;
    updatedAt: string;
  } | null;
  usage?: {
    dayKey: string;
    monthKey: string;
    dailyUsed: number;
    dailyLimit: number;
    monthlyUsed: number;
    monthlyLimit: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    hasEstimatedTokens: boolean;
    hasMissingTokens: boolean;
    estimatedCostUsd: number | null;
    lastActivityAt: string | null;
  } | null;
  flags?: AiRuntimeFeatureFlags;
  hasConfiguredProvider?: boolean;
  releaseGate?: PublicReleaseGateResult;
}

type OwnerTab = "share" | "test" | "usage";

interface TestBubble {
  id: string;
  role: "user" | "assistant";
  content: string;
  meta?: string;
  sources?: KnowledgeSourceCitation[];
}

export function AssistantOwnerRuntimePanel({
  user,
  assistantStatus,
  isAdmin = false,
}: {
  user: User;
  assistantStatus: AssistantProfileStatus;
  isAdmin?: boolean;
}) {
  const [tab, setTab] = useState<OwnerTab>("share");
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<PublishSummaryResponse | null>(null);

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [retentionMode, setRetentionMode] =
    useState<ConversationRetentionMode>("ephemeral");
  const [issuedLink, setIssuedLink] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Owner test chat state
  const [testMessages, setTestMessages] = useState<TestBubble[]>([]);
  const [testInput, setTestInput] = useState("");
  const [testBusy, setTestBusy] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/publish", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = (await res.json()) as PublishSummaryResponse;
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Nie udalo sie pobrac stanu runtime asystenta.");
        return;
      }
      setSummary(data);
      if (data.publication?.retentionMode) {
        setRetentionMode(data.publication.retentionMode);
      }
    } catch {
      setErrorMsg("Blad polaczenia podczas pobierania danych publikacji i zuzycia.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSummary();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadSummary]);

  const handlePublishAction = async (
    action: "publish" | "rotate_link" | "pause" | "resume" | "unpublish" | "revoke" | "update_retention"
  ) => {
    setBusyAction(action);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/publish", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action,
          termsAccepted,
          retentionMode,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        publicPath?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || "Operacja publikacji nie zostala wykonana.");
        return;
      }
      if (data.publicPath && typeof window !== "undefined") {
        setIssuedLink(`${window.location.origin}${data.publicPath}`);
        setNoticeMsg("Wygenerowano nowy link publiczny. Skopiuj go teraz - pelny token jest pokazywany tylko raz.");
      } else if (action === "revoke" || action === "unpublish") {
        setIssuedLink(null);
        setNoticeMsg("Link publiczny zostal dezaktywowany.");
      } else if (action === "pause") {
        setNoticeMsg("Publiczny czat zostal tymczasowo wstrzymany bez usuwania linku.");
      } else if (action === "resume") {
        setNoticeMsg("Publiczny czat zostal wznowiony.");
      } else if (action === "update_retention") {
        setNoticeMsg("Zapisano ustawienie retencji rozmow.");
      }
      await loadSummary();
    } catch {
      setErrorMsg("Blad sieci podczas wykonywania akcji publikacji.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleOwnerTestSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = testInput.trim();
    if (!trimmed || testBusy) return;

    setTestError(null);
    setTestBusy(true);
    const nextHistory = [
      ...testMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
      { role: "user" as const, content: trimmed },
    ];
    setTestMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: "user", content: trimmed },
    ]);
    setTestInput("");

    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/chat", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: nextHistory,
          stream: false,
          testMode: true,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: { content?: string };
        sources?: KnowledgeSourceCitation[];
        meta?: {
          provider?: string;
          model?: string;
          latencyMs?: number;
          usage?: { usageSource?: string; totalTokens?: number | null };
        };
      };
      if (!res.ok || !data.ok || !data.message?.content) {
        setTestError(
          data.error || "Test czatu jest niedostepny lub zwrocil blad serwera."
        );
        return;
      }
      const metaLabel = data.meta
        ? `${data.meta.provider ?? "-"} / ${data.meta.model ?? "-"} / ${data.meta.latencyMs ?? 0} ms / ${data.meta.usage?.totalTokens ?? "-"} tok (${data.meta.usage?.usageSource ?? "missing"})`
        : undefined;
      setTestMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: data.message!.content!,
          meta: metaLabel,
          sources: Array.isArray(data.sources) ? data.sources : undefined,
        },
      ]);
      await loadSummary();
    } catch {
      setTestError("Blad sieci podczas wywolywania testu czatu.");
    } finally {
      setTestBusy(false);
    }
  };

  const handleCopyIssued = () => {
    if (!issuedLink) return;
    void navigator.clipboard.writeText(issuedLink);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const runtimeEnabled = Boolean(summary?.flags?.AI_RUNTIME_ENABLED);
  const gateAllowed = Boolean(summary?.releaseGate?.allowed);
  const hasConfiguredProvider = Boolean(summary?.hasConfiguredProvider);
  const blockers = summary?.releaseGate?.blockers ?? [];
  const pub = summary?.publication;
  const usage = summary?.usage;
  const isArchived = assistantStatus === "archived";

  const honestRuntimeStatus: {
    code: "READY" | "BLOCKED" | "DISABLED" | "ERROR";
    label: string;
    toneClass: string;
  } = errorMsg
    ? {
        code: "ERROR",
        label: "ERROR - Blad pobierania stanu",
        toneClass: "border-[#9A2C22]/30 bg-[#FBEAE8] text-[#9A2C22]",
      }
    : !runtimeEnabled
      ? {
          code: "DISABLED",
          label: "DISABLED - Silnik AI wylaczony",
          toneClass: "border-[#20252B]/20 bg-[#F6F3EE] text-[#4E5866]",
        }
      : !hasConfiguredProvider || !gateAllowed
        ? {
            code: "BLOCKED",
            label: !hasConfiguredProvider
              ? "BLOCKED - Brak klucza dostawcy AI"
              : "BLOCKED - Bramki publikacji zamkniete",
            toneClass: "border-[#A94D0E]/35 bg-[#FDF5EC] text-[#7F3609]",
          }
        : {
            code: "READY",
            label: "READY - Runtime gotowy",
            toneClass: "border-[#1F4E4A]/35 bg-[#DCE8E6] text-[#1F4E4A]",
          };

  return (
    <section className="overflow-hidden rounded-3xl border border-[#20252B]/14 bg-white shadow-[0_20px_50px_-34px_rgba(32,37,43,0.16)]">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#20252B]/10 bg-[#FAF8F4] px-5 py-4 sm:px-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-extrabold tracking-tight text-[#20252B]">
              Runtime, Udostepnianie i Zuzycie
            </h2>
            {summary && (
              <span
                className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[10.5px] font-extrabold tracking-wide ${honestRuntimeStatus.toneClass}`}
              >
                {honestRuntimeStatus.label}
              </span>
            )}
          </div>
          <p className="text-xs text-[#4E5866]">
            Rzeczywisty stan po stronie serwera - bez danych symulowanych.
          </p>
        </div>

        <nav className="flex flex-wrap gap-1.5" aria-label="Zakladki runtime asystenta">
          {(
            [
              { id: "share", label: "Udostepnianie", icon: <Globe className="h-3.5 w-3.5" /> },
              { id: "test", label: "Test czatu", icon: <MessageSquare className="h-3.5 w-3.5" /> },
              { id: "usage", label: "Zuzycie", icon: <Activity className="h-3.5 w-3.5" /> },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                tab === item.id
                  ? "bg-[#20252B] text-white"
                  : "border border-[#20252B]/14 bg-white text-[#20252B] hover:border-[#A94D0E]"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="space-y-4 p-5 sm:p-6">
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[#9A2C22]/30 bg-[#FBEAE8] p-3.5 text-xs font-semibold text-[#9A2C22]"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {noticeMsg && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-2xl border border-[#1F4E4A]/30 bg-[#DCE8E6] p-3.5 text-xs font-semibold text-[#1F4E4A]"
          >
            <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{noticeMsg}</span>
          </div>
        )}

        {loading && !summary ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-[#4E5866]">
            <RefreshCw className="h-4 w-4 animate-spin text-[#A94D0E]" aria-hidden="true" />
            <span>Pobieranie stanu runtime z serwera...</span>
          </div>
        ) : tab === "share" ? (
          !isAdmin ? (
            <div className="rounded-2xl border border-[#20252B]/14 bg-[#FAF8F4] p-6 sm:p-8 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Udostępnianie publicznego linku zamknięte (tylko administrator)
              </h3>
              <p className="mx-auto max-w-lg text-xs leading-relaxed text-[#4E5866]">
                Publikowanie zewnętrznego linku publicznego do asystenta jest obecnie trwale
                zablokowane dla zwykłych kont i dostępne wyłącznie dla administratora. Możesz bez
                przeszkód korzystać z prywatnego <strong>Czatu z asystentem</strong> oraz{" "}
                <strong>Bazy wiedzy (do 200 kafelków + AI Extractor z PDF/tekstu)</strong>.
              </p>
            </div>
          ) : (
          <div className="space-y-5">
            {/* Release Gate Blockers */}
            {!gateAllowed && (
              <div className="rounded-2xl border border-[#A94D0E]/35 bg-[#FDF5EC] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#7F3609]">
                  <Lock className="h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                  <span>Publikacja publicznego linku jest obecnie zablokowana</span>
                </div>
                <p className="text-xs leading-relaxed text-[#7F3609]">
                  Przed otwarciem publicznych rozmow `/a/[publicId]` musza zostac zamkniete
                  ponizsze bramki bezpieczenstwa platformy:
                </p>
                <ul className="list-disc space-y-1 pl-5 text-xs text-[#7F3609]">
                  {blockers.map((b) => (
                    <li key={b.code}>{b.label}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Current status */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#4E5866]">
                  Status publikacji
                </p>
                <p className="mt-1 text-sm font-extrabold text-[#20252B]">
                  {pub?.status === "published"
                    ? gateAllowed
                      ? "Opublikowany (aktywny)"
                      : "Opublikowany (zablokowany bramkami)"
                    : pub?.status === "paused"
                      ? "Wstrzymany"
                      : pub?.status === "revoked"
                        ? "Uniewazniony"
                        : "Nieopublikowany"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#4E5866]">
                  Prefiks tokena
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-[#20252B]">
                  {pub?.tokenPrefix ? `${pub.tokenPrefix}...` : "-"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#4E5866]">
                  Retencja rozmow
                </p>
                <select
                  value={retentionMode}
                  disabled={busyAction !== null}
                  onChange={(e) =>
                    setRetentionMode(e.target.value as ConversationRetentionMode)
                  }
                  className="mt-1 w-full rounded-lg border border-[#20252B]/18 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#20252B]"
                >
                  <option value="none">Brak zapisu (none)</option>
                  <option value="ephemeral">Tymczasowa 2h (ephemeral)</option>
                  <option value="limited_24h">Krotka 24h (limited_24h)</option>
                </select>
              </div>
            </div>

            {issuedLink && (
              <div className="rounded-2xl border border-[#1F4E4A]/35 bg-[#DCE8E6] p-4 space-y-2">
                <p className="text-xs font-extrabold text-[#1F4E4A]">
                  Nowy link publiczny (zapisz teraz - pelny token nie jest przechowywany w bazie):
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="min-w-0 flex-1 break-all rounded-xl border border-[#1F4E4A]/20 bg-white px-3 py-2 font-mono text-xs text-[#20252B]">
                    {issuedLink}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyIssued}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1F4E4A] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedLink ? "Skopiowano" : "Kopiuj"}</span>
                  </button>
                </div>
              </div>
            )}

            <label className="flex items-start gap-2.5 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5 text-xs leading-relaxed text-[#20252B]">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#A94D0E]"
              />
              <span>
                Potwierdzam, ze rozumiem zasady udostepniania asystenta AI, obowiazek
                oznaczenia automatycznych odpowiedzi oraz ograniczenia odpowiedzialnosci.
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isArchived || !gateAllowed || busyAction !== null}
                onClick={() => void handlePublishAction("publish")}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#A94D0E] disabled:opacity-45 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
                <span>Opublikuj link</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handlePublishAction("update_retention")}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] disabled:opacity-45 cursor-pointer"
              >
                <span>Zapisz retencje</span>
              </button>
              {(pub?.status === "published" || pub?.status === "paused") && (
                <>
                  {pub.status === "published" ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handlePublishAction("pause")}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E98636]/40 bg-[#FDF5EC] px-4 py-2 text-xs font-bold text-[#A94D0E] hover:bg-[#FAE9D5] cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Wstrzymaj link</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!gateAllowed || busyAction !== null}
                      onClick={() => void handlePublishAction("resume")}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#1F4E4A]/35 bg-[#DCE8E6] px-4 py-2 text-xs font-bold text-[#1F4E4A] hover:bg-[#CFE1DE] cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Wznow link</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!gateAllowed || busyAction !== null}
                    onClick={() => void handlePublishAction("rotate_link")}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Zmien link</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handlePublishAction("revoke")}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#9A2C22]/30 bg-[#FBEAE8] px-4 py-2 text-xs font-bold text-[#9A2C22] cursor-pointer"
                  >
                    <Link2Off className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cofnij link</span>
                  </button>
                </>
              )}
            </div>
          </div>
          )
        ) : tab === "test" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1F4E4A]/25 bg-[#DCE8E6]/50 px-4 py-2.5 text-xs text-[#1F4E4A]">
              <span>
                <strong>Sandbox Test (tryb wlasciciela):</strong> testuje aktualna konfiguracje i baze wiedzy bez wplywu na analityke rozmow klientow.
              </span>
              {testMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTestMessages([])}
                  className="rounded-lg border border-[#1F4E4A]/25 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1F4E4A] hover:bg-[#FAF8F4] cursor-pointer"
                >
                  Wyczysc test
                </button>
              )}
            </div>

            {!runtimeEnabled && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#A94D0E]/35 bg-[#FDF5EC] p-4 text-xs leading-relaxed text-[#7F3609]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                <div>
                  <p className="font-extrabold">Silnik rozmow AI jest wylaczony (AI_RUNTIME_ENABLED=false)</p>
                  <p className="mt-0.5">
                    Nie wyswietlamy symulowanych odpowiedzi. Po wlaczeniu runtime i konfiguracji
                    sekretu dostawcy po stronie serwera ten formularz uruchomi prawdziwe zapytanie.
                  </p>
                </div>
              </div>
            )}

            <div className="min-h-[180px] max-h-[340px] space-y-3 overflow-y-auto rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4">
              {testMessages.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#4E5866]">
                  Brak wiadomosci w tej sesji testowej. Zadaj pytanie, aby przetestowac role i baze wiedzy.
                </p>
              ) : (
                testMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.role === "user"
                          ? "whitespace-pre-wrap bg-[#20252B] text-white"
                          : "border border-[#20252B]/12 bg-white text-[#20252B]"
                      }`}
                    >
                      {m.role === "assistant" ? (
                        <AssistantMarkdownMessage content={m.content} tone="light" />
                      ) : (
                        m.content
                      )}
                    </div>
                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-semibold text-[#1F4E4A]">
                        <span>Zrodla RAG:</span>
                        {m.sources.map((s) => (
                          <span key={s.citationIndex}>
                            [{s.citationIndex}] {s.documentTitle}
                            {s.sourcePage ? ` (str. ${s.sourcePage})` : ""}
                          </span>
                        ))}
                      </div>
                    )}
                    {m.meta && (
                      <span className="mt-1 font-mono text-[10px] text-[#5B6470]">
                        {m.meta}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>

            {testError && (
              <div
                role="alert"
                className="rounded-xl border border-[#9A2C22]/30 bg-[#FBEAE8] px-3.5 py-2.5 text-xs font-semibold text-[#9A2C22]"
              >
                {testError}
              </div>
            )}

            <form onSubmit={handleOwnerTestSend} className="flex items-center gap-2">
              <input
                type="text"
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                disabled={testBusy || !runtimeEnabled}
                placeholder={
                  runtimeEnabled
                    ? "Zadaj pytanie testowe swojemu asystentowi..."
                    : "Silnik AI_RUNTIME_ENABLED jest wylaczony"
                }
                className="min-h-[42px] flex-1 rounded-xl border border-[#20252B]/18 bg-white px-3.5 py-2 text-xs text-[#20252B] disabled:bg-[#FAF8F4] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={testBusy || !runtimeEnabled || !testInput.trim()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#A94D0E] disabled:opacity-45 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Wyslij</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#4E5866]">
                  Dzis (wiadomosci)
                </p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-[#20252B]">
                  {usage ? `${usage.dailyUsed} / ${usage.dailyLimit}` : "-"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#4E5866]">
                  Ten miesiac
                </p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-[#20252B]">
                  {usage ? `${usage.monthlyUsed} / ${usage.monthlyLimit}` : "-"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#4E5866]">
                  Tokeny (in / out)
                </p>
                <p className="mt-1 text-base font-extrabold tabular-nums text-[#20252B]">
                  {usage ? `${usage.inputTokens} / ${usage.outputTokens}` : "-"}
                </p>
                <p className="mt-0.5 text-[10.5px] text-[#5B6470]">
                  {usage?.hasEstimatedTokens
                    ? "Zawiera wartosci szacowane (estimated)"
                    : usage?.hasMissingTokens
                      ? "Czesc odpowiedzi bez raportu tokenow"
                      : "Brak lub dane z dostawcy"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#4E5866]">
                  Szacowany koszt USD
                </p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-[#20252B]">
                  {usage?.estimatedCostUsd !== null && usage?.estimatedCostUsd !== undefined
                    ? `$${usage.estimatedCostUsd.toFixed(6)}`
                    : "-"}
                </p>
                <p className="mt-0.5 text-[10.5px] text-[#5B6470]">
                  Brak danych gdy cennik nie jest zweryfikowany.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#5B6470]">
              <span>
                Ostatnia aktywnosc:{" "}
                {usage?.lastActivityAt
                  ? usage.lastActivityAt.slice(0, 19).replace("T", " ")
                  : "brak"}
              </span>
              <button
                type="button"
                onClick={() => void loadSummary()}
                className="inline-flex items-center gap-1 font-bold text-[#20252B] hover:text-[#A94D0E] cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Odswiez</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
