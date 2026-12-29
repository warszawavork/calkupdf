"use client";

import React, { useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  BookOpen,
  Building2,
  Calendar,
  Check,
  Edit3,
  Factory,
  FileText,
  FileUp,
  Loader2,
  MessageSquare,
  Plus,
  PlusCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Truck,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import {
  isKnowledgeItemVisibleForBot,
  KNOWLEDGE_TILE_CATEGORY_OPTIONS,
  MAX_KNOWLEDGE_TILE_CONTENT_CHARS,
  MAX_KNOWLEDGE_TILES,
  type AssistantKnowledgeTile,
  type AssistantRoleCategory,
  type AssistantTeamBot,
  type KnowledgeRuleScope,
  type KnowledgeTileCategory,
} from "@/lib/assistantStudioTypes";
import {
  buildStarterKnowledgeTiles,
  getStarterPackLabel,
} from "@/lib/knowledgeTileTemplates";

export interface AssistantKnowledgeTilesPanelProps {
  mode: "wizard" | "workspace";
  user?: User | null;
  tiles: AssistantKnowledgeTile[];
  roleCategory?: AssistantRoleCategory;
  saving?: boolean;
  /** Team bots (1-3) for scoping rules to whole company vs specific bots */
  teamBots?: AssistantTeamBot[];
  activeBotId?: string;
  /** Wizard mode: synchronous local state update */
  onChangeTiles?: (next: AssistantKnowledgeTile[]) => void;
  /** Workspace mode: async save directly to Firestore + live bot runtime */
  onSaveTiles?: (next: AssistantKnowledgeTile[], noticeMsg: string) => Promise<boolean>;
  /** Workspace mode: jump straight back to live chat to test updated knowledge */
  onOpenChat?: () => void;
}

const CATEGORY_BADGE_STYLE: Record<KnowledgeTileCategory, string> = {
  cennik: "border-[#E98636]/40 bg-[#FDF1E5] text-[#A94D0E]",
  dostawa: "border-[#1F4E4A]/30 bg-[#DCE8E6] text-[#1F4E4A]",
  biuro: "border-sky-300/60 bg-sky-50 text-sky-900",
  produkcja: "border-indigo-300/60 bg-indigo-50 text-indigo-900",
  oferty: "border-emerald-300/60 bg-emerald-50 text-emerald-900",
  zasady: "border-[#20252B]/20 bg-[#EFEBE3] text-[#20252B]",
  inne: "border-[#20252B]/18 bg-[#FAF8F4] text-[#4E5866]",
};

function renderCategoryIcon(cat: KnowledgeTileCategory) {
  switch (cat) {
    case "cennik":
      return <Tag className="h-3.5 w-3.5" aria-hidden="true" />;
    case "dostawa":
      return <Truck className="h-3.5 w-3.5" aria-hidden="true" />;
    case "biuro":
      return <Building2 className="h-3.5 w-3.5" aria-hidden="true" />;
    case "produkcja":
      return <Factory className="h-3.5 w-3.5" aria-hidden="true" />;
    case "oferty":
      return <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />;
    case "zasady":
      return <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />;
    case "inne":
    default:
      return <FileText className="h-3.5 w-3.5" aria-hidden="true" />;
  }
}

function getTodayIso(): string {
  try {
    return new Date().toISOString().slice(0, 10);
  } catch {
    return "2026-12-25";
  }
}

function makeTileId(): string {
  return `tile_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function AssistantKnowledgeTilesPanel({
  mode,
  user = null,
  tiles,
  roleCategory = "other",
  saving = false,
  teamBots = [],
  activeBotId,
  onChangeTiles,
  onSaveTiles,
  onOpenChat,
}: AssistantKnowledgeTilesPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<KnowledgeTileCategory | "all">("all");
  const [scopeFilter, setScopeFilter] = useState<"all" | "shared" | "active_bot">("all");
  const [localError, setLocalError] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  // AI Extractor & Whole Document Upload state (PDF / DOCX / TXT / MD / CSV)
  const [extractorOpen, setExtractorOpen] = useState(false);
  const [extractorText, setExtractorText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [uploadingWholeDoc, setUploadingWholeDoc] = useState(false);
  const [extractedPreview, setExtractedPreview] = useState<AssistantKnowledgeTile[]>([]);
  const [selectedExtractedIds, setSelectedExtractedIds] = useState<Record<string, boolean>>({});
  const [extractorNote, setExtractorNote] = useState<string | null>(null);
  const aiFileInputRef = useRef<HTMLInputElement | null>(null);
  const wholeDocFileInputRef = useRef<HTMLInputElement | null>(null);

  // Create form state
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftCategory, setDraftCategory] = useState<KnowledgeTileCategory>("dostawa");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftValidAsOf, setDraftValidAsOf] = useState(getTodayIso);
  const [draftContent, setDraftContent] = useState("");
  const [draftScope, setDraftScope] = useState<KnowledgeRuleScope>("all");
  const [draftBotIds, setDraftBotIds] = useState<string[]>([]);

  // Edit full tile state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<KnowledgeTileCategory>("inne");
  const [editValidAsOf, setEditValidAsOf] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editScope, setEditScope] = useState<KnowledgeRuleScope>("all");
  const [editBotIds, setEditBotIds] = useState<string[]>([]);

  // Quick dated update inside an existing tile
  const [quickUpdateId, setQuickUpdateId] = useState<string | null>(null);
  const [quickUpdateDate, setQuickUpdateDate] = useState(getTodayIso);
  const [quickUpdateText, setQuickUpdateText] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeCount = useMemo(() => tiles.filter((t) => t.active !== false).length, [tiles]);
  const pausedCount = tiles.length - activeCount;

  const filteredTiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tiles.filter((tile) => {
      if (categoryFilter !== "all" && tile.category !== categoryFilter) return false;
      if (scopeFilter === "shared" && tile.scope === "specific") return false;
      if (scopeFilter === "active_bot" && activeBotId) {
        if (!isKnowledgeItemVisibleForBot(tile, activeBotId)) return false;
      }
      if (!q) return true;
      return `${tile.title} ${tile.content} ${tile.validAsOf}`.toLowerCase().includes(q);
    });
  }, [tiles, categoryFilter, scopeFilter, activeBotId, searchQuery]);

  const showNotice = (msg: string) => {
    setLocalNotice(msg);
    window.setTimeout(() => {
      setLocalNotice((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const commitTiles = async (next: AssistantKnowledgeTile[], noticeMsg: string): Promise<boolean> => {
    setLocalError(null);
    if (mode === "wizard") {
      onChangeTiles?.(next);
      showNotice(noticeMsg);
      return true;
    }
    if (onSaveTiles) {
      const ok = await onSaveTiles(next, noticeMsg);
      if (ok) showNotice(noticeMsg);
      return ok;
    }
    return false;
  };

  const starterPackLabel = getStarterPackLabel(roleCategory);

  const runAiExtractionRequest = async (payload: {
    text?: string;
    file?: File;
    extractMode?: "ai_tiles" | "whole_document";
    autoCommit?: boolean;
  }) => {
    setLocalError(null);
    setExtractorNote(null);
    if (!user) {
      setLocalError("Zaloguj się przez Google, aby wgrać dokument lub wyciągnąć kafelki.");
      return;
    }
    const isWholeDoc = payload.extractMode === "whole_document";
    if (isWholeDoc && payload.autoCommit) {
      setUploadingWholeDoc(true);
    } else {
      setExtracting(true);
    }
    try {
      const idToken = await user.getIdToken();
      let res: Response;
      if (payload.file) {
        const fd = new FormData();
        fd.append("file", payload.file);
        fd.append("lang", "pl");
        if (isWholeDoc) fd.append("mode", "whole_document");
        res = await fetch("/api/ai-assistants/knowledge/extract-tiles", {
          method: "POST",
          headers: { Authorization: `Bearer ${idToken}` },
          body: fd,
        });
      } else {
        res = await fetch("/api/ai-assistants/knowledge/extract-tiles", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: payload.text ?? "",
            lang: "pl",
            mode: isWholeDoc ? "whole_document" : "ai_tiles",
          }),
        });
      }

      let data: {
        ok?: boolean;
        tiles?: AssistantKnowledgeTile[];
        source?: "ai" | "local_parser" | "whole_document";
        charCount?: number;
        warning?: string | null;
        error?: string;
      } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        setLocalError(
          `Serwer zwrócił nieprawidłową odpowiedź (HTTP ${res.status}). Spróbuj mniejszego pliku PDF lub zapisz dokument jako DOCX/TXT.`
        );
        return;
      }

      if (!res.ok || !data.ok || !Array.isArray(data.tiles) || data.tiles.length === 0) {
        setLocalError(
          data.error ||
            "Nie udało się odczytać tego dokumentu. Sprawdź, czy plik PDF nie jest zabezpieczony hasłem albo pusty."
        );
        return;
      }

      // 1-click direct commit for "Dodaj cały dokument"
      if (isWholeDoc && payload.autoCommit) {
        const remaining = Math.max(0, MAX_KNOWLEDGE_TILES - tiles.length);
        if (remaining === 0) {
          setLocalError(`Osiągnięto maksymalny limit ${MAX_KNOWLEDGE_TILES} pozycji w bazie wiedzy.`);
          return;
        }
        const toAdd = data.tiles.slice(0, remaining);
        const docName = payload.file?.name || "dokument";
        const charsLabel =
          typeof data.charCount === "number" && data.charCount > 0
            ? `, ${data.charCount.toLocaleString("pl-PL")} znaków`
            : "";
        await commitTiles(
          [...toAdd, ...tiles],
          mode === "workspace"
            ? `Dodano cały dokument „${docName}” (${toAdd.length} cz.${charsLabel}) do bazy wiedzy - bot już odpowiada na jego podstawie.`
            : `Dodano cały dokument „${docName}” (${toAdd.length} cz.${charsLabel}) do konfiguracji bota.`
        );
        return;
      }

      setExtractedPreview(data.tiles);
      const selectedMap: Record<string, boolean> = {};
      for (const t of data.tiles) {
        selectedMap[t.id] = true;
      }
      setSelectedExtractedIds(selectedMap);
      setExtractorNote(
        data.warning ||
          (data.source === "whole_document"
            ? `Wczytano cały dokument bez skracania (${data.tiles.length} cz.) - kliknij „Dodaj wybrane kafelki”, aby zapisać go w pamięci bota.`
            : data.source === "ai"
              ? `AI wyciągnęło ${data.tiles.length} gotowych kafelków wiedzy - odznacz niepotrzebne i kliknij „Dodaj wybrane”.`
              : `Podzielono materiał na ${data.tiles.length} kafelków wiedzy - sprawdź i kliknij „Dodaj wybrane”.`)
      );
    } catch {
      setLocalError(
        "Przekroczono czas połączenia lub wystąpił błąd sieci podczas odczytu pliku. Spróbuj ponownie."
      );
    } finally {
      setExtracting(false);
      setUploadingWholeDoc(false);
      if (aiFileInputRef.current) aiFileInputRef.current.value = "";
      if (wholeDocFileInputRef.current) wholeDocFileInputRef.current.value = "";
    }
  };

  const handleUploadWholeDocument = async (file: File | null) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setLocalError("Dokument do bazy wiedzy może mieć maksymalnie 4 MB.");
      if (wholeDocFileInputRef.current) wholeDocFileInputRef.current.value = "";
      return;
    }
    await runAiExtractionRequest({
      file,
      extractMode: "whole_document",
      autoCommit: true,
    });
  };

  const handleExtractFromText = async () => {
    const trimmed = extractorText.trim();
    if (trimmed.length < 15) {
      setLocalError("Wklej co najmniej 15 znaków tekstu (np. cennik, ofertę, zasady dostawy lub opis firmy).");
      return;
    }
    await runAiExtractionRequest({ text: trimmed });
  };

  const handleExtractFromFile = async (file: File | null) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setLocalError("Plik do analizy AI może mieć maksymalnie 4 MB.");
      if (aiFileInputRef.current) aiFileInputRef.current.value = "";
      return;
    }
    await runAiExtractionRequest({ file });
  };

  const handleCommitExtractedTiles = async () => {
    const chosen = extractedPreview.filter((t) => selectedExtractedIds[t.id]);
    if (chosen.length === 0) {
      setLocalError("Zaznacz przynajmniej jeden kafelek do dodania.");
      return;
    }
    const remaining = Math.max(0, MAX_KNOWLEDGE_TILES - tiles.length);
    if (remaining === 0) {
      setLocalError(`Osiągnięto maksymalny limit ${MAX_KNOWLEDGE_TILES} kafelków wiedzy.`);
      return;
    }
    const toAdd = chosen.slice(0, remaining);
    const ok = await commitTiles(
      [...toAdd, ...tiles],
      mode === "workspace"
        ? `Dodano ${toAdd.length} kafelków wiedzy wyciągniętych przez AI - bot już z nich korzysta.`
        : `Dodano ${toAdd.length} kafelków wiedzy do konfiguracji bota.`
    );
    if (ok) {
      setExtractedPreview([]);
      setSelectedExtractedIds({});
      setExtractorText("");
      setExtractorNote(null);
      setExtractorOpen(false);
    }
  };

  const handleApplyStarterPack = async () => {
    setLocalError(null);
    const { added, merged } = buildStarterKnowledgeTiles(roleCategory, tiles, {
      todayIso: getTodayIso(),
    });
    if (added.length === 0) {
      showNotice(
        "Wszystkie podstawowe kategorie dla tej branży są już w Twojej bazie wiedzy - możesz je edytować poniżej lub dodać nowy kafelek."
      );
      return;
    }
    await commitTiles(
      merged,
      mode === "workspace"
        ? `Dodano ${added.length} szablony branżowe (${starterPackLabel}) - uzupełnij w nich swoje stawki i zasady.`
        : `Dodano ${added.length} szablony branżowe (${starterPackLabel}) do konfiguracji.`
    );
  };

  const openPresetComposer = (cat: KnowledgeTileCategory) => {
    const opt = KNOWLEDGE_TILE_CATEGORY_OPTIONS.find((c) => c.id === cat);
    setDraftCategory(cat);
    setDraftTitle(opt?.placeholderTitle ?? "");
    setDraftValidAsOf(getTodayIso());
    setDraftContent("");
    setComposerOpen(true);
    setLocalError(null);
  };

  const handleCreateTile = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = draftTitle.trim();
    const content = draftContent.trim();
    if (tiles.length >= MAX_KNOWLEDGE_TILES) {
      setLocalError(`Osiągnięto limit ${MAX_KNOWLEDGE_TILES} kafelków wiedzy dla tego asystenta.`);
      return;
    }
    if (title.length < 2 || content.length < 2) {
      setLocalError("Podaj nazwę kafelka i jego treść (min. 2 znaki).");
      return;
    }
    const effectiveScope: KnowledgeRuleScope =
      draftScope === "specific" && draftBotIds.length > 0 ? "specific" : "all";
    const newTile: AssistantKnowledgeTile = {
      id: makeTileId(),
      title: title.slice(0, 100),
      category: draftCategory,
      content: content.slice(0, MAX_KNOWLEDGE_TILE_CONTENT_CHARS),
      validAsOf: /^\d{4}-\d{2}-\d{2}$/.test(draftValidAsOf) ? draftValidAsOf : getTodayIso(),
      active: true,
      scope: effectiveScope,
      ...(effectiveScope === "specific" ? { assignedBotIds: draftBotIds } : {}),
      updatedAt: new Date().toISOString(),
    };
    const ok = await commitTiles(
      [newTile, ...tiles],
      mode === "workspace"
        ? `Dodano kafelek „${newTile.title}” - asystent już korzysta z nowej wiedzy.`
        : `Dodano kafelek „${newTile.title}” do konfiguracji.`
    );
    if (ok) {
      setDraftTitle("");
      setDraftContent("");
      setDraftScope("all");
      setDraftBotIds([]);
      setComposerOpen(false);
    }
  };

  const handleImportTextFile = async (file: File | null) => {
    if (!file) return;
    setLocalError(null);
    if (tiles.length >= MAX_KNOWLEDGE_TILES) {
      setLocalError(`Osiągnięto limit ${MAX_KNOWLEDGE_TILES} kafelków wiedzy.`);
      return;
    }
    if (file.size > 150 * 1024) {
      setLocalError("Plik tekstowy do kafelka może mieć maksymalnie 150 KB.");
      return;
    }
    try {
      const text = (await file.text()).replace(/\r\n/g, "\n").trim();
      if (text.length < 4) {
        setLocalError("Plik jest pusty lub nie zawiera czytelnego tekstu.");
        return;
      }
      const baseName = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Zaimportowana wiedza";
      setDraftCategory("cennik");
      setDraftTitle(baseName);
      setDraftValidAsOf(getTodayIso());
      setDraftContent(text.slice(0, MAX_KNOWLEDGE_TILE_CONTENT_CHARS));
      setComposerOpen(true);
      showNotice(
        text.length > MAX_KNOWLEDGE_TILE_CONTENT_CHARS
          ? `Wczytano pierwsze ${MAX_KNOWLEDGE_TILE_CONTENT_CHARS} znaków z pliku - sprawdź i kliknij Zapisz kafelek.`
          : "Wczytano treść z pliku - sprawdź dane i kliknij Zapisz kafelek."
      );
    } catch {
      setLocalError("Nie udało się odczytać pliku tekstowego.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const startEditing = (tile: AssistantKnowledgeTile) => {
    setQuickUpdateId(null);
    setEditingId(tile.id);
    setEditTitle(tile.title);
    setEditCategory(tile.category);
    setEditValidAsOf(tile.validAsOf || getTodayIso());
    setEditContent(tile.content);
    setEditScope(tile.scope === "specific" && (tile.assignedBotIds?.length ?? 0) > 0 ? "specific" : "all");
    setEditBotIds(tile.assignedBotIds ?? []);
    setLocalError(null);
  };

  const handleSaveEdit = async (tileId: string) => {
    const title = editTitle.trim();
    const content = editContent.trim();
    if (title.length < 2 || content.length < 2) {
      setLocalError("Nazwa kafelka i treść wymagają co najmniej 2 znaków.");
      return;
    }
    const effectiveScope: KnowledgeRuleScope =
      editScope === "specific" && editBotIds.length > 0 ? "specific" : "all";
    const next = tiles.map((t) =>
      t.id === tileId
        ? {
            ...t,
            title: title.slice(0, 100),
            category: editCategory,
            validAsOf: /^\d{4}-\d{2}-\d{2}$/.test(editValidAsOf) ? editValidAsOf : t.validAsOf,
            content: content.slice(0, MAX_KNOWLEDGE_TILE_CONTENT_CHARS),
            scope: effectiveScope,
            assignedBotIds: effectiveScope === "specific" ? editBotIds : undefined,
            updatedAt: new Date().toISOString(),
          }
        : t
    );
    const ok = await commitTiles(
      next,
      mode === "workspace"
        ? `Zaktualizowano kafelek „${title}” - asystent już zna nowe dane.`
        : `Zaktualizowano kafelek „${title}”.`
    );
    if (ok) setEditingId(null);
  };

  const handleApplyQuickUpdate = async (tile: AssistantKnowledgeTile) => {
    const text = quickUpdateText.trim();
    if (text.length < 2) {
      setLocalError("Wpisz treść nowej aktualizacji (np. Koszt dostawy za km: 15 zł).");
      return;
    }
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(quickUpdateDate) ? quickUpdateDate : getTodayIso();
    const datedLine = `[Aktualizacja ${dateStr}] ${text}`;
    const mergedContent = `${datedLine}\n${tile.content}`.slice(0, MAX_KNOWLEDGE_TILE_CONTENT_CHARS);
    const next = tiles.map((t) =>
      t.id === tile.id
        ? {
            ...t,
            content: mergedContent,
            validAsOf: dateStr,
            active: true,
            updatedAt: new Date().toISOString(),
          }
        : t
    );
    const ok = await commitTiles(
      next,
      mode === "workspace"
        ? `Dodano aktualizację (${dateStr}) w kafelku „${tile.title}” - bot już ją zna.`
        : `Dodano aktualizację (${dateStr}) w kafelku „${tile.title}”.`
    );
    if (ok) {
      setQuickUpdateId(null);
      setQuickUpdateText("");
    }
  };

  const handleToggleActive = async (tile: AssistantKnowledgeTile) => {
    const nextActive = tile.active === false;
    const next = tiles.map((t) =>
      t.id === tile.id
        ? { ...t, active: nextActive, updatedAt: new Date().toISOString() }
        : t
    );
    await commitTiles(
      next,
      nextActive
        ? `Włączono kafelek „${tile.title}” w pamięci asystenta.`
        : `Wstrzymano kafelek „${tile.title}” (asystent chwilowo go nie używa).`
    );
  };

  const handleDeleteTile = async (tile: AssistantKnowledgeTile) => {
    const next = tiles.filter((t) => t.id !== tile.id);
    await commitTiles(next, `Usunięto kafelek „${tile.title}”.`);
  };

  const selectedCatMeta =
    KNOWLEDGE_TILE_CATEGORY_OPTIONS.find((c) => c.id === draftCategory) ??
    KNOWLEDGE_TILE_CATEGORY_OPTIONS[0];

  return (
    <section className="space-y-5 rounded-3xl border border-[#20252B]/12 bg-white p-5 sm:p-6 shadow-[0_14px_34px_-24px_rgba(32,37,43,0.14)]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#20252B]/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] text-[#E98636]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#20252B]">
                Baza wiedzy bota - Kafelki wiedzy i aktualizacje
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#1F4E4A]/30 bg-[#DCE8E6] px-2.5 py-0.5 text-[11px] font-bold text-[#1F4E4A]">
                <Check className="h-3 w-3" aria-hidden="true" />
                Aktywna na żywo
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#4E5866]">
              Dodawaj i aktualizuj wiedzę bota w dowolnym momencie (np. cennik, koszt dostawy za km,
              biuro, produkcja, oferty). Pierwsza konfiguracja nie jest ostatnią - każda zmiana od
              razu trafia do pamięci asystenta.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "workspace" && onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/15 bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-white cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
              <span>Przetestuj w czacie</span>
            </button>
          )}
          <input
            ref={wholeDocFileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv"
            className="hidden"
            onChange={(e) => void handleUploadWholeDocument(e.target.files?.[0] ?? null)}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.csv"
            className="hidden"
            onChange={(e) => void handleImportTextFile(e.target.files?.[0] ?? null)}
          />
          {mode === "wizard" && (
            <button
              type="button"
              disabled={saving || uploadingWholeDoc || extracting || tiles.length >= MAX_KNOWLEDGE_TILES}
              onClick={() => wholeDocFileInputRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#E98636] px-3.5 py-2 text-xs font-extrabold text-[#20252B] shadow-xs transition-colors hover:bg-[#DC7524] disabled:opacity-55 cursor-pointer"
            >
              {uploadingWholeDoc ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Czytam i zapisuję dokument...</span>
                </>
              ) : (
                <>
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dodaj dokument jako kafelki</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            disabled={saving || uploadingWholeDoc || tiles.length >= MAX_KNOWLEDGE_TILES}
            onClick={() => {
              setComposerOpen(false);
              setExtractorOpen((v) => !v);
              setLocalError(null);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1F4E4A] px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#173D3A] disabled:opacity-50 cursor-pointer"
          >
            <Wand2 className="h-3.5 w-3.5 text-[#F5D6B8]" aria-hidden="true" />
            <span>Wyciągnij kafelki (AI)</span>
          </button>
          <button
            type="button"
            disabled={saving || tiles.length >= MAX_KNOWLEDGE_TILES}
            onClick={() => void handleApplyStarterPack()}
            title={`Wygeneruj 4 gotowe szablony kafelków dla branży: ${starterPackLabel}`}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E98636]/45 bg-[#FDF1E5] px-3.5 py-2 text-xs font-extrabold text-[#A94D0E] transition-colors hover:bg-[#FAE4CE] disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Szybki start branżowy</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#20252B]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#1F4E4A] hover:bg-[#FAF8F4] disabled:opacity-50 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
            <span>Wczytaj TXT / CSV</span>
          </button>
          <button
            type="button"
            disabled={saving || tiles.length >= MAX_KNOWLEDGE_TILES}
            onClick={() => openPresetComposer("dostawa")}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
            <span>Nowy kafelek wiedzy</span>
          </button>
        </div>
      </div>

      {/* Stats + Quick Category Creation Chips */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-[#FAF8F4] border border-[#20252B]/10 px-2.5 py-1 font-bold text-[#20252B] tabular-nums">
              Aktywne kafelki: {activeCount} / {MAX_KNOWLEDGE_TILES}
            </span>
            {pausedCount > 0 && (
              <span className="rounded-lg bg-[#EFEBE3] px-2.5 py-1 font-semibold text-[#4E5866] tabular-nums">
                Wstrzymane: {pausedCount}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium text-[#626C7A]">
            Kliknij kategorię poniżej, aby szybko dodać nowy kafelek:
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {KNOWLEDGE_TILE_CATEGORY_OPTIONS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              disabled={saving || tiles.length >= MAX_KNOWLEDGE_TILES}
              onClick={() => openPresetComposer(cat.id)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-white disabled:opacity-50 cursor-pointer"
            >
              <span className="text-[#A94D0E]">{renderCategoryIcon(cat.id)}</span>
              <span>+ {cat.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Notices & Errors */}
      {localNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-2xl border border-[#1F4E4A]/25 bg-[#DCE8E6]/75 px-4 py-2.5 text-xs font-bold text-[#1F4E4A]"
        >
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            {localNotice}
          </span>
          {mode === "workspace" && onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="shrink-0 rounded-lg bg-[#1F4E4A] px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-[#173D3A] cursor-pointer"
            >
              Otwórz czat
            </button>
          )}
        </div>
      )}

      {localError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800"
        >
          {localError}
        </div>
      )}

      {/* AI Auto-Extractor Card (Paste text OR upload PDF/DOCX/TXT/CSV -> AI creates tiles) */}
      {extractorOpen && (
        <div className="space-y-4 rounded-2xl border-2 border-[#1F4E4A]/35 bg-[#FAF8F4] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1F4E4A] text-[#DCE8E6]">
                <Wand2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h4 className="text-sm font-extrabold text-[#20252B]">
                  Automatyczne wyciąganie kafelków przez AI (PDF, DOCX, TXT, CSV lub wklejony tekst)
                </h4>
                <p className="mt-0.5 text-xs text-[#4E5866]">
                  Wklej cennik, ofertę, maila lub wgraj plik PDF - AI samo podzieli materiał na gotowe,
                  uporządkowane kafelki wiedzy z zachowaniem cen, stawek i dat.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExtractorOpen(false)}
              aria-label="Zamknij panel AI Extractor"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4E5866] hover:bg-[#EFEBE3] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-3">
            <textarea
              rows={5}
              maxLength={45000}
              value={extractorText}
              onChange={(e) => setExtractorText(e.target.value)}
              disabled={extracting}
              placeholder="Wklej tutaj np. swój cennik, ofertę, zasady dostawy (np. 15 zł/km na 26.12.2026), godziny pracy biura, warunki gwarancji lub treść ze strony firmy..."
              aria-label="Tekst do automatycznego wyciągnięcia kafelków wiedzy przez AI"
              className="w-full resize-y rounded-xl border border-[#20252B]/16 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#20252B] placeholder:text-[#7A828E] focus:border-[#1F4E4A] focus:outline-none disabled:opacity-60"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={aiFileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.csv"
                  className="hidden"
                  onChange={(e) => void handleExtractFromFile(e.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  disabled={extracting || uploadingWholeDoc || saving}
                  onClick={() => aiFileInputRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#1F4E4A]/35 bg-white px-3.5 py-2 text-xs font-extrabold text-[#1F4E4A] hover:bg-[#DCE8E6]/50 disabled:opacity-50 cursor-pointer"
                >
                  {extracting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Odczytuję plik i dzielę na kafelki...</span>
                    </>
                  ) : (
                    <>
                      <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Wgraj plik PDF / DOCX / TXT / CSV</span>
                    </>
                  )}
                </button>
                <span className="text-[11px] text-[#626C7A]">
                  Maks. 4 MB (obsługuje też skany PDF i eksporty z Canvy/Worda)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={extracting || uploadingWholeDoc || saving || extractorText.trim().length < 15}
                  onClick={() =>
                    void runAiExtractionRequest({
                      text: extractorText.trim(),
                      extractMode: "whole_document",
                      autoCommit: false,
                    })
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#20252B]/18 bg-white px-3.5 py-2 text-xs font-extrabold text-[#20252B] transition-colors hover:border-[#E98636] disabled:opacity-50 cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                  <span>Dodaj cały tekst bez skracania</span>
                </button>
                <button
                  type="button"
                  disabled={extracting || uploadingWholeDoc || saving || extractorText.trim().length < 15}
                  onClick={() => void handleExtractFromText()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1F4E4A] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#173D3A] disabled:opacity-50 cursor-pointer"
                >
                  {extracting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>AI analizuje i wyciąga kafelki...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-3.5 w-3.5 text-[#F5D6B8]" aria-hidden="true" />
                      <span>Wyciągnij kafelki przez AI</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {extracting && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[#E98636]/35 bg-[#FDF1E5] px-3.5 py-2.5 text-xs font-bold text-[#A94D0E]"
            >
              <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
              <span>
                Trwa odczyt i analiza dokumentu - dla plików PDF ze skanem lub niestandardową
                czcionką może to potrwać do kilkunastu sekund...
              </span>
            </div>
          )}

          {localError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
            >
              {localError}
            </div>
          )}

          {extractorNote && (
            <div className="rounded-xl border border-[#1F4E4A]/25 bg-[#DCE8E6]/65 px-3.5 py-2 text-xs font-bold text-[#1F4E4A]">
              {extractorNote}
            </div>
          )}

          {extractedPreview.length > 0 && (
            <div className="space-y-3 border-t border-[#20252B]/10 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#20252B]">
                  Podgląd wyciągniętych kafelków (
                  {extractedPreview.filter((t) => selectedExtractedIds[t.id]).length} /{" "}
                  {extractedPreview.length} zaznaczonych)
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setExtractedPreview([]);
                      setSelectedExtractedIds({});
                      setExtractorNote(null);
                    }}
                    className="rounded-lg border border-[#20252B]/14 bg-white px-2.5 py-1 text-[11px] font-bold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
                  >
                    Wyczyść
                  </button>
                  <button
                    type="button"
                    disabled={saving || extractedPreview.every((t) => !selectedExtractedIds[t.id])}
                    onClick={() => void handleCommitExtractedTiles()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-1.5 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                    <span>
                      Dodaj wybrane kafelki (
                      {extractedPreview.filter((t) => selectedExtractedIds[t.id]).length})
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {extractedPreview.map((tile) => {
                  const checked = Boolean(selectedExtractedIds[tile.id]);
                  const catLabel =
                    KNOWLEDGE_TILE_CATEGORY_OPTIONS.find((c) => c.id === tile.category)?.label ??
                    "Inne";
                  return (
                    <label
                      key={tile.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                        checked
                          ? "border-[#1F4E4A]/45 bg-white shadow-sm"
                          : "border-[#20252B]/10 bg-[#F4F1EC] opacity-60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedExtractedIds((prev) => ({
                            ...prev,
                            [tile.id]: e.target.checked,
                          }))
                        }
                        className="mt-1 h-4 w-4 shrink-0 rounded accent-[#1F4E4A]"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${CATEGORY_BADGE_STYLE[tile.category]}`}
                          >
                            {catLabel}
                          </span>
                          {tile.validAsOf && (
                            <span className="text-[10px] font-semibold text-[#626C7A]">
                              {tile.validAsOf}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-extrabold text-[#20252B]">{tile.title}</p>
                        <p className="whitespace-pre-wrap text-[11.5px] leading-relaxed text-[#4E5866]">
                          {tile.content}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* New Tile Composer */}
      {composerOpen && (
        <form
          onSubmit={(e) => void handleCreateTile(e)}
          className="space-y-4 rounded-2xl border-2 border-[#E98636]/55 bg-[#FAF8F4] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#20252B] text-[#E98636]">
                {renderCategoryIcon(draftCategory)}
              </span>
              <h3 className="text-sm font-extrabold text-[#20252B]">
                Dodaj nowy kafelek wiedzy dla bota
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              aria-label="Zamknij formularz kafelka"
              className="rounded-lg p-1 text-[#4E5866] hover:bg-white hover:text-[#20252B] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="kb-tile-cat" className="mb-1 block text-xs font-bold text-[#20252B]">
                Kategoria kafelka
              </label>
              <select
                id="kb-tile-cat"
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value as KnowledgeTileCategory)}
                className="h-10 w-full rounded-xl border border-[#20252B]/15 bg-white px-3 text-xs font-semibold text-[#20252B] focus:border-[#E98636] focus:outline-none"
              >
                {KNOWLEDGE_TILE_CATEGORY_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="kb-tile-title" className="mb-1 block text-xs font-bold text-[#20252B]">
                Nazwa kafelka
              </label>
              <input
                id="kb-tile-title"
                type="text"
                maxLength={100}
                required
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder={selectedCatMeta.placeholderTitle}
                className="h-10 w-full rounded-xl border border-[#20252B]/15 bg-white px-3 text-xs font-semibold text-[#20252B] placeholder:text-[#7A828E] focus:border-[#E98636] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="kb-tile-date" className="mb-1 block text-xs font-bold text-[#20252B]">
                Aktualne na dzień
              </label>
              <input
                id="kb-tile-date"
                type="date"
                value={draftValidAsOf}
                onChange={(e) => setDraftValidAsOf(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#20252B]/15 bg-white px-3 text-xs font-semibold text-[#20252B] focus:border-[#E98636] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="kb-tile-content" className="font-bold text-[#20252B]">
                Treść, stawki lub reguły dla bota
              </label>
              <span className="text-[11px] text-[#626C7A] tabular-nums">
                {draftContent.length} / {MAX_KNOWLEDGE_TILE_CONTENT_CHARS}
              </span>
            </div>
            <textarea
              id="kb-tile-content"
              rows={4}
              maxLength={MAX_KNOWLEDGE_TILE_CONTENT_CHARS}
              required
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              placeholder={selectedCatMeta.placeholderContent}
              className="w-full rounded-xl border border-[#20252B]/15 bg-white p-3 text-xs leading-relaxed text-[#20252B] placeholder:text-[#7A828E] focus:border-[#E98636] focus:outline-none"
            />
          </div>

          {teamBots.length > 0 && (
            <div className="rounded-xl border border-[#20252B]/12 bg-white p-3 space-y-2">
              <div className="text-[11px] font-extrabold text-[#20252B]">
                Dla kogo ma obowiazywac ta regula?
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDraftScope("all");
                    setDraftBotIds([]);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    draftScope === "all"
                      ? "border-[#20252B] bg-[#20252B] text-white"
                      : "border-[#20252B]/15 bg-[#FAF8F4] text-[#4E5866] hover:text-[#20252B]"
                  }`}
                >
                  Wszystkie boty (cala firma)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftScope("specific");
                    if (draftBotIds.length === 0) {
                      setDraftBotIds([activeBotId || teamBots[0].id]);
                    }
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    draftScope === "specific"
                      ? "border-[#E98636] bg-[#E98636] text-white"
                      : "border-[#20252B]/15 bg-[#FAF8F4] text-[#4E5866] hover:text-[#20252B]"
                  }`}
                >
                  Tylko wybrane boty
                </button>
              </div>
              {draftScope === "specific" && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {teamBots.map((b) => {
                    const checked = draftBotIds.includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() =>
                          setDraftBotIds((prev) =>
                            prev.includes(b.id)
                              ? prev.filter((id) => id !== b.id)
                              : [...prev, b.id]
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          checked
                            ? "border-[#E98636] bg-[#FDF3E8] text-[#9A4B11]"
                            : "border-[#20252B]/15 bg-white text-[#5B6472]"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                        <span>{b.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="min-h-[38px] rounded-xl border border-[#20252B]/15 bg-white px-4 py-2 text-xs font-bold text-[#4E5866] hover:text-[#20252B] cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#E98636] px-5 py-2 text-xs font-extrabold text-[#20252B] shadow-xs hover:bg-[#DC7524] disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{mode === "workspace" ? "Zapisz kafelek w bocie" : "Dodaj kafelek"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Toolbar (shown once at least 1 tile exists) */}
      {tiles.length > 0 && (
        <div className="space-y-2">
          {teamBots.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setScopeFilter("all")}
                className={`min-h-[30px] rounded-full border px-3 py-0.5 text-[11px] font-bold cursor-pointer ${
                  scopeFilter === "all"
                    ? "border-[#20252B] bg-[#20252B] text-white"
                    : "border-[#20252B]/14 bg-white text-[#4E5866] hover:text-[#20252B]"
                }`}
              >
                Wszystkie reguly ({tiles.length})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter("shared")}
                className={`min-h-[30px] rounded-full border px-3 py-0.5 text-[11px] font-bold cursor-pointer ${
                  scopeFilter === "shared"
                    ? "border-[#15803D] bg-[#15803D] text-white"
                    : "border-[#20252B]/14 bg-white text-[#4E5866] hover:text-[#20252B]"
                }`}
              >
                Wspolne dla calej firmy ({tiles.filter((t) => t.scope !== "specific").length})
              </button>
              {activeBotId && (
                <button
                  type="button"
                  onClick={() => setScopeFilter("active_bot")}
                  className={`min-h-[30px] rounded-full border px-3 py-0.5 text-[11px] font-bold cursor-pointer ${
                    scopeFilter === "active_bot"
                      ? "border-[#E98636] bg-[#E98636] text-white"
                      : "border-[#20252B]/14 bg-white text-[#4E5866] hover:text-[#20252B]"
                  }`}
                >
                  Widoczne dla aktywnego bota ({tiles.filter((t) => isKnowledgeItemVisibleForBot(t, activeBotId)).length})
                </button>
              )}
            </div>
          )}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                categoryFilter === "all"
                  ? "bg-[#20252B] text-white"
                  : "bg-[#FAF8F4] text-[#4E5866] hover:bg-[#EFEBE3]"
              }`}
            >
              Wszystkie ({tiles.length})
            </button>
            {KNOWLEDGE_TILE_CATEGORY_OPTIONS.filter((cat) =>
              tiles.some((t) => t.category === cat.id)
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                  categoryFilter === cat.id
                    ? "bg-[#20252B] text-white"
                    : "bg-[#FAF8F4] text-[#4E5866] hover:bg-[#EFEBE3]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#626C7A]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Szukaj w kafelkach..."
              aria-label="Szukaj w kafelkach bazy wiedzy"
              className="h-9 w-full rounded-xl border border-[#20252B]/14 bg-[#FAF8F4] pl-8.5 pr-3 text-xs text-[#20252B] placeholder:text-[#7A828E] focus:border-[#E98636] focus:bg-white focus:outline-none"
            />
          </div>
          </div>
        </div>
      )}

      {/* Tiles Grid or Friendly Empty State */}
      {tiles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#20252B]/18 bg-[#FAF8F4]/70 px-6 py-9 text-center">
          <p className="text-sm font-extrabold text-[#20252B]">
            Twoja baza wiedzy bota jest gotowa na pierwszy kafelek
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#4E5866]">
            Utwórz np. kafelek <strong>„Dostawa”</strong> (np. koszt dostawy 15 zł/km na 25 grudnia
            2026), <strong>„Cennik”</strong>, <strong>„Biuro”</strong> albo{" "}
            <strong>„Produkcja”</strong>. W każdej chwili wrócisz tu i dopiszesz aktualizację z nową
            datą - bot od razu odpowie zgodnie z najnowszą wersją.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setComposerOpen(false);
                setExtractorOpen(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1F4E4A] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#173D3A] disabled:opacity-50 cursor-pointer"
            >
              <Wand2 className="h-3.5 w-3.5 text-[#F5D6B8]" aria-hidden="true" />
              <span>Wklej tekst lub PDF (AI wyciągnie kafelki)</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleApplyStarterPack()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
              <span>Szybki start branżowy ({starterPackLabel})</span>
            </button>
            <button
              type="button"
              onClick={() => openPresetComposer("dostawa")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#E98636] px-4 py-2 text-xs font-extrabold text-[#20252B] hover:bg-[#DC7524] cursor-pointer"
            >
              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dodaj kafelek „Dostawa”</span>
            </button>
            <button
              type="button"
              onClick={() => openPresetComposer("cennik")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#20252B]/15 bg-white px-4 py-2 text-xs font-bold text-[#20252B] hover:border-[#E98636] cursor-pointer"
            >
              <Tag className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
              <span>Dodaj kafelek „Cennik”</span>
            </button>
          </div>
        </div>
      ) : filteredTiles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#20252B]/15 bg-[#FAF8F4] p-6 text-center text-xs text-[#4E5866]">
          Brak kafelków pasujących do filtra.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredTiles.map((tile) => {
            const catLabel =
              KNOWLEDGE_TILE_CATEGORY_OPTIONS.find((c) => c.id === tile.category)?.label ?? "Inne";
            const isEditing = editingId === tile.id;
            const isQuickUpdating = quickUpdateId === tile.id;
            const isActive = tile.active !== false;

            return (
              <article
                key={tile.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                  isActive
                    ? "border-[#20252B]/12 bg-[#FAF8F4]/70 hover:border-[#E98636]/70 hover:bg-white"
                    : "border-dashed border-[#20252B]/18 bg-[#F4F1EC] opacity-75"
                }`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        maxLength={100}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        aria-label="Edytuj nazwę kafelka"
                        className="h-9 rounded-xl border border-[#20252B]/15 bg-white px-3 text-xs font-bold text-[#20252B] focus:border-[#E98636] focus:outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as KnowledgeTileCategory)}
                          aria-label="Edytuj kategorię kafelka"
                          className="h-9 rounded-xl border border-[#20252B]/15 bg-white px-2 text-xs font-semibold text-[#20252B]"
                        >
                          {KNOWLEDGE_TILE_CATEGORY_OPTIONS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={editValidAsOf}
                          onChange={(e) => setEditValidAsOf(e.target.value)}
                          aria-label="Aktualne na dzień"
                          className="h-9 rounded-xl border border-[#20252B]/15 bg-white px-2 text-xs font-semibold text-[#20252B]"
                        />
                      </div>
                    </div>
                    <textarea
                      rows={5}
                      maxLength={MAX_KNOWLEDGE_TILE_CONTENT_CHARS}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full rounded-xl border border-[#20252B]/15 bg-white p-3 text-xs leading-relaxed text-[#20252B] focus:border-[#E98636] focus:outline-none"
                    />
                    {teamBots.length > 0 && (
                      <div className="rounded-xl border border-[#20252B]/10 bg-[#FAF8F4] p-2.5 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditScope("all");
                              setEditBotIds([]);
                            }}
                            className={`rounded-lg border px-2 py-0.5 text-[10.5px] font-bold cursor-pointer ${
                              editScope === "all"
                                ? "border-[#20252B] bg-[#20252B] text-white"
                                : "border-[#20252B]/15 bg-white text-[#4E5866]"
                            }`}
                          >
                            Wszystkie boty (cala firma)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditScope("specific");
                              if (editBotIds.length === 0) {
                                setEditBotIds([activeBotId || teamBots[0].id]);
                              }
                            }}
                            className={`rounded-lg border px-2 py-0.5 text-[10.5px] font-bold cursor-pointer ${
                              editScope === "specific"
                                ? "border-[#E98636] bg-[#E98636] text-white"
                                : "border-[#20252B]/15 bg-white text-[#4E5866]"
                            }`}
                          >
                            Wybrane boty
                          </button>
                        </div>
                        {editScope === "specific" && (
                          <div className="flex flex-wrap items-center gap-1">
                            {teamBots.map((b) => {
                              const checked = editBotIds.includes(b.id);
                              return (
                                <button
                                  key={b.id}
                                  type="button"
                                  onClick={() =>
                                    setEditBotIds((prev) =>
                                      prev.includes(b.id)
                                        ? prev.filter((id) => id !== b.id)
                                        : [...prev, b.id]
                                    )
                                  }
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold cursor-pointer ${
                                    checked
                                      ? "border-[#E98636] bg-[#FDF3E8] text-[#9A4B11]"
                                      : "border-[#20252B]/15 bg-white text-[#5B6472]"
                                  }`}
                                >
                                  {checked && <Check className="h-2.5 w-2.5" />}
                                  <span>{b.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-[#20252B]/15 bg-white px-3 py-1.5 text-xs font-bold text-[#4E5866] cursor-pointer"
                      >
                        Anuluj
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveEdit(tile.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#20252B] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#313840] disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5 text-[#E98636]" aria-hidden="true" />
                        <span>Zapisz zmiany</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${CATEGORY_BADGE_STYLE[tile.category]}`}
                          >
                            {renderCategoryIcon(tile.category)}
                            <span>{catLabel}</span>
                          </span>
                          {tile.validAsOf && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/10 bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#4E5866] tabular-nums">
                              <Calendar className="h-3 w-3 text-[#A94D0E]" aria-hidden="true" />
                              <span>Aktualne: {tile.validAsOf}</span>
                            </span>
                          )}
                          {teamBots.length > 0 && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10.5px] font-bold ${
                                tile.scope === "specific" && (tile.assignedBotIds?.length ?? 0) > 0
                                  ? "border-[#E98636]/40 bg-[#FDF3E8] text-[#9A4B11]"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
                              }`}
                            >
                              {tile.scope === "specific" && (tile.assignedBotIds?.length ?? 0) > 0
                                ? `Tylko: ${tile.assignedBotIds!
                                    .map((id) => teamBots.find((b) => b.id === id)?.name || id)
                                    .join(", ")}`
                                : "Cala firma (wszystkie boty)"}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleToggleActive(tile)}
                          title={isActive ? "Wstrzymaj kafelek" : "Aktywuj kafelek"}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                            isActive
                              ? "text-[#1F4E4A] hover:bg-[#DCE8E6]/60"
                              : "text-[#626C7A] hover:bg-white"
                          }`}
                        >
                          {isActive ? (
                            <>
                              <ToggleRight className="h-4 w-4" aria-hidden="true" />
                              <span>Aktywny</span>
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="h-4 w-4" aria-hidden="true" />
                              <span>Wstrzymany</span>
                            </>
                          )}
                        </button>
                      </div>

                      <h3 className="mt-2.5 text-sm font-extrabold text-[#20252B]">{tile.title}</h3>
                      <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[#4E5866]">
                        {tile.content}
                      </p>

                      {/* Quick Dated Update Inline Strip */}
                      {isQuickUpdating && (
                        <div className="mt-3 space-y-2 rounded-xl border border-[#E98636]/45 bg-white p-3">
                          <div className="text-[11px] font-extrabold text-[#A94D0E]">
                            Dopisz aktualizację z datą (trafi na górę kafelka i do pamięci bota)
                          </div>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              type="date"
                              value={quickUpdateDate}
                              onChange={(e) => setQuickUpdateDate(e.target.value)}
                              aria-label="Data aktualizacji"
                              className="h-9 rounded-lg border border-[#20252B]/15 bg-[#FAF8F4] px-2.5 text-xs font-semibold text-[#20252B]"
                            />
                            <input
                              type="text"
                              maxLength={350}
                              value={quickUpdateText}
                              onChange={(e) => setQuickUpdateText(e.target.value)}
                              placeholder="Np. Koszt dostawy za km: 15 zł"
                              className="h-9 flex-1 rounded-lg border border-[#20252B]/15 bg-[#FAF8F4] px-3 text-xs text-[#20252B] focus:border-[#E98636] focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setQuickUpdateId(null);
                                setQuickUpdateText("");
                              }}
                              className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-[#4E5866] hover:bg-[#FAF8F4] cursor-pointer"
                            >
                              Anuluj
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleApplyQuickUpdate(tile)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#E98636] px-3 py-1 text-[11px] font-extrabold text-[#20252B] hover:bg-[#DC7524] disabled:opacity-50 cursor-pointer"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Zapisz aktualizację</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 1-Click Priority Scoring Bar (P1 Critical / P2 Standard / P3 Extra) */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#20252B]/10 bg-white/85 px-2.5 py-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5B6472] mr-1">
                        Punktacja:
                      </span>
                      {(
                        [
                          { val: 3 as const, label: "P1 Krytyczne (3 pkt)", activeCls: "bg-[#9A2C22] text-white" },
                          { val: 2 as const, label: "P2 Standard (2 pkt)", activeCls: "bg-[#20252B] text-white" },
                          { val: 1 as const, label: "P3 Pomocnicze (1 pkt)", activeCls: "bg-[#64748B] text-white" },
                        ]
                      ).map((opt) => {
                        const currentPrio = tile.priority ?? 2;
                        const activeP = currentPrio === opt.val;
                        return (
                          <button
                            key={`prio-${tile.id}-${opt.val}`}
                            type="button"
                            disabled={saving}
                            onClick={() => {
                              const next = tiles.map((t) =>
                                t.id === tile.id
                                  ? { ...t, priority: opt.val, updatedAt: new Date().toISOString() }
                                  : t
                              );
                              void commitTiles(
                                next,
                                `Ustawiono priorytet „${opt.label}” dla kafelka „${tile.title}”.`
                              );
                            }}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                              activeP
                                ? opt.activeCls
                                : "border border-[#20252B]/14 bg-[#FAF8F4] text-[#4E5866] hover:text-[#20252B]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* 1-Click Make/n8n-Style Bot Connection Bar */}
                    {teamBots.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#20252B]/10 bg-white/85 px-2.5 py-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5B6472] mr-1">
                          Podpięte do:
                        </span>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            const next = tiles.map((t) =>
                              t.id === tile.id
                                ? { ...t, scope: "all" as const, assignedBotIds: undefined, updatedAt: new Date().toISOString() }
                                : t
                            );
                            void commitTiles(next, `Podpięto kafelek „${tile.title}” do wszystkich botów firmy.`);
                          }}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                            tile.scope !== "specific"
                              ? "bg-[#15803D] text-white"
                              : "border border-[#20252B]/14 bg-[#FAF8F4] text-[#4E5866] hover:text-[#20252B]"
                          }`}
                        >
                          Wszystkie boty
                        </button>
                        {teamBots.map((b) => {
                          const isDirectlyAssigned =
                            tile.scope === "specific" && (tile.assignedBotIds ?? []).includes(b.id);
                          return (
                            <button
                              key={`route-${tile.id}-${b.id}`}
                              type="button"
                              disabled={saving}
                              onClick={() => {
                                const currentIds =
                                  tile.scope === "specific" ? (tile.assignedBotIds ?? []) : [];
                                const nextIds = currentIds.includes(b.id)
                                  ? currentIds.filter((id) => id !== b.id)
                                  : [...currentIds, b.id];
                                const nextScope: KnowledgeRuleScope =
                                  nextIds.length > 0 ? "specific" : "all";
                                const next = tiles.map((t) =>
                                  t.id === tile.id
                                    ? {
                                        ...t,
                                        scope: nextScope,
                                        assignedBotIds: nextScope === "specific" ? nextIds : undefined,
                                        updatedAt: new Date().toISOString(),
                                      }
                                    : t
                                );
                                void commitTiles(
                                  next,
                                  nextScope === "specific"
                                    ? `Zaktualizowano przypisanie kafelka „${tile.title}”.`
                                    : `Kafelek „${tile.title}” udostępniono wszystkim botom.`
                                );
                              }}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                                isDirectlyAssigned
                                  ? "bg-[#E98636] text-white"
                                  : "border border-[#20252B]/14 bg-white text-[#4E5866] hover:border-[#E98636]/60 hover:text-[#20252B]"
                              }`}
                            >
                              {b.name}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#20252B]/8 pt-3">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          setEditingId(null);
                          setQuickUpdateId(isQuickUpdating ? null : tile.id);
                          setQuickUpdateDate(getTodayIso());
                          setQuickUpdateText("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E98636]/45 bg-[#FDF1E5] px-2.5 py-1 text-[11px] font-extrabold text-[#A94D0E] hover:bg-[#FCE6CE] disabled:opacity-50 cursor-pointer"
                      >
                        <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Aktualizacja z datą</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => startEditing(tile)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#20252B]/14 bg-white px-2.5 py-1 text-[11px] font-bold text-[#20252B] hover:border-[#E98636] disabled:opacity-50 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                          <span>Edytuj</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleDeleteTile(tile)}
                          aria-label={`Usuń kafelek ${tile.title}`}
                          className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white p-1.5 text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
