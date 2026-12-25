/**
 * Phase 23 Optional Owner Notifications Dispatcher.
 *
 * Reuses existing CalcuPDF Studio email (Resend) & Telegram validation patterns from
 * `src/app/api/contact/route.ts` and `src/lib/aiProviderGuard.ts`.
 *
 * Security invariants:
 * - Strictly fail-closed: disabled when `AI_NOTIFICATIONS_ENABLED=false`, kill switch active,
 *   channel toggled off by owner, or required server secrets/recipient missing.
 * - Zero fabricated recipient email addresses and zero modification of `CONTACT_FROM_EMAIL`.
 * - Never sends full customer conversations; sends minimal summary + link to `/asystenci-ai/sprawy`.
 * - Idempotency key deduplicates duplicate sends across retries.
 * - Bounded retry loop (max 3 attempts) transitioning to `dead_letter` on exhaustion.
 * - All outbound fetches use fixed HTTPS endpoints and explicit AbortController timeouts.
 */

import type { AgentCaseStore } from "./agentCaseStore";
import { fetchWithTimeout } from "./cloudflareFetch";
import type {
  AgentAdminPolicy,
  AgentFeatureFlags,
  NotificationChannelConfig,
  NotificationDeliveryRecord,
} from "./agentTypes";
import { isValidTelegramBotToken, isValidTelegramChatId } from "./aiProviderGuard";
import { isValidEmail, sanitizeSingleLine } from "./apiSecurity";

function randomDeliveryId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `ntf_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}`;
}

export interface NotificationEnvStatus {
  resendReady: boolean;
  telegramReady: boolean;
}

export function inspectNotificationEnvStatus(
  env: Record<string, string | undefined> = process.env
): NotificationEnvStatus {
  const resendKey = env.RESEND_API_KEY?.trim() || "";
  const fromEmail = env.CONTACT_FROM_EMAIL?.trim() || "";
  const resendReady = Boolean(resendKey.length >= 10 && fromEmail && isValidEmail(fromEmail));

  const tgToken = env.TELEGRAM_BOT_TOKEN?.trim() || "";
  const tgReady = Boolean(tgToken && isValidTelegramBotToken(tgToken));

  return { resendReady, telegramReady: tgReady };
}

export interface DispatchNotificationParams {
  store: AgentCaseStore;
  tenantScope: string;
  assistantId: string;
  ownerUid: string;
  flags: AgentFeatureFlags;
  adminPolicy: AgentAdminPolicy;
  config: NotificationChannelConfig;
  eventType: "lead_created" | "handoff_created";
  targetRefId: string;
  summaryTitle: string;
  idempotencyBaseKey: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  maxAttempts?: number;
  nowMs?: number;
}

export interface DispatchNotificationResult {
  deliveries: NotificationDeliveryRecord[];
  internalInboxRecorded: true;
}

