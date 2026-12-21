"use client";

import { getFirebaseDb } from "./firebase";

export const ADMIN_EMAILS = ["warszawa.vork@gmail.com"] as const;

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export interface PrivateConfiguratorRule {
  id: string;
  slug: string;
  title: string;
  clientCompany: string;
  allowedEmails: string[];
  active: boolean;
  notes: string;
  updatedAt: string;
}

export interface CloudCompanySummary {
  uid: string;
  companyName: string;
  companyNip: string;
  employeesCount: number;
  catalogCount: number;
  approxBytes: number;
  updatedAt: string;
}

export async function listPrivateConfigurators(): Promise<PrivateConfiguratorRule[]> {
  const db = await getFirebaseDb();
  if (!db) return [];
  const { collection, getDocs } = await import("firebase/firestore");
  const snap = await getDocs(collection(db, "private_configurators"));
  const items: PrivateConfiguratorRule[] = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data();
    items.push({
      id: docSnap.id,
      slug: String(d.slug || docSnap.id),
      title: String(d.title || "Konfigurator prywatny"),
      clientCompany: String(d.clientCompany || ""),
      allowedEmails: Array.isArray(d.allowedEmails)
        ? d.allowedEmails.map((e: unknown) => String(e).trim().toLowerCase()).filter(Boolean)
        : [],
      active: Boolean(d.active ?? true),
      notes: String(d.notes || ""),
      updatedAt: String(d.updatedAt || ""),
    });
  });
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function savePrivateConfigurator(rule: PrivateConfiguratorRule): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) throw new Error("Firebase nie jest skonfigurowany.");
  const { doc, setDoc } = await import("firebase/firestore");
  const cleanSlug = rule.slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const id = cleanSlug || rule.id || `cfg-${Date.now()}`;
  await setDoc(
    doc(db, "private_configurators", id),
    {
      ...rule,
      id,
      slug: id,
      allowedEmails: rule.allowedEmails.map((e) => e.trim().toLowerCase()).filter(Boolean),
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function deletePrivateConfigurator(id: string): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) return;
  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, "private_configurators", id));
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
    rows.push({
      uid: docSnap.id,
      companyName: String(comp.companyName || "Bez nazwy"),
      companyNip: String(comp.companyNip || "—"),
      employeesCount: employees.length,
      catalogCount: catalog.length,
      approxBytes: Number(d.approxBytes || 0),
      updatedAt: String(d.updatedAt || ""),
    });
  });
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
