"use client";

import { getFirebaseDb } from "./firebase";
import {
  ALL_SYNCED_STORAGE_KEYS,
  buildCloudSnapshotFromStorage,
  CLOUD_CLIENT_ID_KEY,
  CLOUD_LAST_HASH_KEY,
  CLOUD_LAST_SYNC_AT_KEY,
  CLOUD_PENDING_PUSH_KEY,
  CloudCompanyPayload,
  CloudWorkspaceDeskSnapshot,
  computePayloadContentHash,
  computeStorageMutationsFromCloud,
  decideInitialSyncAction,
  hasMeaningfulLocalData,
  isSyncableStorageKey,
  MAX_FIRESTORE_DOC_BYTES,
  StorageMap,
} from "./cloudSyncLogic";
import {
  idbMirrorDelete,
  idbMirrorGetEnvelope,
  idbMirrorSet,
  resolveMirroredEntryWinner,
} from "./idbMirror";
import {
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";
import { STORAGE_KEY_INVOICE_HISTORY } from "@/types/invoice";
import {
  INVOICE_DRAFT_STORAGE_KEY,
  OFFER_DRAFT_STORAGE_KEY,
} from "./workspaceShortcuts";

export {
  CLOUD_LAST_HASH_KEY,
  CLOUD_LAST_SYNC_AT_KEY,
  CLOUD_PENDING_PUSH_KEY,
  isSyncableStorageKey,
};
export type { CloudCompanyPayload, CloudWorkspaceDeskSnapshot };

const IDB_MIRRORED_KEYS = new Set<string>([
  STORAGE_KEY_HISTORY,
  STORAGE_KEY_INVOICE_HISTORY,
  STORAGE_KEY_STYLES_LIST,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_COMPANY,
  OFFER_DRAFT_STORAGE_KEY,
  INVOICE_DRAFT_STORAGE_KEY,
]);

export type CloudSyncState =
  | "idle"
  | "pulling"
  | "pushing"
  | "synced"
  | "pending"
  | "offline"
  | "error";

export interface CloudSyncStatusInfo {
  state: CloudSyncState;
  lastSyncedAt: string | null;
  lastBytes: number;
  docCount: number;
  pendingChanges: boolean;
  errorMessage: string | null;
}

export const CLOUD_STATUS_EVENT = "calcupdf-cloud-status";
export const WORKSPACE_SYNC_EVENT = "calcupdf-workspace-sync";
export const LOCAL_CLOUD_DIRTY_EVENT = "calcupdf-local-cloud-dirty";

export function notifyLocalCloudChange(): void {
  if (typeof window === "undefined" || applyingCloudSnapshot) return;
  window.dispatchEvent(new Event(LOCAL_CLOUD_DIRTY_EVENT));
}

let applyingCloudSnapshot = false;
let tabClientId: string | null = null;
let inflightPushPromise: Promise<PushCloudResult> | null = null;
let queuedFollowupPushUid: string | null = null;

let currentStatus: CloudSyncStatusInfo = {
  state: "idle",
  lastSyncedAt: null,
  lastBytes: 0,
  docCount: 0,
  pendingChanges: false,
  errorMessage: null,
};

export function isApplyingCloudSnapshot(): boolean {
  return applyingCloudSnapshot;
}

export function getCloudClientId(): string {
  if (tabClientId) return tabClientId;
  if (typeof window === "undefined") return "ssr";
  try {
    const existing = window.sessionStorage.getItem(CLOUD_CLIENT_ID_KEY);
    if (existing) {
      tabClientId = existing;
      return existing;
    }
    const created = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(CLOUD_CLIENT_ID_KEY, created);
    tabClientId = created;
    return created;
  } catch {
    tabClientId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    return tabClientId;
  }
}

export function getCloudSyncStatus(): CloudSyncStatusInfo {
  if (typeof window !== "undefined" && !currentStatus.lastSyncedAt) {
    try {
      const savedAt = localStorage.getItem(CLOUD_LAST_SYNC_AT_KEY);
      const pending = Boolean(localStorage.getItem(CLOUD_PENDING_PUSH_KEY));
      if (savedAt || pending) {
        currentStatus = {
          ...currentStatus,
          lastSyncedAt: savedAt || currentStatus.lastSyncedAt,
          pendingChanges: pending,
        };
      }
    } catch {
      /* ignore */
    }
  }
  return currentStatus;
}

function updateCloudStatus(patch: Partial<CloudSyncStatusInfo>): void {
  currentStatus = { ...currentStatus, ...patch };
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<CloudSyncStatusInfo>(CLOUD_STATUS_EVENT, {
        detail: currentStatus,
      })
    );
  }
}

