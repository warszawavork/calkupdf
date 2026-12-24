"use client";

/**
 * Firestore metadata repository for AI Provider Manager.
 *
 * Security & honesty invariants:
 * - NEVER stores raw API keys, credentials, or secrets (`assertNoSecretFields` runs before every write).
 * - NEVER silently falls back to `localStorage` as a production database.
 * - Uses atomic Firestore `writeBatch` for primary-key transitions so two primary keys
 *   cannot coexist for the same (provider, environment) scope.
 * - Gracefully reports `permission_denied` when the owner has not yet deployed updated
 *   Firestore Rules for the `ai_provider_*` collections.
 */

import { getFirebaseDb } from "./firebase";
import {
  assertNoSecretFields,
  type AiProviderAuditEntry,
  type ProviderKeyRecord,
  type UsageLedgerEntry,
} from "./aiProviderManagerTypes";
import {
  DEFAULT_AI_SYSTEM_LIMITS,
  type AiSystemLimitsConfig,
} from "./aiProviderLimits";

export const AI_PROVIDER_COLLECTIONS = {
  keys: "ai_provider_keys",
  limits: "ai_limits",
  usage: "ai_provider_usage",
  audit: "ai_provider_audit",
} as const;

export interface AiProviderFirestoreSnapshot {
  keys: ProviderKeyRecord[];
  limits: AiSystemLimitsConfig;
  usage: UsageLedgerEntry[];
  audit: AiProviderAuditEntry[];
  storageStatus: "firestore_connected" | "firestore_rules_pending" | "firebase_not_configured";
  storageMessage: string | null;
}

function isPermissionError(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? "";
  const msg = err instanceof Error ? err.message : String(err);
  return code.includes("permission-denied") || /missing or insufficient permissions/i.test(msg);
}

export async function loadAiProviderManagerData(): Promise<AiProviderFirestoreSnapshot> {
  const db = await getFirebaseDb();
  if (!db) {
    return {
      keys: [],
      limits: DEFAULT_AI_SYSTEM_LIMITS,
      usage: [],
      audit: [],
      storageStatus: "firebase_not_configured",
      storageMessage:
        "Firebase Firestore nie jest skonfigurowany w tym srodowisku - podglad dziala bez trwalego zapisu w chmurze.",
    };
  }

  try {
    const { collection, doc, getDoc, getDocs, limit, orderBy, query } = await import(
      "firebase/firestore"
    );

    const [keysSnap, limitsSnap, usageSnap, auditSnap] = await Promise.all([
      getDocs(collection(db, AI_PROVIDER_COLLECTIONS.keys)),
      getDoc(doc(db, AI_PROVIDER_COLLECTIONS.limits, "global")),
      getDocs(
        query(
          collection(db, AI_PROVIDER_COLLECTIONS.usage),
          orderBy("createdAt", "desc"),
          limit(200)
        )
      ),
      getDocs(
        query(
          collection(db, AI_PROVIDER_COLLECTIONS.audit),
          orderBy("createdAt", "desc"),
          limit(80)
        )
      ),
    ]);

    const keys = keysSnap.docs
      .map((d) => ({ ...(d.data() as ProviderKeyRecord), id: d.id }))
      .sort((a, b) => {
        if (a.provider !== b.provider) return a.provider.localeCompare(b.provider);
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        return a.priority - b.priority;
      });

    const limits: AiSystemLimitsConfig = limitsSnap.exists()
      ? { ...DEFAULT_AI_SYSTEM_LIMITS, ...(limitsSnap.data() as Partial<AiSystemLimitsConfig>) }
      : DEFAULT_AI_SYSTEM_LIMITS;

    const usage = usageSnap.docs.map((d) => d.data() as UsageLedgerEntry);
    const audit = auditSnap.docs.map((d) => ({
      ...(d.data() as AiProviderAuditEntry),
      id: d.id,
    }));

    return {
      keys,
      limits,
      usage,
      audit,
      storageStatus: "firestore_connected",
      storageMessage: null,
    };
  } catch (err) {
    if (isPermissionError(err)) {
      return {
        keys: [],
        limits: DEFAULT_AI_SYSTEM_LIMITS,
        usage: [],
        audit: [],
        storageStatus: "firestore_rules_pending",
        storageMessage:
          "Kolekcje ai_provider_* w Firestore sa domyslnie zablokowane (fail-closed) do czasu recznego wdrozenia zaktualizowanych regul Firestore przez wlasciciela. Konfiguracja nie jest zapisywana w localStorage.",
      };
    }
    throw err;
  }
}

