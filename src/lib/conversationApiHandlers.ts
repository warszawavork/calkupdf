/**
 * Server-side API Handlers for Owner AI Conversations Management (Master Prompt 2).
 *
 * Routes:
 * - GET /api/ai-assistants/conversations
 * - GET / PATCH / DELETE /api/ai-assistants/conversations/[conversationId]
 *
 * Security invariants:
 * - RS256 Firebase ID Token verification via `requireSignedInFirebaseUser` + server access check.
 * - Strict CSRF Origin check (`isTrustedAdminOrigin`) on state-changing `PATCH` / `DELETE`.
 * - Strict tenant isolation (`conv.ownerUid === verifiedUid`, unless verified server admin).
 * - Never exposes raw `sessionHash`, `ownerUid` overrides, or internal secrets.
 * - Strict HTTP 405 on unsupported methods.
 */

import { NextResponse } from "next/server";
import { resolveServerPrincipal, type AdminAuthOptions } from "./adminAuth";
import { isTrustedAdminOrigin } from "./aiProviderAdminHandler";
import {
  getSharedAiRuntimeStore,
  toOwnerConversationDetail,
  toOwnerConversationSummary,
  type AiRuntimeStateStore,
} from "./aiRuntimePublishing";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  readStreamBoundedJson,
  sanitizeSingleLine,
} from "./apiSecurity";
import { requireSignedInFirebaseUser } from "./assistantAuth";
import {
  buildDefaultNotGrantedAccess,
  buildImplicitAdminAccess,
  type AssistantDataStore,
} from "./assistantEntitlement";
import {
  FirestorePersistenceError,
  FirestoreRestAssistantStore,
} from "./assistantFirestoreRest";

export interface ConversationHandlerDeps extends AdminAuthOptions {
  runtimeStore?: AiRuntimeStateStore;
  assistantStore?: AssistantDataStore;
}

const VALID_CHANNELS = ["all", "customer", "owner_test"] as const;
const VALID_STATUSES = ["all", "active", "closed"] as const;

function noIndexHeaders(
  requestId: string,
  extra?: Record<string, string>
): Record<string, string> {
  return apiSecurityHeaders(requestId, {
    "Cache-Control": "no-store, private, max-age=0",
    "X-Robots-Tag": "noindex, nofollow",
    ...(extra || {}),
  });
}

export function handleConversationsMethodNotAllowed(allowed: string): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obslugiwana.", requestId },
    { status: 405, headers: noIndexHeaders(requestId, { Allow: allowed }) }
  );
}

function getRuntimeStore(deps?: ConversationHandlerDeps): AiRuntimeStateStore {
  return deps?.runtimeStore ?? getSharedAiRuntimeStore();
}

function getAssistantStore(
  deps: ConversationHandlerDeps | undefined,
  projectId: string,
  idToken: string
): AssistantDataStore {
  if (deps?.assistantStore) return deps.assistantStore;
  return new FirestoreRestAssistantStore({
    projectId,
    idToken,
    fetchImpl: deps?.fetchImpl,
  });
}

function sanitizeConversationId(raw: string): string {
  const cleaned = sanitizeSingleLine(raw, 80);
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(cleaned)) return "";
  return cleaned;
}

