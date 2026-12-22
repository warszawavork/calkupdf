"use client";

import { getFirebaseDb } from "./firebase";
import {
  STORAGE_KEY_COMPANY,
  STORAGE_KEY_DEFAULT_STYLE_ID,
  STORAGE_KEY_STYLE,
  STORAGE_KEY_STYLES_LIST,
} from "@/types/offer";
import { CATALOG_ITEMS_STORAGE_KEY } from "./catalog";
import {
  ACTIVE_EMPLOYEE_ID_STORAGE_KEY,
  COMPANY_AUTO_APPLY_STORAGE_KEY,
  COMPANY_EMPLOYEES_STORAGE_KEY,
} from "./companyTeam";

export interface CloudCompanyPayload {
  company: unknown | null;
  style: unknown | null;
  savedStyles: unknown[];
  defaultStyleId: string | null;
  employees: unknown[];
  activeEmployeeId: string | null;
  catalog: unknown[];
  autoApplyPrefs?: unknown | null;
  updatedAt: string;
  approxBytes: number;
}

const MAX_FIRESTORE_DOC_BYTES = 900_000; // Safe margin under 1 MiB Firestore document cap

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

  const base = {
    company,
    style,
    savedStyles,
    defaultStyleId,
    employees,
    activeEmployeeId,
    catalog,
    autoApplyPrefs,
    updatedAt: new Date().toISOString(),
    approxBytes: 0,
  };
  base.approxBytes = new Blob([JSON.stringify(base)]).size;
  return base;
}

export function applyCloudCompanySnapshot(payload: CloudCompanyPayload): void {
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
  } catch {
    // ignore storage errors
  }
}

export async function pushCompanyToCloud(uid: string): Promise<{ bytes: number }> {
  const db = await getFirebaseDb();
  if (!db) throw new Error("Chmura Firebase nie jest jeszcze skonfigurowana.");

  const snapshot = collectLocalCompanySnapshot();
  if (snapshot.approxBytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new Error(
      "Rozmiar logo/podpisów przekracza limit 900 KB dla darmowego profilu chmury. Użyj mniejszego logo."
    );
  }

  const { doc, setDoc } = await import("firebase/firestore");
  await setDoc(doc(db, "companies", uid), snapshot, { merge: true });
  return { bytes: snapshot.approxBytes };
}

export async function pullCompanyFromCloud(uid: string): Promise<CloudCompanyPayload | null> {
  const db = await getFirebaseDb();
  if (!db) return null;

  const { doc, getDoc } = await import("firebase/firestore");
  const snap = await getDoc(doc(db, "companies", uid));
  if (!snap.exists()) return null;
  const data = snap.data() as CloudCompanyPayload;
  applyCloudCompanySnapshot(data);
  return data;
}

export async function deleteCompanyCloudData(uid: string): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) return;
  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, "companies", uid));
}
