export type WorkspaceAccent = "amber" | "slate" | "blue" | "emerald" | "orange";
export type WorkspaceIconKey =
  | "offer"
  | "invoice"
  | "car"
  | "cmr"
  | "protocol"
  | "tiles"
  | "margin"
  | "paint"
  | "floor"
  | "fuel"
  | "house"
  | "salary"
  | "freelance"
  | "transport"
  | "link"
  | "star"
  | "briefcase";

export type WorkspaceLayout = "cards" | "compact";

export interface WorkspaceCatalogItem {
  id: string;
  labelPl: string;
  labelEn: string;
  subPl: string;
  subEn: string;
  href: string;
  icon: WorkspaceIconKey;
  accent: WorkspaceAccent;
  category: "doc" | "calc";
}

export interface CustomWorkspaceTile {
  id: string;
  label: string;
  sub: string;
  href: string;
  icon: WorkspaceIconKey;
  accent: WorkspaceAccent;
}

export interface WorkspaceFolder {
  id: string;
  name: string;
  color: WorkspaceAccent;
  parentId?: string | null;
  createdAt: string;
}

export interface WorkspaceNote {
  id: string;
  title: string;
  content: string;
  folderId: string | null;
  updatedAt: string;
}

export interface TrashedStorageRestore {
  storageKey: string;
  storageMode: "replace" | "prepend-array-item" | "pair" | "merge-map-entry";
  rawJson: string | null;
  mapKey?: string;
  secondaryStorageKey?: string;
  secondaryRawJson?: string | null;
}

export interface TrashedWorkspaceItem {
  id: string;
  kind: "shortcut" | "custom" | "pinned" | "folder";
  title: string;
  subtitle: string;
  href?: string;
  icon?: WorkspaceIconKey;
  accent?: WorkspaceAccent;
  folderId?: string | null;
  deletedAt: string;
  restorePayload?: {
    customTile?: CustomWorkspaceTile;
    pinnedToolId?: string;
    folder?: WorkspaceFolder;
    storageBackup?: TrashedStorageRestore;
  };
}

export interface WorkspaceConfig {
  version: 1;
  deskTitle: string;
  layout: WorkspaceLayout;
  pinnedToolIds: string[];
  customTiles: CustomWorkspaceTile[];
  folders: WorkspaceFolder[];
  notes?: WorkspaceNote[];
  customNames: Record<string, string>;
  itemFolders: Record<string, string>;
  trash: TrashedWorkspaceItem[];
  showNote: boolean;
  quickNote: string;
  showSavedShortcuts: boolean;
}

export const WORKSPACE_CONFIG_KEY = "calcupdf_workspace_config_v1";