async function resolveVerifiedConversationOwner(
  req: Request,
  deps: ConversationHandlerDeps | undefined,
  env: Record<string, string | undefined>,
  nowMs: number
) {
  const auth = await requireSignedInFirebaseUser(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
  });
  if (!auth.ok) {
    return { ok: false as const, status: auth.status, code: auth.code, error: auth.error };
  }

  const principalRes = await resolveServerPrincipal(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
    verifiedUser: auth.user,
  });

  if (!principalRes.ok) {
    if (
      principalRes.code === "ACCOUNT_SUSPENDED" ||
      principalRes.code === "INVITE_REVOKED" ||
      principalRes.code === "INVITE_EXPIRED"
    ) {
      return {
        ok: false as const,
        status: 403,
        code: principalRes.code,
        error: principalRes.error,
      };
    }
  }

  const isPrivilegedRole =
    auth.isAdmin ||
    (principalRes.ok &&
      (principalRes.principal.role === "OWNER_ADMIN" || principalRes.principal.role === "ADMIN"));

  const store = getAssistantStore(deps, auth.projectId, auth.token);
  let rawAccess = null;
  try {
    rawAccess = await store.getAccess(auth.user.uid);
  } catch (err) {
    if (err instanceof FirestorePersistenceError && err.code === "FIRESTORE_RULES_PENDING") {
      if (!isPrivilegedRole) {
        return {
          ok: false as const,
          status: 503,
          code: "FIRESTORE_RULES_PENDING",
          error: err.message,
        };
      }
    } else if (!isPrivilegedRole) {
      return {
        ok: false as const,
        status: 503,
        code: "PERSISTENCE_ERROR",
        error: "Nie udalo sie zweryfikowac uprawnien konta.",
      };
    }
  }

  const rbacActiveAssistantUser =
    principalRes.ok &&
    (principalRes.principal.role === "ASSISTANT_USER" || principalRes.principal.role === "AI_MANAGER") &&
    (!rawAccess || rawAccess.status === "not_granted");

  const effective = isPrivilegedRole
    ? buildImplicitAdminAccess(auth.user.uid, auth.user.email, rawAccess)
    : rbacActiveAssistantUser
      ? buildImplicitAdminAccess(auth.user.uid, auth.user.email, rawAccess)
      : rawAccess && (rawAccess.status === "suspended" || rawAccess.status === "revoked")
        ? rawAccess
        : rawAccess?.status === "active"
          ? rawAccess
          : {
              ...(rawAccess ?? buildDefaultNotGrantedAccess(auth.user.uid, auth.user.email)),
              status: "active" as const,
            };

  if (!isPrivilegedRole && effective.status !== "active") {
    return {
      ok: false as const,
      status: 403,
      code: "ACCESS_DENIED",
      error: "Brak aktywnego dostępu do modułu Asystenci AI.",
    };
  }

  return {
    ok: true as const,
    uid: auth.user.uid,
    isAdmin: isPrivilegedRole,
  };
}

// ============================================================================
// GET /api/ai-assistants/conversations
// ============================================================================

