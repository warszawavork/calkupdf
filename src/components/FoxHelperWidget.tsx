"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { X, ArrowRight, Sparkles, Send, Loader2, Copy, Check } from "lucide-react";
import { usePathname } from "next/navigation";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";
import { routeHasBottomGeneratorBar } from "@/lib/phase10Studio";

type Msg = { role: "user" | "assistant"; content: string };

/**
 * Floating Fox AI Helper - available on every page (mounted in layout).
 * Uses SSE streaming (`stream: true`) against `/api/ai` (Gemini → Groq → calm fallback),
 * supports Escape-to-close with focus return, clickable in-app links, and copyable answers.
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
          ? "Wykryłem możliwe dane osobowe (e-mail, telefon, PESEL lub numer konta). Usuń je przed wysłaniem - Lisek AI korzysta z zewnętrznego API AI."
          : "Possible personal data detected (email, phone, national ID, or bank account). Please remove it before sending - Fox AI uses an external AI API."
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
          className="font-semibold text-[#A94D0E] underline underline-offset-2 hover:text-[#20252B]"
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
          aria-modal="false"
          aria-labelledby={titleId}
          className={`mb-3 flex h-[500px] ${
            hasFullWidthDock ? "max-h-[min(72vh,calc(100vh-176px))]" : "max-h-[72vh]"
          } w-[calc(100vw-1.5rem)] max-w-[380px] flex-col overflow-hidden rounded-3xl border border-[#D8D1C6] bg-[#FAF8F4] shadow-2xl animate-fade-in motion-reduce:animate-none`}
        >
          <div className="flex items-center justify-between border-b border-white/10 bg-[#20252B] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="relative h-10 w-10 overflow-hidden rounded-2xl bg-white ring-2 ring-[#E98636]/75">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/fox-logo-clickable.webp"
                  alt="Lisek AI"
                  width={40}
                  height={40}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full scale-110 object-cover"
                />
              </div>
              <div className="leading-tight">
                <div id={titleId} className="flex items-center gap-1.5 text-sm font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-[#E98636]" />
                  {pl ? "Lisek AI - Pomocnik" : "Fox AI Helper"}
                </div>
                <div className="text-[10.5px] text-[#D2D6DC]">
                  {tired
                    ? pl
                      ? "Odpoczywa do jutra"
                      : "Resting until tomorrow"
                    : pl
                      ? "Pomocnik narzędzi CalcuPDF"
                      : "CalcuPDF Tool Assistant"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#D2D6DC] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label={pl ? "Zamknij pomocnika" : "Close assistant"}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-2.5 overflow-y-auto bg-[#F6F3EE] p-3">
            <div className="rounded-2xl rounded-tl-sm border border-[#E5E0D8] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#20252B] shadow-xs">
              {pl
                ? "Cześć! Jestem Lisek - zautomatyzowany asystent sztucznej inteligencji (AI). Zapytaj o dowolne narzędzie albo wybierz szybki skrót:"
                : "Hi! I'm the Fox - an automated artificial intelligence (AI) assistant. Ask me about any tool or pick a shortcut:"}
              <div className="mt-2.5 grid gap-1.5">
                {paths.map((p) => (
                  <Link
                    key={p.href}
                    href={p.href}
                    onClick={() => setOpen(false)}
                    className="group flex items-center justify-between rounded-xl border border-[#E5E0D8] bg-[#FAF8F4] px-2.5 py-2 font-semibold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FDF2E7]"
                  >
                    {p.label}
                    <ArrowRight className="h-3.5 w-3.5 text-[#646C76] transition-transform group-hover:translate-x-0.5 group-hover:text-[#A94D0E] motion-reduce:group-hover:translate-x-0" />
                  </Link>
                ))}
              </div>
            </div>

            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`group relative max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-xs ${
                    m.role === "user"
                      ? "rounded-tr-sm bg-[#20252B] font-medium text-white"
                      : "rounded-tl-sm border border-[#E5E0D8] bg-white text-[#20252B]"
                  }`}
                >
                  {m.role === "assistant" ? renderText(m.content) : m.content}
                  {m.role === "assistant" && m.content.length > 4 && (
                    <div className="mt-1.5 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleCopyReply(m.content, i)}
                        aria-label={pl ? "Kopiuj odpowiedź" : "Copy answer"}
                        className="inline-flex min-h-[26px] items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-[#5A626C] transition-colors hover:bg-[#F3EFE8] hover:text-[#20252B] cursor-pointer"
                      >
                        {copiedIdx === i ? (
                          <Check className="h-3 w-3 text-[#1F4E4A]" />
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
              <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E5E0D8] bg-white px-3 py-2 text-xs text-[#5A626C] shadow-xs">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A94D0E]" />
                {pl ? "Lisek myśli…" : "Fox is thinking…"}
              </div>
            )}
          </div>

          {piiWarning && (
            <div role="alert" className="border-t border-[#E98636]/40 bg-[#FDF2E7] px-3 py-1.5 text-[10.5px] font-semibold text-[#843B09]">
              {piiWarning}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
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
            <button
              type="submit"
              disabled={loading || tired || !input.trim()}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E98636] text-[#20252B] shadow-xs transition-colors hover:bg-[#DC7524] disabled:opacity-45 cursor-pointer"
              aria-label={pl ? "Wyślij" : "Send"}
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
          <div className="bg-white px-3 pb-2 text-center text-[9.5px] text-[#5A626C]">
            {pl ? (
              <>
                System AI (art. 50 EU AI Act) - pytania trafiają do Gemini/Groq. Nie wpisuj danych
                osobowych.{" "}
                <Link
                  href="/polityka-prywatnosci"
                  onClick={() => setOpen(false)}
                  className="underline hover:text-[#A94D0E]"
                >
                  Prywatność
                </Link>
              </>
            ) : (
              <>
                AI system (EU AI Act Art. 50) - prompts are sent to Gemini/Groq. Do not enter
                personal data.{" "}
                <Link
                  href="/en/privacy"
                  onClick={() => setOpen(false)}
                  className="underline hover:text-[#A94D0E]"
                >
                  Privacy
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        data-fox-trigger
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="group relative flex h-[54px] w-[54px] items-center justify-center rounded-2xl border-2 border-[#E98636] bg-[#20252B] p-1 text-white shadow-[0_14px_30px_-8px_rgba(32,37,43,0.45)] transition-transform duration-200 hover:-translate-y-0.5 hover:scale-105 motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100 cursor-pointer"
        aria-label={pl ? "Otwórz Pomocnika Liska AI" : "Open Fox AI Helper"}
        title={pl ? "Zapytaj Liska AI" : "Ask Fox AI"}
      >
        <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#2B3139]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/fox-logo-clickable.webp"
            alt="Lisek AI"
            width={44}
            height={44}
            loading="lazy"
            decoding="async"
            className="h-full w-full scale-110 object-cover"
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