/**
 * Atomically saves a validated metadata-only ProviderKeyRecord and demotes any
 * conflicting primary key in the same (provider, environment) scope.
 */
export async function saveProviderKeyAtomic(
  record: ProviderKeyRecord,
  demotedPeers: readonly ProviderKeyRecord[]
): Promise<{ ok: true } | { ok: false; permissionDenied: boolean; error: string }> {
  const secretCheck = assertNoSecretFields(record);
  if (!secretCheck.ok) {
    return {
      ok: false,
      permissionDenied: false,
      error: "Zablokowano zapis: wykryto niedozwolone pole sekretu.",
    };
  }

  const db = await getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      permissionDenied: false,
      error: "Brak skonfigurowanej bazy Firestore.",
    };
  }

  try {
    const { doc, writeBatch } = await import("firebase/firestore");
    const batch = writeBatch(db);
    batch.set(doc(db, AI_PROVIDER_COLLECTIONS.keys, record.id), record, { merge: false });
    for (const peer of demotedPeers) {
      const peerCheck = assertNoSecretFields(peer);
      if (!peerCheck.ok) {
        return {
          ok: false,
          permissionDenied: false,
          error: "Zablokowano zapis: wykryto niedozwolone pole sekretu w rekordzie powiazanym.",
        };
      }
      batch.set(doc(db, AI_PROVIDER_COLLECTIONS.keys, peer.id), peer, { merge: false });
    }
    await batch.commit();
    return { ok: true };
  } catch (err) {
    if (isPermissionError(err)) {
      return {
        ok: false,
        permissionDenied: true,
        error:
          "Firestore odrzucil zapis (permission-denied) - opublikuj nowe reguly dla kolekcji ai_provider_* przed trwalym zapisem w chmurze.",
      };
    }
    return {
      ok: false,
      permissionDenied: false,
      error: err instanceof Error ? err.message : "Nie udalo sie zapisac profilu klucza w Firestore.",
    };
  }
}

export async function saveAiLimitsToFirestore(
  limits: AiSystemLimitsConfig
): Promise<{ ok: true } | { ok: false; permissionDenied: boolean; error: string }> {
  const secretCheck = assertNoSecretFields(limits);
  if (!secretCheck.ok) {
    return { ok: false, permissionDenied: false, error: "Wykryto niedozwolone pole sekretu." };
  }
  const db = await getFirebaseDb();
  if (!db) {
    return { ok: false, permissionDenied: false, error: "Brak skonfigurowanej bazy Firestore." };
  }
  try {
    const { doc, setDoc } = await import("firebase/firestore");
    await setDoc(doc(db, AI_PROVIDER_COLLECTIONS.limits, "global"), limits, { merge: false });
    return { ok: true };
  } catch (err) {
    if (isPermissionError(err)) {
      return {
        ok: false,
        permissionDenied: true,
        error: "Firestore odrzucil zapis limitow (permission-denied) - reguly ai_limits czekaja na publikacje.",
      };
    }
    return {
      ok: false,
      permissionDenied: false,
      error: err instanceof Error ? err.message : "Blad zapisu limitow w Firestore.",
    };
  }
}

export async function appendAiProviderAuditEntry(
  entry: AiProviderAuditEntry
): Promise<void> {
  const check = assertNoSecretFields(entry);
  if (!check.ok) return;
  const db = await getFirebaseDb();
  if (!db) return;
  try {
    const { doc, setDoc } = await import("firebase/firestore");
    await setDoc(doc(db, AI_PROVIDER_COLLECTIONS.audit, entry.id), entry, { merge: false });
  } catch {
    /* non-fatal if Firestore rules are not yet published */
  }
}
