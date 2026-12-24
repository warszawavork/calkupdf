/**
 * Cloudflare-Workers-compatible Firestore REST API adapter for Phase 20 Assistant Studio.
 *
 * Security & Atomicity:
 * - Forwards ONLY the verified caller's RS256 Firebase ID Token so Google Firestore Rules
 *   remain the authoritative database-layer enforcer (defense-in-depth).
 * - Uses Firestore `currentDocument.exists=false` precondition on `createProfileAtomic`
 *   so two concurrent creates for the same `ownerUid` cannot produce two profiles.
 * - Throws typed `FirestorePersistenceError("FIRESTORE_RULES_PENDING")` on HTTP 403
 *   when the owner has not yet published Phase 20 Firestore Rules - never falls back to localStorage.
 */

import type { AssistantDataStore } from "./assistantEntitlement";
import type {
  AssistantAccessRecord,
  AssistantAdminAuditEntry,
  AssistantProfileRecord,
} from "./assistantStudioTypes";

export const ASSISTANT_COLLECTIONS = {
  access: "assistant_access",
  profiles: "assistant_profiles",
  audit: "assistant_admin_audit",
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

type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

function toFirestoreValue(val: unknown): FirestoreValue {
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

function fromFirestoreValue(val: FirestoreValue | undefined): unknown {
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

function encodeDocument(obj: object): { fields: Record<string, FirestoreValue> } {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return { fields };
}

function decodeDocument<T>(doc: { fields?: Record<string, FirestoreValue> }): T {
  const out: Record<string, unknown> = {};
  const fields = doc.fields ?? {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out as T;
}

export class FirestoreRestAssistantStore implements AssistantDataStore {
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

  private async request(
    pathAndQuery: string,
    init: RequestInit = {}
  ): Promise<Response> {
    const url = `${this.baseUrl}/${pathAndQuery}`;
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${this.idToken}`);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await this.fetchImpl(url, {
      ...init,
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });

    if (res.status === 403) {
      throw new FirestorePersistenceError(
        "FIRESTORE_RULES_PENDING",
        503,
        "Kolekcje Assistant Studio wymagaja opublikowania minimalnych regul Firestore (PHASE 20) przez wlasciciela projektu."
      );
    }
    return res;
  }

  async getAccess(uid: string): Promise<AssistantAccessRecord | null> {
    const res = await this.request(
      `${ASSISTANT_COLLECTIONS.access}/${encodeURIComponent(uid)}`,
      { method: "GET" }
    );
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        "Nie udalo sie odczytac statusu dostepu z Firestore."
      );
    }
    const json = (await res.json()) as { fields?: Record<string, FirestoreValue> };
    return decodeDocument<AssistantAccessRecord>(json);
  }

  async listAccess(): Promise<AssistantAccessRecord[]> {
    const res = await this.request(`${ASSISTANT_COLLECTIONS.access}?pageSize=200`, {
      method: "GET",
    });
    if (res.status === 404) return [];
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        "Nie udalo sie pobrac listy uprawnien z Firestore."
      );
    }
    const json = (await res.json()) as {
      documents?: Array<{ fields?: Record<string, FirestoreValue> }>;
    };
    return (json.documents ?? []).map((d) => decodeDocument<AssistantAccessRecord>(d));
  }

  async upsertAccess(record: AssistantAccessRecord): Promise<void> {
    const res = await this.request(
      `${ASSISTANT_COLLECTIONS.access}/${encodeURIComponent(record.uid)}`,
      {
        method: "PATCH",
        body: JSON.stringify(encodeDocument(record)),
      }
    );
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        "Nie udalo sie zapisac uprawnien dostepu w Firestore."
      );
    }
  }

  async getProfile(ownerUid: string): Promise<AssistantProfileRecord | null> {
    const res = await this.request(
      `${ASSISTANT_COLLECTIONS.profiles}/${encodeURIComponent(ownerUid)}`,
      { method: "GET" }
    );
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        "Nie udalo sie odczytac profilu asystenta z Firestore."
      );
    }
    const json = (await res.json()) as { fields?: Record<string, FirestoreValue> };
    return decodeDocument<AssistantProfileRecord>(json);
  }

  async listProfiles(): Promise<AssistantProfileRecord[]> {
    const res = await this.request(`${ASSISTANT_COLLECTIONS.profiles}?pageSize=200`, {
      method: "GET",
    });
    if (res.status === 404) return [];
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        "Nie udalo sie pobrac listy profili z Firestore."
      );
    }
    const json = (await res.json()) as {
      documents?: Array<{ fields?: Record<string, FirestoreValue> }>;
    };
    return (json.documents ?? []).map((d) => decodeDocument<AssistantProfileRecord>(d));
  }

  async createProfileAtomic(
    record: AssistantProfileRecord,
    allowOverwriteArchivedGeneration?: number
  ): Promise<{ ok: true } | { ok: false; code: "ALREADY_EXISTS" }> {
    const docPath = `${ASSISTANT_COLLECTIONS.profiles}/${encodeURIComponent(record.ownerUid)}`;

    // True atomic precondition: create ONLY if document does not exist yet
    if (typeof allowOverwriteArchivedGeneration !== "number") {
      const res = await this.request(`${docPath}?currentDocument.exists=false`, {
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
    const res = await this.request(`${docPath}?currentDocument.exists=true`, {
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
    const res = await this.request(`${docPath}?currentDocument.exists=true`, {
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
    const res = await this.request(`${docPath}?currentDocument.exists=false`, {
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
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limitCount)));
    const res = await this.request(`${ASSISTANT_COLLECTIONS.audit}?pageSize=${safeLimit}`, {
      method: "GET",
    });
    if (res.status === 404) return [];
    if (!res.ok) {
      throw new FirestorePersistenceError(
        "FIRESTORE_UNAVAILABLE",
        503,
        "Nie udalo sie pobrac rejestru audytowego z Firestore."
      );
    }
    const json = (await res.json()) as {
      documents?: Array<{ fields?: Record<string, FirestoreValue> }>;
    };
    const entries = (json.documents ?? []).map((d) => decodeDocument<AssistantAdminAuditEntry>(d));
    return entries.sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));
  }
}
