"use client";

import { getFirebaseDb } from "./firebase";
import type { TallySubmissionRecord, TallySubmissionStatus } from "./tallyWebhook";
import {
  sanitizePipelineSchema,
  type PipelineConfiguratorSchema,
} from "./pipelineConfigurator";
import {
  sanitizeOfferDesign,
  type ConfiguratorOfferDesign,
} from "./offerDesignConfig";
import {
  sanitizeOfferOverrides,
  sanitizeOfferStyleForStorage,
  type ConfiguratorOfferOverrides,
} from "./configuratorOfferAdapter";
import type { OfferStyle } from "@/types/offer";
import type { NorvilPricingRates } from "./norvil/norvilTypes";

export const NORVIL_CONFIGURATOR_DOC_ID = "norvil-domy-modulowe";

export const ADMIN_EMAILS = ["warszawa.vork@gmail.com"] as const;

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export type PrivateModuleScope = "all" | "kitchen" | "windows" | "solar" | "turnkey";

export type ConfiguratorEngine = "pipeline" | "norvil" | "tally" | "builtin";

export type ConfiguratorCategory = "domy" | "wyceny" | "brief" | "3d" | "inne";

export const CONFIGURATOR_CATEGORY_LABELS: Record<
  ConfiguratorCategory,
  { pl: string; en: string; colorCls: string }
> = {
  domy: {
    pl: "Domy i Budowa",
    en: "Houses & Construction",
    colorCls: "bg-amber-100 text-amber-900 border-amber-200",
  },
  wyceny: {
    pl: "Wyceny i Oferty",
    en: "Quotes & Pricing",
    colorCls: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
  brief: {
    pl: "Brief / Ankieta Klienta",
    en: "Client Brief / Form",
    colorCls: "bg-sky-100 text-sky-900 border-sky-200",
  },
  "3d": {
    pl: "Konfigurator 3D",
    en: "3D Configurator",
    colorCls: "bg-indigo-100 text-indigo-900 border-indigo-200",
  },
  inne: {
    pl: "Inne / Dedykowany",
    en: "Custom / Other",
    colorCls: "bg-slate-100 text-slate-800 border-slate-200",
  },
};

export const MODULE_SCOPE_LABELS: Record<PrivateModuleScope, { pl: string; en: string }> = {
  all: { pl: "Wszystkie moduły 3D (4)", en: "All 3D Modules (4)" },
  kitchen: { pl: "Kuchnie i Meble 3D", en: "Custom Kitchens 3D" },
  windows: { pl: "Okna, Drzwi i Rolety", en: "Windows & Doors 3D" },
  solar: { pl: "Fotowoltaika i Pompy", en: "Solar PV & Heat Pumps" },
  turnkey: { pl: "Wykończenie Pod Klucz", en: "Turnkey Interiors 3D" },
};

/**
 * Extracts a clean Tally form ID from a share link, embed URL, or raw ID.
 * Examples:
 * - "https://tally.so/r/wxyz12" -> "wxyz12"
 * - "https://tally.so/embed/wxyz12?alignLeft=1" -> "wxyz12"
 * - "wxyz12" -> "wxyz12"
 */
export function extractTallyFormId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/tally\.so\/(?:r|embed|forms)\/([a-zA-Z0-9_-]{4,32})/i);
  if (urlMatch?.[1]) return urlMatch[1];
  const rawMatch = trimmed.match(/^([a-zA-Z0-9_-]{4,32})$/);
  if (rawMatch?.[1]) return rawMatch[1];
  return null;
}

export function buildTallyEmbedUrl(
  formId: string,
  params?: { userEmail?: string | null; company?: string | null; cfgSlug?: string | null }
): string {
  const url = new URL(`https://tally.so/embed/${encodeURIComponent(formId)}`);
  url.searchParams.set("alignLeft", "1");
  url.searchParams.set("hideTitle", "1");
  url.searchParams.set("transparentBackground", "1");
  url.searchParams.set("dynamicHeight", "1");
  url.searchParams.set("source", "calcupdf");
  if (params?.userEmail) url.searchParams.set("user_email", params.userEmail.trim().toLowerCase());
  if (params?.company) url.searchParams.set("company", params.company.trim());
  if (params?.cfgSlug) url.searchParams.set("cfg_slug", params.cfgSlug.trim());
  return url.toString();
}