export async function handleOwnerConversationsGet(
  req: Request,
  deps?: ConversationHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const ip = getTrustedCloudflareIp(req);
  const rl = checkRateLimit(`conv-list:${ip}`, 60, 60_000, nowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", error: "Zbyt wiele zapytan. Sprobuj za chwile.", requestId },
      { status: 429, headers: noIndexHeaders(requestId) }
    );
  }

  const owner = await resolveVerifiedConversationOwner(req, deps, env, nowMs);
  if (!owner.ok) {
    return NextResponse.json(
      { ok: false, code: owner.code, error: owner.error, requestId },
      { status: owner.status, headers: noIndexHeaders(requestId) }
    );
  }

  const url = new URL(req.url);
  const channelParam = sanitizeSingleLine(url.searchParams.get("channel") ?? "all", 24);
  const statusParam = sanitizeSingleLine(url.searchParams.get("status") ?? "all", 24);
  const search = sanitizeSingleLine(url.searchParams.get("search") ?? "", 100);
  const limitRaw = Number(url.searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(100, Math.trunc(limitRaw))) : 50;

  const channel = (VALID_CHANNELS as readonly string[]).includes(channelParam)
    ? (channelParam as (typeof VALID_CHANNELS)[number])
    : "all";
  const status = (VALID_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as (typeof VALID_STATUSES)[number])
    : "all";

  const rt = getRuntimeStore(deps);
  const records = rt.ownerListConversations({
    ownerUid: owner.uid,
    channel,
    status,
    search,
    limit,
    nowMs,
  });

  const conversations = records.map(toOwnerConversationSummary);

  return NextResponse.json(
    {
      ok: true,
      conversations,
      total: conversations.length,
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

// ============================================================================
// GET /api/ai-assistants/conversations/[conversationId]
// ============================================================================

export async function handleOwnerConversationDetailGet(
  req: Request,
  conversationIdRaw: string,
  deps?: ConversationHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();

  const owner = await resolveVerifiedConversationOwner(req, deps, env, nowMs);
  if (!owner.ok) {
    return NextResponse.json(
      { ok: false, code: owner.code, error: owner.error, requestId },
      { status: owner.status, headers: noIndexHeaders(requestId) }
    );
  }

  const conversationId = sanitizeConversationId(conversationIdRaw);
  if (!conversationId) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONVERSATION_ID", error: "Nieprawidlowy identyfikator rozmowy.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const rt = getRuntimeStore(deps);
  const found = rt.ownerGetConversationAccess({
    ownerUid: owner.uid,
    conversationId,
    isAdmin: owner.isAdmin,
    nowMs,
  });
  if (!found.ok) {
    const status = found.code === "FORBIDDEN" ? 403 : 404;
    return NextResponse.json(
      {
        ok: false,
        code: found.code,
        error:
          found.code === "FORBIDDEN"
            ? "Brak uprawnien do odczytu rozmowy innego uzytkownika."
            : "Nie znaleziono rozmowy lub jej okres retencji wygasl.",
        requestId,
      },
      { status, headers: noIndexHeaders(requestId) }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      conversation: toOwnerConversationDetail(found.record),
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

// ============================================================================
// PATCH /api/ai-assistants/conversations/[conversationId]
// ============================================================================

export async function handleOwnerConversationPatch(
  req: Request,
  conversationIdRaw: string,
  deps?: ConversationHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, code: "UNTRUSTED_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }
  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONTENT_TYPE", error: "Wymagany Content-Type: application/json.", requestId },
      { status: 415, headers: noIndexHeaders(requestId) }
    );
  }

  const nowMs = deps?.nowMs ?? Date.now();
  const owner = await resolveVerifiedConversationOwner(req, deps, env, nowMs);
  if (!owner.ok) {
    return NextResponse.json(
      { ok: false, code: owner.code, error: owner.error, requestId },
      { status: owner.status, headers: noIndexHeaders(requestId) }
    );
  }

  const conversationId = sanitizeConversationId(conversationIdRaw);
  if (!conversationId) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONVERSATION_ID", error: "Nieprawidlowy identyfikator rozmowy.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 4 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const nextStatus = sanitizeSingleLine(parsed.data.status, 24);
  if (nextStatus !== "active" && nextStatus !== "closed") {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_STATUS",
        error: "Pole status musi miec wartosc 'active' lub 'closed'.",
        requestId,
      },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const rt = getRuntimeStore(deps);
  const updated = rt.ownerUpdateConversationStatus({
    ownerUid: owner.uid,
    conversationId,
    status: nextStatus,
    isAdmin: owner.isAdmin,
    nowMs,
  });

  if (!updated.ok) {
    const status = updated.code === "FORBIDDEN" ? 403 : 404;
    return NextResponse.json(
      {
        ok: false,
        code: updated.code,
        error:
          updated.code === "FORBIDDEN"
            ? "Brak uprawnien do modyfikacji rozmowy innego uzytkownika."
            : "Nie znaleziono rozmowy.",
        requestId,
      },
      { status, headers: noIndexHeaders(requestId) }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      conversation: toOwnerConversationDetail(updated.record),
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

// ============================================================================
// DELETE /api/ai-assistants/conversations/[conversationId]
// ============================================================================

export async function handleOwnerConversationDelete(
  req: Request,
  conversationIdRaw: string,
  deps?: ConversationHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, code: "UNTRUSTED_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }

  const nowMs = deps?.nowMs ?? Date.now();
  const owner = await resolveVerifiedConversationOwner(req, deps, env, nowMs);
  if (!owner.ok) {
    return NextResponse.json(
      { ok: false, code: owner.code, error: owner.error, requestId },
      { status: owner.status, headers: noIndexHeaders(requestId) }
    );
  }

  const conversationId = sanitizeConversationId(conversationIdRaw);
  if (!conversationId) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONVERSATION_ID", error: "Nieprawidlowy identyfikator rozmowy.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const rt = getRuntimeStore(deps);
  const deleted = rt.ownerUpdateConversationStatus({
    ownerUid: owner.uid,
    conversationId,
    status: "deleted",
    isAdmin: owner.isAdmin,
    nowMs,
  });

  if (!deleted.ok) {
    const status = deleted.code === "FORBIDDEN" ? 403 : 404;
    return NextResponse.json(
      {
        ok: false,
        code: deleted.code,
        error:
          deleted.code === "FORBIDDEN"
            ? "Brak uprawnien do usuniecia rozmowy innego uzytkownika."
            : "Nie znaleziono rozmowy.",
        requestId,
      },
      { status, headers: noIndexHeaders(requestId) }
    );
  }

  return NextResponse.json(
    { ok: true, deleted: true, conversationId, requestId },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}
