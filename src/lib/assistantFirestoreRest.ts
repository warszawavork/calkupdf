/**
 * Cloudflare-Workers-compatible Firestore REST API adapter for CalcuPDF AI Platform.
 *
 * Security & Atomicity:
 * - Forwards ONLY the verified caller's RS256 Firebase ID Token so Google Firestore Rules
 *   remain the authoritative database-layer enforcer (defense-in-depth).
 * - Uses Firestore `currentDocument.exists=false` precondition on `createProfileAtomic`
 *   so two concurrent creates for the same `ownerUid` cannot produce two profiles.
 * - Throws typed `FirestorePersistenceError("FIRESTORE_RULES_PENDING")` on HTTP 403
 *   when the owner has not yet published updated Firestore Rules - never silently returns 200.
 * - Provides reusable `FirestoreRestDocumentClient` for durable persistence across
 *   RBAC (`access_invites`, `user_roles`), AI Runtime, Control Center, Knowledge Base, and Leads.
 */

import type { AssistantDataStore } from "./assistantEntitlement";
import type {
  AssistantAccessRecord,
  AssistantAdminAuditEntry,
  AssistantBusinessProfileRecord,
  AssistantProfileRecord,
} from "./assistantStudioTypes";

export const ASSISTANT_COLLECTIONS = {
  access: "assistant_access",
  profiles: "assistant_profiles",
  businessProfiles: "assistant_business_profiles",
  audit: "assistant_admin_audit",
  accessInvites: "access_invites",
  userRoles: "user_roles",
  accessAudit: "access_audit_log",
  runtimePublications: "ai_runtime_publications",
  runtimeConversations: "ai_runtime_conversations",
  controlCenterConfig: "ai_control_center_config",
  knowledgeDocs: "ai_knowledge_docs",
  knowledgeChunks: "ai_knowledge_chunks",
  agentCases: "ai_agent_cases",
} as const;

export class FirestorePersistenceError extends Error {
  readonly code: "FIRESTORE_RULES_PENDING" | "FIRESTORE_UNAVAILABLE";
  readonly httpStatus: number;