export function subscribeCloudSyncStatus(
  cb: (status: CloudSyncStatusInfo) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  cb(getCloudSyncStatus());
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<CloudSyncStatusInfo>).detail;
    cb(detail ?? getCloudSyncStatus());
  };
  window.addEventListener(CLOUD_STATUS_EVENT, handler);
  return () => window.removeEventListener(CLOUD_STATUS_EVENT, handler);
}

export function markLocalCloudDirty(nowIso = new Date().toISOString()): void {
  if (typeof window === "undefined") return;
  try {
    applyingCloudSnapshot = true;
    localStorage.setItem(CLOUD_PENDING_PUSH_KEY, nowIso);
  } catch {
    /* ignore */
  } finally {
    applyingCloudSnapshot = false;
  }
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  updateCloudStatus({
    state: offline ? "offline" : "pending",
    pendingChanges: true,
    errorMessage: null,
  });
}

export function clearLocalCloudDirty(): void {
  if (typeof window === "undefined") return;
  try {
    applyingCloudSnapshot = true;
    localStorage.removeItem(CLOUD_PENDING_PUSH_KEY);
  } catch {
    /* ignore */
  } finally {
    applyingCloudSnapshot = false;
  }
}

export function resetCloudSyncSessionState(): void {
  queuedFollowupPushUid = null;
  if (typeof window !== "undefined") {
    try {
      applyingCloudSnapshot = true;
      localStorage.removeItem(CLOUD_LAST_HASH_KEY);
      localStorage.removeItem(CLOUD_LAST_SYNC_AT_KEY);
      localStorage.removeItem(CLOUD_PENDING_PUSH_KEY);
    } catch {
      /* ignore */
    } finally {
      applyingCloudSnapshot = false;
    }
  }
  updateCloudStatus({
    state: "idle",
    lastSyncedAt: null,
    lastBytes: 0,
    docCount: 0,
    pendingChanges: false,
    errorMessage: null,
  });
}

function readLocalSyncableStorageMap(): StorageMap {
  const map: StorageMap = {};
  if (typeof window === "undefined") return map;
  for (const key of ALL_SYNCED_STORAGE_KEYS) {
    try {
      map[key] = localStorage.getItem(key);
    } catch {
      map[key] = null;
    }
  }
  return map;
}

/**
 * Reads all allowlisted sync keys by merging `localStorage` with `IndexedDB` envelopes.
 * Prevents silently incomplete cloud snapshots when `localStorage` hit QuotaExceededError.
 */
export async function readMergedSyncableStorageMap(): Promise<{
  map: StorageMap;
  idbOnlyKeys: string[];
}> {
  const map = readLocalSyncableStorageMap();
  const idbOnlyKeys: string[] = [];
  if (typeof window === "undefined") return { map, idbOnlyKeys };

  const checks = await Promise.all(
    Array.from(IDB_MIRRORED_KEYS).map(async (key) => {
      if (!ALL_SYNCED_STORAGE_KEYS.has(key)) return null;
      const envelope = await idbMirrorGetEnvelope(key);
      return { key, envelope };
    })
  );

  for (const item of checks) {
    if (!item || !item.envelope) continue;
    const resolved = resolveMirroredEntryWinner(map[item.key] ?? null, item.envelope);
    if (resolved.source === "idb" && resolved.value !== null) {
      map[item.key] = resolved.value;
      if (resolved.idbOnlyWarning) {
        idbOnlyKeys.push(item.key);
      }
    }
  }

  return { map, idbOnlyKeys };
}

