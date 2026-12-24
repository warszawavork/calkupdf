"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Eye,
  KeyRound,
  Layers,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Users,
} from "lucide-react";
import {
  AI_ASSISTANT_PREVIEW_PRESETS,
  AI_PROVIDER_CATALOG,
  type AiAccessStatusResponse,
  type AssistantFallbackMode,
  type AssistantFormality,
  type AssistantTone,
  type AssistantWizardDraft,
  buildPreviewSystemInstruction,
} from "@/lib/aiAssistantsContracts";
import type { Lang } from "@/lib/i18n";

interface AiAssistantWizardPreviewProps {
  lang: Lang;
  accessInfo: AiAccessStatusResponse;
}

const STEPS = [
  { id: 1, titlePl: "1. Tożsamość", titleEn: "1. Identity" },
  { id: 2, titlePl: "2. Zakres", titleEn: "2. Scope" },
  { id: 3, titlePl: "3. Odbiorcy i styl", titleEn: "3. Audience & Voice" },
  { id: 4, titlePl: "4. Wiedza i granice", titleEn: "4. Knowledge & Safety" },
  { id: 5, titlePl: "5. Rozmowa i fallback", titleEn: "5. Conversation & Fallback" },
] as const;

function cloneDraft(draft: AssistantWizardDraft): AssistantWizardDraft {
  return {
    ...draft,
    typicalSituations: [...draft.typicalSituations],
    frequentQuestions: [...draft.frequentQuestions],
    boundariesAndRestrictions: [...draft.boundariesAndRestrictions],
    starterQuestions: [...draft.starterQuestions],
  };
}

