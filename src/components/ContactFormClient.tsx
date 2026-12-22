"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { LANG_STORAGE_KEY, Lang } from "@/lib/i18n";

const TOPICS = [
  { id: "editorial", labelPl: "Poprawka merytoryczna / Blog", labelEn: "Editorial correction / Blog" },
  { id: "bug", labelPl: "Zgłoszenie błędu technicznego", labelEn: "Technical bug report" },
  { id: "feature", labelPl: "Propozycja nowego wzoru / kalkulatora", labelEn: "New template / calculator idea" },
  { id: "partnership", labelPl: "Współpraca / media", labelEn: "Partnership / press" },
  { id: "privacy", labelPl: "Pytanie o prywatność (RODO)", labelEn: "Privacy / GDPR question" },
  { id: "other", labelPl: "Inny temat", labelEn: "Other topic" },
];

export function ContactFormClient() {
  const [lang, setLang] = useState<Lang>("pl");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("editorial");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      try {
        const s = localStorage.getItem(LANG_STORAGE_KEY);
        if (s === "en" || s === "pl") setLang(s);
      } catch {
        /* ignore */
      }
    };
    sync();
    window.addEventListener("calcupdf-lang-change", sync);
    return () => window.removeEventListener("calcupdf-lang-change", sync);
  }, []);

  const pl = lang === "pl";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, topic, message, website, lang }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(
          json.error ||
            (pl ? "Nie udało się wysłać wiadomości." : "Could not send message.")
        );
      } else {
        setSuccess(
          json.delivered
            ? pl
              ? "Dziękujemy! Twoja wiadomość została wysłana do redakcji CalcuPDF."
              : "Thank you! Your message has been delivered to the CalcuPDF team."
            : json.note ||
                (pl
                  ? "Wiadomość została zweryfikowana i przyjęta."
                  : "Message validated and recorded.")
        );
        setName("");
        setEmail("");
        setMessage("");
      }
    } catch {
      setError(
        pl
          ? "Błąd połączenia z serwerem. Napisz bezpośrednio na kontakt@calcupdf.com."
          : "Connection error. Please email kontakt@calcupdf.com directly."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#10141B] p-5 sm:p-6 space-y-4"
    >
      <div>
        <h2 className="text-base font-bold text-slate-950 dark:text-[#F4F5F7]">
          {pl ? "Formularz kontaktowy" : "Contact form"}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-[#9CA6B8]">
          {pl
            ? "Zgłoś sugestię, błąd w kalkulatorze lub temat nowego poradnika na blogu."
            : "Report an issue, suggest a template, or propose a new guide topic."}
        </p>
      </div>

      {/* Honeypot hidden from human users */}
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="contact-name"
            className="text-xs font-semibold text-slate-800 dark:text-[#D1D7E2]"
          >
            {pl ? "Imię lub firma" : "Name or company"}
          </label>
          <input
            id="contact-name"
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jan Kowalski"
            className="min-h-[42px] w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-3.5 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E]"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="contact-email"
            className="text-xs font-semibold text-slate-800 dark:text-[#D1D7E2]"
          >
            {pl ? "Adres e-mail" : "Email address"}
          </label>
          <input
            id="contact-email"
            type="email"
            required
            maxLength={160}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="jan@firma.pl"
            className="min-h-[42px] w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-3.5 py-2 text-sm text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E]"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label
          htmlFor="contact-topic"
          className="text-xs font-semibold text-slate-800 dark:text-[#D1D7E2]"
        >
          {pl ? "Temat wiadomości" : "Topic"}
        </label>
        <select
          id="contact-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="min-h-[42px] w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-3.5 py-2 text-sm text-slate-900 dark:text-[#F4F5F7]"
        >
          {TOPICS.map((t) => (
            <option key={t.id} value={t.id}>
              {pl ? t.labelPl : t.labelEn}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="contact-message"
            className="text-xs font-semibold text-slate-800 dark:text-[#D1D7E2]"
          >
            {pl ? "Treść wiadomości" : "Message"}
          </label>
          <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-[#7E899B]">
            {message.length} / 3000
          </span>
        </div>
        <textarea
          id="contact-message"
          required
          minLength={15}
          maxLength={3000}
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            pl
              ? "Opisz krótko sprawę (nie wpisuj wrażliwych danych osobowych ani numerów PESEL)."
              : "Briefly describe your request (do not include sensitive personal data)."
          }
          className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-3.5 py-2.5 text-sm text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#6F7B8E]"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3 text-xs font-medium text-rose-800 dark:text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-3 text-xs font-medium text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E5BC74] dark:to-[#C8882F] px-6 py-2.5 text-xs font-bold text-white dark:text-[#0B0E14] transition-colors hover:bg-slate-800 dark:hover:brightness-105 disabled:opacity-50 cursor-pointer"
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Send className="h-4 w-4 text-amber-400 dark:text-[#0B0E14]" />
        )}
        <span>
          {busy
            ? pl
              ? "Wysyłanie..."
              : "Sending..."
            : pl
              ? "Wyślij wiadomość"
              : "Send message"}
        </span>
      </button>

      <p className="text-[11px] leading-relaxed text-slate-500">
        {pl ? (
          <>
            Dane z formularza (imię/firma, e-mail, treść wiadomości) przetwarzamy wyłącznie w celu
            udzielenia odpowiedzi oraz obsługi zgłoszeń RODO/DSA (art. 6 ust. 1 lit. b i f RODO).
            Szczegóły w{" "}
            <Link
              href="/polityka-prywatnosci"
              className="font-semibold text-slate-800 underline underline-offset-2 hover:text-amber-700"
            >
              Polityce Prywatności
            </Link>
            .
          </>
        ) : (
          <>
            We process form details (name, email, message) solely to answer your inquiry and handle
            GDPR/DSA requests (Art. 6(1)(b)/(f) GDPR). See our{" "}
            <Link
              href="/en/privacy"
              className="font-semibold text-slate-800 underline underline-offset-2 hover:text-amber-700"
            >
              Privacy Policy
            </Link>
            .
          </>
        )}
      </p>
    </form>
  );
}
