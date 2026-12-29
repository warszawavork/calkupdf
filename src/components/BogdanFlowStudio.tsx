"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  ArrowRight,
  Bot,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Database,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
  Workflow,
} from "lucide-react";
import { AssistantMarkdownMessage } from "@/components/AssistantMarkdownMessage";
import {
  buildPreferredEmailDispatchUrl,
  buildWhatsAppDispatchUrl,
  extractClientContactFromText,
  formatReplyForClientDispatch,
  MAIL_CLIENT_OPTIONS,
  PREFERRED_MAIL_CLIENT_STORAGE_KEY,
  type PreferredMailClient,
} from "@/lib/clientContactExtractor";
import {
  isKnowledgeItemVisibleForBot,
  type AssistantProfileRecord,
  type AssistantTeamBot,
} from "@/lib/assistantStudioTypes";

interface BogdanFlowStudioProps {
  user: User;
  profileRecord: AssistantProfileRecord;
  teamBots: AssistantTeamBot[];
  onOpenKnowledge: () => void;
}

type StepStatus = "idle" | "running" | "done" | "error";

export function BogdanFlowStudio({
  user,
  profileRecord,
  teamBots,
  onOpenKnowledge,
}: BogdanFlowStudioProps) {
  const [commandInput, setCommandInput] = useState("");
  const [commandFeedback, setCommandFeedback] = useState<string | null>(null);

  // Selected workflow nodes (toggled manually or by 1-sentence AI command)
  const [selectedBotId, setSelectedBotId] = useState<string>(teamBots[0]?.id ?? "bot_main");
  const [includeOfferPdfStep, setIncludeOfferPdfStep] = useState(true);
  const [includeWhatsAppStep, setIncludeWhatsAppStep] = useState(true);
  const [preferredMail, setPreferredMail] = useState<PreferredMailClient>("gmail");

  // Input message + local 0-AI-cost extracted contact
  const [incomingText, setIncomingText] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [mailSubject, setMailSubject] = useState(
    `Odpowiedź na zapytanie - ${profileRecord.profile.companyName || profileRecord.profile.name}`
  );

  // Execution state
  const [running, setRunning] = useState(false);
  const [stepStatuses, setStepStatuses] = useState<Record<number, StepStatus>>({
    1: "idle",
    2: "idle",
    3: "idle",
    4: "idle",
    5: "idle",
    6: "idle",
  });
  const [generatedReply, setGeneratedReply] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PREFERRED_MAIL_CLIENT_STORAGE_KEY) as PreferredMailClient | null;
      if (saved && MAIL_CLIENT_OPTIONS.some((o) => o.id === saved)) {
        setPreferredMail(saved);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const handleSelectMailClient = (client: PreferredMailClient) => {
    setPreferredMail(client);
    try {
      localStorage.setItem(PREFERRED_MAIL_CLIENT_STORAGE_KEY, client);
    } catch {
      /* ignore */
    }
  };

  const activeBot = useMemo(
    () => teamBots.find((b) => b.id === selectedBotId) ?? teamBots[0],
    [teamBots, selectedBotId]
  );

  const detected = useMemo(() => extractClientContactFromText(incomingText), [incomingText]);
  const effectiveName = manualName.trim() || detected.name;
  const effectivePhone = manualPhone.trim() || detected.phoneRaw;
  const effectiveEmail = manualEmail.trim() || detected.email;

  const visibleTilesCount = useMemo(
    () =>
      (profileRecord.profile.knowledgeTiles ?? []).filter(
        (t) => t.active !== false && isKnowledgeItemVisibleForBot(t, activeBot?.id)
      ).length,
    [profileRecord.profile.knowledgeTiles, activeBot?.id]
  );

  const visibleLogicCount = useMemo(
    () =>
      (profileRecord.profile.logicRules ?? []).filter(
        (r) => r.active !== false && isKnowledgeItemVisibleForBot(r, activeBot?.id)
      ).length,
    [profileRecord.profile.logicRules, activeBot?.id]
  );

  const visibleBooksCount = useMemo(
    () =>
      (profileRecord.profile.knowledgeBooks ?? []).filter(
        (b) => b.active !== false && isKnowledgeItemVisibleForBot(b, activeBot?.id)
      ).length,
    [profileRecord.profile.knowledgeBooks, activeBot?.id]
  );

  /**
   * 1-sentence local intent parser that configures the BogdanFlow workflow blocks
   * with ZERO wasted API tokens!
   */
  const handleApplyNaturalCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = commandInput.trim();
    if (!raw) return;
    const low = raw
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    const changes: string[] = [];

    if (/kalkul|wycen|policz|cennik|koszt/.test(low)) {
      const calcBot = teamBots.find((b) => b.rolePreset === "calculation_assistant");
      if (calcBot) {
        setSelectedBotId(calcBot.id);
        changes.push(`Bot: ${calcBot.name}`);
      }
    } else if (/odpowiedz|kontakt|skrypt|klient/.test(low)) {
      const replyBot = teamBots.find((b) => b.rolePreset !== "calculation_assistant");
      if (replyBot) {
        setSelectedBotId(replyBot.id);
        changes.push(`Bot: ${replyBot.name}`);
      }
    }

    if (/outlook\s*365|firmow/.test(low)) {
      handleSelectMailClient("outlook_office");
      changes.push("Poczta: Outlook 365");
    } else if (/outlook/.test(low)) {
      handleSelectMailClient("outlook_live");
      changes.push("Poczta: Outlook.com");
    } else if (/gmail/.test(low)) {
      handleSelectMailClient("gmail");
      changes.push("Poczta: Gmail");
    }

    if (/pdf|ofert/.test(low)) {
      setIncludeOfferPdfStep(true);
      changes.push("Krok Oferta PDF: WŁ.");
    }
    if (/whatsapp|wa\b/.test(low)) {
      setIncludeWhatsAppStep(true);
      changes.push("Krok WhatsApp: WŁ.");
    }

    setCommandFeedback(
      changes.length > 0
        ? `BogdanFlow ułożył proces (0 zużycia AI): ${changes.join(" · ")}.`
        : "Proces gotowy - wklej wiadomość od klienta poniżej i kliknij Uruchom BogdanFlow."
    );
  };

  const handleRunFlow = async () => {
    const trimmed = incomingText.trim();
    if (!trimmed) {
      setRunError("Wklej najpierw wiadomość lub zapytanie od klienta w Kroku 1.");
      return;
    }
    setRunError(null);
    setRunning(true);
    setGeneratedReply(null);

    // Step 1, 2, 3 complete instantly locally (0 AI tokens)
    setStepStatuses({
      1: "done",
      2: "done",
      3: "done",
      4: "running",
      5: "idle",
      6: "idle",
    });

    try {
      const token = await user.getIdToken();
      const contactHint = [
        effectiveName ? `Imię klienta: ${effectiveName}` : "",
        effectivePhone ? `Telefon: ${effectivePhone}` : "",
        effectiveEmail ? `E-mail: ${effectiveEmail}` : "",
      ]
        .filter(Boolean)
        .join(" | ");

      const promptText = contactHint
        ? `Wiadomość od klienta (${contactHint}):\n${trimmed}\n\nPrzygotuj gotową, profesjonalną odpowiedź zgodnie ze skryptem, bazą wiedzy i regułami.`
        : `Wiadomość od klienta:\n${trimmed}\n\nPrzygotuj gotową, profesjonalną odpowiedź zgodnie ze skryptem, bazą wiedzy i regułami.`;

      const res = await fetch("/api/ai-assistants/chat", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [{ role: "user", content: promptText }],
          stream: false,
          testMode: true,
          ...(activeBot?.id ? { activeBotId: activeBot.id } : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: { content?: string };
      };
      if (!res.ok || !data.ok || !data.message?.content) {
        setStepStatuses((prev) => ({ ...prev, 4: "error" }));
        setRunError(data.error || "Nie udało się wygenerować odpowiedzi AI.");
        return;
      }

      setGeneratedReply(data.message.content);
      setStepStatuses({
        1: "done",
        2: "done",
        3: "done",
        4: "done",
        5: includeOfferPdfStep ? "done" : "idle",
        6: "done",
      });
    } catch {
      setStepStatuses((prev) => ({ ...prev, 4: "error" }));
      setRunError("Błąd sieci podczas uruchamiania procesu BogdanFlow.");
    } finally {
      setRunning(false);
    }
  };

  const mailClientMeta =
    MAIL_CLIENT_OPTIONS.find((m) => m.id === preferredMail) ?? MAIL_CLIENT_OPTIONS[0];

  const emailDispatchHref = generatedReply
    ? buildPreferredEmailDispatchUrl({
        client: preferredMail,
        email: effectiveEmail,
        subject: mailSubject,
        body: generatedReply,
      })
    : "#";

  const waDispatchHref = generatedReply
    ? buildWhatsAppDispatchUrl({
        phone: effectivePhone,
        message: generatedReply,
      })
    : "#";

  const statusDot = (st: StepStatus) => {
    if (st === "done") return "bg-[#15803D]";
    if (st === "running") return "bg-[#E98636] animate-pulse";
    if (st === "error") return "bg-rose-600";
    return "bg-[#CBD5E1]";
  };

  return (
    <section
      aria-label="BogdanFlow - Autorski Silnik Procesow AI"
      className="space-y-4"
    >
      {/* Top Banner + Preferred Mail Client Selector */}
      <div className="rounded-3xl border border-[#20252B]/12 bg-white p-5 sm:p-6 shadow-[0_18px_46px_-34px_rgba(32,37,43,0.18)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
              <Workflow className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-[#20252B]">
                  BogdanFlow AI
                </h2>
                <span className="rounded-full bg-[#FDF3E8] border border-[#E98636]/35 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#9A4B11]">
                  Autorski Silnik Procesów (jak Make)
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                  <ShieldCheck className="h-3 w-3" />
                  <span>Ochrona API: 0 zużycia przed Twoim kliknięciem</span>
                </span>
              </div>
              <p className="mt-1 text-xs text-[#4E5866]">
                Wklejasz wiadomość od klienta (albo decydujesz ręcznie, na co odpowiedzieć) -&gt; lokalny ekstraktor wyciąga kontakt za darmo -&gt; AI generuje odpowiedź/wycenę -&gt; 1 kliknięciem otwierasz gotowego maila w Gmail/Outlook lub WhatsApp.
              </p>
            </div>
          </div>

          {/* Preferred Mail Client Picker */}
          <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-2.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#5B6472] mb-1.5">
              Twoja domyślna poczta do wysyłki:
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {MAIL_CLIENT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectMailClient(opt.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    preferredMail === opt.id
                      ? "bg-[#20252B] text-white"
                      : "bg-white text-[#4E5866] border border-[#20252B]/12 hover:text-[#20252B]"
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 1-Sentence Natural Command Bar (AI-style flow configurator) */}
        <form
          onSubmit={handleApplyNaturalCommand}
          className="flex flex-col gap-2 sm:flex-row sm:items-center rounded-2xl border border-[#E98636]/35 bg-[#FDF9F3] p-2.5"
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Wand2 className="h-4 w-4 shrink-0 text-[#A94D0E] ml-1" />
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="Opisz proces 1 zdaniem, np. „Policz wycenę z cennika, przygotuj ofertę PDF i otwórz maila w Outlook”..."
              className="w-full bg-transparent text-xs text-[#20252B] placeholder:text-[#7A828E] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#E98636] px-3.5 py-1.5 text-xs font-extrabold text-[#20252B] hover:bg-[#DC7524] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Ułóż klocki</span>
          </button>
        </form>
        {commandFeedback && (
          <div className="text-[11px] font-bold text-[#1F4E4A]">{commandFeedback}</div>
        )}
      </div>

      {/* Interactive Dotted Make-Style Canvas */}
      <div
        className="rounded-3xl border border-[#20252B]/12 p-4 sm:p-6 space-y-5"
        style={{
          backgroundImage: "radial-gradient(rgba(32, 37, 43, 0.12) 1px, transparent 1px)",
          backgroundSize: "16px 16px",
          backgroundColor: "#FCFBF8",
        }}
      >
        {/* Visual 6-Step Pipeline Strip */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          {[
            {
              n: 1,
              title: "1. Wejście",
              sub: "Wiadomość klienta",
              icon: <MessageSquare className="h-3.5 w-3.5" />,
            },
            {
              n: 2,
              title: "2. Ekstraktor",
              sub: "0 AI · Imię/Tel/Mail",
              icon: <ShieldCheck className="h-3.5 w-3.5" />,
            },
            {
              n: 3,
              title: "3. Wiedza P1-P3",
              sub: `${visibleTilesCount} reg. · ${visibleLogicCount} log. · ${visibleBooksCount} PDF`,
              icon: <Database className="h-3.5 w-3.5" />,
              onClick: onOpenKnowledge,
            },
            {
              n: 4,
              title: "4. Silnik AI",
              sub: activeBot?.name || "Bot AI",
              icon:
                activeBot?.rolePreset === "calculation_assistant" ? (
                  <Calculator className="h-3.5 w-3.5" />
                ) : (
                  <Bot className="h-3.5 w-3.5" />
                ),
            },
            {
              n: 5,
              title: "5. Oferta PDF",
              sub: includeOfferPdfStep ? "Gotowy skrót A4" : "Pominięty",
              icon: <FileText className="h-3.5 w-3.5" />,
            },
            {
              n: 6,
              title: "6. Wysyłka",
              sub: `${mailClientMeta.shortLabel}${includeWhatsAppStep ? " + WA" : ""}`,
              icon: <Send className="h-3.5 w-3.5" />,
            },
          ].map((node) => {
            const st = stepStatuses[node.n] ?? "idle";
            return (
              <div
                key={node.n}
                onClick={node.onClick}
                className={`rounded-2xl border bg-white p-3 shadow-xs transition ${
                  st === "done"
                    ? "border-[#15803D]/50 ring-1 ring-[#15803D]/20"
                    : st === "running"
                      ? "border-[#E98636] ring-2 ring-[#E98636]/25"
                      : "border-[#20252B]/12"
                } ${node.onClick ? "cursor-pointer hover:border-[#E98636]" : ""}`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#FAF8F4] text-[#20252B]">
                    {node.icon}
                  </span>
                  <span className={`h-2.5 w-2.5 rounded-full ${statusDot(st)}`} />
                </div>
                <div className="mt-2 text-xs font-extrabold text-[#20252B]">{node.title}</div>
                <div className="mt-0.5 truncate text-[10.5px] text-[#5B6472]">{node.sub}</div>
              </div>
            );
          })}
        </div>

        {/* Interactive Runner: Left = Input & Settings, Right = Live Result & 1-Click Dispatch */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT: Input + Local Contact Extractor + Bot Selector */}
          <div className="lg:col-span-6 space-y-3 rounded-2xl border border-[#20252B]/12 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="bogdanflow-input" className="text-xs font-extrabold text-[#20252B]">
                Krok 1: Wklej wiadomość od klienta (np. z maila, OLX, Telegrama, WhatsAppa)
              </label>
              <button
                type="button"
                onClick={() =>
                  setIncomingText(
                    "Dzień dobry, jestem Marek Nowak. Interesuje mnie wycena domu 70m2 w Piasecznie. Proszę o odpowiedź i ofertę PDF. Mój tel: 533 950 185, e-mail: marek.nowak@firma.pl"
                  )
                }
                className="text-[11px] font-bold text-[#A94D0E] hover:underline cursor-pointer"
              >
                Wstaw przykład testowy
              </button>
            </div>

            <textarea
              id="bogdanflow-input"
              rows={4}
              value={incomingText}
              onChange={(e) => setIncomingText(e.target.value)}
              placeholder="Wklej tutaj treść zapytania od klienta - lokalny ekstraktor natychmiast wyciągnie imię, telefon i e-mail bez zużywania klucza AI..."
              className="w-full rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] p-3 text-xs leading-relaxed text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
            />

            {/* Step 2: Extracted Contact (0 AI cost) */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-emerald-900">
                <span>Krok 2: Wykryte dane klienta (lokalnie · 0 zużycia AI)</span>
                {(detected.name || detected.phoneRaw || detected.email) && (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Wykryto automatycznie
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={manualName || detected.name}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Imię klienta"
                  className="rounded-lg border border-[#20252B]/14 bg-white px-2.5 py-1.5 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
                />
                <input
                  type="tel"
                  value={manualPhone || detected.phoneRaw}
                  onChange={(e) => setManualPhone(e.target.value)}
                  placeholder="Tel. WhatsApp"
                  className="rounded-lg border border-[#20252B]/14 bg-white px-2.5 py-1.5 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
                />
                <input
                  type="email"
                  value={manualEmail || detected.email}
                  onChange={(e) => setManualEmail(e.target.value)}
                  placeholder="E-mail klienta"
                  className="rounded-lg border border-[#20252B]/14 bg-white px-2.5 py-1.5 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
                />
              </div>
              <input
                type="text"
                value={mailSubject}
                onChange={(e) => setMailSubject(e.target.value)}
                placeholder="Temat wiadomości e-mail"
                className="w-full rounded-lg border border-[#20252B]/14 bg-white px-2.5 py-1.5 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>

            {/* Bot & Output Step Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#5B6472]">Bot:</span>
                {teamBots.map((b) => (
                  <button
                    key={`bf-bot-${b.id}`}
                    type="button"
                    onClick={() => setSelectedBotId(b.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      activeBot?.id === b.id
                        ? "bg-[#20252B] text-white"
                        : "border border-[#20252B]/14 bg-[#FAF8F4] text-[#4E5866]"
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold text-[#4E5866]">
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeOfferPdfStep}
                    onChange={(e) => setIncludeOfferPdfStep(e.target.checked)}
                    className="accent-[#E98636]"
                  />
                  <span>Oferta PDF</span>
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeWhatsAppStep}
                    onChange={(e) => setIncludeWhatsAppStep(e.target.checked)}
                    className="accent-[#E98636]"
                  />
                  <span>WhatsApp</span>
                </label>
              </div>
            </div>

            {runError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                {runError}
              </div>
            )}

            <button
              type="button"
              disabled={running}
              onClick={() => void handleRunFlow()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#20252B] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#E98636]" />
                  <span>BogdanFlow wykonuje kroki...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 text-[#E98636]" />
                  <span>Uruchom BogdanFlow (1 zapytanie AI)</span>
                </>
              )}
            </button>
          </div>

          {/* RIGHT: Live Output + 1-Click Gmail / Outlook / WhatsApp / PDF Dispatch */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-[#20252B]/12 bg-white p-4 space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#20252B]/8">
                <span className="text-xs font-extrabold text-[#20252B]">
                  Krok 4-6: Gotowy wynik procesu i wysyłka 1 kliknięciem
                </span>
                {generatedReply && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                    Gotowe do wysłania
                  </span>
                )}
              </div>

              {generatedReply ? (
                <div className="mt-3 max-h-[300px] overflow-y-auto overscroll-contain calcu-scrollbar rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5 text-xs leading-relaxed text-[#20252B]">
                  <AssistantMarkdownMessage content={generatedReply} tone="light" />
                </div>
              ) : (
                <div className="mt-3 flex min-h-[210px] flex-col items-center justify-center rounded-xl border border-dashed border-[#20252B]/15 bg-[#FAF8F4]/60 p-6 text-center">
                  <Workflow className="h-8 w-8 text-[#E98636]/70" />
                  <p className="mt-2 text-xs font-extrabold text-[#20252B]">
                    Wklej zapytanie po lewej i kliknij „Uruchom BogdanFlow”
                  </p>
                  <p className="mt-1 max-w-sm text-[11px] text-[#5B6472]">
                    Tutaj pojawi się gotowa, perfekcyjnie sformatowana odpowiedź lub kalkulacja oraz przyciski otwierające {mailClientMeta.label} i WhatsApp z wpisanym odbiorcą i tematem.
                  </p>
                </div>
              )}
            </div>

            {/* 1-Click Dispatch Action Bar */}
            <div className="space-y-2 pt-2 border-t border-[#20252B]/8">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={emailDispatchHref}
                  target={preferredMail === "mailto" ? undefined : "_blank"}
                  rel={preferredMail === "mailto" ? undefined : "noopener noreferrer"}
                  aria-disabled={!generatedReply}
                  onClick={(e) => {
                    if (!generatedReply) e.preventDefault();
                  }}
                  className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white transition ${
                    generatedReply
                      ? "bg-[#20252B] hover:bg-[#313840]"
                      : "bg-[#20252B]/35 pointer-events-none"
                  }`}
                >
                  <Mail className="h-3.5 w-3.5 text-[#E98636]" />
                  <span>Otwórz w {mailClientMeta.shortLabel}</span>
                </a>

                {includeWhatsAppStep && (
                  <a
                    href={waDispatchHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-disabled={!generatedReply}
                    onClick={(e) => {
                      if (!generatedReply) e.preventDefault();
                    }}
                    className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white transition ${
                      generatedReply
                        ? "bg-[#15803D] hover:bg-[#166534]"
                        : "bg-[#15803D]/35 pointer-events-none"
                    }`}
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Wyślij WhatsApp</span>
                  </a>
                )}

                <button
                  type="button"
                  disabled={!generatedReply}
                  onClick={() => {
                    if (!generatedReply || !navigator.clipboard) return;
                    void navigator.clipboard.writeText(formatReplyForClientDispatch(generatedReply));
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2000);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B] hover:border-[#E98636] disabled:opacity-40 cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? "Skopiowano" : "Kopiuj"}</span>
                </button>
              </div>

              {includeOfferPdfStep && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E98636]/30 bg-[#FDF6EE] px-3 py-2 text-[11px]">
                  <span className="text-[#9A4B11] font-semibold">
                    Chcesz dołączyć PDF do maila w {mailClientMeta.shortLabel}? Pobierz ofertę i przeciągnij ją do otwartego okna poczty:
                  </span>
                  <Link
                    href="/generator-ofert"
                    className="inline-flex items-center gap-1 font-extrabold text-[#20252B] hover:text-[#A94D0E] whitespace-nowrap"
                  >
                    <span>Otwórz Generator Ofert PDF</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