export const WORKSPACE_CATALOG: readonly WorkspaceCatalogItem[] = [
  {
    id: "offer",
    labelPl: "Nowa Oferta A4",
    labelEn: "New A4 Quote",
    subPl: "Logo, znak wodny, PDF",
    subEn: "Logo, watermark, PDF",
    href: "/generator-ofert",
    icon: "offer",
    accent: "amber",
    category: "doc",
  },
  {
    id: "invoice",
    labelPl: "Faktura VAT",
    labelEn: "VAT Invoice",
    subPl: "9 typów dokumentów + KSeF",
    subEn: "9 document types + KSeF",
    href: "/generator-faktur",
    icon: "invoice",
    accent: "slate",
    category: "doc",
  },
  {
    id: "car",
    labelPl: "Umowa Auta",
    labelEn: "Car Contract",
    subPl: "Druk A4 do urzędu",
    subEn: "Vehicle sale A4 PDF",
    href: "/umowa-kupna-sprzedazy-samochodu",
    icon: "car",
    accent: "orange",
    category: "doc",
  },
  {
    id: "cmr",
    labelPl: "List CMR",
    labelEn: "CMR Note",
    subPl: "Transport i spedycja",
    subEn: "Freight waybill TSL",
    href: "/generator-cmr",
    icon: "cmr",
    accent: "blue",
    category: "doc",
  },
  {
    id: "protocol",
    labelPl: "Protokół odbioru",
    labelEn: "Handover Protocol",
    subPl: "Odbiór prac i usług",
    subEn: "Work sign-off A4",
    href: "/protokol-odbioru",
    icon: "protocol",
    accent: "slate",
    category: "doc",
  },
  {
    id: "tiles",
    labelPl: "Płytki 3D",
    labelEn: "3D Tiles",
    subPl: "Paczki, odpad, klej",
    subEn: "Boxes, waste, glue",
    href: "/kalkulator-plytek",
    icon: "tiles",
    accent: "amber",
    category: "calc",
  },
  {
    id: "margin",
    labelPl: "Marża i VAT",
    labelEn: "Margin & VAT",
    subPl: "Netto, brutto, zysk",
    subEn: "Net, gross, profit",
    href: "/kalkulator-marzy-vat",
    icon: "margin",
    accent: "slate",
    category: "calc",
  },
  {
    id: "paint",
    labelPl: "Kalkulator Farby",
    labelEn: "Paint Calc",
    subPl: "Ściany, sufit, litry",
    subEn: "Walls, ceiling, liters",
    href: "/kalkulator-farby",
    icon: "paint",
    accent: "blue",
    category: "calc",
  },
  {
    id: "floor",
    labelPl: "Panele podłogowe",
    labelEn: "Flooring Calc",
    subPl: "Paczki i podkład",
    subEn: "Packs & underlay",
    href: "/kalkulator-paneli",
    icon: "floor",
    accent: "orange",
    category: "calc",
  },
  {
    id: "fuel",
    labelPl: "Spalanie i EV",
    labelEn: "Fuel & EV Log",
    subPl: "Dziennik tankowań",
    subEn: "Monthly PDF log",
    href: "/kalkulator-spalania",
    icon: "fuel",
    accent: "amber",
    category: "calc",
  },
  {
    id: "house",
    labelPl: "Budowa domu",
    labelEn: "House Build",
    subPl: "Budżet 6 etapów",
    subEn: "6-stage budget PDF",
    href: "/kalkulator-budowy-domu",
    icon: "house",
    accent: "emerald",
    category: "calc",
  },
  {
    id: "salary",
    labelPl: "Wynagrodzenia PL",
    labelEn: "Poland Salary",
    subPl: "Brutto → Netto 2026",
    subEn: "Gross → Net ZUS/PIT",
    href: "/kalkulator-wynagrodzen",
    icon: "salary",
    accent: "emerald",
    category: "calc",
  },
  {
    id: "freelance",
    labelPl: "Stawka B2B",
    labelEn: "B2B Hourly Rate",
    subPl: "Wycena roboczogodziny",
    subEn: "Rate & profit calc",
    href: "/kalkulator-stawki-godzinowej",
    icon: "freelance",
    accent: "slate",
    category: "calc",
  },
  {
    id: "transport",
    labelPl: "Koszt transportu",
    labelEn: "Transport Cost",
    subPl: "Kilometrówka i fracht",
    subEn: "Freight per km",
    href: "/kalkulator-transportu",
    icon: "transport",
    accent: "blue",
    category: "calc",
  },
];

export const DEFAULT_WORKSPACE_CONFIG: WorkspaceConfig = {
  version: 1,
  deskTitle: "",
  layout: "cards",
  pinnedToolIds: [],
  customTiles: [],
  folders: [],
  customNames: {},
  itemFolders: {},
  trash: [],
  showNote: false,
  quickNote: "",
  showSavedShortcuts: true,
};

/**
 * Only allows internal app routes ("/...") or explicit https/http URLs.
 * Rejects javascript:, data:, vbscript:, or malformed strings.
 */
export function sanitizeWorkspaceHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isExternalHref(href: string): boolean {
  return href.startsWith("https://") || href.startsWith("http://");
}

