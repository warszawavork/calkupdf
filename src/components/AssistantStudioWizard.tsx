"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  Check,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MessageSquare,
  Plus,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import { AssistantKnowledgeBasePanel } from "@/components/AssistantKnowledgeBasePanel";
import { AssistantMarkdownMessage } from "@/components/AssistantMarkdownMessage";
import {
  ASSISTANT_INDUSTRY_PRESETS,
  type AssistantIndustryPreset,
} from "@/lib/assistantRolePresets";
import { buildAssistantSystemPrompt } from "@/lib/assistantPromptBuilder";
import {
  APPROVED_PUBLIC_MODELS,
  AUDIENCE_PRESET_OPTIONS,
  AVATAR_TONE_OPTIONS,
  createDefaultAssistantProfileConfig,
  DEFAULT_ASSISTANT_STYLE_SETTINGS,
  FORMALITY_OPTIONS,
  getRoleLabel,
  GUARDRAIL_PRESET_OPTIONS,
  LANGUAGE_OPTIONS,
  MAX_FAQ_ITEMS,
  PERSONALITY_TRAIT_OPTIONS,
  ROLE_CATEGORY_OPTIONS,
  TASK_PRESET_OPTIONS,
  validateAssistantProfileConfig,
  type AssistantAudiencePreset,
  type AssistantFaqItem,
  type AssistantGuardrailPreset,
  type AssistantPersonalityTrait,
  type AssistantProfileConfig,
  type AssistantProfileStatus,
  type AssistantRoleCategory,
  type AssistantStyleSettings,
  type AssistantTaskPreset,
  type BusinessProfileConfig,
  type BusinessProfileRecord,
  type TraitIntensityLevel,
} from "@/lib/assistantStudioTypes";

const TRAIT_INTENSITY_OPTIONS: readonly { value: TraitIntensityLevel; label: string }[] = [
  { value: 1, label: "1 - Subtelny" },
  { value: 2, label: "2 - Zrownowazony" },
  { value: 3, label: "3 - Wyrazny" },
];

interface WizardKnowledgeDocItem {
  docId: string;
  title: string;
  status: string;
  chunkCount?: number;
}

const STEPS = [
  { id: 1, title: "Podstawy i gotowy profil branzowy", shortLabel: "1. Podstawy" },
  { id: 2, title: "Branza, cel i odbiorcy", shortLabel: "2. Branza" },
  { id: 3, title: "Rola i zakres zadan", shortLabel: "3. Rola" },
  { id: 4, title: "Charakter i 12 ustawien stylu", shortLabel: "4. Styl" },
  { id: 5, title: "Informacje o firmie i FAQ", shortLabel: "5. Firma" },
  { id: 6, title: "Baza wiedzy i dokumenty (RAG)", shortLabel: "6. Wiedza" },
  { id: 7, title: "Podglad promptu i test odpowiedzi", shortLabel: "7. Test" },
  { id: 8, title: "Zasady, publikacja i zapis", shortLabel: "8. Publikacja" },
] as const;

const STYLE_CONTROL_SPECS: readonly {
  key: keyof AssistantStyleSettings;
  label: string;
  help: string;
  options: readonly { value: string; label: string }[];
}[] = [
  {
    key: "formality",
    label: "1. Poziom formalnosci",
    help: "Jak oficjalnie asystent zwraca sie do rozmowcy.",
    options: [
      { value: "formal", label: "Oficjalny (Pan/Pani)" },
      { value: "neutral", label: "Profesjonalny (naturalny)" },
      { value: "casual", label: "Bezposredni i swobodny" },
    ],
  },
  {
    key: "warmth",
    label: "2. Cieplo i zyczliwosc",
    help: "Ile zyczliwosci i miekkiego tonu w odpowiedziach.",
    options: [
      { value: "cool", label: "Chlodny, czysto rzeczowy" },
      { value: "balanced", label: "Uprzejmy i zrownowazony" },
      { value: "warm", label: "Cieply i przyjazny" },
    ],
  },
  {
    key: "answerLength",
    label: "3. Dlugosc odpowiedzi",
    help: "Jak rozbudowane maja byc standardowe odpowiedzi.",
    options: [
      { value: "short", label: "Krotkie (2-4 zdania)" },
      { value: "balanced", label: "Dopasowane do pytania" },
      { value: "detailed", label: "Szczegolowe i wyczerpujace" },
    ],
  },
  {
    key: "precision",
    label: "4. Precyzja i konkretnosc",
    help: "Czy dopuszczac szerszy kontekst, czy trzymac sie tylko faktow.",
    options: [
      { value: "exact_only", label: "Scisle fakty bez ogolnikow" },
      { value: "balanced", label: "Fakty + krotkie wyjasnienie" },
      { value: "exploratory", label: "Szersze omowienie opcji" },
    ],
  },
  {
    key: "salesStyle",
    label: "5. Styl doradczy / sprzedazowy",
    help: "Czy asystent ma tylko informowac, czy pomagac w wyborze oferty.",
    options: [
      { value: "none", label: "Tylko informacyjny (bez sprzedazy)" },
      { value: "consultative", label: "Doradczy, bez presji" },
      { value: "proactive_soft", label: "Miekko kierujacy na kolejny krok" },
    ],
  },
  {
    key: "initiative",
    label: "6. Inicjatywa w rozmowie",
    help: "Czy proponowac dalsze kroki po udzieleniu odpowiedzi.",
    options: [
      { value: "reactive", label: "Odpowiadaj tylko na zadane pytanie" },
      { value: "guided", label: "Zaproponuj 1 sensowny kolejny krok" },
      { value: "proactive", label: "Aktywnie prowadz rozmowe do rozwiazania" },
    ],
  },
  {
    key: "clarifyingQuestions",
    label: "7. Pytania doprecyzowujace",
    help: "Jak czesto dopytywac, gdy pytanie klienta jest niepelne.",
    options: [
      { value: "rare", label: "Rzadko (tylko gdy to konieczne)" },
      { value: "when_needed", label: "Gdy brakuje kluczowych danych" },
      { value: "frequent", label: "Aktywnie zbieraj parametry sprawy" },
    ],
  },
  {
    key: "structure",
    label: "8. Struktura odpowiedzi",
    help: "Jak wizualnie ukladac tresc odpowiedzi.",
    options: [
      { value: "paragraphs", label: "Krotkie akapity tekstowe" },
      { value: "mixed", label: "Wstep + lista punktowana" },
      { value: "bullet_lists", label: "Zwarte listy i punkty" },
    ],
  },
  {
    key: "empathy",
    label: "9. Poziom empatii",
    help: "Jak mocno reagowac na emocje i trudne sytuacje klienta.",
    options: [
      { value: "low", label: "Niski (czysto zadaniowy)" },
      { value: "medium", label: "Sredni (zrozumienie + konkret)" },
      { value: "high", label: "Wysoki (spokojne wsparcie klienta)" },
    ],
  },
  {
    key: "jargonLevel",
    label: "10. Jezyk branzy / prostota",
    help: "Czy tlumaczyc pojecia prosto dla laika, czy uzywac terminologii.",
    options: [
      { value: "plain", label: "Prosty jezyk dla kazdego klienta" },
      { value: "balanced", label: "Naturalny + wyjasnianie terminow" },
      { value: "expert", label: "Ekspercki B2B" },
    ],
  },
  {
    key: "uncertaintyPolicy",
    label: "11. Gdy brakuje danych",
    help: "Jak asystent reaguje, kiedy nie ma pewnej informacji w bazie.",
    options: [
      { value: "admit_and_ask", label: "Przyznaj wprost i popros o szczegoly" },
      { value: "admit_and_handoff", label: "Przyznaj wprost i przekieruj do czlowieka" },
      { value: "strict_refusal", label: "Scisla odmowa bez zgadywania" },
    ],
  },
  {
    key: "creativity",
    label: "12. Styl sformulowan",
    help: "Jak swobodnie model buduje wypowiedzi (bez wymyslania faktow).",
    options: [
      { value: "strict_factual", label: "Maksymalna powtarzalnosc i scislosc" },
      { value: "balanced", label: "Naturalny, zroznicowany jezyk" },
      { value: "expressive", label: "Bardziej obrazowy styl (fakty bez zmian)" },
    ],
  },
];

