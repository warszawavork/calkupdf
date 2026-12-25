"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import type {
  DocumentReplyChannel,
  DocumentReplyContext,
  DocumentReplyDocType,
  DocumentReplyTone,
} from "@/lib/documentAiReplyHandler";

export interface DocumentAiReplyAssistantProps {
  docType: DocumentReplyDocType;
  documentContext: DocumentReplyContext;
  recipientEmail?: string;
  recipientPhone?: string;
}

const CHANNEL_OPTIONS: Array<{
  id: DocumentReplyChannel;
  label: string;
  desc: string;
}> = [
  {
    id: "email_long",
    label: "Długi e-mail",
    desc: "Pełna wiadomość z tematem i podsumowaniem",
  },
  {
    id: "whatsapp_short",
    label: "WhatsApp / SMS",
    desc: "Krótka, naturalna wiadomość na telefon",
  },
  {
    id: "email_followup",
    label: "Przypomnienie",
    desc: "Uprzejmy follow-up o decyzję lub płatność",
  },
];

const TONE_OPTIONS: Array<{ id: DocumentReplyTone; label: string }> = [
  { id: "formal", label: "Profesjonalny B2B" },
  { id: "friendly", label: "Przyjazny" },
  { id: "direct", label: "Krótki i konkretny" },
];

function sanitizeWhatsAppPhone(phone?: string): string {
  if (!phone) return "";
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length === 9) return `48${digits}`;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return "";
}

