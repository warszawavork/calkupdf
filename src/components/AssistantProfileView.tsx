"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Bot,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  Info,
  MessageSquare,
  Pause,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  APPROVED_PUBLIC_MODELS,
  AUDIENCE_PRESET_OPTIONS,
  AVATAR_TONE_OPTIONS,
  FORMALITY_OPTIONS,
  getRoleLabel,
  GUARDRAIL_PRESET_OPTIONS,
  LANGUAGE_OPTIONS,
  PERSONALITY_TRAIT_OPTIONS,
  TASK_PRESET_OPTIONS,
  type AssistantProfileRecord,
} from "@/lib/assistantStudioTypes";

function formatTs(iso: string | null | undefined): string {
  if (!iso) return "-";
  return iso.slice(0, 16).replace("T", " ");
}

export interface AssistantProfileViewProps {
  record: AssistantProfileRecord;
  busy?: boolean;
  readOnly?: boolean;
  onEdit?: () => void;
  onStatusChange?: (nextStatus: "draft" | "testing" | "paused" | "active") => Promise<void>;
  onArchive?: () => Promise<void>;
}

export function AssistantProfileView({
  record,
  busy = false,
  readOnly = false,
  onEdit,
  onStatusChange,
  onArchive,
}: AssistantProfileViewProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

  useEffect(() => {
    if (!previewOpen && !archiveConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPreviewOpen(false);
        setArchiveConfirmOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewOpen, archiveConfirmOpen]);

  const { profile } = record;
  const toneMeta =
    AVATAR_TONE_OPTIONS.find((t) => t.id === profile.avatarTone) ?? AVATAR_TONE_OPTIONS[0];
  const roleLabel = getRoleLabel(profile.roleCategory, profile.customRoleTitle);
  const modelMeta = profile.preferredModelId
    ? APPROVED_PUBLIC_MODELS.find((m) => m.modelId === profile.preferredModelId)
    : null;

  const statusMeta =
    record.status === "published"
      ? {
          label: "Opublikowany",
          cls: "border-[#1F4E4A]/35 bg-[#DCE8E6] text-[#1F4E4A]",
          hint: "Asystent jest opublikowany. Zarzadzaj linkiem publicznym, retencja i testami ponizej.",
        }
      : record.status === "active"
        ? {
            label: "Gotowy / Aktywny",
            cls: "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]",
            hint: "Profil jest kompletny i gotowy do testow w sandboxie oraz publikacji linku dla klientow.",
          }
        : record.status === "testing"
          ? {
              label: "Tryb testowy",
              cls: "border-[#1F4E4A]/30 bg-[#DCE8E6]/75 text-[#1F4E4A]",
              hint: "Asystent dziala w trybie testowym wlasciciela. Przetestuj odpowiedzi w zakladce Test czatu przed publikacja.",
            }
          : record.status === "paused"
            ? {
                label: "Wstrzymany",
                cls: "border-[#E98636]/45 bg-[#FDF5EC] text-[#A94D0E]",
                hint: "Asystent jest wstrzymany. Mozesz wznowic jego dzialanie w dowolnym momencie.",
              }
            : record.status === "draft"
              ? {
                  label: "Wersja robocza",
                  cls: "border-[#E98636]/45 bg-[#E98636]/15 text-[#A94D0E]",
                  hint: "Szkic konfiguracyjny. Uzupelnij wymagane pola i zapisz jako gotowy przed publikacja.",
                }
              : {
                  label: "Zarchiwizowany",
                  cls: "border-[#20252B]/20 bg-[#F6F3EE] text-[#4E5866]",
                  hint: "Profil zostal zarchiwizowany i jest w trybie tylko do odczytu.",
                };

  return (
    <div className="space-y-5">
      {/* Honest Lifecycle Status Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#1F4E4A]/25 bg-[#DCE8E6]/55 p-4 text-xs text-[#1F4E4A] sm:text-sm">
        <Info className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-extrabold">Status asystenta: {statusMeta.label}</p>
          <p className="mt-0.5 text-xs text-[#1F4E4A]/90">{statusMeta.hint}</p>
        </div>
      </div>

      {/* Main Profile Header Card */}
      <section className="rounded-3xl border border-[#20252B]/14 bg-white p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${toneMeta.bgClass} ${toneMeta.textClass}`}
            >
              <Bot className="h-7 w-7" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-[11px] font-extrabold ${statusMeta.cls}`}
                >
                  {statusMeta.label}
                </span>
                <span className="text-[11px] font-semibold text-[#4E5866] tabular-nums">
                  ID: {record.assistantId} · v{record.schemaVersion}
                </span>
              </div>
              <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#20252B] sm:text-2xl">
                {profile.name}
              </h2>
              <p className="text-xs font-bold text-[#A94D0E] sm:text-sm">
                {roleLabel}
                {profile.industry ? ` · ${profile.industry}` : ""}
              </p>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#4E5866] sm:text-sm">
                {profile.roleDescription}
              </p>
              {profile.goal && (
                <p className="mt-1 text-xs text-[#20252B]">
                  <strong className="font-bold">Cel: </strong>
                  {profile.goal}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-[#FAF8F4] px-3.5 py-2 text-xs font-extrabold text-[#20252B] hover:border-[#E98636] cursor-pointer"
            >
              <Eye className="h-4 w-4 text-[#A94D0E]" aria-hidden="true" />
              <span>Podglad karty</span>
            </button>

            {!readOnly && onStatusChange && record.status !== "archived" && (
              <>
                {record.status !== "testing" && record.status !== "paused" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onStatusChange("testing")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#1F4E4A]/30 bg-[#DCE8E6] px-3.5 py-2 text-xs font-bold text-[#1F4E4A] hover:bg-[#CFE1DE] disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tryb testowy</span>
                  </button>
                )}
                {record.status === "paused" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onStatusChange("active")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#1F4E4A]/30 bg-[#DCE8E6] px-3.5 py-2 text-xs font-bold text-[#1F4E4A] hover:bg-[#CFE1DE] disabled:opacity-50 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Wznow asystenta</span>
                  </button>
                ) : (
                  record.status !== "draft" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onStatusChange("paused")}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E98636]/40 bg-[#FDF5EC] px-3.5 py-2 text-xs font-bold text-[#A94D0E] hover:bg-[#FAE9D5] disabled:opacity-50 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Wstrzymaj</span>
                    </button>
                  )
                )}
              </>
            )}

            {!readOnly && onEdit && record.status !== "archived" && (
              <button
                type="button"
                onClick={onEdit}
                disabled={busy}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                <span>Edytuj profil</span>
              </button>
            )}

            {!readOnly && onArchive && record.status !== "archived" && (
              <button
                type="button"
                onClick={() => setArchiveConfirmOpen(true)}
                disabled={busy}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#9A2C22]/25 bg-white px-3.5 py-2 text-xs font-bold text-[#9A2C22] hover:bg-[#FBEAE8] disabled:opacity-50 cursor-pointer"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Archiwizuj</span>
              </button>
            )}
          </div>
        </div>

        {/* Structured Details Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
              Zadania i zakres pomocy
            </h3>
            <ul className="space-y-1.5 text-xs text-[#20252B]">
              {profile.tasks.map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
                  <span>{TASK_PRESET_OPTIONS.find((o) => o.id === t)?.label ?? t}</span>
                </li>
              ))}
            </ul>
            {profile.otherTasks && (
              <p className="text-xs text-[#4E5866]">
                <strong className="text-[#20252B]">Inne zadania: </strong>
                {profile.otherTasks}
              </p>
            )}
            {profile.detailedResponsibilities && (
              <p className="text-xs leading-relaxed text-[#4E5866]">
                <strong className="text-[#20252B]">Obowiazki: </strong>
                {profile.detailedResponsibilities}
              </p>
            )}
            {profile.whenToAskQuestions && (
              <p className="text-xs leading-relaxed text-[#4E5866]">
                <strong className="text-[#20252B]">Pytania doprecyzowujace: </strong>
                {profile.whenToAskQuestions}
              </p>
            )}
            {profile.serviceRules && (
              <p className="text-xs leading-relaxed text-[#4E5866]">
                <strong className="text-[#20252B]">Zasady obslugi: </strong>
                {profile.serviceRules}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
              Odbiorcy i styl komunikacji
            </h3>
            <p className="text-xs text-[#20252B]">
              <span className="font-bold">Grupa odbiorcow: </span>
              {profile.targetAudiences
                .map((id) => AUDIENCE_PRESET_OPTIONS.find((o) => o.id === id)?.label ?? id)
                .join(", ")}
              {profile.otherAudience ? ` (${profile.otherAudience})` : ""}
            </p>
            <p className="text-xs text-[#20252B]">
              <span className="font-bold">Charakter: </span>
              {profile.personalityTraits
                .map((id) => {
                  const lbl = PERSONALITY_TRAIT_OPTIONS.find((o) => o.id === id)?.label ?? id;
                  const lvl = profile.personalityIntensities?.[id];
                  return lvl ? `${lbl} (${lvl}/3)` : lbl;
                })
                .join(", ")}
            </p>
            <p className="text-xs text-[#20252B]">
              <span className="font-bold">Formalnosc: </span>
              {FORMALITY_OPTIONS.find((f) => f.id === profile.formality)?.label}
            </p>
            <p className="text-xs text-[#20252B]">
              <span className="font-bold">Jezyk: </span>
              {LANGUAGE_OPTIONS.find((l) => l.id === profile.language)?.label}
            </p>
            <p className="text-xs text-[#4E5866]">
              <span className="font-bold text-[#20252B]">Preferowany model AI: </span>
              {modelMeta ? modelMeta.displayName : "Domyslny routing platformy"}
            </p>
          </div>

          <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
              Zakres wiedzy o firmie
            </h3>
            {profile.companyName && (
              <p className="text-xs leading-relaxed text-[#20252B]">
                <span className="font-bold">Nazwa firmy: </span>
                {profile.companyName}
              </p>
            )}
            {profile.companyDescription && (
              <p className="text-xs leading-relaxed text-[#20252B]">
                <span className="font-bold">Opis firmy: </span>
                {profile.companyDescription}
              </p>
            )}
            {profile.offerSummary && (
              <p className="text-xs leading-relaxed text-[#20252B]">
                <span className="font-bold">Oferta: </span>
                {profile.offerSummary}
              </p>
            )}
            {profile.productsAndServices && (
              <p className="text-xs leading-relaxed text-[#20252B]">
                <span className="font-bold">Produkty i uslugi: </span>
                {profile.productsAndServices}
              </p>
            )}
            {profile.businessHours && (
              <p className="text-xs text-[#20252B]">
                <span className="font-bold">Godziny pracy: </span>
                {profile.businessHours}
              </p>
            )}
            {profile.serviceArea && (
              <p className="text-xs text-[#20252B]">
                <span className="font-bold">Obszar: </span>
                {profile.serviceArea}
              </p>
            )}
            {profile.contactInfo && (
              <p className="text-xs text-[#20252B]">
                <span className="font-bold">Kontakt: </span>
                {profile.contactInfo}
              </p>
            )}
            <p className="text-xs text-[#4E5866]">
              Zapisane pary FAQ: <strong className="text-[#20252B]">{profile.faq.length}</strong> · Dokumenty RAG:{" "}
              <strong className="text-[#20252B]">
                {Array.isArray(profile.linkedDocumentIds)
                  ? `wybrane (${profile.linkedDocumentIds.length})`
                  : "wszystkie aktywne"}
              </strong>
            </p>
          </div>

          <div className="rounded-2xl border border-[#20252B]/10 bg-[#FAF8F4] p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#A94D0E]">
              Powitanie i zasady bezpieczenstwa
            </h3>
            <div className="rounded-xl border border-[#20252B]/10 bg-white p-3 text-xs text-[#20252B]">
              <span className="font-bold text-[#1F4E4A]">Powitanie: </span>
              {profile.greeting}
            </div>
            <ul className="space-y-1 text-xs text-[#20252B]">
              {profile.guardrails.map((g) => (
                <li key={g} className="flex items-start gap-1.5">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F4E4A]" aria-hidden="true" />
                  <span>{GUARDRAIL_PRESET_OPTIONS.find((o) => o.id === g)?.label ?? g}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-[#4E5866]">
              <strong className="text-[#20252B]">Brak odpowiedzi: </strong>
              {profile.fallbackBehavior}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#20252B]/10 pt-4 text-[11px] text-[#4E5866]">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Utworzono: {formatTs(record.createdAt)} · Aktualizacja: {formatTs(record.updatedAt)}
          </span>
          {record.archivedAt && (
            <span className="tabular-nums text-[#9A2C22]">
              Zarchiwizowano: {formatTs(record.archivedAt)}
            </span>
          )}
        </div>
      </section>

      {/* Static Visual Preview Modal (NO live AI call, NO fake token stats) */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="assistant-preview-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/65 p-4"
        >
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#20252B]/15 bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 bg-[#20252B] px-5 py-4 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${toneMeta.bgClass} ${toneMeta.textClass}`}
                >
                  <Bot className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3
                    id="assistant-preview-modal-title"
                    className="truncate text-sm font-extrabold text-white"
                  >
                    {profile.name}
                  </h3>
                  <p className="truncate text-[11px] text-[#D2D6DC]">{roleLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Zamknij podglad wygladu asystenta"
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="border-b border-[#E98636]/30 bg-[#E98636]/12 px-5 py-2.5 text-[11px] font-extrabold text-[#A94D0E]">
              PODGLAD WIZUALNY - karta powitalna i przyklad FAQ (do testow AI na zywo uzyj zakladki Test czatu ponizej)
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto bg-[#F6F3EE] p-5">
              {/* Configured Greeting */}
              <div className="flex items-start gap-2.5">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${toneMeta.bgClass} ${toneMeta.textClass}`}
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#20252B]/12 bg-white p-3.5 text-xs leading-relaxed text-[#20252B] shadow-xs">
                  <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#1F4E4A]">
                    Twoje skonfigurowane powitanie
                  </p>
                  <p>{profile.greeting}</p>
                </div>
              </div>

              {/* Static FAQ example if configured */}
              {profile.faq.length > 0 && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-[#20252B] px-3.5 py-2.5 text-xs text-white">
                      <p className="mb-0.5 text-[10px] font-bold text-[#F5D6B8]">
                        Przyklad pytania z Twojego FAQ
                      </p>
                      <p>{profile.faq[0].question}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${toneMeta.bgClass} ${toneMeta.textClass}`}
                    >
                      <Bot className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#20252B]/12 bg-white p-3.5 text-xs leading-relaxed text-[#20252B]">
                      <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#4E5866]">
                        Skonfigurowana odpowiedz FAQ
                      </p>
                      <p>{profile.faq[0].answer}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-[#20252B]/12 bg-white p-4">
              <div className="flex items-center gap-2 rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3 py-2 text-xs text-[#4E5866]">
                <span className="flex-1">
                  Statyczny podglad wizytowki. Interaktywny test AI dziala w panelu Sandbox ponizej.
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#20252B]/15 text-[#20252B]/50">
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Archive Confirmation Modal */}
      {archiveConfirmOpen && onArchive && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-assistant-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/60 p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#20252B]/15 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBEAE8] text-[#9A2C22]">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3
                  id="archive-assistant-modal-title"
                  className="text-base font-extrabold text-[#20252B]"
                >
                  Zarchiwizowac profil asystenta?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
                  Archiwizacja wylacza mozliwosc edycji tego profilu i nie przywraca automatycznie wolnego miejsca na kolejnego asystenta. Reset limitu wymaga operacji administratora.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setArchiveConfirmOpen(false)}
                className="inline-flex min-h-[38px] items-center rounded-xl border border-[#20252B]/18 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:bg-[#FAF8F4] cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setArchiveConfirmOpen(false);
                  void onArchive();
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#9A2C22] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#7E221A] disabled:opacity-50 cursor-pointer"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Potwierdz archiwizacje</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
