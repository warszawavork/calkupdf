import {
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_DEFAULT_STYLE_ID,
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";
import { STORAGE_KEY_INVOICE_HISTORY } from "@/types/invoice";
import {
  CATALOG_ITEMS_STORAGE_KEY,
  SELLER_PROFILES_STORAGE_KEY,
} from "./catalog";
import {
  ACTIVE_EMPLOYEE_ID_STORAGE_KEY,
  COMPANY_AUTO_APPLY_STORAGE_KEY,
  COMPANY_EMPLOYEES_STORAGE_KEY,
} from "./companyTeam";
import { CONTRACTORS_STORAGE_KEY } from "./contractors";
import { STAMP_STORAGE_KEY } from "./stampGenerator";
import { parseWorkspaceConfig, WORKSPACE_CONFIG_KEY } from "./workspaceConfig";
import { DESK_META_STORAGE_KEY } from "./workspaceDesk";
import {
  CALC_SAVED_RESULTS_KEY,
  CAR_PROFILE_STORAGE_KEY,
  CMR_PROFILE_STORAGE_KEY,
  CONFIGURATOR_SAVED_KEY,
  FUEL_LOG_STORAGE_KEY,
  HOUSE_BUDGET_STORAGE_KEY,
  INVOICE_DRAFT_STORAGE_KEY,
  LEGACY_CAR_PROFILE_STORAGE_KEY,
  MY_CAR_STORAGE_KEY,
  OFFER_DRAFT_STORAGE_KEY,
  PL_DOC_DRAFTS_STORAGE_KEY,
  PROTOCOL_DRAFT_STORAGE_KEY,
} from "./workspaceShortcuts";

export const CMR_ROUTES_STORAGE_KEY = "calcupdf_cmr_routes_v1";

export const CLOUD_LAST_SYNC_AT_KEY = "calcupdf_cloud_last_sync_at";
export const CLOUD_LAST_HASH_KEY = "calcupdf_cloud_last_hash_v1";
export const CLOUD_PENDING_PUSH_KEY = "calcupdf_cloud_pending_push_v1";
export const CLOUD_CLIENT_ID_KEY = "calcupdf_cloud_client_id_v1";

export const MAX_FIRESTORE_DOC_BYTES = 880_000; // Safe margin under 1 MiB Firestore cap
export const MAX_SINGLE_DOC_CHARS = 350_000;
export const CLOUD_SYNC_SCHEMA_VERSION = 2;

export const CORE_SYNCED_KEYS: readonly string[] = [
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
  STORAGE_KEY_DEFAULT_STYLE_ID,
  COMPANY_EMPLOYEES_STORAGE_KEY,
  ACTIVE_EMPLOYEE_ID_STORAGE_KEY,
  CATALOG_ITEMS_STORAGE_KEY,
  COMPANY_AUTO_APPLY_STORAGE_KEY,
  WORKSPACE_CONFIG_KEY,
];

/**
 * All user business records & active drafts synced inside `workspaceDocuments`.
 * Ordered from highest importance (kept longest under budget pressure) to lowest.
 */
export const SYNCED_DOCUMENT_KEYS: readonly string[] = [
  CONTRACTORS_STORAGE_KEY,
  SELLER_PROFILES_STORAGE_KEY,
  STAMP_STORAGE_KEY,
  DESK_META_STORAGE_KEY,
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_INVOICE_HISTORY,
  CMR_PROFILE_STORAGE_KEY,
  CMR_ROUTES_STORAGE_KEY,
  MY_CAR_STORAGE_KEY,
  CAR_PROFILE_STORAGE_KEY,
  LEGACY_CAR_PROFILE_STORAGE_KEY,
  FUEL_LOG_STORAGE_KEY,
  HOUSE_BUDGET_STORAGE_KEY,
  CALC_SAVED_RESULTS_KEY,
  CONFIGURATOR_SAVED_KEY,
  OFFER_DRAFT_STORAGE_KEY,
  INVOICE_DRAFT_STORAGE_KEY,
  PROTOCOL_DRAFT_STORAGE_KEY,
  PL_DOC_DRAFTS_STORAGE_KEY,
];

const DRAFT_DROP_PRIORITY_KEYS: readonly string[] = [
  PL_DOC_DRAFTS_STORAGE_KEY,
  PROTOCOL_DRAFT_STORAGE_KEY,
  INVOICE_DRAFT_STORAGE_KEY,
  OFFER_DRAFT_STORAGE_KEY,
];

const TRIMMABLE_ARRAY_DOC_KEYS: readonly string[] = [
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_INVOICE_HISTORY,
  FUEL_LOG_STORAGE_KEY,
  CALC_SAVED_RESULTS_KEY,
  CONFIGURATOR_SAVED_KEY,
];

export const ALL_SYNCED_STORAGE_KEYS: ReadonlySet<string> = new Set<string>([
  ...CORE_SYNCED_KEYS,
  ...SYNCED_DOCUMENT_KEYS,
]);

/**
 * Strict allowlist: returns true ONLY for keys that belong in the cloud profile.
 * Prevents language, cookie consent, PWA prompt, chunk-reload, or one-shot transfer
 * keys from ever triggering unnecessary Firestore writes.
 */
export function isSyncableStorageKey(key: string): boolean {
  return ALL_SYNCED_STORAGE_KEYS.has(key);
}

export interface CloudWorkspaceDeskSnapshot {
  deskTitle: string;
  layout?: "cards" | "compact";
  pinnedToolIds?: string[];
  folders: unknown[];
  notes: unknown[];
  customTiles?: unknown[];
  itemFolders: Record<string, string>;
  customNames: Record<string, string>;
  trash?: unknown[];
  showNote?: boolean;
  quickNote?: string;
  showSavedShortcuts?: boolean;
}

export interface CloudSyncMeta {
  version: number;
  contentHash: string;
  clientId: string;
  docCount: number;
  omittedForBudget?: string[];
}

export interface CloudCompanyPayload {
  company: unknown | null;
  style: unknown | null;
  savedStyles: unknown[];
  defaultStyleId: string | null;
  employees: unknown[];
  activeEmployeeId: string | null;
  catalog: unknown[];
  autoApplyPrefs?: unknown | null;
  workspaceDesk?: CloudWorkspaceDeskSnapshot | null;
  workspaceDocuments?: Record<string, string> | null;
  syncMeta?: CloudSyncMeta;
  updatedAt: string;
  approxBytes: number;
}

export type StorageMap = Record<string, string | null | undefined>;

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function measureUtf8Bytes(text: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).length;
  }
  if (typeof Blob !== "undefined") {
    return new Blob([text]).size;
  }
  return text.length;
}