export interface PrivateConfiguratorRule {
  id: string;
  slug: string;
  title: string;
  clientCompany: string;
  engine: ConfiguratorEngine;
  category: ConfiguratorCategory;
  tallyUrl: string;
  tallyFormId: string;
  moduleScope: PrivateModuleScope;
  allowedEmails: string[];
  active: boolean;
  notes: string;
  /** Tally-style pipeline schema (steps, conditional questions, admin-only prices, PDF branding) */
  pipelineSchema?: PipelineConfiguratorSchema;
  /** Admin-controlled pricing overrides for the built-in NORVIL configurator */
  norvilRatesOverride?: NorvilPricingRates;
  /** Legacy Admin-controlled permanent visual design override for NORVIL offers */
  norvilDesignOverride?: ConfiguratorOfferDesign;
  /** Full canonical CalcuPDF OfferStyle saved permanently by Admin for NORVIL */
  norvilOfferStyle?: OfferStyle;
  /** Optional permanent company text overrides saved by Admin for NORVIL */
  norvilOfferOverrides?: ConfiguratorOfferOverrides;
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

export interface CompanyStorageBreakdown {
  companyBytes: number;
  styleBytes: number;
  savedStylesBytes: number;
  employeesBytes: number;
  catalogBytes: number;
  metaBytes: number;
  totalBytes: number;
}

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
  storage: CompanyStorageBreakdown;
  updatedAt: string;
}

export interface CloudCollectionStorageSummary {
  companiesBytes: number;
  companiesCount: number;
  configuratorsBytes: number;
  configuratorsCount: number;
  settingsBytes: number;
  settingsCount: number;
  totalBytes: number;
  totalDocs: number;
  breakdown: {
    companyAndProfileBytes: number;
    styleBytes: number;
    savedStylesBytes: number;
    employeesBytes: number;
    catalogBytes: number;
    configuratorsBytes: number;
    settingsAndMetaBytes: number;
  };
}

export interface AdminCloudSyncSnapshot {
  configs: PrivateConfiguratorRule[];
  companies: CloudCompanySummary[];
  accessSettings: AppAccessSettings;
  storageSummary: CloudCollectionStorageSummary;
  syncedAt: string;
}

export const FIRESTORE_DOC_SAFE_LIMIT_BYTES = 900_000;
export const FIRESTORE_SPARK_QUOTA_BYTES = 1024 * 1024 * 1024; // 1 GiB free tier

