"use client";

import React, { useEffect, useState } from "react";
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
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import {
  APPROVED_PUBLIC_MODELS,
  AUDIENCE_PRESET_OPTIONS,
  AVATAR_TONE_OPTIONS,
  createDefaultAssistantProfileConfig,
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
  type AssistantRoleCategory,
  type AssistantTaskPreset,
} from "@/lib/assistantStudioTypes";

const STEPS = [
  { id: 1, title: "Tozsamosc", shortLabel: "1. Tozsamosc" },
  { id: 2, title: "Zakres pomocy", shortLabel: "2. Zakres" },
  { id: 3, title: "Klient i styl", shortLabel: "3. Styl" },
  { id: 4, title: "Wiedza i firma", shortLabel: "4. Wiedza" },
  { id: 5, title: "Zasady i powitanie", shortLabel: "5. Zasady" },
  { id: 6, title: "Podsumowanie", shortLabel: "6. Zapis" },
] as const;

const INPUT_CLS =
  "w-full rounded-xl border border-[#20252B]/18 bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#20252B] placeholder:text-[#20252B]/45 transition-colors motion-reduce:transition-none focus:border-[#20252B] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E98636]/40";

const TEXTAREA_CLS = `${INPUT_CLS} min-h-[96px] resize-y leading-relaxed`;
const LABEL_CLS = "mb-1.5 block text-xs font-extrabold tracking-tight text-[#20252B]";

export interface AssistantStudioWizardProps {
  mode: "create" | "edit";
  initialConfig?: AssistantProfileConfig;
  initialStatus?: "draft" | "active";
  busy?: boolean;
  serverError?: string | null;
  onCancel?: () => void;
  onSubmit: (config: AssistantProfileConfig, saveMode: "draft" | "active") => Promise<void>;
}

