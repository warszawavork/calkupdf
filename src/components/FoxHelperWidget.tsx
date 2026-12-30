"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  X,
  ArrowRight,
  Sparkles,
  Send,
  Loader2,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  Mic,
  MicOff,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { AssistantMarkdownMessage } from "@/components/AssistantMarkdownMessage";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";
import { routeHasBottomGeneratorBar } from "@/lib/phase10Studio";
import { getFoxContextGuide } from "@/lib/foxContextGuide";
import { stageOfferItemsForNavigation } from "@/lib/calcStorage";
import {
  LISEK_AGENT_QUICK_COMMANDS,
  parseLisekSiteCommand,
} from "@/lib/lisekSiteAgent";
import {
  type DailyQuotaSnapshot,
  formatDailyLimitExhaustedMessage,
  formatDailyUsageLabel,
  formatResponseTimeLabel,
} from "@/lib/aiDailyQuota";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase";

type Msg = {
  role: "user" | "assistant";
  content: string;
  fallback?: boolean;
  latencyMs?: number;
};

const LISEK_SESSION_KEY = "calcupdf_lisek_session_v1";

function loadLisekSession(): Msg[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(LISEK_SESSION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is Msg =>
          Boolean(m) &&
          typeof m === "object" &&
          ((m as Msg).role === "user" || (m as Msg).role === "assistant") &&
          typeof (m as Msg).content === "string"
      )
      .slice(-16);
  } catch {
    return [];
  }
}

function saveLisekSession(messages: Msg[]): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(LISEK_SESSION_KEY, JSON.stringify(messages.slice(-16)));
  } catch {
    /* ignore */
  }
}

/**
 * Floating Fox AI Helper - available on every page (mounted in layout).
 * Uses SSE streaming against `/api/ai` (central Provider Manager + contextual fallback),
 * renders safe Markdown with clickable internal links, preserves session context in
 * sessionStorage, supports retry on transient errors, and exposes neutral AI branding.
 */
