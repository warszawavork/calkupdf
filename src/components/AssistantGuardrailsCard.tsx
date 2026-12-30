"use client";

import React, { useState } from "react";
import { Check, Plus, ShieldCheck } from "lucide-react";
import { MAX_LOGIC_RULES, type AssistantLogicRule } from "@/lib/assistantStudioTypes";

interface AssistantGuardrailsCardProps {
  rules: AssistantLogicRule[];
  saving?: boolean;
  onSaveRules: (nextRules: AssistantLogicRule[], noticeMsg: string) => Promise<boolean>;
}

const GUARDRAIL_CONFIRM_QUOTE_ID = "guardrail_confirm_quote";
const GUARDRAIL_ESCALATE_SENSITIVE_ID = "guardrail_escalate_sensitive";

export function AssistantGuardrailsCard({
  rules,
  saving = false,
  onSaveRules,
}: AssistantGuardrailsCardProps) {
  const [customNote, setCustomNote] = useState("");

  const confirmQuoteRule = rules.find((r) => r.id === GUARDRAIL_CONFIRM_QUOTE_ID);
  const escalateRule = rules.find((r) => r.id === GUARDRAIL_ESCALATE_SENSITIVE_ID);

  const confirmQuoteEnabled = Boolean(confirmQuoteRule && confirmQuoteRule.active !== false);
  const escalateEnabled = Boolean(escalateRule && escalateRule.active !== false);

  const toggleBuiltInGuardrail = async (
    id: string,
    currentlyEnabled: boolean,
    template: Omit<AssistantLogicRule, "id" | "updatedAt">
  ) => {
    if (saving) return;
    const now = new Date().toISOString();
    const exists = rules.some((r) => r.id === id);

    let nextRules: AssistantLogicRule[];
    if (exists) {
      nextRules = rules.map((r) =>
        r.id === id ? { ...r, active: !currentlyEnabled, updatedAt: now } : r
      );
    } else {
      if (rules.length >= MAX_LOGIC_RULES) return;
      nextRules = [
        {
          id,
          ...template,
          active: true,
          updatedAt: now,
        },
        ...rules,
      ];
    }

    await onSaveRules(
      nextRules,
      !currentlyEnabled
        ? `Włączono granicę bezpieczeństwa: ${template.name}.`
        : `Wyłączono granicę bezpieczeństwa: ${template.name}.`
    );
  };

  const handleAddCustomGuardrail = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customNote.trim();
    if (trimmed.length < 4 || saving || rules.length >= MAX_LOGIC_RULES) return;
    const nextRule: AssistantLogicRule = {
      id: `guardrail_custom_${Date.now().toString(36)}`,
      name: `Granica AI: ${trimmed.slice(0, 42)}`,
      triggerKeywords: "termin, cena, rabat, umowa, dostawa, oferta, pytanie",
      actionType: "append_note_or_link",
      actionValue: trimmed,
      scope: "all",
      active: true,
      updatedAt: new Date().toISOString(),
    };
    const ok = await onSaveRules(
      [nextRule, ...rules],
      "Zapisano nową zasadę bezpieczeństwa dla wszystkich Twoich botów."
    );
    if (ok) setCustomNote("");
  };

  return (
    <section
      aria-label="Granice i przekazanie do czlowieka"
      className="rounded-3xl border border-[#20252B]/12 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-26px_rgba(32,37,43,0.14)] space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#DCE8E6] text-[#1F4E4A]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-extrabold text-[#20252B]">
                Granice i przekazanie do człowieka (Guardrails)
              </h3>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                Pełna kontrola
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#4E5866]">
              Proste zasady bezpieczeństwa dla wszystkich Twoich botów AI. Zmiana działa od razu w czacie oraz w BLN FLOW.
            </p>
          </div>
        </div>
      </div>

      {/* 2 Clear Safety Toggles (Chatbase + Lindy pattern) */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <button
          type="button"
          disabled={saving}
          onClick={() =>
            void toggleBuiltInGuardrail(GUARDRAIL_CONFIRM_QUOTE_ID, confirmQuoteEnabled, {
              name: "Potwierdzenie przed wysłaniem wyceny",
              triggerKeywords: "wycena, oferta, cena, koszt, kosztorys, ile kosztuje",
              actionType: "ask_missing_details",
              actionValue:
                "Zawsze zaznacz, że podana kwota jest wstępną kalkulacją wymagającą końcowego potwierdzenia przez opiekuna przed wysłaniem wiążącej oferty.",
              scope: "all",
              active: true,
            })
          }
          className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition cursor-pointer disabled:opacity-60 ${
            confirmQuoteEnabled
              ? "border-[#1F4E4A]/45 bg-[#F3F8F7]"
              : "border-[#20252B]/10 bg-[#FAF8F4] hover:border-[#E98636]/50"
          }`}
        >
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#20252B]">
              Zawsze pytaj o potwierdzenie przed wysłaniem wyceny
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#5B6472]">
              Bot wyraźnie zaznacza, że kalkulacja ma charakter wstępny i wymaga Twojej akceptacji przed wiążącą ofertą.
            </p>
          </div>
          <span
            className={`mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
              confirmQuoteEnabled ? "bg-[#1F4E4A] justify-end" : "bg-[#CBD5E1] justify-start"
            }`}
          >
            <span className="h-5 w-5 rounded-full bg-white shadow-xs" />
          </span>
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() =>
            void toggleBuiltInGuardrail(GUARDRAIL_ESCALATE_SENSITIVE_ID, escalateEnabled, {
              name: "Przekazanie przy rabacie lub reklamacji",
              triggerKeywords: "rabat, zniżka, taniej, reklamacja, zwrot, pilne, skarga, błąd",
              actionType: "escalate_to_human",
              actionValue:
                "Nie udzielaj samodzielnie rabatów ani nie obiecuj zwrotów. Uprzejmie przekaż sprawę do opiekuna i poproś klienta o numer telefonu lub e-mail.",
              scope: "all",
              active: true,
            })
          }
          className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition cursor-pointer disabled:opacity-60 ${
            escalateEnabled
              ? "border-[#1F4E4A]/45 bg-[#F3F8F7]"
              : "border-[#20252B]/10 bg-[#FAF8F4] hover:border-[#E98636]/50"
          }`}
        >
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#20252B]">
              Przekaż sprawę do mnie przy rabacie lub reklamacji
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#5B6472]">
              Gdy klient prosi o zniżkę, zwrot lub zgłasza problem, bot nie składa obietnic i kieruje rozmowę do Ciebie.
            </p>
          </div>
          <span
            className={`mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
              escalateEnabled ? "bg-[#1F4E4A] justify-end" : "bg-[#CBD5E1] justify-start"
            }`}
          >
            <span className="h-5 w-5 rounded-full bg-white shadow-xs" />
          </span>
        </button>
      </div>

      {/* 1-Line Plain-Polish Memory Guardrail (Lindy style) */}
      <form
        onSubmit={(e) => void handleAddCustomGuardrail(e)}
        className="flex flex-col gap-2 rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-2.5 sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          maxLength={200}
          placeholder="Dodaj własną granicę 1 zdaniem, np. „Nie obiecuj terminów krótszych niż 5 dni roboczych”..."
          className="flex-1 bg-transparent px-2 py-1 text-xs text-[#20252B] placeholder:text-[#7A828E] focus:outline-none"
        />
        <button
          type="submit"
          disabled={saving || customNote.trim().length < 4 || rules.length >= MAX_LOGIC_RULES}
          className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#20252B] px-4 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#A94D0E] disabled:opacity-45 cursor-pointer"
        >
          {saving ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5 text-[#E98636]" />}
          <span>Zapisz granicę</span>
        </button>
      </form>
    </section>
  );
}