export function AssistantStudioWizard({
  mode,
  initialConfig,
  busy = false,
  serverError = null,
  onCancel,
  onSubmit,
}: AssistantStudioWizardProps) {
  const [step, setStep] = useState<number>(1);
  const [config, setConfig] = useState<AssistantProfileConfig>(() =>
    initialConfig ? structuredClone(initialConfig) : createDefaultAssistantProfileConfig()
  );
  const [stepError, setStepError] = useState<string | null>(null);
  const [confirmCreateOpen, setConfirmCreateOpen] = useState(false);

  // Close confirmation modal on Escape
  useEffect(() => {
    if (!confirmCreateOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmCreateOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmCreateOpen]);

  const updateField = <K extends keyof AssistantProfileConfig>(
    key: K,
    value: AssistantProfileConfig[K]
  ) => {
    setStepError(null);
    setConfig((prev) => ({ ...prev, [key]: value }));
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
      if (prev.personalityTraits.includes(traitId)) {
        return {
          ...prev,
          personalityTraits: prev.personalityTraits.filter((t) => t !== traitId),
        };
      }
      if (prev.personalityTraits.length >= 5) {
        setStepError("Wybierz maksymalnie 5 cech charakteru, aby styl pozostal spojny.");
        return prev;
      }
      return {
        ...prev,
        personalityTraits: [...prev.personalityTraits, traitId],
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
        setStepError("Podaj nazwe asystenta (minimum 3 znaki).");
        return false;
      }
      if (config.roleCategory === "other" && config.customRoleTitle.trim().length < 3) {
        setStepError("Dla kategorii 'Inny' wpisz nazwe stanowiska lub roli (min. 3 znaki).");
        return false;
      }
      if (config.roleDescription.trim().length < 10) {
        setStepError("Opisz krotko role asystenta (minimum 10 znakow) lub kliknij przyklad.");
        return false;
      }
    }
    if (targetStep === 2) {
      if (config.tasks.length === 0) {
        setStepError("Wybierz co najmniej jedno zadanie, w ktorym ma pomagac asystent.");
        return false;
      }
    }
    if (targetStep === 3) {
      if (config.targetAudiences.length === 0) {
        setStepError("Wybierz co najmniej jedna grupe odbiorcow.");
        return false;
      }
      if (config.personalityTraits.length === 0) {
        setStepError("Wybierz co najmniej jedna ceche charakteru asystenta.");
        return false;
      }
    }
    if (targetStep === 4) {
      for (let i = 0; i < config.faq.length; i++) {
        const q = config.faq[i].question.trim();
        const a = config.faq[i].answer.trim();
        if ((q && !a) || (!q && a) || (q && q.length < 3) || (a && a.length < 3)) {
          setStepError(`Uzupelnij pytanie i odpowiedz w FAQ #${i + 1} (min. 3 znaki) lub usun pusty wiersz.`);
          return false;
        }
      }
    }
    if (targetStep === 5) {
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
    setStep((s) => Math.min(6, s + 1));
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

  const handleRequestFinalSave = async () => {
    const check = validateAssistantProfileConfig(config, { allowDraftPartial: false });
    if (!check.ok) {
      setStepError(check.error);
      return;
    }
    setStepError(null);
    if (mode === "create") {
      setConfirmCreateOpen(true);
    } else {
      await onSubmit(check.data, "active");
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
    await onSubmit(check.data, "active");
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
                ? "Assistant Studio - Kreator 5 krokow"
                : "Edycja profilu asystenta"}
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

        {/* Step Navigation Pills */}
        <nav
          aria-label="Etapy kreatora asystenta"
          className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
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
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer ${
                  isCurrent
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : isDone
                      ? "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]"
                      : "border-[#20252B]/12 bg-[#FAF8F4] text-[#20252B]/75 hover:border-[#20252B]/30"
                }`}
              >
                {isDone && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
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
        {/* ================= STEP 1: IDENTITY ================= */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 1 - Tozsamosc asystenta
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Okresl nazwe i role swojego asystenta prostym jezykiem. Nie musisz pisac technicznych promptow.
              </p>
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
              <span className={LABEL_CLS}>Kim jest Twoj asystent? *</span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {ROLE_CATEGORY_OPTIONS.map((opt) => {
                  const active = config.roleCategory === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateField("roleCategory", opt.id)}
                      className={`flex min-h-[46px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer ${
                        active
                          ? "border-[#E98636] bg-[#E98636]/12 text-[#20252B]"
                          : "border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B]/80 hover:border-[#20252B]/35"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="h-4 w-4 text-[#A94D0E] shrink-0" aria-hidden="true" />}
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
                  placeholder="np. Asystent rezerwacji kliniki stomatologicznej"
                  className={INPUT_CLS}
                />
              </div>
            )}

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="asst-role-desc" className="text-xs font-extrabold tracking-tight text-[#20252B]">
                  Opisz krotko jego role *
                </label>
                {selectedRoleOption && (
                  <button
                    type="button"
                    onClick={() => applyRoleExample(selectedRoleOption.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E98636]/45 bg-[#E98636]/12 px-2.5 py-1 text-[11px] font-extrabold text-[#A94D0E] hover:bg-[#E98636]/20 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>Wstaw przyklad dla: {selectedRoleOption.label}</span>
                  </button>
                )}
              </div>
              <textarea
                id="asst-role-desc"
                maxLength={500}
                value={config.roleDescription}
                onChange={(e) => updateField("roleDescription", e.target.value)}
                placeholder="Przyklad: Jestes profesjonalnym managerem sprzedazy samochodow premium. Pomagasz klientom poznac nasza oferte i odpowiadasz na pytania dotyczace pojazdow."
                className={TEXTAREA_CLS}
              />
              <p className="mt-1 text-[11px] text-[#4E5866]">
                {config.roleDescription.length} / 500 znakow
              </p>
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

        {/* ================= STEP 2: SCOPE OF HELP ================= */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 2 - Zakres pomocy
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Zaznacz zadania, ktorymi ma zajmowac sie Twoj asystent podczas kontaktu z klientem.
              </p>
            </div>

            <div>
              <span className={LABEL_CLS}>W czym ma pomagac Twoj asystent? (wybierz jedno lub wiecej) *</span>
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
                      className={`flex min-h-[46px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer ${
                        checked
                          ? "border-[#1F4E4A]/45 bg-[#DCE8E6] text-[#1F4E4A]"
                          : "border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B]/85 hover:border-[#20252B]/30"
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

            <div>
              <label htmlFor="asst-other-tasks" className={LABEL_CLS}>
                Inne zadania (opcjonalnie)
              </label>
              <input
                id="asst-other-tasks"
                type="text"
                maxLength={400}
                value={config.otherTasks}
                onChange={(e) => updateField("otherTasks", e.target.value)}
                placeholder="np. Zbieranie danych do wstepnej wyceny lub umawianie rozmowy z doradca"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="asst-detailed-resp" className={LABEL_CLS}>
                Dokladniejszy opis obowiazkow (opcjonalnie)
              </label>
              <textarea
                id="asst-detailed-resp"
                maxLength={1000}
                value={config.detailedResponsibilities}
                onChange={(e) => updateField("detailedResponsibilities", e.target.value)}
                placeholder="Opisz typowe sytuacje, w ktorych asystent powinien pomoc klientowi krok po kroku."
                className={TEXTAREA_CLS}
              />
              <p className="mt-1 text-[11px] text-[#4E5866]">
                {config.detailedResponsibilities.length} / 1000 znakow
              </p>
            </div>
          </div>
        )}

        {/* ================= STEP 3: AUDIENCE & STYLE ================= */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 3 - Klient i styl komunikacji
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Dopasuj sposob wypowiedzi do odbiorcow Twojej firmy.
              </p>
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
                          checked ? "border-[#A94D0E] bg-[#A94D0E] text-white" : "border-[#20252B]/25 bg-white"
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

            <div>
              <span className={LABEL_CLS}>Jaki ma byc jego charakter? (wybierz 1-5 cech) *</span>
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
                      {checked && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className={LABEL_CLS}>Poziom formalnosci *</span>
                <div className="space-y-2">
                  {FORMALITY_OPTIONS.map((f) => {
                    const active = config.formality === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updateField("formality", f.id)}
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-left cursor-pointer ${
                          active
                            ? "border-[#20252B] bg-[#20252B] text-white"
                            : "border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B]"
                        }`}
                      >
                        <div className="text-xs font-extrabold">{f.label}</div>
                        <div className={`mt-0.5 text-[11px] ${active ? "text-[#D2D6DC]" : "text-[#4E5866]"}`}>
                          {f.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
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
                <p className="mt-2 text-xs leading-relaxed text-[#4E5866]">
                  Wybor jezyka okresla docelowy sposob prowadzenia rozmowy po aktywacji silnika AI w PHASE 21.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 4: KNOWLEDGE & COMPANY ================= */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 4 - Wiedza i informacje o firmie
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Wpisz podstawowe informacje, na podstawie ktorych asystent bedzie odpowiadal. W tym etapie korzystamy wylacznie ze strukturalnych pol tekstowych (bez pobierania zewnetrznych stron i plikow).
              </p>
            </div>

            {/* Mandatory Privacy & Security Warning */}
            <div className="flex items-start gap-3 rounded-2xl border border-[#E98636]/45 bg-[#E98636]/10 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
              <div className="text-xs leading-relaxed text-[#20252B]">
                <p className="font-extrabold text-[#A94D0E]">
                  Wazna zasada bezpieczenstwa danych:
                </p>
                <p className="mt-0.5">
                  Nie wpisuj tutaj hasel, kluczy API, numerow kart platniczych, zbednych danych osobowych klientow ani danych szczegolnych kategorii (np. medycznych lub finansowych osob trzecich).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label htmlFor="asst-company-desc" className={LABEL_CLS}>
                  Opis firmy
                </label>
                <textarea
                  id="asst-company-desc"
                  maxLength={1500}
                  value={config.companyDescription}
                  onChange={(e) => updateField("companyDescription", e.target.value)}
                  placeholder="Czym zajmuje sie firma, jak dlugo dziala i co ja wyroznia?"
                  className={TEXTAREA_CLS}
                />
              </div>

              <div>
                <label htmlFor="asst-offer" className={LABEL_CLS}>
                  Oferta
                </label>
                <textarea
                  id="asst-offer"
                  maxLength={1500}
                  value={config.offerSummary}
                  onChange={(e) => updateField("offerSummary", e.target.value)}
                  placeholder="Glowne korzysci oferty, warunki wspolpracy, terminy realizacji."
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
                  placeholder="Wymien glowne produkty, pakiety lub kategorie uslug."
                  className={TEXTAREA_CLS}
                />
              </div>

              <div>
                <label htmlFor="asst-key-info" className={LABEL_CLS}>
                  Najwazniejsze informacje
                </label>
                <textarea
                  id="asst-key-info"
                  maxLength={1200}
                  value={config.keyInformation}
                  onChange={(e) => updateField("keyInformation", e.target.value)}
                  placeholder="Godziny pracy, terminy dostaw, zasady rezerwacji, gwarancja."
                  className={TEXTAREA_CLS}
                />
              </div>

              <div>
                <label htmlFor="asst-pricing" className={LABEL_CLS}>
                  Cennik (opcjonalnie)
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

              <div className="space-y-4">
                <div>
                  <label htmlFor="asst-contact" className={LABEL_CLS}>
                    Informacje kontaktowe (publiczne)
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
            </div>

            {/* Dynamic FAQ Builder */}
            <div className="space-y-3 border-t border-[#20252B]/10 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-[#20252B]">
                    FAQ - Najczestsze pytania i odpowiedzi ({config.faq.length} / {MAX_FAQ_ITEMS})
                  </h4>
                  <p className="text-xs text-[#4E5866]">
                    Dodaj pary Pytanie klienta - Odpowiedz asystenta i ustal ich kolejnosc.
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
                <div className="rounded-2xl border border-dashed border-[#20252B]/20 bg-[#FAF8F4] p-5 text-center text-xs text-[#4E5866]">
                  Brak wpisow FAQ. Mozesz dodac najczestsze pytania klientow albo przejsc dalej.
                </div>
              ) : (
                <div className="space-y-3">
                  {config.faq.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[#20252B]/14 bg-[#FAF8F4] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#A94D0E]">
                          FAQ #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveFaqItem(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Przesun FAQ ${idx + 1} w gore`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#20252B]/15 bg-white text-[#20252B] hover:bg-[#F6F3EE] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFaqItem(idx, 1)}
                            disabled={idx === config.faq.length - 1}
                            aria-label={`Przesun FAQ ${idx + 1} w dol`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#20252B]/15 bg-white text-[#20252B] hover:bg-[#F6F3EE] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFaqItem(idx)}
                            aria-label={`Usun FAQ ${idx + 1}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#9A2C22]/25 bg-white text-[#9A2C22] hover:bg-[#FBEAE8] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <div>
                        <label htmlFor={`faq-q-${idx}`} className="mb-1 block text-[11px] font-bold text-[#20252B]">
                          Pytanie klienta
                        </label>
                        <input
                          id={`faq-q-${idx}`}
                          type="text"
                          maxLength={240}
                          value={item.question}
                          onChange={(e) => updateFaqItem(idx, "question", e.target.value)}
                          placeholder="np. Ile trwa realizacja zamowienia?"
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label htmlFor={`faq-a-${idx}`} className="mb-1 block text-[11px] font-bold text-[#20252B]">
                          Odpowiedz asystenta
                        </label>
                        <textarea
                          id={`faq-a-${idx}`}
                          maxLength={1000}
                          value={item.answer}
                          onChange={(e) => updateFaqItem(idx, "answer", e.target.value)}
                          placeholder="np. Standardowy czas realizacji wynosi 2-3 dni robocze."
                          className={`${INPUT_CLS} min-h-[72px]`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= STEP 5: RULES & GREETING ================= */}
        {step === 5 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-[#20252B]">
                Krok 5 - Zasady i powitanie
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                Ustal pierwsza wiadomosc, granice bezpieczenstwa oraz sposob reakcji, gdy asystent nie zna odpowiedzi.
              </p>
            </div>

            <div>
              <label htmlFor="asst-greeting" className={LABEL_CLS}>
                Jak powinien rozpoczynac rozmowe? *
              </label>
              <textarea
                id="asst-greeting"
                maxLength={400}
                value={config.greeting}
                onChange={(e) => updateField("greeting", e.target.value)}
                placeholder="Dzien dobry! Jestem asystentem obslugi klienta. Chetnie odpowiem na pytania dotyczace naszej oferty."
                className={TEXTAREA_CLS}
              />
            </div>

            <div>
              <span className={LABEL_CLS}>Czego nie powinien robic?</span>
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
                      className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-xs font-bold cursor-pointer ${
                        checked
                          ? "border-[#1F4E4A]/45 bg-[#DCE8E6] text-[#1F4E4A]"
                          : "border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B]/80"
                      }`}
                    >
                      <span
                        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                          checked ? "border-[#1F4E4A] bg-[#1F4E4A] text-white" : "border-[#20252B]/25 bg-white"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                      </span>
                      <span>{g.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="asst-custom-restrictions" className={LABEL_CLS}>
                Dodatkowe zakazy lub reguly (opcjonalnie)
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
              <label htmlFor="asst-fallback" className={LABEL_CLS}>
                Co ma zrobic, kiedy nie zna odpowiedzi? *
              </label>
              <textarea
                id="asst-fallback"
                maxLength={400}
                value={config.fallbackBehavior}
                onChange={(e) => updateField("fallbackBehavior", e.target.value)}
                placeholder="Nie mam wystarczajacych informacji, aby odpowiedziec. Moge przekazac Twoje pytanie pracownikowi firmy."
                className={TEXTAREA_CLS}
              />
            </div>

            <div>
              <label htmlFor="asst-escalation" className={LABEL_CLS}>
                Informacje, ktore powinien przekazywac czlowiekowi
              </label>
              <textarea
                id="asst-escalation"
                maxLength={600}
                value={config.escalationTopics}
                onChange={(e) => updateField("escalationTopics", e.target.value)}
                placeholder="np. Reklamacje, indywidualne negocjacje cenowe, umowy niestandardowe, sprawy prawne"
                className={`${INPUT_CLS} min-h-[76px]`}
              />
            </div>

            {/* Optional Phase 21 public model preference (strictly public catalog IDs, zero secrets) */}
            <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 space-y-2">
              <label htmlFor="asst-model-pref" className="block text-xs font-extrabold text-[#20252B]">
                Preferencja modelu dla przyszlego silnika rozmow (opcjonalnie - PHASE 21)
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
              <p className="text-[11px] text-[#4E5866]">
                Zapisuje wylacznie publiczna preferencje modelu (status runtime: nieaktywne w PHASE 20). Klucze API sa zarzadzane wylacznie po stronie serwera.
              </p>
            </div>
          </div>
        )}

        {/* ================= STEP 6: SUMMARY & SAVE ================= */}
        {step === 6 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#20252B]">
                  Podsumowanie konfiguracji asystenta
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                  Sprawdz wszystkie ustawienia przed zapisem. Profil zapisuje sie trwale w bazie i bedzie gotowy na aktywacje silnika rozmow w kolejnym etapie.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F4E4A]/30 bg-[#DCE8E6] px-2.5 py-1 text-xs font-extrabold text-[#1F4E4A]">
                <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gotowe do zapisu</span>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
                  1. Tozsamosc
                </p>
                <p className="text-sm font-extrabold text-[#20252B]">{config.name || "-"}</p>
                <p className="text-xs font-bold text-[#1F4E4A]">
                  {getRoleLabel(config.roleCategory, config.customRoleTitle)}
                </p>
                <p className="text-xs leading-relaxed text-[#4E5866]">{config.roleDescription || "-"}</p>
              </div>

              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
                  2. Zadania
                </p>
                <ul className="space-y-1 text-xs text-[#20252B]">
                  {config.tasks.map((tId) => (
                    <li key={tId} className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#1F4E4A] shrink-0" aria-hidden="true" />
                      <span>{TASK_PRESET_OPTIONS.find((o) => o.id === tId)?.label ?? tId}</span>
                    </li>
                  ))}
                </ul>
                {config.otherTasks && (
                  <p className="text-xs text-[#4E5866]">Inne: {config.otherTasks}</p>
                )}
              </div>

              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
                  3. Odbiorcy i styl
                </p>
                <p className="text-xs text-[#20252B]">
                  <span className="font-bold">Odbiorcy: </span>
                  {config.targetAudiences
                    .map((id) => AUDIENCE_PRESET_OPTIONS.find((o) => o.id === id)?.label ?? id)
                    .join(", ")}
                </p>
                <p className="text-xs text-[#20252B]">
                  <span className="font-bold">Charakter: </span>
                  {config.personalityTraits
                    .map((id) => PERSONALITY_TRAIT_OPTIONS.find((o) => o.id === id)?.label ?? id)
                    .join(", ")}
                </p>
                <p className="text-xs text-[#20252B]">
                  <span className="font-bold">Formalnosc: </span>
                  {FORMALITY_OPTIONS.find((f) => f.id === config.formality)?.label} ·{" "}
                  <span className="font-bold">Jezyk: </span>
                  {LANGUAGE_OPTIONS.find((l) => l.id === config.language)?.label}
                </p>
              </div>

              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
                  4. Wiedza i FAQ
                </p>
                <p className="text-xs text-[#20252B]">
                  <span className="font-bold">Opis firmy: </span>
                  {config.companyDescription ? `${config.companyDescription.slice(0, 120)}${config.companyDescription.length > 120 ? "..." : ""}` : "Nie podano"}
                </p>
                <p className="text-xs text-[#20252B]">
                  <span className="font-bold">Liczba par FAQ: </span>
                  {config.faq.filter((f) => f.question.trim() && f.answer.trim()).length}
                </p>
                {config.serviceArea && (
                  <p className="text-xs text-[#20252B]">
                    <span className="font-bold">Obszar: </span>
                    {config.serviceArea}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[#20252B]/12 bg-[#FAF8F4] p-4 space-y-2 md:col-span-2">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
                  5. Powitanie i zasady bezpieczenstwa
                </p>
                <div className="rounded-xl border border-[#20252B]/10 bg-white p-3 text-xs text-[#20252B]">
                  <span className="inline-flex items-center gap-1 font-extrabold text-[#1F4E4A]">
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    Powitanie:
                  </span>{" "}
                  {config.greeting}
                </div>
                <p className="text-xs text-[#20252B]">
                  <span className="font-bold">Ograniczenia: </span>
                  {config.guardrails.length > 0
                    ? config.guardrails
                        .map((id) => GUARDRAIL_PRESET_OPTIONS.find((g) => g.id === id)?.label ?? id)
                        .join("; ")
                    : "Brak zaznaczonych"}
                </p>
                <p className="text-xs text-[#20252B]">
                  <span className="font-bold">Gdy nie zna odpowiedzi: </span>
                  {config.fallbackBehavior}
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
                onClick={() => setStep(1)}
                disabled={busy}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:bg-[#FAF8F4] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Wroc i edytuj</span>
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleSaveDraft()}
                  disabled={busy}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#20252B]/20 bg-[#FAF8F4] px-4 py-2 text-xs font-extrabold text-[#20252B] hover:border-[#20252B] disabled:opacity-50 cursor-pointer"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span>Zapisz wersje robocza</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleRequestFinalSave()}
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

        {/* Footer Navigation for Steps 1..5 */}
        {step < 6 && (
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
              <span>{step === 5 ? "Przejdz do podsumowania" : "Dalej"}</span>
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
              Kazde konto CalcuPDF moze utworzyc jednego darmowego asystenta. Po utworzeniu bedziesz mogl go edytowac, ale usuniecie lub archiwizacja nie przywraca automatycznie wolnego miejsca.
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
