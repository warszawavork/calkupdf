"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  Info,
  MessageSquarePlus,
  RefreshCw,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  UserCheck,
} from "lucide-react";
import { AssistantLeadHandoffModal } from "@/components/AssistantLeadHandoffModal";
import { AssistantMarkdownMessage } from "@/components/AssistantMarkdownMessage";
import type { PublicAssistantDto } from "@/lib/aiRuntimePublishing";
import type { KnowledgeSourceCitation } from "@/lib/knowledgeBaseTypes";
import {
  type DailyQuotaSnapshot,
  formatDailyLimitExhaustedMessage,
  formatDailyUsageLabel,
  formatResponseTimeLabel,
} from "@/lib/aiDailyQuota";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase";

interface ChatBubble {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
  error?: boolean;
  sources?: KnowledgeSourceCitation[];
  latencyMs?: number;
}

const RETENTION_LABELS: Record<PublicAssistantDto["retentionMode"], string> = {
  none: "Historia rozmowy nie jest zapisywana po stronie serwera.",
  ephemeral: "Rozmowa jest tymczasowa (automatyczne usuniecie do 2 godzin).",
  limited_24h: "Historia rozmowy jest przechowywana maksymalnie 24 godziny.",
};

function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function PublicAssistantChatClient({ publicId }: { publicId: string }) {
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [assistant, setAssistant] = useState<PublicAssistantDto | null>(null);
  const [metaError, setMetaError] = useState<{
    code?: string;
    message: string;
  } | null>(null);

  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [retryPayload, setRetryPayload] = useState<string | null>(null);
  const [caseModalMode, setCaseModalMode] = useState<"lead" | "handoff" | null>(null);
  const [quota, setQuota] = useState<DailyQuotaSnapshot | null>(null);

  const loadQuota = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (isFirebaseConfigured()) {
        const auth = await getFirebaseAuth();
        const user = auth?.currentUser;
        if (user) {
          const token = await user.getIdToken();
          if (token) headers.Authorization = `Bearer ${token}`;
        }
      }
      const res = await fetch("/api/ai-quota", {
        method: "GET",
        headers,
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { quota?: DailyQuotaSnapshot };
      if (json.quota) setQuota(json.quota);
    } catch {
      /* ignore quota refresh error */
    }
  }, []);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const loadMeta = useCallback(async () => {
    setLoadingMeta(true);
    setMetaError(null);
    try {
      const res = await fetch(`/api/a/${encodeURIComponent(publicId)}`, {
        method: "GET",
        cache: "no-store",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        code?: string;
        error?: string;
        assistant?: PublicAssistantDto;
      };
      if (!res.ok || !data.ok || !data.assistant) {
        setAssistant(null);
        setMetaError({
          code: data.code,
          message:
            data.error ||
            "Ten asystent jest obecnie niedostepny lub link zostal uniewazniony.",
        });
        return;
      }
      setAssistant(data.assistant);
    } catch {
      setAssistant(null);
      setMetaError({
        code: "NETWORK_ERROR",
        message: "Nie udalo sie polaczyc z serwerem asystenta. Sprobuj ponownie za chwile.",
      });
    } finally {
      setLoadingMeta(false);
    }
  }, [publicId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadMeta();
      void loadQuota();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadMeta, loadQuota]);

  useEffect(() => {
    if (messages.length > 0) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages]);

  const stopGeneration = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setSending(false);
    setMessages((prev) =>
      prev.map((m) => (m.streaming ? { ...m, streaming: false } : m))
    );
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || !assistant || sending) return;

    setChatError(null);
    setRetryPayload(null);

    const userBubble: ChatBubble = {
      id: makeLocalId("u"),
      role: "user",
      content: trimmed,
    };
    const assistantBubbleId = makeLocalId("a");
    const nextHistory = [
      ...messages
        .filter((m) => !m.error && m.content.trim().length > 0)
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content })),
      { role: "user" as const, content: trimmed },
    ];

    setMessages((prev) => [
      ...prev,
      userBubble,
      { id: assistantBubbleId, role: "assistant", content: "", streaming: true },
    ]);
    setInputValue("");
    setSending(true);
    const turnStartedMs = Date.now();

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/ai-assistants/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicId,
          conversationId,
          messages: nextHistory,
          stream: assistant.streamingSupported,
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get("content-type") || "";

      if (contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const line = frame
              .split("\n")
              .find((l) => l.startsWith("data:"));
            if (!line) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;

            try {
              const ev = JSON.parse(jsonText) as {
                type?: string;
                text?: string;
                conversationId?: string;
                sources?: KnowledgeSourceCitation[];
                failure?: { message?: string };
                quotaError?: { error?: string };
              };
              if (ev.conversationId && !conversationId) {
                setConversationId(ev.conversationId);
              }
              if (ev.type === "meta" && Array.isArray(ev.sources) && ev.sources.length > 0) {
                const verifiedSources = ev.sources;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantBubbleId
                      ? { ...m, sources: verifiedSources }
                      : m
                  )
                );
              }
              if (ev.type === "delta" && typeof ev.text === "string") {
                const deltaText = ev.text;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantBubbleId
                      ? { ...m, content: m.content + deltaText, streaming: true }
                      : m
                  )
                );
              } else if (ev.type === "done") {
                const elapsedMs = Math.max(100, Date.now() - turnStartedMs);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantBubbleId
                      ? {
                          ...m,
                          content: m.content || "Brak tresci odpowiedzi od modelu.",
                          streaming: false,
                          latencyMs: elapsedMs,
                        }
                      : m
                  )
                );
                void loadQuota();
              } else if (ev.type === "error") {
                const errMsg =
                  ev.quotaError?.error ||
                  ev.failure?.message ||
                  "Nie udalo sie wygenerowac odpowiedzi AI.";
                setChatError(errMsg);
                setRetryPayload(trimmed);
                setMessages((prev) =>
                  prev.filter((m) => m.id !== assistantBubbleId)
                );
              }
            } catch {
              /* ignore malformed SSE frame */
            }
          }
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantBubbleId ? { ...m, streaming: false } : m
          )
        );
        return;
      }

      // Non-streaming JSON response or error
      const data = (await res.json()) as {
        ok?: boolean;
        conversationId?: string;
        message?: { content?: string };
        sources?: KnowledgeSourceCitation[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.message?.content) {
        setChatError(
          data.error || "Nie udalo sie uzyskac odpowiedzi asystenta. Sprobuj ponownie."
        );
        setRetryPayload(trimmed);
        setMessages((prev) => prev.filter((m) => m.id !== assistantBubbleId));
        return;
      }

      if (data.conversationId) {
        setConversationId(data.conversationId);
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantBubbleId
            ? {
                ...m,
                content: data.message!.content!,
                streaming: false,
                latencyMs: Math.max(100, Date.now() - turnStartedMs),
                sources:
                  Array.isArray(data.sources) && data.sources.length > 0
                    ? data.sources
                    : undefined,
              }
            : m
        )
      );
      void loadQuota();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantBubbleId
              ? {
                  ...m,
                  content: m.content || "(Generowanie zatrzymane przez uzytkownika.)",
                  streaming: false,
                }
              : m
          )
        );
      } else {
        setChatError("Przerwano polaczenie z serwerem. Sprawdz siec i sprobuj ponownie.");
        setRetryPayload(trimmed);
        setMessages((prev) => prev.filter((m) => m.id !== assistantBubbleId));
      }
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(inputValue);
  };

  const handleClearChat = () => {
    if (sending) stopGeneration();
    setMessages([]);
    setConversationId(null);
    setChatError(null);
    setRetryPayload(null);
    inputRef.current?.focus();
  };

  if (loadingMeta) {
    return (
      <main className="min-h-screen bg-[#F6F3EE] px-4 py-16 text-[#20252B]">
        <div className="mx-auto max-w-2xl rounded-3xl border border-[#20252B]/12 bg-white p-10 text-center space-y-3">
          <RefreshCw
            className="mx-auto h-6 w-6 animate-spin text-[#A94D0E] motion-reduce:animate-none"
            aria-hidden="true"
          />
          <p className="text-sm font-bold">Ładowanie asystenta AI...</p>
        </div>
      </main>
    );
  }

  if (metaError || !assistant) {
    const isDisabled = metaError?.code === "PUBLIC_CHAT_DISABLED";
    return (
      <main className="min-h-screen bg-[#F6F3EE] px-4 py-12 text-[#20252B]">
        <div className="mx-auto max-w-xl overflow-hidden rounded-3xl border border-[#20252B]/14 bg-white shadow-[0_24px_60px_-34px_rgba(32,37,43,0.18)]">
          <div className="bg-[#20252B] px-6 py-8 text-center text-white">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E98636]/40 bg-[#E98636]/15 text-[#E98636]">
              {isDisabled ? (
                <AlertTriangle className="h-6 w-6" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              {isDisabled
                ? "Publiczny czat AI jest wyłączony"
                : "Asystent jest niedostępny"}
            </h1>
          </div>
          <div className="space-y-5 p-6 text-center sm:p-8">
            <p className="text-sm leading-relaxed text-[#4E5866]">
              {metaError?.message ||
                "Nie znaleziono opublikowanego asystenta dla tego linku."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void loadMeta()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Spróbuj ponownie</span>
              </button>
              <Link
                href="/"
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#313840]"
              >
                Przejdź do CalcuPDF Studio
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F3EE] text-[#20252B]">
      {/* Compact Header */}
      <header className="sticky top-0 z-20 border-b border-[#20252B]/12 bg-[#20252B] text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[#E98636]/45 bg-[#FAF8F4]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-scenes/fox-scene-phone.jpg"
                alt=""
                width={80}
                height={80}
                decoding="async"
                className="h-full w-full scale-110 object-cover object-top mix-blend-multiply"
              />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold tracking-tight sm:text-base">
                {assistant.displayName}
              </h1>
              <p className="truncate text-[11px] font-semibold text-[#C6CDD6]">
                {assistant.roleLabel}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-white/20 cursor-pointer"
                aria-label="Rozpocznij nową rozmowę"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Nowa rozmowa</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mandatory AI Disclosure Bar */}
      <div className="border-b border-[#20252B]/10 bg-[#DCE8E6] px-4 py-2 text-[#1F4E4A]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 text-[11px] leading-snug sm:text-xs">
          <p className="flex items-start gap-1.5 font-semibold">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{assistant.aiDisclosure}</span>
          </p>
          <Link
            href="/polityka-prywatnosci"
            className="shrink-0 font-extrabold underline underline-offset-2 hover:text-[#20252B]"
          >
            Polityka prywatności
          </Link>
        </div>
      </div>

      {/* Main Conversation Stream */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-5 sm:px-6">
        {messages.length === 0 ? (
          <section className="my-auto overflow-hidden rounded-3xl border border-[#20252B]/12 bg-gradient-to-br from-white via-[#FDFBF7] to-[#FAF4E9] p-6 shadow-[0_20px_50px_-34px_rgba(32,37,43,0.18)] sm:p-8 space-y-5">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center sm:h-32 sm:w-32">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 rounded-full bg-[#E98636]/14 blur-xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-1 left-1/2 h-3 w-3/4 -translate-x-1/2 rounded-full bg-[#20252B]/14 blur-md"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-scenes/fox-scene-phone.jpg"
                  alt={assistant.displayName}
                  width={512}
                  height={512}
                  decoding="async"
                  className="relative h-full w-full object-contain mix-blend-multiply fox-scene-seamless animate-fox-scene-float"
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <h2 className="text-lg font-extrabold tracking-tight text-[#20252B] sm:text-xl">
                  {assistant.displayName}
                </h2>
                {assistant.shortDescription && (
                  <p className="text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                    {assistant.shortDescription}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#20252B]/10 bg-white/90 px-4 py-3.5 text-sm leading-relaxed text-[#20252B] shadow-xs">
              {assistant.greeting}
            </div>

            {assistant.sampleQuestions.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#4E5866]">
                  Przykladowe pytania
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {assistant.sampleQuestions.map((question, idx) => (
                    <button
                      key={`${idx}-${question.slice(0, 12)}`}
                      type="button"
                      onClick={() => void sendMessage(question)}
                      className="rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-[#20252B] transition-colors hover:border-[#A94D0E] hover:bg-[#FDF5EC] cursor-pointer"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="border-t border-[#20252B]/10 pt-3 text-[11px] leading-relaxed text-[#4E5866]">
              {assistant.limitationsNote} {RETENTION_LABELS[assistant.retentionMode]}
            </p>
          </section>
        ) : (
          <div
            className="flex-1 space-y-4 pb-4"
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <article
                  className={`max-w-[88%] break-words rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[78%] ${
                    msg.role === "user"
                      ? "whitespace-pre-wrap bg-[#20252B] text-white"
                      : "border border-[#20252B]/12 bg-white text-[#20252B]"
                  }`}
                >
                  {msg.role === "assistant" ? (
                    msg.content ? (
                      <AssistantMarkdownMessage content={msg.content} tone="light" />
                    ) : msg.streaming ? (
                      <span className="text-[#4E5866]">Generowanie odpowiedzi...</span>
                    ) : null
                  ) : (
                    msg.content
                  )}
                  {msg.streaming && (
                    <span
                      className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-[#E98636] align-middle motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  )}
                  {msg.role === "assistant" && !msg.streaming && formatResponseTimeLabel(msg.latencyMs, "pl") && (
                    <p className="mt-2 text-[10.5px] font-semibold text-[#6B7482] tabular-nums">
                      {formatResponseTimeLabel(msg.latencyMs, "pl")}
                    </p>
                  )}
                  {msg.role === "assistant" && msg.sources && msg.sources.length > 0 && (
                    <div className="mt-3 border-t border-[#20252B]/10 pt-2.5 text-xs space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1F4E4A]">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Źródła:</span>
                        </span>
                        {msg.sources.map((src) => {
                          const readableLabel = [
                            src.documentTitle,
                            src.sourcePage !== null ? `strona ${src.sourcePage}` : null,
                            src.sectionTitle ? src.sectionTitle : null,
                          ]
                            .filter(Boolean)
                            .join(" · ");
                          return (
                            <span
                              key={`pill-${msg.id}-${src.chunkId}`}
                              className="inline-flex items-center rounded-lg border border-[#1F4E4A]/20 bg-[#DCE8E6]/45 px-2 py-0.5 text-[11px] font-semibold text-[#1F4E4A]"
                            >
                              {readableLabel}
                            </span>
                          );
                        })}
                      </div>
                      <details className="text-xs">
                        <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] font-bold text-[#4E5866] hover:text-[#20252B]">
                          <span>Pokaż podgląd cytowanych fragmentów ({msg.sources.length})</span>
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </summary>
                        <ul className="mt-2 space-y-2">
                          {msg.sources.map((src) => (
                            <li
                              key={`${msg.id}-${src.chunkId}`}
                              className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2 text-[11px] leading-snug text-[#4E5866]"
                            >
                              <p className="font-extrabold text-[#20252B]">
                                {src.documentTitle}
                                {src.sourcePage !== null ? ` · strona ${src.sourcePage}` : ""}
                                {src.sectionTitle ? ` · ${src.sectionTitle}` : ""}
                              </p>
                              <p className="mt-1 whitespace-normal break-words">{src.excerpt}</p>
                            </li>
                          ))}
                        </ul>
                      </details>
                    </div>
                  )}
                </article>
              </div>
            ))}
            <div ref={scrollEndRef} />
          </div>
        )}

        {chatError && (
          <div
            role="alert"
            className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#9A2C22]/30 bg-[#FBEAE8] px-4 py-3 text-xs font-semibold text-[#9A2C22]"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="break-words">{chatError}</span>
            </div>
            {retryPayload && !sending && (
              <button
                type="button"
                onClick={() => void sendMessage(retryPayload)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#9A2C22]/40 bg-white px-3 py-1.5 text-[11px] font-bold text-[#9A2C22] hover:bg-[#FDF5EC] cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Ponow</span>
              </button>
            )}
          </div>
        )}
      </main>

      {/* Composer */}
      <footer className="sticky bottom-0 border-t border-[#20252B]/12 bg-white/95 px-4 py-3 backdrop-blur-xs sm:px-6 safe-area-pb">
        <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-2">
          {quota && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4E5866] tabular-nums">
              <span className="font-semibold">
                {formatDailyUsageLabel(
                  quota.used,
                  quota.limit,
                  quota.tier === "authenticated",
                  "pl"
                )}
              </span>
              {quota.exhausted && (
                <span className="font-bold text-[#A94D0E]">
                  {formatDailyLimitExhaustedMessage(
                    quota.tier === "authenticated",
                    "pl"
                  )}
                </span>
              )}
            </div>
          )}
          <div className="flex items-end gap-2">
            <label htmlFor="public-chat-input" className="sr-only">
              Napisz wiadomosc do asystenta AI
            </label>
            <textarea
              id="public-chat-input"
              ref={inputRef}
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
              placeholder="Napisz pytanie (nie podawaj hasel ani danych wrazliwych)..."
              disabled={sending}
              className="min-h-[48px] max-h-36 flex-1 resize-none rounded-2xl border border-[#20252B]/18 bg-[#FAF8F4] px-4 py-3 text-sm text-[#20252B] placeholder:text-[#6B7380] focus:border-[#A94D0E] focus:bg-white focus:outline-none disabled:opacity-60"
            />
            {sending ? (
              <button
                type="button"
                onClick={stopGeneration}
                className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-[#9A2C22] px-4 py-3 text-xs font-extrabold text-white hover:bg-[#7D221A] cursor-pointer"
                aria-label="Zatrzymaj generowanie"
              >
                <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                <span className="hidden sm:inline">Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!inputValue.trim()}
                className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-[#20252B] px-4 py-3 text-xs font-extrabold text-white transition-colors hover:bg-[#A94D0E] disabled:opacity-40 cursor-pointer"
                aria-label="Wyslij wiadomosc"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Wyslij</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5B6470]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCaseModalMode("lead")}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
              >
                <MessageSquarePlus className="h-3 w-3 text-[#A94D0E]" aria-hidden="true" />
                Zostaw zapytanie
              </button>
              <button
                type="button"
                onClick={() => setCaseModalMode("handoff")}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
              >
                <UserCheck className="h-3 w-3 text-[#1F4E4A]" aria-hidden="true" />
                Kontakt z czlowiekiem
              </button>
              <span className="hidden md:inline">{RETENTION_LABELS[assistant.retentionMode]}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-semibold text-[#4E5866]">Asystent AI CalcuPDF</span>
              <Link
                href="/polityka-prywatnosci"
                className="hover:text-[#A94D0E] underline underline-offset-2"
              >
                Polityka prywatnosci
              </Link>
            </div>
          </div>
        </form>
      </footer>

      <AssistantLeadHandoffModal
        open={caseModalMode !== null}
        mode={caseModalMode ?? "lead"}
        publicId={publicId}
        conversationId={conversationId ?? `sess_${publicId.slice(0, 12)}`}
        assistantName={assistant.displayName}
        onClose={() => setCaseModalMode(null)}
      />
    </div>
  );
}