/**
 * Strips heavy duplicate base64 data URLs (> 12 KB) from saved document histories/drafts
 * before uploading to Firestore. Company logo, watermark & stamps are already synced once
 * in `style` / `savedStyles` / `employees`, so stripping duplicates shrinks 1 MB histories to ~20 KB.
 */
export function stripHeavyBase64ForCloud(rawJson: string): string {
  if (!rawJson.includes("data:image/")) return rawJson;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    const walk = (node: unknown): unknown => {
      if (typeof node === "string") {
        if (node.startsWith("data:image/") && node.length > 12_000) {
          return "";
        }
        return node;
      }
      if (Array.isArray(node)) {
        return node.map(walk);
      }
      if (node && typeof node === "object") {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
          out[k] = walk(v);
        }
        return out;
      }
      return node;
    };
    return JSON.stringify(walk(parsed));
  } catch {
    return rawJson;
  }
}

function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) {
        sorted[key] = canonicalizeValue(v);
      }
    }
    return sorted;
  }
  return value;
}

/**
 * Deterministic 64-bit hex hash (dual FNV-1a) of the semantic content of a cloud payload,
 * ignoring volatile metadata (`updatedAt`, `approxBytes`, `syncMeta`).
 * Guarantees identical states never burn Firestore write quota.
 */
export function computePayloadContentHash(
  payload: Pick<
    CloudCompanyPayload,
    | "company"
    | "style"
    | "savedStyles"
    | "defaultStyleId"
    | "employees"
    | "activeEmployeeId"
    | "catalog"
    | "autoApplyPrefs"
    | "workspaceDesk"
    | "workspaceDocuments"
  >
): string {
  const canonical = JSON.stringify(
    canonicalizeValue({
      company: payload.company ?? null,
      style: payload.style ?? null,
      savedStyles: Array.isArray(payload.savedStyles) ? payload.savedStyles : [],
      defaultStyleId: payload.defaultStyleId ?? null,
      employees: Array.isArray(payload.employees) ? payload.employees : [],
      activeEmployeeId: payload.activeEmployeeId ?? null,
      catalog: Array.isArray(payload.catalog) ? payload.catalog : [],
      autoApplyPrefs: payload.autoApplyPrefs ?? null,
      workspaceDesk: payload.workspaceDesk ?? null,
      workspaceDocuments: payload.workspaceDocuments ?? {},
    })
  );

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i++) {
    const c = canonical.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0")
  );
}