  constructor(
    code: "FIRESTORE_RULES_PENDING" | "FIRESTORE_UNAVAILABLE",
    httpStatus: number,
    message: string
  ) {
    super(message);
    this.name = "FirestorePersistenceError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

export function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === "string") return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === "object") {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function fromFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val || typeof val !== "object") return null;
  if ("nullValue" in val) return null;
  if ("booleanValue" in val) return val.booleanValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("stringValue" in val) return val.stringValue;
  if ("arrayValue" in val) {
    const arr = val.arrayValue?.values;
    return Array.isArray(arr) ? arr.map((v) => fromFirestoreValue(v)) : [];
  }
  if ("mapValue" in val) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue?.fields ?? {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function encodeDocument(obj: object): { fields: Record<string, FirestoreValue> } {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return { fields };
}

export function decodeDocument<T>(doc: { fields?: Record<string, FirestoreValue> }): T {
  const out: Record<string, unknown> = {};
  const fields = doc.fields ?? {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out as T;
}

/**
 * Reusable low-level Firestore REST client for durable server-side persistence
 * across Cloudflare Workers and Node.js runtimes.
 */
export class FirestoreRestDocumentClient {
  private readonly baseUrl: string;
  private readonly idToken: string;
  private readonly fetchImpl: typeof fetch;

  constructor(params: {
    projectId: string;
    idToken: string;
    fetchImpl?: typeof fetch;
  }) {
    this.baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      params.projectId
    )}/databases/(default)/documents`;
    this.idToken = params.idToken;
    this.fetchImpl = params.fetchImpl ?? fetch;
  }

  async request(pathAndQuery: string, init: RequestInit = {}): Promise<Response> {
    const url = `${this.baseUrl}/${pathAndQuery}`;
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${this.idToken}`);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        ...init,
        headers,
        redirect: "follow",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (res.status === 403) {
      throw new FirestorePersistenceError(
        "FIRESTORE_RULES_PENDING",
        503,
        "Wymagana publikacja aktualnych regul Firestore dla kolekcji AI przez wlasciciela projektu."
      );
    }
    return res;
  }

  async getDoc<T>(collection: string, docId: string): Promise<T | null> {
    const res = await this.request(
      `${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`,
      { method: "GET" }
    );
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        `Nie udalo sie odczytac dokumentu z kolekcji ${collection}.`
      );
    }
    const json = (await res.json()) as { fields?: Record<string, FirestoreValue> };
    return decodeDocument<T>(json);
  }

  async setDoc<T extends object>(collection: string, docId: string, data: T): Promise<void> {
    const res = await this.request(
      `${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(encodeDocument(data)),
      }
    );
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        `Nie udalo sie zapisac dokumentu w kolekcji ${collection}.`
      );
    }
  }

  async deleteDoc(collection: string, docId: string): Promise<void> {
    const res = await this.request(
      `${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`,
      { method: "DELETE" }
    );
    if (res.status === 404) return;
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        `Nie udalo sie usunac dokumentu z kolekcji ${collection}.`
      );
    }
  }

  async listCollection<T>(collection: string, pageSize = 200): Promise<T[]> {
    const safeLimit = Math.max(1, Math.min(300, Math.floor(pageSize)));
    const res = await this.request(
      `${encodeURIComponent(collection)}?pageSize=${safeLimit}`,
      { method: "GET" }
    );
    if (res.status === 404) return [];
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        `Nie udalo sie pobrac kolekcji ${collection} z Firestore.`
      );
    }
    const json = (await res.json()) as {
      documents?: Array<{ fields?: Record<string, FirestoreValue> }>;
    };
    return (json.documents ?? []).map((d) => decodeDocument<T>(d));
  }
}

export class FirestoreRestAssistantStore implements AssistantDataStore {
  private readonly client: FirestoreRestDocumentClient;

  constructor(params: {
    projectId: string;
    idToken: string;
    fetchImpl?: typeof fetch;
  }) {
    this.client = new FirestoreRestDocumentClient(params);
  }

  async getAccess(uid: string): Promise<AssistantAccessRecord | null> {
    return this.client.getDoc<AssistantAccessRecord>(ASSISTANT_COLLECTIONS.access, uid);
  }

  async listAccess(): Promise<AssistantAccessRecord[]> {
    return this.client.listCollection<AssistantAccessRecord>(ASSISTANT_COLLECTIONS.access, 200);
  }

  async upsertAccess(record: AssistantAccessRecord): Promise<void> {
    await this.client.setDoc(ASSISTANT_COLLECTIONS.access, record.uid, record);
  }

  async getProfile(ownerUid: string): Promise<AssistantProfileRecord | null> {
    return this.client.getDoc<AssistantProfileRecord>(ASSISTANT_COLLECTIONS.profiles, ownerUid);
  }

  async listProfiles(): Promise<AssistantProfileRecord[]> {
    return this.client.listCollection<AssistantProfileRecord>(ASSISTANT_COLLECTIONS.profiles, 200);
  }

  async getBusinessProfile(ownerUid: string): Promise<AssistantBusinessProfileRecord | null> {
    return this.client.getDoc<AssistantBusinessProfileRecord>(
      ASSISTANT_COLLECTIONS.businessProfiles,
      ownerUid
    );
  }

  async upsertBusinessProfile(record: AssistantBusinessProfileRecord): Promise<void> {
    await this.client.setDoc(ASSISTANT_COLLECTIONS.businessProfiles, record.ownerUid, record);
  }

  async createProfileAtomic(
    record: AssistantProfileRecord,
    allowOverwriteArchivedGeneration?: number
  ): Promise<{ ok: true } | { ok: false; code: "ALREADY_EXISTS" }> {
    const docPath = `${ASSISTANT_COLLECTIONS.profiles}/${encodeURIComponent(record.ownerUid)}`;

    // True atomic precondition: create ONLY if document does not exist yet
    if (typeof allowOverwriteArchivedGeneration !== "number") {
      const res = await this.client.request(`${docPath}?currentDocument.exists=false`, {
        method: "PATCH",
        body: JSON.stringify(encodeDocument(record)),
      });
      if (res.status === 400 || res.status === 409 || res.status === 412) {
        return { ok: false, code: "ALREADY_EXISTS" };
      }
      if (!res.ok) {
        throw new FirestorePersistenceError(
          "FIRESTORE_UNAVAILABLE",
          503,
          "Nie udalo sie atomowo utworzyc profilu asystenta w Firestore."
        );
      }
      return { ok: true };
    }

    // After explicit audited admin entitlement reset: verify document exists and replace cleanly
    const res = await this.client.request(`${docPath}?currentDocument.exists=true`, {
      method: "PATCH",
      body: JSON.stringify(encodeDocument(record)),
    });
    if (res.status === 409 || res.status === 412) {
      return { ok: false, code: "ALREADY_EXISTS" };
    }
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        "Nie udalo sie zapisac nowego profilu po resecie limitu."
      );
    }
    return { ok: true };
  }

  async updateProfile(record: AssistantProfileRecord): Promise<void> {
    const docPath = `${ASSISTANT_COLLECTIONS.profiles}/${encodeURIComponent(record.ownerUid)}`;
    const res = await this.client.request(`${docPath}?currentDocument.exists=true`, {
      method: "PATCH",
      body: JSON.stringify(encodeDocument(record)),
    });
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        "Nie udalo sie zaktualizowac profilu asystenta w Firestore."
      );
    }
  }

  async appendAudit(entry: AssistantAdminAuditEntry): Promise<void> {
    const docPath = `${ASSISTANT_COLLECTIONS.audit}/${encodeURIComponent(entry.operationId)}`;
    const res = await this.client.request(`${docPath}?currentDocument.exists=false`, {
      method: "PATCH",
      body: JSON.stringify(encodeDocument(entry)),
    });
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        "Nie udalo sie zapisac wpisu audytowego w Firestore."
      );
    }
  }

  async listAudit(limitCount = 60): Promise<AssistantAdminAuditEntry[]> {
    const entries = await this.client.listCollection<AssistantAdminAuditEntry>(
      ASSISTANT_COLLECTIONS.audit,
      limitCount
    );
    return entries.sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));
  }
}