export function DocumentAiReplyAssistant({
  docType,
  documentContext,
  recipientEmail,
  recipientPhone,
}: DocumentAiReplyAssistantProps) {
  const [channel, setChannel] = useState<DocumentReplyChannel>("email_long");
  const [tone, setTone] = useState<DocumentReplyTone>("formal");
  const [clientMessage, setClientMessage] = useState("");
  const [extraInstruction, setExtraInstruction] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedSubject, setGeneratedSubject] = useState("");
  const [generatedReply, setGeneratedReply] = useState("");
  const [replySource, setReplySource] = useState<"ai" | "fallback" | null>(null);
  const [copiedKey, setCopiedKey] = useState<"all" | "subject" | null>(null);

  const quickHints = useMemo(
    () =>
      docType === "offer"
        ? [
            "Podkreśl termin ważności i poproś o akceptację",
            "Zaproponuj krótką rozmowę telefoniczną o szczegółach",
            "Wyjaśnij spokojnie, co wchodzi w cenę i dlaczego warto",
          ]
        : [
            "Poproś o potwierdzenie odbioru dokumentu i płatność w terminie",
            "Wyjaśnij uprzejmie pozycje rozliczenia i termin przelewu",
            "Zaproponuj możliwość rozłożenia lub wydłużenia terminu o 7 dni",
          ],
    [docType]
  );

  const handleGenerate = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/document-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType,
          channel,
          tone,
          lang: "pl",
          documentContext,
          clientMessage,
          extraInstruction,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        subject?: string;
        reply?: string;
        source?: "ai" | "fallback";
        error?: string;
      };
      if (!res.ok || !json.ok || !json.reply) {
        setError(json.error || "Nie udało się wygenerować wiadomości. Spróbuj ponownie.");
        return;
      }
      setGeneratedSubject(json.subject || "");
      setGeneratedReply(json.reply);
      setReplySource(json.source || "ai");
    } catch {
      setError("Błąd połączenia z serwerem AI. Sprawdź sieć i kliknij ponownie.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (kind: "all" | "subject") => {
    const textToCopy =
      kind === "subject"
        ? generatedSubject
        : generatedSubject && channel !== "whatsapp_short"
          ? `Temat: ${generatedSubject}\n\n${generatedReply}`
          : generatedReply;
    if (!textToCopy.trim()) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      /* ignore clipboard errors */
    }
  };

  const mailtoHref = useMemo(() => {
    if (!generatedReply.trim()) return "#";
    const to = (recipientEmail || "").trim();
    const subj = encodeURIComponent(generatedSubject || `${documentContext.docTitle} ${documentContext.docNumber}`);
    const body = encodeURIComponent(generatedReply);
    return `mailto:${encodeURIComponent(to)}?subject=${subj}&body=${body}`;
  }, [generatedReply, generatedSubject, recipientEmail, documentContext.docTitle, documentContext.docNumber]);

  const whatsappHref = useMemo(() => {
    if (!generatedReply.trim()) return "#";
    const cleanPhone = sanitizeWhatsAppPhone(recipientPhone);
    const fullText =
      generatedSubject && channel !== "whatsapp_short"
        ? `${generatedSubject}\n\n${generatedReply}`
        : generatedReply;
    const encoded = encodeURIComponent(fullText);
    return cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
  }, [generatedReply, generatedSubject, recipientPhone, channel]);

  const docLabelPl = docType === "offer" ? "oferty" : "faktury";

  return (
    <section
      id="asystent-odpowiedzi-ai"
      aria-label={`Mini Asystent AI odpowiedzi do ${docLabelPl}`}
      className="no-print mt-8 overflow-hidden rounded-3xl border-2 border-[#E98636]/45 bg-white shadow-[0_18px_42px_-26px_rgba(32,37,43,0.28)]"
    >
      {/* Prominent Executive Dark Header */}
      <div className="bg-gradient-to-r from-[#20252B] via-[#252C34] to-[#1F4E4A] px-5 py-5 text-white sm:px-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E98636] text-[#20252B] shadow-md">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                  Asystent AI Odpowiedzi - E-mail i WhatsApp
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E98636]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#F5D6B8] ring-1 ring-[#E98636]/45">
                  Widzi dane Twojej {docLabelPl} na żywo
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-200 sm:text-sm">
                Napisz jednym kliknięciem profesjonalnego maila lub szybką wiadomość na WhatsApp
                z dokładną kwotą, numerem i pozycjami. Możesz też wkleić wiadomość od klienta, a AI
                przygotuje gotową odpowiedź.
              </p>
            </div>
          </div>
        </div>

        {/* Live Context Preview Strip */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/12 pt-3.5 text-[11px]">
          <span className="font-bold uppercase tracking-wider text-[#F5D6B8]">
            Dane w pamięci AI:
          </span>
          <span className="rounded-lg bg-white/10 px-2.5 py-1 font-semibold text-white">
            {documentContext.docTitle} · {documentContext.docNumber || "-"}
          </span>
          {documentContext.buyerName && (
            <span className="max-w-[220px] truncate rounded-lg bg-white/10 px-2.5 py-1 font-semibold text-white">
              Klient: {documentContext.buyerName}
            </span>
          )}
          {documentContext.totalGrossLabel && (
            <span className="rounded-lg bg-[#E98636]/25 px-2.5 py-1 font-extrabold text-[#FDE6CE] tabular-nums">
              Kwota: {documentContext.totalGrossLabel}
            </span>
          )}
          <span className="rounded-lg bg-white/10 px-2.5 py-1 font-semibold text-slate-100 tabular-nums">
            Pozycje: {documentContext.items.length}
          </span>
          {documentContext.dueDateOrValidity && (
            <span className="rounded-lg bg-white/10 px-2.5 py-1 font-semibold text-slate-100">
              {docType === "offer" ? "Ważność" : "Termin"}: {documentContext.dueDateOrValidity}
            </span>
          )}
        </div>
      </div>

      {/* Main 2-Column Interactive Workspace */}
      <div className="grid grid-cols-1 gap-6 bg-[#FAF8F4] p-5 sm:p-7 lg:grid-cols-12">
        {/* Left: Settings & Optional Client Message */}
        <div className="space-y-4 lg:col-span-6">
          <div>
            <div className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#4E5866]">
              1. Wybierz format wiadomości
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {CHANNEL_OPTIONS.map((opt) => {
                const active = channel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setChannel(opt.id)}
                    className={`flex flex-col items-start rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#20252B] bg-[#20252B] text-white shadow-sm"
                        : "border-[#20252B]/14 bg-white text-[#20252B] hover:border-[#E98636]"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-extrabold">
                      {opt.id === "whatsapp_short" ? (
                        <MessageCircle
                          className={`h-3.5 w-3.5 ${active ? "text-[#E98636]" : "text-[#1F4E4A]"}`}
                          aria-hidden="true"
                        />
                      ) : (
                        <Mail
                          className={`h-3.5 w-3.5 ${active ? "text-[#E98636]" : "text-[#A94D0E]"}`}
                          aria-hidden="true"
                        />
                      )}
                      {opt.label}
                    </span>
                    <span
                      className={`mt-1 text-[11px] leading-snug ${
                        active ? "text-slate-200" : "text-[#5A626C]"
                      }`}
                    >
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#4E5866]">
              2. Styl odpowiedzi
            </div>
            <div className="flex flex-wrap gap-2">
              {TONE_OPTIONS.map((opt) => {
                const active = tone === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTone(opt.id)}
                    className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "border-[#1F4E4A] bg-[#1F4E4A] text-white"
                        : "border-[#20252B]/14 bg-white text-[#20252B] hover:border-[#1F4E4A]/50"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor={`ai-client-msg-${docType}`}
              className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-[#20252B]"
            >
              <span>3. Wklej wiadomość od klienta (opcjonalnie)</span>
              {clientMessage.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setClientMessage("")}
                  className="text-[11px] font-semibold text-[#A94D0E] hover:underline cursor-pointer"
                >
                  Wyczyść
                </button>
              )}
            </label>
            <textarea
              id={`ai-client-msg-${docType}`}
              rows={3}
              maxLength={1500}
              value={clientMessage}
              onChange={(e) => setClientMessage(e.target.value)}
              placeholder={
                docType === "offer"
                  ? "Np. „Dzień dobry, czy cena obejmuje montaż i czy mogą Państwo zrobić to do końca miesiąca?” (zostaw puste, aby wysłać ofertę z podsumowaniem)"
                  : "Np. „Dzień dobry, proszę o fakturę na firmę i informację, czy możemy zapłacić w terminie 14 dni” (zostaw puste, aby wysłać fakturę z podsumowaniem)"
              }
              className="w-full rounded-2xl border border-[#20252B]/15 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#20252B] placeholder:text-[#7A828E] focus:border-[#E98636] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={`ai-extra-hint-${docType}`}
              className="mb-1.5 block text-xs font-extrabold text-[#20252B]"
            >
              Dodatkowa wskazówka dla AI (opcjonalnie)
            </label>
            <input
              id={`ai-extra-hint-${docType}`}
              type="text"
              maxLength={300}
              value={extraInstruction}
              onChange={(e) => setExtraInstruction(e.target.value)}
              placeholder="Np. zaproponuj 5% rabatu przy szybkiej decyzji lub poproś o potwierdzenie danych"
              className="w-full rounded-xl border border-[#20252B]/15 bg-white px-3.5 py-2.5 text-xs text-[#20252B] placeholder:text-[#7A828E] focus:border-[#E98636] focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {quickHints.map((hint) => (
                <button
                  key={hint}
                  type="button"
                  onClick={() => setExtraInstruction(hint)}
                  className="rounded-lg border border-[#DCE8E6] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1F4E4A] transition-colors hover:border-[#1F4E4A] hover:bg-[#DCE8E6]/40 cursor-pointer"
                >
                  + {hint}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={loading}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#E98636] px-5 py-3 text-sm font-extrabold text-[#20252B] shadow-md transition-all hover:bg-[#DC7524] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Piszę wiadomość na podstawie Twojej {docLabelPl}...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  Wygeneruj {channel === "whatsapp_short" ? "wiadomość na WhatsApp" : "gotowego e-maila"} z AI
                </span>
              </>
            )}
          </button>

          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[#5A626C]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
            <span>
              Do AI wysyłane są wyłącznie podstawowe dane widoczne w pasku wyżej (bez numeru konta
              bankowego i PESEL) - dopiero po kliknięciu przycisku Wygeneruj.
            </span>
          </p>
        </div>

        {/* Right: Editable Output + 1-Click Copy / Email / WhatsApp */}
        <div className="flex flex-col rounded-2xl border border-[#20252B]/12 bg-white p-4 sm:p-5 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#20252B]">
                Gotowa wiadomość do wysłania
              </span>
              {replySource === "ai" && (
                <span className="rounded-full bg-[#DCE8E6] px-2 py-0.5 text-[10.5px] font-bold text-[#1F4E4A]">
                  Wygenerowano przez AI
                </span>
              )}
              {replySource === "fallback" && (
                <span className="rounded-full bg-[#FDF1E5] px-2 py-0.5 text-[10.5px] font-bold text-[#A94D0E]">
                  Szablon natychmiastowy
                </span>
              )}
            </div>
            {generatedReply && (
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={loading}
                className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
                <span>Inna wersja</span>
              </button>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
            >
              {error}
            </div>
          )}

          {!generatedReply ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#20252B]/15 bg-[#FAF8F4]/70 px-5 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-extrabold text-[#20252B]">
                Gotowy do napisania wiadomości w 3 sekundy
              </p>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#5A626C]">
                Wybierz po lewej format (długi e-mail, WhatsApp albo przypomnienie), opcjonalnie
                wklej pytanie od klienta i kliknij pomarańczowy przycisk.
              </p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-3">
              {channel !== "whatsapp_short" && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor={`ai-subject-out-${docType}`}
                      className="text-[11px] font-bold text-[#5A626C]"
                    >
                      Temat wiadomości (możesz edytować)
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleCopy("subject")}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1F4E4A] hover:underline cursor-pointer"
                    >
                      {copiedKey === "subject" ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Skopiowano temat
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          Kopiuj temat
                        </>
                      )}
                    </button>
                  </div>
                  <input
                    id={`ai-subject-out-${docType}`}
                    type="text"
                    value={generatedSubject}
                    onChange={(e) => setGeneratedSubject(e.target.value)}
                    className="w-full rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div className="flex flex-1 flex-col">
                <label
                  htmlFor={`ai-body-out-${docType}`}
                  className="mb-1 text-[11px] font-bold text-[#5A626C]"
                >
                  Treść wiadomości (możesz dowolnie poprawić przed wysłaniem)
                </label>
                <textarea
                  id={`ai-body-out-${docType}`}
                  rows={10}
                  value={generatedReply}
                  onChange={(e) => setGeneratedReply(e.target.value)}
                  className="flex-1 w-full rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] p-3.5 text-xs leading-relaxed text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => void handleCopy("all")}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#313840] cursor-pointer"
                >
                  {copiedKey === "all" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                      <span>Skopiowano!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                      <span>Kopiuj treść</span>
                    </>
                  )}
                </button>

                <a
                  href={mailtoHref}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3.5 py-2 text-xs font-extrabold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-white"
                >
                  <Mail className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                  <span>Otwórz e-mail</span>
                </a>

                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1F4E4A] px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#173D3A]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#F5D6B8]" aria-hidden="true" />
                  <span>Wyślij WhatsApp</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
