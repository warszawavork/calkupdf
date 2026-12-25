/**
 * Phase 23 Hardened API Handlers for AI Agent Tools, Confirmation Flow,
 * Owner Cases Inbox (Leads & Human Handoff), and Admin AI Agent Operations.
 *
 * Security invariants:
 * - Every response sets `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store`.
 * - Strict RS256 Firebase Auth on owner/admin routes + CSRF Origin verification on mutations.
 * - Strict HTTP 405 on unsupported methods.
 * - Stream-bounded JSON body parsing.
 * - Server-derived `tenantScope` (rejects client attempts to pass `ownerUid`/`tenantScope`/`tenantId`).
 * - Admin endpoint exposes kill switches, quotas, counts, and metadata audit ONLY
 *   (no raw private lead contact info or customer messages).
 * - Fail-closed when Phase 23 env flags are false (returns 503).
 */

import { NextResponse } from "next/server";
import { requireRoleAuth, type AdminAuthOptions } from "./adminAuth";
import { getSharedAiControlCenterStore } from "./aiControlCenter";
import { getSharedAgentCaseStore, type AgentCaseStore } from "./agentCaseStore";
import { inspectNotificationEnvStatus } from "./agentNotifications";
import { executeAgentToolCall } from "./agentToolExecutor";
import {
  AGENT_TOOL_IDS,
  AGENT_TOOL_REGISTRY,
  evaluateToolAvailability,
  isKnownAgentToolId,
} from "./agentToolRegistry";
import {
  HANDOFF_STATUS_VALUES,
  LEAD_STATUS_VALUES,
  readAgentFeatureFlags,
  type AgentFeatureFlags,
  type AgentLimitsConfig,
  type AgentToolId,
  type HandoffStatus,
  type LeadStatus,
} from "./agentTypes";
import { isTrustedAdminOrigin } from "./aiProviderAdminHandler";
import { isValidTelegramChatId } from "./aiProviderGuard";
import { readAiRuntimeFlags } from "./aiRuntimeFlags";
import {
  generateOpaqueSessionId,
  getSharedAiRuntimeStore,
  isValidOpaquePublicToken,
  isValidOpaqueSessionId,
  sha256Hex,
} from "./aiRuntimePublishing";
import {
  apiSecurityHeaders,
  checkRateLimit,
  createRequestId,
  getTrustedCloudflareIp,
  isJsonContentType,
  isValidEmail,
  readStreamBoundedJson,
  sanitizeSingleLine,
} from "./apiSecurity";
import { resolveAssistantStudioActor } from "./assistantAuth";
import {
  buildDefaultNotGrantedAccess,
  buildImplicitAdminAccess,
  type AssistantDataStore,
} from "./assistantEntitlement";
import { FirestoreRestAssistantStore } from "./assistantFirestoreRest";
import type { AssistantProfileRecord } from "./assistantStudioTypes";
import { getSharedKnowledgeState } from "./knowledgeApiHandlers";
import { deriveTenantScopeId, sha256HexString } from "./knowledgeFileSecurity";
import type { KnowledgeRepository } from "./knowledgePipeline";
import type { EmbeddingAdapter, KnowledgeVectorIndex } from "./knowledgeVectors";

export interface AgentHandlerDeps extends AdminAuthOptions {
  store?: AgentCaseStore;
  assistantStore?: AssistantDataStore;
  flags?: AgentFeatureFlags;
  knowledgeRepo?: KnowledgeRepository;
  vectorIndex?: KnowledgeVectorIndex;
  embeddingAdapter?: EmbeddingAdapter;
  publicAssistantResolver?: (publicId: string) => Promise<AssistantProfileRecord | null>;
}

const FORBIDDEN_TENANT_FIELDS = ["ownerUid", "tenantId", "tenantScope", "isAdmin", "role"] as const;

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

export function handleAgentMethodNotAllowed(allowed: string): NextResponse {
  const requestId = createRequestId();
  return NextResponse.json(
    { ok: false, error: "Metoda HTTP nie jest obslugiwana.", requestId },
    { status: 405, headers: noIndexHeaders(requestId, { Allow: allowed }) }
  );
}

function getStore(deps?: AgentHandlerDeps): AgentCaseStore {
  return deps?.store ?? getSharedAgentCaseStore();
}

function getFlags(deps?: AgentHandlerDeps, env: Record<string, string | undefined> = process.env): AgentFeatureFlags {
  return deps?.flags ?? readAgentFeatureFlags(env);
}

