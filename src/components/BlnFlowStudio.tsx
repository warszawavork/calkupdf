"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "firebase/auth";
import {
  ArrowDown,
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
  BLN_FLOW_REFINE_ACTIONS,
  BLN_FLOW_TONE_OPTIONS,
  buildBlnFlowTrace,
  buildBlnFlowVariables,
  extractOfferItemsFromAiReply,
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
  type BlnFlowTone,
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
import { stageOfferItemsForNavigation } from "@/lib/calcStorage";
import { formatCurrency } from "@/lib/formatters";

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
  const router = useRouter();
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const companyLabel =
    profileRecord.profile.companyName || profileRecord.profile.name || "Twoja firma";

  // Top mode switcher (Zapier Build | Runs | Settings) + progressive disclosure panels
  const [studioView, setStudioView] = useState<"flow" | "history" | "settings">("flow");
  const [geminiApiKeyInput, setGeminiApiKeyInput] = useState("");
  const [groqApiKeyInput, setGroqApiKeyInput] = useState("");
  const [testingProvider, setTestingProvider] = useState<"gemini" | "groq" | null>(null);
  const [apiKeyTestResult, setApiKeyTestResult] = useState<{
    ok: boolean;
    provider: string;
    message: string;
  } | null>(null);
  const [apiKeysSavedNotice, setApiKeysSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem("calcupdf_bln_flow_api_keys_v1");
        if (raw) {
          const parsed = JSON.parse(raw) as { gemini?: string; groq?: string };
          if (typeof parsed.gemini === "string") setGeminiApiKeyInput(parsed.gemini);
          if (typeof parsed.groq === "string") setGroqApiKeyInput(parsed.groq);
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const handleSaveBlnFlowKeys = () => {
    try {
      localStorage.setItem(
        "calcupdf_bln_flow_api_keys_v1",
        JSON.stringify({
          gemini: geminiApiKeyInput.trim(),
          groq: groqApiKeyInput.trim(),
        })
      );
      setApiKeysSavedNotice("Zapisano klucze API lokalnie dla BLN FLOW.");
      window.setTimeout(() => setApiKeysSavedNotice(null), 2600);
    } catch {
      /* ignore */
    }
  };

  const handleTestBlnFlowKey = async (provider: "gemini" | "groq") => {
    const keyVal = (provider === "gemini" ? geminiApiKeyInput : groqApiKeyInput).trim();
    if (!keyVal) {
      setApiKeyTestResult({
        ok: false,
        provider: provider.toUpperCase(),
        message: `Wklej najpierw klucz API ${provider.toUpperCase()} przed testem.`,
      });
      return;
    }
    setTestingProvider(provider);
    setApiKeyTestResult(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/admin/test-ai-key", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          provider,
          apiKey: keyVal,
          useServerEnv: false,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        model?: string;
      };
      if (res.ok && data.ok) {
        setApiKeyTestResult({
          ok: true,
          provider: provider.toUpperCase(),
          message:
            data.message ||
            `Połączenie OK! Klucz ${provider.toUpperCase()} działa poprawnie${data.model ? ` (${data.model})` : ""}.`,
        });
      } else {
        setApiKeyTestResult({
          ok: false,
          provider: provider.toUpperCase(),
          message: data.error || data.message || "Test klucza nie powiódł się.",
        });
      }
    } catch (err) {
      setApiKeyTestResult({
        ok: false,
        provider: provider.toUpperCase(),
        message: err instanceof Error ? err.message : "Błąd sieci podczas testu klucza.",
      });
    } finally {
      setTestingProvider(null);
    }
  };
  const [commandDrawerOpen, setCommandDrawerOpen] = useState(false);
  const [contactEditorOpen, setContactEditorOpen] = useState(false);

  // Active flow preset & natural command bar
  const [activePresetId, setActivePresetId] = useState<BlnFlowPresetId>("quote_pdf");
  const [commandInput, setCommandInput] = useState("");
  const [commandFeedback, setCommandFeedback] = useState<string | null>(null);

  // Workflow settings & conditional routing
  const [branchMode, setBranchMode] = useState<BlnFlowBranchMode>("auto_conditional");
  const [tone, setTone] = useState<BlnFlowTone>("friendly");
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
  const [refiningId, setRefiningId] = useState<string | null>(null);
  const [stepStatuses, setStepStatuses] = useState<Record<number, BlnFlowStepStatus>>(INITIAL_STEPS);
  const [generatedReply, setGeneratedReply] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState(false);
  const [hitlApproved, setHitlApproved] = useState(false);
  const [generationMs, setGenerationMs] = useState<number | null>(null);
  const [inspectorTab, setInspectorTab] = useState<BlnFlowInspectorTab>("output");
  const [runError, setRunError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Local-First recent runs history
  const [history, setHistory] = useState<BlnFlowHistoryEntry[]>([]);

  useEffect(() => {
    try {
      const savedMail = localStorage.getItem(
        PREFERRED_MAIL_CLIENT_STORAGE_KEY
      ) as PreferredMailClient | null;
      if (savedMail && MAIL_CLIENT_OPTIONS.some((o) => o.id === savedMail)) {
        setPreferredMail(savedMail);
      }
    } catch {
      /* ignore */
    }
    try {
      const rawHist = localStorage.getItem(BLN_FLOW_HISTORY_STORAGE_KEY);
      if (rawHist) setHistory(sanitizeBlnFlowHistory(JSON.parse(rawHist)));
    } catch {
      /* ignore */
    }
    try {
      const rawTpl = localStorage.getItem(BLN_FLOW_CUSTOM_TEMPLATES_STORAGE_KEY);
      if (rawTpl) setCustomTemplates(sanitizeBlnFlowCustomTemplates(JSON.parse(rawTpl)));
    } catch {
      /* ignore */
    }
  }, []);

  const persistHistory = (next: BlnFlowHistoryEntry[]) => {
    setHistory(next);
    try {
      localStorage.setItem(BLN_FLOW_HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const persistCustomTemplates = (next: BlnFlowCustomTemplate[]) => {
    setCustomTemplates(next);
    try {
      localStorage.setItem(BLN_FLOW_CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(next));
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

  const activeToneMeta = useMemo(
    () => BLN_FLOW_TONE_OPTIONS.find((t) => t.id === tone) ?? BLN_FLOW_TONE_OPTIONS[1],
    [tone]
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
    if (preferCalcBot && calcBot) setSelectedBotId(calcBot.id);
    else if (!preferCalcBot && replyBot) setSelectedBotId(replyBot.id);
  };

  const handleApplyPreset = (preset: BlnFlowPreset) => {
    setActivePresetId(preset.id);
    setBranchMode(preset.preferCalcBot ? "with_calculation" : "without_calculation");
    applyBotPreference(preset.preferCalcBot);
    setIncludeOfferPdfStep(preset.includeOfferPdf);
    setIncludeWhatsAppStep(preset.includeWhatsApp);
    setRequireHitlReview(preset.requireHitlReview);
    setMailSubject(`${preset.defaultSubjectPrefix} - ${companyLabel}`);
    setCommandFeedback(`Wczytano szablon „${preset.name}”.`);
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
    persistCustomTemplates(sanitizeBlnFlowCustomTemplates([nextItem, ...customTemplates]));
    setCustomTemplateName("");
    setSaveTemplateOpen(false);
    setActivePresetId("custom");
    setCommandFeedback(`Zapisano szablon „${nextItem.name}”.`);
  };

  const handleLoadCustomTemplate = (tpl: BlnFlowCustomTemplate) => {
    setActivePresetId("custom");
    setBranchMode(tpl.branchMode);
    setIncludeOfferPdfStep(tpl.includeOfferPdf);
    setIncludeWhatsAppStep(tpl.includeWhatsApp);
    setRequireHitlReview(tpl.requireHitlReview);
    handleSelectMailClient(tpl.mailClient);
    if (tpl.subjectPrefix) setMailSubject(tpl.subjectPrefix);
    setCommandFeedback(`Wczytano Twój szablon „${tpl.name}”.`);
  };

  const runNaturalCommand = (raw: string) => {
    const res = parseBlnFlowNaturalCommand(raw, {
      preferCalcBot: routeResolution.useCalculation,
      includeOfferPdf: includeOfferPdfStep,
      includeWhatsApp: includeWhatsAppStep,
      requireHitlReview,
      mailClient: preferredMail,
    });
    if (typeof res.next.preferCalcBot === "boolean") {
      setBranchMode(res.next.preferCalcBot ? "with_calculation" : "without_calculation");
      applyBotPreference(res.next.preferCalcBot);
    }
    if (typeof res.next.includeOfferPdf === "boolean") setIncludeOfferPdfStep(res.next.includeOfferPdf);
    if (typeof res.next.includeWhatsApp === "boolean") setIncludeWhatsAppStep(res.next.includeWhatsApp);
    if (typeof res.next.requireHitlReview === "boolean") setRequireHitlReview(res.next.requireHitlReview);
    if (res.next.mailClient) handleSelectMailClient(res.next.mailClient);
    if (res.matchedPresetId) setActivePresetId(res.matchedPresetId);
    setCommandFeedback(
      res.summaryChanges.length > 0
        ? `Ułożono (0 AI): ${res.summaryChanges.join(" · ")}.`
        : "Gotowe - wklej wiadomość w Kroku 1 i kliknij Uruchom."
    );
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
    setInspectorTab("output");
  };

  const executeAiPrompt = async (promptText: string, mode: "run" | "refine", refineId?: string) => {
    setRunError(null);
    if (mode === "run") {
      setRunning(true);
      setGeneratedReply(null);
      setEditingDraft(false);
      setHitlApproved(!requireHitlReview);
      setGenerationMs(null);
      setInspectorTab("output");
      setStepStatuses({ 1: "done", 2: "done", 3: "done", 4: "running", 5: "idle", 6: "idle" });
    } else {
      setRefiningId(refineId ?? "refine");
    }

    const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      const token = await user.getIdToken();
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
        if (mode === "run") setStepStatuses((prev) => ({ ...prev, 4: "error" }));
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
      if (requireHitlReview) setHitlApproved(false);

      if (mode === "run") {
        persistHistory(
          appendBlnFlowHistory(history, {
            presetName: routeResolution.useCalculation ? "Z Kalkulacją" : "Bez kalkulacji",
            clientName: effectiveName,
            botName: activeBot?.name || "Asystent AI",
            incomingText: incomingText.trim(),
            draftReply: replyText,
            phone: effectivePhone,
            email: effectiveEmail,
            subject: mailSubject,
            durationMs: elapsedMs,
          })
        );
      }
    } catch {
      if (mode === "run") setStepStatuses((prev) => ({ ...prev, 4: "error" }));
      setRunError("Błąd sieci podczas uruchamiania BLN FLOW.");
    } finally {
      setRunning(false);
      setRefiningId(null);
    }
  };

  const handleRunFlow = async () => {
    const trimmed = incomingText.trim();
    if (!trimmed) {
      setRunError("Wklej najpierw wiadomość od klienta w Kroku 1.");
      inputRef.current?.focus();
      return;
    }
    const contactHint = [
      effectiveName ? `Imię klienta: ${effectiveName}` : "",
      effectivePhone ? `Telefon: ${effectivePhone}` : "",
      effectiveEmail ? `E-mail: ${effectiveEmail}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    const routeDirective = routeResolution.useCalculation
      ? "Wykonaj wycenę / kalkulację pozycji na podstawie bazy wiedzy. Każdą wycenianą pozycję wypisz w osobnej linii w formacie: - Nazwa pozycji - kwota zł netto (VAT 23%). Na końcu podaj podsumowanie i wskaż brakujące parametry jeśli występują."
      : "Przygotuj zwięzłą, gotową odpowiedź do klienta zgodnie ze skryptem i bazą wiedzy (bez rozbudowanej tabeli kosztorysowej).";

    const promptText = [
      contactHint ? `Wiadomość od klienta (${contactHint}):` : "Wiadomość od klienta:",
      trimmed,
      "",
      routeDirective,
      activeToneMeta.promptHint,
    ].join("\n");

    await executeAiPrompt(promptText, "run");
  };

  const handleRefineDraft = async (action: (typeof BLN_FLOW_REFINE_ACTIONS)[number]) => {
    if (!generatedReply || running || refiningId) return;
    const promptText = `Oto obecny szkic odpowiedzi dla klienta:\n\n${generatedReply}\n\nZadanie: ${action.instruction}\nZwróć wyłącznie gotową, poprawioną treść wiadomości.`;
    await executeAiPrompt(promptText, "refine", action.id);
  };

  const handleApproveHitl = () => {
    setHitlApproved(true);
    setEditingDraft(false);
    setStepStatuses((prev) => ({ ...prev, 5: "done", 6: "done" }));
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
    setStudioView("flow");
  };

  const copyText = (key: string, text: string) => {
    if (!navigator.clipboard || !text) return;
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const dispatchUnlocked = Boolean(generatedReply) && (!requireHitlReview || hitlApproved);

  const extractedOfferItems = useMemo(
    () => (generatedReply ? extractOfferItemsFromAiReply(generatedReply) : []),
    [generatedReply]
  );

  const extractedOfferNetSum = useMemo(
    () => extractedOfferItems.reduce((acc, item) => acc + item.quantity * item.netPrice, 0),
    [extractedOfferItems]
  );

  const handleLoadItemsToOfferGenerator = () => {
    if (extractedOfferItems.length === 0) return;
    stageOfferItemsForNavigation(extractedOfferItems);
    router.push("/generator-ofert");
  };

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

  const stepBadge = (st: BlnFlowStepStatus, fallback: string) => {
    if (st === "done") return { label: "Gotowe", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" };
    if (st === "running") return { label: "Pracuje...", cls: "bg-[#FDF3E8] text-[#9A4B11] border-[#E98636]/40 animate-pulse" };
    if (st === "waiting_review") return { label: "Czeka na OK", cls: "bg-[#FDF3E8] text-[#9A4B11] border-[#E98636]/50" };
    if (st === "error") return { label: "Błąd", cls: "bg-rose-50 text-rose-700 border-rose-200" };
    return { label: fallback, cls: "bg-[#FAF8F4] text-[#5B6472] border-[#20252B]/10" };
  };

  return (
    <section aria-label="BLN FLOW - Przeplyw informacji AI" className="space-y-3">
      {/* 1. ULTRA-SLIM TOP WORKFLOW BAR (Zapier Workflows + Activepieces style) */}
      <div className="rounded-3xl border border-[#20252B]/10 bg-white px-4 py-3 sm:px-5 shadow-[0_12px_30px_-24px_rgba(32,37,43,0.16)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Brand + Live Protection Pill */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDF3E8] border border-[#E98636]/35 text-[#A94D0E]">
              <Workflow className="h-4.5 w-4.5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight text-[#20252B]">
                  BLN FLOW
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span>0 AI przed startem</span>
                </span>
              </div>
              <p className="text-[11px] text-[#5B6472]">
                Wizualny przepływ: Wiadomość -&gt; Dane -&gt; Warunek -&gt; Szkic AI -&gt; Wysyłka
              </p>
            </div>
          </div>

          {/* Right: Zapier-Style View Switcher + 1-Sentence Co-Builder Toggle */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCommandDrawerOpen((v) => !v)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                commandDrawerOpen
                  ? "border-[#E98636] bg-[#FDF3E8] text-[#9A4B11]"
                  : "border-[#20252B]/12 bg-[#FAF8F4] text-[#4E5866] hover:border-[#E98636]/50 hover:text-[#20252B]"
              }`}
            >
              <Wand2 className="h-3.5 w-3.5 text-[#A94D0E]" />
              <span>Ułóż 1 zdaniem</span>
              {commandDrawerOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>

            <div className="inline-flex rounded-full border border-[#20252B]/10 bg-[#FAF8F4] p-0.5">
              <button
                type="button"
                onClick={() => setStudioView("flow")}
                className={`inline-flex min-h-[30px] items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                  studioView === "flow"
                    ? "bg-white text-[#20252B] shadow-2xs ring-1 ring-[#20252B]/10"
                    : "text-[#5B6472] hover:text-[#20252B]"
                }`}
              >
                <Workflow className="h-3 w-3 text-[#A94D0E]" />
                <span>Przepływ</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioView("history")}
                className={`inline-flex min-h-[30px] items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                  studioView === "history"
                    ? "bg-white text-[#20252B] shadow-2xs ring-1 ring-[#20252B]/10"
                    : "text-[#5B6472] hover:text-[#20252B]"
                }`}
              >
                <History className="h-3 w-3 text-[#A94D0E]" />
                <span>Historia ({history.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioView("settings")}
                className={`inline-flex min-h-[30px] items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                  studioView === "settings"
                    ? "bg-[#20252B] text-[#F2D078] shadow-2xs"
                    : "text-[#5B6472] hover:text-[#20252B]"
                }`}
              >
                <ShieldCheck className="h-3 w-3" />
                <span>Ustawienia API</span>
              </button>
            </div>
          </div>
        </div>

        {/* Compact Preset & Custom Templates Pill Row */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#20252B]/6 pt-2">
          <span className="text-[10.5px] font-bold text-[#626C7A] mr-0.5">Szablon:</span>
          {BLN_FLOW_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                  active
                    ? "bg-[#FDF3E8] text-[#9A4B11] ring-1 ring-[#E98636]/50"
                    : "border border-[#20252B]/10 bg-[#FAF8F4] text-[#4E5866] hover:bg-white hover:text-[#20252B]"
                }`}
              >
                {preset.name}
              </button>
            );
          })}

          {customTemplates.map((tpl) => (
            <span
              key={tpl.id}
              className="inline-flex items-center gap-1 rounded-full border border-[#1F4E4A]/25 bg-[#F3F8F7] pl-2.5 pr-1 py-0.5 text-[11px] font-bold text-[#1F4E4A]"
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
                onClick={() => persistCustomTemplates(customTemplates.filter((t) => t.id !== tpl.id))}
                aria-label={`Usuń szablon ${tpl.name}`}
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#1F4E4A]/70 hover:bg-[#1F4E4A]/15 cursor-pointer"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}

          {!saveTemplateOpen && customTemplates.length < BLN_FLOW_MAX_CUSTOM_TEMPLATES && (
            <button
              type="button"
              onClick={() => setSaveTemplateOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#20252B]/25 bg-white px-2.5 py-1 text-[11px] font-bold text-[#4E5866] hover:border-[#E98636] hover:text-[#9A4B11] cursor-pointer"
            >
              <Plus className="h-3 w-3 text-[#E98636]" />
              <span>Zapisz mój</span>
            </button>
          )}

          {saveTemplateOpen && (
            <form
              onSubmit={handleSaveCustomTemplate}
              className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#E98636]/45 bg-[#FDF9F3] px-2 py-0.5"
            >
              <input
                type="text"
                value={customTemplateName}
                onChange={(e) => setCustomTemplateName(e.target.value)}
                maxLength={48}
                placeholder="Nazwa szablonu..."
                className="w-36 bg-transparent px-1.5 py-0.5 text-[11px] text-[#20252B] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-full bg-[#20252B] px-2.5 py-0.5 text-[10.5px] font-extrabold text-white hover:bg-[#A94D0E] cursor-pointer"
              >
                <Save className="h-2.5 w-2.5 text-[#E98636]" />
                <span>Zapisz</span>
              </button>
              <button
                type="button"
                onClick={() => setSaveTemplateOpen(false)}
                className="px-1 text-[10.5px] font-bold text-[#5B6472] cursor-pointer"
              >
                Anuluj
              </button>
            </form>
          )}

          {commandFeedback && (
            <span className="ml-auto text-[11px] font-bold text-[#1F4E4A]">{commandFeedback}</span>
          )}
        </div>

        {/* Collapsible 1-Sentence Co-Builder Drawer (Progressive Disclosure) */}
        {commandDrawerOpen && (
          <div className="space-y-2 border-t border-[#20252B]/8 pt-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (commandInput.trim()) runNaturalCommand(commandInput);
              }}
              className="flex flex-col gap-2 rounded-2xl border border-[#E98636]/35 bg-[#FDF9F3] p-1.5 sm:flex-row sm:items-center"
            >
              <div className="flex flex-1 min-w-0 items-center gap-2 pl-2">
                <Wand2 className="h-3.5 w-3.5 shrink-0 text-[#A94D0E]" />
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder="Np. „Policz wycenę z cennika, włącz ofertę PDF i otwórz Outlook”..."
                  className="w-full bg-transparent py-1 text-xs text-[#20252B] placeholder:text-[#7A828E] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[32px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-1 text-xs font-extrabold text-white hover:bg-[#A94D0E] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#E98636]" />
                <span>Zastosuj (0 AI)</span>
              </button>
            </form>
            <div className="flex flex-wrap items-center gap-1.5">
              {BLN_FLOW_QUICK_COMMANDS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    setCommandInput(chip.command);
                    runNaturalCommand(chip.command);
                  }}
                  className="rounded-full border border-[#20252B]/10 bg-[#FAF8F4] px-2.5 py-0.5 text-[10.5px] font-bold text-[#4E5866] hover:border-[#E98636] hover:text-[#20252B] cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. API SETTINGS VIEW (Gemini & Groq Keys + Live Test) */}
      {studioView === "settings" ? (
        <div className="rounded-3xl border border-[#D4AF37]/30 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.16)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-4">
            <div>
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                BLN FLOW · Konfiguracja silników AI
              </p>
              <h3 className="mt-0.5 text-base sm:text-lg font-extrabold text-[#20252B]">
                Klucze API i test połączenia (Gemini &amp; Groq)
              </h3>
              <p className="mt-0.5 text-xs text-[#5B6472]">
                Wklej własne klucze API i przetestuj je 1 kliknięciem przed uruchomieniem przepływu.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveBlnFlowKeys}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#20252B] px-4 py-2 text-xs font-extrabold text-[#F2D078] transition hover:bg-[#A94D0E] hover:text-white cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Zapisz klucze</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Gemini Key Card */}
            <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#20252B]">
                  1. Klucz API Gemini (Google AI Studio)
                </span>
                <span className="rounded-full bg-white border border-[#20252B]/10 px-2 py-0.5 text-[10px] font-bold text-[#1F4E4A]">
                  Główny
                </span>
              </div>
              <input
                type="password"
                value={geminiApiKeyInput}
                onChange={(e) => setGeminiApiKeyInput(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-mono text-[#20252B] focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="button"
                disabled={testingProvider !== null}
                onClick={() => void handleTestBlnFlowKey("gemini")}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/15 bg-white px-3.5 py-1.5 text-xs font-bold text-[#20252B] transition hover:border-[#A94D0E] hover:text-[#A94D0E] disabled:opacity-50 cursor-pointer"
              >
                {testingProvider === "gemini" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#A94D0E]" />
                )}
                <span>{testingProvider === "gemini" ? "Testuję Gemini..." : "Testuj klucz Gemini"}</span>
              </button>
            </div>

            {/* Groq Key Card */}
            <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#20252B]">
                  2. Klucz API Groq (Zapasowy / Ultra-szybki)
                </span>
                <span className="rounded-full bg-white border border-[#20252B]/10 px-2 py-0.5 text-[10px] font-bold text-[#A94D0E]">
                  Failover
                </span>
              </div>
              <input
                type="password"
                value={groqApiKeyInput}
                onChange={(e) => setGroqApiKeyInput(e.target.value)}
                placeholder="gsk_..."
                className="w-full rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-mono text-[#20252B] focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="button"
                disabled={testingProvider !== null}
                onClick={() => void handleTestBlnFlowKey("groq")}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/15 bg-white px-3.5 py-1.5 text-xs font-bold text-[#20252B] transition hover:border-[#1F4E4A] hover:text-[#1F4E4A] disabled:opacity-50 cursor-pointer"
              >
                {testingProvider === "groq" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#1F4E4A]" />
                )}
                <span>{testingProvider === "groq" ? "Testuję Groq..." : "Testuj klucz Groq"}</span>
              </button>
            </div>
          </div>

          {apiKeysSavedNotice && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#1F4E4A]/25 bg-[#E9F3F1] px-4 py-2.5 text-xs font-bold text-[#1F4E4A]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{apiKeysSavedNotice}</span>
            </div>
          )}

          {apiKeyTestResult && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
                apiKeyTestResult.ok
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              <strong>[{apiKeyTestResult.provider}]</strong> {apiKeyTestResult.message}
            </div>
          )}
        </div>
      ) : studioView === "history" ? (
        <div className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#20252B]">
                Ostatnie uruchomienia BLN FLOW (zapisane lokalnie)
              </h3>
              <p className="text-xs text-[#5B6472]">
                Kliknij dowolny wpis, aby wczytać dane klienta i szkic z powrotem do edytora.
              </p>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => persistHistory([])}
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                <span>Wyczyść historię</span>
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#20252B]/15 bg-[#FAF8F4] p-8 text-center">
              <History className="mx-auto h-7 w-7 text-[#A94D0E]/60" />
              <p className="mt-2 text-xs font-extrabold text-[#20252B]">Brak zapisanych uruchomień</p>
              <p className="mt-1 text-[11px] text-[#5B6472]">
                Po pierwszym uruchomieniu BLN FLOW historia pojawi się tutaj automatycznie.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleRestoreHistory(item)}
                  className="flex flex-col items-start rounded-2xl border border-[#20252B]/10 bg-[#FCFBF8] p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#E98636] hover:bg-white cursor-pointer"
                >
                  <div className="flex w-full items-center justify-between gap-2 text-[10.5px] font-bold">
                    <span className="rounded-full bg-[#FDF3E8] px-2 py-0.5 text-[#9A4B11]">
                      {item.presetName}
                    </span>
                    <span className="text-[#626C7A] tabular-nums">
                      {formatFlowRunTime(item.createdAt)}
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-extrabold text-[#20252B] truncate w-full">
                    {item.clientName || "Klient bez imienia"}
                  </div>
                  <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-[#5B6472]">
                    {item.draftReply}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* 3. MAIN ACTIVEPIECES-STYLE VISUAL FLOW + OUTPUT-FIRST RIGHT WORKSPACE */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          {/* LEFT COLUMN (lg:col-span-5): Airy Vertical Dot-Grid Information Flow Spine */}
          <div
            className="lg:col-span-5 rounded-3xl border border-[#20252B]/10 p-4 sm:p-5 lg:max-h-[calc(100vh-8.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar"
            style={{
              backgroundImage: "radial-gradient(rgba(32, 37, 43, 0.11) 1px, transparent 1px)",
              backgroundSize: "16px 16px",
              backgroundColor: "#FCFBF8",
            }}
          >
            {/* STEP 1: WEJŚCIE */}
            <div className="rounded-2xl border border-[#20252B]/12 bg-white p-3.5 shadow-[0_6px_18px_-14px_rgba(32,37,43,0.2)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#FDF3E8] text-[#A94D0E]">
                    <MessageSquare className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-[#20252B]">
                      1. Wiadomość od klienta
                    </div>
                    <div className="text-[10px] text-[#5B6472]">E-mail, WhatsApp, OLX, Telegram</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIncomingText(activePreset.sampleMessage)}
                    className="rounded-full bg-[#FAF8F4] border border-[#20252B]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#A94D0E] hover:border-[#E98636] cursor-pointer"
                  >
                    Przykład
                  </button>
                  {(incomingText || generatedReply) && (
                    <button
                      type="button"
                      onClick={handleResetFlow}
                      title="Wyczyść przepływ"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#FAF8F4] text-[#5B6472] hover:text-[#20252B] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <textarea
                ref={inputRef}
                id="blnflow-input"
                rows={3}
                value={incomingText}
                onChange={(e) => setIncomingText(e.target.value)}
                placeholder="Wklej zapytanie klienta - kolejne bloki zaktualizują się na żywo..."
                className="w-full rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] p-2.5 text-xs leading-relaxed text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
              />
            </div>

            {/* VERTICAL CONNECTOR 1 -> 2 */}
            <div className="flex flex-col items-center py-1">
              <div className="h-3 w-px bg-[#20252B]/20" />
              <span className="rounded-full border border-[#20252B]/10 bg-white px-2 py-0.5 text-[9.5px] font-bold text-[#5B6472] shadow-2xs">
                {incomingText.trim() ? `${incomingText.trim().length} znaków` : "Czeka na tekst"}
              </span>
              <ArrowDown className="h-3.5 w-3.5 text-[#A94D0E]/70" />
            </div>

            {/* STEP 2: LOKALNY EKSTRAKTOR (0 AI) + INLINE POPOVER EDIT */}
            <div className="rounded-2xl border border-[#20252B]/12 bg-white p-3.5 shadow-[0_6px_18px_-14px_rgba(32,37,43,0.2)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-[#15803D]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-[#20252B]">
                      2. Ekstraktor kontaktu
                    </div>
                    <div className="text-[10px] text-[#5B6472]">Lokalnie · 0 zużycia AI</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setContactEditorOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#20252B]/10 bg-[#FAF8F4] px-2 py-0.5 text-[10px] font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
                >
                  <span>{contactEditorOpen ? "Zwiń" : "Edytuj"}</span>
                  {contactEditorOpen ? (
                    <ChevronUp className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </button>
              </div>

              {/* Live Extracted Contact Pills */}
              <div className="flex flex-wrap gap-1.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                    effectiveName
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-[#FAF8F4] text-[#7A828E] border border-[#20252B]/8"
                  }`}
                >
                  Imię: {effectiveName || "brak"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                    effectivePhone
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-[#FAF8F4] text-[#7A828E] border border-[#20252B]/8"
                  }`}
                >
                  Tel: {effectivePhone || "brak"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                    effectiveEmail
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-[#FAF8F4] text-[#7A828E] border border-[#20252B]/8"
                  }`}
                >
                  Mail: {effectiveEmail || "brak"}
                </span>
              </div>

              {contactEditorOpen && (
                <div className="grid grid-cols-1 gap-1.5 border-t border-[#20252B]/8 pt-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={manualName || detected.name}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Imię klienta"
                    className="rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="tel"
                    value={manualPhone || detected.phoneRaw}
                    onChange={(e) => setManualPhone(e.target.value)}
                    placeholder="Tel. WhatsApp"
                    className="rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="email"
                    value={manualEmail || detected.email}
                    onChange={(e) => setManualEmail(e.target.value)}
                    placeholder="E-mail klienta"
                    className="rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={mailSubject}
                    onChange={(e) => setMailSubject(e.target.value)}
                    placeholder="Temat e-maila"
                    className="rounded-lg border border-[#20252B]/14 bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* VERTICAL CONNECTOR 2 -> 3 */}
            <div className="flex flex-col items-center py-1">
              <div className="h-3 w-px bg-[#20252B]/20" />
              <ArrowDown className="h-3.5 w-3.5 text-[#A94D0E]/70" />
            </div>

            {/* STEP 3: ACTIVEPIECES-STYLE VISUAL CONDITIONAL FORK */}
            <div className="rounded-2xl border border-[#E98636]/35 bg-white p-3.5 shadow-[0_6px_18px_-14px_rgba(233,134,54,0.22)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#FDF3E8] text-[#A94D0E]">
                    <GitBranch className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-[#20252B]">
                      3. Warunek ścieżki
                    </div>
                    <div className="text-[10px] text-[#5B6472]">
                      Czy podłączyć Asystenta Kalkulacji?
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBranchMode("auto_conditional")}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold transition cursor-pointer ${
                    branchMode === "auto_conditional"
                      ? "bg-[#FDF3E8] text-[#9A4B11] ring-1 ring-[#E98636]/50"
                      : "bg-[#FAF8F4] text-[#5B6472] border border-[#20252B]/10 hover:text-[#20252B]"
                  }`}
                >
                  Auto (JEŚLI -&gt; TO)
                </button>
              </div>

              {/* Visual 2-Branch Fork Pills */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBranchMode("without_calculation")}
                  className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition cursor-pointer ${
                    !routeResolution.useCalculation
                      ? "border-[#E98636] bg-[#FFFBF5] ring-1 ring-[#E98636]/30"
                      : "border-[#20252B]/10 bg-[#FAF8F4]/70 opacity-65 hover:opacity-100"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-[11px] font-extrabold text-[#20252B]">
                      Bez kalkulacji
                    </span>
                    {!routeResolution.useCalculation && (
                      <span className="h-2 w-2 rounded-full bg-[#E98636]" />
                    )}
                  </div>
                  <span className="mt-0.5 text-[10px] text-[#5B6472]">
                    Szybka odpowiedź wg skryptu
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBranchMode("with_calculation")}
                  className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition cursor-pointer ${
                    routeResolution.useCalculation
                      ? "border-[#1F4E4A] bg-[#F3F8F7] ring-1 ring-[#1F4E4A]/30"
                      : "border-[#20252B]/10 bg-[#FAF8F4]/70 opacity-65 hover:opacity-100"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-[11px] font-extrabold text-[#1F4E4A]">
                      Z Kalkulacją
                    </span>
                    {routeResolution.useCalculation && (
                      <span className="h-2 w-2 rounded-full bg-[#1F4E4A]" />
                    )}
                  </div>
                  <span className="mt-0.5 text-[10px] text-[#4E5866]">
                    Wycena netto / VAT / brutto
                  </span>
                </button>
              </div>

              <div className="rounded-lg bg-[#FAF8F4] px-2.5 py-1.5 text-[10.5px] font-semibold text-[#4E5866]">
                {routeResolution.reason}
              </div>
            </div>

            {/* VERTICAL CONNECTOR 3 -> 4 */}
            <div className="flex flex-col items-center py-1">
              <div className="h-3 w-px bg-[#20252B]/20" />
              <span
                className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold shadow-2xs ${
                  routeResolution.useCalculation
                    ? "border-[#1F4E4A]/30 bg-[#F3F8F7] text-[#1F4E4A]"
                    : "border-[#E98636]/35 bg-[#FDF3E8] text-[#9A4B11]"
                }`}
              >
                {routeResolution.useCalculation ? "Ścieżka: Z Kalkulacją" : "Ścieżka: Bez kalkulacji"}
              </span>
              <ArrowDown className="h-3.5 w-3.5 text-[#A94D0E]/70" />
            </div>

            {/* STEP 4: SILNIK AI + TON + RUN BUTTON */}
            <div className="rounded-2xl border border-[#20252B]/12 bg-white p-3.5 shadow-[0_6px_18px_-14px_rgba(32,37,43,0.2)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
                    {routeResolution.useCalculation ? (
                      <Calculator className="h-3.5 w-3.5" />
                    ) : (
                      <Bot className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-[#20252B]">
                      4. {activeBot?.name || "Asystent AI"}
                    </div>
                    <button
                      type="button"
                      onClick={onOpenKnowledge}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-[#A94D0E] hover:underline cursor-pointer"
                    >
                      <Database className="h-2.5 w-2.5" />
                      <span>Wiedza: {knowledgeSummary}</span>
                    </button>
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold ${
                    stepBadge(stepStatuses[4] ?? "idle", "1 AI").cls
                  }`}
                >
                  {stepBadge(stepStatuses[4] ?? "idle", "1 AI").label}
                </span>
              </div>

              {/* Clean Tone Segmented Chips */}
              <div className="flex items-center justify-between gap-1.5 rounded-xl bg-[#FAF8F4] p-1">
                {BLN_FLOW_TONE_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTone(t.id)}
                    className={`flex-1 rounded-lg px-2 py-1 text-[10.5px] font-extrabold transition cursor-pointer ${
                      tone === t.id
                        ? "bg-white text-[#20252B] shadow-2xs ring-1 ring-[#20252B]/10"
                        : "text-[#5B6472] hover:text-[#20252B]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {runError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-700">
                  {runError}
                </div>
              )}

              <button
                type="button"
                disabled={running}
                onClick={() => void handleRunFlow()}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white shadow-[0_12px_22px_-12px_rgba(32,37,43,0.6)] transition hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
              >
                {running ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E98636]" />
                    <span>BLN FLOW generuje szkic...</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 text-[#E98636]" />
                    <span>Uruchom BLN FLOW (1 zapytanie AI)</span>
                  </>
                )}
              </button>
            </div>

            {/* VERTICAL CONNECTOR 4 -> 5 */}
            <div className="flex flex-col items-center py-1">
              <div className="h-3 w-px bg-[#20252B]/20" />
              <ArrowDown className="h-3.5 w-3.5 text-[#A94D0E]/70" />
            </div>

            {/* STEP 5: KONTROLA (HITL) I KANAŁY WYSYŁKI */}
            <div className="rounded-2xl border border-[#20252B]/12 bg-white p-3.5 shadow-[0_6px_18px_-14px_rgba(32,37,43,0.2)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#FAF8F4] text-[#20252B]">
                    <Send className="h-3.5 w-3.5 text-[#A94D0E]" />
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-[#20252B]">
                      5. Kontrola i kanały wyjścia
                    </div>
                    <div className="text-[10px] text-[#5B6472]">
                      {mailClientMeta.shortLabel}
                      {includeWhatsAppStep ? " · WhatsApp" : ""}
                      {includeOfferPdfStep ? " · Oferta PDF" : ""}
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold ${
                    stepBadge(stepStatuses[5] ?? "idle", requireHitlReview ? "HITL" : "Auto").cls
                  }`}
                >
                  {stepBadge(stepStatuses[5] ?? "idle", requireHitlReview ? "HITL" : "Auto").label}
                </span>
              </div>

              {/* Inline toggles */}
              <div className="flex flex-wrap gap-2 text-[11px] font-bold text-[#4E5866]">
                <label className="inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/10 bg-[#FAF8F4] px-2.5 py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requireHitlReview}
                    onChange={(e) => setRequireHitlReview(e.target.checked)}
                    className="accent-[#E98636]"
                  />
                  <span className="text-[#20252B]">Moje OK</span>
                </label>
                <label className="inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/10 bg-[#FAF8F4] px-2.5 py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeWhatsAppStep}
                    onChange={(e) => setIncludeWhatsAppStep(e.target.checked)}
                    className="accent-[#E98636]"
                  />
                  <span>WhatsApp</span>
                </label>
                <label className="inline-flex items-center gap-1.5 rounded-full border border-[#20252B]/10 bg-[#FAF8F4] px-2.5 py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeOfferPdfStep}
                    onChange={(e) => setIncludeOfferPdfStep(e.target.checked)}
                    className="accent-[#E98636]"
                  />
                  <span>Oferta PDF</span>
                </label>
              </div>

              {/* Default Mail Client Compact Pills */}
              <div className="flex flex-wrap items-center gap-1 border-t border-[#20252B]/6 pt-2">
                <span className="text-[10px] font-bold text-[#626C7A] mr-1">Poczta:</span>
                {MAIL_CLIENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectMailClient(opt.id)}
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition cursor-pointer ${
                      preferredMail === opt.id
                        ? "bg-[#FDF3E8] text-[#9A4B11] ring-1 ring-[#E98636]/45"
                        : "bg-[#FAF8F4] text-[#5B6472] hover:text-[#20252B]"
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (lg:col-span-7): Output-First Result, Quick Refine & 1-Click Dispatch */}
          <div className="lg:col-span-7 flex flex-col justify-between rounded-3xl border border-[#20252B]/10 bg-white p-4 sm:p-6 shadow-[0_14px_34px_-26px_rgba(32,37,43,0.16)] space-y-4 lg:max-h-[calc(100vh-8.5rem)] lg:overflow-y-auto lg:overscroll-contain calcu-scrollbar">
            <div className="space-y-4">
              {/* Segmented Inspector Switch */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 pb-3">
                <div className="inline-flex rounded-full border border-[#20252B]/10 bg-[#FAF8F4] p-0.5">
                  {[
                    { id: "output" as const, label: "Wynik", icon: <Sparkles className="h-3 w-3" /> },
                    { id: "trace" as const, label: "Ślad (6)", icon: <Clock className="h-3 w-3" /> },
                    {
                      id: "variables" as const,
                      label: `Zmienne (${detectedFieldsCount})`,
                      icon: <Layers className="h-3 w-3" />,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInspectorTab(tab.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                        inspectorTab === tab.id
                          ? "bg-white text-[#20252B] shadow-2xs ring-1 ring-[#20252B]/10"
                          : "text-[#5B6472] hover:text-[#20252B]"
                      }`}
                    >
                      <span className={inspectorTab === tab.id ? "text-[#A94D0E]" : ""}>
                        {tab.icon}
                      </span>
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {generationMs !== null && (
                    <span className="rounded-full bg-[#FAF8F4] border border-[#20252B]/10 px-2.5 py-0.5 text-[10.5px] font-bold text-[#4E5866] tabular-nums">
                      {(generationMs / 1000).toFixed(1)} s
                    </span>
                  )}
                  {generatedReply && (
                    <button
                      type="button"
                      onClick={() => setEditingDraft((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#20252B]/12 bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
                    >
                      {editingDraft ? (
                        <>
                          <Eye className="h-3 w-3 text-[#A94D0E]" />
                          <span>Podgląd</span>
                        </>
                      ) : (
                        <>
                          <Edit3 className="h-3 w-3 text-[#A94D0E]" />
                          <span>Edytuj</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* TAB 1: OUTPUT */}
              {inspectorTab === "output" && (
                <div className="space-y-3">
                  {generatedReply ? (
                    <>
                      {/* HITL Approval Gate */}
                      {requireHitlReview && !hitlApproved && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E98636]/45 bg-[#FDF6EE] px-4 py-3">
                          <div className="flex items-start gap-2 min-w-0">
                            <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#A94D0E]" />
                            <div className="text-[11.5px]">
                              <div className="font-extrabold text-[#9A4B11]">
                                Czeka na Twoje zatwierdzenie
                              </div>
                              <div className="text-[#4E5866]">
                                Sprawdź treść lub dopracuj 1 kliknięciem, potem odblokuj wysyłkę.
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleApproveHitl}
                            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full bg-[#15803D] px-4 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#166534] cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Zatwierdź</span>
                          </button>
                        </div>
                      )}

                      {requireHitlReview && hitlApproved && (
                        <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Zatwierdzone - gotowe do wysyłki jednym kliknięciem</span>
                        </div>
                      )}

                      {editingDraft ? (
                        <textarea
                          rows={10}
                          value={generatedReply}
                          onChange={(e) => setGeneratedReply(e.target.value)}
                          className="w-full rounded-2xl border border-[#E98636]/50 bg-[#FFFDF9] p-3.5 text-xs leading-relaxed text-[#20252B] focus:border-[#E98636] focus:outline-none"
                        />
                      ) : (
                        <div className="max-h-[340px] overflow-y-auto overscroll-contain calcu-scrollbar rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 text-xs leading-relaxed text-[#20252B]">
                          <AssistantMarkdownMessage content={generatedReply} tone="light" />
                        </div>
                      )}

                      {/* 1-Click Quick Refine Chips */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-bold text-[#626C7A] mr-0.5">
                          Dopracuj 1 klikiem:
                        </span>
                        {BLN_FLOW_REFINE_ACTIONS.map((act) => (
                          <button
                            key={act.id}
                            type="button"
                            disabled={Boolean(refiningId) || running}
                            onClick={() => void handleRefineDraft(act)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#20252B]/12 bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#20252B] transition hover:border-[#E98636] hover:bg-[#FDF6EE] disabled:opacity-50 cursor-pointer"
                          >
                            {refiningId === act.id ? (
                              <Loader2 className="h-3 w-3 animate-spin text-[#E98636]" />
                            ) : (
                              <Sparkles className="h-3 w-3 text-[#E98636]" />
                            )}
                            <span>{act.label}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#20252B]/14 bg-[#FAF8F4]/70 p-6 text-center">
                      <div className="mb-3 h-20 w-20 overflow-hidden rounded-2xl border border-[#20252B]/8 bg-white p-1.5 shadow-2xs">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/assets/fox-scenes/fox-scene-inbox.jpg"
                          alt=""
                          width={96}
                          height={96}
                          className="h-full w-full object-contain mix-blend-multiply"
                        />
                      </div>
                      <p className="text-sm font-extrabold text-[#20252B]">
                        Tutaj pojawi się gotowa odpowiedź dla klienta
                      </p>
                      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#5B6472]">
                        Po lewej wklej zapytanie (albo kliknij „Przykład”) i uruchom BLN FLOW. Zobaczysz pełny szkic, szybkie poprawki 1 kliknięciem i przyciski wysyłki do {mailClientMeta.shortLabel} oraz WhatsApp.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: TRACE */}
              {inspectorTab === "trace" && (
                <div className="space-y-2">
                  {traceItems.map((item) => {
                    const b = stepBadge(item.status, item.costTag);
                    return (
                      <div
                        key={item.step}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-extrabold text-[#20252B]">
                            {item.step}. {item.title}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-[#5B6472]">
                            {item.detail}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {item.durationLabel && (
                            <span className="rounded-full bg-white border border-[#20252B]/10 px-2 py-0.5 text-[10px] font-bold text-[#4E5866] tabular-nums">
                              {item.durationLabel}
                            </span>
                          )}
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${b.cls}`}>
                            {item.costTag}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 3: VARIABLES {x} */}
              {inspectorTab === "variables" && (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#5B6472]">
                    Aktualne dane przepływające przez BLN FLOW. Kliknij kafelek, aby skopiować.
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {variablePills.map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        onClick={() => copyText(v.token, v.value)}
                        className={`flex flex-col items-start rounded-2xl border p-3 text-left transition cursor-pointer ${
                          v.filled
                            ? "border-[#20252B]/10 bg-[#FAF8F4] hover:border-[#E98636]"
                            : "border-dashed border-[#20252B]/16 bg-white"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="rounded-md bg-white border border-[#E98636]/30 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#A94D0E]">
                            {v.token}
                          </span>
                          <span className="text-[10px] font-bold text-[#626C7A]">
                            {copiedKey === v.token ? "Skopiowano" : v.sourceStep}
                          </span>
                        </div>
                        <div className="mt-1.5 w-full truncate text-xs font-bold text-[#20252B]">
                          {v.value}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 1-CLICK DISPATCH ACTION BAR */}
            <div className="space-y-2 border-t border-[#20252B]/8 pt-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={emailDispatchHref}
                  target={preferredMail === "mailto" ? undefined : "_blank"}
                  rel={preferredMail === "mailto" ? undefined : "noopener noreferrer"}
                  aria-disabled={!dispatchUnlocked}
                  onClick={(e) => {
                    if (!dispatchUnlocked) e.preventDefault();
                  }}
                  className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-white transition ${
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
                    className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-white transition ${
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
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#20252B]/14 bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#20252B] hover:border-[#E98636] disabled:opacity-40 cursor-pointer"
                >
                  {copiedKey === "reply" ? (
                    <Check className="h-3.5 w-3.5 text-[#15803D]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedKey === "reply" ? "Skopiowano" : "Kopiuj"}</span>
                </button>
              </div>

              {includeOfferPdfStep && extractedOfferItems.length > 0 ? (
                <div className="rounded-2xl border border-[#1F4E4A]/30 bg-[#F3F8F7] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-extrabold text-[#1F4E4A]">
                        Agent Ofertowy wykrył {extractedOfferItems.length}{" "}
                        {extractedOfferItems.length === 1
                          ? "pozycję"
                          : extractedOfferItems.length < 5
                            ? "pozycje"
                            : "pozycji"}{" "}
                        do Oferty A4
                      </div>
                      <div className="text-[10.5px] font-semibold text-[#4E5866] tabular-nums">
                        Suma netto: {formatCurrency("PLN", extractedOfferNetSum)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleLoadItemsToOfferGenerator}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#1F4E4A] px-4 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#163B38] cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#A7F3D0]" />
                      <span>Załaduj do Generatora Ofert PDF</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {extractedOfferItems.slice(0, 4).map((item) => (
                      <span
                        key={item.id}
                        className="rounded-full border border-[#1F4E4A]/20 bg-white px-2.5 py-0.5 text-[10.5px] font-bold text-[#20252B] tabular-nums"
                      >
                        {item.title.slice(0, 34)}
                        {item.title.length > 34 ? "..." : ""} ·{" "}
                        {formatCurrency("PLN", item.netPrice, { alwaysTwoDecimals: false })} netto
                      </span>
                    ))}
                    {extractedOfferItems.length > 4 && (
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10.5px] font-bold text-[#1F4E4A]">
                        +{extractedOfferItems.length - 4} więcej
                      </span>
                    )}
                  </div>
                </div>
              ) : includeOfferPdfStep ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E98636]/30 bg-[#FDF6EE] px-3.5 py-2 text-[11px]">
                  <span className="font-semibold text-[#9A4B11]">
                    Chcesz dołączyć wycenę jako plik PDF do {mailClientMeta.shortLabel}?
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
              ) : null}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
