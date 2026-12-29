"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  ArrowRight,
  Bot,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Database,
  Edit3,
  Eye,
  FileText,
  GitBranch,
  History,
  Layers,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Play,
  Plus,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
  Workflow,
  X,
} from "lucide-react";
import { AssistantMarkdownMessage } from "@/components/AssistantMarkdownMessage";
import {
  appendBlnFlowHistory,
  BLN_FLOW_CUSTOM_TEMPLATES_STORAGE_KEY,
  BLN_FLOW_HISTORY_STORAGE_KEY,
  BLN_FLOW_MAX_CUSTOM_TEMPLATES,
  BLN_FLOW_PRESETS,
  BLN_FLOW_QUICK_COMMANDS,
  buildBlnFlowTrace,
  buildBlnFlowVariables,
  formatFlowRunTime,
  parseBlnFlowNaturalCommand,
  resolveBlnFlowRoute,
  sanitizeBlnFlowCustomTemplates,
  sanitizeBlnFlowHistory,
  type BlnFlowBranchMode,
  type BlnFlowCustomTemplate,
  type BlnFlowHistoryEntry,
  type BlnFlowInspectorTab,
  type BlnFlowPreset,
  type BlnFlowPresetId,
  type BlnFlowStepStatus,
} from "@/lib/blnFlowEngine";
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

interface BlnFlowStudioProps {
  user: User;
  profileRecord: AssistantProfileRecord;
  teamBots: AssistantTeamBot[];
  onOpenKnowledge: () => void;
}

const INITIAL_STEPS: Record<number, BlnFlowStepStatus> = {
  1: "idle",
  2: "idle",
  3: "idle",
  4: "idle",
  5: "idle",
  6: "idle",
};

