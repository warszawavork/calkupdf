"use client";

import { getFirebaseDb } from "./firebase";

export const ADMIN_EMAILS = ["warszawa.vork@gmail.com"] as const;

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export type PrivateModuleScope = "all" | "kitchen" | "windows" | "solar" | "turnkey";

export const MODULE_SCOPE_LABELS: Record<PrivateModuleScope, { pl: string; en: string }> = {
  all: { pl: "Wszystkie moduły 3D (4)", en: "All 3D Modules (4)" },
  kitchen: { pl: "Kuchnie i Meble 3D", en: "Custom Kitchens 3D" },
  windows: { pl: "Okna, Drzwi i Rolety", en: "Windows & Doors 3D" },
  solar: { pl: "Fotowoltaika i Pompy", en: "Solar PV & Heat Pumps" },
  turnkey: { pl: "Wykończenie Pod Klucz", en: "Turnkey Interiors 3D" },
};

export interface PrivateConfiguratorRule {
  id: string;
  slug: string;
  title: string;
  clientCompany: string;
  moduleScope: PrivateModuleScope;
  allowedEmails: string[];
  active: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppAccessSettings {
  configuratorsLocked: boolean;
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_APP_ACCESS_SETTINGS: AppAccessSettings = {
  configuratorsLocked: true,
  updatedAt: "",
  updatedBy: "",
};

export interface CloudCompanySummary {
  uid: string;
  companyName: string;
  companyNip: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  employeesCount: number;
  employeesNames: string[];
  catalogCount: number;
  savedStylesCount: number;
  approxBytes: number;
  updatedAt: string;
}

export const FIRESTORE_SECURITY_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null && request.auth.token.email != null;
    }
    function userEmail() {
      return request.auth.token.email.lower();
    }
    function isAdmin() {
      return isSignedIn() && userEmail() == "warszawa.vork@gmail.com";
    }

    // Profile firm — każda firma widzi wyłącznie swój dokument (uid); Admin widzi wszystkie
    match /companies/{userId} {
      allow read, write: if isAdmin() || (request.auth != null && request.auth.uid == userId);
    }

    // Zamknięte konfiguratory — odczyt wyłącznie dla Admina lub uprawnionego e-maila Google
    match /private_configurators/{cfgId} {
      allow read: if isAdmin() || (isSignedIn() && resource.data.active == true && userEmail() in resource.data.allowedEmails);
      allow create, update, delete: if isAdmin();
    }

