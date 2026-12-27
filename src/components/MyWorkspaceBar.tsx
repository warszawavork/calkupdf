"use client";

import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Calculator,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  List,
  Lock,
  Monitor,
  Palette,
  PenTool,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  StickyNote,
  Table2,
  Trash2,
  Truck,
  Upload,
  X,
} from "lucide-react";
import { CALC_HISTORY_EVENT, loadCalcHistory } from "@/lib/calcHistory";
import {
  createWorkspaceFolder,
  createWorkspaceNote,
  CustomWorkspaceTile,
  DEFAULT_WORKSPACE_CONFIG,
  deleteTrashedItemPermanently,
  deleteWorkspaceNote,
  emptyWorkspaceTrash,
  isExternalHref,
  moveFolderToTrash,
  moveItemToFolder,
  parseWorkspaceConfig,
  pushItemToTrash,
  renameWorkspaceItem,
  restoreTrashedItemFromConfig,
  sanitizeWorkspaceHref,
  togglePinnedTool,
  TrashedWorkspaceItem,
  updateWorkspaceNote,
  WORKSPACE_CATALOG,
  WORKSPACE_CONFIG_KEY,
  WorkspaceAccent,
  WorkspaceConfig,
  WorkspaceFolder,
  WorkspaceIconKey,
  WorkspaceNote,
} from "@/lib/workspaceConfig";
import {
  loadWorkspaceShortcuts,
  removeWorkspaceShortcutFromStorage,
  restoreShortcutStorageBackup,
  ShortcutSourceKind,
  snapshotShortcutStorageBackup,
  WorkspaceShortcut,
} from "@/lib/workspaceShortcuts";
import {
  applyCalcupdfBackupEntriesAtomic,
  BackupValidationResult,
  buildBackupPayloadWithIntegrity,
  collectAllCalcupdfLocalStorage,
  MAX_BACKUP_BYTES,
  parseAndValidateBackupPayload,
  verifyBackupSha256IfPresent,
} from "@/lib/workspaceBackup";
import {
  exportContractorsCsv,
  importContractorsCsv,
  loadContractors,
  saveContractors,
} from "@/lib/contractors";
import { hydrateFromIdbIfMissing } from "@/lib/idbMirror";
import {
  DRAFT_ONLY_STORAGE_KEYS,
  formatBytesLabel,
  humanizeStorageKey,
  measureBrowserLocalStorage,
  StorageUsageReport,
} from "@/lib/localStorageHealth";
import {
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";
import { STORAGE_KEY_INVOICE_HISTORY } from "@/types/invoice";
import { DesktopFileIcon } from "@/components/DesktopFileIcon";
import { RecentCalcHistoryStrip } from "@/components/RecentCalcHistoryStrip";
import {
  buildSalesRegisterCsv,
  computeDeskFinancialSummary,
  DEFAULT_DESK_META,
  DESK_STATUS_OPTIONS,
  DeskDocStatus,
  DeskMetaState,
  DeskSortMode,
  duplicateDeskDocumentInStorage,
  getDeskStatusMeta,
  loadDeskMeta,
  markBackupExported,
  saveDeskMeta,
  setDeskBulkStatus,
  setDeskItemStatus,
  sortDeskEntries,
  toggleDeskItemPin,
} from "@/lib/workspaceDesk";
import { notifyLocalCloudChange } from "@/lib/cloudSync";
import dynamic from "next/dynamic";
import { Lang } from "@/lib/i18n";

const EncryptedBackupModal = dynamic(
  () => import("@/components/EncryptedBackupModal").then((m) => m.EncryptedBackupModal),
  { ssr: false }
);

interface MyWorkspaceBarProps {
  lang: Lang;
}

type DeskFilter = "all" | "template" | "document" | "calc" | "custom";
type DeskView = "desktop" | "folder" | "trash";

const FOLDER_COLORS: Array<{ id: WorkspaceAccent; dot: string; labelPl: string; labelEn: string }> = [
  { id: "amber", dot: "bg-amber-500", labelPl: "Złoty", labelEn: "Gold" },
  { id: "blue", dot: "bg-blue-500", labelPl: "Niebieski", labelEn: "Blue" },
  { id: "emerald", dot: "bg-emerald-500", labelPl: "Zielony", labelEn: "Green" },
  { id: "orange", dot: "bg-orange-500", labelPl: "Miedź", labelEn: "Copper" },
  { id: "slate", dot: "bg-slate-700", labelPl: "Grafit", labelEn: "Slate" },
];

const CUSTOM_ICONS: WorkspaceIconKey[] = [
  "link",
  "star",
  "briefcase",
  "offer",
  "invoice",
  "car",
  "tiles",
  "house",
];

function badgeForShortcut(sourceKind: ShortcutSourceKind): string {
  switch (sourceKind) {
    case "saved-style":
    case "active-style":
      return "STYL";
    case "invoice":
    case "invoice-draft":
      return "VAT";
    case "protocol-draft":
      return "PROT";
    case "pl-doc":
      return "DOC";
    case "cmr":
      return "CMR";
    case "car":
      return "AUTO";
    case "configurator":
      return "KONF";
    case "fuel":
    case "house":
    case "calc-report":
      return "KALK";
    case "offer":
    case "offer-draft":
    default:
      return "OFERTA";
  }
}

function badgeForIconKey(icon: WorkspaceIconKey): string {
  switch (icon) {
    case "invoice":
      return "VAT";
    case "cmr":
    case "transport":
      return "CMR";
    case "car":
      return "AUTO";
    case "protocol":
      return "PROT";
    case "tiles":
    case "margin":
    case "paint":
    case "floor":
    case "fuel":
    case "house":
    case "salary":
    case "freelance":
      return "KALK";
    case "offer":
      return "OFERTA";
    default:
      return "LINK";
  }
}

function readStoredConfig(): WorkspaceConfig {
  if (typeof window === "undefined") return DEFAULT_WORKSPACE_CONFIG;
  try {
    const raw = localStorage.getItem(WORKSPACE_CONFIG_KEY);
    if (!raw) return DEFAULT_WORKSPACE_CONFIG;
    return parseWorkspaceConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_WORKSPACE_CONFIG;
  }
}

function saveStoredConfig(next: WorkspaceConfig) {
  try {
    localStorage.setItem(WORKSPACE_CONFIG_KEY, JSON.stringify(next));
    notifyLocalCloudChange();
  } catch {
    /* ignore storage quota errors */
  }
}

interface ResolvedDesktopEntry {
  id: string;
  kind: "shortcut" | "custom" | "pinned";
  title: string;
  subtitle: string;
  href: string;
  external: boolean;
  category: ShortcutCategoryWithCustom;
  badgeText: string;
  accentColor?: string;
  folderId: string | null;
  shortcut?: WorkspaceShortcut;
  customTile?: CustomWorkspaceTile;
  pinnedTool?: (typeof WORKSPACE_CATALOG)[number];
}

type ShortcutCategoryWithCustom = "template" | "document" | "calc" | "custom";

export function MyWorkspaceBar({ lang }: MyWorkspaceBarProps) {
  const pl = lang === "pl";
  const [config, setConfig] = useState<WorkspaceConfig>(DEFAULT_WORKSPACE_CONFIG);
  const [shortcuts, setShortcuts] = useState<WorkspaceShortcut[]>([]);
  const [activeFilter, setActiveFilter] = useState<DeskFilter>("all");
  const [activeView, setActiveView] = useState<DeskView>("desktop");
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [sortMode, setSortMode] = useState<DeskSortMode>("newest");
  const [statusFilter, setStatusFilter] = useState<DeskDocStatus | "all">("all");
  const [deskMeta, setDeskMeta] = useState<DeskMetaState>(DEFAULT_DESK_META);
  const [quickLookEntryId, setQuickLookEntryId] = useState<string | null>(null);
  const [clientNowMs, setClientNowMs] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [encryptedModalOpen, setEncryptedModalOpen] = useState(false);
  const [storageSnapshot, setStorageSnapshot] = useState<Record<string, string | null>>({});
  const [calcHistoryCount, setCalcHistoryCount] = useState(0);
  const [lastCalcAt, setLastCalcAt] = useState<number | null>(null);

  useEffect(() => {
    const syncCalc = () => {
      const items = loadCalcHistory();
      setCalcHistoryCount(items.length);
      setLastCalcAt(items[0]?.createdAt ?? null);
    };
    syncCalc();
    window.addEventListener(CALC_HISTORY_EVENT, syncCalc);
    window.addEventListener("storage", syncCalc);
    return () => {
      window.removeEventListener(CALC_HISTORY_EVENT, syncCalc);
      window.removeEventListener("storage", syncCalc);
    };
  }, []);

  const [showNewFolderBar, setShowNewFolderBar] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderColor, setNewFolderColor] = useState<WorkspaceAccent>("amber");

  const [isEditing, setIsEditing] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"view" | "backup" | "advanced">("view");
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [largeIcons, setLargeIcons] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [stagedPlainRestore, setStagedPlainRestore] =
    useState<BackupValidationResult | null>(null);
  const [plainRestoreMode, setPlainRestoreMode] = useState<"merge" | "replace">("merge");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (localStorage.getItem("calcupdf_desk_large_icons_v1") === "1") {
          setLargeIcons(true);
        }
      } catch {
        // ignore
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const toggleLargeIcons = () => {
    setLargeIcons((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("calcupdf_desk_large_icons_v1", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };
  const [lastTrashedId, setLastTrashedId] = useState<string | null>(null);

  const [newLabel, setNewLabel] = useState("");
  const [newSub, setNewSub] = useState("");
  const [newHref, setNewHref] = useState("");
  const [newIcon, setNewIcon] = useState<WorkspaceIconKey>("link");
  const [newAccent, setNewAccent] = useState<WorkspaceAccent>("amber");
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const flash = useCallback((msg: string, undoTrashId?: string) => {
    setFeedback(msg);
    setLastTrashedId(undoTrashId ?? null);
    window.setTimeout(() => {
      setFeedback((curr) => (curr === msg ? null : curr));
      setLastTrashedId((curr) => (curr === undoTrashId ? null : curr));
    }, 4500);
  }, []);

  const [storageReport, setStorageReport] = useState<StorageUsageReport | null>(null);

  const refreshStorageReport = useCallback((measureAll = false) => {
    if (measureAll) {
      setStorageReport(measureBrowserLocalStorage());
    }
    if (typeof window !== "undefined") {
      setStorageSnapshot({
        calcupdf_invoice_history_v1: localStorage.getItem(STORAGE_KEY_INVOICE_HISTORY),
        calcupdf_offer_history_v1: localStorage.getItem(STORAGE_KEY_HISTORY),
      });
    }
  }, []);

  useEffect(() => {
    const onCloudDeskSync = () => {
      setConfig(readStoredConfig());
      setShortcuts(loadWorkspaceShortcuts(lang));
      setDeskMeta(loadDeskMeta());
      refreshStorageReport(false);
    };
    window.addEventListener("calcupdf-workspace-sync", onCloudDeskSync);
    return () => window.removeEventListener("calcupdf-workspace-sync", onCloudDeskSync);
  }, [lang, refreshStorageReport]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
        setIsTouchDevice(window.matchMedia("(pointer: coarse)").matches);
      }
      setConfig(readStoredConfig());
      setShortcuts(loadWorkspaceShortcuts(lang));
      setDeskMeta(loadDeskMeta());
      setClientNowMs(Date.now());
      refreshStorageReport(false);
      void (async () => {
        const [h, ih, st] = await Promise.all([
          hydrateFromIdbIfMissing(STORAGE_KEY_HISTORY),
          hydrateFromIdbIfMissing(STORAGE_KEY_INVOICE_HISTORY),
          hydrateFromIdbIfMissing(STORAGE_KEY_STYLES_LIST),
        ]);
        if (!active) return;
        if (h || ih || st) {
          setShortcuts(loadWorkspaceShortcuts(lang));
          refreshStorageReport(false);
        }
      })();
    });
    return () => {
      active = false;
    };
  }, [lang, refreshStorageReport]);

  useEffect(() => {
    if (!isEditing) return;
    let active = true;
    queueMicrotask(() => {
      if (active) refreshStorageReport(true);
    });
    return () => {
      active = false;
    };
  }, [isEditing, shortcuts.length, refreshStorageReport]);

  const handleClearDraftKeys = () => {
    if (typeof window === "undefined") return;
    let removed = 0;
    for (const k of DRAFT_ONLY_STORAGE_KEYS) {
      try {
        if (localStorage.getItem(k) !== null) {
          localStorage.removeItem(k);
          removed++;
        }
      } catch {
        /* ignore */
      }
    }
    setShortcuts(loadWorkspaceShortcuts(lang));
    refreshStorageReport();
    flash(
      removed > 0
        ? pl
          ? `Wyczyszczono ${removed} tymczasowych szkiców (zapisane dokumenty bezpieczne)`
          : `Cleared ${removed} temporary drafts (saved docs intact)`
        : pl
          ? "Brak tymczasowych szkiców do usunięcia"
          : "No temporary drafts to clear"
    );
  };

  useEffect(() => {
    if (showNewFolderBar) {
      folderInputRef.current?.focus();
    }
  }, [showNewFolderBar]);

  const updateConfig = useCallback(
    (updater: (prev: WorkspaceConfig) => WorkspaceConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        saveStoredConfig(next);
        return next;
      });
    },
    []
  );

  const pinnedTools = useMemo(
    () =>
      config.pinnedToolIds
        .map((id) => WORKSPACE_CATALOG.find((item) => item.id === id))
        .filter((item): item is (typeof WORKSPACE_CATALOG)[number] => Boolean(item)),
    [config.pinnedToolIds]
  );

  // Filter out style presets from the main desktop grid - styles & advisor profiles
  // are managed cleanly inside "Twoje konto" and "/ustawienia-firmy".
  const visibleShortcuts = useMemo(
    () =>
      config.showSavedShortcuts
        ? shortcuts.filter(
            (s) => s.sourceKind !== "saved-style" && s.sourceKind !== "active-style"
          )
        : [],
    [config.showSavedShortcuts, shortcuts]
  );

  // Unified Desktop Entry List (Documents + Saved Templates + Calculators + Custom + Pinned)
  const allEntries: ResolvedDesktopEntry[] = useMemo(() => {
    const entries: ResolvedDesktopEntry[] = [];

    for (const s of visibleShortcuts) {
      entries.push({
        id: s.id,
        kind: "shortcut",
        title: config.customNames[s.id] || s.label,
        subtitle: s.meta,
        href: s.href,
        external: false,
        category: s.category,
        badgeText: badgeForShortcut(s.sourceKind),
        accentColor: s.accentColor,
        folderId: config.itemFolders[s.id] ?? null,
        shortcut: s,
      });
    }

    for (const tile of config.customTiles) {
      entries.push({
        id: tile.id,
        kind: "custom",
        title: config.customNames[tile.id] || tile.label,
        subtitle: tile.sub || (isExternalHref(tile.href) ? "WWW" : "CalcuPDF"),
        href: tile.href,
        external: isExternalHref(tile.href),
        category: "custom",
        badgeText: badgeForIconKey(tile.icon),
        folderId: config.itemFolders[tile.id] ?? null,
        customTile: tile,
      });
    }

    for (const tool of pinnedTools) {
      const id = `pinned-${tool.id}`;
      entries.push({
        id,
        kind: "pinned",
        title: config.customNames[id] || (pl ? tool.labelPl : tool.labelEn),
        subtitle: pl ? tool.subPl : tool.subEn,
        href: tool.href,
        external: false,
        category: tool.category === "doc" ? "document" : "calc",
        badgeText: badgeForIconKey(tool.icon),
        folderId: config.itemFolders[id] ?? null,
        pinnedTool: tool,
      });
    }

    return entries;
  }, [config.customNames, config.customTiles, config.itemFolders, pinnedTools, pl, visibleShortcuts]);

  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of allEntries) {
      if (entry.folderId) {
        counts[entry.folderId] = (counts[entry.folderId] || 0) + 1;
      }
    }
    return counts;
  }, [allEntries]);

  const activeFolder: WorkspaceFolder | null = useMemo(
    () => config.folders.find((f) => f.id === activeFolderId) ?? null,
    [activeFolderId, config.folders]
  );

  const pinnedIdSet = useMemo(
    () => new Set(deskMeta.pinnedIds ?? []),
    [deskMeta.pinnedIds]
  );

  // Filter & sort visible entries by location, category, status, & deferred search query
  const filteredEntries = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    const list = allEntries
      .map((entry, idx) => ({
        ...entry,
        orderIndex: idx,
        pinned: pinnedIdSet.has(entry.id),
      }))
      .filter((entry) => {
        if (!q && activeFilter === "all" && statusFilter === "all") {
          if (activeView === "folder" && activeFolder) {
            if (entry.folderId !== activeFolder.id) return false;
          } else if (activeView === "desktop") {
            if (entry.folderId !== null) return false;
          }
        } else if (activeView === "folder" && activeFolder) {
          if (entry.folderId !== activeFolder.id) return false;
        }

        if (activeFilter !== "all" && entry.category !== activeFilter) return false;
        if (statusFilter !== "all") {
          const entryStatus = deskMeta.statuses[entry.id] ?? "none";
          if (entryStatus !== statusFilter) return false;
        }
        if (q && !`${entry.title} ${entry.subtitle}`.toLowerCase().includes(q)) return false;
        return true;
      });
    return sortDeskEntries(list, sortMode, lang);
  }, [activeFilter, activeFolder, activeView, allEntries, deferredSearchQuery, deskMeta.statuses, lang, pinnedIdSet, sortMode, statusFilter]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const handleSetItemStatus = useCallback(
    (itemId: string, status: DeskDocStatus) => {
      setDeskMeta((prev) => {
        const next = setDeskItemStatus(prev, itemId, status);
        saveDeskMeta(next);
        notifyLocalCloudChange();
        return next;
      });
      const meta = getDeskStatusMeta(status);
      flash(
        pl
          ? `Ustawiono status: ${meta.labelPl}`
          : `Status updated: ${meta.labelEn}`
      );
    },
    [flash, pl]
  );

  const handleTogglePin = useCallback(
    (itemId: string) => {
      setDeskMeta((prev) => {
        const next = toggleDeskItemPin(prev, itemId);
        saveDeskMeta(next);
        notifyLocalCloudChange();
        return next;
      });
    },
    []
  );

  const handleToggleSelect = useCallback((itemId: string) => {
    setSelectedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  }, []);

  const handleDuplicateEntry = useCallback(
    (entry: ResolvedDesktopEntry) => {
      if (!entry.shortcut?.rawId) return;
      const res = duplicateDeskDocumentInStorage(entry.shortcut.sourceKind, entry.shortcut.rawId);
      if (!res) {
        flash(pl ? "Nie można powielić tego typu elementu" : "Cannot duplicate this item");
        return;
      }
      setShortcuts(loadWorkspaceShortcuts(lang));
      refreshStorageReport();
      flash(
        pl
          ? `Utworzono kopię ${res.newDocNumber} na dzisiejszą datę`
          : `Created copy ${res.newDocNumber} for today`
      );
    },
    [flash, lang, pl, refreshStorageReport]
  );

  const handleBulkStatus = useCallback(
    (status: DeskDocStatus) => {
      if (selectedIds.length === 0) return;
      setDeskMeta((prev) => {
        const next = setDeskBulkStatus(prev, selectedIds, status);
        saveDeskMeta(next);
        return next;
      });
      const meta = getDeskStatusMeta(status);
      flash(
        pl
          ? `Zmieniono status dla ${selectedIds.length} dokumentów → ${meta.labelPl}`
          : `Updated ${selectedIds.length} items → ${meta.labelEn}`
      );
      setSelectedIds([]);
    },
    [flash, pl, selectedIds]
  );

  const handleBulkMoveToFolder = useCallback(
    (folderId: string | null) => {
      if (selectedIds.length === 0) return;
      updateConfig((prev) => {
        let next = prev;
        for (const id of selectedIds) {
          next = moveItemToFolder(next, id, folderId);
        }
        return next;
      });
      flash(
        pl
          ? `Przeniesiono ${selectedIds.length} dokumentów`
          : `Moved ${selectedIds.length} items`
      );
      setSelectedIds([]);
    },
    [flash, pl, selectedIds, updateConfig]
  );

  const handleExportSalesCsv = useCallback(
    (onlySelected = false) => {
      const filterSet = onlySelected && selectedIds.length > 0 ? new Set(selectedIds) : undefined;
      const csv = buildSalesRegisterCsv(storageSnapshot, deskMeta.statuses, filterSet);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `calcupdf-rejestr-sprzedazy-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      flash(
        pl
          ? "Pobrano rejestr sprzedaży CSV dla księgowej"
          : "Downloaded Sales Register CSV"
      );
    },
    [deskMeta.statuses, flash, pl, selectedIds, storageSnapshot]
  );

  const monthPrefix = useMemo(
    () => (clientNowMs ? new Date(clientNowMs).toISOString().slice(0, 7) : ""),
    [clientNowMs]
  );

  const financeSummary = useMemo(
    () =>
      monthPrefix
        ? computeDeskFinancialSummary(storageSnapshot, deskMeta.statuses, monthPrefix)
        : null,
    [deskMeta.statuses, monthPrefix, storageSnapshot]
  );

  const isTableView = deskMeta.viewMode === "table";

  const quickLookEntry = useMemo(
    () => allEntries.find((e) => e.id === quickLookEntryId) ?? null,
    [allEntries, quickLookEntryId]
  );

  const visibleFolders = useMemo(() => {
    if (activeView === "trash" || activeFilter !== "all") return [];
    const q = deferredSearchQuery.trim().toLowerCase();
    const targetParent = activeView === "folder" ? activeFolderId : null;
    return config.folders.filter((f) => {
      const fParent = f.parentId ?? null;
      if (fParent !== targetParent) return false;
      return !q || f.name.toLowerCase().includes(q);
    });
  }, [activeFilter, activeFolderId, activeView, config.folders, deferredSearchQuery]);

  const folderBreadcrumbs = useMemo(() => {
    if (activeView !== "folder" || !activeFolderId) return [] as WorkspaceFolder[];
    const chain: WorkspaceFolder[] = [];
    const seen = new Set<string>();
    let curr = config.folders.find((f) => f.id === activeFolderId) ?? null;
    while (curr && !seen.has(curr.id)) {
      seen.add(curr.id);
      chain.unshift(curr);
      curr = curr.parentId
        ? config.folders.find((f) => f.id === curr!.parentId) ?? null
        : null;
    }
    return chain;
  }, [activeFolderId, activeView, config.folders]);

  const visibleNotes = useMemo(() => {
    if (activeView === "trash") return [] as WorkspaceNote[];
    const q = deferredSearchQuery.trim().toLowerCase();
    const targetFolder = activeView === "folder" ? activeFolderId : null;
    return (config.notes || []).filter((n) => {
      if ((n.folderId ?? null) !== targetFolder) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
      );
    });
  }, [activeFolderId, activeView, config.notes, deferredSearchQuery]);

  const activeNote = useMemo(
    () => (config.notes || []).find((n) => n.id === activeNoteId) ?? null,
    [activeNoteId, config.notes]
  );

  const totalCollected = allEntries.length + config.folders.length;
  const trashCount = config.trash.length;

  const { templateCount, documentCount, calcCount, customCount } = useMemo(() => {
    let template = 0;
    let doc = 0;
    let calc = 0;
    let custom = 0;
    for (const e of allEntries) {
      if (e.category === "template") template++;
      else if (e.category === "document") doc++;
      else if (e.category === "calc") calc++;
      else if (e.category === "custom") custom++;
    }
    return { templateCount: template, documentCount: doc, calcCount: calc, customCount: custom };
  }, [allEntries]);

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFolderName.trim();
    if (!cleaned) return;
    const parentId = activeView === "folder" ? activeFolderId : null;
    updateConfig((prev) =>
      createWorkspaceFolder(prev, cleaned, newFolderColor, undefined, parentId)
    );
    setNewFolderName("");
    setShowNewFolderBar(false);
    flash(
      parentId
        ? pl
          ? `Utworzono podfolder „${cleaned}”`
          : `Created subfolder “${cleaned}”`
        : pl
          ? `Utworzono folder „${cleaned}”`
          : `Created folder “${cleaned}”`
    );
  };

  const handleCreateFolderNote = () => {
    const folderId = activeView === "folder" ? activeFolderId : null;
    const defaultTitle =
      activeView === "folder" && activeFolder
        ? pl
          ? `Notatka - ${activeFolder.name}`
          : `Note - ${activeFolder.name}`
        : pl
          ? "Nowa notatka"
          : "New note";
    let createdId: string | null = null;
    updateConfig((prev) => {
      const res = createWorkspaceNote(prev, defaultTitle, "", folderId);
      createdId = res.note.id;
      return res.config;
    });
    if (createdId) setActiveNoteId(createdId);
  };

  const handleMoveEntryToTrash = (entry: ResolvedDesktopEntry) => {
    let trashEntry: TrashedWorkspaceItem;

    if (entry.kind === "shortcut" && entry.shortcut) {
      const backup = snapshotShortcutStorageBackup(entry.shortcut);
      removeWorkspaceShortcutFromStorage(entry.shortcut);
      setShortcuts(loadWorkspaceShortcuts(lang));
      trashEntry = {
        id: entry.id,
        kind: "shortcut",
        title: entry.title,
        subtitle: entry.subtitle,
        href: entry.href,
        deletedAt: new Date().toISOString(),
        restorePayload: { storageBackup: backup },
      };
    } else if (entry.kind === "custom" && entry.customTile) {
      trashEntry = {
        id: entry.id,
        kind: "custom",
        title: entry.title,
        subtitle: entry.subtitle,
        href: entry.href,
        icon: entry.customTile.icon,
        accent: entry.customTile.accent,
        deletedAt: new Date().toISOString(),
        restorePayload: { customTile: entry.customTile },
      };
    } else {
      trashEntry = {
        id: entry.id,
        kind: "pinned",
        title: entry.title,
        subtitle: entry.subtitle,
        href: entry.href,
        icon: entry.pinnedTool?.icon,
        accent: entry.pinnedTool?.accent,
        deletedAt: new Date().toISOString(),
        restorePayload: { pinnedToolId: entry.pinnedTool?.id },
      };
    }

    updateConfig((prev) => pushItemToTrash(prev, trashEntry));
    flash(
      pl ? `Przeniesiono „${entry.title}” do kosza` : `Moved “${entry.title}” to Trash`,
      trashEntry.id
    );
  };

  const handleTrashById = (draggedId: string) => {
    const folderMatch = config.folders.find((f) => f.id === draggedId);
    if (folderMatch) {
      updateConfig((prev) => moveFolderToTrash(prev, folderMatch.id));
      flash(
        pl ? `Folder „${folderMatch.name}” przeniesiony do kosza` : `Moved folder to Trash`,
        folderMatch.id
      );
      return;
    }
    const entryMatch = allEntries.find((e) => e.id === draggedId);
    if (entryMatch) {
      handleMoveEntryToTrash(entryMatch);
    }
  };

  const handleRestoreFromTrash = (trashId: string) => {
    const { nextConfig, restoredItem } = restoreTrashedItemFromConfig(config, trashId);
    if (!restoredItem) return;
    if (restoredItem.kind === "shortcut" && restoredItem.restorePayload?.storageBackup) {
      restoreShortcutStorageBackup(restoredItem.restorePayload.storageBackup);
      setShortcuts(loadWorkspaceShortcuts(lang));
    }
    updateConfig(() => nextConfig);
    flash(
      pl ? `Przywrócono „${restoredItem.title}”` : `Restored “${restoredItem.title}”`
    );
  };

  const handleEmptyTrash = () => {
    updateConfig((prev) => emptyWorkspaceTrash(prev));
    flash(pl ? "Opróżniono kosz" : "Trash emptied");
  };

  const handleAddCustomTile = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim().slice(0, 40);
    const safeHref = sanitizeWorkspaceHref(newHref);

    if (!label) {
      setFormError(pl ? "Podaj nazwę skrótu." : "Enter a shortcut name.");
      return;
    }
    if (!safeHref) {
      setFormError(
        pl
          ? "Podaj poprawny adres (np. /generator-cmr lub https://twojafirma.pl)."
          : "Enter a valid URL (e.g. /generator-cmr or https://example.com)."
      );
      return;
    }

    const tile: CustomWorkspaceTile = {
      id: `custom-${Date.now()}`,
      label,
      sub: newSub.trim().slice(0, 56),
      href: safeHref,
      icon: newIcon,
      accent: newAccent,
    };

    updateConfig((prev) => ({
      ...prev,
      customTiles: [...prev.customTiles, tile].slice(0, 12),
    }));

    setNewLabel("");
    setNewSub("");
    setNewHref("");
    setFormError(null);
    flash(pl ? "Dodano własny plik / skrót na biurko" : "Added shortcut to Desktop");
  };

  const handleExportBackup = async () => {
    try {
      const base = collectAllCalcupdfLocalStorage({ backupType: "PLAINTEXT" });
      const payload = await buildBackupPayloadWithIntegrity(base.entries, base.exportedAt, {
        backupType: "PLAINTEXT",
      });
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `calcupdf-pelna-kopia-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      const nowIso = new Date().toISOString();
      markBackupExported(nowIso);
      const count = Object.keys(payload.entries).length;
      flash(
        pl
          ? `Wyeksportowano kopię JSON v3 (${count} sekcji, bez sekretów)`
          : `Exported JSON backup v3 (${count} sections, secrets excluded)`
      );
    } catch {
      flash(pl ? "Nie udało się wyeksportować" : "Export failed");
    }
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStagedPlainRestore(null);
    if (file.size > MAX_BACKUP_BYTES * 2) {
      setFormError(
        pl
          ? "Plik kopii zapasowej przekracza maksymalny bezpieczny limit."
          : "Backup file exceeds the maximum safe size limit."
      );
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const rawText = String(reader.result || "{}");
        try {
          const maybeVault = JSON.parse(rawText) as { format?: unknown };
          if (
            maybeVault &&
            (maybeVault.format === "calcupdf-encrypted-backup" ||
              maybeVault.format === "calcupdf-encrypted-vault")
          ) {
            setEncryptedModalOpen(true);
            flash(
              pl
                ? "Wykryto zaszyfrowany sejf .calcupdf - wpisz hasło w oknie Szyfrowana kopia."
                : "Encrypted .calcupdf vault detected - enter your password in Encrypted Backup."
            );
            return;
          }
        } catch {
          /* continue to standard validator */
        }

        const shaOk = await verifyBackupSha256IfPresent(rawText);
        if (!shaOk) {
          setFormError(
            pl
              ? "Suma kontrolna SHA-256 nie zgadza się - plik kopii może być uszkodzony."
              : "SHA-256 checksum mismatch - backup file may be corrupted."
          );
          return;
        }

        const fullCheck = parseAndValidateBackupPayload(rawText);
        if (fullCheck.ok) {
          setFormError(null);
          setStagedPlainRestore(fullCheck);
          return;
        }

        if (fullCheck.error && rawText.includes("calcupdf-full-backup")) {
          setFormError(fullCheck.error);
          return;
        }

        // Backward compatibility with legacy workspace-layout-only JSON
        const parsed = parseWorkspaceConfig(JSON.parse(rawText));
        updateConfig(() => parsed);
        setFormError(null);
        flash(pl ? "Wczytano układ biurka" : "Workspace layout restored");
      } catch {
        setFormError(pl ? "Nieprawidłowy plik JSON." : "Invalid JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleConfirmPlainRestore = () => {
    if (!stagedPlainRestore) return;
    const res = applyCalcupdfBackupEntriesAtomic(
      stagedPlainRestore.entries,
      undefined,
      plainRestoreMode
    );
    if (!res.ok) {
      setFormError(
        res.error ||
          (pl
            ? "Przywracanie nie powiodło się i zostało wycofane."
            : "Restore failed and was rolled back.")
      );
      return;
    }

    const skippedTechnical =
      (stagedPlainRestore.skippedDisallowedKeysCount ?? 0) > 0 ||
      (stagedPlainRestore.removedSecretsCount ?? 0) > 0 ||
      res.skippedDisallowedCount > 0;
    const isLegacy = Boolean(stagedPlainRestore.isLegacyFormat);
    const ver = stagedPlainRestore.schemaVersion ?? 1;
    const s = stagedPlainRestore.summary;
    setStagedPlainRestore(null);
    setConfig(readStoredConfig());
    setShortcuts(loadWorkspaceShortcuts(lang));
    refreshStorageReport();
    notifyLocalCloudChange();
    setFormError(null);

    const detail = s
      ? ` · oferty: ${s.offersCount}, faktury: ${s.invoicesCount}, kontrahenci: ${s.contractorsCount}`
      : "";
    const skipNote = skippedTechnical
      ? pl
        ? " · pominięto ustawienia techniczne"
        : " · technical settings skipped"
      : "";
    const legacyNote = isLegacy
      ? pl
        ? " · zalecamy nową kopię v3/.calcupdf"
        : " · consider saving a fresh v3/.calcupdf backup"
      : "";
    flash(
      pl
        ? `Przywrócono v${ver} (${res.writtenCount} sekcji${detail})${skipNote}${legacyNote}`
        : `Restored v${ver} (${res.writtenCount} sections)${skipNote}${legacyNote}`
    );
  };

  const handleExportContractorsCsv = () => {
    const list = loadContractors();
    if (list.length === 0) {
      flash(pl ? "Brak zapisanych kontrahentów do eksportu" : "No saved contractors to export");
      return;
    }
    const csv = exportContractorsCsv(list);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calcupdf-kontrahenci-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    flash(
      pl
        ? `Wyeksportowano ${list.length} kontrahentów (CSV)`
        : `Exported ${list.length} contractors (CSV)`
    );
  };

  const handleImportContractorsCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "");
        const existing = loadContractors();
        const { list, imported } = importContractorsCsv(existing, text);
        if (imported === 0) {
          setFormError(
            pl ? "Nie znaleziono poprawnych wierszy CSV (name;nip;address)." : "No valid CSV rows found."
          );
          return;
        }
        saveContractors(list);
        setFormError(null);
        flash(
          pl
            ? `Zaimportowano ${imported} kontrahentów z CSV`
            : `Imported ${imported} contractors from CSV`
        );
      } catch {
        setFormError(pl ? "Nie udało się odczytać pliku CSV." : "Failed to read CSV file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleReset = () => {
    updateConfig(() => ({
      ...DEFAULT_WORKSPACE_CONFIG,
      pinnedToolIds: [],
      customTiles: [],
      folders: [],
      customNames: {},
      itemFolders: {},
      trash: [],
    }));
    setActiveView("desktop");
    setActiveFolderId(null);
    setActiveFilter("all");
    setFormError(null);
    flash(pl ? "Przywrócono domyślne biurko" : "Workspace reset");
  };

  const titleDisplay =
    config.deskTitle.trim() || (pl ? "Moje Biurko · Pulpit roboczy" : "My Desk · Workspace");

  const filterTabs: Array<{ id: DeskFilter; label: string; count: number }> = [
    { id: "all", label: pl ? "Pulpit" : "Desktop", count: totalCollected },
    { id: "document", label: pl ? "Dokumenty" : "Documents", count: documentCount },
    { id: "template", label: pl ? "Szablony" : "Templates", count: templateCount },
    { id: "calc", label: pl ? "Kalkulacje" : "Calculations", count: calcCount },
    { id: "custom", label: pl ? "Własne" : "Custom", count: customCount },
  ];

  return (
    <section
      id="moje-biurko"
      className={`mt-[84px] sm:mt-[96px] lg:mt-[120px] mb-8 scroll-mt-32 sm:scroll-mt-24 animate-fade-in ${largeIcons ? "desk-large-mode" : ""}`}
    >
      <div className="relative overflow-visible rounded-3xl border border-[#20252B]/10 dark:border-white/[0.08] bg-white dark:bg-[#10141B] shadow-[0_22px_50px_-28px_rgba(32,37,43,0.14),0_2px_6px_rgba(32,37,43,0.03)] dark:shadow-[0_28px_60px_-28px_rgba(0,0,0,0.85)]">
        {/* 3D Fox perched on top edge ("roof") of the Moje Biurko block */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute z-20 right-3 -top-[67px] w-[72px] sm:right-8 sm:-top-[86px] sm:w-[94px] lg:right-auto lg:left-[54%] xl:left-[56%] lg:-translate-x-1/2 lg:-top-[107px] lg:w-[116px] xl:-top-[115px] xl:w-[124px]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/fox-scenes/fox-scene-desk-roof.png"
            alt=""
            width={660}
            height={825}
            decoding="async"
            className="block w-full h-auto drop-shadow-[0_8px_12px_rgba(32,37,43,0.14)]"
          />
        </div>
        {/* Subtle CalcuPDF Studio Fox Amber top hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none h-[2.5px] w-full rounded-t-3xl bg-gradient-to-r from-[#E98636] via-[#E98636]/55 to-[#DCE8E6]"
        />
        {/* TOP WINDOW BAR (CalcuPDF Studio Desk Header) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#20252B]/8 dark:border-white/[0.07] bg-gradient-to-b from-white to-[#FAF8F4] dark:from-[#121721] dark:to-[#10141B] px-5 py-4 sm:px-7">
          {/* Left: Title or Breadcrumbs */}
          <div className="flex items-center gap-3.5 min-w-0">
            {activeView === "desktop" ? (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#20252B] ring-1 ring-[#E98636]/25 shadow-[0_8px_18px_-8px_rgba(32,37,43,0.4)] dark:bg-[#DFA44C]/14 dark:ring-[#DFA44C]/35 text-[#E98636] dark:text-[#E4AB52]">
                <Monitor className="h-5 w-5" />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (activeView === "folder" && activeFolder?.parentId) {
                    setActiveFolderId(activeFolder.parentId);
                  } else {
                    setActiveView("desktop");
                    setActiveFolderId(null);
                  }
                }}
                aria-label={pl ? "Wróć poziom wyżej" : "Go up one level"}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#171D28] text-slate-700 dark:text-[#DCE2EC] hover:bg-slate-100 dark:hover:bg-[#1F2736] hover:text-slate-950 dark:hover:text-[#F5DCAB] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}

            <div className="min-w-0 pr-14 sm:pr-0">
              {activeView === "trash" ? (
                <>
                  <div className="flex items-center gap-2 text-base sm:text-lg font-extrabold tracking-tight text-slate-950 dark:text-[#F6F5F2]">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView("desktop");
                        setActiveFolderId(null);
                      }}
                      className="text-slate-400 dark:text-[#8E98AB] hover:text-slate-800 dark:hover:text-[#F5DCAB]"
                    >
                      {pl ? "Pulpit" : "Desktop"}
                    </button>
                    <span className="text-slate-300 dark:text-white/25">/</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Trash2 className="h-4 w-4 text-slate-600 dark:text-[#E4AB52]" />
                      {pl ? "Kosz" : "Recycle Bin"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                    {pl
                      ? `${trashCount} ${trashCount === 1 ? "element" : "elementów"} w koszu · Możesz przywrócić w 1 kliknięciu`
                      : `${trashCount} items in Trash · Restore any file anytime`}
                  </p>
                </>
              ) : activeView === "folder" && activeFolder ? (
                <>
                  <div className="flex flex-wrap items-center gap-1.5 text-sm sm:text-base font-extrabold tracking-tight text-slate-950">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView("desktop");
                        setActiveFolderId(null);
                      }}
                      className="text-slate-400 hover:text-slate-800 shrink-0 cursor-pointer"
                    >
                      {pl ? "Pulpit" : "Desktop"}
                    </button>
                    {folderBreadcrumbs.map((crumb, idx) => {
                      const isLast = idx === folderBreadcrumbs.length - 1;
                      return (
                        <React.Fragment key={crumb.id}>
                          <span className="text-slate-300">/</span>
                          {isLast ? (
                            <span className="inline-flex items-center gap-1.5 text-slate-950">
                              <FolderOpen className="h-4 w-4 text-amber-600 shrink-0" />
                              {crumb.name}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setActiveFolderId(crumb.id)}
                              className="text-slate-500 hover:text-slate-900 cursor-pointer"
                            >
                              {crumb.name}
                            </button>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                    {pl
                      ? `${folderCounts[activeFolder.id] || 0} plików w tym folderze`
                      : `${folderCounts[activeFolder.id] || 0} files in this folder`}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-base sm:text-xl font-extrabold leading-snug tracking-tight text-slate-950 dark:text-[#F6F5F2] truncate">
                    {titleDisplay}
                  </h2>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-[#9CA6B8]">
                    <span className="tabular-nums font-medium text-slate-700 dark:text-[#DCE2EC]">
                      {pl
                        ? `${allEntries.length} ${
                            allEntries.length === 1
                              ? "dokument"
                              : allEntries.length >= 2 && allEntries.length <= 4
                                ? "dokumenty"
                                : "dokumentów"
                          } · ${config.folders.length} ${
                            config.folders.length === 1
                              ? "folder"
                              : config.folders.length >= 2 && config.folders.length <= 4
                                ? "foldery"
                                : "folderów"
                          }`
                        : `${allEntries.length} ${allEntries.length === 1 ? "file" : "files"} · ${config.folders.length} ${config.folders.length === 1 ? "folder" : "folders"}`}
                    </span>
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    <span className="hidden sm:inline">
                      {pl
                        ? "Twoja praca zapisuje się tutaj automatycznie"
                        : "Your work saves here automatically"}
                    </span>
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Right Toolbar - wraps cleanly on 390px mobile with zero clipping */}
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-1.5 sm:gap-2">
            {feedback && (
              <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-400/35 bg-emerald-50 dark:bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 whitespace-nowrap">
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>{feedback}</span>
                {lastTrashedId && (
                  <button
                    type="button"
                    onClick={() => handleRestoreFromTrash(lastTrashedId)}
                    className="underline font-bold hover:text-emerald-950 dark:hover:text-white"
                  >
                    {pl ? "Cofnij" : "Undo"}
                  </button>
                )}
              </span>
            )}

            {/* Quick Search */}
            {totalCollected > 0 && activeView !== "trash" && (
              <div className="relative flex-1 min-w-[140px] sm:flex-initial">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-[#8E98AB]" />
                <input
                  type="search"
                  data-testid="workspace-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={pl ? "Szukaj pliku..." : "Search files..."}
                  aria-label={pl ? "Szukaj pliku na biurku" : "Search files on desk"}
                  className="w-full sm:w-40 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#141923] py-1.5 pl-8 pr-2.5 text-xs text-slate-800 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#7D879A] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:bg-white dark:focus:bg-[#171D28] focus:outline-none"
                />
              </div>
            )}

            {/* + New Folder (root or subfolder when inside a folder) */}
            {activeView !== "trash" && (
              <button
                type="button"
                data-testid="workspace-new-folder-btn"
                onClick={() => setShowNewFolderBar((v) => !v)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  showNewFolderBar
                    ? "border-amber-400 bg-amber-50 text-amber-950"
                    : "border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50/50 hover:text-slate-950"
                }`}
              >
                <FolderPlus className="h-3.5 w-3.5 text-amber-600" />
                <span>
                  {activeView === "folder"
                    ? pl
                      ? "Nowy podfolder"
                      : "New subfolder"
                    : pl
                      ? "Nowy folder"
                      : "New folder"}
                </span>
              </button>
            )}

            {/* + Folder Notepad (Bloknot) */}
            {activeView !== "trash" && (
              <button
                type="button"
                onClick={handleCreateFolderNote}
                title={
                  pl
                    ? "Utwórz notatkę (Bloknot) w bieżącym folderze lub na pulpicie"
                    : "Create a Notepad document in the current folder"
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:border-amber-300 hover:bg-amber-50/50 hover:text-slate-950 cursor-pointer"
              >
                <StickyNote className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline">{pl ? "Notatnik" : "Notepad"}</span>
              </button>
            )}

            {/* Company Settings & Catalog Studio (harmonized warm obsidian-amber accent) */}
            <Link
              href="/ustawienia-firmy"
              title={pl ? "Styl firmy, profile pracowników i firmowy katalog usług" : "Company Brand Kit, Team Profiles & Catalog"}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-200/90 bg-amber-50/75 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-amber-400 hover:bg-amber-100/80 whitespace-nowrap"
            >
              <Building2 className="h-3.5 w-3.5 text-amber-700 shrink-0" />
              <span className="hidden sm:inline">{pl ? "Ustawienia Firmy" : "Company Settings"}</span>
            </Link>

            {/* Clean Unified Desk Settings Drawer (View, Icon Size, Backup, Advanced) */}
            <button
              type="button"
              data-testid="workspace-customize-btn"
              onClick={() => {
                setIsEditing((prev) => {
                  const next = !prev;
                  if (next) {
                    window.setTimeout(() => {
                      document
                        .querySelector('[data-testid="workspace-editor-drawer"]')
                        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                    }, 50);
                  }
                  return next;
                });
                setFormError(null);
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-[0_1px_2px_rgba(15,23,42,0.03)] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isEditing
                  ? "border-slate-900 bg-slate-950 text-white"
                  : "border-slate-200 bg-white text-slate-800 hover:border-amber-400 hover:bg-amber-50/60"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{isEditing ? (pl ? "Gotowe" : "Done") : pl ? "Ustawienia" : "Settings"}</span>
            </button>
          </div>
        </div>

        {/* Wskaźnik aktywności + Centrum szablonów użytkownika (ETAP 3) */}
        {activeView === "desktop" && (
          <div className="border-b border-[#20252B]/8 dark:border-white/[0.07] bg-[#FAF8F4]/65 dark:bg-[#0F141D] px-5 py-3.5 sm:px-7">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Real Activity Summary (no fake scores or rankings) */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-[#20252B]/8 bg-white dark:bg-[#141923] px-3 py-2">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B7482]">
                    {pl ? "Dokumenty" : "Documents"}
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#20252B] dark:text-white tabular-nums">
                    {documentCount}
                  </p>
                </div>
                <div className="rounded-xl border border-[#20252B]/8 bg-white dark:bg-[#141923] px-3 py-2">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B7482]">
                    {pl ? "Kalkulacje" : "Calculations"}
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#20252B] dark:text-white tabular-nums">
                    {calcCount + calcHistoryCount}
                  </p>
                </div>
                <div className="rounded-xl border border-[#20252B]/8 bg-white dark:bg-[#141923] px-3 py-2">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B7482]">
                    {pl ? "Szablony i projekty" : "Templates & folders"}
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#20252B] dark:text-white tabular-nums">
                    {templateCount + config.folders.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#20252B]/8 bg-white dark:bg-[#141923] px-3 py-2">
                  <p className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[#6B7482]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>{pl ? "Ostatnia aktywność" : "Last activity"}</span>
                  </p>
                  <p className="mt-0.5 truncate text-xs font-bold text-[#1F4E4A] dark:text-[#7CD4C8] tabular-nums">
                    {lastCalcAt
                      ? new Date(lastCalcAt).toLocaleDateString(pl ? "pl-PL" : "en-GB", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : totalCollected > 0
                        ? pl
                          ? "Zapisano lokalnie"
                          : "Saved locally"
                        : pl
                          ? "Gotowe do startu"
                          : "Ready to start"}
                  </p>
                </div>
              </div>

              {/* Centrum szablonów użytkownika */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-extrabold uppercase tracking-wider text-[#A94D0E]">
                  {pl ? "Centrum szablonów:" : "Template hub:"}
                </span>
                <Link
                  href="/ustawienia-firmy"
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#20252B] hover:border-[#E98636] hover:text-[#A94D0E] transition-colors"
                >
                  <Palette className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                  <span>{pl ? "Logo, kolory i firma" : "Logo, colors & company"}</span>
                </Link>
                <Link
                  href="/ustawienia-firmy"
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#20252B] hover:border-[#E98636] hover:text-[#A94D0E] transition-colors"
                >
                  <PenTool className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
                  <span>{pl ? "Podpisy i pieczątka" : "Signatures & stamp"}</span>
                </Link>
                <Link
                  href="/generator-ofert"
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#20252B] hover:border-[#E98636] hover:text-[#A94D0E] transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-[#A94D0E]" aria-hidden="true" />
                  <span>{pl ? "Szablony ofert" : "Offer templates"}</span>
                </Link>
                <Link
                  href="/generator-faktur"
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#20252B] hover:border-[#E98636] hover:text-[#A94D0E] transition-colors"
                >
                  <Receipt className="h-3.5 w-3.5 text-[#1F4E4A]" aria-hidden="true" />
                  <span>{pl ? "Szablony faktur" : "Invoice templates"}</span>
                </Link>
                <Link
                  href="/kalkulatory"
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#20252B] hover:border-[#E98636] hover:text-[#A94D0E] transition-colors"
                >
                  <Calculator className="h-3.5 w-3.5 text-[#20252B]" aria-hidden="true" />
                  <span>{pl ? "Kalkulatory" : "Calculators"}</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Zbiorcze Ostatnie kalkulacje ze wszystkich 9 kalkulatorów */}
        {activeView === "desktop" && <RecentCalcHistoryStrip lang={lang} />}

        {/* Inline New Folder Creation Bar */}
        {showNewFolderBar && activeView !== "trash" && (
          <form
            onSubmit={handleCreateFolder}
            className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 dark:border-white/[0.07] bg-amber-50/40 dark:bg-[#141923] px-5 py-3 sm:px-7"
          >
            <FolderPlus className="h-4 w-4 text-amber-600 dark:text-[#E4AB52] shrink-0" />
            <input
              ref={folderInputRef}
              type="text"
              maxLength={36}
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder={pl ? "Nazwa folderu (np. Klienci 2026, Remont)" : "Folder name (e.g. Clients 2026)"}
              className="min-w-[200px] flex-1 max-w-xs rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1118] px-3 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#7D879A] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
            />
            <div className="flex items-center gap-1.5">
              {FOLDER_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setNewFolderColor(c.id)}
                  aria-label={pl ? c.labelPl : c.labelEn}
                  className={`h-6 w-6 rounded-full flex items-center justify-center transition-transform ${
                    newFolderColor === c.id ? "ring-2 ring-slate-900 dark:ring-[#F5DCAB] scale-110" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  <span className={`h-4 w-4 rounded-full ${c.dot}`} />
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-950 dark:bg-[#DFA44C] px-3.5 py-1.5 text-xs font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:bg-[#EFC073] whitespace-nowrap"
            >
              {pl ? "Utwórz folder" : "Create folder"}
            </button>
            <button
              type="button"
              onClick={() => setShowNewFolderBar(false)}
              aria-label={pl ? "Zamknij" : "Close"}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-white dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        )}

        {/* Filter Tabs + Status Filter + Sort Row */}
        {activeView === "desktop" && totalCollected > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/[0.07] px-5 py-2.5 sm:px-7 overflow-x-auto">
            <div className="flex items-center gap-1.5">
              {filterTabs.map((tab) => {
                const active = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? "bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                        : "bg-slate-100/80 dark:bg-[#161C27] text-slate-600 dark:text-[#A7B1C2] hover:bg-slate-200/70 dark:hover:bg-[#1E2635] hover:text-slate-950 dark:hover:text-[#F4F5F7]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`tabular-nums text-[11px] ${
                        active ? "text-amber-300 dark:text-[#090B0F]/75" : "text-slate-400 dark:text-[#8E98AB]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                aria-label={pl ? "Filtr statusu dokumentów" : "Filter by document status"}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as DeskDocStatus | "all")}
                className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#DCE2EC] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
              >
                <option value="all">{pl ? "Status: Wszystkie" : "Status: All"}</option>
                {DESK_STATUS_OPTIONS.filter((s) => s.id !== "none").map((s) => (
                  <option key={s.id} value={s.id}>
                    {pl ? s.labelPl : s.labelEn}
                  </option>
                ))}
              </select>
              <select
                aria-label={pl ? "Sortuj dokumenty" : "Sort documents"}
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as DeskSortMode)}
                className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#DCE2EC] focus:border-amber-400 dark:focus:border-[#DFA44C] focus:outline-none"
              >
                <option value="newest">{pl ? "Sortuj: Najnowsze" : "Sort: Newest"}</option>
                <option value="name">{pl ? "Sortuj: Nazwa A-Z" : "Sort: Name A-Z"}</option>
                <option value="type">{pl ? "Sortuj: Typ" : "Sort: Type"}</option>
              </select>
              {financeSummary?.hasData && (
                <button
                  type="button"
                  onClick={() => handleExportSalesCsv(false)}
                  title={pl ? "Eksportuj rejestr sprzedaży CSV dla księgowej" : "Export Sales CSV"}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#DCE2EC] hover:border-amber-400 dark:hover:border-[#DFA44C]/50 whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-[#E4AB52]" />
                  <span className="hidden md:inline">{pl ? "Rejestr CSV" : "Sales CSV"}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Local Monthly Financial Summary Strip (collapsible) */}
        {activeView !== "trash" && financeSummary?.hasData && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/[0.07] bg-white/80 dark:bg-[#111620] px-5 py-2 sm:px-7">
            {deskMeta.hideFinanceStrip ? (
              <button
                type="button"
                onClick={() =>
                  setDeskMeta((prev) => {
                    const next = { ...prev, hideFinanceStrip: false };
                    saveDeskMeta(next);
                    return next;
                  })
                }
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-[#9CA6B8] hover:text-slate-900 dark:hover:text-[#F5DCAB]"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{pl ? "Pokaż podsumowanie finansowe" : "Show financial summary"}</span>
              </button>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs tabular-nums">
                  <span className="text-slate-500 dark:text-[#9CA6B8]">
                    {pl ? `Miesiąc (${financeSummary.monthLabel}):` : `Month (${financeSummary.monthLabel}):`}{" "}
                    <strong className="font-bold text-slate-950 dark:text-[#F4F5F7]">
                      {financeSummary.totalMonthPln.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł
                    </strong>
                  </span>
                  <span className="text-slate-500 dark:text-[#9CA6B8]">
                    {pl ? "Do zapłaty:" : "Unpaid:"}{" "}
                    <strong className="font-bold text-amber-700 dark:text-[#E4AB52]">
                      {financeSummary.unpaidPln.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł
                    </strong>
                  </span>
                  <span className="text-slate-500 dark:text-[#9CA6B8]">
                    {pl ? "Opłacone:" : "Paid:"}{" "}
                    <strong className="font-bold text-emerald-700 dark:text-emerald-400">
                      {financeSummary.paidPln.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} zł
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDeskMeta((prev) => {
                      const next = { ...prev, hideFinanceStrip: true };
                      saveDeskMeta(next);
                      return next;
                    })
                  }
                  aria-label={pl ? "Ukryj podsumowanie finansowe" : "Hide financial summary"}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-800 dark:hover:text-[#F4F5F7]"
                >
                  <EyeOff className="h-3 w-3" />
                  <span className="hidden sm:inline">{pl ? "Ukryj" : "Hide"}</span>
                </button>
              </>
            )}
          </div>
        )}

        {/* Bulk Actions Bar when 1+ items selected */}
        {selectedIds.length > 0 && activeView !== "trash" && (
          <div
            data-testid="workspace-bulk-bar"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300/70 dark:border-[#DFA44C]/35 bg-amber-50/90 dark:bg-[#191E2A] px-5 py-2.5 text-xs sm:px-7"
          >
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-[#F5DCAB]">
              <span>
                {pl ? `Zaznaczono: ${selectedIds.length}` : `Selected: ${selectedIds.length}`}
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[11px] font-semibold text-slate-500 dark:text-[#9CA6B8] underline hover:text-slate-900 dark:hover:text-white"
              >
                {pl ? "Wyczyść" : "Clear"}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleBulkStatus("paid")}
                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
              >
                {pl ? "Oznacz: Opłacono" : "Mark Paid"}
              </button>
              <button
                type="button"
                onClick={() => handleBulkStatus("sent")}
                className="rounded-lg bg-amber-600 dark:bg-[#DFA44C] px-2.5 py-1 text-[11px] font-bold text-white dark:text-[#090B0F]"
              >
                {pl ? "Oznacz: Wysłano" : "Mark Sent"}
              </button>
              {config.folders.length > 0 && (
                <select
                  aria-label={pl ? "Przenieś zaznaczone do folderu" : "Move selected to folder"}
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      handleBulkMoveToFolder(e.target.value === "__root__" ? null : e.target.value);
                      e.target.value = "";
                    }
                  }}
                  className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#DCE2EC]"
                >
                  <option value="">{pl ? "Przenieś do folderu..." : "Move to folder..."}</option>
                  <option value="__root__">{pl ? "Pulpit główny" : "Desktop root"}</option>
                  {config.folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => handleExportSalesCsv(true)}
                className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141923] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#DCE2EC]"
              >
                {pl ? "CSV zaznaczonych" : "Export CSV"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const toTrash = allEntries.filter((e) => selectedIds.includes(e.id));
                  toTrash.forEach((e) => handleMoveEntryToTrash(e));
                  setSelectedIds([]);
                }}
                className="rounded-lg border border-red-200 dark:border-red-400/35 bg-white dark:bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-600 dark:text-red-300"
              >
                {pl ? "Do kosza" : "Trash"}
              </button>
            </div>
          </div>
        )}

        {/* MAIN DESKTOP SURFACE (warm CalcuPDF Studio canvas) */}
        <div className="rounded-b-3xl bg-[#FAF8F4] bg-[radial-gradient(rgba(32,37,43,0.10)_0.85px,transparent_0.85px)] [background-size:20px_20px] dark:bg-[#0C1016] px-4 py-5 sm:px-7 sm:py-6 shadow-[inset_0_1px_0_rgba(32,37,43,0.03)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          {/* 1. TRASH / RECYCLE BIN VIEW */}
          {activeView === "trash" ? (
            <div>
              {config.trash.length === 0 ? (
                <div className="py-10 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-[#161C27] text-slate-400 dark:text-[#8E98AB]">
                    <Trash2 className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-[#F4F5F7]">
                    {pl ? "Kosz jest pusty" : "Recycle Bin is empty"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-[#9CA6B8]">
                    {pl
                      ? "Dokumenty i foldery usunięte z biurka trafiają tutaj - zawsze możesz je przywrócić."
                      : "Documents and folders removed from your Desktop appear here so you can restore them anytime."}
                  </p>
                </div>
              ) : (
                <div>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-[#9CA6B8]">
                      {pl
                        ? "Kliknij Przywróć, aby dokument wrócił dokładnie tak, jak go zostawiłeś."
                        : "Click Restore to recover the exact document back to your Desktop."}
                    </span>
                    <button
                      type="button"
                      data-testid="empty-trash-btn"
                      onClick={handleEmptyTrash}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-400/35 bg-white dark:bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/20 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{pl ? "Opróżnij kosz" : "Empty Trash"}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {config.trash.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-3.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-900 dark:text-[#F4F5F7]">
                            {item.title}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                            {item.subtitle || (item.kind === "folder" ? "Folder" : "Dokument")} ·{" "}
                            {item.deletedAt.slice(0, 10)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleRestoreFromTrash(item.id)}
                            className="inline-flex items-center gap-1 rounded-xl bg-slate-950 dark:bg-[#DFA44C] px-2.5 py-1.5 text-[11px] font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:bg-[#EFC073] whitespace-nowrap"
                          >
                            <RotateCcw className="h-3 w-3 text-amber-400 dark:text-[#090B0F]" />
                            <span>{pl ? "Przywróć" : "Restore"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateConfig((prev) => deleteTrashedItemPermanently(prev, item.id))
                            }
                            aria-label={`${pl ? "Usuń trwale" : "Delete permanently"} ${item.title}`}
                            className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#19202D] p-1.5 text-slate-400 hover:border-red-200 dark:hover:border-red-400/40 hover:bg-red-50 dark:hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : totalCollected === 0 ? (
            /* 2. WARM CALCUPDF STUDIO FIRST-VISIT ONBOARDING DESK */
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 rounded-2xl border border-[#20252B]/10 bg-white/95 p-5 sm:p-6 shadow-[0_8px_24px_-16px_rgba(32,37,43,0.10)]">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCE8E6] px-2.5 py-1 text-[11px] font-bold text-[#1F4E4A]">
                  {pl ? "Osobista przestrzeń robocza · Local-First" : "Personal workspace · Local-First"}
                </span>
                <p className="mt-2.5 text-lg font-extrabold tracking-tight text-[#20252B] dark:text-[#F6F5F2]">
                  {pl
                    ? "Tu pojawią się Twoje dokumenty, oferty i wyceny"
                    : "Your saved documents, quotes and calculations live here"}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#20252B]/72 dark:text-[#A7B1C2]">
                  {pl
                    ? "Każda zapisana oferta, faktura, list CMR lub kalkulacja automatycznie wyląduje na Twoim biurku. Wszystko zostaje prywatnie w przeglądarce lub w Twojej opcjonalnej kopii w chmurze."
                    : "Every saved quote, invoice, CMR note, or calculation appears right on your desk. Everything stays private in your browser or optional cloud backup."}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Link
                    href="/generator-ofert"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#20252B] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#323A44] whitespace-nowrap"
                  >
                    <Palette className="h-3.5 w-3.5 text-[#E98636]" />
                    <span>{pl ? "Stwórz dokument" : "Create document"}</span>
                  </Link>
                  <Link
                    href="/generator-faktur"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#20252B]/14 bg-white px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:border-[#E98636] hover:bg-[#FAF8F4] whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[#A94D0E]" />
                    <span>{pl ? "Wystaw fakturę" : "Create invoice"}</span>
                  </Link>
                  <Link
                    href="/generator-cmr"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#20252B]/12 bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-[#20252B] transition-colors hover:border-[#20252B]/25 hover:bg-white whitespace-nowrap"
                  >
                    <Truck className="h-3.5 w-3.5 text-[#1F4E4A]" />
                    <span>{pl ? "List CMR" : "CMR Note"}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E98636]/40 bg-[#E98636]/10 px-3.5 py-2 text-xs font-bold text-[#20252B] transition-colors hover:bg-[#E98636]/20 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#A94D0E]" />
                    <span>{pl ? "Własny skrót" : "Custom shortcut"}</span>
                  </button>
                </div>
              </div>

              {/* Iconic Desktop Trash tile right on the clean starter desk */}
              <div className="shrink-0 self-start lg:self-center">
                <div className="w-28">
                  <DesktopFileIcon
                    id="desktop-trash-icon"
                    testId="desktop-trash-icon"
                    title={pl ? "Kosz" : "Trash"}
                    subtitle={
                      trashCount > 0
                        ? pl
                          ? `${trashCount} elem.`
                          : `${trashCount} items`
                        : pl
                          ? "Pusty"
                          : "Empty"
                    }
                    glyph={{ type: "trash", count: trashCount }}
                    layout="cards"
                    pl={pl}
                    folders={config.folders}
                    currentFolderId={null}
                    onOpen={() => {
                      setActiveView("trash");
                      setActiveFolderId(null);
                    }}
                    onDropTarget={handleTrashById}
                  />
                </div>
              </div>
            </div>
          ) : (
            /* 3. POPULATED DESKTOP ICON GRID / LIST VIEW */
            <div>
              {visibleFolders.length === 0 && filteredEntries.length === 0 && activeView === "folder" ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-[#9CA6B8]">
                  {pl
                    ? "Ten folder jest pusty. Przejdź na Pulpit i kliknij ⋮ na dokumencie, aby przenieść go tutaj."
                    : "This folder is empty. Go back to Desktop and use ⋮ on any document to move it here."}
                </div>
              ) : isTableView ? (
                <div className="overflow-x-auto rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#10141B]">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#141923] text-[11px] font-bold text-slate-500 dark:text-[#9CA6B8]">
                        <th className="w-9 px-3 py-2.5">
                          <input
                            type="checkbox"
                            aria-label={pl ? "Zaznacz wszystkie" : "Select all"}
                            checked={
                              filteredEntries.length > 0 &&
                              filteredEntries.every((e) => selectedIds.includes(e.id))
                            }
                            onChange={(e) =>
                              setSelectedIds(
                                e.target.checked ? filteredEntries.map((x) => x.id) : []
                              )
                            }
                            className="h-3.5 w-3.5 accent-amber-600"
                          />
                        </th>
                        <th className="px-3 py-2.5">{pl ? "Dokument / Nazwa" : "Document"}</th>
                        <th className="px-3 py-2.5">{pl ? "Typ" : "Type"}</th>
                        <th className="px-3 py-2.5">{pl ? "Szczegóły / Kwota / Data" : "Details"}</th>
                        <th className="px-3 py-2.5">{pl ? "Status" : "Status"}</th>
                        <th className="px-3 py-2.5 text-right">{pl ? "Akcje" : "Actions"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                      {filteredEntries.map((entry) => {
                        const entryStatus = deskMeta.statuses[entry.id] ?? "none";
                        const canDup =
                          entry.shortcut?.sourceKind === "invoice" ||
                          entry.shortcut?.sourceKind === "offer";
                        return (
                          <tr
                            key={entry.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-[#161C27] transition-colors"
                          >
                            <td className="px-3 py-2.5">
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(entry.id)}
                                onChange={() => handleToggleSelect(entry.id)}
                                aria-label={pl ? `Zaznacz ${entry.title}` : `Select ${entry.title}`}
                                className="h-3.5 w-3.5 accent-amber-600"
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleTogglePin(entry.id)}
                                  aria-label={pl ? "Przypnij" : "Pin"}
                                  className="text-slate-300 dark:text-white/25 hover:text-amber-500 dark:hover:text-[#E4AB52]"
                                >
                                  <Star
                                    className={`h-3.5 w-3.5 ${
                                      entry.pinned
                                        ? "fill-amber-500 text-amber-500 dark:fill-[#E4AB52] dark:text-[#E4AB52]"
                                        : ""
                                    }`}
                                  />
                                </button>
                                <Link
                                  href={entry.href}
                                  className="font-bold text-slate-900 dark:text-[#F4F5F7] hover:text-amber-700 dark:hover:text-[#F5DCAB] truncate max-w-[240px]"
                                >
                                  {entry.title}
                                </Link>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-[11px] font-semibold text-slate-500 dark:text-[#9CA6B8]">
                              {entry.badgeText}
                            </td>
                            <td className="px-3 py-2.5 text-[11px] text-slate-600 dark:text-[#A7B1C2] tabular-nums">
                              {entry.subtitle}
                            </td>
                            <td className="px-3 py-2.5">
                              <select
                                aria-label={`${pl ? "Status dla" : "Status for"} ${entry.title}`}
                                value={entryStatus}
                                onChange={(e) =>
                                  handleSetItemStatus(entry.id, e.target.value as DeskDocStatus)
                                }
                                className="rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#DCE2EC]"
                              >
                                {DESK_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.id} value={opt.id}>
                                    {pl ? opt.labelPl : opt.labelEn}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <Link
                                  href={entry.href}
                                  className="rounded-lg border border-slate-200 dark:border-white/12 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#DCE2EC] hover:border-amber-400"
                                >
                                  {pl ? "Otwórz" : "Open"}
                                </Link>
                                {canDup && (
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicateEntry(entry)}
                                    title={pl ? "Powiel na nowy miesiąc" : "Duplicate"}
                                    className="rounded-lg border border-slate-200 dark:border-white/12 p-1 text-slate-500 dark:text-[#9CA6B8] hover:text-amber-700 dark:hover:text-[#F5DCAB]"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleMoveEntryToTrash(entry)}
                                  title={pl ? "Do kosza" : "Move to trash"}
                                  className="rounded-lg border border-slate-200 dark:border-white/12 p-1 text-slate-400 hover:border-red-300 hover:text-red-600 dark:hover:text-red-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div
                  className={
                    config.layout === "cards"
                      ? "grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7"
                      : "grid grid-cols-1 gap-2 sm:grid-cols-2"
                  }
                >
                  {/* User Folders */}
                  {visibleFolders.map((folder) => (
                    <DesktopFileIcon
                      key={folder.id}
                      id={folder.id}
                      title={folder.name}
                      subtitle={
                        pl
                          ? `${folderCounts[folder.id] || 0} plików`
                          : `${folderCounts[folder.id] || 0} files`
                      }
                      glyph={{
                        type: "folder",
                        color: folder.color,
                        count: folderCounts[folder.id] || 0,
                      }}
                      layout={config.layout}
                      pl={pl}
                      folders={config.folders}
                      currentFolderId={null}
                      draggable={!isTouchDevice}
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", folder.id)}
                      onDropTarget={(draggedId) =>
                        updateConfig((prev) => moveItemToFolder(prev, draggedId, folder.id))
                      }
                      onOpen={() => {
                        setActiveFolderId(folder.id);
                        setActiveView("folder");
                      }}
                      onRename={(nextName) =>
                        updateConfig((prev) => renameWorkspaceItem(prev, folder.id, nextName))
                      }
                      onMoveToTrash={() => {
                        updateConfig((prev) => moveFolderToTrash(prev, folder.id));
                        flash(
                          pl ? `Folder „${folder.name}” przeniesiony do kosza` : `Moved folder to Trash`,
                          folder.id
                        );
                      }}
                    />
                  ))}

                  {/* Folder Notepad (Bloknot) Icons */}
                  {visibleNotes.map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => setActiveNoteId(note.id)}
                      className={`group flex flex-col items-center justify-start rounded-2xl border border-amber-200/80 bg-amber-50/45 p-3 text-center transition-all hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-50 hover:shadow-sm cursor-pointer ${
                        config.layout === "compact" ? "flex-row gap-3 text-left py-2.5" : "min-h-[116px]"
                      }`}
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/80 bg-white text-amber-600 shadow-2xs group-hover:scale-105 transition-transform">
                        <StickyNote className="h-6 w-6" />
                      </div>
                      <div className={config.layout === "compact" ? "min-w-0 flex-1" : "mt-2 w-full min-w-0"}>
                        <div className="line-clamp-2 text-xs font-extrabold text-slate-900 leading-snug">
                          {note.title}
                        </div>
                        <div className="mt-0.5 truncate text-[10.5px] text-slate-500">
                          {note.content.trim()
                            ? note.content.trim().slice(0, 42)
                            : pl
                              ? "Notatnik (pusty)"
                              : "Notepad (empty)"}
                        </div>
                      </div>
                    </button>
                  ))}

                  {/* Document / Template / Calculator / Custom Icons */}
                  {filteredEntries.map((entry) => {
                    const entryStatus = deskMeta.statuses[entry.id] ?? "none";
                    const statusMeta = getDeskStatusMeta(entryStatus);
                    const canDup =
                      entry.shortcut?.sourceKind === "invoice" ||
                      entry.shortcut?.sourceKind === "offer";
                    return (
                      <DesktopFileIcon
                        key={entry.id}
                        id={entry.id}
                        title={entry.title}
                        subtitle={entry.subtitle}
                        href={entry.href}
                        external={entry.external}
                        pinned={entry.pinned}
                        onTogglePin={() => handleTogglePin(entry.id)}
                        onDuplicate={canDup ? () => handleDuplicateEntry(entry) : undefined}
                        selected={selectedIdSet.has(entry.id)}
                        onToggleSelect={() => handleToggleSelect(entry.id)}
                        statusLabel={
                          entryStatus !== "none"
                            ? pl
                              ? statusMeta.labelPl
                              : statusMeta.labelEn
                            : undefined
                        }
                        statusDotClass={entryStatus !== "none" ? statusMeta.dotClass : undefined}
                        glyph={{
                          type: "document",
                          sourceKind: entry.shortcut?.sourceKind,
                          icon: entry.customTile?.icon ?? entry.pinnedTool?.icon,
                          accentColor: entry.accentColor,
                          badgeText: entry.badgeText,
                        }}
                        layout={config.layout}
                        pl={pl}
                        folders={config.folders}
                        currentFolderId={activeFolderId}
                        draggable={!isTouchDevice}
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", entry.id)}
                        onQuickLook={() => setQuickLookEntryId(entry.id)}
                        onRename={(nextName) =>
                          updateConfig((prev) => renameWorkspaceItem(prev, entry.id, nextName))
                        }
                        onMoveToFolder={(targetFolderId) =>
                          updateConfig((prev) => moveItemToFolder(prev, entry.id, targetFolderId))
                        }
                        onMoveToTrash={() => handleMoveEntryToTrash(entry)}
                      />
                    );
                  })}

                  {/* Windows / macOS Recycle Bin / Kosz Icon directly on Root Desktop */}
                  {activeView === "desktop" && activeFilter === "all" && !searchQuery.trim() && (
                    <DesktopFileIcon
                      id="desktop-trash-icon"
                      testId="desktop-trash-icon"
                      title={pl ? "Kosz" : "Trash"}
                      subtitle={
                        trashCount > 0
                          ? pl
                            ? `${trashCount} elem.`
                            : `${trashCount} items`
                          : pl
                            ? "Pusty"
                            : "Empty"
                      }
                      glyph={{ type: "trash", count: trashCount }}
                      layout={config.layout}
                      pl={pl}
                      folders={config.folders}
                      currentFolderId={null}
                      onOpen={() => {
                        setActiveView("trash");
                        setActiveFolderId(null);
                      }}
                      onDropTarget={handleTrashById}
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Rebuilt Clean 3-Tab Desk Settings Drawer */}
          {isEditing && (
            <div
              data-testid="workspace-editor-drawer"
              className="mt-5 space-y-4 border-t border-slate-200/80 pt-5 animate-fade-in"
            >
              {/* Clean 3-Tab Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                  {(
                    [
                      { id: "view", pl: "Wygląd i widok", en: "Appearance & View" },
                      { id: "backup", pl: "Kopia i eksport", en: "Backup & Export" },
                      { id: "advanced", pl: "Zaawansowane", en: "Advanced" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSettingsTab(tab.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        settingsTab === tab.id
                          ? "bg-slate-950 text-white shadow-2xs"
                          : "text-slate-600 hover:text-slate-950"
                      }`}
                    >
                      {pl ? tab.pl : tab.en}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView(activeView === "trash" ? "desktop" : "trash");
                    setActiveFolderId(null);
                    setIsEditing(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 text-slate-500" />
                  <span>{pl ? "Otwórz Kosz" : "Open Trash"}</span>
                  <span className="tabular-nums text-slate-400">({trashCount})</span>
                </button>
              </div>

              {settingsTab === "view" && (
                <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 sm:grid-cols-2 lg:grid-cols-3">
                  {/* View Mode: Ikony / Lista / Tabela */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-800">
                      {pl ? "Sposób wyświetlania" : "Display layout"}
                    </div>
                    <div className="inline-flex w-full items-center rounded-xl border border-slate-200 bg-white p-1">
                      <button
                        type="button"
                        onClick={() => {
                          updateConfig((prev) => ({ ...prev, layout: "cards" }));
                          setDeskMeta((prev) => {
                            const next = { ...prev, viewMode: "grid" as const };
                            saveDeskMeta(next);
                            return next;
                          });
                        }}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          !isTableView && config.layout === "cards"
                            ? "bg-slate-950 text-white"
                            : "text-slate-600 hover:text-slate-950"
                        }`}
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                        {pl ? "Ikony" : "Icons"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateConfig((prev) => ({ ...prev, layout: "compact" }));
                          setDeskMeta((prev) => {
                            const next = { ...prev, viewMode: "grid" as const };
                            saveDeskMeta(next);
                            return next;
                          });
                        }}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          !isTableView && config.layout === "compact"
                            ? "bg-slate-950 text-white"
                            : "text-slate-600 hover:text-slate-950"
                        }`}
                      >
                        <List className="h-3.5 w-3.5" />
                        {pl ? "Lista" : "List"}
                      </button>
                      <button
                        type="button"
                        data-testid="workspace-table-view-btn"
                        onClick={() => {
                          setDeskMeta((prev) => {
                            const next = { ...prev, viewMode: "table" as const };
                            saveDeskMeta(next);
                            return next;
                          });
                        }}
                        className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          isTableView
                            ? "bg-slate-950 text-white"
                            : "text-slate-600 hover:text-slate-950"
                        }`}
                      >
                        <Table2 className="h-3.5 w-3.5" />
                        {pl ? "Tabela" : "Table"}
                      </button>
                    </div>
                  </div>

                  {/* Icon Size: Standardowy / Duże ikony A+ */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-800">
                      {pl ? "Rozmiar ikon i napisów" : "Icon & label size"}
                    </div>
                    <div className="inline-flex w-full items-center rounded-xl border border-slate-200 bg-white p-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (largeIcons) toggleLargeIcons();
                        }}
                        className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          !largeIcons
                            ? "bg-slate-950 text-white"
                            : "text-slate-600 hover:text-slate-950"
                        }`}
                      >
                        {pl ? "Standardowy" : "Standard"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!largeIcons) toggleLargeIcons();
                        }}
                        className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          largeIcons
                            ? "bg-amber-500 text-slate-950"
                            : "text-slate-600 hover:text-slate-950"
                        }`}
                      >
                        {pl ? "A+ Duże ikony" : "A+ Large"}
                      </button>
                    </div>
                  </div>

                  {/* Desk Title + Auto-save */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      {pl ? "Nazwa Twojego biurka" : "Workspace title"}
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={config.deskTitle}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, deskTitle: e.target.value }))
                      }
                      placeholder={pl ? "np. Biuro Remontowe Jana" : "e.g. John's Studio Desk"}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                </div>
              )}

              {settingsTab === "backup" && (
                <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEncryptedModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-50/90 px-3 py-2 text-xs font-bold text-amber-950 hover:bg-amber-100/80 whitespace-nowrap cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {pl ? "Szyfrowany sejf (.calcupdf) - zalecane" : "Encrypted vault (.calcupdf) - recommended"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void handleExportBackup();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {pl ? "Kopia JSON (nieszyfrowana)" : "JSON backup (plaintext)"}
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {pl ? "Importuj kopię" : "Import backup"}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.calcupdf"
                    onChange={handleImportBackup}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => handleExportSalesCsv(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                    {pl ? "Rejestr sprzedaży CSV" : "Sales CSV"}
                  </button>

                  <button
                    type="button"
                    onClick={handleExportContractorsCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {pl ? "Kontrahenci CSV" : "Export CSV"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      updateConfig((prev) => ({
                        ...prev,
                        showSavedShortcuts: !prev.showSavedShortcuts,
                      }))
                    }
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      config.showSavedShortcuts
                        ? "border-amber-300 bg-amber-50 text-amber-950"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    {pl ? "Auto-zapis prac" : "Auto-save work"}:{" "}
                    {config.showSavedShortcuts ? (pl ? "Wł." : "On") : pl ? "Wył." : "Off"}
                  </button>
                  </div>

                  <p className="text-[11px] leading-relaxed text-slate-600">
                    {pl
                      ? "Kopia eksportuje wyłącznie dane pracy (dokumenty, oferty, faktury, kontrahentów, katalog, dane firmy i układ Biurka). Klucze API, hasła, tokeny i dane techniczne są zawsze wykluczane. Kopia JSON (nieszyfrowana) zawiera dane firmowe/osobowe jawnym tekstem - do przenoszenia między urządzeniami zalecamy szyfrowany sejf (.calcupdf)."
                      : "Backups export only workspace data (documents, quotes, invoices, contractors, catalog, company profile, and Desk layout). API keys, passwords, tokens, and technical settings are always excluded. Plaintext JSON backups contain readable business/personal data - for transfers we recommend the encrypted .calcupdf vault."}
                  </p>

                  {stagedPlainRestore && (
                    <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-950">
                      <p className="font-bold">
                        {pl
                          ? `Kopia v${stagedPlainRestore.schemaVersion ?? 1} zweryfikowana - gotowa do przywrócenia`
                          : `Backup v${stagedPlainRestore.schemaVersion ?? 1} verified - ready to restore`}
                      </p>
                      <p className="text-[11px] text-emerald-900">
                        {pl
                          ? `Sekcji: ${stagedPlainRestore.count} · Oferty: ${stagedPlainRestore.summary?.offersCount ?? 0} · Faktury: ${stagedPlainRestore.summary?.invoicesCount ?? 0} · Kontrahenci: ${stagedPlainRestore.summary?.contractorsCount ?? 0}`
                          : `Sections: ${stagedPlainRestore.count} · Quotes: ${stagedPlainRestore.summary?.offersCount ?? 0} · Invoices: ${stagedPlainRestore.summary?.invoicesCount ?? 0} · Contractors: ${stagedPlainRestore.summary?.contractorsCount ?? 0}`}
                      </p>
                      {((stagedPlainRestore.skippedDisallowedKeysCount ?? 0) > 0 ||
                        (stagedPlainRestore.removedSecretsCount ?? 0) > 0) && (
                        <p className="text-[11px] font-semibold text-amber-800">
                          {pl
                            ? "Niektóre ustawienia techniczne zostały automatycznie pominięte ze względów bezpieczeństwa."
                            : "Some technical settings were automatically skipped for security reasons."}
                        </p>
                      )}
                      {stagedPlainRestore.isLegacyFormat && (
                        <p className="text-[11px] text-slate-700">
                          {pl
                            ? "Wykryto starszy format kopii - po przywróceniu zalecamy utworzenie nowej kopii v3 lub szyfrowanego sejfu .calcupdf."
                            : "Older backup format detected - we recommend saving a new v3 or encrypted .calcupdf backup after restoring."}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setPlainRestoreMode("merge")}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                            plainRestoreMode === "merge"
                              ? "border-slate-950 bg-slate-950 text-white"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          {pl ? "Scal z obecnymi" : "Merge with current"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPlainRestoreMode("replace")}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                            plainRestoreMode === "replace"
                              ? "border-amber-600 bg-amber-600 text-white"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          {pl ? "Zastąp dane Biurka" : "Replace Desk data"}
                        </button>
                        <div className="ml-auto flex gap-2">
                          <button
                            type="button"
                            onClick={() => setStagedPlainRestore(null)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            {pl ? "Anuluj" : "Cancel"}
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmPlainRestore}
                            className="rounded-lg bg-slate-950 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 cursor-pointer"
                          >
                            {pl ? "Zatwierdź i przywróć" : "Confirm & restore"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {settingsTab === "advanced" && (
                <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">

                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#DCE2EC] hover:border-slate-300 dark:hover:border-[#DFA44C]/40 hover:bg-slate-50 dark:hover:bg-[#19202D] whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {pl ? "Import CSV" : "Import CSV"}
                  </button>
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleImportContractorsCsv}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-semibold text-slate-600 dark:text-[#A7B1C2] hover:border-red-200 dark:hover:border-red-400/40 hover:bg-red-50 dark:hover:bg-red-500/12 hover:text-red-700 dark:hover:text-red-300 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {pl ? "Resetuj" : "Reset"}
                  </button>
                </div>

              {/* Row 1B: Browser Storage Usage Meter & Draft Cleanup */}
              {storageReport && (
                <div
                  data-testid="workspace-storage-meter"
                  className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#141923] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-[#F4F5F7]">
                      <HardDrive className="h-4 w-4 text-amber-600 dark:text-[#E4AB52] shrink-0" />
                      <span>
                        {pl
                          ? "Pamięć przeglądarki (localStorage + kopia IndexedDB)"
                          : "Browser storage (localStorage + IndexedDB vault)"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          storageReport.level === "critical"
                            ? "text-red-600 dark:text-red-400"
                            : storageReport.level === "warn"
                              ? "text-amber-700 dark:text-[#E4AB52]"
                              : "text-slate-700 dark:text-[#DCE2EC]"
                        }`}
                      >
                        {formatBytesLabel(storageReport.totalBytes)} /{" "}
                        {formatBytesLabel(storageReport.quotaBytes)} ({storageReport.percent}%)
                      </span>
                      <button
                        type="button"
                        onClick={handleClearDraftKeys}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#1A2130] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#DCE2EC] hover:border-amber-300 dark:hover:border-[#DFA44C]/40 hover:bg-amber-50 dark:hover:bg-[#DFA44C]/12 hover:text-amber-950 dark:hover:text-[#F5DCAB] whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3 text-slate-500 dark:text-[#9CA6B8]" />
                        {pl ? "Wyczyść tymczasowe szkice" : "Clear temp drafts"}
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.08]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        storageReport.level === "critical"
                          ? "bg-red-500"
                          : storageReport.level === "warn"
                            ? "bg-amber-500 dark:bg-[#DFA44C]"
                            : "bg-slate-800 dark:bg-[#DFA44C]"
                      }`}
                      style={{ width: `${Math.max(2, storageReport.percent)}%` }}
                    />
                  </div>
                  {storageReport.heaviestKeys.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                      {storageReport.heaviestKeys.slice(0, 3).map((item) => (
                        <span key={item.key} className="tabular-nums">
                          {humanizeStorageKey(item.key, pl)}:{" "}
                          <strong className="font-semibold text-slate-700 dark:text-[#DCE2EC]">
                            {formatBytesLabel(item.bytes)}
                          </strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Row 2: Optional Pin Tools */}
              <div>
                <div className="mb-2 text-xs font-bold text-slate-700 dark:text-[#DCE2EC]">
                  {pl
                    ? "Przypnij ulubione narzędzia jako ikony na biurko"
                    : "Pin favorite tools as desktop icons"}
                </div>
                <div className="flex flex-wrap gap-2">
                  {WORKSPACE_CATALOG.map((item) => {
                    const pinned = config.pinnedToolIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            pinnedToolIds: togglePinnedTool(prev.pinnedToolIds, item.id),
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                          pinned
                            ? "border-slate-900 dark:border-[#DFA44C] bg-slate-950 dark:bg-[#DFA44C] text-white dark:text-[#090B0F]"
                            : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] hover:border-slate-300 dark:hover:border-white/25 hover:text-slate-950 dark:hover:text-[#F4F5F7]"
                        }`}
                      >
                        {pinned ? (
                          <Check className="h-3.5 w-3.5 text-amber-400 dark:text-[#090B0F]" />
                        ) : (
                          <Plus className="h-3.5 w-3.5 text-slate-400 dark:text-[#8E98AB]" />
                        )}
                        <span>{pl ? item.labelPl : item.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 3: Program Custom Desktop Shortcut */}
              <form
                onSubmit={handleAddCustomTile}
                className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141923] p-4"
              >
                <div className="mb-3 flex items-center gap-2">
                  <Plus className="h-4 w-4 text-amber-600 dark:text-[#E4AB52]" />
                  <span className="text-xs font-bold text-slate-800 dark:text-[#F4F5F7]">
                    {pl
                      ? "Dodaj własną ikonę / skrót na biurko"
                      : "Add custom desktop shortcut"}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                  <div className="lg:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-[#9CA6B8]">
                      {pl ? "Nazwa ikony" : "Icon name"}
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={newLabel}
                      onChange={(e) => {
                        setNewLabel(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder={pl ? "np. Oferty B2B" : "e.g. Client Portal"}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1118] px-3 py-2 text-xs text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#7D879A]"
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-[#9CA6B8]">
                      {pl ? "Krótki podpis (opcjonalnie)" : "Short note (optional)"}
                    </label>
                    <input
                      type="text"
                      maxLength={56}
                      value={newSub}
                      onChange={(e) => setNewSub(e.target.value)}
                      placeholder={pl ? "np. Klienci stali" : "e.g. Regular clients"}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1118] px-3 py-2 text-xs text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#7D879A]"
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-[#9CA6B8]">
                      {pl ? "Adres URL lub ścieżka" : "Route or URL"}
                    </label>
                    <input
                      type="text"
                      value={newHref}
                      onChange={(e) => {
                        setNewHref(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="/generator-ofert"
                      className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1118] px-3 py-2 text-xs text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 dark:placeholder:text-[#7D879A]"
                    />
                  </div>
                  <div className="flex items-end gap-2 lg:col-span-3">
                    <select
                      aria-label={pl ? "Ikona" : "Icon"}
                      value={newIcon}
                      onChange={(e) => setNewIcon(e.target.value as WorkspaceIconKey)}
                      className="w-1/2 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1118] px-2.5 py-2 text-xs text-slate-800 dark:text-[#F4F5F7]"
                    >
                      {CUSTOM_ICONS.map((k) => (
                        <option key={k} value={k}>
                          {k.toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={pl ? "Kolor" : "Color"}
                      value={newAccent}
                      onChange={(e) => setNewAccent(e.target.value as WorkspaceAccent)}
                      className="w-1/2 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0D1118] px-2.5 py-2 text-xs text-slate-800 dark:text-[#F4F5F7]"
                    >
                      {FOLDER_COLORS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {pl ? c.labelPl : c.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {formError && (
                  <p className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">{formError}</p>
                )}
                <div className="mt-3 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 dark:bg-[#DFA44C] px-4 py-2 text-xs font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:bg-[#EFC073] whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5 text-amber-400 dark:text-[#090B0F]" />
                    <span>{pl ? "Dodaj ikonę na biurko" : "Add icon to Desktop"}</span>
                  </button>
                </div>
              </form>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Folder Bloknot (Notepad) Modal */}
      {activeNote && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeNote.title}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-3 sm:p-5 backdrop-blur-xs"
          onClick={() => setActiveNoteId(null)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-amber-100 bg-amber-50/70 px-5 py-3.5">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <StickyNote className="h-4 w-4 shrink-0 text-amber-600" />
                <input
                  type="text"
                  value={activeNote.title}
                  maxLength={60}
                  onChange={(e) =>
                    updateConfig((prev) =>
                      updateWorkspaceNote(prev, activeNote.id, { title: e.target.value })
                    )
                  }
                  placeholder={pl ? "Tytuł notatki..." : "Note title..."}
                  className="w-full bg-transparent text-sm font-extrabold text-slate-950 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setActiveNoteId(null)}
                aria-label={pl ? "Zamknij notatnik" : "Close notepad"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <textarea
                rows={9}
                value={activeNote.content}
                onChange={(e) =>
                  updateConfig((prev) =>
                    updateWorkspaceNote(prev, activeNote.id, { content: e.target.value })
                  )
                }
                placeholder={
                  pl
                    ? "Wpisz ustalenia z klientem, wymiary, adres budowy, NIP lub listę zadań dla tego folderu..."
                    : "Write client notes, measurements, site address, or checklist for this folder..."
                }
                className="w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-amber-400 focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    updateConfig((prev) => deleteWorkspaceNote(prev, activeNote.id));
                    setActiveNoteId(null);
                    flash(pl ? "Usunięto notatkę" : "Note deleted");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {pl ? "Usuń notatkę" : "Delete note"}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(activeNote.content);
                      flash(pl ? "Skopiowano treść notatki" : "Note copied");
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {pl ? "Kopiuj" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveNoteId(null)}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-950 px-4 py-1.5 font-bold text-white hover:bg-amber-600 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {pl ? "Gotowe" : "Done"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick-Look & Document Status Modal */}
      {quickLookEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={quickLookEntry.title}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 dark:bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setQuickLookEntryId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#DFA44C]/30 bg-white dark:bg-[#10141B] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-[#E4AB52]">
                  {quickLookEntry.badgeText}
                </div>
                <h3 className="mt-1 text-lg font-extrabold text-slate-950 dark:text-[#F6F5F2] break-words">
                  {quickLookEntry.title}
                </h3>
                {quickLookEntry.subtitle && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-[#A7B1C2]">
                    {quickLookEntry.subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setQuickLookEntryId(null)}
                aria-label={pl ? "Zamknij podgląd" : "Close quick look"}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#9CA6B8]">
                {pl ? "Status dokumentu" : "Document status"}
              </div>
              <div className="flex flex-wrap gap-2">
                {DESK_STATUS_OPTIONS.map((opt) => {
                  const active = (deskMeta.statuses[quickLookEntry.id] ?? "none") === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSetItemStatus(quickLookEntry.id, opt.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? "border-slate-950 dark:border-[#DFA44C] ring-1 ring-slate-950/20 dark:ring-[#DFA44C]/40 " + opt.badgeClass
                          : "border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] text-slate-600 dark:text-[#A7B1C2] hover:border-slate-300 dark:hover:border-white/25"
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${opt.dotClass}`} />
                      <span>{pl ? opt.labelPl : opt.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-white/[0.08] pt-4">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const target = quickLookEntry;
                    setQuickLookEntryId(null);
                    handleMoveEntryToTrash(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-400/30 bg-white dark:bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{pl ? "Do kosza" : "Trash"}</span>
                </button>
                {(quickLookEntry.shortcut?.sourceKind === "invoice" ||
                  quickLookEntry.shortcut?.sourceKind === "offer") && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = quickLookEntry;
                      setQuickLookEntryId(null);
                      handleDuplicateEntry(target);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#DCE2EC] hover:border-amber-400"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{pl ? "Powiel" : "Duplicate"}</span>
                  </button>
                )}
              </div>
              <Link
                href={quickLookEntry.href}
                onClick={() => setQuickLookEntryId(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E4AB52] dark:to-[#C98B32] px-4 py-2 text-xs font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:from-[#F0C173] dark:hover:to-[#DFA44C]"
              >
                <span>{pl ? "Otwórz dokument" : "Open document"}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* AES-GCM Encrypted Backup Modal (lazy-loaded on demand) */}
      {encryptedModalOpen && (
        <EncryptedBackupModal
          open={encryptedModalOpen}
          onClose={() => setEncryptedModalOpen(false)}
          pl={pl}
          onExported={() => {
            const nowIso = new Date().toISOString();
            markBackupExported(nowIso);
            flash(pl ? "Pobrano szyfrowany sejf .calcupdf (AES-256)" : "Downloaded encrypted .calcupdf vault");
          }}
          onRestored={(count, meta) => {
            setConfig(readStoredConfig());
            setShortcuts(loadWorkspaceShortcuts(lang));
            refreshStorageReport();
            notifyLocalCloudChange();
            const skipNote = meta?.skippedTechnical
              ? pl
                ? " · pominięto ustawienia techniczne"
                : " · technical settings skipped"
              : "";
            const legacyNote = meta?.legacyVersion
              ? pl
                ? " · zalecamy zapisanie nowej kopii"
                : " · consider saving a new backup"
              : "";
            flash(
              pl
                ? `Odszyfrowano i przywrócono ${count} sekcji Biurka${skipNote}${legacyNote}`
                : `Decrypted & restored ${count} workspace sections${skipNote}${legacyNote}`
            );
          }}
        />
      )}
    </section>
  );
}
