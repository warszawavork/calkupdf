"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  GitBranch,
  Plus,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
} from "lucide-react";
import {
  LOGIC_RULE_ACTION_OPTIONS,
  LOGIC_RULE_TEMPLATES,
  MAX_LOGIC_RULES,
  type AssistantLogicRule,
  type AssistantTeamBot,
  type KnowledgeRuleScope,
  type LogicRuleActionType,
} from "@/lib/assistantStudioTypes";

interface AssistantKnowledgeLogicStudioProps {
  rules: AssistantLogicRule[];
  teamBots: AssistantTeamBot[];
  saving?: boolean;
  onSaveRules: (nextRules: AssistantLogicRule[], noticeMsg: string) => Promise<boolean>;
}

export function AssistantKnowledgeLogicStudio({
  rules,
  teamBots,
  saving = false,
  onSaveRules,
}: AssistantKnowledgeLogicStudioProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [name, setName] = useState("");
  const [triggerKeywords, setTriggerKeywords] = useState("");
  const [actionType, setActionType] = useState<LogicRuleActionType>("ask_missing_details");
  const [actionValue, setActionValue] = useState("");
  const [scope, setScope] = useState<KnowledgeRuleScope>("all");
  const [assignedBotIds, setAssignedBotIds] = useState<string[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);

  const selectedActionMeta =
    LOGIC_RULE_ACTION_OPTIONS.find((a) => a.id === actionType) ?? LOGIC_RULE_ACTION_OPTIONS[0];

  const handleAddTemplate = async (tpl: (typeof LOGIC_RULE_TEMPLATES)[number]) => {
    if (rules.length >= MAX_LOGIC_RULES) {
      setLocalError(`Maksymalna liczba reguł logicznych wynosi ${MAX_LOGIC_RULES}.`);
      return;
    }
    const nextRule: AssistantLogicRule = {
      id: `rule_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: tpl.name,
      triggerKeywords: tpl.triggerKeywords,
      actionType: tpl.actionType,
      actionValue: tpl.actionValue,
      scope: "all",
      active: true,
      updatedAt: new Date().toISOString(),
    };
    await onSaveRules(
      [...rules, nextRule],
      `Dodano regułę logiczną „${tpl.name}” - boty już ją stosują.`
    );
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rules.length >= MAX_LOGIC_RULES) {
      setLocalError(`Maksymalna liczba reguł logicznych wynosi ${MAX_LOGIC_RULES}.`);
      return;
    }
    if (name.trim().length < 2 || triggerKeywords.trim().length < 2 || actionValue.trim().length < 2) {
      setLocalError("Uzupełnij nazwę reguły, słowa kluczowe (JEŚLI) oraz akcję bota (TO).");
      return;
    }
    setLocalError(null);
    const effectiveScope: KnowledgeRuleScope =
      scope === "specific" && assignedBotIds.length > 0 ? "specific" : "all";
    const nextRule: AssistantLogicRule = {
      id: `rule_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: name.trim(),
      triggerKeywords: triggerKeywords.trim(),
      actionType,
      actionValue: actionValue.trim(),
      scope: effectiveScope,
      ...(effectiveScope === "specific" ? { assignedBotIds } : {}),
      active: true,
      updatedAt: new Date().toISOString(),
    };
    const ok = await onSaveRules(
      [...rules, nextRule],
      `Dodano regułę „${nextRule.name}” na pozycję #${rules.length + 1}.`
    );
    if (ok) {
      setName("");
      setTriggerKeywords("");
      setActionValue("");
      setScope("all");
      setAssignedBotIds([]);
      setComposerOpen(false);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= rules.length) return;
    const next = [...rules];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await onSaveRules(next, "Zmieniono kolejność priorytetu reguł logicznych.");
  };

  const handleToggleActive = async (ruleId: string) => {
    const next = rules.map((r) =>
      r.id === ruleId ? { ...r, active: !r.active, updatedAt: new Date().toISOString() } : r
    );
    await onSaveRules(next, "Zaktualizowano status reguły logicznej.");
  };

  const handleDelete = async (ruleId: string) => {
    const next = rules.filter((r) => r.id !== ruleId);
    await onSaveRules(next, "Usunięto regułę logiczną.");
  };

  const handleRouteScope = async (
    rule: AssistantLogicRule,
    nextScope: KnowledgeRuleScope,
    nextBotIds?: string[]
  ) => {
    const next = rules.map((r) =>
      r.id === rule.id
        ? {
            ...r,
            scope: nextScope,
            assignedBotIds: nextScope === "specific" ? nextBotIds : undefined,
            updatedAt: new Date().toISOString(),
          }
        : r
    );
    await onSaveRules(next, `Zaktualizowano przypisanie reguły „${rule.name}”.`);
  };

  return (
    <section
      aria-label="Logika decyzyjna botow AI (reguly JESLI -> TO)"
      className="rounded-3xl border border-[#20252B]/12 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-26px_rgba(32,37,43,0.16)] space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
            <GitBranch className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold tracking-tight text-[#20252B]">
                Logika decyzyjna botów (JEŚLI -&gt; TO)
              </h2>
              <span className="rounded-full bg-[#FDF3E8] border border-[#E98636]/35 px-2.5 py-0.5 text-[11px] font-bold text-[#9A4B11] tabular-nums">
                {rules.length} / {MAX_LOGIC_RULES} reguł
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#4E5866]">
              Prosty kreator logiki w stylu Make / Voiceflow bez kodowania. Reguły na górze (#1, #2...) mają najwyższy priorytet, gdy klient zada pasujące pytanie.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
          disabled={saving || rules.length >= MAX_LOGIC_RULES}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
        >
          {composerOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5 text-[#E98636]" />}
          <span>{composerOpen ? "Zamknij kreator" : "Dodaj regułę JEŚLI -> TO"}</span>
        </button>
      </div>

      {/* 1-Click Starter Logic Templates for Non-Technical Business Owners */}
      <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-3.5 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5B6472]">
          <Sparkles className="h-3.5 w-3.5 text-[#E98636]" />
          <span>Gotowe szablony logiki (dodaj 1 kliknięciem)</span>
        </div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          {LOGIC_RULE_TEMPLATES.map((tpl) => {
            const exists = rules.some((r) => r.name.toLowerCase() === tpl.name.toLowerCase());
            return (
              <button
                key={tpl.name}
                type="button"
                disabled={saving || exists || rules.length >= MAX_LOGIC_RULES}
                onClick={() => void handleAddTemplate(tpl)}
                className="flex flex-col items-start justify-between rounded-xl border border-[#20252B]/12 bg-white p-3 text-left transition hover:border-[#E98636] hover:bg-[#FDF6EE] disabled:opacity-55 cursor-pointer"
              >
                <div>
                  <div className="text-xs font-extrabold text-[#20252B]">{tpl.name}</div>
                  <div className="mt-1 text-[10.5px] text-[#5B6472] line-clamp-2">
                    JEŚLI: {tpl.triggerKeywords}
                  </div>
                </div>
                <span className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#A94D0E]">
                  {exists ? (
                    <>
                      <Check className="h-3 w-3 text-[#15803D]" />
                      <span className="text-[#15803D]">Już dodano</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3 w-3" />
                      <span>Dodaj szablon</span>
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Create New Rule Form */}
      {composerOpen && (
        <form
          onSubmit={(e) => void handleCreateRule(e)}
          className="rounded-2xl border border-[#E98636]/40 bg-[#FAF8F4] p-4 space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                Nazwa reguły
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Np. Wycena domu modułowego"
                className="w-full rounded-xl border border-[#20252B]/15 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                JEŚLI wiadomość zawiera słowa (oddziel przecinkiem)
              </label>
              <input
                type="text"
                required
                maxLength={240}
                value={triggerKeywords}
                onChange={(e) => setTriggerKeywords(e.target.value)}
                placeholder="Np. cena, koszt, wycena, ile kosztuje, oferta"
                className="w-full rounded-xl border border-[#20252B]/15 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                TO wykonaj akcję
              </label>
              <select
                value={actionType}
                onChange={(e) => setActionType(e.target.value as LogicRuleActionType)}
                className="w-full rounded-xl border border-[#20252B]/15 bg-white px-3 py-2 text-xs font-bold text-[#20252B] focus:border-[#E98636] focus:outline-none"
              >
                {LOGIC_RULE_ACTION_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                Dla których botów ma działać?
              </label>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setScope("all");
                    setAssignedBotIds([]);
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                    scope === "all"
                      ? "border-[#20252B] bg-[#20252B] text-white"
                      : "border-[#20252B]/15 bg-white text-[#4E5866]"
                  }`}
                >
                  Wszystkie boty
                </button>
                {teamBots.map((b) => {
                  const selected = scope === "specific" && assignedBotIds.includes(b.id);
                  return (
                    <button
                      key={`new-rule-bot-${b.id}`}
                      type="button"
                      onClick={() => {
                        setScope("specific");
                        setAssignedBotIds((prev) =>
                          prev.includes(b.id)
                            ? prev.filter((id) => id !== b.id)
                            : [...prev, b.id]
                        );
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                        selected
                          ? "border-[#E98636] bg-[#E98636] text-white"
                          : "border-[#20252B]/15 bg-white text-[#4E5866]"
                      }`}
                    >
                      {b.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#20252B] mb-1">
              Dokładna instrukcja akcji (TO)
            </label>
            <textarea
              rows={2}
              required
              maxLength={400}
              value={actionValue}
              onChange={(e) => setActionValue(e.target.value)}
              placeholder={selectedActionMeta.placeholder}
              className="w-full rounded-xl border border-[#20252B]/15 bg-white p-3 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
            />
          </div>

          {localError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              {localError}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="rounded-xl border border-[#20252B]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#4E5866] cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E98636] px-4 py-2 text-xs font-extrabold text-[#20252B] hover:bg-[#DC7524] disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Zapisz regułę w logice bota</span>
            </button>
          </div>
        </form>
      )}

      {/* Priority Rule Stack (#1, #2, #3...) */}
      {rules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#20252B]/16 bg-[#FAF8F4]/60 px-5 py-6 text-center text-xs text-[#5B6472]">
          Brak reguł logicznych - kliknij jeden z gotowych szablonów powyżej lub dodaj własną regułę <strong>JEŚLI -&gt; TO</strong>, aby sterować zachowaniem swoich botów.
        </div>
      ) : (
        <div className="space-y-2.5">
          {rules.map((rule, idx) => {
            const actionLabel =
              LOGIC_RULE_ACTION_OPTIONS.find((a) => a.id === rule.actionType)?.label ??
              rule.actionType;
            return (
              <div
                key={rule.id}
                className={`rounded-2xl border p-3.5 transition ${
                  rule.active !== false
                    ? "border-[#20252B]/14 bg-[#FCFBF8]"
                    : "border-dashed border-[#20252B]/14 bg-[#F6F4EF] opacity-65"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-6 min-w-[28px] items-center justify-center rounded-lg bg-[#20252B] px-1.5 text-[11px] font-extrabold text-[#E98636] tabular-nums">
                      #{idx + 1}
                    </span>
                    <span className="text-xs font-extrabold text-[#20252B]">{rule.name}</span>
                    <span className="rounded-full border border-[#1F4E4A]/25 bg-[#DCE8E6] px-2 py-0.5 text-[10px] font-bold text-[#1F4E4A]">
                      {actionLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={saving || idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      title="Podnieś priorytet reguły"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/14 bg-white text-[#4E5866] hover:text-[#20252B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={saving || idx === rules.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      title="Obniż priorytet reguły"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/14 bg-white text-[#4E5866] hover:text-[#20252B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleToggleActive(rule.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#4E5866] hover:bg-white cursor-pointer"
                    >
                      {rule.active !== false ? (
                        <ToggleRight className="h-4 w-4 text-[#15803D]" />
                      ) : (
                        <ToggleLeft className="h-4 w-4 text-[#6B7280]" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDelete(rule.id)}
                      title="Usuń regułę"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-1 items-center gap-2 md:grid-cols-[1fr_auto_1.3fr]">
                  <div className="rounded-xl border border-[#E98636]/30 bg-white px-3 py-2 text-[11px]">
                    <span className="font-extrabold uppercase text-[#A94D0E]">JEŚLI: </span>
                    <span className="text-[#20252B]">{rule.triggerKeywords}</span>
                  </div>
                  <div className="hidden md:flex items-center justify-center text-[#A94D0E]">
                    <ArrowRight className="h-4 w-4" />
                  </div>
                  <div className="rounded-xl border border-[#1F4E4A]/25 bg-white px-3 py-2 text-[11px]">
                    <span className="font-extrabold uppercase text-[#1F4E4A]">TO: </span>
                    <span className="text-[#20252B]">{rule.actionValue}</span>
                  </div>
                </div>

                {teamBots.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#20252B]/8">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5B6472]">
                      Boty:
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRouteScope(rule, "all")}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                        rule.scope !== "specific"
                          ? "bg-[#15803D] text-white"
                          : "border border-[#20252B]/14 bg-white text-[#4E5866]"
                      }`}
                    >
                      Wszystkie boty
                    </button>
                    {teamBots.map((b) => {
                      const assigned =
                        rule.scope === "specific" && (rule.assignedBotIds ?? []).includes(b.id);
                      return (
                        <button
                          key={`rule-bot-${rule.id}-${b.id}`}
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            const cur =
                              rule.scope === "specific" ? (rule.assignedBotIds ?? []) : [];
                            const nextIds = cur.includes(b.id)
                              ? cur.filter((id) => id !== b.id)
                              : [...cur, b.id];
                            void handleRouteScope(
                              rule,
                              nextIds.length > 0 ? "specific" : "all",
                              nextIds
                            );
                          }}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                            assigned
                              ? "bg-[#E98636] text-white"
                              : "border border-[#20252B]/14 bg-white text-[#4E5866]"
                          }`}
                        >
                          {b.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
