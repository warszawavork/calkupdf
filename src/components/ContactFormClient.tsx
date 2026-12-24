"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { Lang } from "@/lib/i18n";
import { useSiteLang } from "@/lib/useSiteLang";
import {
  type ContactFieldErrors,
  getLocalizedRouteSet,
  validateContactFormInput,
} from "@/lib/localeRouting";

const TOPICS = [
  { id: "editorial", labelPl: "Poprawka merytoryczna / Blog", labelEn: "Editorial correction / Blog" },
  { id: "bug", labelPl: "Zgłoszenie błędu technicznego", labelEn: "Technical bug report" },
  { id: "feature", labelPl: "Propozycja nowego wzoru / kalkulatora", labelEn: "New template / calculator idea" },
  { id: "partnership", labelPl: "Współpraca / media", labelEn: "Partnership / press" },
  { id: "privacy", labelPl: "Pytanie o prywatność (RODO)", labelEn: "Privacy / GDPR question" },
  { id: "other", labelPl: "Inny temat", labelEn: "Other topic" },
];

export function ContactFormClient({ initialLang = "pl" }: { initialLang?: Lang }) {
  const lang = useSiteLang(initialLang);
  const routes = getLocalizedRouteSet(lang);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("editorial");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ContactFieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const pl = lang === "pl";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setSuccess(null);

    const validation = validateContactFormInput({ name, email, message }, lang);
    if (!validation.isValid) {
      setFieldErrors(validation.fieldErrors);
      setError(
        pl
          ? "Sprawdź oznaczone pola formularza i uzupełnij brakujące dane."
          : "Please check the highlighted form fields before sending."
      );
      return;
    }

    setFieldErrors({});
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
              ? "Dziękujemy! Twoja wiadomość została wysłana do zespołu CalcuPDF."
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
      noValidate
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-5 sm:p-6 space-y-4"
    >
      <div>
        <h2 className="text-base font-extrabold text-[#20252B]">
          {pl ? "Formularz kontaktowy" : "Contact form"}
        </h2>
        <p className="mt-0.5 text-xs text-[#4E5866]">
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
            className="text-xs font-bold text-[#20252B]"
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
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "contact-name-error" : undefined}
            onChange={(e) => {
              setName(e.target.value);
              if (fieldErrors.name) {
                setFieldErrors((prev) => ({ ...prev, name: undefined }));
              }
            }}
            placeholder={pl ? "Jan Kowalski" : "Alex Morgan"}
            className={`min-h-[42px] w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-[#20252B] placeholder:text-[#7B8491] focus:outline-none focus:ring-2 ${
              fieldErrors.name
                ? "border-rose-500 focus:border-rose-600 focus:ring-rose-200"
                : "border-[#20252B]/14 focus:border-[#E98636] focus:ring-[#E98636]/20"
            }`}
          />
          {fieldErrors.name && (
            <p id="contact-name-error" className="text-[11px] font-semibold text-rose-700">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="contact-email"
            className="text-xs font-bold text-[#20252B]"
          >
            {pl ? "Adres e-mail" : "Email address"}
          </label>
          <input
            id="contact-email"
            type="email"
            required
            maxLength={160}
            value={email}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "contact-email-error" : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            placeholder={pl ? "jan@firma.pl" : "alex@company.com"}
            className={`min-h-[42px] w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-[#20252B] placeholder:text-[#7B8491] focus:outline-none focus:ring-2 ${
              fieldErrors.email
                ? "border-rose-500 focus:border-rose-600 focus:ring-rose-200"
                : "border-[#20252B]/14 focus:border-[#E98636] focus:ring-[#E98636]/20"
            }`}
          />
          {fieldErrors.email && (
            <p id="contact-email-error" className="text-[11px] font-semibold text-rose-700">
              {fieldErrors.email}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <label
          htmlFor="contact-topic"
          className="text-xs font-bold text-[#20252B]"
        >
          {pl ? "Temat wiadomości" : "Topic"}
        </label>
        <select
          id="contact-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="min-h-[42px] w-full rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2 text-sm font-medium text-[#20252B] focus:border-[#E98636] focus:outline-none focus:ring-2 focus:ring-[#E98636]/20 cursor-pointer"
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
            className="text-xs font-bold text-[#20252B]"
          >
            {pl ? "Treść wiadomości" : "Message"}
          </label>
          <span className="text-[11px] font-mono tabular-nums text-[#626C7A]">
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
          aria-invalid={Boolean(fieldErrors.message)}
          aria-describedby={fieldErrors.message ? "contact-message-error" : undefined}
          onChange={(e) => {
            setMessage(e.target.value);
            if (fieldErrors.message) {
              setFieldErrors((prev) => ({ ...prev, message: undefined }));
            }
          }}
          placeholder={
            pl
              ? "Opisz krótko sprawę (min. 15 znaków - nie wpisuj wrażliwych danych osobowych ani numerów PESEL)."
              : "Briefly describe your request (at least 15 characters - do not include sensitive personal data)."
          }
          className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#20252B] placeholder:text-[#7B8491] focus:outline-none focus:ring-2 ${
            fieldErrors.message
              ? "border-rose-500 focus:border-rose-600 focus:ring-rose-200"
              : "border-[#20252B]/14 focus:border-[#E98636] focus:ring-[#E98636]/20"
          }`}
        />
        {fieldErrors.message && (
          <p id="contact-message-error" className="text-[11px] font-semibold text-rose-700">
            {fieldErrors.message}
          </p>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-xl border border-[#1F4E4A]/25 bg-[#DCE8E6]/60 p-3 text-xs font-semibold text-[#1F4E4A]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#20252B] px-6 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#2E353E] disabled:opacity-50 cursor-pointer"
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Send className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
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

      <p className="text-[11px] leading-relaxed text-[#626C7A]">
        {pl ? (
          <>
            Dane z formularza (imię/firma, e-mail, treść wiadomości) przetwarzamy wyłącznie w celu
            udzielenia odpowiedzi oraz obsługi zgłoszeń RODO/DSA (art. 6 ust. 1 lit. b i f RODO).
            Szczegóły w{" "}
            <Link
              href={routes.privacy}
              className="font-bold text-[#20252B] underline underline-offset-2 hover:text-[#A94D0E]"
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
              href={routes.privacy}
              className="font-bold text-[#20252B] underline underline-offset-2 hover:text-[#A94D0E]"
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
