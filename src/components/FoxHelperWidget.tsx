"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X, ArrowRight, Sparkles, Send, Loader2, Copy, Check } from "lucide-react";
import { usePathname } from "next/navigation";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";
import { routeHasBottomGeneratorBar } from "@/lib/phase10Studio";

type Msg = { role: "user" | "assistant"; content: string };

/**
 * Floating Fox AI Helper — available on every page (mounted in layout).
 * Uses SSE streaming (`stream: true`) against `/api/ai` (Gemini → Groq → calm fallback),
 * supports Escape-to-close, clickable in-app links, and copyable answers.
 */
export function FoxHelperWidget() {
  const pathname = usePathname();
  const hasFullWidthDock = routeHasBottomGeneratorBar(pathname);
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>("pl");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [tired, setTired] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [piiWarning, setPiiWarning] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const containsLikelyPii = (text: string): boolean => {
    const emailRe = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
    const ibanRe = /(?:PL\s?)?(?:\d[\s-]?){26}/i;
    const peselRe = /\b\d{11}\b/;
    const phoneRe = /(?:\+?\d{1,3}[\s-]?)?\d{3}[\s-]\d{3}[\s-]\d{3}/;
    return emailRe.test(text) || ibanRe.test(text) || peselRe.test(text) || phoneRe.test(text);
  };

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
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const pl = lang === "pl";
  const paths = [
    { label: pl ? "Oferta / wycena dla klienta" : "Client quote / estimate", href: "/generator-ofert" },
    { label: pl ? "Faktura VAT, rachunek, proforma" : "VAT invoice, receipt, proforma", href: "/generator-faktur" },
    { label: pl ? "Umowa sprzedaży auta (PL/DE/EN)" : "Car sale contract (PL/DE/EN)", href: "/umowa-kupna-sprzedazy-samochodu" },
    { label: pl ? "Wszystkie kalkulatory" : "All calculators", href: "/kalkulatory" },
  ];

  const handleCopyReply = async (content: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      /* ignore */
    }
  };

  const send = async (text?: string) => {
    const q = (text ?? input).trim();
    if (!q || loading || tired) return;
    if (containsLikelyPii(q)) {
      setPiiWarning(
        pl
          ? "Wykryłem możliwe dane osobowe (e-mail, telefon, PESEL lub numer konta). Usuń je przed wysłaniem — Lisek AI korzysta z zewnętrznego API AI."
          : "Possible personal data detected (email, phone, national ID, or bank account). Please remove it before sending — Fox AI uses an external AI API."
      );
      return;
    }
    setPiiWarning(null);
    const next: Msg[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, lang, stream: true }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let assembled = "";
        let markedTired = false;

        setMessages([...next, { role: "assistant", content: "" }]);
        setLoading(false);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() || "";

          for (const evt of events) {
            const line = evt.trim();
            if (!line.startsWith("data:")) continue;
            const payloadStr = line.slice(5).trim();
            if (!payloadStr) continue;
            try {
              const parsed = JSON.parse(payloadStr) as {
                delta?: string;
                done?: boolean;
                tired?: boolean;
              };
              if (parsed.delta) {
                assembled += parsed.delta;
                setMessages([...next, { role: "assistant", content: assembled }]);
              }
              if (parsed.tired) {
                markedTired = true;
              }
            } catch {
              /* skip malformed SSE chunk */
            }
          }
        }

        if (markedTired) setTired(true);
        if (!assembled) {
          setMessages([...next, { role: "assistant", content: "…" }]);
        }
        return;
      }

      const json = await res.json();
      if (json.tired) setTired(true);
      setMessages([...next, { role: "assistant", content: json.reply || "…" }]);
    } catch {
      setTired(true);
      setMessages([
        ...next,
        {
          role: "assistant",
          content: pl
            ? "Nasz pomocnik Lisek na dziś się zmęczył i wróci jutro. W międzyczasie wszystkie narzędzia działają normalnie."
            : "Our Fox helper is resting for today and will be back tomorrow. Meanwhile, all tools work normally.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Turn "/sciezka" mentions in AI replies into clickable links.
  const renderText = (t: string) =>
    t.split(/(\/[a-z0-9-]+)/g).map((part, i) =>
      /^\/[a-z0-9-]+$/.test(part) ? (
        <Link
          key={i}
          href={part}
          onClick={() => setOpen(false)}
          className="font-semibold text-amber-700 dark:text-[#E4AB52] underline underline-offset-2 hover:text-amber-900 dark:hover:text-[#F5DCAB]"
        >
          {part}
        </Link>
      ) : (
        <span key={i}>{part}</span>
      )
    );

  return (
    <div
      data-fox-widget
      className={`fixed right-3 z-40 print:hidden sm:right-5 ${
        hasFullWidthDock
          ? "bottom-[82px] lg:bottom-[96px]"
          : "bottom-4 sm:bottom-5"
      }`}
    >
      {open && (
        <div
          role="dialog"
          aria-label={pl ? "Lisek AI — Pomocnik" : "Fox AI Helper"}
          className={`mb-3 flex h-[500px] ${
            hasFullWidthDock ? "max-h-[min(72vh,calc(100vh-176px))]" : "max-h-[72vh]"
          } w-[calc(100vw-1.5rem)] max-w-[380px] flex-col overflow-hidden rounded-3xl border border-white/60 dark:border-white/12 bg-white/95 dark:bg-[#10141B]/95 shadow-2xl ring-1 ring-slate-900/5 dark:ring-[#DFA44C]/20 backdrop-blur-xl animate-fade-in`}
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-slate-950 via-slate-900 to-amber-900 dark:from-[#12161F] dark:via-[#141822] dark:to-[#241B10] px-4 py-3 text-white border-b border-transparent dark:border-white/[0.07]">
            <div className="flex items-center gap-2.5">
              <div className="relative h-10 w-10 overflow-hidden rounded-2xl ring-2 ring-amber-400/60 bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/fox-logo-clickable.webp" alt="Lisek AI" width={40} height={40} loading="lazy" decoding="async" className="h-full w-full object-cover scale-110" />
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1 text-sm font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400 dark:text-[#E4AB52]" />
                  {pl ? "Lisek AI — Pomocnik" : "Fox AI Helper"}
                </div>
                <div className="text-[10px] text-slate-300 dark:text-[#A7B1C2]">
                  {tired ? (pl ? "Odpoczywa do jutra" : "Resting until tomorrow") : pl ? "Pomocnik narzędzi CalcuPDF" : "CalcuPDF Tool Assistant"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label={pl ? "Zamknij pomocnika" : "Close assistant"}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-2.5 overflow-y-auto bg-slate-50/60 dark:bg-[#0B0E14] p-3">
            <div className="rounded-2xl rounded-tl-sm bg-white dark:bg-[#141923] border border-transparent dark:border-white/[0.07] px-3 py-2 text-xs text-slate-700 dark:text-[#D1D7E2] shadow-xs">
              {pl
                ? "Cześć! Jestem Lisek — zautomatyzowany asystent sztucznej inteligencji (AI). Zapytaj o dowolne narzędzie albo wybierz szybki skrót:"
                : "Hi! I'm the Fox — an automated artificial intelligence (AI) assistant. Ask me about any tool or pick a shortcut:"}
              <div className="mt-2 grid gap-1.5">
                {paths.map((p) => (
                  <Link
                    key={p.href}
                    href={p.href}
                    onClick={() => setOpen(false)}
                    className="group flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1A202D] px-2.5 py-1.5 font-semibold text-slate-800 dark:text-[#F4F5F7] hover:border-amber-400 dark:hover:border-[#DFA44C]/55 hover:bg-amber-50 dark:hover:bg-[#222938]"
                  >
                    {p.label}
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 dark:text-[#8E98A8] group-hover:text-amber-600 dark:group-hover:text-[#E4AB52]" />
                  </Link>
                ))}
              </div>
            </div>

            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`group relative max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-xs ${
                    m.role === "user"
                      ? "rounded-tr-sm bg-slate-900 dark:bg-[#DFA44C] text-white dark:text-[#0B0E14] font-medium"
                      : "rounded-tl-sm bg-white dark:bg-[#141923] border border-transparent dark:border-white/[0.07] text-slate-700 dark:text-[#E5E8EE]"
                  }`}
                >
                  {m.role === "assistant" ? renderText(m.content) : m.content}
                  {m.role === "assistant" && m.content.length > 4 && (
                    <div className="mt-1.5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleCopyReply(m.content, i)}
                        aria-label={pl ? "Kopiuj odpowiedź" : "Copy answer"}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-[#F4F5F7] cursor-pointer"
                      >
                        {copiedIdx === i ? (
                          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedIdx === i ? (pl ? "Skopiowano" : "Copied") : pl ? "Kopiuj" : "Copy"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white dark:bg-[#141923] px-3 py-2 text-xs text-slate-500 dark:text-[#A7B1C2] shadow-xs">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600 dark:text-[#E4AB52]" />
                {pl ? "Lisek myśli…" : "Fox is thinking…"}
              </div>
            )}
          </div>

          {piiWarning && (
            <div className="border-t border-amber-200 bg-amber-50 px-3 py-1.5 text-[10.5px] font-semibold text-amber-950">
              {piiWarning}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-center gap-2 border-t border-slate-100 dark:border-white/[0.07] bg-white dark:bg-[#10141B] p-2.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={tired}
              maxLength={500}
              placeholder={tired ? (pl ? "Lisek wróci jutro" : "Back tomorrow") : pl ? "Np. jak wystawić fakturę VAT?" : "e.g. how to make a VAT invoice?"}
              className="flex-1 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#161B26] px-3 py-2 text-xs text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || tired || !input.trim()}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 dark:from-[#E5BC74] dark:to-[#C8882F] text-white dark:text-[#0B0E14] shadow-md disabled:opacity-40 cursor-pointer"
              aria-label={pl ? "Wyślij" : "Send"}
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
          <div className="bg-white dark:bg-[#10141B] px-3 pb-2 text-center text-[9.5px] text-slate-400 dark:text-[#7E899B]">
            {pl ? (
              <>
                System AI (art. 50 EU AI Act) — pytania trafiają do Gemini/Groq. Nie wpisuj danych
                osobowych.{" "}
                <Link
                  href="/polityka-prywatnosci"
                  onClick={() => setOpen(false)}
                  className="underline hover:text-amber-700"
                >
                  Prywatność
                </Link>
              </>
            ) : (
              <>
                AI system (EU AI Act Art. 50) — prompts are sent to Gemini/Groq. Do not enter
                personal data.{" "}
                <Link
                  href="/en/privacy"
                  onClick={() => setOpen(false)}
                  className="underline hover:text-amber-700"
                >
                  Privacy
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        data-fox-trigger
        onClick={() => setOpen((v) => !v)}
        className="group relative flex h-[54px] w-[54px] items-center justify-center rounded-2xl border-2 border-amber-400/90 bg-slate-950 p-1 text-white shadow-[0_14px_32px_-8px_rgba(15,23,42,0.65)] ring-2 ring-amber-400/25 transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 hover:border-amber-300 hover:ring-amber-400/50 cursor-pointer"
        aria-label={pl ? "Otwórz Pomocnika Liska AI" : "Open Fox AI Helper"}
        title={pl ? "Zapytaj Liska AI" : "Ask Fox AI"}
      >
        <div className="relative h-full w-full overflow-hidden rounded-xl bg-slate-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/fox-logo-clickable.webp"
            alt="Lisek AI"
            width={44}
            height={44}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover scale-110"
          />
        </div>
        <span
          aria-hidden="true"
          className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-slate-950 bg-emerald-400 shadow-xs"
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-md border border-slate-950 bg-gradient-to-r from-amber-400 to-orange-500 px-1.5 py-[1px] text-[9px] font-black tracking-wider text-slate-950 shadow-xs"
        >
          AI
        </span>
      </button>
    </div>
  );
}