export const FIRESTORE_SECURITY_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // PRZED WDROŻENIEM ZASTĄP PLACEHOLDER RZECZYWISTYM UID KONTA TECHNICZNEGO TALLY (TALLY_WEBHOOK_UID).
    function tallyWebhookUid() {
      return "REPLACE_WITH_TALLY_WEBHOOK_UID";
    }
    function isTallyWebhook() {
      return request.auth != null
        && tallyWebhookUid() != "REPLACE_WITH_TALLY_WEBHOOK_UID"
        && request.auth.uid == tallyWebhookUid();
    }
    function isSignedIn() {
      return request.auth != null
        && !isTallyWebhook()
        && request.auth.token.email != null
        && request.auth.token.email_verified == true;
    }
    function userEmail() {
      return request.auth.token.email.lower();
    }
    function isAdmin() {
      return isSignedIn()
        && !isTallyWebhook()
        && userEmail() == "warszawa.vork@gmail.com";
    }
    function isValidTallySubmission(subId) {
      let d = request.resource.data;
      return d.keys().hasAll([
          "id", "eventId", "formId", "formName", "cfgSlug", "company",
          "userEmail", "clientName", "clientPhone", "status", "answers",
          "submittedAt", "source"
        ])
        && d.keys().hasOnly([
          "id", "eventId", "formId", "formName", "cfgSlug", "company",
          "userEmail", "clientName", "clientPhone", "status", "answers",
          "submittedAt", "source"
        ])
        && d.id is string && d.id == subId && d.id.matches('^[a-zA-Z0-9_-]{1,80}$')
        && d.eventId is string && d.eventId.size() >= 1 && d.eventId.size() <= 80
        && d.formId is string && d.formId.matches('^[a-zA-Z0-9_-]{4,64}$')
        && d.formName is string && d.formName.size() >= 1 && d.formName.size() <= 160
        && d.cfgSlug is string && d.cfgSlug.size() <= 80
        && d.company is string && d.company.size() <= 140
        && d.userEmail is string && d.userEmail.size() <= 160
        && d.clientName is string && d.clientName.size() <= 140
        && d.clientPhone is string && d.clientPhone.size() <= 60
        && d.status == "new"
        && d.source == "calcupdf-tally-webhook"
        && d.submittedAt is string && d.submittedAt.size() >= 10 && d.submittedAt.size() <= 64
        && d.submittedAt.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}T.+$')
        && d.answers is list && d.answers.size() <= 60;
    }

    match /companies/{userId} {
      allow read: if isAdmin() || (request.auth != null && !isTallyWebhook() && request.auth.uid == userId);
      allow create, update: if isAdmin() || (
        request.auth != null
        && !isTallyWebhook()
        && request.auth.uid == userId
        && request.resource.data.keys().size() <= 20
        && (!("approxBytes" in request.resource.data) || request.resource.data.approxBytes <= 950000)
      );
      allow delete: if isAdmin() || (request.auth != null && !isTallyWebhook() && request.auth.uid == userId);
    }

    match /private_configurators/{cfgId} {
      allow read: if isAdmin() || (isSignedIn() && !isTallyWebhook() && userEmail() in resource.data.allowedEmails);
      allow create, update, delete: if isAdmin();
    }

    match /app_settings/access {
      allow read: if !isTallyWebhook();
      allow write: if isAdmin();
    }

    match /app_settings/assistant_access {
      allow read, write: if isAdmin();
    }

    match /app_settings/{docId} {
      allow read, write: if isAdmin();
    }

    match /tally_submissions/{subId} {
      allow read, update, delete: if isAdmin();
      allow create: if isTallyWebhook() && isValidTallySubmission(subId);
    }

    match /admin_audit_log/{logId} {
      allow read, create, delete: if isAdmin();
    }

    match /access_invites/{inviteId} {
      allow read, write: if isAdmin();
    }

    match /user_roles/{uid} {
      allow read: if isSignedIn() && (request.auth.uid == uid || isAdmin());
      allow write: if isAdmin();
    }

    match /access_audit_log/{logId} {
      allow read, create: if isAdmin();
      allow update, delete: if false;
    }

    match /assistant_access/{uid} {
      allow read: if isSignedIn() && (request.auth.uid == uid || isAdmin());
      allow write: if isAdmin();
    }

    match /assistant_profiles/{assistantOwnerUid} {
      allow read: if isSignedIn() && (request.auth.uid == assistantOwnerUid || resource.data.ownerUid == request.auth.uid || isAdmin());
      allow create, update: if isSignedIn() && ((request.auth.uid == assistantOwnerUid && request.resource.data.ownerUid == request.auth.uid) || isAdmin());
      allow delete: if isAdmin();
    }

    match /assistant_business_profiles/{ownerUid} {
      allow read, write: if isSignedIn() && (request.auth.uid == ownerUid || isAdmin());
    }

    match /assistant_admin_audit/{entryId} {
      allow read, create: if isAdmin();
      allow update, delete: if false;
    }

    match /ai_provider_keys/{keyId} {
      allow read, write: if isAdmin();
    }

    match /ai_limits/{docId} {
      allow read, write: if isAdmin();
    }

    match /ai_provider_usage/{docId} {
      allow read, write: if isAdmin();
    }

    match /ai_provider_audit/{docId} {
      allow read, create: if isAdmin();
      allow update, delete: if false;
    }

    match /ai_control_center_config/{docId} {
      allow read, write: if isAdmin();
    }

    match /ai_runtime_publications/{assistantId} {
      allow read, write: if isSignedIn() && (resource.data.ownerUid == request.auth.uid || isAdmin());
    }

    match /ai_runtime_conversations/{conversationId} {
      allow read, write: if isSignedIn() && (resource.data.ownerUid == request.auth.uid || isAdmin());
    }

    match /ai_runtime_messages/{messageId} {
      allow read, create, delete: if isSignedIn() && (resource.data.ownerUid == request.auth.uid || isAdmin());
      allow update: if false;
    }

    match /ai_knowledge_docs/{docId} {
      allow read, write: if isSignedIn() && (resource.data.ownerUid == request.auth.uid || isAdmin());
    }

    match /ai_knowledge_chunks/{chunkId} {
      allow read, write: if isSignedIn() && (resource.data.ownerUid == request.auth.uid || isAdmin());
    }

    match /ai_agent_cases/{caseId} {
      allow read, write: if isSignedIn() && (resource.data.ownerUid == request.auth.uid || isAdmin());
    }

    match /{document=**} {
      allow read, write: if false;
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

function normalizeEngine(val: unknown, tallyFormId: string): ConfiguratorEngine {
  if (val === "pipeline" || val === "norvil" || val === "tally" || val === "builtin") return val;
  return tallyFormId ? "tally" : "builtin";
}

function normalizeCategory(val: unknown, engine: ConfiguratorEngine): ConfiguratorCategory {
  if (val === "domy" || val === "wyceny" || val === "brief" || val === "3d" || val === "inne") {
    return val;
  }
  if (engine === "norvil") return "domy";
  return engine === "builtin" ? "3d" : "wyceny";
}

function parseRuleDoc(id: string, d: Record<string, unknown>): PrivateConfiguratorRule {
  const rawTallyUrl = String(d.tallyUrl || "");
  const rawFormId = String(d.tallyFormId || "");
  const tallyFormId = extractTallyFormId(rawFormId || rawTallyUrl) || "";
  const engine = normalizeEngine(d.engine, tallyFormId);
  const parsed: PrivateConfiguratorRule = {
    id,
    slug: String(d.slug || id),
    title: String(d.title || "Konfigurator prywatny"),
    clientCompany: String(d.clientCompany || ""),
    engine,
    category: normalizeCategory(d.category, engine),
    tallyUrl: rawTallyUrl || (tallyFormId ? `https://tally.so/r/${tallyFormId}` : ""),
    tallyFormId,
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
  if (d.pipelineSchema && typeof d.pipelineSchema === "object") {
    parsed.pipelineSchema = sanitizePipelineSchema(d.pipelineSchema);
  }
  if (d.norvilRatesOverride && typeof d.norvilRatesOverride === "object") {
    parsed.norvilRatesOverride = d.norvilRatesOverride as NorvilPricingRates;
  }
  if (d.norvilDesignOverride && typeof d.norvilDesignOverride === "object") {
    parsed.norvilDesignOverride = sanitizeOfferDesign(d.norvilDesignOverride);
  }
  if (d.norvilOfferStyle && typeof d.norvilOfferStyle === "object") {
    parsed.norvilOfferStyle = sanitizeOfferStyleForStorage(d.norvilOfferStyle);
  }
  if (d.norvilOfferOverrides && typeof d.norvilOfferOverrides === "object") {
    parsed.norvilOfferOverrides = sanitizeOfferOverrides(d.norvilOfferOverrides);
  }
  return parsed;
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
  // Single-field array-contains query avoids requiring a manual Firestore composite index;
  // active === true is filtered client-side right below.
  const q = query(
    collection(db, "private_configurators"),
    where("allowedEmails", "array-contains", normalized)
  );
  const snap = await getDocs(q);
  const items: PrivateConfiguratorRule[] = [];
  snap.forEach((docSnap) => {
    const parsed = parseRuleDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
    if (parsed.active) {
      items.push(parsed);
    }
  });
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function savePrivateConfigurator(
  rule: Omit<
    PrivateConfiguratorRule,
    "createdAt" | "updatedAt" | "engine" | "category" | "tallyUrl" | "tallyFormId"
  > & {
    engine?: ConfiguratorEngine;
    category?: ConfiguratorCategory;
    tallyUrl?: string;
    tallyFormId?: string;
    pipelineSchema?: PipelineConfiguratorSchema;
    norvilRatesOverride?: NorvilPricingRates;
    norvilDesignOverride?: ConfiguratorOfferDesign;
    norvilOfferStyle?: OfferStyle;
    norvilOfferOverrides?: ConfiguratorOfferOverrides;
    createdAt?: string;
    updatedAt?: string;
  }
): Promise<PrivateConfiguratorRule> {
  const db = await getFirebaseDb();
  if (!db) throw new Error("Firebase nie jest skonfigurowany.");
  const { doc, setDoc } = await import("firebase/firestore");
  const cleanId = slugifyConfiguratorId(rule.slug || rule.id || rule.title) || `cfg-${Date.now()}`;
  const now = new Date().toISOString();
  const tallyFormId = extractTallyFormId(rule.tallyFormId || rule.tallyUrl || "") || "";
  const engine = normalizeEngine(rule.engine, tallyFormId);
  const category = normalizeCategory(rule.category, engine);
  const payload: PrivateConfiguratorRule = {
    id: cleanId,
    slug: cleanId,
    title: rule.title.trim(),
    clientCompany: rule.clientCompany.trim(),
    engine,
    category,
    tallyUrl:
      engine === "tally"
        ? (rule.tallyUrl || "").trim() || (tallyFormId ? `https://tally.so/r/${tallyFormId}` : "")
        : "",
    tallyFormId: engine === "tally" ? tallyFormId : "",
    moduleScope: normalizeScope(rule.moduleScope),
    allowedEmails: Array.from(
      new Set(rule.allowedEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))
    ),
    active: Boolean(rule.active),
    notes: rule.notes.trim(),
    createdAt: rule.createdAt || now,
    updatedAt: now,
  };
  if (engine === "pipeline" && rule.pipelineSchema) {
    payload.pipelineSchema = sanitizePipelineSchema(rule.pipelineSchema);
  }
  if (engine === "norvil" && rule.norvilRatesOverride) {
    payload.norvilRatesOverride = rule.norvilRatesOverride;
  }
  if (engine === "norvil" && rule.norvilDesignOverride) {
    payload.norvilDesignOverride = sanitizeOfferDesign(rule.norvilDesignOverride);
  }
  if (engine === "norvil" && rule.norvilOfferStyle) {
    payload.norvilOfferStyle = sanitizeOfferStyleForStorage(rule.norvilOfferStyle);
  }
  if (engine === "norvil" && rule.norvilOfferOverrides) {
    payload.norvilOfferOverrides = sanitizeOfferOverrides(rule.norvilOfferOverrides);
  }
  await setDoc(doc(db, "private_configurators", cleanId), payload, { merge: true });
  return payload;
}

export async function updateConfiguratorAllowedEmails(
  id: string,
  allowedEmails: string[]
): Promise<string[]> {
  const db = await getFirebaseDb();
  if (!db) throw new Error("Firebase nie jest skonfigurowany.");
  const { doc, setDoc } = await import("firebase/firestore");
  const normalized = Array.from(
    new Set(
      allowedEmails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes("@"))
    )
  );
  await setDoc(
    doc(db, "private_configurators", id),
    {
      allowedEmails: normalized,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
  return normalized;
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
    updatedBy: adminEmail ? "administrator" : "",
  };
  await setDoc(doc(db, "app_settings", "access"), next, { merge: true });
  return next;
}

export function measureJsonBytes(value: unknown): number {
  if (value === undefined || value === null) return 0;
  try {
    const str = JSON.stringify(value);
    if (typeof Blob !== "undefined") return new Blob([str]).size;
    return str.length;
  } catch {
    return 0;
  }
}

export const EMPTY_STORAGE_SUMMARY: CloudCollectionStorageSummary = {
  companiesBytes: 0,
  companiesCount: 0,
  configuratorsBytes: 0,
  configuratorsCount: 0,
  settingsBytes: 0,
  settingsCount: 0,
  totalBytes: 0,
  totalDocs: 0,
  breakdown: {
    companyAndProfileBytes: 0,
    styleBytes: 0,
    savedStylesBytes: 0,
    employeesBytes: 0,
    catalogBytes: 0,
    configuratorsBytes: 0,
    settingsAndMetaBytes: 0,
  },
};

function parseCompanyDoc(uid: string, d: Record<string, unknown>): CloudCompanySummary {
  const comp = (d.company as Record<string, unknown> | null) || {};
  const employees = Array.isArray(d.employees) ? d.employees : [];
  const catalog = Array.isArray(d.catalog) ? d.catalog : [];
  const savedStyles = Array.isArray(d.savedStyles) ? d.savedStyles : [];

  const companyBytes = measureJsonBytes(d.company);
  const styleBytes = measureJsonBytes(d.style);
  const savedStylesBytes = measureJsonBytes(savedStyles);
  const employeesBytes = measureJsonBytes(employees);
  const catalogBytes = measureJsonBytes(catalog);
  const fullDocBytes = measureJsonBytes(d);
  const partsSum = companyBytes + styleBytes + savedStylesBytes + employeesBytes + catalogBytes;
  const metaBytes = Math.max(0, fullDocBytes - partsSum);
  const totalBytes = Math.max(Number(d.approxBytes || 0), fullDocBytes);

  return {
    uid,
    companyName: String(comp.companyName || "Bez nazwy"),
    companyNip: String(comp.companyNip || "-"),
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
    approxBytes: totalBytes,
    storage: {
      companyBytes,
      styleBytes,
      savedStylesBytes,
      employeesBytes,
      catalogBytes,
      metaBytes,
      totalBytes,
    },
    updatedAt: String(d.updatedAt || ""),
  };
}

export function computeCloudStorageSummary(
  companies: CloudCompanySummary[],
  configs: PrivateConfiguratorRule[],
  accessSettings: AppAccessSettings
): CloudCollectionStorageSummary {
  let companyAndProfileBytes = 0;
  let styleBytes = 0;
  let savedStylesBytes = 0;
  let employeesBytes = 0;
  let catalogBytes = 0;
  let metaBytes = 0;
  let companiesBytes = 0;

  for (const c of companies) {
    companyAndProfileBytes += c.storage.companyBytes;
    styleBytes += c.storage.styleBytes;
    savedStylesBytes += c.storage.savedStylesBytes;
    employeesBytes += c.storage.employeesBytes;
    catalogBytes += c.storage.catalogBytes;
    metaBytes += c.storage.metaBytes;
    companiesBytes += c.storage.totalBytes;
  }

  const configuratorsBytes = configs.reduce((sum, cfg) => sum + measureJsonBytes(cfg), 0);
  const settingsBytes = accessSettings.updatedAt ? measureJsonBytes(accessSettings) : 0;
  const settingsCount = accessSettings.updatedAt ? 1 : 0;
  const totalBytes = companiesBytes + configuratorsBytes + settingsBytes;
  const totalDocs = companies.length + configs.length + settingsCount;

  return {
    companiesBytes,
    companiesCount: companies.length,
    configuratorsBytes,
    configuratorsCount: configs.length,
    settingsBytes,
    settingsCount,
    totalBytes,
    totalDocs,
    breakdown: {
      companyAndProfileBytes,
      styleBytes,
      savedStylesBytes,
      employeesBytes,
      catalogBytes,
      configuratorsBytes,
      settingsAndMetaBytes: settingsBytes + metaBytes,
    },
  };
}

export async function listCloudCompaniesForAdmin(): Promise<CloudCompanySummary[]> {
  const db = await getFirebaseDb();
  if (!db) return [];
  const { collection, getDocs } = await import("firebase/firestore");
  const snap = await getDocs(collection(db, "companies"));
  const rows: CloudCompanySummary[] = [];
  snap.forEach((docSnap) => {
    rows.push(parseCompanyDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
  });
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function parseSubmissionDoc(
  id: string,
  d: Record<string, unknown>
): TallySubmissionRecord {
  const rawStatus = String(d.status || "new");
  const status: TallySubmissionStatus =
    rawStatus === "quoted" || rawStatus === "archived" ? rawStatus : "new";
  const rawAnswers = Array.isArray(d.answers) ? d.answers : [];
  return {
    id,
    eventId: String(d.eventId || id),
    formId: String(d.formId || ""),
    formName: String(d.formName || "Zgłoszenie Tally"),
    cfgSlug: String(d.cfgSlug || ""),
    company: String(d.company || ""),
    userEmail: String(d.userEmail || ""),
    clientName: String(d.clientName || ""),
    clientPhone: String(d.clientPhone || ""),
    status,
    answers: rawAnswers
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
      .map((a, idx) => ({
        key: String(a.key || `field_${idx + 1}`),
        label: String(a.label || `Pole ${idx + 1}`),
        value: String(a.value || ""),
        type: String(a.type || ""),
      })),
    submittedAt: String(d.submittedAt || ""),
    source: "calcupdf-tally-webhook",
  };
}

export async function listTallySubmissionsForAdmin(): Promise<TallySubmissionRecord[]> {
  const db = await getFirebaseDb();
  if (!db) return [];
  const { collection, getDocs } = await import("firebase/firestore");
  const snap = await getDocs(collection(db, "tally_submissions"));
  const rows: TallySubmissionRecord[] = [];
  snap.forEach((docSnap) => {
    rows.push(parseSubmissionDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
  });
  return rows.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export async function updateTallySubmissionStatus(
  id: string,
  status: TallySubmissionStatus
): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) return;
  const { doc, setDoc } = await import("firebase/firestore");
  await setDoc(doc(db, "tally_submissions", id), { status }, { merge: true });
}

export async function deleteTallySubmission(id: string): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) return;
  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, "tally_submissions", id));
}

