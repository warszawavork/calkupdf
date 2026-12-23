const DB_NAME = "calcupdf_vault_v1";
const STORE_NAME = "kv";
const DB_VERSION = 1;

export interface IdbVaultEnvelope {
  __calcupdfVaultMeta: 1;
  updatedAt: number;
  raw: string;
  localSyncFailed?: boolean;
}

function isBlockedVaultKey(key: string): boolean {
  if (!key || key === "__proto__" || key === "constructor" || key === "prototype") {
    return true;
  }
  if (key === "calcupdf_admin_ai_slots_v1") return true;
  if (key.startsWith("calcupdf_last_private_cfg_")) return true;
  if (key.startsWith("firebase:")) return true;
  return false;
}

function isVaultEnvelope(value: unknown): value is IdbVaultEnvelope {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    (value as Partial<IdbVaultEnvelope>).__calcupdfVaultMeta === 1 &&
    typeof (value as Partial<IdbVaultEnvelope>).raw === "string" &&
    typeof (value as Partial<IdbVaultEnvelope>).updatedAt === "number"
  );
}

/**
 * Pure conflict resolver between `localStorage` and `IndexedDB`.
 * - If `localStorage` is missing/empty, prefer IndexedDB.
 * - If IndexedDB carries `localSyncFailed: true` (a newer write hit localStorage quota),
 *   IndexedDB MUST win so cloud sync never pushes a stale partial snapshot.
 * - If a known `localUpdatedAt` is supplied and newer than IndexedDB, local wins.
 */
export function resolveMirroredEntryWinner(
  localRaw: string | null,
  idbEntry: string | IdbVaultEnvelope | null,
  localUpdatedAt?: number | null
): { value: string | null; source: "local" | "idb" | "none"; idbOnlyWarning: boolean } {
  if (idbEntry === null || idbEntry === undefined) {
    return {
      value: localRaw,
      source: localRaw !== null ? "local" : "none",
      idbOnlyWarning: false,
    };
  }

  const envelope: IdbVaultEnvelope = isVaultEnvelope(idbEntry)
    ? idbEntry
    : { __calcupdfVaultMeta: 1, updatedAt: 0, raw: idbEntry, localSyncFailed: false };

  if (localRaw === null || localRaw === "") {
    return {
      value: envelope.raw,
      source: "idb",
      idbOnlyWarning: true,
    };
  }

  if (envelope.raw === localRaw) {
    return {
      value: localRaw,
      source: "local",
      idbOnlyWarning: false,
    };
  }

  if (envelope.localSyncFailed) {
    return {
      value: envelope.raw,
      source: "idb",
      idbOnlyWarning: true,
    };
  }

  if (
    typeof localUpdatedAt === "number" &&
    Number.isFinite(localUpdatedAt) &&
    envelope.updatedAt > localUpdatedAt
  ) {
    return {
      value: envelope.raw,
      source: "idb",
      idbOnlyWarning: false,
    };
  }

  return {
    value: localRaw,
    source: "local",
    idbOnlyWarning: false,
  };
}

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Persists a serialized JSON record in IndexedDB with versioned timestamp metadata
 * so large saved document lists stay safe even if localStorage reaches its ~5 MB cap.
 * Refuses admin/secret/auth keys.
 */
export async function idbMirrorSet(
  key: string,
  rawJson: string,
  options?: { localSyncFailed?: boolean; updatedAt?: number }
): Promise<boolean> {
  if (isBlockedVaultKey(key)) return false;
  const db = await openVaultDb();
  if (!db) return false;
  const envelope: IdbVaultEnvelope = {
    __calcupdfVaultMeta: 1,
    updatedAt: options?.updatedAt ?? Date.now(),
    raw: rawJson,
    ...(options?.localSyncFailed ? { localSyncFailed: true } : {}),
  };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(envelope, key);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function idbMirrorGetEnvelope(
  key: string
): Promise<IdbVaultEnvelope | null> {
  if (isBlockedVaultKey(key)) return null;
  const db = await openVaultDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        db.close();
        if (isVaultEnvelope(req.result)) {
          resolve(req.result);
        } else if (typeof req.result === "string") {
          resolve({
            __calcupdfVaultMeta: 1,
            updatedAt: 0,
            raw: req.result,
            localSyncFailed: false,
          });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function idbMirrorGet(key: string): Promise<string | null> {
  const env = await idbMirrorGetEnvelope(key);
  return env ? env.raw : null;
}

export async function idbMirrorDelete(key: string): Promise<boolean> {
  const db = await openVaultDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

/**
 * Dual-writes to localStorage (instant sync cache) and IndexedDB (primary large vault
 * with timestamp metadata). If localStorage throws QuotaExceededError, records
 * `localSyncFailed: true` in the IndexedDB envelope so cloud sync still reads the newest data.
 */
export function saveMirroredJson(
  key: string,
  rawJson: string
): { localOk: boolean; quotaExceeded: boolean } {
  const nowMs = Date.now();
  let localOk = false;
  let quotaExceeded = false;
  try {
    localStorage.setItem(key, rawJson);
    localOk = true;
  } catch (err) {
    quotaExceeded =
      err instanceof Error &&
      (err.name === "QuotaExceededError" ||
        err.name === "NS_ERROR_DOM_QUOTA_REACHED");
  }
  if (!isBlockedVaultKey(key)) {
    void idbMirrorSet(key, rawJson, {
      updatedAt: nowMs,
      localSyncFailed: !localOk,
    });
  }
  return { localOk, quotaExceeded };
}

/**
 * Reads instant localStorage first, then falls back to IndexedDB if localStorage
 * is empty/missing or if IndexedDB holds a newer write that previously hit localStorage quota.
 * Never hydrates admin/secret/auth keys.
 */
export async function hydrateFromIdbIfMissing(key: string): Promise<string | null> {
  if (isBlockedVaultKey(key)) return null;
  let localRaw: string | null = null;
  try {
    localRaw = localStorage.getItem(key);
  } catch {
    localRaw = null;
  }
  const envelope = await idbMirrorGetEnvelope(key);
  const resolved = resolveMirroredEntryWinner(localRaw, envelope);
  if (resolved.source === "idb" && resolved.value) {
    try {
      localStorage.setItem(key, resolved.value);
    } catch {
      /* keep working from IndexedDB value in memory */
    }
  }
  return resolved.value;
}