/**
 * Returns true if the payload contains at least one meaningful user-created record
 * (prevents an empty browser from overwriting an existing cloud profile on sign-in,
 * and allows first-time login with local work to auto-push immediately).
 */
export function hasMeaningfulLocalData(payload: CloudCompanyPayload): boolean {
  if (payload.company && typeof payload.company === "object") {
    if (Object.keys(payload.company as Record<string, unknown>).length > 0) return true;
  }
  if (payload.style && typeof payload.style === "object") {
    if (Object.keys(payload.style as Record<string, unknown>).length > 0) return true;
  }
  if (Array.isArray(payload.savedStyles) && payload.savedStyles.length > 0) return true;
  if (Array.isArray(payload.employees) && payload.employees.length > 0) return true;
  if (Array.isArray(payload.catalog) && payload.catalog.length > 0) return true;
  if (payload.defaultStyleId || payload.activeEmployeeId) return true;
  if (payload.autoApplyPrefs && typeof payload.autoApplyPrefs === "object") return true;

  if (payload.workspaceDesk) {
    const d = payload.workspaceDesk;
    if (
      d.deskTitle?.trim() ||
      (Array.isArray(d.folders) && d.folders.length > 0) ||
      (Array.isArray(d.notes) && d.notes.length > 0) ||
      (Array.isArray(d.customTiles) && d.customTiles.length > 0) ||
      (Array.isArray(d.pinnedToolIds) && d.pinnedToolIds.length > 0) ||
      (Array.isArray(d.trash) && d.trash.length > 0) ||
      (d.quickNote && d.quickNote.trim().length > 0) ||
      Object.keys(d.itemFolders || {}).length > 0 ||
      Object.keys(d.customNames || {}).length > 0
    ) {
      return true;
    }
  }

  if (payload.workspaceDocuments && Object.keys(payload.workspaceDocuments).length > 0) {
    return true;
  }

  return false;
}

function tryTrimJsonArray(rawJson: string, maxItems: number): string | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed) || parsed.length <= maxItems) return null;
    return JSON.stringify(parsed.slice(0, maxItems));
  } catch {
    return null;
  }
}

/**
 * Recursively strips `undefined` object keys (and converts non-finite numbers or
 * `undefined` array slots to `null`) so Firestore `setDoc()` can never reject a payload
 * with "Unsupported field value: undefined".
 */
export function sanitizeForFirestore<T>(value: T): T {
  if (value === null || value === undefined) {
    return null as unknown as T;
  }
  if (typeof value === "number") {
    return (Number.isFinite(value) ? value : null) as unknown as T;
  }
  if (typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) =>
      item === undefined ? null : sanitizeForFirestore(item)
    ) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v === undefined || typeof v === "function" || typeof v === "symbol") {
      continue;
    }
    out[k] = sanitizeForFirestore(v);
  }
  return out as T;
}

