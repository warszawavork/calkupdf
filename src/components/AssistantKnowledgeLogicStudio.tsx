"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  FlaskConical,
  GitBranch,
  Pencil,
  Plus,
  Search,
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

const makeLogicRuleId = () =>
  `rule_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

function splitKeywords(raw: string): string[] {
  return raw
    .split(/[,;\n]+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 0);
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function findMatchedKeywords(message: string, triggerKeywords: string): string[] {
  const normMsg = normalizeForMatch(message);
  if (!normMsg.trim()) return [];
  return splitKeywords(triggerKeywords).filter((kw) => {
    const normKw = normalizeForMatch(kw);
    return normKw.length >= 2 && normMsg.includes(normKw);
  });
}

function ruleWordPl(count: number): string {
  if (count === 1) return "reguła";
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "reguły";
  return "reguł";
}

export function AssistantKnowledgeLogicStudio({
  rules,
  teamBots,
  saving = false,
  onSaveRules,
}: AssistantKnowledgeLogicStudioProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [triggerKeywords, setTriggerKeywords] = useState("");
  const [actionType, setActionType] = useState<LogicRuleActionType>("ask_missing_details");
  const [actionValue, setActionValue] = useState("");
  const [scope, setScope] = useState<KnowledgeRuleScope>("all");
  const [assignedBotIds, setAssignedBotIds] = useState<string[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);

  // Filter & Live Simulator (Voiceflow / Manychat style, 0 AI cost)
  const [filterMode, setFilterMode] = useState<"all" | "active" | "paused">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [simulatorOpen, setSimulatorOpen] = useState(true);
  const [testMessage, setTestMessage] = useState("");
  const [testBotId, setTestBotId] = useState<string>("all");

  const selectedActionMeta =
    LOGIC_RULE_ACTION_OPTIONS.find((a) => a.id === actionType) ?? LOGIC_RULE_ACTION_OPTIONS[0];

  const activeCount = useMemo(() => rules.filter((r) => r.active !== false).length, [rules]);
  const pausedCount = rules.length - activeCount;

  // Deterministic live simulation (0 AI quota cost)
  const simulation = useMemo(() => {
    const trimmed = testMessage.trim();
    if (!trimmed) return { hasInput: false, winnerId: null as string | null, matches: new Map<string, string[]>() };

    const matches = new Map<string, string[]>();
    let winnerId: string | null = null;

    for (const rule of rules) {
      if (rule.active === false) continue;
      if (
        testBotId !== "all" &&
        rule.scope === "specific" &&
        !(rule.assignedBotIds ?? []).includes(testBotId)
      ) {
        continue;
      }
      const matched = findMatchedKeywords(trimmed, rule.triggerKeywords);
      if (matched.length > 0) {
        matches.set(rule.id, matched);
        if (!winnerId) winnerId = rule.id;
      }
    }

    return { hasInput: true, winnerId, matches };
  }, [rules, testMessage, testBotId]);

  const filteredRules = useMemo(() => {
    const q = normalizeForMatch(searchQuery.trim());
    return rules
      .map((rule, index) => ({ rule, index }))
      .filter(({ rule }) => {
        if (filterMode === "active" && rule.active === false) return false;
        if (filterMode === "paused" && rule.active !== false) return false;
        if (!q) return true;
        const hay = normalizeForMatch(`${rule.name} ${rule.triggerKeywords} ${rule.actionValue}`);
        return hay.includes(q);
      });
  }, [rules, filterMode, searchQuery]);

  const resetComposer = () => {
    setEditingRuleId(null);
    setName("");
    setTriggerKeywords("");
    setActionType("ask_missing_details");
    setActionValue("");
    setScope("all");
    setAssignedBotIds([]);
    setLocalError(null);
    setComposerOpen(false);
  };

  const openEditRule = (rule: AssistantLogicRule) => {
    setEditingRuleId(rule.id);
    setName(rule.name);
    setTriggerKeywords(rule.triggerKeywords);
    setActionType(rule.actionType);
    setActionValue(rule.actionValue);
    setScope(rule.scope === "specific" ? "specific" : "all");
    setAssignedBotIds(rule.assignedBotIds ?? []);
    setLocalError(null);
    setComposerOpen(true);
  };

  const handleAddTemplate = async (tpl: (typeof LOGIC_RULE_TEMPLATES)[number]) => {
    if (rules.length >= MAX_LOGIC_RULES) {
      setLocalError(`Maksymalna liczba reguł logicznych wynosi ${MAX_LOGIC_RULES}.`);
      return;
    }
    const nextRule: AssistantLogicRule = {
      id: makeLogicRuleId(),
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
      `Dodano regułę logiczną „${tpl.name}" - boty już ją stosują.`
    );
  };

  const handleSubmitRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRuleId && rules.length >= MAX_LOGIC_RULES) {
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

    if (editingRuleId) {
      const next = rules.map((r) =>
        r.id === editingRuleId
          ? {
              ...r,
              name: name.trim(),
              triggerKeywords: triggerKeywords.trim(),
              actionType,
              actionValue: actionValue.trim(),
              scope: effectiveScope,
              assignedBotIds: effectiveScope === "specific" ? assignedBotIds : undefined,
              updatedAt: new Date().toISOString(),
            }
          : r
      );
      const ok = await onSaveRules(next, `Zaktualizowano regułę „${name.trim()}".`);
      if (ok) resetComposer();
      return;
    }

    const nextRule: AssistantLogicRule = {
      id: makeLogicRuleId(),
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
      `Dodano regułę „${nextRule.name}" na pozycję #${rules.length + 1}.`
    );
    if (ok) resetComposer();
  };

  const handleDuplicate = async (rule: AssistantLogicRule) => {
    if (rules.length >= MAX_LOGIC_RULES) {
      setLocalError(`Osiągnięto limit ${MAX_LOGIC_RULES} reguł logicznych.`);
      return;
    }
    const copy: AssistantLogicRule = {
      ...rule,
      id: makeLogicRuleId(),
      name: `${rule.name} (kopia)`.slice(0, 100),
      updatedAt: new Date().toISOString(),
    };
    await onSaveRules([...rules, copy], `Zduplikowano regułę „${rule.name}".`);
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
      r.id === ruleId ? { ...r, active: r.active === false, updatedAt: new Date().toISOString() } : r
    );
    await onSaveRules(next, "Zaktualizowano status reguły logicznej.");
  };

  const handleDelete = async (ruleId: string) => {
    const next = rules.filter((r) => r.id !== ruleId);
    if (editingRuleId === ruleId) resetComposer();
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
    await onSaveRules(next, `Zaktualizowano przypisanie reguły „${rule.name}".`);
  };

  const winningRule = simulation.winnerId
    ? rules.find((r) => r.id === simulation.winnerId) ?? null
    : null;

  return (
    <section
      aria-label="Logika decyzyjna botów AI (reguły JEŚLI -> TO)"
      className="rounded-3xl border border-[#20252B]/10 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-26px_rgba(32,37,43,0.14)] space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#20252B]/8 pb-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
            <GitBranch className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#20252B]">
                Logika decyzyjna (JEŚLI -&gt; TO)
              </h2>
              <span className="rounded-full bg-[#F4F1EC] px-2.5 py-0.5 text-[11px] font-bold text-[#20252B] tabular-nums">
                {rules.length}/{MAX_LOGIC_RULES} {ruleWordPl(rules.length)}
              </span>
              <span className="rounded-full bg-[#E9F3F1] px-2.5 py-0.5 text-[10.5px] font-bold text-[#1F4E4A] tabular-nums">
                {activeCount} aktyw.
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#5B6472]">
              Kolejność jak w Voiceflow i Landbot: pierwsza pasująca reguła od góry (#1, #2...) wygrywa i steruje odpowiedzią bota.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSimulatorOpen((v) => !v)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              simulatorOpen
                ? "border-[#1F4E4A]/35 bg-[#E9F3F1] text-[#1F4E4A]"
                : "border-[#20252B]/12 bg-white text-[#4E5866] hover:border-[#1F4E4A]"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{simulatorOpen ? "Ukryj tester" : "Przetestuj reguły"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (composerOpen && !editingRuleId) {
                resetComposer();
              } else {
                setEditingRuleId(null);
                setName("");
                setTriggerKeywords("");
                setActionValue("");
                setScope("all");
                setAssignedBotIds([]);
                setComposerOpen(true);
              }
            }}
            disabled={saving || (!composerOpen && rules.length >= MAX_LOGIC_RULES)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#20252B] px-4 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
          >
            {composerOpen && !editingRuleId ? (
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Plus className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
            )}
            <span>{composerOpen && !editingRuleId ? "Zamknij" : "Nowa reguła"}</span>
          </button>
        </div>
      </div>

      {/* LIVE RULE SIMULATOR (Voiceflow / Manychat style, 0 AI cost) */}
      {simulatorOpen && (
        <div className="rounded-2xl border border-[#1F4E4A]/20 bg-[#F4F8F7] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-[#1F4E4A]" aria-hidden="true" />
              <span className="text-xs font-extrabold text-[#1F4E4A]">
                Symulator na żywo - sprawdź, która reguła zadziała (0 zużycia AI)
              </span>
            </div>
            {teamBots.length > 0 && (
              <select
                value={testBotId}
                onChange={(e) => setTestBotId(e.target.value)}
                aria-label="Testuj dla bota"
                className="rounded-full border border-[#1F4E4A]/25 bg-white px-3 py-1 text-[11px] font-bold text-[#1F4E4A] focus:outline-none"
              >
                <option value="all">Wszystkie boty</option>
                {teamBots.map((b) => (
                  <option key={`sim-bot-${b.id}`} value={b.id}>
                    Bot: {b.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
              placeholder="Wpisz przykładową wiadomość klienta, np. Ile kosztuje montaż i jaka jest cena?"
              className="flex-1 rounded-xl border border-[#1F4E4A]/20 bg-white px-3.5 py-2 text-xs text-[#20252B] placeholder:text-[#7E8794] focus:border-[#1F4E4A] focus:outline-none"
            />
            {testMessage && (
              <button
                type="button"
                onClick={() => setTestMessage("")}
                className="rounded-xl border border-[#20252B]/12 bg-white px-3 py-2 text-xs font-bold text-[#5B6472] hover:text-[#20252B] cursor-pointer"
              >
                Wyczyść
              </button>
            )}
          </div>

          {simulation.hasInput && (
            <div className="rounded-xl border border-[#20252B]/10 bg-white px-3.5 py-2.5 text-xs">
              {winningRule ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                    Trafiła reguła #{rules.findIndex((r) => r.id === winningRule.id) + 1}
                  </span>
                  <strong className="text-[#20252B]">{winningRule.name}</strong>
                  <span className="text-[#5B6472]">
                    (dopasowane:{" "}
                    <strong className="text-[#1F4E4A]">
                      {(simulation.matches.get(winningRule.id) ?? []).join(", ")}
                    </strong>
                    )
                  </span>
                  {simulation.matches.size > 1 && (
                    <span className="text-[11px] text-[#A94D0E]">
                      · Pozostałe pasujące ({simulation.matches.size - 1}) mają niższy priorytet.
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-[#5B6472]">
                  Żadna aktywna reguła nie pasuje do tej wiadomości - bot odpowie standardowo z Bazy Wiedzy.
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* 1-Click Starter Logic Templates */}
      <div className="rounded-2xl border border-[#20252B]/8 bg-[#FAF8F4] p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#6B7482]">
          <Sparkles className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
          <span>Gotowe scenariusze (dodaj 1 kliknięciem)</span>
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
                className="flex flex-col items-start justify-between rounded-xl border border-[#20252B]/10 bg-white p-3 text-left transition hover:border-[#E98636] disabled:opacity-55 cursor-pointer"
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
                      <Check className="h-3 w-3 text-[#1F4E4A]" aria-hidden="true" />
                      <span className="text-[#1F4E4A]">Dodano</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>Dodaj szablon</span>
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Create / Edit Rule Composer */}
      {composerOpen && (
        <form
          onSubmit={(e) => void handleSubmitRule(e)}
          className="rounded-2xl border border-[#E98636]/45 bg-[#FFFDF9] p-4 sm:p-5 space-y-3.5 shadow-[0_8px_24px_-18px_rgba(233,134,54,0.3)]"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
              {editingRuleId ? "Edycja istniejącej reguły" : "Nowa reguła warunkowa"}
            </h3>
            <button
              type="button"
              onClick={resetComposer}
              className="text-xs font-bold text-[#6B7482] hover:text-[#20252B] cursor-pointer"
            >
              Zamknij
            </button>
          </div>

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
                JEŚLI wiadomość zawiera (oddziel przecinkiem)
              </label>
              <input
                type="text"
                required
                maxLength={240}
                value={triggerKeywords}
                onChange={(e) => setTriggerKeywords(e.target.value)}
                placeholder="Np. cena, koszt, wycena, oferta"
                className="w-full rounded-xl border border-[#20252B]/15 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
              {splitKeywords(triggerKeywords).length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {splitKeywords(triggerKeywords).map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full bg-[#FDF1E5] px-2 py-0.5 text-[10px] font-bold text-[#A94D0E]"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              )}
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
                Przypisanie do botów
              </label>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setScope("all");
                    setAssignedBotIds([]);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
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
                      key={`form-bot-${b.id}`}
                      type="button"
                      onClick={() => {
                        setScope("specific");
                        setAssignedBotIds((prev) =>
                          prev.includes(b.id)
                            ? prev.filter((id) => id !== b.id)
                            : [...prev, b.id]
                        );
                      }}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        selected
                          ? "border-[#E98636] bg-[#E98636] text-[#20252B]"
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
              onClick={resetComposer}
              className="rounded-full border border-[#20252B]/15 bg-white px-4 py-2 text-xs font-bold text-[#4E5866] cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#20252B] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#A94D0E] disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>{editingRuleId ? "Zapisz zmiany" : "Zapisz regułę"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Status Filter Strip */}
      {rules.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-full bg-[#F4F1EC] p-1">
            {(
              [
                { id: "all", label: `Wszystkie (${rules.length})` },
                { id: "active", label: `Aktywne (${activeCount})` },
                { id: "paused", label: `Wyłączone (${pausedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                  filterMode === tab.id
                    ? "bg-white text-[#20252B] shadow-2xs"
                    : "text-[#5B6472] hover:text-[#20252B]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[200px] flex-1 sm:max-w-[260px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7E8794]" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Szukaj reguły lub słowa..."
              className="w-full rounded-full border border-[#20252B]/12 bg-[#FAF8F4] pl-8 pr-3 py-1.5 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Visual Priority Waterfall Stack (#1 -> #2 -> #3...) */}
      {rules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#20252B]/16 bg-[#FAF8F4]/70 px-5 py-8 text-center text-xs text-[#5B6472]">
          Brak reguł logicznych - wybierz jeden z gotowych scenariuszy powyżej albo kliknij <strong>Nowa reguła</strong>.
        </div>
      ) : filteredRules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#20252B]/14 bg-[#FAF8F4]/60 px-5 py-6 text-center text-xs text-[#5B6472]">
          Brak reguł pasujących do wybranego filtra.
        </div>
      ) : (
        <div className="relative space-y-2.5 pl-0 sm:pl-4">
          {/* Subtle vertical waterfall line connecting priority order */}
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute left-[6px] top-4 bottom-4 w-px bg-[#20252B]/12"
          />

          {filteredRules.map(({ rule, index }) => {
            const actionLabel =
              LOGIC_RULE_ACTION_OPTIONS.find((a) => a.id === rule.actionType)?.label ??
              rule.actionType;
            const keywords = splitKeywords(rule.triggerKeywords);
            const matchedKws = simulation.matches.get(rule.id) ?? [];
            const isWinner = simulation.winnerId === rule.id;

            return (
              <div
                key={rule.id}
                className={`relative rounded-2xl border p-4 transition-all ${
                  isWinner
                    ? "border-emerald-500/70 bg-emerald-50/40 ring-1 ring-emerald-500/30 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.35)]"
                    : rule.active !== false
                      ? "border-[#20252B]/10 bg-white hover:border-[#20252B]/25"
                      : "border-dashed border-[#20252B]/14 bg-[#F6F4EF] opacity-65"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex h-6 min-w-[30px] items-center justify-center rounded-lg px-1.5 text-[11px] font-extrabold tabular-nums ${
                        isWinner
                          ? "bg-emerald-600 text-white"
                          : "bg-[#20252B] text-[#E98636]"
                      }`}
                    >
                      #{index + 1}
                    </span>
                    <span className="text-[13px] font-extrabold text-[#20252B]">{rule.name}</span>
                    <span className="rounded-full bg-[#E9F3F1] px-2.5 py-0.5 text-[10px] font-bold text-[#1F4E4A]">
                      {actionLabel}
                    </span>
                    {isWinner && (
                      <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                        TRAFIŁA W SYMULATORZE
                      </span>
                    )}
                    {!isWinner && matchedKws.length > 0 && (
                      <span className="rounded-full bg-[#FDF1E5] px-2 py-0.5 text-[10px] font-bold text-[#A94D0E]">
                        Niższy priorytet
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={saving || index === 0}
                      onClick={() => void handleMove(index, -1)}
                      title="Podnieś priorytet"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] hover:text-[#20252B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={saving || index === rules.length - 1}
                      onClick={() => void handleMove(index, 1)}
                      title="Obniż priorytet"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] hover:text-[#20252B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => openEditRule(rule)}
                      title="Edytuj regułę"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] hover:border-[#E98636] hover:text-[#A94D0E] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={saving || rules.length >= MAX_LOGIC_RULES}
                      onClick={() => void handleDuplicate(rule)}
                      title="Duplikuj regułę"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] hover:text-[#20252B] disabled:opacity-30 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleToggleActive(rule.id)}
                      title={rule.active !== false ? "Wyłącz regułę" : "Włącz regułę"}
                      className="inline-flex items-center justify-center rounded-lg px-1.5 py-1 text-[#4E5866] hover:bg-[#FAF8F4] cursor-pointer"
                    >
                      {rule.active !== false ? (
                        <ToggleRight className="h-5 w-5 text-[#1F4E4A]" aria-hidden="true" />
                      ) : (
                        <ToggleLeft className="h-5 w-5 text-[#8A929E]" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDelete(rule.id)}
                      title="Usuń regułę"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Visual IF -> THEN Cards */}
                <div className="mt-3 grid grid-cols-1 items-stretch gap-2 md:grid-cols-[1fr_auto_1.25fr]">
                  <div className="rounded-xl border border-[#E98636]/25 bg-[#FAF8F4] px-3 py-2.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                      JEŚLI zawiera słowo
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {keywords.map((kw) => {
                        const hit = matchedKws.includes(kw);
                        return (
                          <span
                            key={`${rule.id}-${kw}`}
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition ${
                              hit
                                ? "bg-emerald-600 text-white"
                                : "bg-white border border-[#20252B]/10 text-[#20252B]"
                            }`}
                          >
                            {kw}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <div className="hidden md:flex items-center justify-center text-[#A94D0E]">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="rounded-xl border border-[#1F4E4A]/20 bg-[#F6FAF9] px-3 py-2.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1F4E4A]">
                      TO wykonaj instrukcję
                    </span>
                    <p className="mt-1 text-xs leading-relaxed text-[#20252B]">
                      {rule.actionValue}
                    </p>
                  </div>
                </div>

                {/* Bot Routing Scope */}
                {teamBots.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#20252B]/8 pt-2.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7482]">
                      Boty:
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRouteScope(rule, "all")}
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold cursor-pointer ${
                        rule.scope !== "specific"
                          ? "bg-[#1F4E4A] text-white"
                          : "border border-[#20252B]/12 bg-white text-[#4E5866]"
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
                          className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold cursor-pointer ${
                            assigned
                              ? "bg-[#E98636] text-[#20252B]"
                              : "border border-[#20252B]/12 bg-white text-[#4E5866]"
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