export function collectLocalCompanySnapshot(): CloudCompanyPayload {
  return buildCloudSnapshotFromStorage(readLocalSyncableStorageMap(), {
    clientId: getCloudClientId(),
  });
}

export async function collectLocalCompanySnapshotAsync(): Promise<{
  snapshot: CloudCompanyPayload;
  idbOnlyKeys: string[];
}> {
  const { map, idbOnlyKeys } = await readMergedSyncableStorageMap();
  return {
    snapshot: buildCloudSnapshotFromStorage(map, { clientId: getCloudClientId() }),
    idbOnlyKeys,
  };
}

export function applyCloudCompanySnapshot(payload: CloudCompanyPayload): number {
  if (typeof window === "undefined") return 0;
  applyingCloudSnapshot = true;
  let changedCount = 0;
  try {
    const currentMap = readLocalSyncableStorageMap();
    const plan = computeStorageMutationsFromCloud(payload, currentMap);
    changedCount = plan.changedCount;

    for (const [key, val] of Object.entries(plan.sets)) {
      try {
        localStorage.setItem(key, val);
        if (IDB_MIRRORED_KEYS.has(key)) {
          void idbMirrorSet(key, val);
        }
      } catch {
        /* ignore single-key storage quota errors */
      }
    }

    for (const key of plan.removes) {
      try {
        localStorage.removeItem(key);
        if (IDB_MIRRORED_KEYS.has(key)) {
          void idbMirrorDelete(key);
        }
      } catch {
        /* ignore */
      }
    }

    const remoteHash = payload.syncMeta?.contentHash || computePayloadContentHash(payload);
    if (payload.updatedAt) {
      localStorage.setItem(CLOUD_LAST_SYNC_AT_KEY, payload.updatedAt);
    }
    localStorage.setItem(CLOUD_LAST_HASH_KEY, remoteHash);
    localStorage.removeItem(CLOUD_PENDING_PUSH_KEY);

    updateCloudStatus({
      state: "synced",
      lastSyncedAt: payload.updatedAt || new Date().toISOString(),
      lastBytes: payload.approxBytes || 0,
      docCount: payload.workspaceDocuments ? Object.keys(payload.workspaceDocuments).length : 0,
      pendingChanges: false,
      errorMessage: null,
    });

    if (changedCount > 0) {
      window.dispatchEvent(new Event(WORKSPACE_SYNC_EVENT));
    }
  } catch {
    /* ignore storage errors */
  } finally {
    applyingCloudSnapshot = false;
  }
  return changedCount;
}

export interface PushCloudResult {
  bytes: number;
  docCount: number;
  skipped: boolean;
  contentHash: string;
}