const INPUT_CLS =
  "w-full rounded-xl border border-[#20252B]/18 bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#20252B] placeholder:text-[#20252B]/45 transition-colors motion-reduce:transition-none focus:border-[#20252B] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E98636]/40";

const TEXTAREA_CLS = `${INPUT_CLS} min-h-[96px] resize-y leading-relaxed`;
const LABEL_CLS = "mb-1.5 block text-xs font-extrabold tracking-tight text-[#20252B]";

export interface AssistantStudioWizardProps {
  mode: "create" | "edit";
  user?: User | null;
  initialConfig?: AssistantProfileConfig;
  initialStatus?: AssistantProfileStatus;
  businessProfile?: BusinessProfileRecord | null;
  onSaveBusinessProfile?: (
    businessProfile: BusinessProfileConfig
  ) => Promise<BusinessProfileRecord | null>;
  busy?: boolean;
  serverError?: string | null;
  onCancel?: () => void;
  onSubmit: (
    config: AssistantProfileConfig,
    saveMode: "draft" | "testing" | "active"
  ) => Promise<void>;
}

export function AssistantStudioWizard({
  mode,
  user = null,
  initialConfig,
  businessProfile = null,
  onSaveBusinessProfile,
  busy = false,
  serverError = null,
  onCancel,
  onSubmit,
}: AssistantStudioWizardProps) {
  const [step, setStep] = useState<number>(1);
  const [config, setConfig] = useState<AssistantProfileConfig>(() => {
    const base = initialConfig
      ? structuredClone(initialConfig)
      : createDefaultAssistantProfileConfig();
    return {
      ...base,
      styleSettings: {
        ...DEFAULT_ASSISTANT_STYLE_SETTINGS,
        ...(base.styleSettings ?? {}),
      },
    };
  });
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [confirmCreateOpen, setConfirmCreateOpen] = useState(false);
  const [pendingCreateMode, setPendingCreateMode] = useState<"testing" | "active">("active");
  const [bizSaving, setBizSaving] = useState(false);
  const [bizFeedback, setBizFeedback] = useState<string | null>(null);
  const [kbDocs, setKbDocs] = useState<WizardKnowledgeDocItem[]>([]);
  const [kbDocsLoaded, setKbDocsLoaded] = useState(false);

  // Step 7 live sandbox test state (works in edit mode when saved profile & runtime exist)
  const [testQuestion, setTestQuestion] = useState("");
  const [testRunning, setTestRunning] = useState(false);
  const [testReply, setTestReply] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [showCompiledPrompt, setShowCompiledPrompt] = useState(false);

  useEffect(() => {
    if (!confirmCreateOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmCreateOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmCreateOpen]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadDocs = async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/ai-assistants/knowledge", {
          method: "GET",
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const data = (await res.json()) as {
          ok?: boolean;
          documents?: WizardKnowledgeDocItem[];
        };
        if (active && res.ok && data.ok && Array.isArray(data.documents)) {
          setKbDocs(data.documents);
        }
      } catch {
        /* non-fatal */
      } finally {
        if (active) setKbDocsLoaded(true);
      }
    };
    void loadDocs();
    return () => {
      active = false;
    };
  }, [user]);

  const updateField = <K extends keyof AssistantProfileConfig>(
    key: K,
    value: AssistantProfileConfig[K]
  ) => {
    setStepError(null);
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const updateStyleSetting = <K extends keyof AssistantStyleSettings>(
    key: K,
    value: AssistantStyleSettings[K]
  ) => {
    setStepError(null);
    setConfig((prev) => {
      const nextStyle: AssistantStyleSettings = {
        ...DEFAULT_ASSISTANT_STYLE_SETTINGS,
        ...(prev.styleSettings ?? {}),
        [key]: value,
      };
      return {
        ...prev,
        formality: key === "formality" ? (value as AssistantProfileConfig["formality"]) : prev.formality,
        styleSettings: nextStyle,
      };
    });
  };

  const applyIndustryPreset = (preset: AssistantIndustryPreset) => {
    setStepError(null);
    setSelectedPresetId(preset.id);
    setConfig((prev) => ({
      ...prev,
      ...preset.patch,
      styleSettings: {
        ...DEFAULT_ASSISTANT_STYLE_SETTINGS,
        ...(preset.patch.styleSettings ?? {}),
      },
    }));
    setTestQuestion(preset.sampleTestQuestion);
  };

  const toggleTask = (taskId: AssistantTaskPreset) => {
    setStepError(null);
    setConfig((prev) => ({
      ...prev,
      tasks: prev.tasks.includes(taskId)
        ? prev.tasks.filter((t) => t !== taskId)
        : [...prev.tasks, taskId],
    }));
  };

  const toggleAudience = (audId: AssistantAudiencePreset) => {
    setStepError(null);
    setConfig((prev) => ({
      ...prev,
      targetAudiences: prev.targetAudiences.includes(audId)
        ? prev.targetAudiences.filter((a) => a !== audId)
        : [...prev.targetAudiences, audId],
    }));
  };

  const toggleTrait = (traitId: AssistantPersonalityTrait) => {
    setStepError(null);
    setConfig((prev) => {
      const nextIntensities = { ...(prev.personalityIntensities ?? {}) };
      if (prev.personalityTraits.includes(traitId)) {
        delete nextIntensities[traitId];
        return {
          ...prev,
          personalityTraits: prev.personalityTraits.filter((t) => t !== traitId),
          personalityIntensities: nextIntensities,
        };
      }
      if (prev.personalityTraits.length >= 5) {
        setStepError("Wybierz maksymalnie 5 cech charakteru, aby styl pozostal spojny.");
        return prev;
      }
      nextIntensities[traitId] = nextIntensities[traitId] ?? 2;
      return {
        ...prev,
        personalityTraits: [...prev.personalityTraits, traitId],
        personalityIntensities: nextIntensities,
      };
    });
  };

  const setTraitIntensity = (traitId: AssistantPersonalityTrait, level: TraitIntensityLevel) => {
    setStepError(null);
    setConfig((prev) => ({
      ...prev,
      personalityIntensities: {
        ...(prev.personalityIntensities ?? {}),
        [traitId]: level,
      },
    }));
  };

  const handleLoadFromBusinessProfile = () => {
    if (!businessProfile) return;
    const p = businessProfile.profile;
    setStepError(null);
    setBizFeedback("Wczytano dane z zapisanego Profilu Firmy.");
    setConfig((prev) => ({
      ...prev,
      businessProfileId: businessProfile.businessProfileId,
      companyName: p.companyName || prev.companyName || "",
      industry: p.industry || prev.industry || "",
      companyDescription: p.companyDescription || prev.companyDescription,
      offerSummary: p.offerSummary || prev.offerSummary,
      productsAndServices: p.productsAndServices || prev.productsAndServices,
      keyInformation: p.keyInformation || prev.keyInformation,
      pricingInfo: p.pricingInfo || prev.pricingInfo,
      contactInfo: p.contactInfo || prev.contactInfo,
      serviceArea: p.serviceArea || prev.serviceArea,
      businessHours: p.businessHours || prev.businessHours || "",
      serviceRules: p.serviceRules || prev.serviceRules || "",
    }));
  };

  const handleSaveAsBusinessProfile = async () => {
    if (!onSaveBusinessProfile) return;
    setStepError(null);
    setBizFeedback(null);
    setBizSaving(true);
    try {
      const saved = await onSaveBusinessProfile({
        companyName: config.companyName ?? "",
        industry: config.industry ?? "",
        companyDescription: config.companyDescription,
        offerSummary: config.offerSummary,
        productsAndServices: config.productsAndServices,
        keyInformation: config.keyInformation,
        pricingInfo: config.pricingInfo,
        contactInfo: config.contactInfo,
        serviceArea: config.serviceArea,
        businessHours: config.businessHours ?? "",
        serviceRules: config.serviceRules ?? "",
      });
      if (saved) {
        updateField("businessProfileId", saved.businessProfileId);
        setBizFeedback("Zapisano wspolny Profil Firmy do ponownego uzycia.");
      }
    } finally {
      setBizSaving(false);
    }
  };

  const toggleLinkedDocument = (docId: string) => {
    setStepError(null);
    setConfig((prev) => {
      const allIds = kbDocs.map((d) => d.docId);
      const current = Array.isArray(prev.linkedDocumentIds) ? prev.linkedDocumentIds : allIds;
      const next = current.includes(docId)
        ? current.filter((id) => id !== docId)
        : [...current, docId];
      return {
        ...prev,
        linkedDocumentIds: next.length === allIds.length ? null : next,
      };
    });
  };

  const toggleGuardrail = (id: AssistantGuardrailPreset) => {
    setStepError(null);
    setConfig((prev) => ({
      ...prev,
      guardrails: prev.guardrails.includes(id)
        ? prev.guardrails.filter((g) => g !== id)
        : [...prev.guardrails, id],
    }));
  };

  const applyRoleExample = (roleId: AssistantRoleCategory) => {
    const preset = ROLE_CATEGORY_OPTIONS.find((r) => r.id === roleId);
    if (!preset) return;
    setStepError(null);
    setConfig((prev) => ({
      ...prev,
      roleCategory: roleId,
      name: prev.name.trim() ? prev.name : preset.exampleName,
      roleDescription: preset.exampleDescription,
      greeting: preset.exampleGreeting,
    }));
  };

  const addFaqItem = () => {
    if (config.faq.length >= MAX_FAQ_ITEMS) {
      setStepError(`Mozesz dodac maksymalnie ${MAX_FAQ_ITEMS} par pytan i odpowiedzi FAQ.`);
      return;
    }
    const nextItem: AssistantFaqItem = {
      id: `faq_${Date.now().toString(36)}_${config.faq.length + 1}`,
      question: "",
      answer: "",
    };
    updateField("faq", [...config.faq, nextItem]);
  };

  const updateFaqItem = (index: number, field: "question" | "answer", value: string) => {
    setStepError(null);
    setConfig((prev) => ({
      ...prev,
      faq: prev.faq.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }));
  };

  const removeFaqItem = (index: number) => {
    updateField(
      "faq",
      config.faq.filter((_, i) => i !== index)
    );
  };

  const moveFaqItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= config.faq.length) return;
    const next = [...config.faq];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateField("faq", next);
  };

  const validateCurrentStep = (targetStep: number): boolean => {
    if (targetStep === 1) {
      if (config.name.trim().length < 3) {
        setStepError("Podaj nazwe asystenta (minimum 3 znaki) lub wybierz gotowy profil branzowy.");
        return false;
      }
    }
    if (targetStep === 2) {
      if (config.targetAudiences.length === 0) {
        setStepError("Wybierz co najmniej jedna grupe odbiorcow.");
        return false;
      }
    }
    if (targetStep === 3) {
      if (config.roleCategory === "other" && config.customRoleTitle.trim().length < 3) {
        setStepError("Dla kategorii 'Inny' wpisz nazwe stanowiska lub roli (min. 3 znaki).");
        return false;
      }
      if (config.roleDescription.trim().length < 10) {
        setStepError("Opisz krotko role asystenta (minimum 10 znakow) lub kliknij przyklad.");
        return false;
      }
      if (config.tasks.length === 0) {
        setStepError("Wybierz co najmniej jedno zadanie, w ktorym ma pomagac asystent.");
        return false;
      }
    }
    if (targetStep === 4) {
      if (config.personalityTraits.length === 0) {
        setStepError("Wybierz co najmniej jedna ceche charakteru asystenta.");
        return false;
      }
    }
    if (targetStep === 5) {
      for (let i = 0; i < config.faq.length; i++) {
        const q = config.faq[i].question.trim();
        const a = config.faq[i].answer.trim();
        if ((q && !a) || (!q && a) || (q && q.length < 3) || (a && a.length < 3)) {
          setStepError(
            `Uzupelnij pytanie i odpowiedz w FAQ #${i + 1} (min. 3 znaki) lub usun pusty wiersz.`
          );
          return false;
        }
      }
    }
    if (targetStep === 8) {
      if (config.greeting.trim().length < 5) {
        setStepError("Wpisz przywitanie asystenta (minimum 5 znakow).");
        return false;
      }
      if (config.fallbackBehavior.trim().length < 10) {
        setStepError("Opisz, co asystent ma zrobic, gdy nie zna odpowiedzi (minimum 10 znakow).");
        return false;
      }
    }
    setStepError(null);
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep(step)) return;
    setStep((s) => Math.min(STEPS.length, s + 1));
  };

  const handlePrev = () => {
    setStepError(null);
    setStep((s) => Math.max(1, s - 1));
  };

  const handleSaveDraft = async () => {
    const check = validateAssistantProfileConfig(config, { allowDraftPartial: true });
    if (!check.ok) {
      setStepError(check.error);
      return;
    }
    setStepError(null);
    await onSubmit(check.data, "draft");
  };

  const handleRequestFinalSave = async (targetMode: "testing" | "active" = "active") => {
    const check = validateAssistantProfileConfig(config, { allowDraftPartial: false });
    if (!check.ok) {
      setStepError(check.error);
      return;
    }
    setStepError(null);
    if (mode === "create") {
      setPendingCreateMode(targetMode);
      setConfirmCreateOpen(true);
    } else {
      await onSubmit(check.data, targetMode);
    }
  };

  const handleConfirmedCreate = async () => {
    const check = validateAssistantProfileConfig(config, { allowDraftPartial: false });
    if (!check.ok) {
      setConfirmCreateOpen(false);
      setStepError(check.error);
      return;
    }
    setConfirmCreateOpen(false);
    await onSubmit(check.data, pendingCreateMode);
  };

  const handleRunWizardSandboxTest = async () => {
    const q = testQuestion.trim();
    if (!q || !user || testRunning) return;
    setTestRunning(true);
    setTestError(null);
    setTestReply(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai-assistants/chat", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [{ role: "user", content: q }],
          stream: false,
          testMode: true,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: { content?: string };
      };
      if (!res.ok || !data.ok || !data.message?.content) {
        setTestError(
          data.error ||
            "Test na zywo jest dostepny po zapisaniu profilu i wlaczeniu silnika AI_RUNTIME_ENABLED."
        );
        return;
      }
      setTestReply(data.message.content);
    } catch {
      setTestError("Blad sieci podczas testu odpowiedzi.");
    } finally {
      setTestRunning(false);
    }
  };

  const compiledPromptPreview = useMemo(() => buildAssistantSystemPrompt(config), [config]);
  const currentStyle: AssistantStyleSettings = {
    ...DEFAULT_ASSISTANT_STYLE_SETTINGS,
    ...(config.styleSettings ?? {}),
  };
  const progressPercent = Math.round((step / STEPS.length) * 100);
  const selectedRoleOption = ROLE_CATEGORY_OPTIONS.find((r) => r.id === config.roleCategory);

  return (
    <div className="space-y-6">
      {/* Progress Header */}
      <section className="rounded-3xl border border-[#20252B]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
              {mode === "create"
                ? "Assistant Studio - Kreator 8 krokow"
                : "Edycja profilu asystenta (8 krokow)"}
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#20252B] sm:text-xl">
              {STEPS[step - 1].title}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-[#1F4E4A]/25 bg-[#DCE8E6] px-2.5 py-1 text-xs font-extrabold text-[#1F4E4A] tabular-nums">
              Krok {step} / {STEPS.length}
            </span>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                disabled={busy}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#20252B]/15 bg-white px-3 py-1.5 text-xs font-bold text-[#20252B] hover:bg-[#FAF8F4] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Anuluj</span>
              </button>
            )}
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div
          className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#F6F3EE]"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Postep tworzenia asystenta"
        >
          <div
            className="h-full rounded-full bg-[#E98636] transition-all duration-300 motion-reduce:transition-none"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* 8-Step Navigation Grid */}
        <nav
          aria-label="Etapy kreatora asystenta"
          className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8"
        >
          {STEPS.map((s) => {
            const isCurrent = s.id === step;
            const isDone = s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id <= step || validateCurrentStep(step)) {
                    setStep(s.id);
                  }
                }}
                className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11.5px] font-bold transition-colors motion-reduce:transition-none cursor-pointer ${
                  isCurrent
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : isDone
                      ? "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]"
                      : "border-[#20252B]/12 bg-[#FAF8F4] text-[#20252B]/75 hover:border-[#20252B]/30"
                }`}
              >
                {isDone && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
                <span className="truncate">{s.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </section>

      {/* Error Banner */}
      {(stepError || serverError) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-[#9A2C22]/30 bg-[#FBEAE8] p-4 text-xs font-semibold text-[#9A2C22] sm:text-sm"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{stepError || serverError}</span>
        </div>
      )}

      {/* Main Step Card */}
      <section className="rounded-3xl border border-[#20252B]/12 bg-white p-5 sm:p-8 space-y-6">
        {/* ================= STEP 1: BASICS & 7 INDUSTRY PRESETS ================= */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 1 - Podstawowe informacje i szybki start z profilu branzowego
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Mozesz zaczac od jednego z 7 gotowych profili branzowych (wszystkie pola mozesz pozniej dowolnie zmienic) lub wpisac wlasna nazwe asystenta od zera.
              </p>
            </div>

            <div className="space-y-2.5">
              <p className={LABEL_CLS}>
                7 gotowych profili branzowych (opcjonalny szablon startowy)
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {ASSISTANT_INDUSTRY_PRESETS.map((preset) => {
                  const active = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyIndustryPreset(preset)}
                      className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[#A94D0E] bg-[#FDF5EC]"
                          : "border-[#20252B]/12 bg-[#FAF8F4] hover:border-[#20252B]/35 hover:bg-white"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-[#A94D0E]">
                            {preset.industryTag}
                          </span>
                          {active && <Check className="h-4 w-4 shrink-0 text-[#A94D0E]" />}
                        </div>
                        <p className="text-xs font-extrabold text-[#20252B]">{preset.title}</p>
                        <p className="text-[11px] leading-relaxed text-[#4E5866]">
                          {preset.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="asst-name" className={LABEL_CLS}>
                Jak ma nazywac sie Twoj asystent? *
              </label>
              <input
                id="asst-name"
                type="text"
                maxLength={60}
                value={config.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="np. Doradca Salonu Premium lub Asystent Biura Rachunkowego"
                className={INPUT_CLS}
              />
              <p className="mt-1 text-[11px] text-[#4E5866]">{config.name.length} / 60 znakow</p>
            </div>

            <div>
              <span className={LABEL_CLS}>Kolor ikony asystenta</span>
              <div className="flex flex-wrap gap-2.5">
                {AVATAR_TONE_OPTIONS.map((tone) => {
                  const selected = config.avatarTone === tone.id;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => updateField("avatarTone", tone.id)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                        selected
                          ? "border-[#20252B] bg-white ring-2 ring-[#E98636]/35"
                          : "border-[#20252B]/15 bg-[#FAF8F4]"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-lg border ${tone.bgClass} ${tone.textClass}`}
                      >
                        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="text-[#20252B]">{tone.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 2: INDUSTRY, GOAL, AUDIENCE & LANGUAGE ================= */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 2 - Branza, cel i odbiorcy
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Okresl, w jakiej branzy dziala Twoja firma, komu pomaga asystent i w jakim jezyku odpowiada.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="asst-industry" className={LABEL_CLS}>
                  Branza / profil dzialalnosci
                </label>
                <input
                  id="asst-industry"
                  type="text"
                  maxLength={120}
                  value={config.industry ?? ""}
                  onChange={(e) => updateField("industry", e.target.value)}
                  placeholder="np. Motoryzacja premium, Budownictwo, E-commerce, Nieruchomosci"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="asst-lang" className={LABEL_CLS}>
                  Jezyk komunikacji *
                </label>
                <select
                  id="asst-lang"
                  value={config.language}
                  onChange={(e) =>
                    updateField("language", e.target.value as AssistantProfileConfig["language"])
                  }
                  className={INPUT_CLS}
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="asst-goal" className={LABEL_CLS}>
                Glowny cel biznesowy asystenta
              </label>
              <input
                id="asst-goal"
                type="text"
                maxLength={300}
                value={config.goal ?? ""}
                onChange={(e) => updateField("goal", e.target.value)}
                placeholder="np. Rzetelne wyjasnianie oferty i zbieranie parametrow sprawy dla doradcy"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <span className={LABEL_CLS}>Do kogo bedzie mowil Twoj asystent? *</span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {AUDIENCE_PRESET_OPTIONS.map((aud) => {
                  const checked = config.targetAudiences.includes(aud.id);
                  return (
                    <button
                      key={aud.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleAudience(aud.id)}
                      className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-xs font-bold cursor-pointer ${
                        checked
                          ? "border-[#E98636] bg-[#E98636]/12 text-[#20252B]"
                          : "border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B]/80"
                      }`}
                    >
                      <span
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? "border-[#A94D0E] bg-[#A94D0E] text-white"
                            : "border-[#20252B]/25 bg-white"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                      </span>
                      <span>{aud.label}</span>
                    </button>
                  );
                })}
              </div>
              {config.targetAudiences.includes("other") && (
                <input
                  type="text"
                  maxLength={120}
                  value={config.otherAudience}
                  onChange={(e) => updateField("otherAudience", e.target.value)}
                  placeholder="Opisz inna grupe odbiorcow..."
                  className={`${INPUT_CLS} mt-2.5`}
                />
              )}
            </div>
          </div>
        )}

        {/* ================= STEP 3: ROLE & TASKS ================= */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 3 - Rola i zakres zadan
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Zdefiniuj konkretna role asystenta oraz zadania, w ktorych ma wspierac klientow.
              </p>
            </div>

            <div>
              <span className={LABEL_CLS}>Kim jest Twoj asystent? *</span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {ROLE_CATEGORY_OPTIONS.map((opt) => {
                  const active = config.roleCategory === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateField("roleCategory", opt.id)}
                      className={`flex min-h-[46px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold cursor-pointer ${
                        active
                          ? "border-[#E98636] bg-[#E98636]/12 text-[#20252B]"
                          : "border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B]/80 hover:border-[#20252B]/35"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="h-4 w-4 text-[#A94D0E] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {config.roleCategory === "other" && (
              <div>
                <label htmlFor="asst-custom-role" className={LABEL_CLS}>
                  Wlasna nazwa roli *
                </label>
                <input
                  id="asst-custom-role"
                  type="text"
                  maxLength={80}
                  value={config.customRoleTitle}
                  onChange={(e) => updateField("customRoleTitle", e.target.value)}
                  placeholder="np. Asystent kliniki stomatologicznej"
                  className={INPUT_CLS}
                />
              </div>
            )}

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="asst-role-desc" className="text-xs font-extrabold text-[#20252B]">
                  Opisz krotko role asystenta *
                </label>
                {selectedRoleOption && (
                  <button
                    type="button"
                    onClick={() => applyRoleExample(selectedRoleOption.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E98636]/45 bg-[#E98636]/12 px-2.5 py-1 text-[11px] font-extrabold text-[#A94D0E] hover:bg-[#E98636]/20 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>Wstaw przyklad: {selectedRoleOption.label}</span>
                  </button>
                )}
              </div>
              <textarea
                id="asst-role-desc"
                maxLength={500}
                value={config.roleDescription}
                onChange={(e) => updateField("roleDescription", e.target.value)}
                placeholder="Opisz kim jest asystent i w jaki sposob wspiera klienta."
                className={TEXTAREA_CLS}
              />
            </div>

            <div>
              <span className={LABEL_CLS}>W czym ma pomagac Twoj asystent? *</span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {TASK_PRESET_OPTIONS.map((task) => {
                  const checked = config.tasks.includes(task.id);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleTask(task.id)}
                      className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3.5 py-2 text-left text-xs font-bold cursor-pointer ${
                        checked
                          ? "border-[#1F4E4A]/45 bg-[#DCE8E6] text-[#1F4E4A]"
                          : "border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B]/85"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          checked
                            ? "border-[#1F4E4A] bg-[#1F4E4A] text-white"
                            : "border-[#20252B]/25 bg-white"
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      </span>
                      <span>{task.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="asst-ask-questions" className={LABEL_CLS}>
                  Kiedy ma zadawac pytania doprecyzowujace
                </label>
                <textarea
                  id="asst-ask-questions"
                  maxLength={600}
                  value={config.whenToAskQuestions ?? ""}
                  onChange={(e) => updateField("whenToAskQuestions", e.target.value)}
                  placeholder="np. Gdy klient pyta o wycene bez podania metrazu lub terminu"
                  className={`${INPUT_CLS} min-h-[80px]`}
                />
              </div>
              <div>
                <label htmlFor="asst-service-rules" className={LABEL_CLS}>
                  Zasady obslugi i polityka rozmowy
                </label>
                <textarea
                  id="asst-service-rules"
                  maxLength={800}
                  value={config.serviceRules ?? ""}
                  onChange={(e) => updateField("serviceRules", e.target.value)}
                  placeholder="np. Zawsze potwierdzaj dostepnosc; przy sprawach niestandardowych proponuj kontakt z opiekunem"
                  className={`${INPUT_CLS} min-h-[80px]`}
                />
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 4: PERSONALITY & 12 STYLE CONTROLS ================= */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 4 - Charakter oraz 12 ustawien stylu komunikacji
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Kazde ustawienie przeklada sie bezposrednio na instrukcje zachowania asystenta w silniku Prompt Builder v2 - prostym jezykiem, bez technicznych parametrow modelu.
              </p>
            </div>

            <div>
              <span className={LABEL_CLS}>Cechy charakteru (wybierz 1-5 cech) *</span>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {PERSONALITY_TRAIT_OPTIONS.map((trait) => {
                  const checked = config.personalityTraits.includes(trait.id);
                  return (
                    <button
                      key={trait.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleTrait(trait.id)}
                      className={`flex min-h-[42px] items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                        checked
                          ? "border-[#1F4E4A]/45 bg-[#DCE8E6] text-[#1F4E4A]"
                          : "border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B]/80"
                      }`}
                    >
                      <span>{trait.label}</span>
                      {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {config.personalityTraits.length > 0 && (
                <div className="mt-3 rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-3.5 space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#4E5866]">
                    Nasilenie wybranych cech
                  </p>
                  {config.personalityTraits.map((traitId) => {
                    const label =
                      PERSONALITY_TRAIT_OPTIONS.find((t) => t.id === traitId)?.label ?? traitId;
                    const activeLevel: TraitIntensityLevel =
                      config.personalityIntensities?.[traitId] ?? 2;
                    return (
                      <div
                        key={traitId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#20252B]/10 bg-white px-3 py-2"
                      >
                        <span className="text-xs font-bold text-[#20252B]">{label}</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {TRAIT_INTENSITY_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setTraitIntensity(traitId, opt.value)}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                activeLevel === opt.value
                                  ? "bg-[#20252B] text-white"
                                  : "border border-[#20252B]/15 bg-[#FAF8F4] text-[#4E5866]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 12 Style Controls Grid */}
            <div className="space-y-3 border-t border-[#20252B]/10 pt-5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
                <h4 className="text-sm font-extrabold text-[#20252B]">
                  12 parametrow stylu odpowiedzi (Prompt Builder v2)
                </h4>
              </div>
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {STYLE_CONTROL_SPECS.map((spec) => (
                  <div
                    key={spec.key}
                    className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-3.5 space-y-2"
                  >
                    <label
                      htmlFor={`style-${spec.key}`}
                      className="block text-xs font-extrabold text-[#20252B]"
                    >
                      {spec.label}
                    </label>
                    <p className="text-[11px] text-[#4E5866]">{spec.help}</p>
                    <select
                      id={`style-${spec.key}`}
                      value={currentStyle[spec.key]}
                      onChange={(e) =>
                        updateStyleSetting(
                          spec.key,
                          e.target.value as AssistantStyleSettings[typeof spec.key]
                        )
                      }
                      className="w-full rounded-xl border border-[#20252B]/16 bg-white px-3 py-2 text-xs font-bold text-[#20252B] focus:border-[#A94D0E] focus:outline-none"
                    >
                      {spec.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 5: COMPANY INFO & FAQ ================= */}
        {step === 5 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 5 - Informacje o firmie i FAQ
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Wpisz podstawowe fakty o firmie, ofercie, godzinach pracy i najczestszych pytaniach klientow.
              </p>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-[#E98636]/45 bg-[#E98636]/10 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
              <div className="text-xs leading-relaxed text-[#20252B]">
                <p className="font-extrabold text-[#A94D0E]">Zasada bezpieczenstwa danych:</p>
                <p className="mt-0.5">
                  Nie wpisuj tutaj hasel, kluczy API, numerow kart ani danych wrazliwych osob trzecich.
                </p>
              </div>
            </div>

            {(businessProfile || onSaveBusinessProfile) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                <div className="space-y-0.5 text-xs">
                  <p className="font-extrabold text-[#20252B]">Wspolny Profil Firmy</p>
                  <p className="text-[#4E5866]">
                    {businessProfile
                      ? `Zapisana firma: ${businessProfile.profile.companyName || "(bez nazwy)"} - aktualizacja ${businessProfile.updatedAt.slice(0, 10)}`
                      : "Zapisz dane firmy raz, aby wczytywac je ponownie przy edycjach."}
                  </p>
                  {bizFeedback && <p className="font-bold text-[#1F4E4A]">{bizFeedback}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {businessProfile && (
                    <button
                      type="button"
                      onClick={handleLoadFromBusinessProfile}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-white px-3 py-1.5 text-xs font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                    >
                      <span>Wczytaj dane firmy</span>
                    </button>
                  )}
                  {onSaveBusinessProfile && (
                    <button
                      type="button"
                      disabled={bizSaving}
                      onClick={() => void handleSaveAsBusinessProfile()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                      <span>{bizSaving ? "Zapisywanie..." : "Zapisz jako Profil Firmy"}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label htmlFor="asst-company-name" className={LABEL_CLS}>
                  Nazwa firmy / marki
                </label>
                <input
                  id="asst-company-name"
                  type="text"
                  maxLength={140}
                  value={config.companyName ?? ""}
                  onChange={(e) => updateField("companyName", e.target.value)}
                  placeholder="np. Auto Prestige Sp. z o.o."
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="asst-business-hours" className={LABEL_CLS}>
                  Godziny pracy / obslugi
                </label>
                <input
                  id="asst-business-hours"
                  type="text"
                  maxLength={200}
                  value={config.businessHours ?? ""}
                  onChange={(e) => updateField("businessHours", e.target.value)}
                  placeholder="np. Pon-Pt 8:00-18:00, Sob 9:00-14:00"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="asst-company-desc" className={LABEL_CLS}>
                  Opis firmy
                </label>
                <textarea
                  id="asst-company-desc"
                  maxLength={1500}
                  value={config.companyDescription}
                  onChange={(e) => updateField("companyDescription", e.target.value)}
                  placeholder="Czym zajmuje sie firma i co ja wyroznia?"
                  className={TEXTAREA_CLS}
                />
              </div>
              <div>
                <label htmlFor="asst-offer" className={LABEL_CLS}>
                  Oferta i warunki wspolpracy
                </label>
                <textarea
                  id="asst-offer"
                  maxLength={1500}
                  value={config.offerSummary}
                  onChange={(e) => updateField("offerSummary", e.target.value)}
                  placeholder="Glowne korzysci oferty, warunki, terminy realizacji."
                  className={TEXTAREA_CLS}
                />
              </div>
              <div>
                <label htmlFor="asst-products" className={LABEL_CLS}>
                  Produkty i uslugi
                </label>
                <textarea
                  id="asst-products"
                  maxLength={1500}
                  value={config.productsAndServices}
                  onChange={(e) => updateField("productsAndServices", e.target.value)}
                  placeholder="Glowne produkty, pakiety lub kategorie uslug."
                  className={TEXTAREA_CLS}
                />
              </div>
              <div>
                <label htmlFor="asst-pricing" className={LABEL_CLS}>
                  Cennik / zasady wyceny
                </label>
                <textarea
                  id="asst-pricing"
                  maxLength={1200}
                  value={config.pricingInfo}
                  onChange={(e) => updateField("pricingInfo", e.target.value)}
                  placeholder="Orientacyjne ceny lub informacja, ze wycena jest indywidualna."
                  className={TEXTAREA_CLS}
                />
              </div>
              <div>
                <label htmlFor="asst-contact" className={LABEL_CLS}>
                  Publiczny kontakt do firmy
                </label>
                <input
                  id="asst-contact"
                  type="text"
                  maxLength={500}
                  value={config.contactInfo}
                  onChange={(e) => updateField("contactInfo", e.target.value)}
                  placeholder="np. biuro@firma.pl, tel. firmowy, formularz kontaktowy"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="asst-area" className={LABEL_CLS}>
                  Obszar dzialania
                </label>
                <input
                  id="asst-area"
                  type="text"
                  maxLength={300}
                  value={config.serviceArea}
                  onChange={(e) => updateField("serviceArea", e.target.value)}
                  placeholder="np. Cala Polska / woj. mazowieckie / online"
                  className={INPUT_CLS}
                />
              </div>
            </div>

            {/* FAQ Builder */}
            <div className="space-y-3 border-t border-[#20252B]/10 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-[#20252B]">
                    FAQ - Najczestsze pytania ({config.faq.length} / {MAX_FAQ_ITEMS})
                  </h4>
                  <p className="text-xs text-[#4E5866]">
                    Dodaj pary pytanie klienta - pewna odpowiedz firmy.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addFaqItem}
                  disabled={config.faq.length >= MAX_FAQ_ITEMS}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                  <span>Dodaj pytanie</span>
                </button>
              </div>

              {config.faq.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#20252B]/20 bg-[#FAF8F4] p-4 text-center text-xs text-[#4E5866]">
                  Brak wpisow FAQ. Mozesz dodac je teraz lub pozniej w edycji profilu.
                </div>
              ) : (
                <div className="space-y-3">
                  {config.faq.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[#20252B]/14 bg-[#FAF8F4] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#A94D0E]">FAQ #{idx + 1}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveFaqItem(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Przesun FAQ ${idx + 1} w gore`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#20252B]/15 bg-white text-[#20252B] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFaqItem(idx, 1)}
                            disabled={idx === config.faq.length - 1}
                            aria-label={`Przesun FAQ ${idx + 1} w dol`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#20252B]/15 bg-white text-[#20252B] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFaqItem(idx)}
                            aria-label={`Usun FAQ ${idx + 1}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#9A2C22]/25 bg-white text-[#9A2C22] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        maxLength={240}
                        value={item.question}
                        onChange={(e) => updateFaqItem(idx, "question", e.target.value)}
                        placeholder="Pytanie klienta..."
                        className={INPUT_CLS}
                      />
                      <textarea
                        maxLength={1000}
                        value={item.answer}
                        onChange={(e) => updateFaqItem(idx, "answer", e.target.value)}
                        placeholder="Odpowiedz asystenta..."
                        className={`${INPUT_CLS} min-h-[72px]`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= STEP 6: KNOWLEDGE BASE (RAG) ================= */}
        {step === 6 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 6 - Baza wiedzy i dokumenty firmy (RAG)
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Dodaj dokumenty firmy (TXT, MD, CSV, DOCX lub PDF z warstwa tekstowa), z ktorych asystent bedzie cytowac konkretne fragmenty podczas odpowiedzi. Brak skanow OCR bez tekstu - system poinformuje o tym wprost.
              </p>
            </div>

            {kbDocsLoaded && kbDocs.length > 0 && (
              <div className="space-y-3 rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-[#20252B]">
                    Przypisane dokumenty RAG dla tego asystenta
                  </p>
                  <button
                    type="button"
                    onClick={() => updateField("linkedDocumentIds", null)}
                    className="rounded-lg border border-[#20252B]/16 bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                  >
                    Wszystkie aktywne dokumenty
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {kbDocs.map((doc) => {
                    const isAll =
                      config.linkedDocumentIds === null || config.linkedDocumentIds === undefined;
                    const checked = isAll || config.linkedDocumentIds!.includes(doc.docId);
                    return (
                      <button
                        key={doc.docId}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleLinkedDocument(doc.docId)}
                        className={`flex min-h-[40px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold cursor-pointer ${
                          checked
                            ? "border-[#1F4E4A]/40 bg-[#DCE8E6] text-[#1F4E4A]"
                            : "border-[#20252B]/14 bg-white text-[#4E5866]"
                        }`}
                      >
                        <span className="truncate">{doc.title}</span>
                        <span className="shrink-0 text-[10px] font-semibold">{doc.status}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {user ? (
              <AssistantKnowledgeBasePanel user={user} />
            ) : (
              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 text-xs text-[#4E5866]">
                Zaloguj sie, aby przesylac i indeksowac dokumenty bazy wiedzy.
              </div>
            )}
          </div>
        )}

        {/* ================= STEP 7: PROMPT PREVIEW & TEST ANSWERS ================= */}
        {step === 7 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 7 - Testowanie odpowiedzi i podglad instrukcji
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Sprawdz, jak ustawienia z krokow 1-6 przekladaja sie na instrukcje Prompt Builder v2 oraz przetestuj prawdziwa odpowiedz w trybie sandbox (wymaga zapisanego profilu i aktywnego silnika AI).
              </p>
            </div>

            {/* Live Prompt Builder v2 Digest */}
            <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#20252B]">
                    Podsumowanie aktywnego stylu (Prompt Builder v2)
                  </p>
                  <p className="text-[11px] text-[#4E5866]">
                    Rola: {getRoleLabel(config.roleCategory, config.customRoleTitle)} - Formalnosc:{" "}
                    {FORMALITY_OPTIONS.find((f) => f.id === currentStyle.formality)?.label} - Dlugosc:{" "}
                    {currentStyle.answerLength} - Precyzja: {currentStyle.precision}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCompiledPrompt((v) => !v)}
                  className="rounded-lg border border-[#20252B]/16 bg-white px-3 py-1.5 text-[11px] font-bold text-[#20252B] hover:border-[#A94D0E] cursor-pointer"
                >
                  {showCompiledPrompt ? "Ukryj techniczny podglad" : "Pokaz skompilowane instrukcje"}
                </button>
              </div>
              {showCompiledPrompt && (
                <pre className="max-h-64 overflow-auto rounded-xl bg-[#20252B] p-3.5 font-mono text-[11px] leading-relaxed text-[#F6F3EE] whitespace-pre-wrap">
                  {compiledPromptPreview.systemInstruction}
                </pre>
              )}
            </div>

            {/* Honest Sandbox Runner */}
            <div className="rounded-2xl border border-[#20252B]/12 bg-white p-4 space-y-3">
              <p className="text-xs font-extrabold text-[#20252B]">
                Szybki test odpowiedzi (Sandbox wlasciciela)
              </p>
              {mode === "create" ? (
                <p className="text-xs leading-relaxed text-[#4E5866]">
                  Przejdz do Kroku 8 i kliknij <strong>&quot;Zapisz i przetestuj&quot;</strong>, aby zapisac profil i uruchomic pelny panel rozmow testowych w Workspace (bez symulowanych odpowiedzi).
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={testQuestion}
                      onChange={(e) => setTestQuestion(e.target.value)}
                      placeholder="Wpisz przykladowe pytanie klienta..."
                      className={`${INPUT_CLS} flex-1 min-w-[220px]`}
                    />
                    <button
                      type="button"
                      disabled={testRunning || !testQuestion.trim()}
                      onClick={() => void handleRunWizardSandboxTest()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#A94D0E] disabled:opacity-45 cursor-pointer"
                    >
                      {testRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5 text-[#E98636]" />
                      )}
                      <span>Przetestuj</span>
                    </button>
                  </div>
                  {testError && (
                    <p className="rounded-xl border border-[#A94D0E]/30 bg-[#FDF5EC] p-3 text-xs font-semibold text-[#7F3609]">
                      {testError}
                    </p>
                  )}
                  {testReply && (
                    <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 text-sm text-[#20252B]">
                      <AssistantMarkdownMessage content={testReply} tone="light" />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* ================= STEP 8: GUARDRAILS, PUBLISH & SAVE ================= */}
        {step === 8 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#20252B]">
                  Krok 8 - Powitanie, zasady bezpieczenstwa i zapis asystenta
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                  Ustal powitanie, granice bezpieczenstwa i sprawdz podsumowanie przed zapisaniem profilu.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F4E4A]/30 bg-[#DCE8E6] px-2.5 py-1 text-xs font-extrabold text-[#1F4E4A]">
                <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ostatni krok</span>
              </span>
            </div>

            <div>
              <label htmlFor="asst-greeting" className={LABEL_CLS}>
                Jak asystent powinien rozpoczynac rozmowe? *
              </label>
              <textarea
                id="asst-greeting"
                maxLength={400}
                value={config.greeting}
                onChange={(e) => updateField("greeting", e.target.value)}
                className={TEXTAREA_CLS}
              />
            </div>

            <div>
              <span className={LABEL_CLS}>Zasady bezpieczenstwa (czego nie wolno robic)</span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {GUARDRAIL_PRESET_OPTIONS.map((g) => {
                  const checked = config.guardrails.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleGuardrail(g.id)}
                      className={`flex min-h-[42px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-xs font-bold cursor-pointer ${
                        checked
                          ? "border-[#1F4E4A]/45 bg-[#DCE8E6] text-[#1F4E4A]"
                          : "border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B]/80"
                      }`}
                    >
                      <span
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? "border-[#1F4E4A] bg-[#1F4E4A] text-white"
                            : "border-[#20252B]/25 bg-white"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span>{g.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="asst-fallback" className={LABEL_CLS}>
                  Co ma zrobic, gdy nie zna odpowiedzi? *
                </label>
                <textarea
                  id="asst-fallback"
                  maxLength={400}
                  value={config.fallbackBehavior}
                  onChange={(e) => updateField("fallbackBehavior", e.target.value)}
                  className={TEXTAREA_CLS}
                />
              </div>
              <div>
                <label htmlFor="asst-escalation" className={LABEL_CLS}>
                  Sprawy przekazywane czlowiekowi
                </label>
                <textarea
                  id="asst-escalation"
                  maxLength={600}
                  value={config.escalationTopics}
                  onChange={(e) => updateField("escalationTopics", e.target.value)}
                  placeholder="np. Reklamacje, negocjacje cenowe, umowy niestandardowe"
                  className={TEXTAREA_CLS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="asst-custom-restrictions" className={LABEL_CLS}>
                  Dodatkowe zakazy (opcjonalnie)
                </label>
                <input
                  id="asst-custom-restrictions"
                  type="text"
                  maxLength={500}
                  value={config.customRestrictions}
                  onChange={(e) => updateField("customRestrictions", e.target.value)}
                  placeholder="np. Nie porownuj nas z konkretnymi markami konkurencji"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="asst-model-pref" className={LABEL_CLS}>
                  Preferowany model AI (opcjonalnie)
                </label>
                <select
                  id="asst-model-pref"
                  value={config.preferredModelId ?? ""}
                  onChange={(e) => updateField("preferredModelId", e.target.value || null)}
                  className={INPUT_CLS}
                >
                  <option value="">Domyslny wybor platformy CalcuPDF (zalecane)</option>
                  {APPROVED_PUBLIC_MODELS.map((m) => (
                    <option key={m.modelId} value={m.modelId}>
                      {m.displayName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Compact Readiness Summary */}
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 sm:grid-cols-3 text-xs">
              <div>
                <p className="font-extrabold text-[#A94D0E]">Tozsamosc</p>
                <p className="mt-1 font-bold text-[#20252B]">{config.name || "-"}</p>
                <p className="text-[#4E5866]">
                  {getRoleLabel(config.roleCategory, config.customRoleTitle)}
                </p>
              </div>
              <div>
                <p className="font-extrabold text-[#A94D0E]">Styl i wiedza</p>
                <p className="mt-1 text-[#20252B]">
                  12 parametrow stylu, {config.tasks.length} zadan,{" "}
                  {config.faq.filter((f) => f.question.trim() && f.answer.trim()).length} FAQ
                </p>
              </div>
              <div>
                <p className="font-extrabold text-[#A94D0E]">Bezpieczenstwo</p>
                <p className="mt-1 flex items-center gap-1 text-[#1F4E4A] font-bold">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{config.guardrails.length} aktywnych regul ochrony</span>
                </p>
              </div>
            </div>

            {mode === "create" && (
              <div className="flex items-start gap-3 rounded-2xl border border-[#1F4E4A]/30 bg-[#DCE8E6]/65 p-4 text-xs text-[#1F4E4A]">
                <UserCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong>Informacja o limicie konta:</strong> Utworzenie profilu wykorzystuje jedyny darmowy slot asystenta przypisany do Twojego konta Firebase. Po zapisaniu mozesz dowolnie edytowac profil.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#20252B]/10 pt-4">
              <button
                type="button"
                onClick={handlePrev}
                disabled={busy}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:bg-[#FAF8F4] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Wstecz</span>
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleSaveDraft()}
                  disabled={busy}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#20252B]/20 bg-[#FAF8F4] px-4 py-2 text-xs font-extrabold text-[#20252B] hover:border-[#20252B] disabled:opacity-50 cursor-pointer"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span>Zapisz szkic</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleRequestFinalSave("testing")}
                  disabled={busy}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#1F4E4A]/35 bg-[#DCE8E6] px-4 py-2 text-xs font-extrabold text-[#1F4E4A] hover:bg-[#CFE1DE] disabled:opacity-50 cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span>Zapisz i przetestuj</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleRequestFinalSave("active")}
                  disabled={busy}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#E98636]" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-[#E98636]" />
                  )}
                  <span>{mode === "create" ? "Utworz asystenta" : "Zapisz zmiany"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer Navigation for Steps 1..7 */}
        {step < STEPS.length && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#20252B]/10 pt-5">
            <button
              type="button"
              onClick={handlePrev}
              disabled={step === 1 || busy}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:bg-[#FAF8F4] disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Wstecz</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={busy}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
            >
              <span>{step === STEPS.length - 1 ? "Przejdz do publikacji i zapisu" : "Dalej"}</span>
              <ArrowRight className="h-4 w-4 text-[#E98636]" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {/* Final Confirmation Modal before consuming the single free slot */}
      {confirmCreateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-create-assistant-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/60 p-4"
        >
          <div className="w-full max-w-lg rounded-3xl border border-[#20252B]/15 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E98636]/15 text-[#A94D0E]">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3
                  id="confirm-create-assistant-title"
                  className="text-base font-extrabold text-[#20252B]"
                >
                  Potwierdzenie utworzenia asystenta
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmCreateOpen(false)}
                aria-label="Zamknij okno potwierdzenia"
                className="rounded-lg p-1.5 text-[#4E5866] hover:bg-[#F6F3EE] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm leading-relaxed text-[#20252B]">
              Kazde konto CalcuPDF moze utworzyc jednego darmowego asystenta. Po utworzeniu bedziesz mogl go wielokrotnie edytowac, ale archiwizacja nie przywraca automatycznie wolnego miejsca.
            </p>

            <div className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3 text-xs text-[#4E5866]">
              Profil: <strong className="text-[#20252B]">{config.name}</strong> (
              {getRoleLabel(config.roleCategory, config.customRoleTitle)})
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCreateOpen(false)}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-[#20252B]/18 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:bg-[#FAF8F4] cursor-pointer"
              >
                Wroc do podsumowania
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmedCreate()}
                disabled={busy}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#E98636] px-5 py-2 text-xs font-extrabold text-[#20252B] hover:bg-[#DC7524] disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Utworz mojego asystenta</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