    // Globalne ustawienia dostępu (np. blokada /konfiguratory)
    match /app_settings/{docId} {
      allow read: if true;
      allow write: if isAdmin();
    }
  }
}`;

export function slugifyConfiguratorId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/ą/g, "a")
    .replace(/ć/g, "c")
    .replace(/ę/g, "e")
    .replace(/ł/g, "l")
    .replace(/ń/g, "n")
    .replace(/ó/g, "o")
    .replace(/ś/g, "s")
    .replace(/[źż]/g, "z")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function normalizeScope(val: unknown): PrivateModuleScope {
  if (val === "kitchen" || val === "windows" || val === "solar" || val === "turnkey" || val === "all") {
    return val;
  }
  return "all";
}

function parseRuleDoc(id: string, d: Record<string, unknown>): PrivateConfiguratorRule {
  return {
    id,
    slug: String(d.slug || id),
    title: String(d.title || "Konfigurator prywatny"),
    clientCompany: String(d.clientCompany || ""),
    moduleScope: normalizeScope(d.moduleScope),
    allowedEmails: Array.isArray(d.allowedEmails)
      ? Array.from(
          new Set(
            d.allowedEmails
              .map((e: unknown) => String(e).trim().toLowerCase())
              .filter(Boolean)
          )
        )
      : [],
    active: d.active === undefined ? true : Boolean(d.active),
    notes: String(d.notes || ""),
    createdAt: String(d.createdAt || d.updatedAt || ""),
    updatedAt: String(d.updatedAt || ""),
  };
}

export async function listPrivateConfigurators(): Promise<PrivateConfiguratorRule[]> {
  const db = await getFirebaseDb();
  if (!db) return [];
  const { collection, getDocs } = await import("firebase/firestore");
  const snap = await getDocs(collection(db, "private_configurators"));
  const items: PrivateConfiguratorRule[] = [];
  snap.forEach((docSnap) => {
    items.push(parseRuleDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
  });
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getUserAllowedConfigurators(
  email?: string | null
): Promise<PrivateConfiguratorRule[]> {
  if (!email) return [];
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];

  if (isAdminEmail(normalized)) {
    return listPrivateConfigurators();
  }

  const db = await getFirebaseDb();
  if (!db) return [];
  const { collection, getDocs, query, where } = await import("firebase/firestore");
  const q = query(
    collection(db, "private_configurators"),
    where("allowedEmails", "array-contains", normalized),
    where("active", "==", true)
  );
  const snap = await getDocs(q);
  const items: PrivateConfiguratorRule[] = [];
  snap.forEach((docSnap) => {
    items.push(parseRuleDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
  });
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function savePrivateConfigurator(
  rule: Omit<PrivateConfiguratorRule, "createdAt" | "updatedAt"> & {
    createdAt?: string;
    updatedAt?: string;
  }
): Promise<PrivateConfiguratorRule> {
  const db = await getFirebaseDb();
  if (!db) throw new Error("Firebase nie jest skonfigurowany.");
  const { doc, setDoc } = await import("firebase/firestore");
  const cleanId = slugifyConfiguratorId(rule.slug || rule.id || rule.title) || `cfg-${Date.now()}`;
  const now = new Date().toISOString();
  const payload: PrivateConfiguratorRule = {
    id: cleanId,
    slug: cleanId,
    title: rule.title.trim(),
    clientCompany: rule.clientCompany.trim(),
    moduleScope: normalizeScope(rule.moduleScope),
    allowedEmails: Array.from(
      new Set(rule.allowedEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))
    ),
    active: Boolean(rule.active),
    notes: rule.notes.trim(),
    createdAt: rule.createdAt || now,
    updatedAt: now,
  };
  await setDoc(doc(db, "private_configurators", cleanId), payload, { merge: true });
  return payload;
}

export async function deletePrivateConfigurator(id: string): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) return;
  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, "private_configurators", id));
}

export async function getAppAccessSettings(): Promise<AppAccessSettings> {
  const db = await getFirebaseDb();
  if (!db) return DEFAULT_APP_ACCESS_SETTINGS;
  try {
    const { doc, getDoc } = await import("firebase/firestore");
    const snap = await getDoc(doc(db, "app_settings", "access"));
    if (!snap.exists()) return DEFAULT_APP_ACCESS_SETTINGS;
    const d = snap.data() as Record<string, unknown>;
    return {
      configuratorsLocked:
        d.configuratorsLocked === undefined ? true : Boolean(d.configuratorsLocked),
      updatedAt: String(d.updatedAt || ""),
      updatedBy: String(d.updatedBy || ""),
    };
  } catch {
    return DEFAULT_APP_ACCESS_SETTINGS;
  }
}

export async function saveAppAccessSettings(
  settings: Partial<AppAccessSettings>,
  adminEmail: string
): Promise<AppAccessSettings> {
  const db = await getFirebaseDb();
  if (!db) throw new Error("Firebase nie jest skonfigurowany.");
  const { doc, setDoc } = await import("firebase/firestore");
  const next: AppAccessSettings = {
    configuratorsLocked:
      settings.configuratorsLocked === undefined ? true : Boolean(settings.configuratorsLocked),
    updatedAt: new Date().toISOString(),
    updatedBy: adminEmail.trim().toLowerCase(),
  };
  await setDoc(doc(db, "app_settings", "access"), next, { merge: true });
  return next;
}

export async function listCloudCompaniesForAdmin(): Promise<CloudCompanySummary[]> {
  const db = await getFirebaseDb();
  if (!db) return [];
  const { collection, getDocs } = await import("firebase/firestore");
  const snap = await getDocs(collection(db, "companies"));
  const rows: CloudCompanySummary[] = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    const comp = (d.company as Record<string, unknown> | null) || {};
    const employees = Array.isArray(d.employees) ? d.employees : [];
    const catalog = Array.isArray(d.catalog) ? d.catalog : [];
    const savedStyles = Array.isArray(d.savedStyles) ? d.savedStyles : [];
    rows.push({
      uid: docSnap.id,
      companyName: String(comp.companyName || "Bez nazwy"),
      companyNip: String(comp.companyNip || "—"),
      contactEmail: String(comp.contactEmail || ""),
      contactPhone: String(comp.contactPhone || ""),
      contactAddress: String(comp.contactAddress || ""),
      employeesCount: employees.length,
      employeesNames: employees
        .map((e) =>
          typeof e === "object" && e !== null && "fullName" in e
            ? String((e as { fullName?: unknown }).fullName || "")
            : ""
        )
        .filter(Boolean),
      catalogCount: catalog.length,
      savedStylesCount: savedStyles.length,
      approxBytes: Number(d.approxBytes || 0),
      updatedAt: String(d.updatedAt || ""),
    });
  });
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteCloudCompanyAsAdmin(uid: string): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) return;
  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, "companies", uid));
}