export function FoxHelperWidget() {
  const pathname = usePathname();
  const router = useRouter();
  const hasFullWidthDock = routeHasBottomGeneratorBar(pathname);
  const [open, setOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"lisek" | "assistant">("lisek");
  const [triggerHopTick, setTriggerHopTick] = useState(0);
  const [lang, setLang] = useState<Lang>("pl");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [tired, setTired] = useState(false);
  const [quota, setQuota] = useState<DailyQuotaSnapshot | null>(null);
  const [transientError, setTransientError] = useState<string | null>(null);
  const [retryPrompt, setRetryPrompt] = useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [piiWarning, setPiiWarning] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);
  const titleId = useId();

  const containsLikelyPii = (text: string): boolean => {
    const emailRe = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
    const ibanRe = /(?:PL\s?)?(?:\d[\s-]?){26}/i;
    const peselRe = /\b\d{11}\b/;
    const phoneRe = /(?:\+?\d{1,3}[\s-]?)?\d{3}[\s-]\d{3}[\s-]\d{3}/;
    return emailRe.test(text) || ibanRe.test(text) || peselRe.test(text) || phoneRe.test(text);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMessages(loadLisekSession());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const syncLang = () => {
      try {
        if (window.location.pathname.startsWith("/en")) {
          setLang("en");
          return;
        }
        const s = localStorage.getItem(LANG_STORAGE_KEY);
        if (s === "en" || s === "pl") setLang(s);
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

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 0);
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          setOpen(false);
        }
      };
      window.addEventListener("keydown", onKey);
      return () => {
        window.clearTimeout(focusTimer);
        window.removeEventListener("keydown", onKey);
      };
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const pl = lang === "pl";
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (typeof window === "undefined" || tired) return;
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
      setIsListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) return;
    try {
      const rec = new SpeechRec();
      rec.lang = pl ? "pl-PL" : "en-US";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim() || "";
        if (transcript) {
          setInput(transcript);
          void send(transcript);
        }
      };
      rec.onerror = () => {
        setIsListening(false);
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };
  const contextGuide = getFoxContextGuide(pathname, lang);

  const handleCopyReply = async (content: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      /* ignore */
    }
  };

  const handleClearSession = () => {
    setMessages([]);
    setTransientError(null);
    setRetryPrompt(null);
    setPiiWarning(null);
    saveLisekSession([]);
    inputRef.current?.focus();
  };

  const getOptionalAuthHeaders = async (): Promise<Record<string, string>> => {
    try {
      if (!isFirebaseConfigured()) return {};
      const auth = await getFirebaseAuth();
      const user = auth?.currentUser;
      if (!user) return {};
      const token = await user.getIdToken();
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
      return {};
    }
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      try {
        const authHeaders = await getOptionalAuthHeaders();
        const res = await fetch("/api/ai-quota", {
          method: "GET",
          headers: authHeaders,
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { quota?: DailyQuotaSnapshot };
        if (json.quota && !cancelled) {
          setQuota(json.quota);
          setTired(Boolean(json.quota.exhausted));
        }
      } catch {
        /* ignore quota fetch error */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const send = async (text?: string, isRetry = false) => {
    const q = (text ?? input).trim();
    if (!q || loading) return;

    // 1. Check Lisek Site Agent local commands first (0 AI token cost, instant execution)
    const siteAction = !isRetry ? parseLisekSiteCommand(q) : null;
    if (siteAction) {
      setPiiWarning(null);
      setTransientError(null);
      setRetryPrompt(null);
      const replyText = pl ? siteAction.replyPl : siteAction.replyEn;
      const nextMsgs: Msg[] = [
        ...messages,
        { role: "user", content: q },
        { role: "assistant", content: replyText, latencyMs: 12 },
      ];
      setMessages(nextMsgs);
      saveLisekSession(nextMsgs);
      setInput("");

      if (siteAction.type === "stage_offer_and_navigate") {
        stageOfferItemsForNavigation(siteAction.items);
        router.push(siteAction.href);
        window.setTimeout(() => setOpen(false), 450);
      } else if (siteAction.type === "navigate") {
        router.push(siteAction.href);
        window.setTimeout(() => setOpen(false), 350);
      } else if (siteAction.type === "open_search") {
        setOpen(false);
        window.setTimeout(() => {
          window.dispatchEvent(new Event("calcupdf-open-search"));
        }, 120);
      } else if (siteAction.type === "switch_lang") {
        try {
          localStorage.setItem(LANG_STORAGE_KEY, siteAction.targetLang);
          setLang(siteAction.targetLang);
          window.dispatchEvent(new Event("calcupdf-lang-change"));
        } catch {
          /* ignore */
        }
      } else if (siteAction.type === "scroll_top") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (siteAction.type === "trigger_demo" || siteAction.type === "trigger_pdf") {
        const pattern =
          siteAction.type === "trigger_demo"
            ? /\b(demo|przyk[łl]ad)\b/i
            : /\b(pobierz pdf|eksport.*pdf|zapisz pdf|download pdf|export pdf|^pdf$)\b/i;
        const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("button"));
        const targetBtn = buttons.find((btn) => {
          if (btn.disabled) return false;
          if (btn.closest("[data-fox-widget]")) return false;
          const rect = btn.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          const text = (btn.innerText || btn.getAttribute("aria-label") || "").trim();
          return pattern.test(text);
        });
        if (targetBtn) {
          targetBtn.click();
          window.setTimeout(() => setOpen(false), 350);
        } else {
          const fallbackMsg =
            siteAction.type === "trigger_demo"
              ? pl
                ? "Na tej podstronie nie znalazłem przycisku trybu DEMO. Otwórz dowolny generator (np. napisz: Otwórz generator ofert)."
                : "No DEMO button found on this page. Open any generator first (e.g. say: Open offer generator)."
              : pl
                ? "Na tej podstronie nie ma aktywnego przycisku eksportu PDF. Otwórz najpierw generator lub kalkulator."
                : "No active PDF export button found on this page. Open a generator or calculator first.";
          const updated: Msg[] = [
            ...nextMsgs.slice(0, -1),
            { role: "assistant", content: fallbackMsg, latencyMs: 12 },
          ];
          setMessages(updated);
          saveLisekSession(updated);
        }
      }
      return;
    }

    if (tired) return;
    if (containsLikelyPii(q)) {
      setPiiWarning(
        pl
          ? "Wykryłem możliwe dane osobowe (e-mail, telefon, PESEL lub numer konta). Usuń je przed wysłaniem - Lisek AI korzysta z zewnętrznego API AI."
          : "Possible personal data detected (email, phone, national ID, or bank account). Please remove it before sending - Fox AI uses an external AI API."
      );
      return;
    }

    setPiiWarning(null);
    setTransientError(null);
    setRetryPrompt(null);

    const baseMessages =
      isRetry && messages.length > 0 && messages[messages.length - 1]?.role === "user"
        ? messages
        : [...messages, { role: "user" as const, content: q }];

    setMessages(baseMessages);
    saveLisekSession(baseMessages);
    if (!isRetry) setInput("");
    setLoading(true);
    const startedMs = Date.now();

    try {
      const authHeaders = await getOptionalAuthHeaders();
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          messages: baseMessages.map((m) => ({ role: m.role, content: m.content })),
          lang,
          stream: true,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let assembled = "";
        let markedTired = false;
        let isFallback = false;
        let serverLatencyMs: number | undefined;

        setMessages([...baseMessages, { role: "assistant", content: "" }]);
        setLoading(false);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() || "";

          for (const frame of frames) {
            const dataLines = frame
              .split("\n")
              .filter((l) => l.startsWith("data:"))
              .map((l) => l.slice(5).trim());
            for (const payloadStr of dataLines) {
              if (!payloadStr) continue;
              try {
                const parsed = JSON.parse(payloadStr) as {
                  delta?: string;
                  done?: boolean;
                  tired?: boolean;
                  fallback?: boolean;
                  quota?: DailyQuotaSnapshot;
                  latencyMs?: number;
                };
                if (typeof parsed.delta === "string" && parsed.delta.length > 0) {
                  assembled += parsed.delta;
                  const nextLive: Msg[] = [
                    ...baseMessages,
                    { role: "assistant", content: assembled, fallback: isFallback },
                  ];
                  setMessages(nextLive);
                }
                if (parsed.fallback) {
                  isFallback = true;
                }
                if (parsed.tired) {
                  markedTired = true;
                }
                if (parsed.quota) {
                  setQuota(parsed.quota);
                }
                if (typeof parsed.latencyMs === "number") {
                  serverLatencyMs = parsed.latencyMs;
                }
              } catch {
                /* skip malformed SSE chunk */
              }
            }
          }
        }

        if (markedTired) setTired(true);
        const finalReply =
          assembled.trim() ||
          (pl
            ? "Nie udało się odebrać treści odpowiedzi. Spróbuj ponownie."
            : "Could not receive an answer. Please try again.");
        const finalMessages: Msg[] = [
          ...baseMessages,
          {
            role: "assistant",
            content: finalReply,
            fallback: isFallback,
            latencyMs: serverLatencyMs ?? Math.max(100, Date.now() - startedMs),
          },
        ];
        setMessages(finalMessages);
        saveLisekSession(finalMessages);
        return;
      }

      const json = (await res.json()) as {
        reply?: string;
        tired?: boolean;
        fallback?: boolean;
        quota?: DailyQuotaSnapshot;
        latencyMs?: number;
      };
      if (json.quota) setQuota(json.quota);
      if (json.tired) setTired(true);
      const finalMessages: Msg[] = [
        ...baseMessages,
        {
          role: "assistant",
          content:
            json.reply ||
            (pl ? "Brak odpowiedzi z serwera." : "No reply received from server."),
          fallback: Boolean(json.fallback),
          latencyMs: json.latencyMs ?? Math.max(100, Date.now() - startedMs),
        },
      ];
      setMessages(finalMessages);
      saveLisekSession(finalMessages);
    } catch {
      // Never lock the widget into `tired = true` on transient network errors - allow instant retry!
      setTransientError(
        pl
          ? "Chwilowy problem z połączeniem. Spróbuj ponowić pytanie."
          : "Temporary connection issue. Please retry your question."
      );
      setRetryPrompt(q);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-fox-widget
      className={`fixed right-2.5 z-40 print:hidden sm:right-5 ${
        hasFullWidthDock
          ? "bottom-[calc(88px+env(safe-area-inset-bottom))] lg:bottom-[96px]"
          : "bottom-[calc(0.75rem+env(safe-area-inset-bottom))] sm:bottom-5"
      }`}
    >
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          className={`mb-3 flex h-[500px] ${
            hasFullWidthDock
              ? "max-h-[min(72dvh,calc(100dvh-176px))]"
              : "max-h-[min(74dvh,calc(100dvh-120px))]"
          } w-[min(calc(100vw-1.5rem),388px)] flex-col overflow-hidden rounded-3xl border border-[#D8D1C6] bg-[#FAF8F4] shadow-2xl animate-fox-chat-enter motion-reduce:animate-none`}
        >
          <div className="flex items-center justify-between border-b border-white/10 bg-[#20252B] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-2xl bg-white ring-2 ring-[#E98636]/75 motion-reduce:animate-none ${
                  loading ? "animate-fox-thinking-nod" : ""
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-ai-avatar.webp"
                  alt={pl ? "Lisek AI" : "Fox AI"}
                  width={40}
                  height={40}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-center"
                />
              </div>
              <div className="min-w-0 leading-tight">
                <div id={titleId} className="flex items-center gap-1.5 truncate text-sm font-bold">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#E98636]" />
                  <span className="truncate">{pl ? "Lisek AI - Pomocnik" : "Fox AI Helper"}</span>
                </div>
                <div className="truncate text-[10.5px] text-[#D2D6DC]">
                  {tired
                    ? pl
                      ? "Dzienny limit wyczerpany"
                      : "Daily limit reached"
                    : contextGuide.sectionLabel}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearSession}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#D2D6DC] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                  aria-label={pl ? "Wyczyść rozmowę" : "Clear conversation"}
                  title={pl ? "Wyczyść rozmowę" : "Clear conversation"}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#D2D6DC] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label={pl ? "Zamknij pomocnika" : "Close assistant"}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 border-b border-[#E5E0D8] bg-[#FAF8F4] px-3 py-2">
            <button
              type="button"
              onClick={() => setDrawerMode("lisek")}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
                drawerMode === "lisek"
                  ? "bg-[#20252B] text-white"
                  : "border border-[#20252B]/15 bg-white text-[#4E5866] hover:bg-[#F6F3EE]"
              }`}
            >
              {pl ? "Lisek AI" : "Fox AI"}
            </button>
            <button
              type="button"
              onClick={() => setDrawerMode("assistant")}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer ${
                drawerMode === "assistant"
                  ? "bg-[#1F4E4A] text-white"
                  : "border border-[#20252B]/15 bg-white text-[#1F4E4A] hover:border-[#1F4E4A]/45 hover:bg-[#DCE8E6]/60"
              }`}
            >
              <span>{pl ? "Mój Asystent" : "My Assistant"}</span>
            </button>
          </div>

          {drawerMode === "assistant" ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3.5 bg-gradient-to-b from-[#FAF6EE] to-[#F6F3EE] p-5 text-center">
              <div className="relative flex h-32 w-32 items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 rounded-full bg-[#E98636]/18 blur-xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-1 left-1/2 h-2.5 w-3/4 -translate-x-1/2 rounded-full bg-[#20252B]/14 blur-sm"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-scenes/fox-scene-phone.jpg"
                  alt={pl ? "Twój firmowy Asystent AI" : "Your Business AI Assistant"}
                  width={256}
                  height={256}
                  loading="lazy"
                  decoding="async"
                  className="relative h-full w-full object-contain mix-blend-multiply fox-scene-seamless animate-fox-scene-float"
                />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#20252B]">
                  {pl ? "Twój firmowy Asystent AI" : "Your Business AI Assistant"}
                </h3>
                <p className="text-xs leading-relaxed text-[#4E5866]">
                  {pl
                    ? "Otwórz dedykowane okno rozmowy z bazą wiedzy do 200 kafelków, historią wątków i licznikiem 100 odp./dzień."
                    : "Open the dedicated chat workspace with up to 200 knowledge tiles, thread history and 100 replies/day."}
                </p>
              </div>
              <div className="flex w-full flex-col gap-2">
                <Link
                  href="/asystenci-ai"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-[#1F4E4A]"
                >
                  <span>{pl ? "Otwórz Czat z Asystentem" : "Open Assistant Chat"}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                </Link>
                <Link
                  href="/asystenci-ai/sprawy"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[38px] w-full items-center justify-center rounded-xl border border-[#20252B]/15 bg-white px-4 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#E98636] hover:bg-[#FAF8F4]"
                >
                  {pl ? "Skrzynka spraw i leadów" : "Cases & Leads Inbox"}
                </Link>
              </div>
            </div>
          ) : (
          <>
          <div
            ref={listRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            className="flex-1 space-y-2.5 overflow-y-auto bg-[#F6F3EE] p-3"
          >
            <div className="rounded-2xl rounded-tl-sm border border-[#E5E0D8] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#20252B] shadow-xs">
              <p>{contextGuide.greeting}</p>
              <div className="mt-2.5 space-y-1.5">
                {contextGuide.quickPrompts.map((promptText) => (
                  <button
                    key={promptText}
                    type="button"
                    disabled={loading || tired}
                    onClick={() => void send(promptText)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#DCE8E6] bg-[#DCE8E6]/45 px-2.5 py-2 text-left text-[11.5px] font-semibold text-[#1F4E4A] transition-colors hover:border-[#1F4E4A]/45 hover:bg-[#DCE8E6] disabled:opacity-50 cursor-pointer"
                  >
                    <span>{promptText}</span>
                    <Send className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                  </button>
                ))}
              </div>
              <div className="mt-2 grid gap-1.5 border-t border-[#20252B]/8 pt-2">
                {contextGuide.links.map((p) => (
                  <Link
                    key={p.href}
                    href={p.href}
                    onClick={() => setOpen(false)}
                    className="group flex items-center justify-between rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-2.5 py-2 font-semibold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FDF2E7]"
                  >
                    {p.label}
                    <ArrowRight className="h-3.5 w-3.5 text-[#646C76] transition-transform group-hover:translate-x-0.5 group-hover:text-[#A94D0E] motion-reduce:group-hover:translate-x-0" aria-hidden="true" />
                  </Link>
                ))}
              </div>

              <div className="mt-2.5 border-t border-[#E5E0D8] pt-2.5">
                <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                  {pl ? "Steruj stroną poleceniem (0 AI)" : "Control the site by command (0 AI)"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {LISEK_AGENT_QUICK_COMMANDS[lang].map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => void send(cmd)}
                      className="rounded-full border border-[#E98636]/35 bg-[#FDF6EE] px-2.5 py-1 text-[10.5px] font-bold text-[#9A4B11] transition hover:border-[#E98636] hover:bg-[#FAE7D2] cursor-pointer"
                    >
                      {cmd}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`group relative max-w-[88%] break-words rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-xs ${
                    m.role === "user"
                      ? "whitespace-pre-wrap rounded-tr-sm bg-[#20252B] font-medium text-white"
                      : "rounded-tl-sm border border-[#E5E0D8] bg-white text-[#20252B]"
                  }`}
                >
                  {m.role === "assistant" ? (
                    <div onClick={(e) => {
                      if ((e.target as HTMLElement).closest("a")) setOpen(false);
                    }}>
                      <AssistantMarkdownMessage content={m.content} tone="light" />
                    </div>
                  ) : (
                    m.content
                  )}
                  {m.role === "assistant" && m.content.length > 4 && (
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      {m.fallback ? (
                        <span className="text-[10px] font-semibold text-[#646C76]">
                          {pl ? "Tryb awaryjny Liska" : "Fallback guide"}
                        </span>
                      ) : formatResponseTimeLabel(m.latencyMs, lang) ? (
                        <span className="text-[10px] font-semibold text-[#646C76] tabular-nums">
                          {formatResponseTimeLabel(m.latencyMs, lang)}
                        </span>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyReply(m.content, i)}
                        aria-label={pl ? "Kopiuj odpowiedź" : "Copy answer"}
                        className="inline-flex min-h-[26px] items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-[#5A626C] transition-colors hover:bg-[#F3EFE8] hover:text-[#20252B] cursor-pointer"
                      >
                        {copiedIdx === i ? (
                          <Check className="h-3 w-3 text-[#1F4E4A]" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>{copiedIdx === i ? (pl ? "Skopiowano" : "Copied") : pl ? "Kopiuj" : "Copy"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E5E0D8] bg-white px-3 py-2 text-xs text-[#5A626C] shadow-xs">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A94D0E]" aria-hidden="true" />
                {pl ? "Lisek myśli..." : "Fox is thinking..."}
              </div>
            )}

            {transientError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#9A2C22]/25 bg-[#FBEAE8] px-3 py-2 text-[11px] font-semibold text-[#9A2C22]"
              >
                <span>{transientError}</span>
                {retryPrompt && (
                  <button
                    type="button"
                    onClick={() => void send(retryPrompt, true)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#9A2C22]/35 bg-white px-2 py-1 text-[10.5px] font-bold text-[#9A2C22] cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>{pl ? "Ponów" : "Retry"}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {piiWarning && (
            <div role="alert" className="border-t border-[#E98636]/40 bg-[#FDF2E7] px-3 py-1.5 text-[10.5px] font-semibold text-[#843B09]">
              {piiWarning}
            </div>
          )}

          {/* Discreet real backend 25 / 100 daily message counter */}
          {quota && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D8] bg-[#FAF8F4] px-3 py-1.5 text-[10.5px] text-[#4E5866] tabular-nums">
              <span className="font-semibold">
                {formatDailyUsageLabel(
                  quota.used,
                  quota.limit,
                  quota.tier === "authenticated",
                  lang
                )}
              </span>
              {quota.tier === "anonymous" && quota.exhausted && (
                <Link
                  href="/asystenci-ai"
                  onClick={() => setOpen(false)}
                  className="font-extrabold text-[#A94D0E] underline hover:text-[#20252B]"
                >
                  {pl ? "Zaloguj (100/dzień)" : "Sign in (100/day)"}
                </Link>
              )}
            </div>
          )}

          {tired && (
            <div className="border-t border-[#E98636]/40 bg-[#FDF5EC] px-3 py-2 text-[11px] font-semibold text-[#843B09]">
              {formatDailyLimitExhaustedMessage(
                quota?.tier === "authenticated",
                lang
              )}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex items-center gap-2 border-t border-[#E5E0D8] bg-white p-2.5"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={tired}
              maxLength={500}
              aria-label={pl ? "Pytanie do Liska AI" : "Ask Fox AI"}
              placeholder={
                tired
                  ? pl
                    ? "Lisek wróci jutro"
                    : "Back tomorrow"
                  : pl
                    ? "Np. jak wystawić fakturę VAT?"
                    : "e.g. how to make a VAT invoice?"
              }
              className="flex-1 rounded-xl border border-[#D8D1C6] bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] placeholder:text-[#646C76] disabled:opacity-60"
            />
            {voiceSupported && (
              <button
                type="button"
                onClick={toggleVoiceInput}
                disabled={loading || tired}
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer disabled:opacity-45 ${
                  isListening
                    ? "border-rose-500 bg-rose-500 text-white animate-pulse"
                    : "border-[#D8D1C6] bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B]"
                }`}
                aria-label={
                  isListening
                    ? pl
                      ? "Zatrzymaj nagrywanie głosu"
                      : "Stop voice input"
                    : pl
                      ? "Powiedz polecenie głosowo (0 AI)"
                      : "Speak a voice command (0 AI)"
                }
                title={
                  isListening
                    ? pl
                      ? "Słucham... kliknij, aby zatrzymać"
                      : "Listening... click to stop"
                    : pl
                      ? "Sterowanie głosowe (0 AI)"
                      : "Voice command (0 AI)"
                }
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="submit"
              disabled={loading || tired || !input.trim()}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E98636] text-[#20252B] shadow-xs transition-colors hover:bg-[#DC7524] disabled:opacity-45 cursor-pointer"
              aria-label={pl ? "Wyślij" : "Send"}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
          <div className="bg-white px-3 pb-2 text-center text-[9.5px] text-[#5A626C]">
            {pl ? (
              <>
                Lisek AI (system AI wg art. 50 EU AI Act) - nie wpisuj danych osobowych ani haseł.{" "}
                <Link
                  href="/polityka-prywatnosci"
                  onClick={() => setOpen(false)}
                  className="font-semibold underline hover:text-[#A94D0E]"
                >
                  Polityka prywatności
                </Link>
              </>
            ) : (
              <>
                Fox AI (AI system under EU AI Act Art. 50) - do not enter personal data or passwords.{" "}
                <Link
                  href="/en/privacy"
                  onClick={() => setOpen(false)}
                  className="font-semibold underline hover:text-[#A94D0E]"
                >
                  Privacy Policy
                </Link>
              </>
            )}
          </div>
          </>
          )}
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        data-fox-trigger
        aria-expanded={open}
        onClick={() => {
          setTriggerHopTick((n) => n + 1);
          setOpen((v) => !v);
        }}
        className={`group relative flex h-11 w-11 sm:h-[54px] sm:w-[54px] items-center justify-center rounded-2xl border-2 border-[#E98636] bg-[#20252B] p-1 text-white shadow-[0_14px_30px_-8px_rgba(32,37,43,0.45)] transition-transform duration-200 hover:-translate-y-0.5 hover:scale-105 motion-reduce:animate-none motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100 cursor-pointer ${
          triggerHopTick > 0
            ? triggerHopTick % 2 === 1
              ? "animate-fox-click-hop"
              : "animate-fox-click-hop-alt"
            : open
              ? ""
              : "animate-fox-launcher-idle"
        }`}
        aria-label={pl ? "Otwórz Pomocnika Liska AI" : "Open Fox AI Helper"}
        title={pl ? "Zapytaj Liska AI" : "Ask Fox AI"}
      >
        <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#FAF8F4]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/fox-ai-avatar.webp"
            alt={pl ? "Lisek AI" : "Fox AI"}
            width={44}
            height={44}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-center"
          />
        </div>
        <span
          aria-hidden="true"
          className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#20252B] bg-[#2D7A74] shadow-xs"
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-md border border-[#20252B] bg-[#E98636] px-1.5 py-[1px] text-[9px] font-black tracking-wider text-[#20252B] shadow-xs"
        >
          AI
        </span>
      </button>
    </div>
  );
}