function stripHeavyBase64FromObject<T>(value: T, maxLen = 24_000): T {
  if (typeof value === "string") {
    return (value.startsWith("data:image/") && value.length > maxLen ? "" : value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((v) => stripHeavyBase64FromObject(v, maxLen)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripHeavyBase64FromObject(v, maxLen);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Pure builder that collects all syncable CalcuPDF keys into a Firestore-safe
 * `CloudCompanyPayload` with content hash and progressive size budgeting (< 880 KB).
 */
export function buildCloudSnapshotFromStorage(
  storage: StorageMap,
  options?: { clientId?: string; nowIso?: string; maxBytes?: number }
): CloudCompanyPayload {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const clientId = options?.clientId ?? "local";
  const maxBytes = options?.maxBytes ?? MAX_FIRESTORE_DOC_BYTES;

  const company = sanitizeForFirestore(safeParseJson(storage[STORAGE_KEY_COMPANY], null));
  const style = sanitizeForFirestore(safeParseJson(storage[STORAGE_KEY_STYLE], null));
  const savedStyles = sanitizeForFirestore(
    safeParseJson<unknown[]>(storage[STORAGE_KEY_STYLES_LIST], [])
  );
  const defaultStyleId = storage[STORAGE_KEY_DEFAULT_STYLE_ID] || null;
  const employees = sanitizeForFirestore(
    safeParseJson<unknown[]>(storage[COMPANY_EMPLOYEES_STORAGE_KEY], [])
  );
  const activeEmployeeId = storage[ACTIVE_EMPLOYEE_ID_STORAGE_KEY] || null;
  const catalog = sanitizeForFirestore(
    safeParseJson<unknown[]>(storage[CATALOG_ITEMS_STORAGE_KEY], [])
  );
  const autoApplyPrefs = sanitizeForFirestore(
    safeParseJson(storage[COMPANY_AUTO_APPLY_STORAGE_KEY], null)
  );

  const rawDesk = safeParseJson<unknown>(storage[WORKSPACE_CONFIG_KEY], null);
  const parsedDesk = rawDesk ? parseWorkspaceConfig(rawDesk) : null;
  const workspaceDesk: CloudWorkspaceDeskSnapshot | null = parsedDesk
    ? sanitizeForFirestore<CloudWorkspaceDeskSnapshot>({
        deskTitle: parsedDesk.deskTitle,
        layout: parsedDesk.layout,
        pinnedToolIds: parsedDesk.pinnedToolIds,
        folders: parsedDesk.folders,
        notes: parsedDesk.notes || [],
        customTiles: parsedDesk.customTiles || [],
        itemFolders: parsedDesk.itemFolders,
        customNames: parsedDesk.customNames,
        trash: parsedDesk.trash || [],
        showNote: parsedDesk.showNote,
        quickNote: parsedDesk.quickNote,
        showSavedShortcuts: parsedDesk.showSavedShortcuts,
      })
    : null;

  const workspaceDocuments: Record<string, string> = {};
  const omittedForBudget: string[] = [];

  for (const key of SYNCED_DOCUMENT_KEYS) {
    const raw = storage[key];
    if (raw && raw.length > 0) {
      const compact =
        key === STAMP_STORAGE_KEY ? raw : stripHeavyBase64ForCloud(raw);
      if (compact.length <= MAX_SINGLE_DOC_CHARS) {
        workspaceDocuments[key] = compact;
      } else {
        // Attempt array trim before omitting an oversized single document
        const trimmed = TRIMMABLE_ARRAY_DOC_KEYS.includes(key)
          ? tryTrimJsonArray(compact, 20)
          : null;
        if (trimmed && trimmed.length <= MAX_SINGLE_DOC_CHARS) {
          workspaceDocuments[key] = trimmed;
        } else {
          omittedForBudget.push(key);
        }
      }
    }
  }

  const payload: CloudCompanyPayload = {
    company,
    style,
    savedStyles,
    defaultStyleId,
    employees,
    activeEmployeeId,
    catalog,
    autoApplyPrefs,
    workspaceDesk,
    workspaceDocuments,
    syncMeta: {
      version: CLOUD_SYNC_SCHEMA_VERSION,
      contentHash: "",
      clientId,
      docCount: Object.keys(workspaceDocuments).length,
      ...(omittedForBudget.length > 0 ? { omittedForBudget } : {}),
    },
    updatedAt: nowIso,
    approxBytes: 0,
  };

  const recalcSize = () => {
    payload.syncMeta = {
      version: CLOUD_SYNC_SCHEMA_VERSION,
      contentHash: computePayloadContentHash(payload),
      clientId,
      docCount: Object.keys(workspaceDocuments).length,
      ...(omittedForBudget.length > 0 ? { omittedForBudget: [...omittedForBudget] } : {}),
    };
    payload.approxBytes = measureUtf8Bytes(JSON.stringify(payload));
  };

  recalcSize();

  // Stage 1: If over budget, trim oldest entries from history arrays (25 -> 12 -> 5)
  if (payload.approxBytes > maxBytes) {
    for (const cap of [25, 12, 5]) {
      for (const key of TRIMMABLE_ARRAY_DOC_KEYS) {
        if (!workspaceDocuments[key]) continue;
        const trimmed = tryTrimJsonArray(workspaceDocuments[key], cap);
        if (trimmed) {
          workspaceDocuments[key] = trimmed;
          recalcSize();
          if (payload.approxBytes <= maxBytes) break;
        }
      }
      if (payload.approxBytes <= maxBytes) break;
    }
  }

  // Stage 2: If still over budget, drop ephemeral drafts before business histories
  if (payload.approxBytes > maxBytes) {
    for (const key of DRAFT_DROP_PRIORITY_KEYS) {
      if (key in workspaceDocuments) {
        delete workspaceDocuments[key];
        omittedForBudget.push(key);
        recalcSize();
        if (payload.approxBytes <= maxBytes) break;
      }
    }
  }

  // Stage 3: Final safety valve — drop largest remaining workspaceDocuments keys
  if (payload.approxBytes > maxBytes) {
    const bySize = Object.entries(workspaceDocuments).sort(
      (a, b) => b[1].length - a[1].length
    );
    for (const [k] of bySize) {
      delete workspaceDocuments[k];
      omittedForBudget.push(k);
      recalcSize();
      if (payload.approxBytes <= maxBytes) break;
    }
  }

  // Stage 4: If savedStyles or trash still push payload over Firestore cap, trim heavy images
  if (payload.approxBytes > maxBytes && Array.isArray(payload.savedStyles) && payload.savedStyles.length > 0) {
    payload.savedStyles = stripHeavyBase64FromObject(payload.savedStyles, 20_000);
    recalcSize();
  }
  if (payload.approxBytes > maxBytes && payload.workspaceDesk && Array.isArray(payload.workspaceDesk.trash) && payload.workspaceDesk.trash.length > 0) {
    payload.workspaceDesk = { ...payload.workspaceDesk, trash: [] };
    recalcSize();
  }

  return sanitizeForFirestore(payload);
}

export interface StorageMutationPlan {
  sets: Record<string, string>;
  removes: string[];
  changedCount: number;
}

/**
 * Computes exact minimal localStorage `setItem` and `removeItem` operations needed
 * to bring local browser storage into sync with an incoming cloud payload.
 * Propagates deletions cleanly for v2 payloads while respecting `omittedForBudget`.
 */
export function computeStorageMutationsFromCloud(
  payload: CloudCompanyPayload,
  currentStorage: StorageMap
): StorageMutationPlan {
  const sets: Record<string, string> = {};
  const removes: string[] = [];
  const isV2 = (payload.syncMeta?.version ?? 1) >= 2;
  const omittedSet = new Set<string>(payload.syncMeta?.omittedForBudget ?? []);

  const planSet = (key: string, nextValue: string) => {
    if (currentStorage[key] !== nextValue) {
      sets[key] = nextValue;
    }
  };

  const planRemove = (key: string) => {
    if (currentStorage[key] !== null && currentStorage[key] !== undefined) {
      removes.push(key);
    }
  };

  if (payload.company) {
    planSet(STORAGE_KEY_COMPANY, JSON.stringify(payload.company));
  } else if (isV2 && payload.company === null) {
    planRemove(STORAGE_KEY_COMPANY);
  }

  if (payload.style) {
    planSet(STORAGE_KEY_STYLE, JSON.stringify(payload.style));
  } else if (isV2 && payload.style === null) {
    planRemove(STORAGE_KEY_STYLE);
  }

  if (Array.isArray(payload.savedStyles)) {
    planSet(STORAGE_KEY_STYLES_LIST, JSON.stringify(payload.savedStyles));
  }

  if (payload.defaultStyleId) {
    planSet(STORAGE_KEY_DEFAULT_STYLE_ID, payload.defaultStyleId);
  } else if (isV2 && payload.defaultStyleId === null) {
    planRemove(STORAGE_KEY_DEFAULT_STYLE_ID);
  }

  if (Array.isArray(payload.employees)) {
    planSet(COMPANY_EMPLOYEES_STORAGE_KEY, JSON.stringify(payload.employees));
  }

  if (payload.activeEmployeeId) {
    planSet(ACTIVE_EMPLOYEE_ID_STORAGE_KEY, payload.activeEmployeeId);
  } else if (isV2 && payload.activeEmployeeId === null) {
    planRemove(ACTIVE_EMPLOYEE_ID_STORAGE_KEY);
  }

  if (Array.isArray(payload.catalog)) {
    planSet(CATALOG_ITEMS_STORAGE_KEY, JSON.stringify(payload.catalog));
  }

  if (payload.autoApplyPrefs) {
    planSet(COMPANY_AUTO_APPLY_STORAGE_KEY, JSON.stringify(payload.autoApplyPrefs));
  } else if (isV2 && payload.autoApplyPrefs === null) {
    planRemove(COMPANY_AUTO_APPLY_STORAGE_KEY);
  }

  if (payload.workspaceDesk && typeof payload.workspaceDesk === "object") {
    const currentRaw = safeParseJson<unknown>(currentStorage[WORKSPACE_CONFIG_KEY], null);
    const current = parseWorkspaceConfig(currentRaw);
    const desk = payload.workspaceDesk;
    const merged = parseWorkspaceConfig({
      ...current,
      deskTitle: desk.deskTitle ?? current.deskTitle,
      layout: desk.layout ?? current.layout,
      pinnedToolIds: Array.isArray(desk.pinnedToolIds)
        ? desk.pinnedToolIds
        : current.pinnedToolIds,
      folders: Array.isArray(desk.folders) ? desk.folders : current.folders,
      notes: Array.isArray(desk.notes) ? desk.notes : current.notes || [],
      customTiles: Array.isArray(desk.customTiles)
        ? desk.customTiles
        : current.customTiles || [],
      itemFolders:
        desk.itemFolders && typeof desk.itemFolders === "object"
          ? desk.itemFolders
          : current.itemFolders,
      customNames:
        desk.customNames && typeof desk.customNames === "object"
          ? desk.customNames
          : current.customNames,
      trash: Array.isArray(desk.trash) ? desk.trash : current.trash,
      showNote: typeof desk.showNote === "boolean" ? desk.showNote : current.showNote,
      quickNote: typeof desk.quickNote === "string" ? desk.quickNote : current.quickNote,
      showSavedShortcuts:
        typeof desk.showSavedShortcuts === "boolean"
          ? desk.showSavedShortcuts
          : current.showSavedShortcuts,
    });
    planSet(WORKSPACE_CONFIG_KEY, JSON.stringify(merged));
  }

  if (payload.workspaceDocuments && typeof payload.workspaceDocuments === "object") {
    for (const key of SYNCED_DOCUMENT_KEYS) {
      const val = payload.workspaceDocuments[key];
      if (typeof val === "string" && val.length > 0) {
        planSet(key, val);
      } else if (isV2 && !omittedSet.has(key)) {
        planRemove(key);
      }
    }
  } else if (isV2) {
    for (const key of SYNCED_DOCUMENT_KEYS) {
      if (!omittedSet.has(key)) {
        planRemove(key);
      }
    }
  }

  return {
    sets,
    removes,
    changedCount: Object.keys(sets).length + removes.length,
  };
}

export type InitialSyncAction = "push-local" | "pull-cloud" | "noop";

export interface SyncDecisionInput {
  cloudExists: boolean;
  cloudHash: string | null;
  cloudUpdatedAt: string | null;
  localHash: string;
  localHasData: boolean;
  lastSyncedHash: string | null;
  lastSyncedAt: string | null;
  pendingLocalModifiedAt: string | null;
}

/**
 * Pure conflict-aware sync decision for initial connection / reconnect / sign-in.
 * - First-time sign-in with local work & empty cloud -> pushes local automatically.
 * - Fresh device signing into populated cloud -> pulls cloud automatically.
 * - Offline edits on this device while cloud didn't change -> pushes local automatically.
 * - Concurrent offline edits on both devices -> newest timestamp wins cleanly.
 * - Matching hashes -> noop (0 writes, 0 DOM churn).
 */
export function decideInitialSyncAction(input: SyncDecisionInput): InitialSyncAction {
  const {
    cloudExists,
    cloudHash,
    cloudUpdatedAt,
    localHash,
    localHasData,
    lastSyncedHash,
    lastSyncedAt,
    pendingLocalModifiedAt,
  } = input;

  if (!cloudExists) {
    return localHasData ? "push-local" : "noop";
  }

  if (cloudHash && cloudHash === localHash) {
    return "noop";
  }

  if (!localHasData) {
    return "pull-cloud";
  }

  // Case 1: We have explicit unpushed local edits recorded
  if (pendingLocalModifiedAt) {
    // Cloud hasn't moved since our last sync -> safe to push local edits
    if (lastSyncedHash && cloudHash && cloudHash === lastSyncedHash) {
      return "push-local";
    }
    if (!cloudUpdatedAt || pendingLocalModifiedAt >= cloudUpdatedAt) {
      return "push-local";
    }
    return "pull-cloud";
  }

  // Case 2: Local changed since last known sync while cloud stayed identical
  if (
    lastSyncedHash &&
    localHash !== lastSyncedHash &&
    cloudHash &&
    cloudHash === lastSyncedHash
  ) {
    return "push-local";
  }

  // Case 3: Cloud was updated more recently (or local has no prior sync baseline)
  if (!lastSyncedAt || !cloudUpdatedAt || cloudUpdatedAt > lastSyncedAt) {
    return "pull-cloud";
  }

  // Case 4: Cloud timestamp <= lastSyncedAt, meaning local diverged locally
  return "push-local";
}