export interface AdminAuditEntry {
  id: string;
  action:
    | "toggle_global_lock"
    | "create_configurator"
    | "update_configurator"
    | "toggle_configurator_active"
    | "delete_configurator"
    | "delete_company_rodo";
  target: string;
  details: string;
  actorEmail: string;
  createdAt: string;
}

export async function logAdminAuditEvent(
  entry: Omit<AdminAuditEntry, "id" | "createdAt">
): Promise<void> {
  try {
    const db = await getFirebaseDb();
    if (!db) return;
    const { doc, setDoc } = await import("firebase/firestore");
    const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const payload: AdminAuditEntry = {
      id,
      ...entry,
      actorEmail: entry.actorEmail.trim().toLowerCase(),
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, "admin_audit_log", id), payload);
  } catch {
    /* audit logging must never block admin actions */
  }
}

export async function subscribeAdminCloudSync(handlers: {
  onConfigs: (configs: PrivateConfiguratorRule[]) => void;
  onCompanies: (companies: CloudCompanySummary[]) => void;
  onAccessSettings: (settings: AppAccessSettings) => void;
  onSubmissions?: (submissions: TallySubmissionRecord[]) => void;
  onAuditLogs?: (logs: AdminAuditEntry[]) => void;
  onError: (
    err: Error,
    source: "configurators" | "companies" | "settings" | "submissions" | "audit"
  ) => void;
  onSyncTick: (isoTimestamp: string) => void;
}): Promise<() => void> {
  const db = await getFirebaseDb();
  if (!db) {
    throw new Error("Firebase nie jest skonfigurowany.");
  }
  const { collection, doc, onSnapshot } = await import("firebase/firestore");

  const unsubConfigs = onSnapshot(
    collection(db, "private_configurators"),
    (snap) => {
      const items: PrivateConfiguratorRule[] = [];
      snap.forEach((docSnap) => {
        items.push(parseRuleDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      handlers.onConfigs(items);
      handlers.onSyncTick(new Date().toISOString());
    },
    (err) => handlers.onError(err, "configurators")
  );

  const unsubCompanies = onSnapshot(
    collection(db, "companies"),
    (snap) => {
      const rows: CloudCompanySummary[] = [];
      snap.forEach((docSnap) => {
        rows.push(parseCompanyDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      handlers.onCompanies(rows);
      handlers.onSyncTick(new Date().toISOString());
    },
    (err) => handlers.onError(err, "companies")
  );

  const unsubSettings = onSnapshot(
    doc(db, "app_settings", "access"),
    (docSnap) => {
      if (!docSnap.exists()) {
        handlers.onAccessSettings(DEFAULT_APP_ACCESS_SETTINGS);
      } else {
        const d = docSnap.data() as Record<string, unknown>;
        handlers.onAccessSettings({
          configuratorsLocked:
            d.configuratorsLocked === undefined ? true : Boolean(d.configuratorsLocked),
          updatedAt: String(d.updatedAt || ""),
          updatedBy: String(d.updatedBy || ""),
        });
      }
      handlers.onSyncTick(new Date().toISOString());
    },
    (err) => handlers.onError(err, "settings")
  );

  const unsubSubmissions = handlers.onSubmissions
    ? onSnapshot(
        collection(db, "tally_submissions"),
        (snap) => {
          const rows: TallySubmissionRecord[] = [];
          snap.forEach((docSnap) => {
            rows.push(
              parseSubmissionDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
            );
          });
          rows.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
          handlers.onSubmissions?.(rows);
          handlers.onSyncTick(new Date().toISOString());
        },
        (err) => handlers.onError(err, "submissions")
      )
    : () => {};

  const unsubAudit = handlers.onAuditLogs
    ? onSnapshot(
        collection(db, "admin_audit_log"),
        (snap) => {
          const rows: AdminAuditEntry[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data() as Record<string, unknown>;
            rows.push({
              id: docSnap.id,
              action: (String(d.action || "update_configurator") as AdminAuditEntry["action"]),
              target: String(d.target || ""),
              details: String(d.details || ""),
              actorEmail: String(d.actorEmail || ""),
              createdAt: String(d.createdAt || ""),
            });
          });
          rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          handlers.onAuditLogs?.(rows.slice(0, 50));
          handlers.onSyncTick(new Date().toISOString());
        },
        (err) => handlers.onError(err, "audit")
      )
    : () => {};

  return () => {
    unsubConfigs();
    unsubCompanies();
    unsubSettings();
    unsubSubmissions();
    unsubAudit();
  };
}

export async function deleteCloudCompanyAsAdmin(uid: string): Promise<void> {
  const db = await getFirebaseDb();
  if (!db) return;
  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, "companies", uid));
}

export async function clearAdminAuditLog(): Promise<number> {
  const db = await getFirebaseDb();
  if (!db) return 0;
  const { collection, deleteDoc, doc, getDocs } = await import("firebase/firestore");
  const snap = await getDocs(collection(db, "admin_audit_log"));
  let removed = 0;
  await Promise.all(
    snap.docs.map(async (d) => {
      await deleteDoc(doc(db, "admin_audit_log", d.id));
      removed++;
    })
  );
  return removed;
}


/**
 * DEPRECATED legacy reader kept strictly for one-time admin migration from
 * `app_settings/assistant_access` into server-verified UID-bound RBAC (`access_invites`).
 * NEVER used for client-side access authorization.
 */
export async function getLegacyAssistantAllowedEmailsForMigration(): Promise<string[]> {
  const db = await getFirebaseDb();
  if (!db) return [];
  try {
    const { doc, getDoc } = await import("firebase/firestore");
    const snap = await getDoc(doc(db, "app_settings", "assistant_access"));
    if (!snap.exists()) return [];
    const data = snap.data() as { allowedEmails?: unknown };
    if (!Array.isArray(data.allowedEmails)) return [];
    return data.allowedEmails
      .map((e) => (typeof e === "string" ? e.trim().toLowerCase() : ""))
      .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  } catch {
    return [];
  }
}

/**
 * Deprecated compatibility shim: returns empty list for non-admin callers.
 * All assistant access MUST be authorized server-side via `/api/ai-assistants/access` and RBAC.
 */
export async function getAssistantAllowedEmails(): Promise<string[]> {
  return [];
}

/**
 * Deprecated compatibility shim: client-side allowlist bypass has been permanently removed.
 */
export async function hasAssistantEmailAccess(
  _email: string | null | undefined
): Promise<boolean> {
  void _email;
  return false;
}
