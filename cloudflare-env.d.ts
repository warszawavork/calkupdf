/**
 * Scoped ambient TypeScript declarations for Cloudflare Workers Durable Objects (P0-05).
 *
 * Intentionally avoids `/// <reference types="@cloudflare/workers-types" />` at global scope
 * so DOM/Next.js `Response.prototype.json(): Promise<any>` is never broken across the app.
 * Note: Kept as a script declaration file (no top-level import/export) so
 * `declare module "cloudflare:workers"` is resolved across the entire project.
 */

interface CfSqlStorageCursor {
  toArray(): unknown[];
}

interface CfSqlStorage {
  exec(query: string, ...bindings: unknown[]): CfSqlStorageCursor;
}

interface CfDurableObjectStorage {
  readonly sql: CfSqlStorage;
  transactionSync<T>(fn: () => T): T;
  getAlarm(): Promise<number | null>;
  setAlarm(scheduledTime: number | Date): Promise<void>;
}

interface CfDurableObjectState {
  readonly storage: CfDurableObjectStorage;
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
}

declare module "cloudflare:workers" {
  export abstract class DurableObject<Env = Record<string, unknown>> {
    protected readonly ctx: CfDurableObjectState;
    protected readonly env: Env;
    constructor(ctx: CfDurableObjectState, env: Env);
    fetch?(request: Request): Response | Promise<Response>;
    alarm?(): void | Promise<void>;
  }
}

interface CfDurableObjectStubGeneric {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
  [method: string]: unknown;
}

interface CfDurableObjectNamespaceGeneric {
  idFromName(name: string): unknown;
  get(id: unknown): CfDurableObjectStubGeneric;
}

interface CloudflareEnv {
  TELEGRAM_IDEMPOTENCY?: CfDurableObjectNamespaceGeneric;
}
