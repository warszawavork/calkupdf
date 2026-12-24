/**
 * Cloudflare Runtime adapter resolving the `TELEGRAM_IDEMPOTENCY` Durable Object binding
 * via the official `@opennextjs/cloudflare` `getCloudflareContext({ async: true })` API.
 *
 * Returns `null` when running outside Cloudflare Workers or when the binding is absent -
 * callers MUST fail closed (HTTP 503) for outbound email replies rather than falling back
 * to in-memory Maps.
 */

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { TELEGRAM_IDEMPOTENCY_DO_NAME } from "./telegramIdempotency";
import type { DurableTelegramIdempotencyStore } from "./telegramIdempotencyCore";

interface DurableObjectStubLike {
  claimUpdate: DurableTelegramIdempotencyStore["claimUpdate"];
  recordResendAccepted: DurableTelegramIdempotencyStore["recordResendAccepted"];
  recordResendOutcome: DurableTelegramIdempotencyStore["recordResendOutcome"];
  getDiagnostics: DurableTelegramIdempotencyStore["getDiagnostics"];
}

interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStubLike;
}

export async function resolveTelegramIdempotencyStore(): Promise<DurableTelegramIdempotencyStore | null> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx?.env as unknown as Record<string, unknown> | undefined;
    const ns = env?.TELEGRAM_IDEMPOTENCY as DurableObjectNamespaceLike | undefined;
    if (!ns || typeof ns.idFromName !== "function" || typeof ns.get !== "function") {
      return null;
    }
    const id = ns.idFromName(TELEGRAM_IDEMPOTENCY_DO_NAME);
    const stub = ns.get(id);
    if (
      !stub ||
      typeof stub.claimUpdate !== "function" ||
      typeof stub.recordResendAccepted !== "function" ||
      typeof stub.recordResendOutcome !== "function"
    ) {
      return null;
    }
    return {
      claimUpdate: (input) => stub.claimUpdate(input),
      recordResendAccepted: (input) => stub.recordResendAccepted(input),
      recordResendOutcome: (input) => stub.recordResendOutcome(input),
      getDiagnostics: () => stub.getDiagnostics(),
    };
  } catch {
    return null;
  }
}