function isAgentControlBlocked(): { blocked: boolean; reason: string } {
  const cc = getSharedAiControlCenterStore();
  if (cc.isGlobalKillSwitchActive()) {
    return { blocked: true, reason: "Globalny wylacznik awaryjny AI jest aktywny." };
  }
  const profile = cc.getProfile("agent_tools");
  if (profile.updatedAt !== "" && !profile.enabled) {
    return {
      blocked: true,
      reason: "Modul narzedzi agenta AI zostal wylaczony w centralnych ustawieniach systemowych.",
    };
  }
  return { blocked: false, reason: "" };
}

function hasForbiddenOverrideField(body: Record<string, unknown>): string | null {
  for (const field of FORBIDDEN_TENANT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
      return field;
    }
  }
  return null;
}

function resolveAssistantStore(
  deps: AgentHandlerDeps | undefined,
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

const AGENT_SESSION_COOKIE_NAME = "calcupdf_ai_sess";

function readAgentSessionCookie(req: Request): string | null {
  const cookieHeader = req.headers.get("cookie");
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const name = part.slice(0, eq).trim();
    if (name !== AGENT_SESSION_COOKIE_NAME) continue;
    const value = part.slice(eq + 1).trim();
    if (isValidOpaqueSessionId(value)) return value;
  }
  return null;
}

function isAssistantToolEligibleStatus(status: AssistantProfileRecord["status"] | undefined): boolean {
  return status === "active" || status === "published";
}

