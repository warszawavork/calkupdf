/**
 * Phase 23 Server-Side AI Agent Tool Executor.
 *
 * Enforces the exact mandatory execution pipeline:
 *   MODEL TOOL REQUEST
 *   -> TOOL NAME VALIDATION (allowlist)
 *   -> SCHEMA & FORBIDDEN KEY VALIDATION
 *   -> SESSION / ASSISTANT / TENANT SCOPE VALIDATION
 *   -> PERMISSION & KILL-SWITCH INTERSECTION
 *   -> RATE LIMIT & QUOTA CHECKS
 *   -> SIDE EFFECT & EXPLICIT USER CONFIRMATION TOKEN CHECK (for INTERNAL_WRITE)
 *   -> TIMEOUT-GUARDED EXECUTION (zero eval / arbitrary URLs / shell)
 *   -> OUTPUT VALIDATION
 *   -> SAFE METADATA-ONLY AUDIT
 *   -> STRUCTURED RESULT RETURN
 */

import type { AgentCaseStore } from "./agentCaseStore";
import { dispatchCaseNotifications } from "./agentNotifications";
import {
  AGENT_TOOL_REGISTRY,
  evaluateToolAvailability,
  isKnownAgentToolId,
  validateToolArguments,
} from "./agentToolRegistry";
import {
  readAgentFeatureFlags,
  type AgentFeatureFlags,
  type AgentToolId,
  type ContactMethod,
  type HandoffPriority,
} from "./agentTypes";
import type { ManagedAiProviderId } from "./aiProviderRegistry";
import { isValidEmail, sanitizeMultiLine, sanitizeSingleLine } from "./apiSecurity";
import type { AssistantProfileRecord } from "./assistantStudioTypes";
import type { KnowledgeRepository } from "./knowledgePipeline";
import { retrieveAssistantKnowledgeContext } from "./knowledgePipeline";
import type { EmbeddingAdapter, KnowledgeVectorIndex } from "./knowledgeVectors";

function newOpId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `op_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}`;
}

export function isValidPhoneNumber(raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length < 7 || cleaned.length > 24) return false;
  if (!/^\+?[0-9\s\-()]{7,24}$/.test(cleaned)) return false;
  const digits = cleaned.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface AgentExecutionContext {
  store: AgentCaseStore;
  assistantProfile: AssistantProfileRecord;
  tenantScope: string;
  sessionHash: string;
  conversationId: string;
  provider?: ManagedAiProviderId;
  flags?: AgentFeatureFlags;
  knowledgeRepo?: KnowledgeRepository;
  vectorIndex?: KnowledgeVectorIndex;
  embeddingAdapter?: EmbeddingAdapter;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  nowMs?: number;
  /** Optional confirmation bundle when confirming an INTERNAL_WRITE action */
  confirmation?: {
    actionId: string;
    confirmationToken: string;
  };
  /** Optional timeout override for deterministic timeout testing */
  timeoutOverrideMs?: number;
  /** Internal test hook to simulate a hung handler */
  _testDelayMs?: number;
}