export async function dispatchCaseNotifications(
  params: DispatchNotificationParams
): Promise<DispatchNotificationResult> {
  const env = params.env ?? process.env;
  const fetchFn = params.fetchImpl ?? fetch;
  const maxAttempts = Math.max(1, Math.min(3, params.maxAttempts ?? 3));
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const safeTitle = sanitizeSingleLine(params.summaryTitle, 140);
  const deliveries: NotificationDeliveryRecord[] = [];

  // Always record internal inbox notification (zero external network side effect)
  const inboxIdem = `${params.idempotencyBaseKey}:internal_inbox`;
  const existingInbox = params.store.findDeliveryByIdempotencyKey(
    params.tenantScope,
    params.assistantId,
    inboxIdem
  );
  if (existingInbox) {
    deliveries.push(existingInbox);
  } else {
    deliveries.push(
      params.store.saveDelivery({
        deliveryId: randomDeliveryId(),
        idempotencyKey: inboxIdem,
        assistantId: params.assistantId,
        tenantScope: params.tenantScope,
        channel: "internal_inbox",
        eventType: params.eventType,
        targetRefId: params.targetRefId,
        status: "sent",
        attempts: 1,
        maxAttempts: 1,
        lastError: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      })
    );
  }

  const externalAllowed =
    params.flags.AI_NOTIFICATIONS_ENABLED && !params.adminPolicy.notificationsKillSwitch;

  const eventLabel =
    params.eventType === "lead_created" ? "Nowe zapytanie (Lead)" : "Nowa sprawa handoff";
  const shortText = `${eventLabel}: ${safeTitle}\nRef: ${params.targetRefId}\nPanel: /asystenci-ai/sprawy`;

  // Optional Email via existing Resend integration
  if (params.config.emailEnabled) {
    const emailIdem = `${params.idempotencyBaseKey}:email_resend`;
    const existing = params.store.findDeliveryByIdempotencyKey(
      params.tenantScope,
      params.assistantId,
      emailIdem
    );
    if (existing) {
      deliveries.push(existing);
    } else {
      const resendKey = env.RESEND_API_KEY?.trim() || "";
      const fromEmail = env.CONTACT_FROM_EMAIL?.trim() || "";
      const recipient = params.config.emailRecipient?.trim() || "";

      if (!externalAllowed) {
        deliveries.push(
          params.store.saveDelivery({
            deliveryId: randomDeliveryId(),
            idempotencyKey: emailIdem,
            assistantId: params.assistantId,
            tenantScope: params.tenantScope,
            channel: "email_resend",
            eventType: params.eventType,
            targetRefId: params.targetRefId,
            status: "skipped_unconfigured",
            attempts: 0,
            maxAttempts,
            lastError: "NOTIFICATIONS_GLOBALLY_DISABLED",
            createdAt: nowIso,
            updatedAt: nowIso,
          })
        );
      } else if (
        !resendKey ||
        !fromEmail ||
        !isValidEmail(fromEmail) ||
        !recipient ||
        !isValidEmail(recipient)
      ) {
        deliveries.push(
          params.store.saveDelivery({
            deliveryId: randomDeliveryId(),
            idempotencyKey: emailIdem,
            assistantId: params.assistantId,
            tenantScope: params.tenantScope,
            channel: "email_resend",
            eventType: params.eventType,
            targetRefId: params.targetRefId,
            status: "skipped_unconfigured",
            attempts: 0,
            maxAttempts,
            lastError: "EMAIL_CHANNEL_UNCONFIGURED",
            createdAt: nowIso,
            updatedAt: nowIso,
          })
        );
      } else if (params.config.requireOwnerApprovalBeforeSend) {
        deliveries.push(
          params.store.saveDelivery({
            deliveryId: randomDeliveryId(),
            idempotencyKey: emailIdem,
            assistantId: params.assistantId,
            tenantScope: params.tenantScope,
            channel: "email_resend",
            eventType: params.eventType,
            targetRefId: params.targetRefId,
            status: "pending_approval",
            attempts: 0,
            maxAttempts,
            lastError: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
        );
      } else if (!params.store.consumeNotificationHourlySlot(params.assistantId, nowMs)) {
        deliveries.push(
          params.store.saveDelivery({
            deliveryId: randomDeliveryId(),
            idempotencyKey: emailIdem,
            assistantId: params.assistantId,
            tenantScope: params.tenantScope,
            channel: "email_resend",
            eventType: params.eventType,
            targetRefId: params.targetRefId,
            status: "failed",
            attempts: 0,
            maxAttempts,
            lastError: "HOURLY_NOTIFICATION_LIMIT_EXCEEDED",
            createdAt: nowIso,
            updatedAt: nowIso,
          })
        );
      } else {
        const res = await sendWithBoundedRetry(maxAttempts, async () => {
          const resp = await fetchWithTimeout(
            "https://api.resend.com/emails",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${resendKey}`,
                "Content-Type": "application/json",
                "Idempotency-Key": emailIdem.slice(0, 120),
              },
              body: JSON.stringify({
                from: fromEmail,
                to: [recipient],
                subject: `[CalcuPDF AI] ${eventLabel}`,
                text: shortText,
              }),
              timeoutMs: 8000,
            },
            fetchFn
          );
          if (!resp.ok) {
            throw new Error(`RESEND_HTTP_${resp.status}`);
          }
        });
        const rec = params.store.saveDelivery({
          deliveryId: randomDeliveryId(),
          idempotencyKey: emailIdem,
          assistantId: params.assistantId,
          tenantScope: params.tenantScope,
          channel: "email_resend",
          eventType: params.eventType,
          targetRefId: params.targetRefId,
          status: res.ok ? "sent" : "dead_letter",
          attempts: res.attempts,
          maxAttempts,
          lastError: res.ok ? null : res.errorCode,
          createdAt: nowIso,
          updatedAt: new Date().toISOString(),
        });
        deliveries.push(rec);
        params.store.saveNotificationConfig(params.tenantScope, {
          ...params.config,
          lastDeliveryAt: res.ok ? rec.updatedAt : params.config.lastDeliveryAt,
          lastError: res.ok ? null : res.errorCode,
        });
      }
    }
  }

  // Optional Telegram via existing bot integration
  if (params.config.telegramEnabled) {
    const tgIdem = `${params.idempotencyBaseKey}:telegram`;
    const existing = params.store.findDeliveryByIdempotencyKey(
      params.tenantScope,
      params.assistantId,
      tgIdem
    );
    if (existing) {
      deliveries.push(existing);
    } else {
      const tgToken = env.TELEGRAM_BOT_TOKEN?.trim() || "";
      const chatId = params.config.telegramChatId?.trim() || "";

      if (!externalAllowed) {
        deliveries.push(
          params.store.saveDelivery({
            deliveryId: randomDeliveryId(),
            idempotencyKey: tgIdem,
            assistantId: params.assistantId,
            tenantScope: params.tenantScope,
            channel: "telegram",
            eventType: params.eventType,
            targetRefId: params.targetRefId,
            status: "skipped_unconfigured",
            attempts: 0,
            maxAttempts,
            lastError: "NOTIFICATIONS_GLOBALLY_DISABLED",
            createdAt: nowIso,
            updatedAt: nowIso,
          })
        );
      } else if (
        !tgToken ||
        !chatId ||
        !isValidTelegramBotToken(tgToken) ||
        !isValidTelegramChatId(chatId)
      ) {
        deliveries.push(
          params.store.saveDelivery({
            deliveryId: randomDeliveryId(),
            idempotencyKey: tgIdem,
            assistantId: params.assistantId,
            tenantScope: params.tenantScope,
            channel: "telegram",
            eventType: params.eventType,
            targetRefId: params.targetRefId,
            status: "skipped_unconfigured",
            attempts: 0,
            maxAttempts,
            lastError: "TELEGRAM_CHANNEL_UNCONFIGURED",
            createdAt: nowIso,
            updatedAt: nowIso,
          })
        );
      } else if (params.config.requireOwnerApprovalBeforeSend) {
        deliveries.push(
          params.store.saveDelivery({
            deliveryId: randomDeliveryId(),
            idempotencyKey: tgIdem,
            assistantId: params.assistantId,
            tenantScope: params.tenantScope,
            channel: "telegram",
            eventType: params.eventType,
            targetRefId: params.targetRefId,
            status: "pending_approval",
            attempts: 0,
            maxAttempts,
            lastError: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
        );
      } else if (!params.store.consumeNotificationHourlySlot(params.assistantId, nowMs)) {
        deliveries.push(
          params.store.saveDelivery({
            deliveryId: randomDeliveryId(),
            idempotencyKey: tgIdem,
            assistantId: params.assistantId,
            tenantScope: params.tenantScope,
            channel: "telegram",
            eventType: params.eventType,
            targetRefId: params.targetRefId,
            status: "failed",
            attempts: 0,
            maxAttempts,
            lastError: "HOURLY_NOTIFICATION_LIMIT_EXCEEDED",
            createdAt: nowIso,
            updatedAt: nowIso,
          })
        );
      } else {
        const res = await sendWithBoundedRetry(maxAttempts, async () => {
          const resp = await fetchWithTimeout(
            `https://api.telegram.org/bot${tgToken}/sendMessage`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chat_id: chatId,
                text: shortText.slice(0, 1000),
                disable_web_page_preview: true,
              }),
              timeoutMs: 8000,
            },
            fetchFn
          );
          if (!resp.ok) {
            throw new Error(`TELEGRAM_HTTP_${resp.status}`);
          }
        });
        const rec = params.store.saveDelivery({
          deliveryId: randomDeliveryId(),
          idempotencyKey: tgIdem,
          assistantId: params.assistantId,
          tenantScope: params.tenantScope,
          channel: "telegram",
          eventType: params.eventType,
          targetRefId: params.targetRefId,
          status: res.ok ? "sent" : "dead_letter",
          attempts: res.attempts,
          maxAttempts,
          lastError: res.ok ? null : res.errorCode,
          createdAt: nowIso,
          updatedAt: new Date().toISOString(),
        });
        deliveries.push(rec);
        params.store.saveNotificationConfig(params.tenantScope, {
          ...params.config,
          lastDeliveryAt: res.ok ? rec.updatedAt : params.config.lastDeliveryAt,
          lastError: res.ok ? null : res.errorCode,
        });
      }
    }
  }

  return { deliveries, internalInboxRecorded: true };
}

async function sendWithBoundedRetry(
  maxAttempts: number,
  fn: () => Promise<void>
): Promise<{ ok: true; attempts: number } | { ok: false; attempts: number; errorCode: string }> {
  let lastError = "DELIVERY_FAILED";
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await fn();
      return { ok: true, attempts: attempt };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "DELIVERY_FAILED";
      lastError = sanitizeSingleLine(msg, 64) || "DELIVERY_FAILED";
    }
  }
  return { ok: false, attempts: maxAttempts, errorCode: lastError };
}
