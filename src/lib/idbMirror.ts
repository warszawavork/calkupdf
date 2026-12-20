const DB_NAME = "calcupdf_vault_v1";
const STORE_NAME = "kv";
const DB_VERSION = 1;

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
 * Persists a serialized JSON record in IndexedDB so large saved document lists
 * (with logos/signatures) stay safe even if localStorage reaches its ~5 MB cap.
 */
export async function idbMirrorSet(key: string, rawJson: string): Promise<boolean> {
  const db = await openVaultDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(rawJson, key);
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

export async function idbMirrorGet(key: string): Promise<string | null> {
  const db = await openVaultDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        db.close();
        resolve(typeof req.result === "string" ? req.result : null);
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
 * Dual-writes to IndexedDB (primary large vault) and localStorage (instant sync cache).
 * Returns whether localStorage succeeded or hit quota.
 */
export function saveMirroredJson(
  key: string,
  rawJson: string
): { localOk: boolean; quotaExceeded: boolean } {
  void idbMirrorSet(key, rawJson);
  try {
    localStorage.setItem(key, rawJson);
    return { localOk: true, quotaExceeded: false };
  } catch (err) {
    const isQuota =
      err instanceof Error &&
      (err.name === "QuotaExceededError" ||
        err.name === "NS_ERROR_DOM_QUOTA_REACHED");
    return { localOk: false, quotaExceeded: isQuota };
  }
}

/**
 * Reads instant localStorage first, then falls back to IndexedDB if localStorage
 * is empty/missing (e.g., after a quota overflow on an older save).
 */
export async function hydrateFromIdbIfMissing(key: string): Promise<string | null> {
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
  } catch {
    /* fall through to IndexedDB */
  }
  const fromIdb = await idbMirrorGet(key);
  if (fromIdb) {
    try {
      localStorage.setItem(key, fromIdb);
    } catch {
      /* keep working from IndexedDB value in memory */
    }
  }
  return fromIdb;
}