async function executePushToCloud(
  uid: string,
  options?: { force?: boolean }
): Promise<PushCloudResult> {
  const db = await getFirebaseDb();
  if (!db) throw new Error("Chmura Firebase nie jest jeszcze skonfigurowana.");

  const { snapshot, idbOnlyKeys } = await collectLocalCompanySnapshotAsync();
  const storageQuotaNotice =
    idbOnlyKeys.length > 0
      ? "Limit localStorage - część nowszych danych pobrano bezpośrednio z bezpiecznego bufora IndexedDB."
      : null;
  const contentHash = snapshot.syncMeta?.contentHash || computePayloadContentHash(snapshot);
  const docCount = snapshot.workspaceDocuments
    ? Object.keys(snapshot.workspaceDocuments).length
    : 0;

  if (!options?.force && typeof window !== "undefined") {
    try {
      const lastHash = localStorage.getItem(CLOUD_LAST_HASH_KEY);
      if (lastHash && lastHash === contentHash) {
        clearLocalCloudDirty();
        updateCloudStatus({
          state: "synced",
          lastBytes: snapshot.approxBytes,
          docCount,
          pendingChanges: false,
          errorMessage: null,
        });
        return {
          bytes: snapshot.approxBytes,
          docCount,
          skipped: true,
          contentHash,
        };
      }
    } catch {
      /* proceed with push */
    }
  }

  if (snapshot.approxBytes > MAX_FIRESTORE_DOC_BYTES) {
    const errMsg =
      "Rozmiar logo/podpisów przekracza limit 880 KB dla profilu chmury. Użyj mniejszego logo.";
    updateCloudStatus({ state: "error", errorMessage: errMsg });
    throw new Error(errMsg);
  }

  updateCloudStatus({ state: "pushing", errorMessage: null });

  try {
    const { doc, setDoc } = await import("firebase/firestore");
    // Full document replacement (no `{ merge: true }`) guarantees deleted drafts/keys
    // are removed cleanly in Firestore instead of resurrecting on other devices.
    await setDoc(doc(db, "companies", uid), snapshot);

    try {
      applyingCloudSnapshot = true;
      localStorage.setItem(CLOUD_LAST_SYNC_AT_KEY, snapshot.updatedAt);
      localStorage.setItem(CLOUD_LAST_HASH_KEY, contentHash);
      localStorage.removeItem(CLOUD_PENDING_PUSH_KEY);
    } finally {
      applyingCloudSnapshot = false;
    }

    updateCloudStatus({
      state: "synced",
      lastSyncedAt: snapshot.updatedAt,
      lastBytes: snapshot.approxBytes,
      docCount,
      pendingChanges: false,
      errorMessage: storageQuotaNotice,
    });

    return {
      bytes: snapshot.approxBytes,
      docCount,
      skipped: false,
      contentHash,
    };
  } catch (err) {
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    const rawMsg = err instanceof Error ? err.message : "";
    const isPerm = rawMsg.toLowerCase().includes("permission");
    const message = isPerm
      ? "Brak uprawnień zapisu Firestore - opublikuj aktualne reguły firestore.rules."
      : rawMsg || "Błąd synchronizacji z chmurą Google.";
    updateCloudStatus({
      state: offline ? "offline" : "error",
      pendingChanges: true,
      errorMessage: offline ? null : message,
    });
    throw err;
  }
}

/**
 * Coalesced push: if another push is already running, queues one follow-up push
 * so rapid edits never race or lose the latest state while keeping Firestore writes minimal.
 */
export async function pushCompanyToCloud(
  uid: string,
  options?: { force?: boolean }
): Promise<PushCloudResult> {
  if (inflightPushPromise) {
    queuedFollowupPushUid = uid;
    const firstResult = await inflightPushPromise;
    if (queuedFollowupPushUid === uid) {
      queuedFollowupPushUid = null;
      return pushCompanyToCloud(uid, options);
    }
    return firstResult;
  }

  const run = executePushToCloud(uid, options);
  inflightPushPromise = run;
  try {
    const result = await run;
    return result;
  } finally {
    if (inflightPushPromise === run) {
      inflightPushPromise = null;
    }
    if (queuedFollowupPushUid === uid) {
      queuedFollowupPushUid = null;
      void pushCompanyToCloud(uid).catch(() => {
        /* background follow-up retry handled by bridge */
      });
    }
  }
}

export async function pullCompanyFromCloud(
  uid: string,
  options?: { force?: boolean }
): Promise<CloudCompanyPayload | null> {
  const db = await getFirebaseDb();
  if (!db) return null;

  updateCloudStatus({ state: "pulling", errorMessage: null });

  try {
    const { doc, getDoc } = await import("firebase/firestore");
    const snap = await getDoc(doc(db, "companies", uid));
    if (!snap.exists()) {
      updateCloudStatus({ state: "idle", errorMessage: null });
      return null;
    }
    const data = snap.data() as CloudCompanyPayload;
    const remoteHash = data.syncMeta?.contentHash || computePayloadContentHash(data);

    if (!options?.force) {
      const localSnap = collectLocalCompanySnapshot();
      const localHash = localSnap.syncMeta?.contentHash || computePayloadContentHash(localSnap);
      if (remoteHash === localHash) {
        try {
          applyingCloudSnapshot = true;
          if (data.updatedAt) localStorage.setItem(CLOUD_LAST_SYNC_AT_KEY, data.updatedAt);
          localStorage.setItem(CLOUD_LAST_HASH_KEY, remoteHash);
          localStorage.removeItem(CLOUD_PENDING_PUSH_KEY);
        } finally {
          applyingCloudSnapshot = false;
        }
        updateCloudStatus({
          state: "synced",
          lastSyncedAt: data.updatedAt || currentStatus.lastSyncedAt,
          lastBytes: data.approxBytes || 0,
          docCount: data.workspaceDocuments ? Object.keys(data.workspaceDocuments).length : 0,
          pendingChanges: false,
          errorMessage: null,
        });
        return data;
      }
    }

    applyCloudCompanySnapshot(data);
    return data;
  } catch (err) {
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    updateCloudStatus({
      state: offline ? "offline" : "error",
      errorMessage:
        offline
          ? null
          : err instanceof Error
            ? err.message
            : "Błąd pobierania z chmury.",
    });
    throw err;
  }
}

