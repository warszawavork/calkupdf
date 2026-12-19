"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X, ArrowRight, Sparkles, Send, Loader2 } from "lucide-react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

type Msg = { role: "user" | "assistant"; content: string };

/**
 * Floating Fox AI Helper — available on every page (mounted in layout).
 * Quick tool paths (zero cost) + AI chat via /api/ai (Gemini → Groq → "tired fox").
 */
export function FoxHelperWidget() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>("pl");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [tired, setTired] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const s = localStorage.getItem(LANG_STORAGE_KEY);
      if (s === "en" || s === "pl") setLang(s);
    } catch {
      /* ignore */
    }
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const pl = lang === "pl";
  const paths = [
    { label: pl ? "Oferta / wycena dla klienta" : "Client quote / estimate", href: "/generator-ofert" },
    { label: pl ? "Faktura VAT, rachunek, proforma" : "VAT invoice, receipt, proforma", href: "/generator-faktur" },
    { label: pl ? "Umowa sprzedaży auta" : "Car sale contract", href: "/umowa-kupna-sprzedazy-samochodu" },
    { label: pl ? "Wszystkie kalkulatory" : "All calculators", href: "/kalkulatory" },
  ];

  const send = async (text?: string) => {
    const q = (text ?? input).trim();
    if (!q || loading || tired) return;
    const next: Msg[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, lang }),
      });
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
            ? "🦊💤 Nasz agent Lisek na dziś się zmęczył i wróci jutro!"
            : "🦊💤 Our Fox agent is tired for today and will be back tomorrow!",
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
        <Link key={i} href={part} onClick={() => setOpen(false)} className="font-semibold text-amber-700 underline underline-offset-2">
          {part}
        </Link>
      ) : (
        <span key={i}>{part}</span>
      )
    );

  return (
    <div className="fixed bottom-5 right-5 z-40 print:hidden">
      {open && (
        <div className="mb-3 flex h-[520px] max-h-[75vh] w-[340px] sm:w-[380px] flex-col overflow-hidden rounded-3xl border border-white/60 bg-white/95 shadow-2xl ring-1 ring-slate-900/5 backdrop-blur-xl animate-fade-in">
          <div className="flex items-center justify-between bg-gradient-to-r from-slate-950 via-slate-900 to-amber-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="relative h-10 w-10 overflow-hidden rounded-2xl ring-2 ring-amber-400/60 bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/fox-logo-3d.jpg?v=3" alt="Lisek AI" width={40} height={40} className="h-full w-full object-cover scale-110" />
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1 text-sm font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  {pl ? "Lisek AI — Pomocnik" : "Fox AI Helper"}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-slate-300">
                  <span className={`h-1.5 w-1.5 rounded-full ${tired ? "bg-slate-400" : "bg-emerald-400"}`} />
                  {tired ? (pl ? "Odpoczywa do jutra" : "Resting until tomorrow") : pl ? "Online · odpowiada w kilka sekund" : "Online · replies in seconds"}
                </div>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white" aria-label="Zamknij">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-2.5 overflow-y-auto bg-slate-50/60 p-3">
            <div className="rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-xs text-slate-700 shadow-xs">
              {pl
                ? "Cześć! 🦊 Jestem Lisek. Zapytaj o dowolne narzędzie albo wybierz szybki skrót:"
                : "Hi! 🦊 I'm the Fox. Ask me about any tool or pick a shortcut:"}
              <div className="mt-2 grid gap-1.5">
                {paths.map((p) => (
                  <Link
                    key={p.href}
                    href={p.href}
                    onClick={() => setOpen(false)}
                    className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-800 hover:border-amber-400 hover:bg-amber-50"
                  >
                    {p.label}
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-amber-600" />
                  </Link>
                ))}
              </div>
            </div>

            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-xs ${
                    m.role === "user" ? "rounded-tr-sm bg-slate-900 text-white" : "rounded-tl-sm bg-white text-slate-700"
                  }`}
                >
                  {m.role === "assistant" ? renderText(m.content) : m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-3 py-2 text-xs text-slate-500 shadow-xs">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
                {pl ? "Lisek myśli…" : "Fox is thinking…"}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-center gap-2 border-t border-slate-100 bg-white p-2.5"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={tired}
              maxLength={500}
              placeholder={tired ? (pl ? "Lisek wróci jutro 💤" : "Back tomorrow 💤") : pl ? "Np. jak wystawić fakturę VAT?" : "e.g. how to make a VAT invoice?"}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || tired || !input.trim()}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md disabled:opacity-40"
              aria-label="Wyślij"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
          <div className="bg-white px-3 pb-2 text-center text-[9.5px] text-slate-400">
            {pl ? "AI może się mylić — sprawdzaj dokumenty. Nie wpisuj danych osobowych." : "AI can make mistakes — verify documents. Don't enter personal data."}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="group flex items-center gap-2.5 rounded-full border border-amber-300/70 bg-slate-950 py-1.5 pl-1.5 pr-4 text-white shadow-[0_10px_30px_-8px_rgba(217,119,6,0.6)] ring-2 ring-amber-500/20 transition-all hover:scale-105"
        aria-label="Otwórz Pomocnika Liska AI"
      >
        <div className="relative h-10 w-10 overflow-hidden rounded-full bg-white ring-2 ring-amber-400/70">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/fox-logo-3d.jpg?v=3" alt="Lisek 3D" width={40} height={40} className="h-full w-full object-cover scale-110" />
        </div>
        <span className="text-xs font-bold tracking-tight">{pl ? "Zapytaj Liska AI" : "Ask Fox AI"}</span>
        <span className="absolute -top-1 right-2 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
      </button>
    </div>
  );
}
