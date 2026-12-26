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
  lang?: "pl" | "en";
}

function getDocUiMeta(docType: DocumentReplyDocType, pl: boolean): {
  genitive: string;
  dueLabel: string;
  buyerLabel: string;
  itemsLabel: string;
  placeholder: string;
  hints: string[];
} {
  if (!pl) {
    switch (docType) {
      case "offer":
        return {
          genitive: "quote",
          dueLabel: "Valid until",
          buyerLabel: "Client",
          itemsLabel: "Items",
          placeholder:
            'e.g. "Hi, does this quote include installation and can you finish by month end?" (leave empty to draft a quote cover message)',
          hints: [
            "Highlight quote validity and ask for confirmation",
            "Suggest a quick call to walk through details",
            "Politely explain what is included in the price",
          ],
        };
      case "cmr":
        return {
          genitive: "CMR consignment note",
          dueLabel: "Route / Date",
          buyerLabel: "Consignee",
          itemsLabel: "Cargo lines",
          placeholder:
            'e.g. "Please confirm truck plate and unloading window" (leave empty to send CMR summary)',
          hints: [
            "Ask to confirm CMR details and loading window",
            "Request signed CMR scan right after unloading",
            "Share carrier details and estimated arrival",
          ],
        };
      case "protocol":
        return {
          genitive: "handover protocol",
          dueLabel: "Warranty",
          buyerLabel: "Client",
          itemsLabel: "Checklist",
          placeholder:
            'e.g. "Can we confirm final acceptance and warranty period?" (leave empty to send protocol)',
          hints: [
            "Ask to review and sign the handover protocol",
            "Confirm warranty period and next invoicing step",
            "Summarize completed scope and checklist status",
          ],
        };
      case "car_contract":
        return {
          genitive: "vehicle contract",
          dueLabel: "Handover",
          buyerLabel: "Buyer",
          itemsLabel: "Details",
          placeholder:
            'e.g. "Please send the draft agreement before we meet" (leave empty to send contract draft)',
          hints: [
            "Ask to review vehicle details before meeting",
            "Confirm meeting time, keys, and payment method",
            "Remind about 2 signed copies and registration",
          ],
        };
      case "legal_doc":
        return {
          genitive: "A4 document",
          dueLabel: "Date",
          buyerLabel: "Recipient",
          itemsLabel: "Key fields",
          placeholder:
            'e.g. "Could you confirm the key terms before signing?" (leave empty to draft a cover note)',
          hints: [
            "Ask for confirmation of document details before signing",
            "Request a signed scan or meeting to sign",
            "Keep the message polite, concise, and clear",
          ],
        };
      case "invoice":
      default:
        return {
          genitive: "invoice",
          dueLabel: "Due date",
          buyerLabel: "Client",
          itemsLabel: "Items",
          placeholder:
            'e.g. "Please send the invoice and confirm if 14-day payment is fine" (leave empty to draft a cover message)',
          hints: [
            "Ask to confirm receipt and timely payment",
            "Clarify line items and payment due date",
            "Offer a 7-day payment extension if needed",
          ],
        };
    }
  }

  switch (docType) {
    case "offer":
      return {
        genitive: "oferty",
        dueLabel: "Ważność",
        buyerLabel: "Klient",
        itemsLabel: "Pozycje",
        placeholder:
          "Np. „Dzień dobry, czy cena obejmuje montaż i czy mogą Państwo zrobić to do końca miesiąca?” (zostaw puste, aby wysłać ofertę z podsumowaniem)",
        hints: [
          "Podkreśl termin ważności i poproś o akceptację",
          "Zaproponuj krótką rozmowę telefoniczną o szczegółach",
          "Wyjaśnij spokojnie, co wchodzi w cenę i dlaczego warto",
        ],
      };
    case "cmr":
      return {
        genitive: "listu CMR",
        dueLabel: "Załadunek / trasa",
        buyerLabel: "Odbiorca",
        itemsLabel: "Ładunki",
        placeholder:
          "Np. „Proszę o przesłanie gotowego CMR przed załadunkiem i potwierdzenie wagi brutto” (zostaw puste, aby wysłać list CMR z podsumowaniem)",
        hints: [
          "Poproś o sprawdzenie pól CMR przed załadunkiem",
          "Poproś o odesłanie podpisanego skanu CMR po rozładunku",
          "Potwierdź wagę ładunku, liczbę palet i trasę dostawy",
        ],
      };
    case "protocol":
      return {
        genitive: "protokołu odbioru",
        dueLabel: "Gwarancja",
        buyerLabel: "Zamawiający",
        itemsLabel: "Punkty",
        placeholder:
          "Np. „Czy możemy podpisać protokół dziś i zamknąć rozliczenie etapu?” (zostaw puste, aby wysłać protokół do podpisu)",
        hints: [
          "Poproś o sprawdzenie protokołu i odesłanie podpisanego skanu",
          "Potwierdź okres gwarancji i rozliczenie końcowe po odbiorze",
          "Uprzejmie podsumuj zakończony zakres robót bez usterek",
        ],
      };
    case "car_contract":
      return {
        genitive: "umowy sprzedaży auta",
        dueLabel: "Przekazanie",
        buyerLabel: "Kupujący",
        itemsLabel: "Parametry",
        placeholder:
          "Np. „Czy może Pan podesłać projekt umowy wcześniej do sprawdzenia danych auta?” (zostaw puste, aby wysłać projekt umowy)",
        hints: [
          "Poproś o sprawdzenie danych pojazdu przed spotkaniem",
          "Potwierdź termin spotkania, formę płatności i liczbę kluczyków",
          "Przypomnij o 2 egzemplarzach do podpisu oraz polisie OC",
        ],
      };
    case "legal_doc":
      return {
        genitive: "dokumentu A4",
        dueLabel: "Termin / data",
        buyerLabel: "Druga strona",
        itemsLabel: "Szczegóły",
        placeholder:
          "Np. „Proszę o przesłanie gotowego pisma lub umowy w PDF do przejrzenia przed podpisaniem” (zostaw puste, aby wysłać dokument z podsumowaniem)",
        hints: [
          "Poproś o weryfikację danych i potwierdzenie przed podpisaniem",
          "Poproś o odesłanie podpisanego skanu lub ustalenie terminu podpisu",
          "Podsumuj zwięźle najważniejsze ustalenia z dokumentu",
        ],
      };
    case "invoice":
    default:
      return {
        genitive: "faktury",
        dueLabel: "Termin",
        buyerLabel: "Klient",
        itemsLabel: "Pozycje",
        placeholder:
          "Np. „Dzień dobry, proszę o fakturę na firmę i informację, czy możemy zapłacić w terminie 14 dni” (zostaw puste, aby wysłać fakturę z podsumowaniem)",
        hints: [
          "Poproś o potwierdzenie odbioru dokumentu i płatność w terminie",
          "Wyjaśnij uprzejmie pozycje rozliczenia i termin przelewu",
          "Zaproponuj możliwość rozłożenia lub wydłużenia terminu o 7 dni",
        ],
      };
  }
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
  lang = "pl",
}: DocumentAiReplyAssistantProps) {
  const pl = lang === "pl";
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

  const uiMeta = useMemo(() => getDocUiMeta(docType, pl), [docType, pl]);
  const quickHints = uiMeta.hints;

  const channelOptions = useMemo<
    Array<{ id: DocumentReplyChannel; label: string; desc: string }>
  >(
    () =>
      pl
        ? CHANNEL_OPTIONS
        : [
            {
              id: "email_long",
              label: "Full E-mail",
              desc: "Complete email with subject and summary",
            },
            {
              id: "whatsapp_short",
              label: "WhatsApp / SMS",
              desc: "Short, natural phone-ready message",
            },
            {
              id: "email_followup",
              label: "Follow-up",
              desc: "Polite reminder for reply or payment",
            },
          ],
    [pl]
  );

  const toneOptions = useMemo<Array<{ id: DocumentReplyTone; label: string }>>(
    () =>
      pl
        ? TONE_OPTIONS
        : [
            { id: "formal", label: "Professional B2B" },
            { id: "friendly", label: "Friendly" },
            { id: "direct", label: "Short & Direct" },
          ],
    [pl]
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
          lang,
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
        setError(
          json.error ||
            (pl
              ? "Nie udało się wygenerować wiadomości. Spróbuj ponownie."
              : "Could not generate message. Please try again.")
        );
        return;
      }
      setGeneratedSubject(json.subject || "");
      setGeneratedReply(json.reply);
      setReplySource(json.source || "ai");
    } catch {
      setError(
        pl
          ? "Błąd połączenia z serwerem AI. Sprawdź sieć i kliknij ponownie."
          : "AI server connection error. Check your network and try again."
      );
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

  return (
    <section
      id="asystent-odpowiedzi-ai"
      aria-label={
        pl
          ? `Mini Asystent AI odpowiedzi do ${uiMeta.genitive}`
          : `Mini AI Reply Assistant for ${uiMeta.genitive}`
      }
      className="no-print mt-8 overflow-hidden rounded-3xl border border-[#20252B]/14 bg-white shadow-[0_22px_54px_-30px_rgba(32,37,43,0.28)]"
    >
      {/* Premium CalcuPDF Executive Charcoal Header + Signature Fox Avatar */}
      <div className="relative bg-[#20252B] px-5 py-5 text-white sm:px-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E98636] via-[#F5D6B8] to-[#1F4E4A]"
        />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-2xl border border-[#E98636]/50 bg-gradient-to-b from-[#FDFBF7] to-[#F3ECE0] shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-2xl bg-[radial-gradient(circle_at_50%_40%,rgba(233,134,54,0.18),transparent_70%)]"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/fox-scenes/fox-scene-phone.jpg"
                alt={pl ? "Lisek Korespondencji AI" : "AI Correspondence Fox"}
                width={256}
                height={256}
                decoding="async"
                className="relative h-full w-full scale-105 object-cover object-top mix-blend-multiply animate-fox-scene-float"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                  {pl ? (
                    <>
                      Asystent AI Odpowiedzi -{" "}
                      <span className="whitespace-nowrap">E-mail</span> i WhatsApp
                    </>
                  ) : (
                    <>
                      AI Reply Assistant - <span className="whitespace-nowrap">E-mail</span> &amp;
                      WhatsApp
                    </>
                  )}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E98636]/18 px-2.5 py-0.5 text-[11px] font-bold text-[#F5D6B8] ring-1 ring-[#E98636]/45">
                  <Sparkles className="h-3 w-3 text-[#E98636]" aria-hidden="true" />
                  {pl
                    ? `Widzi dane Twojego dokumentu (${uiMeta.genitive}) na żywo`
                    : `Sees your live ${uiMeta.genitive} details`}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#C6CDD6] sm:text-sm">
                {pl
                  ? "Napisz jednym kliknięciem profesjonalnego maila lub szybką wiadomość na WhatsApp z dokładnymi danymi dokumentu. Możesz też wkleić wiadomość od klienta, a AI przygotuje gotową odpowiedź."
                  : "Draft a complete email or quick WhatsApp message in one click using exact document details. Optionally paste a client message and AI will write a tailored reply."}
              </p>
            </div>
          </div>
        </div>

        {/* Live Context Preview Strip */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/12 pt-3.5 text-[11px]">
          <span className="font-bold uppercase tracking-wider text-[#F5D6B8]">
            {pl ? "Dane w pamięci AI:" : "Live AI context:"}
          </span>
          <span className="rounded-lg bg-white/10 px-2.5 py-1 font-semibold text-white">
            {documentContext.docTitle} · {documentContext.docNumber || "-"}
          </span>
          {documentContext.buyerName && (
            <span className="max-w-[220px] truncate rounded-lg bg-white/10 px-2.5 py-1 font-semibold text-white">
              {uiMeta.buyerLabel}: {documentContext.buyerName}
            </span>
          )}
          {documentContext.totalGrossLabel && (
            <span className="rounded-lg bg-[#E98636]/25 px-2.5 py-1 font-extrabold text-[#FDE6CE] tabular-nums">
              {pl ? "Wartość" : "Amount"}: {documentContext.totalGrossLabel}
            </span>
          )}
          <span className="rounded-lg bg-white/10 px-2.5 py-1 font-semibold text-slate-100 tabular-nums">
            {uiMeta.itemsLabel}: {documentContext.items.length}
          </span>
          {documentContext.dueDateOrValidity && (
            <span className="rounded-lg bg-white/10 px-2.5 py-1 font-semibold text-slate-100">
              {uiMeta.dueLabel}: {documentContext.dueDateOrValidity}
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
              {pl ? "1. Wybierz format wiadomości" : "1. Choose message format"}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {channelOptions.map((opt) => {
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
              {pl ? "2. Styl odpowiedzi" : "2. Reply tone"}
            </div>
            <div className="flex flex-wrap gap-2">
              {toneOptions.map((opt) => {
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
              <span>
                {pl
                  ? "3. Wklej wiadomość od klienta (opcjonalnie)"
                  : "3. Paste client message (optional)"}
              </span>
              {clientMessage.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setClientMessage("")}
                  className="text-[11px] font-semibold text-[#A94D0E] hover:underline cursor-pointer"
                >
                  {pl ? "Wyczyść" : "Clear"}
                </button>
              )}
            </label>
            <textarea
              id={`ai-client-msg-${docType}`}
              rows={3}
              maxLength={1500}
              value={clientMessage}
              onChange={(e) => setClientMessage(e.target.value)}
              placeholder={uiMeta.placeholder}
              className="w-full rounded-2xl border border-[#20252B]/15 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#20252B] placeholder:text-[#7A828E] focus:border-[#E98636] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={`ai-extra-hint-${docType}`}
              className="mb-1.5 block text-xs font-extrabold text-[#20252B]"
            >
              {pl
                ? "Dodatkowa wskazówka dla AI (opcjonalnie)"
                : "Extra instruction for AI (optional)"}
            </label>
            <input
              id={`ai-extra-hint-${docType}`}
              type="text"
              maxLength={300}
              value={extraInstruction}
              onChange={(e) => setExtraInstruction(e.target.value)}
              placeholder={
                pl
                  ? "Np. poproś o potwierdzenie danych lub zaproponuj szybki termin rozmowy"
                  : "e.g. ask to confirm details or suggest a quick phone call"
              }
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
                <span>
                  {pl
                    ? `Piszę wiadomość na podstawie ${uiMeta.genitive}...`
                    : `Drafting message for your ${uiMeta.genitive}...`}
                </span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {pl
                    ? `Wygeneruj ${channel === "whatsapp_short" ? "wiadomość na WhatsApp" : "gotowego e-maila"} z AI`
                    : `Generate ${channel === "whatsapp_short" ? "WhatsApp message" : "ready email"} with AI`}
                </span>
              </>
            )}
          </button>

          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[#5A626C]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
            <span>
              {pl
                ? "Do AI wysyłane są wyłącznie podstawowe dane widoczne w pasku wyżej (bez numeru konta bankowego, dowodu i PESEL) - dopiero po kliknięciu przycisku Wygeneruj."
                : "Only the basic summary shown in the bar above (never bank account, ID card, or PESEL) is sent to AI - and only when you click Generate."}
            </span>
          </p>
        </div>

        {/* Right: Editable Output + 1-Click Copy / Email / WhatsApp */}
        <div className="flex flex-col rounded-2xl border border-[#20252B]/12 bg-white p-4 sm:p-5 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#20252B]">
                {pl ? "Gotowa wiadomość do wysłania" : "Ready-to-send message"}
              </span>
              {replySource === "ai" && (
                <span className="rounded-full bg-[#DCE8E6] px-2 py-0.5 text-[10.5px] font-bold text-[#1F4E4A]">
                  {pl ? "Wygenerowano przez AI" : "Generated by AI"}
                </span>
              )}
              {replySource === "fallback" && (
                <span className="rounded-full bg-[#FDF1E5] px-2 py-0.5 text-[10.5px] font-bold text-[#A94D0E]">
                  {pl ? "Szablon natychmiastowy" : "Instant template"}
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
                <span>{pl ? "Inna wersja" : "Regenerate"}</span>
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
            <div className="flex flex-1 flex-col justify-between rounded-2xl border border-[#20252B]/10 bg-gradient-to-b from-[#FAF8F4] to-[#F4EFE7] p-4 sm:p-5">
              {/* Realistic Live Mockup Preview (Email or WhatsApp depending on active channel) */}
              {channel === "whatsapp_short" ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-[#20252B]/10 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1F4E4A] text-white">
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-extrabold text-[#20252B]">
                          {documentContext.buyerName || (pl ? "Klient (WhatsApp / SMS)" : "Client (WhatsApp / SMS)")}
                        </p>
                        <p className="text-[10px] font-semibold text-[#1F4E4A]">
                          {pl ? "Podgląd krótkiej wiadomości" : "Quick message preview"}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#626C7A] border border-[#20252B]/10">
                      WhatsApp
                    </span>
                  </div>
                  <div className="ml-auto max-w-[90%] rounded-2xl rounded-tr-sm border border-[#1F4E4A]/20 bg-[#DCE8E6]/75 p-3.5 text-xs leading-relaxed text-[#20252B] shadow-sm">
                    <p className="font-semibold">
                      {pl
                        ? `Dzień dobry! Przesyłam ${documentContext.docTitle.toLowerCase()} nr ${documentContext.docNumber || "-"}`
                        : `Hi! Sending ${documentContext.docTitle} #${documentContext.docNumber || "-"}`}
                      {documentContext.totalGrossLabel ? ` (${documentContext.totalGrossLabel})` : ""}...
                    </p>
                    <div className="mt-2 space-y-1.5 opacity-45">
                      <div className="h-2 w-4/5 rounded bg-[#1F4E4A]/30" />
                      <div className="h-2 w-3/5 rounded bg-[#1F4E4A]/25" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-[#20252B]/10 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between border-b border-[#20252B]/8 pb-2.5 text-[11px]">
                    <div className="min-w-0">
                      <p className="truncate font-extrabold text-[#20252B]">
                        {pl ? "Temat: " : "Subject: "}
                        {documentContext.docTitle} {documentContext.docNumber || ""}
                        {documentContext.totalGrossLabel ? ` (${documentContext.totalGrossLabel})` : ""}
                      </p>
                      <p className="mt-0.5 truncate text-[#626C7A]">
                        {pl ? "Do: " : "To: "}
                        {recipientEmail || documentContext.buyerName || (pl ? "Adres e-mail klienta" : "Client email")}
                      </p>
                    </div>
                    <Mail className="h-4 w-4 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                  </div>
                  <div className="space-y-2 text-xs leading-relaxed text-[#4E5866]">
                    <p>
                      {pl ? "Dzień dobry," : "Hello,"}
                    </p>
                    <p>
                      {pl
                        ? `W załączeniu przesyłam ${documentContext.docTitle.toLowerCase()} nr ${documentContext.docNumber || "-"}`
                        : `Please find attached ${documentContext.docTitle} #${documentContext.docNumber || "-"}`}
                      {documentContext.totalGrossLabel
                        ? pl
                          ? ` na kwotę ${documentContext.totalGrossLabel}`
                          : ` for ${documentContext.totalGrossLabel}`
                        : ""}
                      ...
                    </p>
                    <div className="space-y-1.5 pt-1 opacity-55">
                      <div className="h-2 w-full rounded bg-[#20252B]/12" />
                      <div className="h-2 w-5/6 rounded bg-[#20252B]/10" />
                      <div className="h-2 w-2/3 rounded bg-[#20252B]/10" />
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#E98636]/25 bg-white/85 px-3.5 py-2.5">
                <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-[#FAF8F4]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/assets/fox-logo-3d.jpg"
                    alt=""
                    width={64}
                    height={64}
                    className="h-full w-full object-contain mix-blend-multiply scale-105"
                  />
                </div>
                <p className="text-[11.5px] leading-snug text-[#4E5866]">
                  {pl
                    ? "Kliknij pomarańczowy przycisk po lewej, aby w 3 sekundy zamienić ten podgląd w gotową, dopracowaną wiadomość z Twoimi kwotami."
                    : "Click the orange button on the left to turn this live preview into a polished message with your exact numbers in 3 seconds."}
                </p>
              </div>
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
                      {pl ? "Temat wiadomości (możesz edytować)" : "Email subject (editable)"}
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleCopy("subject")}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1F4E4A] hover:underline cursor-pointer"
                    >
                      {copiedKey === "subject" ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          {pl ? "Skopiowano temat" : "Subject copied"}
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          {pl ? "Kopiuj temat" : "Copy subject"}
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
                  {pl
                    ? "Treść wiadomości (możesz dowolnie poprawić przed wysłaniem)"
                    : "Message body (edit freely before sending)"}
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
                      <span>{pl ? "Skopiowano!" : "Copied!"}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                      <span>{pl ? "Kopiuj treść" : "Copy message"}</span>
                    </>
                  )}
                </button>

                <a
                  href={mailtoHref}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3.5 py-2 text-xs font-extrabold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-white"
                >
                  <Mail className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                  <span>{pl ? "Otwórz e-mail" : "Open email"}</span>
                </a>

                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1F4E4A] px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#173D3A]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#F5D6B8]" aria-hidden="true" />
                  <span>{pl ? "Wyślij WhatsApp" : "Send WhatsApp"}</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