let inflightReconcilePromise: Promise<"pulled" | "pushed" | "synced" | "empty"> | null = null;
let inflightReconcileUid: string | null = null;

async function executeReconcileCompanyOnSignIn(
  uid: string
): Promise<"pulled" | "pushed" | "synced" | "empty"> {
  const db = await getFirebaseDb();
  if (!db) return "empty";

  const { doc, getDoc } = await import("firebase/firestore");
  const snap = await getDoc(doc(db, "companies", uid));
  const { snapshot: localSnap } = await collectLocalCompanySnapshotAsync();
  const localHash = localSnap.syncMeta?.contentHash || computePayloadContentHash(localSnap);
  const localHasData = hasMeaningfulLocalData(localSnap);

  const lastSyncedHash =
    typeof window !== "undefined" ? localStorage.getItem(CLOUD_LAST_HASH_KEY) : null;
  const lastSyncedAt =
    typeof window !== "undefined" ? localStorage.getItem(CLOUD_LAST_SYNC_AT_KEY) : null;
  const pendingLocalModifiedAt =
    typeof window !== "undefined" ? localStorage.getItem(CLOUD_PENDING_PUSH_KEY) : null;

  if (!snap.exists()) {
    if (localHasData) {
      await pushCompanyToCloud(uid, { force: true });
      return "pushed";
    }
    updateCloudStatus({
      state: "synced",
      pendingChanges: false,
      errorMessage: null,
    });
    return "empty";
  }

  const cloudData = snap.data() as CloudCompanyPayload;
  const cloudHash = cloudData.syncMeta?.contentHash || computePayloadContentHash(cloudData);

  const decision = decideInitialSyncAction({
    cloudExists: true,
    cloudHash,
    cloudUpdatedAt: cloudData.updatedAt || null,
    localHash,
    localHasData,
    lastSyncedHash,
    lastSyncedAt,
    pendingLocalModifiedAt,
  });

  if (decision === "push-local") {
    await pushCompanyToCloud(uid, { force: true });
    return "pushed";
  }
  if (decision === "pull-cloud") {
    applyCloudCompanySnapshot(cloudData);
    return "pulled";
  }

  // Already identical - record baseline hash cleanly
  try {
    applyingCloudSnapshot = true;
    if (cloudData.updatedAt) localStorage.setItem(CLOUD_LAST_SYNC_AT_KEY, cloudData.updatedAt);
    localStorage.setItem(CLOUD_LAST_HASH_KEY, cloudHash);
    localStorage.removeItem(CLOUD_PENDING_PUSH_KEY);
  } finally {
    applyingCloudSnapshot = false;
  }
  updateCloudStatus({
    state: "synced",
    lastSyncedAt: cloudData.updatedAt || new Date().toISOString(),
    lastBytes: cloudData.approxBytes || 0,
    docCount: cloudData.workspaceDocuments ? Object.keys(cloudData.workspaceDocuments).length : 0,
    pendingChanges: false,
    errorMessage: null,
  });
  return "synced";
}

/**
 * Smart sign-in & wake-up reconciliation (coalesced per UID):
 * - If cloud already has newer data -> pulls from cloud immediately over HTTPS.
 * - If cloud is empty or local has newer pending edits -> pushes local work to cloud.
 */
