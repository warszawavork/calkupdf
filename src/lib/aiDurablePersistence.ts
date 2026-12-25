/**
 * Durable Firestore REST write-through persistence helper for CalcuPDF AI Platform.
 *
 * Bridges in-memory runtime caches (`AccessControlStore`, `AiRuntimeStateStore`,
 * `AiControlCenterStore`) with Firestore REST collections whenever a valid
 * `projectId` and caller Firebase ID token are available, while staying fast and
 * deterministic in automated tests / local offline environments.
 */

import {
  ASSISTANT_COLLECTIONS,
  FirestoreRestDocumentClient,
} from "./assistantFirestoreRest";
import type { AccessInviteRecord, UserRoleRecord } from "./accessControl";
import type { AssistantPublicationRecord, ConversationRecord } from "./aiRuntimePublishing";
import type { AiFeatureProfileConfig, LisekAiBehaviorSettings } from "./aiControlCenter";

export interface DurableSyncContext {
  projectId: string | null;
  idToken: string | null;
  fetchImpl?: typeof fetch;
  /** Disable network write-through during unit tests with custom in-memory stores. */
  disabled?: boolean;
}

export interface DurableSyncResult {
  persisted: boolean;
  reason?: "disabled" | "missing_context" | "firestore_rules_pending" | "network_error";
}

function makeClient(ctx: DurableSyncContext): FirestoreRestDocumentClient | null {
  if (ctx.disabled || !ctx.projectId || !ctx.idToken) return null;
  return new FirestoreRestDocumentClient({
    projectId: ctx.projectId,
    idToken: ctx.idToken,
    fetchImpl: ctx.fetchImpl,
  });
}

export async function persistInviteToFirestore(
  ctx: DurableSyncContext,
  invite: AccessInviteRecord
): Promise<DurableSyncResult> {
  const client = makeClient(ctx);
  if (!client) return { persisted: false, reason: ctx.disabled ? "disabled" : "missing_context" };
  try {
    await client.setDoc(ASSISTANT_COLLECTIONS.accessInvites, invite.inviteId, invite);
    return { persisted: true };
  } catch (err) {
    const code = err instanceof Error && "code" in err ? String((err as { code?: unknown }).code) : "";
    return {
      persisted: false,
      reason: code === "FIRESTORE_RULES_PENDING" ? "firestore_rules_pending" : "network_error",
    };
  }
}

export async function persistUserRoleToFirestore(
  ctx: DurableSyncContext,
  record: UserRoleRecord
): Promise<DurableSyncResult> {
  const client = makeClient(ctx);
  if (!client) return { persisted: false, reason: ctx.disabled ? "disabled" : "missing_context" };
  try {
    await client.setDoc(ASSISTANT_COLLECTIONS.userRoles, record.uid, record);
    return { persisted: true };
  } catch (err) {
    const code = err instanceof Error && "code" in err ? String((err as { code?: unknown }).code) : "";
    return {
      persisted: false,
      reason: code === "FIRESTORE_RULES_PENDING" ? "firestore_rules_pending" : "network_error",
    };
  }
}

export interface DurableHydrationResult<T> {
  hydrated: boolean;
  data: T;
  reason?: "disabled" | "missing_context" | "firestore_rules_pending" | "network_error";
}

export async function loadUserRoleFromFirestore(
  ctx: DurableSyncContext,
  uid: string
): Promise<DurableHydrationResult<UserRoleRecord | null>> {
  const client = makeClient(ctx);
  if (!client) {
    return {
      hydrated: false,
      data: null,
      reason: ctx.disabled ? "disabled" : "missing_context",
    };
  }
  try {
    const doc = await client.getDoc<UserRoleRecord>(ASSISTANT_COLLECTIONS.userRoles, uid);
    return { hydrated: true, data: doc };
  } catch (err) {
    const code = err instanceof Error && "code" in err ? String((err as { code?: unknown }).code) : "";
    return {
      hydrated: false,
      data: null,
      reason: code === "FIRESTORE_RULES_PENDING" ? "firestore_rules_pending" : "network_error",
    };
  }
}

export async function loadAccessControlFromFirestore(
  ctx: DurableSyncContext
): Promise<DurableHydrationResult<{ invites: AccessInviteRecord[]; roles: UserRoleRecord[] }>> {
  const client = makeClient(ctx);
  if (!client) {
    return {
      hydrated: false,
      data: { invites: [], roles: [] },
      reason: ctx.disabled ? "disabled" : "missing_context",
    };
  }
  try {
    const [invites, roles] = await Promise.all([
      client.listCollection<AccessInviteRecord>(ASSISTANT_COLLECTIONS.accessInvites, 200),
      client.listCollection<UserRoleRecord>(ASSISTANT_COLLECTIONS.userRoles, 200),
    ]);
    return { hydrated: true, data: { invites, roles } };
  } catch (err) {
    const code = err instanceof Error && "code" in err ? String((err as { code?: unknown }).code) : "";
    return {
      hydrated: false,
      data: { invites: [], roles: [] },
      reason: code === "FIRESTORE_RULES_PENDING" ? "firestore_rules_pending" : "network_error",
    };
  }
}

export async function persistPublicationToFirestore(
  ctx: DurableSyncContext,
  publication: AssistantPublicationRecord
): Promise<DurableSyncResult> {
  const client = makeClient(ctx);
  if (!client) return { persisted: false, reason: ctx.disabled ? "disabled" : "missing_context" };
  try {
    await client.setDoc(
      ASSISTANT_COLLECTIONS.runtimePublications,
      publication.assistantId,
      publication
    );
    return { persisted: true };
  } catch (err) {
    const code = err instanceof Error && "code" in err ? String((err as { code?: unknown }).code) : "";
    return {
      persisted: false,
      reason: code === "FIRESTORE_RULES_PENDING" ? "firestore_rules_pending" : "network_error",
    };
  }
}

export async function persistConversationToFirestore(
  ctx: DurableSyncContext,
  conv: ConversationRecord
): Promise<DurableSyncResult> {
  const client = makeClient(ctx);
  if (!client) return { persisted: false, reason: ctx.disabled ? "disabled" : "missing_context" };
  try {
    await client.setDoc(
      ASSISTANT_COLLECTIONS.runtimeConversations,
      conv.conversationId,
      conv
    );
    return { persisted: true };
  } catch (err) {
    const code = err instanceof Error && "code" in err ? String((err as { code?: unknown }).code) : "";
    return {
      persisted: false,
      reason: code === "FIRESTORE_RULES_PENDING" ? "firestore_rules_pending" : "network_error",
    };
  }
}

export async function persistControlCenterConfigToFirestore(
  ctx: DurableSyncContext,
  payload: {
    globalKillSwitch: boolean;
    profiles: AiFeatureProfileConfig[];
    lisekSettings: LisekAiBehaviorSettings;
    updatedAt: string;
  }
): Promise<DurableSyncResult> {
  const client = makeClient(ctx);
  if (!client) return { persisted: false, reason: ctx.disabled ? "disabled" : "missing_context" };
  try {
    await client.setDoc(ASSISTANT_COLLECTIONS.controlCenterConfig, "singleton", payload);
    return { persisted: true };
  } catch (err) {
    const code = err instanceof Error && "code" in err ? String((err as { code?: unknown }).code) : "";
    return {
      persisted: false,
      reason: code === "FIRESTORE_RULES_PENDING" ? "firestore_rules_pending" : "network_error",
    };
  }
}