function linesToArray(raw: string): string[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function AiAssistantWizardPreview({
  lang,
  accessInfo,
}: AiAssistantWizardPreviewProps) {
  const pl = lang === "pl";
  const [activeTab, setActiveTab] = useState<"wizard" | "operations">("wizard");
  const [step, setStep] = useState<number>(1);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    AI_ASSISTANT_PREVIEW_PRESETS[0].id
  );
  const [draft, setDraft] = useState<AssistantWizardDraft>(() =>
    cloneDraft(AI_ASSISTANT_PREVIEW_PRESETS[0].draft)
  );

  const compiledInstruction = useMemo(
    () => buildPreviewSystemInstruction(draft),
    [draft]
  );

  const applyPreset = (presetId: string) => {
    const preset = AI_ASSISTANT_PREVIEW_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setDraft(cloneDraft(preset.draft));
  };

  const providerMap = accessInfo.providersConfigured ?? {
    gemini: false,
    groq: false,
    openrouter: false,
    cloudflareAi: false,
  };

  const isProviderConfigured = (id: string): boolean => {
    if (id === "gemini") return providerMap.gemini;
    if (id === "groq") return providerMap.groq;
    if (id === "openrouter") return providerMap.openrouter;
    if (id === "cloudflare-workers-ai") return providerMap.cloudflareAi;
    return false;
  };

  const inputClass =
    "w-full rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2.5 text-sm text-[#20252B] placeholder:text-[#7B8491] focus:border-[#A94D0E] focus:outline-none focus:ring-2 focus:ring-[#E98636]/25";
  const labelClass = "mb-1.5 block text-xs font-bold text-[#20252B]";

  return (
    <div className="space-y-6">
      {/* HONEST PREVIEW BANNER */}
      <div className="rounded-2xl border border-[#E98636]/45 bg-[#FDF2E7] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#20252B] text-[#E98636]">
              <Eye className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
                <span>{pl ? "Tryb PREVIEW - Fundament produktu" : "PREVIEW Mode - Product Foundation"}</span>
                <span aria-hidden="true">·</span>
                <span>{pl ? "Tylko lokalny podgląd UI" : "Local UI Prototype Only"}</span>
              </div>
              <p className="max-w-3xl text-xs leading-relaxed text-[#2F3640] sm:text-[13px]">
                {pl
                  ? "Ten panel prezentuje architekturę i 5-etapowy kreator Asystentów AI wyłącznie dla zweryfikowanego administratora. W PHASE 18 nie są uruchamiane żadne produkcyjne zapytania do dostawców AI, nie zapisujemy danych do Firestore i nie wyświetlamy sztucznych statystyk."
                  : "This console previews the 5-step AI Assistant Creator and Admin AI Operations architecture for verified administrators only. In Phase 18 no live AI provider calls or production Firestore writes are executed."}
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label={pl ? "Widoki panelu Asystentów AI" : "AI Assistants preview tabs"}
            className="flex items-center gap-1 rounded-xl border border-[#20252B]/14 bg-white p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "wizard"}
              onClick={() => setActiveTab("wizard")}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "wizard"
                  ? "bg-[#20252B] text-white"
                  : "text-[#4E5866] hover:text-[#20252B]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>{pl ? "Kreator 5 kroków (Preview)" : "5-Step Creator (Preview)"}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "operations"}
              onClick={() => setActiveTab("operations")}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "operations"
                  ? "bg-[#20252B] text-white"
                  : "text-[#4E5866] hover:text-[#20252B]"
              }`}
            >
              <Sliders className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>{pl ? "Operacje AI Admina (Spec)" : "Admin AI Ops (Spec)"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: 5-STEP ASSISTANT CREATOR PREVIEW */}
      {activeTab === "wizard" && (
        <div className="space-y-6">
          {/* Example Preset Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#20252B]/12 bg-white p-4">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#5A626C]">
                {pl ? "Gotowe przykłady do testu kreatora" : "Realistic Creator Presets"}
              </div>
              <p className="mt-0.5 text-xs text-[#4E5866]">
                {pl
                  ? "Przełączaj między branżami, aby ocenić ergonomię formularza i strukturę profilu asystenta."
                  : "Switch presets to inspect form ergonomics and compiled system prompt structure."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {AI_ASSISTANT_PREVIEW_PRESETS.map((preset) => {
                const active = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`min-h-[38px] rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "border-[#20252B] bg-[#20252B] text-white"
                        : "border-[#20252B]/14 bg-[#FAF8F4] text-[#20252B] hover:border-[#A94D0E]"
                    }`}
                  >
                    {preset.labelPl}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => applyPreset(selectedPresetId)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3 py-2 text-xs font-bold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
                title={pl ? "Przywróć wartości wybranego szablonu" : "Reset current preset"}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pl ? "Resetuj" : "Reset"}</span>
              </button>
            </div>
          </div>

          {/* 5-Step Progress Navigation */}
          <nav
            aria-label={pl ? "Kroki kreatora asystenta AI" : "AI assistant wizard steps"}
            className="grid grid-cols-2 gap-2 sm:grid-cols-5"
          >
            {STEPS.map((s) => {
              const active = step === s.id;
              const completed = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  aria-current={active ? "step" : undefined}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? "border-[#20252B] bg-[#20252B] text-white"
                      : completed
                        ? "border-[#1F4E4A]/30 bg-[#DCE8E6]/50 text-[#1F4E4A]"
                        : "border-[#20252B]/12 bg-white text-[#4E5866] hover:border-[#A94D0E]"
                  }`}
                >
                  <span className="truncate">{pl ? s.titlePl : s.titleEn}</span>
                  {completed && (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Main 12-Col Creator + Live Preview Split */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* LEFT 7 COLS: ACTIVE STEP FORM */}
            <div className="space-y-5 rounded-3xl border border-[#20252B]/12 bg-white p-6 sm:p-7 lg:col-span-7">
              {step === 1 && (
                <div className="space-y-4">
                  <div className="border-b border-[#20252B]/10 pb-3">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                      {pl ? "Krok 1 z 5" : "Step 1 of 5"}
                    </span>
                    <h2 className="mt-1 text-lg font-extrabold text-[#20252B]">
                      {pl
                        ? "Nazwa, rola, specjalizacja i branża asystenta"
                        : "Assistant Identity, Role & Specialization"}
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ai-name" className={labelClass}>
                        {pl ? "Nazwa asystenta" : "Assistant name"}
                      </label>
                      <input
                        id="ai-name"
                        type="text"
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="ai-industry" className={labelClass}>
                        {pl ? "Branża / segment" : "Industry"}
                      </label>
                      <input
                        id="ai-industry"
                        type="text"
                        value={draft.industry}
                        onChange={(e) => setDraft({ ...draft, industry: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ai-role" className={labelClass}>
                      {pl ? "Rola zawodowa" : "Professional role"}
                    </label>
                    <input
                      id="ai-role"
                      type="text"
                      value={draft.role}
                      onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ai-spec" className={labelClass}>
                      {pl ? "Specjalizacja i cel biznesowy" : "Specialization"}
                    </label>
                    <textarea
                      id="ai-spec"
                      rows={3}
                      value={draft.specialization}
                      onChange={(e) =>
                        setDraft({ ...draft, specialization: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="border-b border-[#20252B]/10 pb-3">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                      {pl ? "Krok 2 z 5" : "Step 2 of 5"}
                    </span>
                    <h2 className="mt-1 text-lg font-extrabold text-[#20252B]">
                      {pl
                        ? "Zakres pomocy, główne sytuacje i typowe pytania"
                        : "Scope of Help, Scenarios & Typical Questions"}
                    </h2>
                  </div>

                  <div>
                    <label htmlFor="ai-scope" className={labelClass}>
                      {pl ? "W czym dokładnie asystent pomaga?" : "Core help scope"}
                    </label>
                    <textarea
                      id="ai-scope"
                      rows={3}
                      value={draft.helpScope}
                      onChange={(e) => setDraft({ ...draft, helpScope: e.target.value })}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ai-situations" className={labelClass}>
                      {pl
                        ? "Główne sytuacje rozmów (po jednej w linii)"
                        : "Main scenarios (one per line)"}
                    </label>
                    <textarea
                      id="ai-situations"
                      rows={4}
                      value={draft.typicalSituations.join("\n")}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          typicalSituations: linesToArray(e.target.value),
                        })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ai-questions" className={labelClass}>
                      {pl
                        ? "Najczęstsze pytania użytkowników (po jednym w linii)"
                        : "Frequent user questions (one per line)"}
                    </label>
                    <textarea
                      id="ai-questions"
                      rows={4}
                      value={draft.frequentQuestions.join("\n")}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          frequentQuestions: linesToArray(e.target.value),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div className="border-b border-[#20252B]/10 pb-3">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                      {pl ? "Krok 3 z 5" : "Step 3 of 5"}
                    </span>
                    <h2 className="mt-1 text-lg font-extrabold text-[#20252B]">
                      {pl
                        ? "Grupa docelowa, język, ton i poziom formalności"
                        : "Target Audience, Language, Tone & Formality"}
                    </h2>
                  </div>

                  <div>
                    <label htmlFor="ai-audience" className={labelClass}>
                      {pl ? "Grupa docelowa odbiorców" : "Target audience"}
                    </label>
                    <input
                      id="ai-audience"
                      type="text"
                      value={draft.targetAudience}
                      onChange={(e) =>
                        setDraft({ ...draft, targetAudience: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="ai-lang" className={labelClass}>
                        {pl ? "Język rozmów" : "Language"}
                      </label>
                      <select
                        id="ai-lang"
                        value={draft.language}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            language: e.target.value as AssistantWizardDraft["language"],
                          })
                        }
                        className={inputClass}
                      >
                        <option value="pl">Polski (PL)</option>
                        <option value="en">English (EN)</option>
                        <option value="pl_en">Dwujęzyczny (PL + EN)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="ai-tone" className={labelClass}>
                        {pl ? "Ton komunikacji" : "Communication tone"}
                      </label>
                      <select
                        id="ai-tone"
                        value={draft.tone}
                        onChange={(e) =>
                          setDraft({ ...draft, tone: e.target.value as AssistantTone })
                        }
                        className={inputClass}
                      >
                        <option value="doradczy">Doradczy i pomocny</option>
                        <option value="ekspercki">Ekspercki i rzeczowy</option>
                        <option value="konkretny">Konkretny (krótkie punkty)</option>
                        <option value="uprzejmy">Uprzejmy i spokojny</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="ai-formality" className={labelClass}>
                        {pl ? "Poziom formalności" : "Formality"}
                      </label>
                      <select
                        id="ai-formality"
                        value={draft.formality}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            formality: e.target.value as AssistantFormality,
                          })
                        }
                        className={inputClass}
                      >
                        <option value="formalny_pan_pani">Formalny (Pan/Pani)</option>
                        <option value="polformalny">Półformalny</option>
                        <option value="bezposredni_ty">Bezpośredni (na Ty)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-4">
                  <div className="border-b border-[#20252B]/10 pb-3">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                      {pl ? "Krok 4 z 5" : "Step 4 of 5"}
                    </span>
                    <h2 className="mt-1 text-lg font-extrabold text-[#20252B]">
                      {pl
                        ? "Wiedza o firmie, oferta, FAQ oraz granice bezpieczeństwa"
                        : "Company Knowledge, FAQ & Safety Boundaries"}
                    </h2>
                  </div>

                  <div>
                    <label htmlFor="ai-company" className={labelClass}>
                      {pl ? "Opis firmy i kontekst" : "Company context"}
                    </label>
                    <textarea
                      id="ai-company"
                      rows={3}
                      value={draft.companySummary}
                      onChange={(e) =>
                        setDraft({ ...draft, companySummary: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ai-products" className={labelClass}>
                      {pl ? "Produkty, usługi i cennik ogólny" : "Products and services"}
                    </label>
                    <textarea
                      id="ai-products"
                      rows={2}
                      value={draft.productsAndServices}
                      onChange={(e) =>
                        setDraft({ ...draft, productsAndServices: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ai-faq-notes" className={labelClass}>
                      {pl ? "Kluczowe zasady / baza FAQ" : "Key FAQ facts"}
                    </label>
                    <textarea
                      id="ai-faq-notes"
                      rows={2}
                      value={draft.faqNotes}
                      onChange={(e) => setDraft({ ...draft, faqNotes: e.target.value })}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ai-guardrails" className={labelClass}>
                      {pl
                        ? "Ograniczenia i tematy zakazane (po jednym w linii)"
                        : "Guardrails & forbidden topics (one per line)"}
                    </label>
                    <textarea
                      id="ai-guardrails"
                      rows={4}
                      value={draft.boundariesAndRestrictions.join("\n")}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          boundariesAndRestrictions: linesToArray(e.target.value),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {step === 5 && (
                <div className="space-y-4">
                  <div className="border-b border-[#20252B]/10 pb-3">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                      {pl ? "Krok 5 z 5" : "Step 5 of 5"}
                    </span>
                    <h2 className="mt-1 text-lg font-extrabold text-[#20252B]">
                      {pl
                        ? "Komunikat powitalny, pytania startowe i zachowanie fallback"
                        : "Welcome Message, Starter Prompts & Fallback Policy"}
                    </h2>
                  </div>

                  <div>
                    <label htmlFor="ai-welcome" className={labelClass}>
                      {pl ? "Pierwsza wiadomość asystenta" : "Welcome message"}
                    </label>
                    <textarea
                      id="ai-welcome"
                      rows={3}
                      value={draft.welcomeMessage}
                      onChange={(e) =>
                        setDraft({ ...draft, welcomeMessage: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ai-starters" className={labelClass}>
                      {pl
                        ? "Przykładowe pytania startowe (po jednym w linii)"
                        : "Starter questions (one per line)"}
                    </label>
                    <textarea
                      id="ai-starters"
                      rows={3}
                      value={draft.starterQuestions.join("\n")}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          starterQuestions: linesToArray(e.target.value),
                        })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ai-fallback-mode" className={labelClass}>
                      {pl ? "Zachowanie, gdy brakuje informacji" : "Fallback behavior"}
                    </label>
                    <select
                      id="ai-fallback-mode"
                      value={draft.fallbackMode}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          fallbackMode: e.target.value as AssistantFallbackMode,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="uczciwe_przyznanie_i_kontakt">
                        Uczciwe przyznanie braku danych i skierowanie do kontaktu
                      </option>
                      <option value="dopytanie_o_szczegoly">
                        Zadanie maksymalnie 2 pytań doprecyzowujących
                      </option>
                      <option value="odeslanie_do_dokumentow">
                        Odesłanie do dokumentacji lub właściwego specjalisty
                      </option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ai-fallback-hint" className={labelClass}>
                      {pl ? "Dodatkowa wskazówka kontaktowa (fallback)" : "Fallback handoff note"}
                    </label>
                    <input
                      id="ai-fallback-hint"
                      type="text"
                      value={draft.fallbackContactHint}
                      onChange={(e) =>
                        setDraft({ ...draft, fallbackContactHint: e.target.value })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {/* Step Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#20252B]/10 pt-4">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  className="min-h-[40px] rounded-xl border border-[#20252B]/14 bg-white px-4 py-2 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#FAF8F4] disabled:opacity-40 cursor-pointer"
                >
                  {pl ? "Poprzedni krok" : "Previous step"}
                </button>

                <div className="flex items-center gap-2">
                  {step < 5 ? (
                    <button
                      type="button"
                      onClick={() => setStep((s) => Math.min(5, s + 1))}
                      className="min-h-[40px] rounded-xl bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#313840] cursor-pointer"
                    >
                      {pl ? "Następny krok" : "Next step"}
                    </button>
                  ) : (
                    <span className="rounded-xl border border-[#1F4E4A]/25 bg-[#DCE8E6]/50 px-3.5 py-2 text-xs font-bold text-[#1F4E4A]">
                      {pl
                        ? "Podgląd gotowy (zapis produkcyjny w kolejnej fazie)"
                        : "Preview ready (production save planned next phase)"}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT 5 COLS: LIVE DETERMINISTIC PREVIEW */}
            <aside className="space-y-4 lg:col-span-5">
              {/* Mockup Conversation Entry Card (strictly static preview) */}
              <div className="overflow-hidden rounded-3xl border border-[#20252B]/12 bg-white">
                <div className="border-b border-[#20252B]/10 bg-[#20252B] px-5 py-4 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E98636]/20 text-[#E98636]">
                        <MessageSquare className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold">
                          {draft.name || "Asystent AI"}
                        </div>
                        <div className="truncate text-[11px] text-[#D2D6DC]">
                          {draft.role || "Rola asystenta"}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border border-[#E98636]/40 bg-[#E98636]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#F5D6B8]">
                      Preview
                    </span>
                  </div>
                </div>

                <div className="space-y-4 p-5">
                  <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 text-xs leading-relaxed text-[#20252B]">
                    {draft.welcomeMessage || "Wpisz komunikat powitalny w kroku 5."}
                  </div>

                  {draft.starterQuestions.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5A626C]">
                        {pl ? "Przykładowe pytania startowe" : "Starter prompts"}
                      </div>
                      <div className="space-y-1.5">
                        {draft.starterQuestions.slice(0, 3).map((q, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-[#20252B]/12 bg-white px-3 py-2 text-xs font-semibold text-[#20252B]"
                          >
                            {q}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="border-t border-[#20252B]/8 pt-3 text-[11px] text-[#5A626C]">
                    {pl
                      ? "Czat na żywo jest celowo nieaktywny w PHASE 18 - podgląd pokazuje docelowy wygląd karty powitalnej bez wywołań API."
                      : "Live chat is intentionally inactive in Phase 18 - preview displays the greeting structure without live API calls."}
                  </div>
                </div>
              </div>

              {/* Compiled System Instruction Preview */}
              <div className="rounded-3xl border border-[#20252B]/12 bg-[#FAF8F4] p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#20252B]">
                    {pl
                      ? "Wygenerowany profil instrukcji (Preview)"
                      : "Compiled System Instruction (Preview)"}
                  </div>
                  <span className="font-mono text-[11px] text-[#5A626C] tabular-nums">
                    {compiledInstruction.length} zn.
                  </span>
                </div>
                <pre className="mt-3 max-h-[280px] overflow-y-auto whitespace-pre-wrap rounded-2xl border border-[#20252B]/10 bg-white p-3.5 font-mono text-[11px] leading-relaxed text-[#2F3640]">
                  {compiledInstruction}
                </pre>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* TAB 2: ADMIN AI OPERATIONS ARCHITECTURE PREVIEW */}
      {activeTab === "operations" && (
        <div className="space-y-6">
          {/* 1. Providers Matrix */}
          <section className="rounded-3xl border border-[#20252B]/12 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/10 pb-4">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                  <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{pl ? "Warstwa abstrakcji dostawców AI" : "Multi-Provider Abstraction"}</span>
                </div>
                <h2 className="mt-1 text-lg font-extrabold text-[#20252B]">
                  {pl
                    ? "Obsługiwani dostawcy i stan zmiennych środowiskowych serwera"
                    : "Supported Providers & Server Env Status"}
                </h2>
              </div>
              <span className="text-xs text-[#5A626C]">
                {pl
                  ? "Weryfikacja wyłącznie obecności sekretu na serwerze - brak wartości kluczy w UI"
                  : "Boolean server env check only - zero key values exposed"}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              {AI_PROVIDER_CATALOG.map((provider) => {
                const configured = isProviderConfigured(provider.id);
                return (
                  <div
                    key={provider.id}
                    className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-[#20252B]">
                        {provider.displayName}
                      </h3>
                      <span
                        className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                          configured
                            ? "bg-[#DCE8E6] text-[#1F4E4A]"
                            : "border border-[#20252B]/14 bg-white text-[#5A626C]"
                        }`}
                      >
                        {configured
                          ? pl
                            ? "Klucz wykryty na serwerze"
                            : "Server secret detected"
                          : pl
                            ? "Nie skonfigurowano"
                            : "Not configured"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#4E5866]">
                      {provider.notesPl}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#20252B]/8 pt-2.5 font-mono text-[11px] text-[#5A626C]">
                      <span>ENV: {provider.envSecretName}</span>
                      <span>·</span>
                      <span>Timeout: {provider.defaultTimeoutMs / 1000}s</span>
                      <span>·</span>
                      <span>Retry: {provider.maxRetries}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. Honest Empty Analytics + 4-Layer Limit Architecture */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-[#20252B]/12 bg-white p-6">
              <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#1F4E4A]">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pl ? "Analityka i licznik zużycia" : "Usage Telemetry"}</span>
              </div>
              <h2 className="mt-1 text-lg font-extrabold text-[#20252B]">
                {pl ? "Stan bieżący: brak ruchu produkcyjnego" : "Current State: No Live Traffic"}
              </h2>
              <div className="mt-4 rounded-2xl border border-dashed border-[#20252B]/20 bg-[#FAF8F4] p-5 text-center">
                <div className="font-mono text-2xl font-extrabold text-[#20252B] tabular-nums">
                  0
                </div>
                <div className="mt-1 text-xs font-bold text-[#20252B]">
                  {pl
                    ? "Brak zarejestrowanych zapytań AI w PHASE 18"
                    : "Zero AI requests recorded in Phase 18"}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5A626C]">
                  {pl
                    ? "W fazie fundamentu celowo nie wyświetlamy przykładowych wykresów ani fikcyjnych liczników tokenów. Prawdziwy rejestr (usage ledger) zostanie podłączony po wdrożeniu warstwy API i reguł Firestore."
                    : "No synthetic charts or placeholder token counts are shown. Real usage ledger metrics activate only after backend API and Firestore rules are provisioned."}
                </p>
              </div>
            </section>

            <section className="rounded-3xl border border-[#20252B]/12 bg-white p-6">
              <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#A94D0E]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pl ? "Architektura 4 warstw limitów" : "4-Layer Limit Model"}</span>
              </div>
              <h2 className="mt-1 text-lg font-extrabold text-[#20252B]">
                {pl
                  ? "Uczciwe rozdzielenie limitów i zasada 1 darmowego asystenta"
                  : "Honest Limit Separation & 1-Free-Assistant Rule"}
              </h2>
              <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#2F3640]">
                <li className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                  <strong className="text-[#20252B]">1. Limit dostawcy API:</strong> prawdziwe limity
                  RPM/RPD/TPM dostawcy (gdy API nie zwraca salda, UI wyraźnie oznacza wartość jako
                  estymację lokalną).
                </li>
                <li className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                  <strong className="text-[#20252B]">2. Limit aplikacji (globalny):</strong> dzienny
                  bezpiecznik kosztowy i zapytań dla całej platformy CalcuPDF.
                </li>
                <li className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                  <strong className="text-[#20252B]">3. Limit użytkownika (per UID):</strong> atomowy
                  limit maksymalnie <strong>1 darmowego asystenta na 1 UID użytkownika</strong>{" "}
                  egzekwowany po stronie serwera oraz w regułach Firestore.
                </li>
                <li className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-3">
                  <strong className="text-[#20252B]">4. Limit asystenta:</strong> maksymalna długość
                  odpowiedzi (maxOutputTokens), timeout i limit wiadomości dziennie na bota.
                </li>
              </ul>
            </section>
          </div>

          {/* 3. Security & Rollout Policy */}
          <section className="rounded-3xl border border-[#20252B]/12 bg-[#FAF8F4] p-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex items-start gap-3">
                <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[#A94D0E]" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-extrabold text-[#20252B]">
                    {pl ? "Bezpieczeństwo kluczy API" : "API Key Security"}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
                    {pl
                      ? "Wszystkie klucze AI (Gemini, Groq, OpenRouter, Cloudflare AI) będą przechowywane wyłącznie po stronie serwera jako Cloudflare Workers Secrets / zmienne środowiskowe bez prefiksu NEXT_PUBLIC_. Przeglądarka nigdy nie wywołuje bezpośrednio API dostawców."
                      : "All provider keys remain strictly server-side (Cloudflare Workers Secrets without NEXT_PUBLIC_ prefix). The browser never calls upstream AI providers directly."}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Users className="mt-0.5 h-5 w-5 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-extrabold text-[#20252B]">
                    {pl ? "Kontrolowane udostępnianie użytkownikom" : "Controlled User Rollout"}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
                    {pl
                      ? "Dostęp jest weryfikowany serwerowo przez /api/ai-assistants/access i RS256 Firebase ID Token (ADMIN_UIDS / ADMIN_EMAILS). Szczegółowa specyfikacja reguł Firestore i plan testów emulatora znajdują się w docs/AI-ASSISTANTS-ARCHITECTURE.md."
                      : "Access is verified server-side via /api/ai-assistants/access and RS256 Firebase ID Tokens (ADMIN_UIDS / ADMIN_EMAILS). Full Firestore rules proposal and emulator test plan live in docs/AI-ASSISTANTS-ARCHITECTURE.md."}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
