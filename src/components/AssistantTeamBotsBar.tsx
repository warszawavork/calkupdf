"use client";

import React, { useMemo, useState } from "react";
import {
  Bot,
  Building2,
  Check,
  Edit3,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import {
  DEFAULT_FIRST_REPLY_SCRIPT,
  isKnowledgeItemVisibleForBot,
  MAX_TEAM_BOTS,
  TEAM_BOT_ROLE_PRESETS,
  VOICE_PERSPECTIVE_OPTIONS,
  type AssistantAvatarTone,
  type AssistantKnowledgeTile,
  type AssistantReplyScript,
  type AssistantTeamBot,
  type AssistantTeamBotRolePreset,
  type AssistantVoicePerspective,
} from "@/lib/assistantStudioTypes";

interface AssistantTeamBotsBarProps {
  bots: AssistantTeamBot[];
  activeBotId: string;
  knowledgeTiles: AssistantKnowledgeTile[];
  saving?: boolean;
  onSelectBot: (botId: string) => void;
  onSaveTeamBots: (nextBots: AssistantTeamBot[], nextActiveBotId: string) => Promise<boolean>;
}

const TONE_DOT: Record<AssistantAvatarTone, string> = {
  amber: "bg-[#E98636]",
  graphite: "bg-[#20252B]",
  slate: "bg-[#3B82F6]",
  sage: "bg-[#15803D]",
};

export function AssistantTeamBotsBar({
  bots,
  activeBotId,
  knowledgeTiles,
  saving = false,
  onSelectBot,
  onSaveTeamBots,
}: AssistantTeamBotsBarProps) {
  const [editorMode, setEditorMode] = useState<"closed" | "create" | "edit">("closed");
  const [editingBotId, setEditingBotId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [rolePreset, setRolePreset] = useState<AssistantTeamBotRolePreset>("first_contact");
  const [voicePerspective, setVoicePerspective] = useState<AssistantVoicePerspective>("company");
  const [roleSubtitle, setRoleSubtitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [greeting, setGreeting] = useState("");
  const [avatarTone, setAvatarTone] = useState<AssistantAvatarTone>("amber");
  const [scriptEnabled, setScriptEnabled] = useState(false);
  const [scriptGreeting, setScriptGreeting] = useState(DEFAULT_FIRST_REPLY_SCRIPT.greetingTemplate);
  const [scriptValueHint, setScriptValueHint] = useState(DEFAULT_FIRST_REPLY_SCRIPT.valuePitchHint);
  const [scriptQuestionsText, setScriptQuestionsText] = useState(
    DEFAULT_FIRST_REPLY_SCRIPT.qualifyingQuestions.join("\n")
  );
  const [scriptOfferCta, setScriptOfferCta] = useState(DEFAULT_FIRST_REPLY_SCRIPT.offerCtaText);
  const [scriptSignature, setScriptSignature] = useState(DEFAULT_FIRST_REPLY_SCRIPT.signature);
  const [localError, setLocalError] = useState<string | null>(null);

  const activeTiles = useMemo(
    () => knowledgeTiles.filter((t) => t.active !== false),
    [knowledgeTiles]
  );

  const openCreate = () => {
    const usedPresets = new Set(bots.map((b) => b.rolePreset));
    const suggested =
      TEAM_BOT_ROLE_PRESETS.find((p) => !usedPresets.has(p.id)) ?? TEAM_BOT_ROLE_PRESETS[0];
    setEditingBotId(null);
    setRolePreset(suggested.id);
    setName(suggested.defaultName);
    setVoicePerspective(suggested.defaultPerspective);
    setRoleSubtitle(suggested.defaultSubtitle);
    setInstructions(suggested.defaultInstructions);
    setGreeting(suggested.defaultGreeting);
    setAvatarTone(suggested.avatarTone);
    setScriptEnabled(suggested.id === "first_contact");
    setScriptGreeting(DEFAULT_FIRST_REPLY_SCRIPT.greetingTemplate);
    setScriptValueHint(DEFAULT_FIRST_REPLY_SCRIPT.valuePitchHint);
    setScriptQuestionsText(DEFAULT_FIRST_REPLY_SCRIPT.qualifyingQuestions.join("\n"));
    setScriptOfferCta(DEFAULT_FIRST_REPLY_SCRIPT.offerCtaText);
    setScriptSignature(DEFAULT_FIRST_REPLY_SCRIPT.signature);
    setLocalError(null);
    setEditorMode("create");
  };

  const openEdit = (bot: AssistantTeamBot) => {
    setEditingBotId(bot.id);
    setRolePreset(bot.rolePreset);
    setName(bot.name);
    setVoicePerspective(bot.voicePerspective);
    setRoleSubtitle(bot.roleSubtitle);
    setInstructions(bot.instructions);
    setGreeting(bot.greeting);
    setAvatarTone(bot.avatarTone);
    const rs = bot.replyScript;
    setScriptEnabled(rs?.enabled === true);
    setScriptGreeting(rs?.greetingTemplate || DEFAULT_FIRST_REPLY_SCRIPT.greetingTemplate);
    setScriptValueHint(rs?.valuePitchHint || DEFAULT_FIRST_REPLY_SCRIPT.valuePitchHint);
    setScriptQuestionsText(
      (rs?.qualifyingQuestions && rs.qualifyingQuestions.length > 0
        ? rs.qualifyingQuestions
        : DEFAULT_FIRST_REPLY_SCRIPT.qualifyingQuestions
      ).join("\n")
    );
    setScriptOfferCta(rs?.offerCtaText || DEFAULT_FIRST_REPLY_SCRIPT.offerCtaText);
    setScriptSignature(rs?.signature || DEFAULT_FIRST_REPLY_SCRIPT.signature);
    setLocalError(null);
    setEditorMode("edit");
  };

  const applyPreset = (presetId: AssistantTeamBotRolePreset) => {
    setRolePreset(presetId);
    const meta = TEAM_BOT_ROLE_PRESETS.find((p) => p.id === presetId);
    if (!meta) return;
    if (editorMode === "create" || !name.trim()) setName(meta.defaultName);
    setVoicePerspective(meta.defaultPerspective);
    setRoleSubtitle(meta.defaultSubtitle);
    setInstructions(meta.defaultInstructions);
    setGreeting(meta.defaultGreeting);
    setAvatarTone(meta.avatarTone);
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setLocalError("Podaj nazwe bota (minimum 2 znaki).");
      return;
    }
    setLocalError(null);
    const nowIso = new Date().toISOString();
    const parsedQuestions = scriptQuestionsText
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-*\d.)\s]+/, "").trim())
      .filter((line) => line.length >= 2)
      .slice(0, 8);
    const replyScript: AssistantReplyScript = {
      enabled: scriptEnabled,
      greetingTemplate: scriptGreeting.trim() || DEFAULT_FIRST_REPLY_SCRIPT.greetingTemplate,
      valuePitchHint: scriptValueHint.trim(),
      qualifyingQuestions: parsedQuestions,
      offerCtaText: scriptOfferCta.trim(),
      signature: scriptSignature.trim(),
    };

    if (editorMode === "create") {
      if (bots.length >= MAX_TEAM_BOTS) {
        setLocalError(`Mozesz miec maksymalnie ${MAX_TEAM_BOTS} boty na koncie.`);
        return;
      }
      const newId = `bot_${Date.now().toString(36)}`;
      const nextBot: AssistantTeamBot = {
        id: newId,
        name: trimmedName,
        rolePreset,
        voicePerspective,
        roleSubtitle: roleSubtitle.trim(),
        instructions: instructions.trim(),
        greeting: greeting.trim() || "Dzien dobry! W czym mozemy dzisiaj pomoc?",
        avatarTone,
        active: true,
        replyScript,
        updatedAt: nowIso,
      };
      const ok = await onSaveTeamBots([...bots, nextBot], newId);
      if (ok) setEditorMode("closed");
      return;
    }

    if (editorMode === "edit" && editingBotId) {
      const nextBots = bots.map((b) =>
        b.id === editingBotId
          ? {
              ...b,
              name: trimmedName,
              rolePreset,
              voicePerspective,
              roleSubtitle: roleSubtitle.trim(),
              instructions: instructions.trim(),
              greeting: greeting.trim() || b.greeting,
              avatarTone,
              replyScript,
              updatedAt: nowIso,
            }
          : b
      );
      const ok = await onSaveTeamBots(nextBots, editingBotId);
      if (ok) setEditorMode("closed");
    }
  };

  const handleDelete = async (botId: string) => {
    if (bots.length <= 1) return;
    const nextBots = bots.filter((b) => b.id !== botId);
    const nextActive = activeBotId === botId ? nextBots[0].id : activeBotId;
    const ok = await onSaveTeamBots(nextBots, nextActive);
    if (ok && editingBotId === botId) {
      setEditorMode("closed");
    }
  };

  return (
    <section
      aria-label="Zespol botow AI firmy"
      className="rounded-3xl border border-[#20252B]/12 bg-white p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(32,37,43,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#20252B]/8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#20252B] text-white">
            <Bot className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-[#20252B]">
                Zespol botow AI ({bots.length} / {MAX_TEAM_BOTS})
              </h2>
              <span className="rounded-full bg-[#FDF3E8] border border-[#E98636]/30 px-2.5 py-0.5 text-[11px] font-bold text-[#9A4B11]">
                Wspolny limit: 100 wiadomosci / dzien na konto
              </span>
            </div>
            <p className="text-[11px] text-[#5B6472]">
              Kazdy bot moze miec inna role, glos (firma lub doradca) oraz wspolna lub wlasna baze wiedzy.
            </p>
          </div>
        </div>

        {bots.length < MAX_TEAM_BOTS && editorMode === "closed" && (
          <button
            type="button"
            onClick={openCreate}
            disabled={saving}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#E98636] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#D97425] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Dodaj bota ({bots.length}/{MAX_TEAM_BOTS})</span>
          </button>
        )}
      </div>

      {/* Bot Cards Switcher */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
        {bots.map((bot, idx) => {
          const isSelected = bot.id === activeBotId;
          const presetMeta = TEAM_BOT_ROLE_PRESETS.find((p) => p.id === bot.rolePreset);
          const visibleTileCount = activeTiles.filter((t) =>
            isKnowledgeItemVisibleForBot(t, bot.id)
          ).length;
          const dedicatedTileCount = activeTiles.filter(
            (t) => t.scope === "specific" && (t.assignedBotIds ?? []).includes(bot.id)
          ).length;

          return (
            <div
              key={bot.id}
              onClick={() => onSelectBot(bot.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectBot(bot.id);
                }
              }}
              className={`group relative flex flex-col justify-between rounded-2xl border p-3 text-left transition cursor-pointer ${
                isSelected
                  ? "border-[#20252B] bg-[#FAF8F4] ring-2 ring-[#E98636]/25 shadow-xs"
                  : "border-[#20252B]/12 bg-white hover:border-[#E98636]/50 hover:bg-[#FAF8F4]/60"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        TONE_DOT[bot.avatarTone] ?? "bg-[#E98636]"
                      }`}
                    />
                    <span className="truncate text-xs font-extrabold text-[#20252B]">
                      {bot.name}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-[#5B6472]">
                    {bot.roleSubtitle || presetMeta?.label || "Asystent AI"}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEdit(bot);
                    }}
                    title="Edytuj ustawienia tego bota"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] hover:border-[#20252B]/35 hover:text-[#20252B] cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  {bots.length > 1 && idx > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(bot.id);
                      }}
                      disabled={saving}
                      title="Usun tego bota"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                    bot.voicePerspective === "advisor"
                      ? "bg-[#EFF6FF] text-[#1D4ED8]"
                      : "bg-[#20252B] text-white"
                  }`}
                >
                  {bot.voicePerspective === "advisor" ? (
                    <UserCheck className="h-2.5 w-2.5" />
                  ) : (
                    <Building2 className="h-2.5 w-2.5" />
                  )}
                  {bot.voicePerspective === "advisor" ? "Glos doradcy" : "Glos firmy"}
                </span>

                <span className="rounded-full border border-[#20252B]/12 bg-white px-2 py-0.5 text-[#4E5866]">
                  {presetMeta?.shortLabel ?? "Wlasny"}
                </span>

                <span className="rounded-full bg-[#FDF3E8] px-2 py-0.5 text-[#9A4B11]">
                  Wiedza: {visibleTileCount}
                  {dedicatedTileCount > 0 ? ` (${dedicatedTileCount} wlasne)` : ""}
                </span>

                {bot.replyScript?.enabled && (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
                    Skrypt 1. odp.
                  </span>
                )}

                {isSelected && (
                  <span className="ml-auto inline-flex items-center gap-0.5 text-[#15803D]">
                    <Check className="h-3 w-3" />
                    Aktywny
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {bots.length < MAX_TEAM_BOTS && editorMode === "closed" && (
          <button
            type="button"
            onClick={openCreate}
            disabled={saving}
            className="flex min-h-[96px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#E98636]/40 bg-[#FAF8F4]/50 p-3 text-center transition hover:border-[#E98636] hover:bg-[#FDF6EE] cursor-pointer"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E98636]/15 text-[#B45309]">
              <Plus className="h-4 w-4" />
            </span>
            <span className="text-xs font-extrabold text-[#20252B]">
              Dodaj kolejnego bota ({bots.length}/{MAX_TEAM_BOTS})
            </span>
            <span className="text-[11px] text-[#5B6472]">
              Np. 1. Kontakt, Zasady i cennik lub Ekspert ogolny
            </span>
          </button>
        )}
      </div>

      {/* Inline Create / Edit Drawer */}
      {editorMode !== "closed" && (
        <div className="mt-4 rounded-2xl border border-[#E98636]/35 bg-[#FAF8F4] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#E98636]" />
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#20252B]">
                {editorMode === "create" ? "Nowy bot w zespole firmy" : "Edycja ustawien bota"}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setEditorMode("closed")}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#20252B]/12 bg-white text-[#4E5866] hover:text-[#20252B] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 1. Role Preset */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-[#5B6472] mb-1.5">
              1. Specjalizacja / funkcja bota
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {TEAM_BOT_ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                    rolePreset === preset.id
                      ? "border-[#20252B] bg-[#20252B] text-white"
                      : "border-[#20252B]/12 bg-white text-[#20252B] hover:border-[#E98636]/60"
                  }`}
                >
                  <div className="text-xs font-extrabold">{preset.shortLabel}</div>
                  <div
                    className={`mt-0.5 text-[10px] leading-snug ${
                      rolePreset === preset.id ? "text-white/80" : "text-[#5B6472]"
                    }`}
                  >
                    {preset.label}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Voice Perspective */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wide text-[#5B6472] mb-1.5">
              2. Jak bot ma odpowiadac klientom (perspektywa glosu)
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {VOICE_PERSPECTIVE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVoicePerspective(opt.id)}
                  className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition cursor-pointer ${
                    voicePerspective === opt.id
                      ? "border-[#E98636] bg-[#FDF6EE] ring-1 ring-[#E98636]/40"
                      : "border-[#20252B]/12 bg-white hover:border-[#20252B]/30"
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                      voicePerspective === opt.id
                        ? "bg-[#E98636] text-white"
                        : "bg-[#20252B]/8 text-[#4E5866]"
                    }`}
                  >
                    {opt.id === "company" ? (
                      <Building2 className="h-3.5 w-3.5" />
                    ) : (
                      <UserCheck className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-[#20252B]">{opt.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#5B6472]">{opt.description}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 3. Name, Subtitle, Instructions & Greeting */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                Nazwa bota
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                placeholder="Np. Recepcja - Pierwszy Kontakt"
                className="w-full rounded-xl border border-[#20252B]/15 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                Krotki opis funkcji
              </label>
              <input
                type="text"
                value={roleSubtitle}
                onChange={(e) => setRoleSubtitle(e.target.value)}
                maxLength={140}
                placeholder="Np. Kwalifikacja zapytan i przekazywanie do dzialu ofert"
                className="w-full rounded-xl border border-[#20252B]/15 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                Wytyczne dla tego bota (na co odpowiada)
              </label>
              <textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                rows={3}
                maxLength={1200}
                placeholder="Opisz dokladnie role tego bota, jakie pytania zbiera i jak ma prowadzic rozmowe..."
                className="w-full rounded-xl border border-[#20252B]/15 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                Powitanie w czacie
              </label>
              <textarea
                value={greeting}
                onChange={(e) => setGreeting(e.target.value)}
                rows={3}
                maxLength={400}
                placeholder="Dzien dobry! W czym mozemy pomoc?"
                className="w-full rounded-xl border border-[#20252B]/15 bg-white px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>
          </div>

          {/* 4. First-Reply Client Script Builder */}
          <div className="rounded-2xl border border-[#20252B]/12 bg-white p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-[#20252B]">
                  4. Skrypt 1. odpowiedzi klientowi (krok po kroku)
                </div>
                <p className="text-[11px] text-[#5B6472]">
                  Bot odpowie po imieniu, dopasuje modele z bazy wiedzy, dopyta TYLKO o brakujace szczegoly i zaprosi do indywidualnej oferty.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setScriptEnabled(true);
                    setScriptGreeting(DEFAULT_FIRST_REPLY_SCRIPT.greetingTemplate);
                    setScriptValueHint(DEFAULT_FIRST_REPLY_SCRIPT.valuePitchHint);
                    setScriptQuestionsText(DEFAULT_FIRST_REPLY_SCRIPT.qualifyingQuestions.join("\n"));
                    setScriptOfferCta(DEFAULT_FIRST_REPLY_SCRIPT.offerCtaText);
                    setScriptSignature(DEFAULT_FIRST_REPLY_SCRIPT.signature);
                  }}
                  className="rounded-lg border border-[#E98636]/45 bg-[#FDF6EE] px-2.5 py-1 text-[11px] font-bold text-[#9A4B11] hover:bg-[#FCEAD6] cursor-pointer"
                >
                  Wstaw gotowy szablon
                </button>
                <button
                  type="button"
                  onClick={() => setScriptEnabled((prev) => !prev)}
                  className={`rounded-lg px-3 py-1 text-[11px] font-extrabold cursor-pointer ${
                    scriptEnabled
                      ? "bg-[#15803D] text-white"
                      : "border border-[#20252B]/15 bg-[#FAF8F4] text-[#4E5866]"
                  }`}
                >
                  {scriptEnabled ? "Skrypt: WLACZONY" : "Skrypt: Wylaczony"}
                </button>
              </div>
            </div>

            {scriptEnabled && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                    Krok 1: Powitanie po imieniu (uzyj {"{imie}"})
                  </label>
                  <input
                    type="text"
                    value={scriptGreeting}
                    onChange={(e) => setScriptGreeting(e.target.value)}
                    maxLength={180}
                    placeholder="Dzien dobry Panie/Pani {imie},"
                    className="w-full rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                    Krok 2: Jak dobrac modele i dane z bazy wiedzy
                  </label>
                  <input
                    type="text"
                    value={scriptValueHint}
                    onChange={(e) => setScriptValueHint(e.target.value)}
                    maxLength={400}
                    placeholder="Dopasuj odpowiednie modele i podaj kluczowe parametry z bazy wiedzy."
                    className="w-full rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                    Krok 3: Lista pytan o brakujace dane (po 1 pytaniu w linii)
                  </label>
                  <textarea
                    value={scriptQuestionsText}
                    onChange={(e) => setScriptQuestionsText(e.target.value)}
                    rows={4}
                    placeholder={"Jaki metraz lub model Pana/Pania interesuje?\nW jakiej miejscowosci planowana jest realizacja?\nJaki jest preferowany termin?"}
                    className="w-full rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                      Krok 4: Zaproszenie do indywidualnej oferty
                    </label>
                    <input
                      type="text"
                      value={scriptOfferCta}
                      onChange={(e) => setScriptOfferCta(e.target.value)}
                      maxLength={300}
                      placeholder="Aby przygotowac indywidualna oferte, prosze o podanie powyzszych szczegolow."
                      className="w-full rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#20252B] mb-1">
                      Krok 5: Podpis firmy / doradcy
                    </label>
                    <textarea
                      value={scriptSignature}
                      onChange={(e) => setScriptSignature(e.target.value)}
                      rows={2}
                      maxLength={260}
                      placeholder={"Pozdrawiamy serdecznie,\nZespol firmy"}
                      className="w-full rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-2 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {localError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {localError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditorMode("closed")}
              className="rounded-xl border border-[#20252B]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#323A44] disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{saving ? "Zapisywanie..." : "Zapisz bota"}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