export function BlnFlowStudio({
  user,
  profileRecord,
  teamBots,
  onOpenKnowledge,
}: BlnFlowStudioProps) {
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const companyLabel = profileRecord.profile.companyName || profileRecord.profile.name || "Twoja firma";

  // Active flow preset & natural command bar
  const [activePresetId, setActivePresetId] = useState<BlnFlowPresetId>("quote_pdf");
  const [commandInput, setCommandInput] = useState("");
  const [commandFeedback, setCommandFeedback] = useState<string | null>(null);

  // Selected workflow blocks + conditional routing
  const [branchMode, setBranchMode] = useState<BlnFlowBranchMode>("auto_conditional");
  const [selectedBotId, setSelectedBotId] = useState<string>(teamBots[0]?.id ?? "bot_main");
  const [includeOfferPdfStep, setIncludeOfferPdfStep] = useState(true);
  const [includeWhatsAppStep, setIncludeWhatsAppStep] = useState(true);
  const [requireHitlReview, setRequireHitlReview] = useState(true);
  const [preferredMail, setPreferredMail] = useState<PreferredMailClient>("gmail");

  // User's custom saved flow templates (Local-First)
  const [customTemplates, setCustomTemplates] = useState<BlnFlowCustomTemplate[]>([]);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [customTemplateName, setCustomTemplateName] = useState("");

  // Input message + local 0-AI-cost extracted contact
  const [incomingText, setIncomingText] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [mailSubject, setMailSubject] = useState(`Wycena i oferta - ${companyLabel}`);

  // Execution, HITL & inspector state
  const [running, setRunning] = useState(false);
  const [stepStatuses, setStepStatuses] = useState<Record<number, BlnFlowStepStatus>>(INITIAL_STEPS);
  const [activeNode, setActiveNode] = useState<number | null>(null);
  const [generatedReply, setGeneratedReply] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState(false);
  const [hitlApproved, setHitlApproved] = useState(false);
  const [generationMs, setGenerationMs] = useState<number | null>(null);
  const [inspectorTab, setInspectorTab] = useState<BlnFlowInspectorTab>("output");
  const [runError, setRunError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Local-First recent runs history
  const [history, setHistory] = useState<BlnFlowHistoryEntry[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    try {
      const savedMail = localStorage.getItem(PREFERRED_MAIL_CLIENT_STORAGE_KEY) as PreferredMailClient | null;
      if (savedMail && MAIL_CLIENT_OPTIONS.some((o) => o.id === savedMail)) {
        setPreferredMail(savedMail);
      }
    } catch {
      /* ignore */
    }
    try {
      const rawHist = localStorage.getItem(BLN_FLOW_HISTORY_STORAGE_KEY);
      if (rawHist) {
        setHistory(sanitizeBlnFlowHistory(JSON.parse(rawHist)));
      }
    } catch {
      /* ignore */
    }
    try {
      const rawTpl = localStorage.getItem(BLN_FLOW_CUSTOM_TEMPLATES_STORAGE_KEY);
      if (rawTpl) {
        setCustomTemplates(sanitizeBlnFlowCustomTemplates(JSON.parse(rawTpl)));
      }
    } catch {
      /* ignore */
    }
  }, []);

  const persistCustomTemplates = (next: BlnFlowCustomTemplate[]) => {
    setCustomTemplates(next);
    try {
      localStorage.setItem(BLN_FLOW_CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const persistHistory = (next: BlnFlowHistoryEntry[]) => {
    setHistory(next);
    try {
      localStorage.setItem(BLN_FLOW_HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const handleSelectMailClient = (client: PreferredMailClient) => {
    setPreferredMail(client);
    try {
      localStorage.setItem(PREFERRED_MAIL_CLIENT_STORAGE_KEY, client);
    } catch {
      /* ignore */
    }
  };

  const calcBot = useMemo(
    () => teamBots.find((b) => b.rolePreset === "calculation_assistant") ?? null,
    [teamBots]
  );
  const replyBot = useMemo(
    () => teamBots.find((b) => b.rolePreset !== "calculation_assistant") ?? teamBots[0] ?? null,
    [teamBots]
  );

  const routeResolution = useMemo(
    () => resolveBlnFlowRoute(incomingText, branchMode),
    [incomingText, branchMode]
  );

  const activeBot = useMemo(() => {
    if (branchMode === "auto_conditional") {
      if (routeResolution.useCalculation && calcBot) return calcBot;
      if (!routeResolution.useCalculation && replyBot) return replyBot;
    }
    if (branchMode === "with_calculation" && calcBot) return calcBot;
    if (branchMode === "without_calculation" && replyBot) return replyBot;
    return teamBots.find((b) => b.id === selectedBotId) ?? teamBots[0];
  }, [branchMode, routeResolution.useCalculation, calcBot, replyBot, teamBots, selectedBotId]);

  const activePreset = useMemo(
    () => BLN_FLOW_PRESETS.find((p) => p.id === activePresetId) ?? BLN_FLOW_PRESETS[0],
    [activePresetId]
  );

  const detected = useMemo(() => extractClientContactFromText(incomingText), [incomingText]);
  const effectiveName = manualName.trim() || detected.name;
  const effectivePhone = manualPhone.trim() || detected.phoneRaw;
  const effectiveEmail = manualEmail.trim() || detected.email;
  const detectedFieldsCount = [effectiveName, effectivePhone, effectiveEmail].filter(Boolean).length;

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

  const knowledgeSummary = `${visibleTilesCount} reg. · ${visibleLogicCount} log. · ${visibleBooksCount} PDF`;
  const mailClientMeta =
    MAIL_CLIENT_OPTIONS.find((m) => m.id === preferredMail) ?? MAIL_CLIENT_OPTIONS[0];

  const applyBotPreference = (preferCalcBot: boolean) => {
    if (preferCalcBot) {
      const calcBot = teamBots.find((b) => b.rolePreset === "calculation_assistant");
      if (calcBot) setSelectedBotId(calcBot.id);
    } else {
      const replyBot = teamBots.find((b) => b.rolePreset !== "calculation_assistant");
      if (replyBot) setSelectedBotId(replyBot.id);
    }
  };

  const handleApplyPreset = (preset: BlnFlowPreset) => {
    setActivePresetId(preset.id);
    setBranchMode(preset.preferCalcBot ? "with_calculation" : "without_calculation");
    applyBotPreference(preset.preferCalcBot);
    setIncludeOfferPdfStep(preset.includeOfferPdf);
    setIncludeWhatsAppStep(preset.includeWhatsApp);
    setRequireHitlReview(preset.requireHitlReview);
    setMailSubject(`${preset.defaultSubjectPrefix} - ${companyLabel}`);
    setCommandFeedback(`Wybrano szablon „${preset.name}” (0 zużycia AI).`);
    setRunError(null);
  };

  const handleSaveCustomTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = customTemplateName.trim();
    if (cleanName.length < 2) return;
    const nextItem: BlnFlowCustomTemplate = {
      id: `ctpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName.slice(0, 48),
      branchMode,
      includeOfferPdf: includeOfferPdfStep,
      includeWhatsApp: includeWhatsAppStep,
      requireHitlReview,
      mailClient: preferredMail,
      subjectPrefix: mailSubject.trim().slice(0, 80),
      createdAt: new Date().toISOString(),
    };
    const next = sanitizeBlnFlowCustomTemplates([nextItem, ...customTemplates]);
    persistCustomTemplates(next);
    setCustomTemplateName("");
    setSaveTemplateOpen(false);
    setActivePresetId("custom");
    setCommandFeedback(`Zapisano własny szablon „${nextItem.name}” lokalnie.`);
  };

  const handleLoadCustomTemplate = (tpl: BlnFlowCustomTemplate) => {
    setActivePresetId("custom");
    setBranchMode(tpl.branchMode);
    setIncludeOfferPdfStep(tpl.includeOfferPdf);
    setIncludeWhatsAppStep(tpl.includeWhatsApp);
    setRequireHitlReview(tpl.requireHitlReview);
    handleSelectMailClient(tpl.mailClient);
    if (tpl.subjectPrefix) setMailSubject(tpl.subjectPrefix);
    setCommandFeedback(`Wczytano Twój szablon „${tpl.name}” (0 AI).`);
  };

  const handleDeleteCustomTemplate = (id: string) => {
    persistCustomTemplates(customTemplates.filter((t) => t.id !== id));
  };

  const runNaturalCommand = (raw: string) => {
    const res = parseBlnFlowNaturalCommand(raw, {
      preferCalcBot: activeBot?.rolePreset === "calculation_assistant",
      includeOfferPdf: includeOfferPdfStep,
      includeWhatsApp: includeWhatsAppStep,
      requireHitlReview,
      mailClient: preferredMail,
    });
    if (typeof res.next.preferCalcBot === "boolean") {
      setBranchMode(res.next.preferCalcBot ? "with_calculation" : "without_calculation");
      applyBotPreference(res.next.preferCalcBot);
    }
    if (typeof res.next.includeOfferPdf === "boolean") {
      setIncludeOfferPdfStep(res.next.includeOfferPdf);
    }
    if (typeof res.next.includeWhatsApp === "boolean") {
      setIncludeWhatsAppStep(res.next.includeWhatsApp);
    }
    if (typeof res.next.requireHitlReview === "boolean") {
      setRequireHitlReview(res.next.requireHitlReview);
    }
    if (res.next.mailClient) {
      handleSelectMailClient(res.next.mailClient);
    }
    if (res.matchedPresetId) {
      setActivePresetId(res.matchedPresetId);
    }
    setCommandFeedback(
      res.summaryChanges.length > 0
        ? `BLN FLOW ułożył proces (0 AI): ${res.summaryChanges.join(" · ")}.`
        : "Proces gotowy - wklej wiadomość poniżej i kliknij Uruchom BLN FLOW."
    );
  };

  const handleSubmitCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandInput.trim()) return;
    runNaturalCommand(commandInput);
  };

  const handleResetFlow = () => {
    setIncomingText("");
    setManualName("");
    setManualPhone("");
    setManualEmail("");
    setGeneratedReply(null);
    setEditingDraft(false);
    setHitlApproved(false);
    setGenerationMs(null);
    setRunError(null);
    setStepStatuses(INITIAL_STEPS);
    setActiveNode(null);
    setInspectorTab("output");
  };

  const handleRunFlow = async () => {
    const trimmed = incomingText.trim();
    if (!trimmed) {
      setRunError("Wklej najpierw wiadomość lub zapytanie od klienta w Kroku 1.");
      setActiveNode(1);
      inputRef.current?.focus();
      return;
    }

    setRunError(null);
    setRunning(true);
    setGeneratedReply(null);
    setEditingDraft(false);
    setHitlApproved(!requireHitlReview);
    setGenerationMs(null);
    setInspectorTab("output");
    setActiveNode(4);

    // Steps 1-3 execute locally in milliseconds (0 API cost)
    setStepStatuses({
      1: "done",
      2: "done",
      3: "done",
      4: "running",
      5: "idle",
      6: "idle",
    });

    const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();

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

      const elapsedMs = Math.max(
        1,
        Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt)
      );

      if (!res.ok || !data.ok || !data.message?.content) {
        setStepStatuses((prev) => ({ ...prev, 4: "error" }));
        setRunError(data.error || "Nie udało się wygenerować odpowiedzi AI.");
        return;
      }

      const replyText = data.message.content;
      setGeneratedReply(replyText);
      setGenerationMs(elapsedMs);
      setStepStatuses({
        1: "done",
        2: "done",
        3: "done",
        4: "done",
        5: requireHitlReview ? "waiting_review" : "done",
        6: requireHitlReview ? "idle" : "done",
      });
      setActiveNode(requireHitlReview ? 5 : 6);

      persistHistory(
        appendBlnFlowHistory(history, {
          presetName: activePreset.name,
          clientName: effectiveName,
          botName: activeBot?.name || "Asystent AI",
          incomingText: trimmed,
          draftReply: replyText,
          phone: effectivePhone,
          email: effectiveEmail,
          subject: mailSubject,
          durationMs: elapsedMs,
        })
      );
    } catch {
      setStepStatuses((prev) => ({ ...prev, 4: "error" }));
      setRunError("Błąd sieci podczas uruchamiania przepływu BLN FLOW.");
    } finally {
      setRunning(false);
    }
  };

  const handleApproveHitl = () => {
    setHitlApproved(true);
    setEditingDraft(false);
    setStepStatuses((prev) => ({ ...prev, 5: "done", 6: "done" }));
    setActiveNode(6);
  };

  const handleRestoreHistory = (entry: BlnFlowHistoryEntry) => {
    setIncomingText(entry.incomingText);
    setManualName(entry.clientName);
    setManualPhone(entry.phone);
    setManualEmail(entry.email);
    if (entry.subject) setMailSubject(entry.subject);
    setGeneratedReply(entry.draftReply);
    setGenerationMs(entry.durationMs);
    setEditingDraft(false);
    setHitlApproved(!requireHitlReview);
    setStepStatuses({
      1: "done",
      2: "done",
      3: "done",
      4: "done",
      5: requireHitlReview ? "waiting_review" : "done",
      6: requireHitlReview ? "idle" : "done",
    });
    setInspectorTab("output");
    setHistoryOpen(false);
  };

  const copyText = (key: string, text: string) => {
    if (!navigator.clipboard || !text) return;
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const dispatchUnlocked = Boolean(generatedReply) && (!requireHitlReview || hitlApproved);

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

  const traceItems = useMemo(
    () =>
      buildBlnFlowTrace({
        stepStatuses,
        detectedFieldsCount,
        knowledgeSummary,
        botName: activeBot?.name || "Bot AI",
        requireHitlReview,
        hitlApproved,
        generationMs,
        mailClientLabel: mailClientMeta.shortLabel,
        includeWhatsApp: includeWhatsAppStep,
        includeOfferPdf: includeOfferPdfStep,
      }),
    [
      stepStatuses,
      detectedFieldsCount,
      knowledgeSummary,
      activeBot?.name,
      requireHitlReview,
      hitlApproved,
      generationMs,
      mailClientMeta.shortLabel,
      includeWhatsAppStep,
      includeOfferPdfStep,
    ]
  );

  const variablePills = useMemo(
    () =>
      buildBlnFlowVariables({
        name: effectiveName,
        phone: effectivePhone,
        email: effectiveEmail,
        subject: mailSubject,
        botName: activeBot?.name || "Asystent AI",
        mailClientLabel: mailClientMeta.shortLabel,
        knowledgeCountLabel: knowledgeSummary,
        includeOfferPdf: includeOfferPdfStep,
        includeWhatsApp: includeWhatsAppStep,
      }),
    [
      effectiveName,
      effectivePhone,
      effectiveEmail,
      mailSubject,
      activeBot?.name,
      mailClientMeta.shortLabel,
      knowledgeSummary,
      includeOfferPdfStep,
      includeWhatsAppStep,
    ]
  );

  const statusMeta = (st: BlnFlowStepStatus) => {
    if (st === "done") {
      return {
        dot: "bg-[#15803D]",
        ring: "border-[#15803D]/55 ring-1 ring-[#15803D]/15 bg-white",
        label: "Gotowe",
        labelCls: "text-[#15803D] bg-emerald-50",
      };
    }
    if (st === "running") {
      return {
        dot: "bg-[#E98636] animate-pulse",
        ring: "border-[#E98636] ring-2 ring-[#E98636]/25 bg-white",
        label: "Pracuje...",
        labelCls: "text-[#9A4B11] bg-[#FDF3E8]",
      };
    }
    if (st === "waiting_review") {
      return {
        dot: "bg-[#E98636] animate-pulse",
        ring: "border-[#E98636] ring-2 ring-[#E98636]/30 bg-[#FFFBF6]",
        label: "Czeka na OK",
        labelCls: "text-[#9A4B11] bg-[#FDF3E8]",
      };
    }
    if (st === "error") {
      return {
        dot: "bg-rose-600",
        ring: "border-rose-400 bg-rose-50/40",
        label: "Błąd",
        labelCls: "text-rose-700 bg-rose-50",
      };
    }
    return {
      dot: "bg-[#CBD5E1]",
      ring: "border-[#20252B]/12 bg-white",
      label: "Gotowy",
      labelCls: "text-[#5B6472] bg-[#FAF8F4]",
    };
  };

  const pipelineNodes = [
    {
      n: 1,
      title: "Wejście",
      sub: incomingText.trim() ? `${incomingText.trim().length} znaków` : "Wiadomość klienta",
      edgePill: "tekst",
      icon: <MessageSquare className="h-3.5 w-3.5" />,
      onClick: () => {
        setActiveNode(1);
        inputRef.current?.focus();
      },
    },
    {
      n: 2,
      title: "Ekstraktor",
      sub: detectedFieldsCount > 0 ? `Wykryto ${detectedFieldsCount}/3 pól` : "0 AI · lokalnie",
      edgePill: detectedFieldsCount > 0 ? `${detectedFieldsCount}/3 dane` : "0 AI",
      icon: <ShieldCheck className="h-3.5 w-3.5" />,
      onClick: () => {
        setActiveNode(2);
        setInspectorTab("variables");
      },
    },
    {
      n: 3,
      title: "Wiedza P1-P3",
      sub: `${visibleTilesCount} reg. · ${visibleBooksCount} PDF`,
      edgePill: "RAG",
      icon: <Database className="h-3.5 w-3.5" />,
      onClick: onOpenKnowledge,
    },
    {
      n: 4,
      title: "Asystent AI",
      sub: activeBot?.name || "Bot AI",
      edgePill: "szkic",
      icon:
        activeBot?.rolePreset === "calculation_assistant" ? (
          <Calculator className="h-3.5 w-3.5" />
        ) : (
          <Bot className="h-3.5 w-3.5" />
        ),
      onClick: () => {
        setActiveNode(4);
        setInspectorTab("trace");
      },
    },
    {
      n: 5,
      title: "Akceptacja",
      sub: !requireHitlReview
        ? "Tryb szybki"
        : hitlApproved
          ? "Zatwierdzono"
          : "Kontrola HITL",
      edgePill: requireHitlReview ? "HITL" : "auto",
      icon: <UserCheck className="h-3.5 w-3.5" />,
      onClick: () => {
        setActiveNode(5);
        setInspectorTab("output");
      },
    },
    {
      n: 6,
      title: "Wysyłka",
      sub: `${mailClientMeta.shortLabel}${includeWhatsAppStep ? " + WA" : ""}`,
      edgePill: "",
      icon: <Send className="h-3.5 w-3.5" />,
      onClick: () => {
        setActiveNode(6);
        setInspectorTab("output");
      },
    },
  ];

  return (
    <section
      aria-label="BLN FLOW - Lekki Silnik Przeplywu AI"
      className="space-y-4"
    >
      {/* Top Studio Header Card */}
      <div className="relative overflow-hidden rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_18px_46px_-34px_rgba(32,37,43,0.18)] space-y-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#20252B] via-[#E98636] to-[#1F4E4A]"
        />

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636] shadow-sm">
              <Workflow className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-[#20252B] sm:text-xl">
                  BLN FLOW
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E98636]/35 bg-[#FDF3E8] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#9A4B11]">
                  <Sparkles className="h-3 w-3" />
                  <span>Przepływ informacji AI</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                  <ShieldCheck className="h-3 w-3" />
                  <span>0 zużycia AI przed uruchomieniem</span>
                </span>
              </div>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#4E5866]">
                Lekki silnik przepływu z kontrolą człowieka (Human-in-the-Loop): wiadomość klienta -&gt; lokalne wyodrębnienie kontaktu -&gt; Baza Wiedzy P1-P3 -&gt; szkic AI -&gt; Twoja szybka edycja i akceptacja -&gt; wysyłka 1 kliknięciem.
              </p>
            </div>
          </div>

          {/* Preferred Mail Client Segmented Switch */}
          <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-2">
            <div className="mb-1 px-1 text-[10px] font-extrabold uppercase tracking-wider text-[#5B6472]">
              Domyślna poczta wyjściowa
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {MAIL_CLIENT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectMailClient(opt.id)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    preferredMail === opt.id
                      ? "bg-[#20252B] text-white shadow-xs"
                      : "bg-white text-[#4E5866] border border-[#20252B]/10 hover:border-[#E98636]/50 hover:text-[#20252B]"
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 1-Click Starter Flow Templates + Save Custom Template */}
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {BLN_FLOW_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className={`flex flex-col items-start rounded-2xl border p-3 text-left transition cursor-pointer ${
                    active
                      ? "border-[#20252B] bg-[#20252B] text-white shadow-sm"
                      : "border-[#20252B]/10 bg-[#FCFBF8] text-[#20252B] hover:border-[#E98636]/60 hover:bg-white"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-extrabold">{preset.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                        active
                          ? "bg-[#E98636] text-[#20252B]"
                          : "bg-[#FDF3E8] text-[#9A4B11]"
                      }`}
                    >
                      {preset.badge}
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-[11px] leading-snug ${
                      active ? "text-white/75" : "text-[#5B6472]"
                    }`}
                  >
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Custom User Templates Strip + Save Current Button */}
          <div className="flex flex-wrap items-center gap-1.5">
            {customTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="inline-flex items-center gap-1 rounded-full border border-[#1F4E4A]/30 bg-[#F3F8F7] pl-2.5 pr-1 py-0.5 text-[11px] font-bold text-[#1F4E4A]"
              >
                <button
                  type="button"
                  onClick={() => handleLoadCustomTemplate(tpl)}
                  className="hover:underline cursor-pointer"
                >
                  {tpl.name}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCustomTemplate(tpl.id)}
                  aria-label={`Usuń szablon ${tpl.name}`}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#1F4E4A]/70 hover:bg-[#1F4E4A]/15 hover:text-[#1F4E4A] cursor-pointer"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}

            {!saveTemplateOpen && customTemplates.length < BLN_FLOW_MAX_CUSTOM_TEMPLATES && (
              <button
                type="button"
                onClick={() => setSaveTemplateOpen(true)}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#20252B]/25 bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#20252B] transition hover:border-[#E98636] hover:text-[#A94D0E] cursor-pointer"
              >
                <Plus className="h-3 w-3 text-[#E98636]" />
                <span>Zapisz obecny jako mój szablon</span>
              </button>
            )}

            {saveTemplateOpen && (
              <form
                onSubmit={handleSaveCustomTemplate}
                className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E98636]/45 bg-[#FDF9F3] p-1"
              >
                <input
                  type="text"
                  value={customTemplateName}
                  onChange={(e) => setCustomTemplateName(e.target.value)}
                  maxLength={48}
                  placeholder="Nazwa szablonu, np. Wycena Norvil"
                  className="rounded-lg border border-[#20252B]/14 bg-white px-2.5 py-1 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#20252B] px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-[#A94D0E] cursor-pointer"
                >
                  <Save className="h-3 w-3 text-[#E98636]" />
                  <span>Zapisz</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSaveTemplateOpen(false)}
                  className="rounded-lg px-2 py-1 text-[11px] font-bold text-[#5B6472] hover:text-[#20252B] cursor-pointer"
                >
                  Anuluj
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Conditional Branching Bar: Bez kalkulacji | Warunkowo (Auto) | Z Asystentem Kalkulacji */}
        <div className="flex flex-col gap-2 rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2 min-w-0">
            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
              <GitBranch className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#20252B]">
                Warunkowość przepływu (Asystent Kalkulacji)
              </div>
              <div className="text-[11px] text-[#4E5866]">{routeResolution.reason}</div>
            </div>
          </div>
          <div className="inline-flex shrink-0 flex-wrap items-center gap-1 rounded-xl border border-[#20252B]/10 bg-white p-1">
            {[
              { id: "without_calculation" as const, label: "Bez kalkulacji" },
              { id: "auto_conditional" as const, label: "Warunkowo (Auto)" },
              { id: "with_calculation" as const, label: "Z Kalkulacją" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBranchMode(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                  branchMode === opt.id
                    ? opt.id === "with_calculation"
                      ? "bg-[#1F4E4A] text-white"
                      : "bg-[#20252B] text-white"
                    : "text-[#4E5866] hover:bg-[#FAF8F4] hover:text-[#20252B]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Make-Maia Style Natural Command Bar + Quick Chips */}
        <div className="space-y-2">
          <form
            onSubmit={handleSubmitCommand}
            className="flex flex-col gap-2 rounded-2xl border border-[#E98636]/35 bg-[#FDF9F3] p-2 sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 min-w-0 items-center gap-2 pl-1">
              <Wand2 className="h-4 w-4 shrink-0 text-[#A94D0E]" />
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder="Opisz przepływ 1 zdaniem, np. „Policz wycenę, włącz ofertę PDF i otwórz Outlook”..."
                className="w-full bg-transparent py-1 text-xs text-[#20252B] placeholder:text-[#7A828E] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#E98636] px-3.5 py-1.5 text-xs font-extrabold text-[#20252B] transition hover:bg-[#DC7524] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ułóż przepływ</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10.5px] font-bold text-[#626C7A] mr-0.5">Szybki układ:</span>
            {BLN_FLOW_QUICK_COMMANDS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setCommandInput(chip.command);
                  runNaturalCommand(chip.command);
                }}
                className="rounded-full border border-[#20252B]/12 bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#4E5866] transition hover:border-[#E98636] hover:text-[#20252B] cursor-pointer"
              >
                {chip.label}
              </button>
            ))}
            {commandFeedback && (
              <span className="ml-auto text-[11px] font-bold text-[#1F4E4A]">
                {commandFeedback}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Dot-Grid Visual Pipeline Canvas (n8n + Dify inspired, lightweight CSS/SVG) */}
      <div
        className="rounded-3xl border border-[#20252B]/12 p-4 sm:p-6 space-y-5"
        style={{
          backgroundImage: "radial-gradient(rgba(32, 37, 43, 0.11) 1px, transparent 1px)",
          backgroundSize: "16px 16px",
          backgroundColor: "#FCFBF8",
        }}
      >
        {/* Horizontal Connected Node Spine + Data Pills */}
        <div className="overflow-x-auto pb-1 calcu-scrollbar">
          <div className="flex min-w-[780px] items-start justify-between gap-1.5">
            {pipelineNodes.map((node, idx) => {
              const st = stepStatuses[node.n] ?? "idle";
              const meta = statusMeta(st);
              const isSelected = activeNode === node.n;
              const isAiNode = node.n === 4;
              return (
                <React.Fragment key={node.n}>
                  <div className="flex w-[124px] shrink-0 flex-col items-center">
                    <button
                      type="button"
                      onClick={node.onClick}
                      className={`group w-full rounded-2xl border p-2.5 text-left shadow-[0_4px_14px_rgba(32,37,43,0.05)] transition hover:-translate-y-0.5 hover:border-[#E98636] cursor-pointer ${meta.ring} ${
                        isSelected ? "border-[#20252B] shadow-md" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#FAF8F4] text-[#20252B] group-hover:bg-[#FDF3E8] group-hover:text-[#A94D0E]">
                          {node.icon}
                        </span>
                        <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                      </div>
                      <div className="mt-2 text-[11px] font-extrabold text-[#20252B]">
                        {node.n}. {node.title}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-[#5B6472]">{node.sub}</div>
                    </button>

                    {/* n8n-style dashed bottom sub-ports hanging beneath AI Agent node */}
                    {isAiNode && (
                      <div className="flex flex-col items-center">
                        <div className="h-3 w-px border-l border-dashed border-[#E98636]/70" />
                        <div
                          className={`flex items-center gap-1 rounded-full border border-dashed px-2 py-0.5 text-[9px] font-bold ${
                            routeResolution.useCalculation
                              ? "border-[#1F4E4A]/50 bg-[#F3F8F7] text-[#1F4E4A]"
                              : "border-[#20252B]/20 bg-white/90 text-[#4E5866]"
                          }`}
                        >
                          <GitBranch className="h-2.5 w-2.5 text-[#E98636]" />
                          <span>
                            {routeResolution.useCalculation ? "Z Kalkulacją" : "Bez kalkulacji"}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Connector Line + Inline Data Token Pill */}
                  {idx < pipelineNodes.length - 1 && (
                    <div className="flex flex-1 min-w-[26px] flex-col items-center justify-center pt-5">
                      <div className="relative flex w-full items-center">
                        <div
                          className={`h-[2px] w-full rounded-full transition-colors ${
                            st === "done"
                              ? "bg-[#15803D]/60"
                              : st === "running" || st === "waiting_review"
                                ? "bg-[#E98636]"
                                : "bg-[#20252B]/15"
                          }`}
                        />
                        <ArrowRight
                          className={`-ml-2 h-3.5 w-3.5 shrink-0 ${
                            st === "done" ? "text-[#15803D]" : "text-[#A94D0E]"
                          }`}
                        />
                      </div>
                      {node.edgePill && (
                        <span className="mt-1 rounded-full border border-[#20252B]/10 bg-white px-1.5 py-0.5 text-[9px] font-extrabold text-[#5B6472] shadow-2xs">
                          {node.edgePill}
                        </span>
                      )}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Main Split Workspace: Left = Input & Settings | Right = Output / Trace / Variables Inspector */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT PANE */}
          <div className="lg:col-span-6 space-y-3 rounded-2xl border border-[#20252B]/12 bg-white p-4 shadow-xs lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="blnflow-input" className="text-xs font-extrabold text-[#20252B]">
                Krok 1: Wklej wiadomość od klienta
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIncomingText(activePreset.sampleMessage)}
                  className="text-[11px] font-bold text-[#A94D0E] hover:underline cursor-pointer"
                >
                  Wstaw przykład
                </button>
                {(incomingText || generatedReply) && (
                  <button
                    type="button"
                    onClick={handleResetFlow}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5B6472] hover:text-[#20252B] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Wyczyść</span>
                  </button>
                )}
              </div>
            </div>

            <textarea
              ref={inputRef}
              id="blnflow-input"
              rows={4}
              value={incomingText}
              onChange={(e) => setIncomingText(e.target.value)}
              placeholder="Wklej zapytanie z e-maila, OLX, Telegrama lub WhatsAppa - BLN FLOW wyciągnie dane kontaktu lokalnie bez zużywania AI..."
              className="w-full rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] p-3 text-xs leading-relaxed text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
            />

            {/* Step 2: Local 0-AI-cost Contact Extractor */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold text-emerald-900">
                <span>Krok 2: Wykryte dane (lokalnie · 0 AI)</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 border border-emerald-200">
                  <CheckCircle2 className="h-3 w-3 text-[#15803D]" />
                  <span>{detectedFieldsCount} / 3 pól</span>
                </span>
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

            {/* Bot & Step Switches */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#5B6472]">Bot AI:</span>
                {teamBots.map((b) => (
                  <button
                    key={`bln-bot-${b.id}`}
                    type="button"
                    onClick={() => setSelectedBotId(b.id)}
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      activeBot?.id === b.id
                        ? "bg-[#20252B] text-white shadow-xs"
                        : "border border-[#20252B]/12 bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636]/50"
                    }`}
                  >
                    {b.rolePreset === "calculation_assistant" ? (
                      <Calculator className="h-3 w-3 text-[#E98636]" />
                    ) : (
                      <Bot className="h-3 w-3 text-[#E98636]" />
                    )}
                    <span>{b.name}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] px-3 py-2 text-[11px] font-bold text-[#4E5866]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requireHitlReview}
                    onChange={(e) => setRequireHitlReview(e.target.checked)}
                    className="accent-[#E98636]"
                  />
                  <span className="text-[#20252B]">Kontrola przed wysyłką (HITL)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeOfferPdfStep}
                    onChange={(e) => setIncludeOfferPdfStep(e.target.checked)}
                    className="accent-[#E98636]"
                  />
                  <span>Oferta PDF</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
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
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#20252B] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_12px_24px_-14px_rgba(32,37,43,0.65)] transition hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#E98636]" />
                  <span>BLN FLOW wykonuje przepływ...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 text-[#E98636]" />
                  <span>Uruchom BLN FLOW (1 zapytanie AI)</span>
                </>
              )}
            </button>
          </div>

          {/* RIGHT PANE: Gumloop / Make / Dify Segmented Inspector */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-[#20252B]/12 bg-white p-4 shadow-xs space-y-3 lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar">
            <div className="space-y-3">
              {/* Segmented Switch: Wynik | Ślad | Dane */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-2.5">
                <div className="inline-flex rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-0.5">
                  {[
                    { id: "output" as const, label: "Wynik", icon: <Sparkles className="h-3 w-3" /> },
                    { id: "trace" as const, label: "Ślad (6)", icon: <Clock className="h-3 w-3" /> },
                    { id: "variables" as const, label: `Dane (${detectedFieldsCount})`, icon: <Layers className="h-3 w-3" /> },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInspectorTab(tab.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                        inspectorTab === tab.id
                          ? "bg-[#20252B] text-white shadow-2xs"
                          : "text-[#4E5866] hover:text-[#20252B]"
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>

                {generationMs !== null && (
                  <span className="rounded-full bg-[#FAF8F4] border border-[#20252B]/10 px-2.5 py-0.5 text-[10.5px] font-bold text-[#4E5866] tabular-nums">
                    Czas: {(generationMs / 1000).toFixed(1)} s
                  </span>
                )}
              </div>

              {/* TAB 1: OUTPUT + INLINE EDIT + HITL APPROVAL */}
              {inspectorTab === "output" && (
                <div className="space-y-3">
                  {generatedReply ? (
                    <>
                      {/* HITL Pause / Approval Banner */}
                      {requireHitlReview && !hitlApproved && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E98636]/45 bg-[#FDF6EE] px-3.5 py-2.5">
                          <div className="flex items-start gap-2 min-w-0">
                            <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" />
                            <div className="text-[11px]">
                              <div className="font-extrabold text-[#9A4B11]">
                                Przystanek kontroli człowieka (HITL)
                              </div>
                              <div className="text-[#4E5866]">
                                Sprawdź treść lub popraw ręcznie, a potem zatwierdź wysyłkę.
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleApproveHitl}
                            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl bg-[#15803D] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#166534] cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Zatwierdź</span>
                          </button>
                        </div>
                      )}

                      {requireHitlReview && hitlApproved && (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Zatwierdzone przez Ciebie - wysyłka odblokowana</span>
                          </span>
                        </div>
                      )}

                      {/* Draft Preview / Edit Toggle */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#5B6472]">
                          {editingDraft ? "Tryb edycji szkicu" : "Podgląd gotowej wiadomości"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingDraft((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
                        >
                          {editingDraft ? (
                            <>
                              <Eye className="h-3 w-3 text-[#A94D0E]" />
                              <span>Podgląd</span>
                            </>
                          ) : (
                            <>
                              <Edit3 className="h-3 w-3 text-[#A94D0E]" />
                              <span>Edytuj szkic</span>
                            </>
                          )}
                        </button>
                      </div>

                      {editingDraft ? (
                        <textarea
                          rows={8}
                          value={generatedReply}
                          onChange={(e) => setGeneratedReply(e.target.value)}
                          className="w-full rounded-xl border border-[#E98636]/50 bg-[#FFFDF9] p-3 text-xs leading-relaxed text-[#20252B] focus:border-[#E98636] focus:outline-none"
                        />
                      ) : (
                        <div className="max-h-[290px] overflow-y-auto overscroll-contain calcu-scrollbar rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5 text-xs leading-relaxed text-[#20252B]">
                          <AssistantMarkdownMessage content={generatedReply} tone="light" />
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex min-h-[225px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#20252B]/16 bg-[#FAF8F4]/70 p-6 text-center">
                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-[#20252B]/10 text-[#E98636] shadow-xs">
                        <Workflow className="h-6 w-6" />
                      </span>
                      <p className="mt-3 text-xs font-extrabold text-[#20252B]">
                        Gotowy na przepływ „{activePreset.name}”
                      </p>
                      <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-[#5B6472]">
                        Wklej zapytanie po lewej i uruchom BLN FLOW. Szkic pojawi się tutaj z opcją ręcznej edycji, podglądem śladu i wysyłką do {mailClientMeta.label} lub WhatsApp.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: PLAIN-ENGLISH TRACE TIMELINE (Gumloop / Make Reasoning style) */}
              {inspectorTab === "trace" && (
                <div className="space-y-2">
                  {traceItems.map((item) => {
                    const meta = statusMeta(item.status);
                    return (
                      <div
                        key={item.step}
                        className="flex items-start gap-3 rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-2.5"
                      >
                        <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${meta.dot}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="text-xs font-extrabold text-[#20252B]">
                              {item.step}. {item.title}
                            </span>
                            <div className="flex items-center gap-1">
                              {item.durationLabel && (
                                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#4E5866] border border-[#20252B]/10 tabular-nums">
                                  {item.durationLabel}
                                </span>
                              )}
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.labelCls}`}
                              >
                                {item.costTag}
                              </span>
                            </div>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-[#5B6472]">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 3: CACHED VARIABLES {x} PILLS (Dify style) */}
              {inspectorTab === "variables" && (
                <div className="space-y-2">
                  <p className="text-[11px] text-[#5B6472]">
                    Zmienne przepływające między krokami BLN FLOW. Kliknij dowolny kafelek, aby skopiować wartość.
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {variablePills.map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        onClick={() => copyText(v.token, v.value)}
                        className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          v.filled
                            ? "border-[#20252B]/12 bg-[#FAF8F4] hover:border-[#E98636]"
                            : "border-dashed border-[#20252B]/18 bg-white"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="rounded-md bg-white border border-[#E98636]/30 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#A94D0E]">
                            {v.token}
                          </span>
                          <span className="text-[9.5px] font-bold text-[#626C7A]">
                            {copiedKey === v.token ? "Skopiowano" : v.sourceStep}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] font-bold text-[#20252B] truncate w-full">
                          {v.value}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 1-Click Dispatch Action Bar */}
            <div className="space-y-2 border-t border-[#20252B]/8 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={emailDispatchHref}
                  target={preferredMail === "mailto" ? undefined : "_blank"}
                  rel={preferredMail === "mailto" ? undefined : "noopener noreferrer"}
                  aria-disabled={!dispatchUnlocked}
                  onClick={(e) => {
                    if (!dispatchUnlocked) e.preventDefault();
                  }}
                  className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white transition ${
                    dispatchUnlocked
                      ? "bg-[#20252B] hover:bg-[#313840]"
                      : "bg-[#20252B]/30 pointer-events-none"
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
                    aria-disabled={!dispatchUnlocked}
                    onClick={(e) => {
                      if (!dispatchUnlocked) e.preventDefault();
                    }}
                    className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white transition ${
                      dispatchUnlocked
                        ? "bg-[#15803D] hover:bg-[#166534]"
                        : "bg-[#15803D]/30 pointer-events-none"
                    }`}
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                )}

                <button
                  type="button"
                  disabled={!generatedReply}
                  onClick={() =>
                    generatedReply && copyText("reply", formatReplyForClientDispatch(generatedReply))
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#20252B] hover:border-[#E98636] disabled:opacity-40 cursor-pointer"
                >
                  {copiedKey === "reply" ? (
                    <Check className="h-3.5 w-3.5 text-[#15803D]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedKey === "reply" ? "OK" : "Kopiuj"}</span>
                </button>
              </div>

              {includeOfferPdfStep && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E98636]/30 bg-[#FDF6EE] px-3 py-2 text-[11px]">
                  <span className="font-semibold text-[#9A4B11]">
                    Dołączasz PDF do maila w {mailClientMeta.shortLabel}?
                  </span>
                  <Link
                    href="/generator-ofert"
                    className="inline-flex items-center gap-1 whitespace-nowrap font-extrabold text-[#20252B] hover:text-[#A94D0E]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#A94D0E]" />
                    <span>Otwórz Generator Ofert PDF</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Local-First Recent Runs History Strip */}
        {history.length > 0 && (
          <div className="rounded-2xl border border-[#20252B]/10 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-[#FAF8F4] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#20252B]">
                <History className="h-3.5 w-3.5 text-[#A94D0E]" />
                <span>Ostatnie przepływy BLN FLOW (lokalnie: {history.length})</span>
              </span>
              {historyOpen ? (
                <ChevronUp className="h-4 w-4 text-[#5B6472]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#5B6472]" />
              )}
            </button>
            {historyOpen && (
              <div className="border-t border-[#20252B]/8 p-3 space-y-2">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => persistHistory([])}
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold text-rose-700 hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Wyczyść historię</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {history.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleRestoreHistory(item)}
                      className="flex flex-col items-start rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-2.5 text-left transition hover:border-[#E98636] hover:bg-white cursor-pointer"
                    >
                      <div className="flex w-full items-center justify-between gap-1 text-[10px] font-bold text-[#626C7A]">
                        <span className="truncate">{item.presetName}</span>
                        <span className="shrink-0 tabular-nums">
                          {formatFlowRunTime(item.createdAt)}
                        </span>
                      </div>
                      <div className="mt-1 truncate w-full text-xs font-extrabold text-[#20252B]">
                        {item.clientName || "Klient bez imienia"}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-[10.5px] text-[#5B6472]">
                        {item.draftReply}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