export type AgentToolExecutionResult =
  | {
      ok: true;
      mode: "executed";
      operationId: string;
      toolId: AgentToolId;
      data: Record<string, unknown>;
      latencyMs: number;
    }
  | {
      ok: true;
      mode: "confirmation_required";
      operationId: string;
      toolId: AgentToolId;
      actionId: string;
      confirmationToken: string;
      expiresAt: string;
      summary: {
        title: string;
        recipient: string;
        purpose: string;
        fields: Array<{ label: string; value: string }>;
      };
      latencyMs: number;
    }
  | {
      ok: false;
      operationId: string;
      toolId: string;
      code: string;
      error: string;
      status: number;
      latencyMs: number;
    };

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("TOOL_TIMEOUT")), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function executeAgentToolCall(params: {
  toolId: string;
  rawArgs: unknown;
  ctx: AgentExecutionContext;
}): Promise<AgentToolExecutionResult> {
  const startMs = Date.now();
  const nowMs = params.ctx.nowMs ?? startMs;
  const operationId = newOpId();
  const assistantId = params.ctx.assistantProfile.assistantId;
  const ownerUid = params.ctx.assistantProfile.ownerUid;
  const env = params.ctx.env ?? process.env;
  const flags = params.ctx.flags ?? readAgentFeatureFlags(env);
  const adminPolicy = params.ctx.store.getAdminPolicy();

  const auditAndFail = (
    status: number,
    code: string,
    error: string,
    execStatus:
      | "rejected_schema"
      | "rejected_permission"
      | "rejected_confirmation"
      | "rejected_limit"
      | "rejected_kill_switch"
      | "timeout"
      | "error",
    approvalStatus: "not_required" | "pending" | "denied" | "replayed" = "not_required"
  ): AgentToolExecutionResult => {
    const latencyMs = Math.max(0, Date.now() - startMs);
    params.ctx.store.appendAudit({
      toolId: sanitizeSingleLine(params.toolId, 64) || "unknown",
      operationId,
      assistantId,
      ownerUid,
      conversationId: sanitizeSingleLine(params.ctx.conversationId, 64),
      sessionHash: params.ctx.sessionHash,
      executionStatus: execStatus,
      approvalStatus,
      latencyMs,
      errorCode: code,
    });
    return {
      ok: false,
      operationId,
      toolId: params.toolId,
      code,
      error,
      status,
      latencyMs,
    };
  };

  // 1. Validate session & tenant scope presence
  if (!params.ctx.tenantScope || !params.ctx.sessionHash || !params.ctx.conversationId) {
    return auditAndFail(
      401,
      "INVALID_EXECUTION_CONTEXT",
      "Brak poprawnego kontekstu sesji lub wlasciciela.",
      "rejected_permission"
    );
  }

  // 2. Tool name allowlist check
  if (!isKnownAgentToolId(params.toolId)) {
    return auditAndFail(
      400,
      "UNKNOWN_TOOL",
      "Niedozwolone lub nieznane narzedzie agenta.",
      "rejected_schema"
    );
  }

  const toolDef = AGENT_TOOL_REGISTRY[params.toolId];

  // 3. Schema & forbidden-key / prototype-pollution validation
  const validated = validateToolArguments(
    toolDef,
    params.rawArgs,
    adminPolicy.limits.maxArgumentBytes
  );
  if (!validated.ok) {
    return auditAndFail(400, validated.code, validated.error, "rejected_schema");
  }
  const args = validated.args;

  // 4. Layered permission & kill-switch intersection
  const ownerPermissions = params.ctx.store.getToolPermissions(
    params.ctx.tenantScope,
    assistantId,
    ownerUid
  );
  const avail = evaluateToolAvailability({
    toolId: params.toolId,
    flags,
    adminPolicy,
    ownerPermissions,
    assistantId,
    assistantActive:
      params.ctx.assistantProfile.status === "active" ||
      params.ctx.assistantProfile.status === "published",
    provider: params.ctx.provider,
  });
  if (!avail.allowed) {
    const isKill =
      avail.reasonCode === "GLOBAL_KILL_SWITCH" ||
      avail.reasonCode === "SIDE_EFFECT_KILL_SWITCH" ||
      avail.reasonCode === "LEAD_CAPTURE_DISABLED" ||
      avail.reasonCode === "ASSISTANT_SUSPENDED";
    return auditAndFail(
      403,
      avail.reasonCode ?? "TOOL_FORBIDDEN",
      avail.reasonMessage ?? "Narzedzie jest niedostepne.",
      isKill ? "rejected_kill_switch" : "rejected_permission"
    );
  }

  // 5. Special consent & contact validation for INTERNAL_WRITE tools (before consuming rate slots)
  if (toolDef.confirmationRequired) {
    const precheck = validateSideEffectPayload(params.toolId, args);
    if (!precheck.ok) {
      return auditAndFail(
        400,
        precheck.code,
        precheck.error,
        precheck.code === "CONSENT_REQUIRED" ? "rejected_confirmation" : "rejected_schema",
        precheck.code === "CONSENT_REQUIRED" ? "denied" : "not_required"
      );
    }
  }

  // 6. Rate limit & conversation/daily quotas
  const rateCheck = params.ctx.store.checkAndRecordToolCall({
    assistantId,
    conversationId: params.ctx.conversationId,
    toolRateLimitPerMinute: toolDef.rateLimitPerMinute,
    toolId: params.toolId,
    nowMs,
  });
  if (!rateCheck.allowed) {
    return auditAndFail(
      429,
      rateCheck.reasonCode ?? "RATE_LIMIT_EXCEEDED",
      "Przekroczono limit wywolan narzedzi. Sprobuj ponownie pozniej.",
      "rejected_limit"
    );
  }

  // 7. Confirmation gate for INTERNAL_WRITE tools
  if (toolDef.confirmationRequired) {

    // If no confirmation token provided -> issue one-time confirmation challenge (do NOT execute write!)
    if (!params.ctx.confirmation) {
      const summary = buildConfirmationSummary(
        params.toolId,
        args,
        params.ctx.assistantProfile.profile.name
      );
      const issued = await params.ctx.store.confirmations.issue({
        toolId: params.toolId,
        sessionHash: params.ctx.sessionHash,
        assistantId,
        ownerUid,
        conversationId: params.ctx.conversationId,
        payload: args,
        summaryTitle: summary.title,
        summaryRecipient: summary.recipient,
        summaryPurpose: summary.purpose,
        summaryFields: summary.fields,
        ttlMs: adminPolicy.limits.confirmationTtlMs,
        nowMs,
      });

      const latencyMs = Math.max(0, Date.now() - startMs);
      params.ctx.store.appendAudit({
        toolId: params.toolId,
        operationId,
        assistantId,
        ownerUid,
        conversationId: params.ctx.conversationId,
        sessionHash: params.ctx.sessionHash,
        executionStatus: "ok",
        approvalStatus: "pending",
        latencyMs,
        errorCode: null,
      });

      return {
        ok: true,
        mode: "confirmation_required",
        operationId,
        toolId: params.toolId,
        actionId: issued.action.actionId,
        confirmationToken: issued.confirmationToken,
        expiresAt: new Date(issued.action.expiresAtMs).toISOString(),
        summary,
        latencyMs,
      };
    }

    // Verify & consume single-use token bound to session + assistant + canonical payload hash
    const verified = await params.ctx.store.confirmations.verifyAndConsume({
      confirmationToken: params.ctx.confirmation.confirmationToken,
      actionId: params.ctx.confirmation.actionId,
      sessionHash: params.ctx.sessionHash,
      assistantId,
      payload: args,
      nowMs,
    });
    if (!verified.ok) {
      return auditAndFail(
        403,
        verified.code,
        verified.error,
        "rejected_confirmation",
        verified.code === "CONFIRMATION_REPLAYED" ? "replayed" : "denied"
      );
    }
  }

  // 7. Execute approved handler with hard timeout protection
  const timeoutMs = params.ctx.timeoutOverrideMs ?? toolDef.timeoutMs;
  try {
    const rawOutput = await withTimeout(
      runApprovedToolHandler(params.toolId, args, params.ctx, flags, adminPolicy, nowMs),
      timeoutMs
    );

    // 8. Validate output shape is a plain object
    if (!rawOutput || typeof rawOutput !== "object" || Array.isArray(rawOutput)) {
      return auditAndFail(
        500,
        "INVALID_TOOL_OUTPUT",
        "Narzedzie zwrocilo nieprawidlowy format odpowiedzi.",
        "error"
      );
    }

    const latencyMs = Math.max(0, Date.now() - startMs);
    params.ctx.store.appendAudit({
      toolId: params.toolId,
      operationId,
      assistantId,
      ownerUid,
      conversationId: params.ctx.conversationId,
      sessionHash: params.ctx.sessionHash,
      executionStatus: "ok",
      approvalStatus: toolDef.confirmationRequired ? "confirmed" : "not_required",
      latencyMs,
      errorCode: null,
    });

    return {
      ok: true,
      mode: "executed",
      operationId,
      toolId: params.toolId,
      data: rawOutput,
      latencyMs,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "TOOL_EXECUTION_ERROR";
    if (msg === "TOOL_TIMEOUT") {
      return auditAndFail(
        504,
        "TOOL_TIMEOUT",
        "Przekroczono czas oczekiwania na wykonanie narzedzia.",
        "timeout"
      );
    }
    if (msg === "DAILY_LEAD_LIMIT_EXCEEDED" || msg === "DAILY_HANDOFF_LIMIT_EXCEEDED" || msg === "SESSION_SUBMISSION_LIMIT_EXCEEDED") {
      return auditAndFail(
        429,
        msg,
        "Przekroczono dzienny lub sesyjny limit zgloszen.",
        "rejected_limit"
      );
    }
    return auditAndFail(
      500,
      "TOOL_EXECUTION_ERROR",
      "Nie udalo sie wykonac narzedzia po stronie serwera.",
      "error"
    );
  }
}

function validateSideEffectPayload(
  toolId: AgentToolId,
  args: Record<string, unknown>
): { ok: true } | { ok: false; code: string; error: string } {
  if (args.consentGranted !== true) {
    return {
      ok: false,
      code: "CONSENT_REQUIRED",
      error: "Wymagana jest jawna zgoda klienta przed przekazaniem zgloszenia.",
    };
  }

  if (toolId === "create_customer_lead") {
    const email = typeof args.email === "string" ? args.email.trim() : "";
    const phone = typeof args.phone === "string" ? args.phone.trim() : "";
    if (!email && !phone) {
      return {
        ok: false,
        code: "CONTACT_REQUIRED",
        error: "Podaj co najmniej adres e-mail lub numer telefonu.",
      };
    }
    if (email && !isValidEmail(email)) {
      return {
        ok: false,
        code: "INVALID_EMAIL",
        error: "Podany adres e-mail jest nieprawidlowy.",
      };
    }
    if (phone && !isValidPhoneNumber(phone)) {
      return {
        ok: false,
        code: "INVALID_PHONE",
        error: "Podany numer telefonu jest nieprawidlowy.",
      };
    }
  }

  if (toolId === "request_human_handoff") {
    const email = typeof args.contactEmail === "string" ? args.contactEmail.trim() : "";
    const phone = typeof args.contactPhone === "string" ? args.contactPhone.trim() : "";
    if (email && !isValidEmail(email)) {
      return {
        ok: false,
        code: "INVALID_EMAIL",
        error: "Podany adres e-mail jest nieprawidlowy.",
      };
    }
    if (phone && !isValidPhoneNumber(phone)) {
      return {
        ok: false,
        code: "INVALID_PHONE",
        error: "Podany numer telefonu jest nieprawidlowy.",
      };
    }
  }

  return { ok: true };
}

function buildConfirmationSummary(
  toolId: AgentToolId,
  args: Record<string, unknown>,
  assistantName: string
): {
  title: string;
  recipient: string;
  purpose: string;
  fields: Array<{ label: string; value: string }>;
} {
  if (toolId === "create_customer_lead") {
    const fields: Array<{ label: string; value: string }> = [
      { label: "Imie / nazwa", value: String(args.name ?? "") },
    ];
    if (args.email) fields.push({ label: "E-mail", value: String(args.email) });
    if (args.phone) fields.push({ label: "Telefon", value: String(args.phone) });
    fields.push({ label: "Temat", value: String(args.subject ?? "") });
    fields.push({ label: "Wiadomosc", value: String(args.message ?? "").slice(0, 300) });
    return {
      title: "Wyslanie zapytania kontaktowego (Lead)",
      recipient: `Wlasciciel asystenta: ${assistantName}`,
      purpose: "Udzielenie odpowiedzi na zapytanie (bez zgody marketingowej).",
      fields,
    };
  }

  const fields: Array<{ label: string; value: string }> = [
    { label: "Powod", value: String(args.reason ?? "") },
    { label: "Priorytet", value: String(args.priority ?? "normal") },
  ];
  if (args.contactEmail) fields.push({ label: "E-mail", value: String(args.contactEmail) });
  if (args.contactPhone) fields.push({ label: "Telefon", value: String(args.contactPhone) });
  fields.push({ label: "Podsumowanie", value: String(args.customerSummary ?? "").slice(0, 300) });
  return {
    title: "Przekazanie sprawy czlowiekowi (Handoff)",
    recipient: `Zespol obslugi asystenta: ${assistantName}`,
    purpose: "Kontakt czlowieka w celu rozwiazania Twojej sprawy.",
    fields,
  };
}

async function runApprovedToolHandler(
  toolId: AgentToolId,
  args: Record<string, unknown>,
  ctx: AgentExecutionContext,
  flags: AgentFeatureFlags,
  adminPolicy: ReturnType<AgentCaseStore["getAdminPolicy"]>,
  nowMs: number
): Promise<Record<string, unknown>> {
  if (ctx._testDelayMs && ctx._testDelayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, ctx._testDelayMs));
  }

  const profile = ctx.assistantProfile.profile;
  const assistantId = ctx.assistantProfile.assistantId;
  const ownerUid = ctx.assistantProfile.ownerUid;

  switch (toolId) {
    case "search_knowledge_base": {
      const query = String(args.query);
      if (!ctx.knowledgeRepo || !ctx.vectorIndex || !ctx.embeddingAdapter) {
        return {
          citations: [],
          insufficientEvidence: true,
          note: "Baza wiedzy nie jest skonfigurowana w tym srodowisku.",
        };
      }
      const res = await retrieveAssistantKnowledgeContext({
        repo: ctx.knowledgeRepo,
        vectorIndex: ctx.vectorIndex,
        embeddingAdapter: ctx.embeddingAdapter,
        tenantScope: ctx.tenantScope,
        assistantId,
        query,
      });
      return {
        citations: res.citations.map((c) => ({
          documentId: c.documentId,
          documentTitle: sanitizeSingleLine(c.documentTitle, 120),
          chunkId: c.chunkId,
          sectionTitle: c.sectionTitle,
          sourcePage: c.sourcePage,
          excerpt: sanitizeMultiLine(c.excerpt, 600),
          score: Number(c.score.toFixed(4)),
        })),
        insufficientEvidence: res.insufficientEvidence,
      };
    }

    case "get_business_information": {
      const section = (args.section as string | undefined) ?? "all";
      const allMap: Array<[string, string, string]> = [
        ["company", "opis_firmy", profile.companyDescription],
        ["offer", "oferta", profile.offerSummary],
        ["offer", "produkty_i_uslugi", profile.productsAndServices],
        ["pricing", "cennik_i_warunki", profile.pricingInfo],
        ["contact", "kontakt", profile.contactInfo],
        ["service_area", "obszar_dzialania", profile.serviceArea],
        ["hours", "kluczowe_informacje", profile.keyInformation],
      ];
      const fields: Record<string, string> = {};
      const missingFields: string[] = [];
      for (const [grp, key, value] of allMap) {
        if (section !== "all" && grp !== section) continue;
        const clean = sanitizeMultiLine(value, 1200);
        if (clean) {
          fields[key] = clean;
        } else {
          missingFields.push(key);
        }
      }
      return { fields, missingFields };
    }

    case "search_products_and_services": {
      const query = String(args.query);
      const normQ = normalizeForMatch(query);
      const items: Array<{ title: string; excerpt: string; source: string; chunkId: string | null }> = [];

      if (ctx.knowledgeRepo && ctx.vectorIndex && ctx.embeddingAdapter) {
        const res = await retrieveAssistantKnowledgeContext({
          repo: ctx.knowledgeRepo,
          vectorIndex: ctx.vectorIndex,
          embeddingAdapter: ctx.embeddingAdapter,
          tenantScope: ctx.tenantScope,
          assistantId,
          query,
        });
        for (const c of res.citations) {
          items.push({
            title: sanitizeSingleLine(c.documentTitle, 120),
            excerpt: sanitizeMultiLine(c.excerpt, 450),
            source: "knowledge_base",
            chunkId: c.chunkId,
          });
        }
      }

      // Also check owner profile products/services text strictly without inventing facts
      const offerBlob = [profile.productsAndServices, profile.offerSummary].filter(Boolean).join("\n");
      if (offerBlob && normalizeForMatch(offerBlob).includes(normQ)) {
        items.push({
          title: "Oferta i uslugi (profil asystenta)",
          excerpt: sanitizeMultiLine(offerBlob, 450),
          source: "assistant_profile",
          chunkId: null,
        });
      }

      return {
        items,
        insufficientEvidence: items.length === 0,
      };
    }

    case "get_faq_answer": {
      const question = String(args.question);
      const normQ = normalizeForMatch(question);
      const qTokens = new Set(normQ.split(" ").filter((t) => t.length >= 3));

      type Candidate = { question: string; answer: string; category: string; score: number };
      const candidates: Candidate[] = [];

      // Structured FAQ from Phase 22 KnowledgeRepository
      if (ctx.knowledgeRepo) {
        const sFaqs = ctx.knowledgeRepo.getStructuredFaq(ctx.tenantScope, assistantId);
        for (const f of sFaqs) {
          if (f.status !== "active") continue;
          candidates.push({
            question: f.question,
            answer: f.answer,
            category: f.category,
            score: computeFaqMatchScore(normQ, qTokens, f.question),
          });
        }
      }

      // Profile FAQ from Phase 20 Assistant Studio
      for (const f of profile.faq) {
        candidates.push({
          question: f.question,
          answer: f.answer,
          category: "FAQ profilu",
          score: computeFaqMatchScore(normQ, qTokens, f.question),
        });
      }

      candidates.sort((a, b) => b.score - a.score);
      const best = candidates[0];
      if (!best || best.score < 0.35) {
        return { matched: false, answer: null, question: null, category: null };
      }
      return {
        matched: true,
        answer: sanitizeMultiLine(best.answer, 1200),
        question: sanitizeSingleLine(best.question, 300),
        category: sanitizeSingleLine(best.category, 60),
      };
    }

    case "create_customer_lead": {
      const quota = ctx.store.checkLeadQuota(assistantId, ctx.sessionHash, nowMs);
      if (!quota.allowed) {
        throw new Error(quota.reasonCode ?? "DAILY_LEAD_LIMIT_EXCEEDED");
      }

      const { lead, deduplicated } = ctx.store.createLead({
        idempotencyKey: String(args.idempotencyKey),
        ownerUid,
        assistantId,
        tenantScope: ctx.tenantScope,
        conversationId: ctx.conversationId,
        sessionHash: ctx.sessionHash,
        name: String(args.name),
        email: typeof args.email === "string" && args.email.trim() ? args.email.trim() : null,
        phone: typeof args.phone === "string" && args.phone.trim() ? args.phone.trim() : null,
        subject: String(args.subject),
        message: String(args.message),
        preferredContactMethod: ((args.preferredContactMethod as ContactMethod) || "either"),
        nowMs,
      });

      if (!deduplicated) {
        ctx.store.recordLeadCreated(assistantId, ctx.sessionHash, nowMs);
        const notifCfg = ctx.store.getNotificationConfig(ctx.tenantScope, assistantId, ownerUid);
        await dispatchCaseNotifications({
          store: ctx.store,
          tenantScope: ctx.tenantScope,
          assistantId,
          ownerUid,
          flags,
          adminPolicy,
          config: notifCfg,
          eventType: "lead_created",
          targetRefId: lead.leadId,
          summaryTitle: lead.subject,
          idempotencyBaseKey: `lead:${lead.idempotencyKey}`,
          env: ctx.env,
          fetchImpl: ctx.fetchImpl,
          nowMs,
        });
      }

      return {
        leadId: lead.leadId,
        status: lead.status,
        deduplicated,
      };
    }

    case "request_human_handoff": {
      const quota = ctx.store.checkHandoffQuota(assistantId, ctx.sessionHash, nowMs);
      if (!quota.allowed) {
        throw new Error(quota.reasonCode ?? "DAILY_HANDOFF_LIMIT_EXCEEDED");
      }

      const { handoff, deduplicated } = ctx.store.createHandoff({
        idempotencyKey: String(args.idempotencyKey),
        ownerUid,
        assistantId,
        tenantScope: ctx.tenantScope,
        conversationId: ctx.conversationId,
        sessionHash: ctx.sessionHash,
        reason: String(args.reason),
        priority: ((args.priority as HandoffPriority) || "normal"),
        subject: typeof args.subject === "string" && args.subject.trim() ? args.subject.trim() : String(args.reason),
        aiSummary: String(args.customerSummary),
        requestedContactMethod: ((args.requestedContactMethod as ContactMethod) || "either"),
        contactEmail: typeof args.contactEmail === "string" && args.contactEmail.trim() ? args.contactEmail.trim() : null,
        contactPhone: typeof args.contactPhone === "string" && args.contactPhone.trim() ? args.contactPhone.trim() : null,
        nowMs,
      });

      if (!deduplicated) {
        ctx.store.recordHandoffCreated(assistantId, ctx.sessionHash, nowMs);
        const notifCfg = ctx.store.getNotificationConfig(ctx.tenantScope, assistantId, ownerUid);
        await dispatchCaseNotifications({
          store: ctx.store,
          tenantScope: ctx.tenantScope,
          assistantId,
          ownerUid,
          flags,
          adminPolicy,
          config: notifCfg,
          eventType: "handoff_created",
          targetRefId: handoff.handoffId,
          summaryTitle: handoff.subject,
          idempotencyBaseKey: `handoff:${handoff.idempotencyKey}`,
          env: ctx.env,
          fetchImpl: ctx.fetchImpl,
          nowMs,
        });
      }

      return {
        handoffId: handoff.handoffId,
        status: handoff.status,
        aiSummaryVerified: handoff.aiSummaryVerified,
        deduplicated,
      };
    }

    case "get_handoff_status": {
      const handoffId = String(args.handoffId);
      const statusRes = ctx.store.getHandoffStatusForSession({
        tenantScope: ctx.tenantScope,
        assistantId,
        handoffId,
        sessionHash: ctx.sessionHash,
      });
      return {
        found: statusRes.found,
        status: statusRes.status,
        updatedAt: statusRes.updatedAt,
      };
    }
  }
}

function computeFaqMatchScore(
  normQuery: string,
  qTokens: Set<string>,
  faqQuestion: string
): number {
  const normFaq = normalizeForMatch(faqQuestion);
  if (!normFaq) return 0;
  if (normFaq === normQuery) return 1;
  if (normFaq.includes(normQuery) || normQuery.includes(normFaq)) return 0.85;
  const fTokens = normFaq.split(" ").filter((t) => t.length >= 3);
  if (qTokens.size === 0 || fTokens.length === 0) return 0;
  let overlap = 0;
  for (const t of qTokens) {
    if (fTokens.includes(t)) overlap++;
  }
  return overlap / Math.max(qTokens.size, 1);
}
