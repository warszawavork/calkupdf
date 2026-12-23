"use client";

import { getFirebaseDb } from "./firebase";
import {
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_DEFAULT_STYLE_ID,
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";
import { STORAGE_KEY_INVOICE_HISTORY } from "@/types/invoice";
import { CATALOG_ITEMS_STORAGE_KEY } from "./catalog";
import {
  ACTIVE_EMPLOYEE_ID_STORAGE_KEY,
  COMPANY_AUTO_APPLY_STORAGE_KEY,
  COMPANY_EMPLOYEES_STORAGE_KEY,
} from "./companyTeam";
import { parseWorkspaceConfig, WORKSPACE_CONFIG_KEY } from "./workspaceConfig";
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

const SYNCED_DOCUMENT_KEYS: readonly string[] = [
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_INVOICE_HISTORY,
  OFFER_DRAFT_STORAGE_KEY,
  INVOICE_DRAFT_STORAGE_KEY,
  PROTOCOL_DRAFT_STORAGE_KEY,
  PL_DOC_DRAFTS_STORAGE_KEY,
  CMR_PROFILE_STORAGE_KEY,
  MY_CAR_STORAGE_KEY,
  FUEL_LOG_STORAGE_KEY,
  CAR_PROFILE_STORAGE_KEY,
  LEGACY_CAR_PROFILE_STORAGE_KEY,
  HOUSE_BUDGET_STORAGE_KEY,
  CALC_SAVED_RESULTS_KEY,
  CONFIGURATOR_SAVED_KEY,
];

const MAX_SINGLE_DOC_CHARS = 350_000;

/**
 * Strips heavy duplicate base64 data URLs (> 12 KB) from saved document histories/drafts
 * before uploading to Firestore. Company logo, watermark & stamps are already synced once
 * in `style` / `savedStyles` / `employees`, so stripping duplicates shrinks 1 MB histories to ~20 KB.
 */
function stripHeavyBase64ForCloud(rawJson: string): string {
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

export interface CloudWorkspaceDeskSnapshot {
  deskTitle: string;
  folders: unknown[];
  notes: unknown[];
  customTiles?: unknown[];
  itemFolders: Record<string, string>;
  customNames: Record<string, string>;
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
  updatedAt: string;
  approxBytes: number;
}

const MAX_FIRESTORE_DOC_BYTES = 880_000; // Safe margin under 1 MiB Firestore document cap
export const CLOUD_LAST_SYNC_AT_KEY = "calcupdf_cloud_last_sync_at";

let applyingCloudSnapshot = false;

export function isApplyingCloudSnapshot(): boolean {
  return applyingCloudSnapshot;
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function collectLocalCompanySnapshot(): CloudCompanyPayload {
  const company = safeParseJson(localStorage.getItem(STORAGE_KEY_COMPANY), null);
  const style = safeParseJson(localStorage.getItem(STORAGE_KEY_STYLE), null);
  const savedStyles = safeParseJson<unknown[]>(localStorage.getItem(STORAGE_KEY_STYLES_LIST), []);
  const defaultStyleId = localStorage.getItem(STORAGE_KEY_DEFAULT_STYLE_ID);
  const employees = safeParseJson<unknown[]>(
    localStorage.getItem(COMPANY_EMPLOYEES_STORAGE_KEY),
    []
  );
  const activeEmployeeId = localStorage.getItem(ACTIVE_EMPLOYEE_ID_STORAGE_KEY);
  const catalog = safeParseJson<unknown[]>(localStorage.getItem(CATALOG_ITEMS_STORAGE_KEY), []);
  const autoApplyPrefs = safeParseJson(localStorage.getItem(COMPANY_AUTO_APPLY_STORAGE_KEY), null);
  const rawDesk = safeParseJson<unknown>(localStorage.getItem(WORKSPACE_CONFIG_KEY), null);
  const parsedDesk = rawDesk ? parseWorkspaceConfig(rawDesk) : null;
  const workspaceDesk: CloudWorkspaceDeskSnapshot | null = parsedDesk
    ? {
        deskTitle: parsedDesk.deskTitle,
        folders: parsedDesk.folders,
        notes: parsedDesk.notes || [],
        customTiles: parsedDesk.customTiles || [],
        itemFolders: parsedDesk.itemFolders,
        customNames: parsedDesk.customNames,
      }
    : null;

  const workspaceDocuments: Record<string, string> = {};
  for (const key of SYNCED_DOCUMENT_KEYS) {
    const raw = localStorage.getItem(key);
    if (raw && raw.length > 0) {
      const compact = stripHeavyBase64ForCloud(raw);
      if (compact.length <= MAX_SINGLE_DOC_CHARS) {
        workspaceDocuments[key] = compact;
      }
    }
  }

  const base: CloudCompanyPayload = {
    company,
    style,
    savedStyles,
    defaultStyleId,
    employees,
    activeEmployeeId,
    catalog,
    autoApplyPrefs,
    workspaceDesk,
    ...(Object.keys(workspaceDocuments).length > 0 ? { workspaceDocuments } : {}),
    updatedAt: new Date().toISOString(),
    approxBytes: 0,
  };
  base.approxBytes = new Blob([JSON.stringify(base)]).size;

  // Smart budget protection: if total exceeds 880 KB, drop largest individual document drafts first
  // so cloud sync never fails silently on Firestore's 1 MiB document cap.
  if (base.approxBytes > MAX_FIRESTORE_DOC_BYTES && base.workspaceDocuments) {
    const entriesBySize = Object.entries(base.workspaceDocuments).sort(
      (a, b) => b[1].length - a[1].length
    );
    for (const [k] of entriesBySize) {
      delete base.workspaceDocuments[k];
      base.approxBytes = new Blob([JSON.stringify(base)]).size;
      if (base.approxBytes <= MAX_FIRESTORE_DOC_BYTES) break;
    }
  }

  return base;
}

export function applyCloudCompanySnapshot(payload: CloudCompanyPayload): void {
  applyingCloudSnapshot = true;
  try {
    if (payload.company) {
      localStorage.setItem(STORAGE_KEY_COMPANY, JSON.stringify(payload.company));
    }
    if (payload.style) {
      localStorage.setItem(STORAGE_KEY_STYLE, JSON.stringify(payload.style));
    }
    if (Array.isArray(payload.savedStyles)) {
      localStorage.setItem(STORAGE_KEY_STYLES_LIST, JSON.stringify(payload.savedStyles));
    }
    if (payload.defaultStyleId) {
      localStorage.setItem(STORAGE_KEY_DEFAULT_STYLE_ID, payload.defaultStyleId);
    }
    if (Array.isArray(payload.employees)) {
      localStorage.setItem(COMPANY_EMPLOYEES_STORAGE_KEY, JSON.stringify(payload.employees));
    }
    if (payload.activeEmployeeId) {
      localStorage.setItem(ACTIVE_EMPLOYEE_ID_STORAGE_KEY, payload.activeEmployeeId);
    }
    if (Array.isArray(payload.catalog)) {
      localStorage.setItem(CATALOG_ITEMS_STORAGE_KEY, JSON.stringify(payload.catalog));
    }
    if (payload.autoApplyPrefs) {
      localStorage.setItem(
        COMPANY_AUTO_APPLY_STORAGE_KEY,
        JSON.stringify(payload.autoApplyPrefs)
      );
    }
    if (payload.workspaceDesk && typeof payload.workspaceDesk === "object") {
      const currentRaw = safeParseJson<unknown>(localStorage.getItem(WORKSPACE_CONFIG_KEY), null);
      const current = parseWorkspaceConfig(currentRaw);
      const merged = parseWorkspaceConfig({
        ...current,
        deskTitle: payload.workspaceDesk.deskTitle ?? current.deskTitle,
        folders: Array.isArray(payload.workspaceDesk.folders)
          ? payload.workspaceDesk.folders
          : current.folders,
        notes: Array.isArray(payload.workspaceDesk.notes)
          ? payload.workspaceDesk.notes
          : current.notes || [],
        customTiles: Array.isArray(payload.workspaceDesk.customTiles)
          ? payload.workspaceDesk.customTiles
          : current.customTiles || [],
        itemFolders:
          payload.workspaceDesk.itemFolders && typeof payload.workspaceDesk.itemFolders === "object"
            ? payload.workspaceDesk.itemFolders
            : current.itemFolders,
        customNames:
          payload.workspaceDesk.customNames && typeof payload.workspaceDesk.customNames === "object"
            ? payload.workspaceDesk.customNames
            : current.customNames,
      });
      localStorage.setItem(WORKSPACE_CONFIG_KEY, JSON.stringify(merged));
    }
    if (payload.workspaceDocuments && typeof payload.workspaceDocuments === "object") {
      for (const key of SYNCED_DOCUMENT_KEYS) {
        const val = payload.workspaceDocuments[key];
        if (typeof val === "string" && val.length > 0) {
          localStorage.setItem(key, val);
        }
      }
    }
    if (payload.updatedAt) {
      localStorage.setItem(CLOUD_LAST_SYNC_AT_KEY, payload.updatedAt);
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("calcupdf-workspace-sync"));
    }
  } catch {
    // ignore storage errors
  } finally {
    applyingCloudSnapshot = false;
  }
}

export async function pushCompanyToCloud(
  uid: string
): Promise<{ bytes: number; docCount: number }> {
  const db = await getFirebaseDb();
  if (!db) throw new Error("Chmura Firebase nie jest jeszcze skonfigurowana.");

  const snapshot = collectLocalCompanySnapshot();
  if (snapshot.approxBytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new Error(
      "Rozmiar logo/podpisów przekracza limit 880 KB dla darmowego profilu chmury. Użyj mniejszego logo."
    );
  }

  const { doc, setDoc } = await import("firebase/firestore");
  await setDoc(doc(db, "companies", uid), snapshot, { merge: true });
  try {
    applyingCloudSnapshot = true;
    localStorage.setItem(CLOUD_LAST_SYNC_AT_KEY, snapshot.updatedAt);
  } finally {
    applyingCloudSnapshot = false;
  }
  const docCount = snapshot.workspaceDocuments
    ? Object.keys(snapshot.workspaceDocuments).length
    : 0;
  return { bytes: snapshot.approxBytes, docCount };
}

export async function pullCompanyFromCloud(
  uid: string,
  options?: { force?: boolean }
): Promise<CloudCompanyPayload | null> {
  const db = await getFirebaseDb();
  if (!db) return null;

  const { doc, getDoc } = await import("firebase/firestore");
  const snap = await getDoc(doc(db, "companies", uid));
  if (!snap.exists()) return null;
  const data = snap.data() as CloudCompanyPayload;

  if (!options?.force && data.updatedAt) {
    const localLast = localStorage.getItem(CLOUD_LAST_SYNC_AT_KEY);
    if (localLast && localLast >= data.updatedAt) {
      return data;
    }
  }

  applyCloudCompanySnapshot(data);
  return data;
}

export async function deleteCompanyCloudData(uid: string): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) return;
  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, "companies", uid));
}