/**
 * Moves an item inside an array by delta (-1 left, +1 right) safely.
 */
export function moveItemByDelta<T>(arr: readonly T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (index < 0 || index >= arr.length || target < 0 || target >= arr.length) {
    return [...arr];
  }
  const next = [...arr];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

/**
 * Toggles a tool id inside pinnedToolIds, preserving order when removing.
 */
export function togglePinnedTool(pinnedIds: readonly string[], toolId: string): string[] {
  const valid = WORKSPACE_CATALOG.some((c) => c.id === toolId);
  if (!valid) return [...pinnedIds];
  if (pinnedIds.includes(toolId)) {
    return pinnedIds.filter((id) => id !== toolId);
  }
  return [...pinnedIds, toolId];
}

export function createWorkspaceFolder(
  config: WorkspaceConfig,
  rawName: string,
  color: WorkspaceAccent = "amber",
  idOverride?: string,
  parentId: string | null = null
): WorkspaceConfig {
  const name = rawName.trim().slice(0, 36);
  if (!name) return config;
  const validParentId =
    parentId && config.folders.some((f) => f.id === parentId) ? parentId : null;
  const folder: WorkspaceFolder = {
    id: idOverride || `folder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    color,
    ...(validParentId ? { parentId: validParentId } : {}),
    createdAt: new Date().toISOString(),
  };
  return {
    ...config,
    folders: [...config.folders, folder].slice(0, 64),
  };
}

export function createWorkspaceNote(
  config: WorkspaceConfig,
  rawTitle: string,
  rawContent: string,
  folderId: string | null = null
): { config: WorkspaceConfig; note: WorkspaceNote } {
  const title = rawTitle.trim().slice(0, 60) || "Nowa notatka";
  const content = rawContent.slice(0, 10000);
  const validFolderId =
    folderId && config.folders.some((f) => f.id === folderId) ? folderId : null;
  const note: WorkspaceNote = {
    id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    content,
    folderId: validFolderId,
    updatedAt: new Date().toISOString(),
  };
  return {
    note,
    config: {
      ...config,
      notes: [note, ...(config.notes || [])].slice(0, 100),
    },
  };
}

export function updateWorkspaceNote(
  config: WorkspaceConfig,
  noteId: string,
  patch: { title?: string; content?: string; folderId?: string | null }
): WorkspaceConfig {
  const existing = config.notes || [];
  return {
    ...config,
    notes: existing.map((n) =>
      n.id === noteId
        ? {
            ...n,
            title:
              patch.title !== undefined
                ? patch.title.trim().slice(0, 60) || "Notatka"
                : n.title,
            content:
              patch.content !== undefined ? patch.content.slice(0, 10000) : n.content,
            folderId:
              patch.folderId !== undefined ? patch.folderId : n.folderId,
            updatedAt: new Date().toISOString(),
          }
        : n
    ),
  };
}

export function deleteWorkspaceNote(
  config: WorkspaceConfig,
  noteId: string
): WorkspaceConfig {
  return {
    ...config,
    notes: (config.notes || []).filter((n) => n.id !== noteId),
  };
}

export function renameWorkspaceItem(
  config: WorkspaceConfig,
  itemId: string,
  rawName: string
): WorkspaceConfig {
  const cleanName = rawName.trim().slice(0, 48);
  if (!cleanName || !itemId) return config;

  // Also sync customTile label & folder name if the ID matches directly
  const nextCustomTiles = config.customTiles.map((t) =>
    t.id === itemId ? { ...t, label: cleanName.slice(0, 40) } : t
  );
  const nextFolders = config.folders.map((f) =>
    f.id === itemId ? { ...f, name: cleanName.slice(0, 36) } : f
  );

  return {
    ...config,
    customTiles: nextCustomTiles,
    folders: nextFolders,
    customNames: {
      ...config.customNames,
      [itemId]: cleanName,
    },
  };
}

export function moveItemToFolder(
  config: WorkspaceConfig,
  itemId: string,
  folderId: string | null
): WorkspaceConfig {
  if (!itemId) return config;
  const nextItemFolders = { ...config.itemFolders };
  if (!folderId || !config.folders.some((f) => f.id === folderId)) {
    delete nextItemFolders[itemId];
  } else {
    nextItemFolders[itemId] = folderId;
  }
  return {
    ...config,
    itemFolders: nextItemFolders,
  };
}

export function moveFolderToTrash(
  config: WorkspaceConfig,
  folderId: string
): WorkspaceConfig {
  const folder = config.folders.find((f) => f.id === folderId);
  if (!folder) return config;

  const containedCount = Object.values(config.itemFolders).filter(
    (fid) => fid === folderId
  ).length;

  // Release any items inside the folder back onto the root Desktop safely
  const nextItemFolders: Record<string, string> = {};
  for (const [k, v] of Object.entries(config.itemFolders)) {
    if (v !== folderId) nextItemFolders[k] = v;
  }

  const trashEntry: TrashedWorkspaceItem = {
    id: folder.id,
    kind: "folder",
    title: folder.name,
    subtitle: `Folder (${containedCount})`,
    accent: folder.color,
    deletedAt: new Date().toISOString(),
    restorePayload: { folder },
  };

  return {
    ...config,
    folders: config.folders.filter((f) => f.id !== folderId),
    itemFolders: nextItemFolders,
    trash: [trashEntry, ...config.trash.filter((t) => t.id !== folder.id)].slice(0, 50),
  };
}

export function pushItemToTrash(
  config: WorkspaceConfig,
  item: TrashedWorkspaceItem
): WorkspaceConfig {
  let nextConfig = config;
  if (item.kind === "custom") {
    nextConfig = {
      ...nextConfig,
      customTiles: nextConfig.customTiles.filter((t) => t.id !== item.id),
    };
  } else if (item.kind === "pinned" && item.restorePayload?.pinnedToolId) {
    nextConfig = {
      ...nextConfig,
      pinnedToolIds: nextConfig.pinnedToolIds.filter(
        (id) => id !== item.restorePayload?.pinnedToolId
      ),
    };
  }
  return {
    ...nextConfig,
    trash: [item, ...nextConfig.trash.filter((t) => t.id !== item.id)].slice(0, 50),
  };
}

export function restoreTrashedItemFromConfig(
  config: WorkspaceConfig,
  trashId: string
): { nextConfig: WorkspaceConfig; restoredItem: TrashedWorkspaceItem | null } {
  const item = config.trash.find((t) => t.id === trashId);
  if (!item) return { nextConfig: config, restoredItem: null };

  let nextConfig: WorkspaceConfig = {
    ...config,
    trash: config.trash.filter((t) => t.id !== trashId),
  };

  if (item.kind === "custom" && item.restorePayload?.customTile) {
    const tile = item.restorePayload.customTile;
    nextConfig = {
      ...nextConfig,
      customTiles: [
        ...nextConfig.customTiles.filter((t) => t.id !== tile.id),
        tile,
      ].slice(0, 12),
    };
  } else if (item.kind === "pinned" && item.restorePayload?.pinnedToolId) {
    nextConfig = {
      ...nextConfig,
      pinnedToolIds: togglePinnedTool(
        nextConfig.pinnedToolIds.includes(item.restorePayload.pinnedToolId)
          ? nextConfig.pinnedToolIds
          : nextConfig.pinnedToolIds,
        item.restorePayload.pinnedToolId
      ),
    };
  } else if (item.kind === "folder" && item.restorePayload?.folder) {
    const folder = item.restorePayload.folder;
    if (!nextConfig.folders.some((f) => f.id === folder.id)) {
      nextConfig = {
        ...nextConfig,
        folders: [...nextConfig.folders, folder].slice(0, 16),
      };
    }
  }

  return { nextConfig, restoredItem: item };
}

export function deleteTrashedItemPermanently(
  config: WorkspaceConfig,
  trashId: string
): WorkspaceConfig {
  return {
    ...config,
    trash: config.trash.filter((t) => t.id !== trashId),
  };
}

export function emptyWorkspaceTrash(config: WorkspaceConfig): WorkspaceConfig {
  return {
    ...config,
    trash: [],
  };
}

const VALID_ACCENTS: readonly WorkspaceAccent[] = [
  "amber",
  "slate",
  "blue",
  "emerald",
  "orange",
];

const VALID_ICONS: readonly WorkspaceIconKey[] = [
  "offer",
  "invoice",
  "car",
  "cmr",
  "protocol",
  "tiles",
  "margin",
  "paint",
  "floor",
  "fuel",
  "house",
  "salary",
  "freelance",
  "transport",
  "link",
  "star",
  "briefcase",
];

/**
 * Validates and normalizes parsed JSON from localStorage or backup import.
 */
export function parseWorkspaceConfig(input: unknown): WorkspaceConfig {
  if (!input || typeof input !== "object") {
    return {
      ...DEFAULT_WORKSPACE_CONFIG,
      pinnedToolIds: [],
      customTiles: [],
      folders: [],
      customNames: {},
      itemFolders: {},
      trash: [],
    };
  }
  const raw = input as Partial<WorkspaceConfig>;
  const catalogSet = new Set(WORKSPACE_CATALOG.map((c) => c.id));

  const pinnedToolIds = Array.isArray(raw.pinnedToolIds)
    ? Array.from(
        new Set(
          raw.pinnedToolIds.filter(
            (id): id is string => typeof id === "string" && catalogSet.has(id)
          )
        )
      )
    : [];

  const customTiles: CustomWorkspaceTile[] = Array.isArray(raw.customTiles)
    ? raw.customTiles
        .map((t): CustomWorkspaceTile | null => {
          if (!t || typeof t !== "object") return null;
          const tile = t as Partial<CustomWorkspaceTile>;
          const label = typeof tile.label === "string" ? tile.label.trim().slice(0, 40) : "";
          const href = typeof tile.href === "string" ? sanitizeWorkspaceHref(tile.href) : null;
          if (!label || !href) return null;
          const sub = typeof tile.sub === "string" ? tile.sub.trim().slice(0, 56) : "";
          const id =
            typeof tile.id === "string" && tile.id.trim()
              ? tile.id.trim()
              : `custom-${label.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
          const accent = VALID_ACCENTS.includes(tile.accent as WorkspaceAccent)
            ? (tile.accent as WorkspaceAccent)
            : "amber";
          const icon = VALID_ICONS.includes(tile.icon as WorkspaceIconKey)
            ? (tile.icon as WorkspaceIconKey)
            : "link";
          return { id, label, sub, href, icon, accent };
        })
        .filter((t): t is CustomWorkspaceTile => t !== null)
        .slice(0, 12)
    : [];

  const folders: WorkspaceFolder[] = Array.isArray(raw.folders)
    ? raw.folders
        .map((f): WorkspaceFolder | null => {
          if (!f || typeof f !== "object") return null;
          const folder = f as Partial<WorkspaceFolder>;
          const name = typeof folder.name === "string" ? folder.name.trim().slice(0, 36) : "";
          const id = typeof folder.id === "string" && folder.id.trim() ? folder.id.trim() : "";
          if (!name || !id) return null;
          const color = VALID_ACCENTS.includes(folder.color as WorkspaceAccent)
            ? (folder.color as WorkspaceAccent)
            : "amber";
          const createdAt =
            typeof folder.createdAt === "string"
              ? folder.createdAt
              : new Date().toISOString();
          const parentId =
            typeof folder.parentId === "string" && folder.parentId.trim()
              ? folder.parentId.trim()
              : undefined;
          return parentId
            ? { id, name, color, parentId, createdAt }
            : { id, name, color, createdAt };
        })
        .filter((f): f is WorkspaceFolder => f !== null)
        .slice(0, 64)
    : [];

  const validFolderIds = new Set(folders.map((f) => f.id));

  const notes: WorkspaceNote[] = Array.isArray(raw.notes)
    ? raw.notes
        .map((n): WorkspaceNote | null => {
          if (!n || typeof n !== "object") return null;
          const note = n as Partial<WorkspaceNote>;
          const id = typeof note.id === "string" && note.id.trim() ? note.id.trim() : "";
          if (!id) return null;
          const title =
            typeof note.title === "string" && note.title.trim()
              ? note.title.trim().slice(0, 60)
              : "Notatka";
          const content =
            typeof note.content === "string" ? note.content.slice(0, 10000) : "";
          const folderId =
            typeof note.folderId === "string" && validFolderIds.has(note.folderId)
              ? note.folderId
              : null;
          const updatedAt =
            typeof note.updatedAt === "string"
              ? note.updatedAt
              : new Date().toISOString();
          return { id, title, content, folderId, updatedAt };
        })
        .filter((n): n is WorkspaceNote => n !== null)
        .slice(0, 100)
    : [];

  const customNames: Record<string, string> = {};
  if (raw.customNames && typeof raw.customNames === "object") {
    for (const [k, v] of Object.entries(raw.customNames)) {
      if (typeof k === "string" && typeof v === "string" && v.trim()) {
        customNames[k] = v.trim().slice(0, 48);
      }
    }
  }

  const itemFolders: Record<string, string> = {};
  if (raw.itemFolders && typeof raw.itemFolders === "object") {
    for (const [k, v] of Object.entries(raw.itemFolders)) {
      if (typeof k === "string" && typeof v === "string" && validFolderIds.has(v)) {
        itemFolders[k] = v;
      }
    }
  }

  const trash: TrashedWorkspaceItem[] = Array.isArray(raw.trash)
    ? raw.trash
        .map((entry): TrashedWorkspaceItem | null => {
          if (!entry || typeof entry !== "object") return null;
          const t = entry as Partial<TrashedWorkspaceItem>;
          if (typeof t.id !== "string" || !t.id.trim()) return null;
          if (
            t.kind !== "shortcut" &&
            t.kind !== "custom" &&
            t.kind !== "pinned" &&
            t.kind !== "folder"
          ) {
            return null;
          }
          const title = typeof t.title === "string" ? t.title.trim().slice(0, 48) : "Dokument";
          const subtitle = typeof t.subtitle === "string" ? t.subtitle.slice(0, 80) : "";
          return {
            id: t.id,
            kind: t.kind,
            title: title || "Dokument",
            subtitle,
            href: typeof t.href === "string" ? sanitizeWorkspaceHref(t.href) ?? undefined : undefined,
            icon: VALID_ICONS.includes(t.icon as WorkspaceIconKey) ? t.icon : undefined,
            accent: VALID_ACCENTS.includes(t.accent as WorkspaceAccent) ? t.accent : undefined,
            folderId: typeof t.folderId === "string" ? t.folderId : null,
            deletedAt: typeof t.deletedAt === "string" ? t.deletedAt : new Date().toISOString(),
            restorePayload: t.restorePayload,
          };
        })
        .filter((t): t is TrashedWorkspaceItem => t !== null)
        .slice(0, 50)
    : [];

  return {
    version: 1,
    deskTitle: typeof raw.deskTitle === "string" ? raw.deskTitle.slice(0, 40) : "",
    layout: raw.layout === "compact" ? "compact" : "cards",
    pinnedToolIds,
    customTiles,
    folders,
    notes,
    customNames,
    itemFolders,
    trash,
    showNote: Boolean(raw.showNote),
    quickNote: typeof raw.quickNote === "string" ? raw.quickNote.slice(0, 1200) : "",
    showSavedShortcuts: raw.showSavedShortcuts !== false,
  };
}
