"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronUp,
  Database,
  FileText,
  Mail,
  MessageSquare,
  Plus,
  Sparkles,
  Workflow,
} from "lucide-react";
import {
  isKnowledgeItemVisibleForBot,
  MAX_TEAM_BOTS,
  TEAM_BOT_ROLE_PRESETS,
  type AssistantKnowledgeBookRef,
  type AssistantKnowledgeTile,
  type AssistantTeamBot,
} from "@/lib/assistantStudioTypes";

interface AssistantVisualFlowHubProps {
  bots: AssistantTeamBot[];
  activeBotId: string;
  activeTab: "hub" | "reply_chat" | "calc_chat" | "knowledge" | "settings" | "bogdanflow";
  tiles: AssistantKnowledgeTile[];
  books: AssistantKnowledgeBookRef[];
  saving?: boolean;
  onSelectModeReply: () => void;
  onSelectModeCalculation: () => void;
  onOpenKnowledge: () => void;
  onSelectBot: (botId: string) => void;
  onQuickCreateCalculationBot: () => Promise<void>;
}

export function AssistantVisualFlowHub({
  bots,
  activeBotId,
  activeTab,
  tiles,
  books,
  saving = false,
  onSelectModeReply,
  onSelectModeCalculation,
  onOpenKnowledge,
  onSelectBot,
  onQuickCreateCalculationBot,
}: AssistantVisualFlowHubProps) {
  const [flowExpanded, setFlowExpanded] = useState(true);

  const activeTiles = useMemo(() => tiles.filter((t) => t.active !== false), [tiles]);
  const activeBooks = useMemo(() => books.filter((b) => b.active !== false), [books]);

  const calcBot = useMemo(
    () => bots.find((b) => b.rolePreset === "calculation_assistant") ?? null,
    [bots]
  );
  const replyBot = useMemo(
    () => bots.find((b) => b.rolePreset !== "calculation_assistant") ?? bots[0] ?? null,
    [bots]
  );
  const activeBot = useMemo(
    () => bots.find((b) => b.id === activeBotId) ?? bots[0] ?? null,
    [bots, activeBotId]
  );

  const isCalcActive =
    activeTab === "calc_chat" || (activeTab === "reply_chat" && activeBot?.rolePreset === "calculation_assistant");
  const isReplyActive =
    activeTab === "reply_chat" && activeBot?.rolePreset !== "calculation_assistant";
  const isKnowledgeActive = activeTab === "knowledge";

  const pricingTilesCount = activeTiles.filter((t) =>
    ["cennik", "oferty", "produkcja"].includes(t.category)
  ).length;
  const rulesTilesCount = activeTiles.filter((t) =>
    ["dostawa", "biuro", "zasady", "inne"].includes(t.category)
  ).length;

  return (
    <section
      aria-label="Menu i mapa procesow Asystentow AI"
      className="space-y-3"
    >
      {/* Top 3-Pillar Interactive Studio Menu */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {/* 1. Asystent Odpowiedzi */}
        <button
          type="button"
          onClick={onSelectModeReply}
          className={`group flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
            isReplyActive
              ? "border-[#20252B] bg-[#20252B] text-white shadow-[0_12px_26px_-14px_rgba(32,37,43,0.5)]"
              : "border-[#20252B]/12 bg-white text-[#20252B] hover:border-[#E98636]/60 hover:bg-[#FAF8F4]"
          }`}
        >
          <span
            className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isReplyActive
                ? "bg-[#E98636] text-white"
                : "bg-[#FDF3E8] text-[#A94D0E]"
            }`}
          >
            <MessageSquare className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold">Asystent Odpowiedzi</span>
              {isReplyActive && (
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-[#F3BA83]">
                  Aktywny
                </span>
              )}
            </div>
            <p
              className={`mt-0.5 text-[11px] leading-snug ${
                isReplyActive ? "text-white/75" : "text-[#5B6472]"
              }`}
            >
              Odpowiada klientom po imieniu wg skryptu + 1-klik WhatsApp i E-mail.
            </p>
          </div>
        </button>

        {/* 2. Asystent Kalkulacji */}
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            if (calcBot) {
              onSelectModeCalculation();
            } else {
              void onQuickCreateCalculationBot();
            }
          }}
          className={`group flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer disabled:opacity-60 ${
            isCalcActive
              ? "border-[#1F4E4A] bg-[#1F4E4A] text-white shadow-[0_12px_26px_-14px_rgba(31,78,74,0.5)]"
              : "border-[#1F4E4A]/25 bg-white text-[#20252B] hover:border-[#1F4E4A] hover:bg-[#F3F8F7]"
          }`}
        >
          <span
            className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isCalcActive
                ? "bg-white text-[#1F4E4A]"
                : "bg-[#DCE8E6] text-[#1F4E4A]"
            }`}
          >
            <Calculator className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold">Asystent Kalkulacji</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  isCalcActive
                    ? "bg-white/15 text-[#A7F3D0]"
                    : calcBot
                      ? "bg-[#DCE8E6] text-[#1F4E4A]"
                      : "bg-[#FDF3E8] text-[#9A4B11]"
                }`}
              >
                {isCalcActive ? "Aktywny" : calcBot ? "Gotowy" : "+ Uruchom"}
              </span>
            </div>
            <p
              className={`mt-0.5 text-[11px] leading-snug ${
                isCalcActive ? "text-white/80" : "text-[#5B6472]"
              }`}
            >
              Zbiera cenniki i dokumenty z bazy wiedzy, liczy pozycje netto / VAT / brutto.
            </p>
          </div>
        </button>

        {/* 3. Baza Wiedzy & Przeplyw */}
        <button
          type="button"
          onClick={onOpenKnowledge}
          className={`group flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
            isKnowledgeActive
              ? "border-[#E98636] bg-[#FDF6EE] text-[#20252B] ring-2 ring-[#E98636]/25"
              : "border-[#20252B]/12 bg-white text-[#20252B] hover:border-[#E98636]/60 hover:bg-[#FAF8F4]"
          }`}
        >
          <span
            className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isKnowledgeActive
                ? "bg-[#E98636] text-white"
                : "bg-[#FAF8F4] text-[#20252B] border border-[#20252B]/10"
            }`}
          >
            <Database className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold">Baza Wiedzy</span>
              <span className="rounded-full bg-[#20252B]/8 px-2 py-0.5 text-[10px] font-bold text-[#20252B] tabular-nums">
                {activeTiles.length} reg. · {activeBooks.length} PDF
              </span>
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-[#5B6472]">
              Wgrywaj cenniki, kalkulacje i PDF-y, a potem podpinaj je do wybranego bota.
            </p>
          </div>
        </button>
      </div>

      {/* Interactive Make / n8n-Style Visual Process Map */}
      <div className="overflow-hidden rounded-3xl border border-[#20252B]/12 bg-white shadow-[0_2px_12px_rgba(32,37,43,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20252B]/8 bg-[#FAF8F4] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#20252B] text-[#E98636]">
              <Workflow className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-extrabold text-[#20252B]">
              Wizualny przepływ danych AI (Źródła -&gt; Twoje Boty -&gt; Wynik)
            </span>
            <span className="hidden sm:inline-flex rounded-full bg-white border border-[#20252B]/10 px-2 py-0.5 text-[10px] font-bold text-[#5B6472]">
              Kliknij dowolny klocek, aby przejść
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFlowExpanded((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11px] font-bold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
          >
            <span>{flowExpanded ? "Zwiń mapę" : "Pokaż mapę"}</span>
            {flowExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {flowExpanded && (
          <div
            className="p-4 sm:p-5"
            style={{
              backgroundImage: "radial-gradient(rgba(32, 37, 43, 0.11) 1px, transparent 1px)",
              backgroundSize: "16px 16px",
              backgroundColor: "#FCFBF8",
            }}
          >
            <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[1fr_auto_1.2fr_auto_1fr]">
              {/* COLUMN 1: KNOWLEDGE SOURCES */}
              <div className="space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#5B6472] px-1">
                  1. Źródła wiedzy (Wejście)
                </div>

                <button
                  type="button"
                  onClick={onOpenKnowledge}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#E98636]/35 bg-white px-3.5 py-2.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#E98636] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FDF3E8] text-[#A94D0E]">
                      <Calculator className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#20252B]">
                        Cenniki i kalkulacje
                      </div>
                      <div className="text-[10.5px] text-[#5B6472]">
                        {pricingTilesCount} aktywnych kafelków
                      </div>
                    </div>
                  </div>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#E98636]" />
                </button>

                <button
                  type="button"
                  onClick={onOpenKnowledge}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#20252B]/14 bg-white px-3.5 py-2.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#20252B]/40 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F3F4F6] text-[#20252B]">
                      <BookOpen className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#20252B]">
                        Zasady, dostawa i biuro
                      </div>
                      <div className="text-[10.5px] text-[#5B6472]">
                        {rulesTilesCount} aktywnych kafelków
                      </div>
                    </div>
                  </div>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#20252B]" />
                </button>

                <button
                  type="button"
                  onClick={onOpenKnowledge}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#1F4E4A]/30 bg-white px-3.5 py-2.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#1F4E4A] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DCE8E6] text-[#1F4E4A]">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#20252B]">
                        Książki i dokumenty PDF
                      </div>
                      <div className="text-[10.5px] text-[#5B6472]">
                        {activeBooks.length} wgranych dokumentów
                      </div>
                    </div>
                  </div>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#1F4E4A]" />
                </button>
              </div>

              {/* CONNECTOR 1 -> 2 */}
              <div className="hidden lg:flex flex-col items-center justify-center gap-1 text-[#A94D0E]">
                <div className="h-[2px] w-8 bg-gradient-to-r from-[#20252B]/25 to-[#E98636]" />
                <ArrowRight className="h-4 w-4" />
                <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#5B6472]">
                  RAG
                </span>
              </div>

              {/* COLUMN 2: AI BOTS (PROCESSING) */}
              <div className="space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#5B6472] px-1">
                  2. Twoje Boty AI ({bots.length} / {MAX_TEAM_BOTS})
                </div>

                {bots.map((bot) => {
                  const selected =
                    bot.id === activeBotId &&
                    (activeTab === "reply_chat" || activeTab === "calc_chat");
                  const isCalc = bot.rolePreset === "calculation_assistant";
                  const tileCount = activeTiles.filter((t) =>
                    isKnowledgeItemVisibleForBot(t, bot.id)
                  ).length;
                  const roleMeta = TEAM_BOT_ROLE_PRESETS.find((r) => r.id === bot.rolePreset);
                  return (
                    <button
                      key={`flow-${bot.id}`}
                      type="button"
                      onClick={() => onSelectBot(bot.id)}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-2xl border p-3 text-left transition cursor-pointer ${
                        selected
                          ? isCalc
                            ? "border-[#1F4E4A] bg-[#1F4E4A] text-white shadow-md"
                            : "border-[#20252B] bg-[#20252B] text-white shadow-md"
                          : "border-[#20252B]/14 bg-white text-[#20252B] hover:border-[#E98636]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                            selected
                              ? "bg-white/15 text-[#F3BA83]"
                              : isCalc
                                ? "bg-[#DCE8E6] text-[#1F4E4A]"
                                : "bg-[#FDF3E8] text-[#A94D0E]"
                          }`}
                        >
                          {isCalc ? (
                            <Calculator className="h-4 w-4" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold">{bot.name}</div>
                          <div
                            className={`truncate text-[10.5px] ${
                              selected ? "text-white/75" : "text-[#5B6472]"
                            }`}
                          >
                            {roleMeta?.shortLabel ?? "Bot"} · {tileCount} źródeł wiedzy
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                          selected
                            ? "bg-emerald-400/20 text-emerald-200"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        ONLINE
                      </span>
                    </button>
                  );
                })}

                {!calcBot && bots.length < MAX_TEAM_BOTS && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void onQuickCreateCalculationBot()}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#1F4E4A]/45 bg-[#F3F8F7] px-3 py-2.5 text-xs font-extrabold text-[#1F4E4A] transition hover:border-[#1F4E4A] hover:bg-[#E4F0EE] disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Uruchom Asystenta Kalkulacji (1 klik)</span>
                  </button>
                )}
              </div>

              {/* CONNECTOR 2 -> 3 */}
              <div className="hidden lg:flex flex-col items-center justify-center gap-1 text-[#1F4E4A]">
                <div className="h-[2px] w-8 bg-gradient-to-r from-[#E98636] to-[#1F4E4A]" />
                <ArrowRight className="h-4 w-4" />
                <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#5B6472]">
                  AKCJA
                </span>
              </div>

              {/* COLUMN 3: READY OUTPUTS */}
              <div className="space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#5B6472] px-1">
                  3. Gotowy wynik (Wyjście)
                </div>

                <div
                  onClick={replyBot ? onSelectModeReply : undefined}
                  className="flex items-center gap-2.5 rounded-2xl border border-[#20252B]/12 bg-white px-3.5 py-2.5 shadow-xs cursor-pointer hover:border-[#E98636]"
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#20252B]">
                      Odpowiedź dla klienta
                    </div>
                    <div className="text-[10.5px] text-[#5B6472]">
                      WhatsApp · E-mail · Gmail (1 klik)
                    </div>
                  </div>
                </div>

                <div
                  onClick={() => {
                    if (calcBot) onSelectModeCalculation();
                    else void onQuickCreateCalculationBot();
                  }}
                  className="flex items-center gap-2.5 rounded-2xl border border-[#1F4E4A]/25 bg-white px-3.5 py-2.5 shadow-xs cursor-pointer hover:border-[#1F4E4A]"
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DCE8E6] text-[#1F4E4A]">
                    <Calculator className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#20252B]">
                      Kalkulacja i wycena
                    </div>
                    <div className="text-[10.5px] text-[#5B6472]">
                      Pozycje netto / VAT / brutto z cennika
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