export async function reconcileCompanyOnSignIn(
  uid: string
): Promise<"pulled" | "pushed" | "synced" | "empty"> {
  if (inflightReconcilePromise && inflightReconcileUid === uid) {
    return inflightReconcilePromise;
  }
  const run = executeReconcileCompanyOnSignIn(uid);
  inflightReconcilePromise = run;
  inflightReconcileUid = uid;
  try {
    return await run;
  } finally {
    if (inflightReconcilePromise === run) {
      inflightReconcilePromise = null;
      inflightReconcileUid = null;
    }
  }
}

/**
 * Performs an immediate HTTPS reconciliation AND attaches a live Firestore `onSnapshot`
 * listener to `companies/{uid}` so changes propagate between laptop & phone in ~1-2s
 * while staying resilient to mobile WebChannel sleep/reconnects.
 */
export async function subscribeCompanyCloudRealtime(
  uid: string,
  callbacks?: {
    onReady?: () => void;
    onError?: (err: Error) => void;
  }
): Promise<() => void> {
  const db = await getFirebaseDb();
  if (!db) {
    callbacks?.onReady?.();
    return () => {};
  }

  let disposed = false;
  let readySignaled = false;
  const signalReady = () => {
    if (!readySignaled && !disposed) {
      readySignaled = true;
      callbacks?.onReady?.();
    }
  };

  // Step 1: Fast HTTPS reconciliation guarantees immediate cross-device sync & unblocks pushes
  // even on mobile networks where Firestore WebChannel streaming takes several seconds to open.
  try {
    await reconcileCompanyOnSignIn(uid);
  } catch (err) {
    if (err instanceof Error) {
      callbacks?.onError?.(err);
    }
  }
  signalReady();

  if (disposed) return () => {};

  const { doc, onSnapshot } = await import("firebase/firestore");
  const myClientId = getCloudClientId();

  // Step 2: Live push listener for instant updates while both devices are open
  const unsubscribe = onSnapshot(
    doc(db, "companies", uid),
    (snap) => {
      if (disposed) return;

      // Ignore our own optimistic local writes & empty offline cache snapshots
      if (snap.metadata.hasPendingWrites) return;
      if (snap.metadata.fromCache && !snap.exists()) return;
      if (!snap.exists()) return;

      const data = snap.data() as CloudCompanyPayload;
      const remoteHash = data.syncMeta?.contentHash || computePayloadContentHash(data);
      const localSnap = collectLocalCompanySnapshot();
      const localHash = localSnap.syncMeta?.contentHash || computePayloadContentHash(localSnap);

      // Echo guard: ignore our own write bouncing back from Firestore server
      if (data.syncMeta?.clientId === myClientId && remoteHash === localHash) {
        updateCloudStatus({
          state: "synced",
          lastSyncedAt: data.updatedAt || currentStatus.lastSyncedAt,
          lastBytes: data.approxBytes || 0,
          docCount: data.workspaceDocuments ? Object.keys(data.workspaceDocuments).length : 0,
          pendingChanges: false,
          errorMessage: null,
        });
        return;
      }

      if (remoteHash === localHash) {
        return;
      }

      // If this device is currently pushing or has a newer local edit queued, do not clobber it
      if (inflightPushPromise) {
        return;
      }
      const pendingLocalAt =
        typeof window !== "undefined" ? localStorage.getItem(CLOUD_PENDING_PUSH_KEY) : null;
      if (pendingLocalAt && data.updatedAt && pendingLocalAt > data.updatedAt) {
        return;
      }

      // Apply live remote update from another device / browser tab on the same Google account!
      applyCloudCompanySnapshot(data);
    },
    (err) => {
      if (disposed) return;
      const offline = typeof navigator !== "undefined" && navigator.onLine === false;
      updateCloudStatus({
        state: offline ? "offline" : "error",
        errorMessage: offline ? null : err.message,
      });
      callbacks?.onError?.(err);
    }
  );

  return () => {
    disposed = true;
    unsubscribe();
  };
}

export async function deleteCompanyCloudData(uid: string): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) return;
  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, "companies", uid));
  resetCloudSyncSessionState();
}