async function resolveOwnerProfile(
  req: Request,
  deps: AgentHandlerDeps | undefined,
  env: Record<string, string | undefined>,
  nowMs: number
) {
  const auth = await resolveAssistantStudioActor(req, {
    env,
    nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return { ok: false as const, status: auth.status, code: auth.code, error: auth.error };
  }
  const assistantStore = resolveAssistantStore(deps, auth.projectId, auth.token);
  const rawAccess = await assistantStore.getAccess(auth.user.uid);
  const rbacEffective =
    auth.rbacStudioAuthorized && (!rawAccess || rawAccess.status === "not_granted")
      ? {
          ...(rawAccess ?? buildDefaultNotGrantedAccess(auth.user.uid, auth.user.email)),
          status: "active" as const,
        }
      : rawAccess && (rawAccess.status === "suspended" || rawAccess.status === "revoked")
        ? rawAccess
        : rawAccess?.status === "active"
          ? rawAccess
          : {
              ...(rawAccess ?? buildDefaultNotGrantedAccess(auth.user.uid, auth.user.email)),
              status: "active" as const,
            };
  const effective = auth.isAdmin
    ? buildImplicitAdminAccess(auth.user.uid, auth.user.email, rawAccess)
    : rbacEffective;

  if (!auth.isAdmin && effective.status !== "active") {
    return {
      ok: false as const,
      status: 403,
      code:
        effective.status === "suspended"
          ? "ACCESS_SUSPENDED"
          : effective.status === "revoked"
            ? "ACCESS_REVOKED"
            : "ACCESS_DENIED",
      error: "Brak aktywnego dostępu do modułu Asystenci AI.",
    };
  }

  const profile = await assistantStore.getProfile(auth.user.uid);
  if (!profile) {
    return {
      ok: false as const,
      status: 404,
      code: "ASSISTANT_NOT_FOUND",
      error: "Najpierw utworz profil asystenta w Studio Kreatora.",
    };
  }

  const tenantScope = await deriveTenantScopeId({
    ownerUid: auth.user.uid,
    assistantId: profile.assistantId,
    hmacSecret: env.KNOWLEDGE_TENANT_HMAC_SECRET,
  });
  return { ok: true as const, user: auth.user, isAdmin: auth.isAdmin, profile, tenantScope };
}

function buildPublicToolCatalog(params: {
  flags: AgentFeatureFlags;
  store: AgentCaseStore;
  tenantScope: string;
  assistantId: string;
  ownerUid: string;
  assistantActive: boolean;
}) {
  const policy = params.store.getAdminPolicy();
  const ownerPerms = params.store.getToolPermissions(
    params.tenantScope,
    params.assistantId,
    params.ownerUid
  );
  return AGENT_TOOL_IDS.map((toolId) => {
    const def = AGENT_TOOL_REGISTRY[toolId];
    const avail = evaluateToolAvailability({
      toolId,
      flags: params.flags,
      adminPolicy: policy,
      ownerPermissions: ownerPerms,
      assistantId: params.assistantId,
      assistantActive: params.assistantActive,
    });
    return {
      toolId: def.toolId,
      displayName: def.displayName,
      description: def.description,
      category: def.category,
      sideEffectLevel: def.sideEffectLevel,
      confirmationRequired: def.confirmationRequired,
      requiredFlag: def.requiredFlag,
      ownerEnabled: ownerPerms.enabledTools[toolId] === true,
      effectivelyAllowed: avail.allowed,
      blockedReasonCode: avail.reasonCode,
      blockedReasonMessage: avail.reasonMessage,
    };
  });
}

// ============================================================================
// 1. GET / PATCH / POST /api/ai-assistants/agent/tools
// ============================================================================

export async function handleAgentToolSettingsGet(
  req: Request,
  deps?: AgentHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const flags = getFlags(deps, env);
  const store = getStore(deps);

  const owner = await resolveOwnerProfile(req, deps, env, nowMs);
  if (!owner.ok) {
    return NextResponse.json(
      { ok: false, code: owner.code, error: owner.error, requestId },
      { status: owner.status, headers: noIndexHeaders(requestId) }
    );
  }

  const tools = buildPublicToolCatalog({
    flags,
    store,
    tenantScope: owner.tenantScope,
    assistantId: owner.profile.assistantId,
    ownerUid: owner.user.uid,
    assistantActive: isAssistantToolEligibleStatus(owner.profile.status),
  });

  return NextResponse.json(
    {
      ok: true,
      assistantId: owner.profile.assistantId,
      flags,
      tools,
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

export async function handleAgentToolSettingsPatch(
  req: Request,
  deps?: AgentHandlerDeps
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
  const store = getStore(deps);
  const flags = getFlags(deps, env);

  const owner = await resolveOwnerProfile(req, deps, env, nowMs);
  if (!owner.ok) {
    return NextResponse.json(
      { ok: false, code: owner.code, error: owner.error, requestId },
      { status: owner.status, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 8 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const forbidden = hasForbiddenOverrideField(parsed.data);
  if (forbidden) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_FIELD", error: `Pole '${forbidden}' jest zablokowane.`, requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const rawMap = parsed.data.enabledTools;
  if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_PAYLOAD", error: "Wymagany obiekt enabledTools.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const current = store.getToolPermissions(
    owner.tenantScope,
    owner.profile.assistantId,
    owner.user.uid
  );
  const nextEnabled = { ...current.enabledTools };
  for (const [k, v] of Object.entries(rawMap as Record<string, unknown>)) {
    if (!isKnownAgentToolId(k)) {
      return NextResponse.json(
        { ok: false, code: "UNKNOWN_TOOL", error: `Nieznane lub nieobslugiwane narzedzie: '${sanitizeSingleLine(k, 48)}'.`, requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    if (typeof v !== "boolean") {
      return NextResponse.json(
        { ok: false, code: "INVALID_TOGGLE", error: `Wartosc dla '${k}' musi byc logiczna (true/false).`, requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    nextEnabled[k] = v;
  }

  store.saveToolPermissions(owner.tenantScope, {
    assistantId: owner.profile.assistantId,
    ownerUid: owner.user.uid,
    enabledTools: nextEnabled,
    updatedAt: new Date(nowMs).toISOString(),
  });

  store.appendAudit({
    toolId: "tool_settings_update",
    operationId: requestId,
    assistantId: owner.profile.assistantId,
    ownerUid: owner.user.uid,
    conversationId: "owner_settings",
    sessionHash: await sha256HexString(`owner:${owner.user.uid}`),
    executionStatus: "ok",
    approvalStatus: "confirmed",
    latencyMs: 0,
    errorCode: null,
  });

  const tools = buildPublicToolCatalog({
    flags,
    store,
    tenantScope: owner.tenantScope,
    assistantId: owner.profile.assistantId,
    ownerUid: owner.user.uid,
    assistantActive: isAssistantToolEligibleStatus(owner.profile.status),
  });

  return NextResponse.json(
    { ok: true, tools, requestId },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

async function resolveToolCallerContext(
  req: Request,
  body: Record<string, unknown>,
  deps: AgentHandlerDeps | undefined,
  env: Record<string, string | undefined>,
  nowMs: number
): Promise<
  | {
      ok: true;
      profile: AssistantProfileRecord;
      tenantScope: string;
      sessionHash: string;
      conversationId: string;
      setSessionCookieHeader?: string;
    }
  | { ok: false; status: number; code: string; error: string }
> {
  const publicId = sanitizeSingleLine(body.publicId, 80);
  const conversationId =
    sanitizeSingleLine(body.conversationId, 64).replace(/[^a-zA-Z0-9_-]/g, "") || "conv_default";

  if (publicId) {
    const rtFlags = readAiRuntimeFlags(env);
    if (!rtFlags.AI_PUBLIC_CHAT_ENABLED && !deps?.publicAssistantResolver) {
      return {
        ok: false,
        status: 503,
        code: "PUBLIC_CHAT_DISABLED",
        error: "Publiczny dostep do asystenta jest wylaczony.",
      };
    }
    if (!isValidOpaquePublicToken(publicId)) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_PUBLIC_ID",
        error: "Nieprawidlowy identyfikator publiczny asystenta.",
      };
    }

    let profile: AssistantProfileRecord | null = null;
    if (deps?.publicAssistantResolver) {
      profile = await deps.publicAssistantResolver(publicId);
    } else {
      const runtimeStore = getSharedAiRuntimeStore();
      const tokenHash = await sha256Hex(publicId);
      const found = runtimeStore.getPublicationByTokenHash(tokenHash);
      if (found) {
        const policy = runtimeStore.getPolicy();
        const isSuspended = policy.suspendedAssistantIds.includes(found.profile.assistantId);
        if (
          found.publication.status === "published" &&
          !policy.globalKillSwitch &&
          !isSuspended
        ) {
          profile = found.profile;
        }
      }
    }

    if (!profile || !isAssistantToolEligibleStatus(profile.status)) {
      return {
        ok: false,
        status: 404,
        code: "ASSISTANT_NOT_FOUND",
        error: "Asystent nie zostal znaleziony lub jest nieaktywny.",
      };
    }
    const tenantScope = await deriveTenantScopeId({
      ownerUid: profile.ownerUid,
      assistantId: profile.assistantId,
      hmacSecret: env.KNOWLEDGE_TENANT_HMAC_SECRET,
    });

    const cookieSessionId = readAgentSessionCookie(req);
    let sessionKeyMaterial: string;
    let setSessionCookieHeader: string | undefined;
    if (cookieSessionId) {
      sessionKeyMaterial = cookieSessionId;
    } else if (deps?.publicAssistantResolver && typeof body.clientSessionId === "string" && body.clientSessionId.trim()) {
      sessionKeyMaterial = sanitizeSingleLine(body.clientSessionId, 80);
    } else {
      const minted = generateOpaqueSessionId();
      sessionKeyMaterial = minted;
      setSessionCookieHeader = `${AGENT_SESSION_COOKIE_NAME}=${minted}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=86400`;
    }

    const sessionHash = await sha256HexString(`pub:${publicId}:${sessionKeyMaterial}`);
    return {
      ok: true,
      profile,
      tenantScope,
      sessionHash,
      conversationId,
      setSessionCookieHeader,
    };
  }

  const owner = await resolveOwnerProfile(req, deps, env, nowMs);
  if (!owner.ok) return owner;
  const sessionHash = await sha256HexString(`owner:${owner.user.uid}:${conversationId}`);
  return {
    ok: true,
    profile: owner.profile,
    tenantScope: owner.tenantScope,
    sessionHash,
    conversationId,
  };
}

export async function handleAgentToolExecutePost(
  req: Request,
  deps?: AgentHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  if (!isTrustedAdminOrigin(req, env)) {
    return NextResponse.json(
      { ok: false, code: "UNTRUSTED_ORIGIN", error: "Niedozwolone zrodlo zadania.", requestId },
      { status: 403, headers: noIndexHeaders(requestId) }
    );
  }
  const ip = getTrustedCloudflareIp(req);
  const rl = checkRateLimit(`agent-tool:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", error: "Zbyt wiele zadan. Sprobuj pozniej.", requestId },
      { status: 429, headers: noIndexHeaders(requestId) }
    );
  }
  if (!isJsonContentType(req)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_CONTENT_TYPE", error: "Wymagany Content-Type: application/json.", requestId },
      { status: 415, headers: noIndexHeaders(requestId) }
    );
  }

  const nowMs = deps?.nowMs ?? Date.now();
  const flags = getFlags(deps, env);

  if (!flags.AI_AGENT_TOOLS_ENABLED) {
    return NextResponse.json(
      {
        ok: false,
        code: "AGENT_TOOLS_DISABLED",
        error: "Narzedzia agenta AI sa obecnie wylaczone (fail-closed).",
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }
  const agentControlBlock = isAgentControlBlocked();
  if (agentControlBlock.blocked) {
    return NextResponse.json(
      {
        ok: false,
        code: "AI_CONTROL_BLOCKED",
        error: agentControlBlock.reason,
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 16 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const forbidden = hasForbiddenOverrideField(parsed.data);
  if (forbidden) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_FIELD", error: `Pole '${forbidden}' jest zablokowane.`, requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const caller = await resolveToolCallerContext(req, parsed.data, deps, env, nowMs);
  if (!caller.ok) {
    return NextResponse.json(
      { ok: false, code: caller.code, error: caller.error, requestId },
      { status: caller.status, headers: noIndexHeaders(requestId) }
    );
  }

  const kbState = getSharedKnowledgeState();
  const res = await executeAgentToolCall({
    toolId: typeof parsed.data.toolId === "string" ? parsed.data.toolId : "",
    rawArgs: parsed.data.args,
    ctx: {
      store: getStore(deps),
      assistantProfile: caller.profile,
      tenantScope: caller.tenantScope,
      sessionHash: caller.sessionHash,
      conversationId: caller.conversationId,
      flags,
      knowledgeRepo: deps?.knowledgeRepo ?? kbState.repo,
      vectorIndex: deps?.vectorIndex ?? kbState.vectorIndex,
      embeddingAdapter: deps?.embeddingAdapter,
      env,
      fetchImpl: deps?.fetchImpl,
      nowMs,
    },
  });

  const responseHeaders = noIndexHeaders(
    requestId,
    caller.setSessionCookieHeader ? { "Set-Cookie": caller.setSessionCookieHeader } : undefined
  );

  if (!res.ok) {
    return NextResponse.json(
      { ok: false, code: res.code, error: res.error, operationId: res.operationId, requestId },
      { status: res.status, headers: responseHeaders }
    );
  }

  return NextResponse.json({ ...res, requestId }, { status: 200, headers: responseHeaders });
}

// ============================================================================
// 2. POST /api/ai-assistants/agent/confirm
// ============================================================================

export async function handleAgentConfirmPost(
  req: Request,
  deps?: AgentHandlerDeps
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
  const flags = getFlags(deps, env);
  if (!flags.AI_AGENT_TOOLS_ENABLED) {
    return NextResponse.json(
      {
        ok: false,
        code: "AGENT_TOOLS_DISABLED",
        error: "Narzedzia agenta AI sa obecnie wylaczone (fail-closed).",
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }
  const agentControlBlock = isAgentControlBlocked();
  if (agentControlBlock.blocked) {
    return NextResponse.json(
      {
        ok: false,
        code: "AI_CONTROL_BLOCKED",
        error: agentControlBlock.reason,
        requestId,
      },
      { status: 503, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 16 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const forbidden = hasForbiddenOverrideField(parsed.data);
  if (forbidden) {
    return NextResponse.json(
      { ok: false, code: "FORBIDDEN_FIELD", error: `Pole '${forbidden}' jest zablokowane.`, requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const actionId = sanitizeSingleLine(parsed.data.actionId, 80);
  const confirmationToken = sanitizeSingleLine(parsed.data.confirmationToken, 120);
  if (!actionId || !confirmationToken) {
    return NextResponse.json(
      { ok: false, code: "CONFIRMATION_MISSING", error: "Brak actionId lub confirmationToken.", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const caller = await resolveToolCallerContext(req, parsed.data, deps, env, nowMs);
  if (!caller.ok) {
    return NextResponse.json(
      { ok: false, code: caller.code, error: caller.error, requestId },
      { status: caller.status, headers: noIndexHeaders(requestId) }
    );
  }

  const kbState = getSharedKnowledgeState();
  const res = await executeAgentToolCall({
    toolId: typeof parsed.data.toolId === "string" ? parsed.data.toolId : "",
    rawArgs: parsed.data.args,
    ctx: {
      store: getStore(deps),
      assistantProfile: caller.profile,
      tenantScope: caller.tenantScope,
      sessionHash: caller.sessionHash,
      conversationId: caller.conversationId,
      flags,
      knowledgeRepo: deps?.knowledgeRepo ?? kbState.repo,
      vectorIndex: deps?.vectorIndex ?? kbState.vectorIndex,
      embeddingAdapter: deps?.embeddingAdapter,
      env,
      fetchImpl: deps?.fetchImpl,
      nowMs,
      confirmation: { actionId, confirmationToken },
    },
  });

  if (!res.ok) {
    return NextResponse.json(
      { ok: false, code: res.code, error: res.error, operationId: res.operationId, requestId },
      { status: res.status, headers: noIndexHeaders(requestId) }
    );
  }

  return NextResponse.json({ ...res, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
}

// ============================================================================
// 3. GET / PATCH / DELETE /api/ai-assistants/cases (Owner Inbox)
// ============================================================================

export async function handleOwnerCasesGet(
  req: Request,
  deps?: AgentHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const nowMs = deps?.nowMs ?? Date.now();
  const store = getStore(deps);
  const flags = getFlags(deps, env);

  const owner = await resolveOwnerProfile(req, deps, env, nowMs);
  if (!owner.ok) {
    return NextResponse.json(
      { ok: false, code: owner.code, error: owner.error, requestId },
      { status: owner.status, headers: noIndexHeaders(requestId) }
    );
  }

  const url = new URL(req.url);
  const search = sanitizeSingleLine(url.searchParams.get("search") ?? "", 80);
  const leadStatusParam = sanitizeSingleLine(url.searchParams.get("leadStatus") ?? "all", 32);
  const handoffStatusParam = sanitizeSingleLine(url.searchParams.get("handoffStatus") ?? "all", 32);

  const leadStatus = (LEAD_STATUS_VALUES as readonly string[]).includes(leadStatusParam)
    ? (leadStatusParam as LeadStatus)
    : "all";
  const handoffStatus = (HANDOFF_STATUS_VALUES as readonly string[]).includes(handoffStatusParam)
    ? (handoffStatusParam as HandoffStatus)
    : "all";

  const leads = store.listLeads(owner.tenantScope, owner.profile.assistantId, {
    status: leadStatus,
    search,
  });
  const handoffs = store.listHandoffs(owner.tenantScope, owner.profile.assistantId, {
    status: handoffStatus,
    search,
  });
  const stats = store.getStatsSummary({
    tenantScope: owner.tenantScope,
    assistantId: owner.profile.assistantId,
  });
  const notificationConfig = store.getNotificationConfig(
    owner.tenantScope,
    owner.profile.assistantId,
    owner.user.uid
  );
  const deliveries = store.listDeliveries(owner.tenantScope, owner.profile.assistantId, 30);
  const tools = buildPublicToolCatalog({
    flags,
    store,
    tenantScope: owner.tenantScope,
    assistantId: owner.profile.assistantId,
    ownerUid: owner.user.uid,
    assistantActive: isAssistantToolEligibleStatus(owner.profile.status),
  });

  return NextResponse.json(
    {
      ok: true,
      assistantId: owner.profile.assistantId,
      assistantName: owner.profile.profile.name,
      flags,
      envStatus: inspectNotificationEnvStatus(env),
      stats,
      leads,
      handoffs,
      notificationConfig,
      deliveries,
      tools,
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

export async function handleOwnerCasesPatch(
  req: Request,
  deps?: AgentHandlerDeps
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
  const store = getStore(deps);

  const owner = await resolveOwnerProfile(req, deps, env, nowMs);
  if (!owner.ok) {
    return NextResponse.json(
      { ok: false, code: owner.code, error: owner.error, requestId },
      { status: owner.status, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 16 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const kind = sanitizeSingleLine(parsed.data.kind, 40);
  const targetId = sanitizeSingleLine(parsed.data.id, 64);

  if (kind === "lead_status") {
    const status = sanitizeSingleLine(parsed.data.status, 32) as LeadStatus;
    if (!(LEAD_STATUS_VALUES as readonly string[]).includes(status)) {
      return NextResponse.json(
        { ok: false, code: "INVALID_STATUS", error: "Nieprawidlowy status leada.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    const updated = store.updateLeadStatus({
      tenantScope: owner.tenantScope,
      assistantId: owner.profile.assistantId,
      leadId: targetId,
      nextStatus: status,
      actorUid: owner.user.uid,
      reason: sanitizeSingleLine(parsed.data.reason, 180),
      assignedTo:
        parsed.data.assignedTo === undefined
          ? undefined
          : parsed.data.assignedTo === null
          ? null
          : sanitizeSingleLine(parsed.data.assignedTo, 80),
    });
    if (!updated) {
      return NextResponse.json(
        { ok: false, code: "NOT_FOUND", error: "Nie znaleziono leada.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json({ ok: true, lead: updated, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }

  if (kind === "lead_note") {
    const updated = store.addLeadNote({
      tenantScope: owner.tenantScope,
      assistantId: owner.profile.assistantId,
      leadId: targetId,
      authorUid: owner.user.uid,
      text: typeof parsed.data.text === "string" ? parsed.data.text : "",
    });
    if (!updated) {
      return NextResponse.json(
        { ok: false, code: "INVALID_OR_NOT_FOUND", error: "Nie udalo sie zapisac notatki.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json({ ok: true, lead: updated, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }

  if (kind === "lead_mark_read") {
    const updated = store.markLeadRead(owner.tenantScope, owner.profile.assistantId, targetId);
    if (!updated) {
      return NextResponse.json(
        { ok: false, code: "NOT_FOUND", error: "Nie znaleziono leada.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json({ ok: true, lead: updated, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }

  if (kind === "handoff_status") {
    const status = sanitizeSingleLine(parsed.data.status, 32) as HandoffStatus;
    if (!(HANDOFF_STATUS_VALUES as readonly string[]).includes(status)) {
      return NextResponse.json(
        { ok: false, code: "INVALID_STATUS", error: "Nieprawidlowy status handoff.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    const updated = store.updateHandoffStatus({
      tenantScope: owner.tenantScope,
      assistantId: owner.profile.assistantId,
      handoffId: targetId,
      nextStatus: status,
      actorUid: owner.user.uid,
      reason: sanitizeSingleLine(parsed.data.reason, 180),
      assignedTo:
        parsed.data.assignedTo === undefined
          ? undefined
          : parsed.data.assignedTo === null
          ? null
          : sanitizeSingleLine(parsed.data.assignedTo, 80),
    });
    if (!updated) {
      return NextResponse.json(
        { ok: false, code: "NOT_FOUND", error: "Nie znaleziono sprawy handoff.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json({ ok: true, handoff: updated, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }

  if (kind === "handoff_mark_read") {
    const updated = store.markHandoffRead(owner.tenantScope, owner.profile.assistantId, targetId);
    if (!updated) {
      return NextResponse.json(
        { ok: false, code: "NOT_FOUND", error: "Nie znaleziono sprawy handoff.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json({ ok: true, handoff: updated, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }

  if (kind === "handoff_note") {
    const updated = store.addHandoffNote({
      tenantScope: owner.tenantScope,
      assistantId: owner.profile.assistantId,
      handoffId: targetId,
      authorUid: owner.user.uid,
      text: typeof parsed.data.text === "string" ? parsed.data.text : "",
    });
    if (!updated) {
      return NextResponse.json(
        { ok: false, code: "INVALID_OR_NOT_FOUND", error: "Nie udalo sie zapisac notatki.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json({ ok: true, handoff: updated, requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }

  if (kind === "notification_config") {
    const prev = store.getNotificationConfig(
      owner.tenantScope,
      owner.profile.assistantId,
      owner.user.uid
    );
    const emailRecipientRaw =
      typeof parsed.data.emailRecipient === "string" ? parsed.data.emailRecipient.trim() : "";
    if (emailRecipientRaw && !isValidEmail(emailRecipientRaw)) {
      return NextResponse.json(
        { ok: false, code: "INVALID_EMAIL", error: "Nieprawidlowy adres e-mail odbiorcy.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }
    const tgChatIdRaw =
      typeof parsed.data.telegramChatId === "string" ? parsed.data.telegramChatId.trim() : "";
    if (tgChatIdRaw && !isValidTelegramChatId(tgChatIdRaw)) {
      return NextResponse.json(
        { ok: false, code: "INVALID_TELEGRAM_CHAT_ID", error: "Nieprawidlowy identyfikator czatu Telegram.", requestId },
        { status: 400, headers: noIndexHeaders(requestId) }
      );
    }

    const updated = store.saveNotificationConfig(owner.tenantScope, {
      ...prev,
      emailEnabled: Boolean(parsed.data.emailEnabled),
      emailRecipient: emailRecipientRaw || null,
      telegramEnabled: Boolean(parsed.data.telegramEnabled),
      telegramChatId: tgChatIdRaw || null,
      requireOwnerApprovalBeforeSend: Boolean(parsed.data.requireOwnerApprovalBeforeSend),
    });

    return NextResponse.json(
      { ok: true, notificationConfig: updated, requestId },
      { status: 200, headers: noIndexHeaders(requestId) }
    );
  }

  return NextResponse.json(
    { ok: false, code: "UNKNOWN_ACTION", error: "Nieznany typ operacji.", requestId },
    { status: 400, headers: noIndexHeaders(requestId) }
  );
}

export async function handleOwnerCasesDelete(
  req: Request,
  deps?: AgentHandlerDeps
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
  const store = getStore(deps);

  const owner = await resolveOwnerProfile(req, deps, env, nowMs);
  if (!owner.ok) {
    return NextResponse.json(
      { ok: false, code: owner.code, error: owner.error, requestId },
      { status: owner.status, headers: noIndexHeaders(requestId) }
    );
  }

  const url = new URL(req.url);
  const kind = sanitizeSingleLine(url.searchParams.get("kind") ?? "", 20);
  const id = sanitizeSingleLine(url.searchParams.get("id") ?? "", 64);

  if (kind === "lead") {
    const ok = store.softDeleteLead(owner.tenantScope, owner.profile.assistantId, id);
    if (!ok) {
      return NextResponse.json(
        { ok: false, code: "NOT_FOUND", error: "Nie znaleziono leada.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json({ ok: true, deleted: true, kind: "lead", requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }

  if (kind === "handoff") {
    const ok = store.softDeleteHandoff(owner.tenantScope, owner.profile.assistantId, id);
    if (!ok) {
      return NextResponse.json(
        { ok: false, code: "NOT_FOUND", error: "Nie znaleziono sprawy handoff.", requestId },
        { status: 404, headers: noIndexHeaders(requestId) }
      );
    }
    return NextResponse.json({ ok: true, deleted: true, kind: "handoff", requestId }, { status: 200, headers: noIndexHeaders(requestId) });
  }

  return NextResponse.json(
    { ok: false, code: "INVALID_KIND", error: "Parametr kind musi miec wartosc lead lub handoff.", requestId },
    { status: 400, headers: noIndexHeaders(requestId) }
  );
}

// ============================================================================
// 4. GET / POST /api/admin/agent-operations (Zero private lead contents!)
// ============================================================================

export async function handleAdminAgentOpsGet(
  req: Request,
  deps?: AgentHandlerDeps
): Promise<NextResponse> {
  const requestId = createRequestId();
  const env = deps?.env ?? process.env;
  const auth = await requireRoleAuth(req, ["ai_runtime"], {
    env,
    nowMs: deps?.nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const store = getStore(deps);
  const flags = getFlags(deps, env);
  const policy = store.getAdminPolicy();
  const stats = store.getStatsSummary();
  const audit = store.listAudit({ limit: 80 });
  const registrySummary = AGENT_TOOL_IDS.map((id) => {
    const d = AGENT_TOOL_REGISTRY[id];
    return {
      toolId: d.toolId,
      displayName: d.displayName,
      category: d.category,
      sideEffectLevel: d.sideEffectLevel,
      confirmationRequired: d.confirmationRequired,
      requiredFlag: d.requiredFlag,
      adminDisabled: policy.disabledTools.includes(id),
    };
  });

  return NextResponse.json(
    {
      ok: true,
      flags,
      policy,
      stats,
      audit,
      registrySummary,
      requestId,
    },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}

export async function handleAdminAgentOpsPost(
  req: Request,
  deps?: AgentHandlerDeps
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

  const auth = await requireRoleAuth(req, ["ai_runtime"], {
    env,
    nowMs: deps?.nowMs,
    fetchImpl: deps?.fetchImpl,
    jwksOverride: deps?.jwksOverride,
    accessStore: deps?.accessStore,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, code: auth.code, error: auth.error, requestId },
      { status: auth.status, headers: noIndexHeaders(requestId) }
    );
  }

  const parsed = await readStreamBoundedJson<Record<string, unknown>>(req, 16 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, requestId },
      { status: parsed.status, headers: noIndexHeaders(requestId) }
    );
  }

  const reason = sanitizeSingleLine(parsed.data.reason, 200);
  if (reason.length < 3) {
    return NextResponse.json(
      { ok: false, code: "REASON_REQUIRED", error: "Podaj powod zmiany polityki operacyjnej (min. 3 znaki).", requestId },
      { status: 400, headers: noIndexHeaders(requestId) }
    );
  }

  const disabledToolsRaw = Array.isArray(parsed.data.disabledTools)
    ? parsed.data.disabledTools.filter(
        (t): t is AgentToolId => typeof t === "string" && isKnownAgentToolId(t)
      )
    : undefined;

  const suspendedRaw = Array.isArray(parsed.data.suspendedAssistantIds)
    ? parsed.data.suspendedAssistantIds
        .filter((s): s is string => typeof s === "string")
        .map((s) => sanitizeSingleLine(s, 80))
        .filter(Boolean)
    : undefined;

  const limitsPatch =
    parsed.data.limits && typeof parsed.data.limits === "object" && !Array.isArray(parsed.data.limits)
      ? (parsed.data.limits as Partial<AgentLimitsConfig>)
      : undefined;

  const store = getStore(deps);
  const updated = store.updateAdminPolicy({
    actorUid: auth.principal.uid,
    patch: {
      globalToolKillSwitch:
        typeof parsed.data.globalToolKillSwitch === "boolean"
          ? parsed.data.globalToolKillSwitch
          : undefined,
      globalSideEffectKillSwitch:
        typeof parsed.data.globalSideEffectKillSwitch === "boolean"
          ? parsed.data.globalSideEffectKillSwitch
          : undefined,
      leadCaptureKillSwitch:
        typeof parsed.data.leadCaptureKillSwitch === "boolean"
          ? parsed.data.leadCaptureKillSwitch
          : undefined,
      notificationsKillSwitch:
        typeof parsed.data.notificationsKillSwitch === "boolean"
          ? parsed.data.notificationsKillSwitch
          : undefined,
      disabledTools: disabledToolsRaw,
      suspendedAssistantIds: suspendedRaw,
      limits: limitsPatch,
    },
  });

  store.appendAudit({
    toolId: "admin_policy_update",
    operationId: requestId,
    assistantId: "global",
    ownerUid: auth.principal.uid,
    conversationId: "admin_ops",
    sessionHash: await sha256HexString(`admin:${auth.principal.uid}`),
    executionStatus: "ok",
    approvalStatus: "confirmed",
    latencyMs: 0,
    errorCode: null,
  });

  return NextResponse.json(
    { ok: true, policy: updated, requestId },
    { status: 200, headers: noIndexHeaders(requestId) }
  );
}
