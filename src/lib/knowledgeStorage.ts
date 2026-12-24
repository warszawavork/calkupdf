/**
 * Phase 22 Private Knowledge Document Storage Abstraction.
 *
 * Supports:
 * - Native Cloudflare R2 binding (`R2BucketLike`) for production once declared in wrangler.jsonc.
 * - Deterministic `InMemoryPrivateStorageAdapter` for local unit tests and preview environments.
 *
 * Security invariants:
 * - Zero objects ever written to `public/` or exposed on public URLs.
 * - Strict key prefix check prevents cross-tenant object access or path traversal.
 */

export interface R2ObjectLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  size: number;
  httpMetadata?: { contentType?: string };
}

export interface R2BucketLike {
  put(
    key: string,
    value: Uint8Array | ArrayBuffer,
    options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> }
  ): Promise<unknown>;
  get(key: string): Promise<R2ObjectLike | null>;
  delete(key: string): Promise<void>;
}

export interface PrivateKnowledgeStorage {
  readonly kind: "cloudflare_r2" | "in_memory_test";
  putObject(params: {
    key: string;
    expectedPrefix: string;
    bytes: Uint8Array;
    contentType: string;
    customMetadata?: Record<string, string>;
  }): Promise<void>;
  getObject(params: {
    key: string;
    expectedPrefix: string;
  }): Promise<{ bytes: Uint8Array; contentType: string | null } | null>;
  deleteObject(params: {
    key: string;
    expectedPrefix: string;
  }): Promise<void>;
}

function assertScopedKey(key: string, expectedPrefix: string): void {
  if (!key.startsWith("knowledge/") || key.includes("..") || key.includes("\\")) {
    throw new Error("Niedozwolona sciezka obiektu w prywatnym storage.");
  }
  if (!expectedPrefix.startsWith("knowledge/") || !key.startsWith(expectedPrefix)) {
    throw new Error("CROSS_TENANT_STORAGE_DENIED");
  }
}

export class CloudflareR2StorageAdapter implements PrivateKnowledgeStorage {
  readonly kind = "cloudflare_r2" as const;

  constructor(private readonly bucket: R2BucketLike) {}

  async putObject(params: {
    key: string;
    expectedPrefix: string;
    bytes: Uint8Array;
    contentType: string;
    customMetadata?: Record<string, string>;
  }): Promise<void> {
    assertScopedKey(params.key, params.expectedPrefix);
    await this.bucket.put(params.key, params.bytes, {
      httpMetadata: { contentType: params.contentType },
      customMetadata: params.customMetadata,
    });
  }

  async getObject(params: {
    key: string;
    expectedPrefix: string;
  }): Promise<{ bytes: Uint8Array; contentType: string | null } | null> {
    assertScopedKey(params.key, params.expectedPrefix);
    const obj = await this.bucket.get(params.key);
    if (!obj) return null;
    const ab = await obj.arrayBuffer();
    return {
      bytes: new Uint8Array(ab),
      contentType: obj.httpMetadata?.contentType ?? null,
    };
  }

  async deleteObject(params: { key: string; expectedPrefix: string }): Promise<void> {
    assertScopedKey(params.key, params.expectedPrefix);
    await this.bucket.delete(params.key);
  }
}

export class InMemoryPrivateStorageAdapter implements PrivateKnowledgeStorage {
  readonly kind = "in_memory_test" as const;
  private readonly objects = new Map<string, { bytes: Uint8Array; contentType: string }>();

  async putObject(params: {
    key: string;
    expectedPrefix: string;
    bytes: Uint8Array;
    contentType: string;
  }): Promise<void> {
    assertScopedKey(params.key, params.expectedPrefix);
    const copy = new Uint8Array(params.bytes.byteLength);
    copy.set(params.bytes);
    this.objects.set(params.key, { bytes: copy, contentType: params.contentType });
  }

  async getObject(params: {
    key: string;
    expectedPrefix: string;
  }): Promise<{ bytes: Uint8Array; contentType: string | null } | null> {
    assertScopedKey(params.key, params.expectedPrefix);
    const entry = this.objects.get(params.key);
    if (!entry) return null;
    const copy = new Uint8Array(entry.bytes.byteLength);
    copy.set(entry.bytes);
    return { bytes: copy, contentType: entry.contentType };
  }

  async deleteObject(params: { key: string; expectedPrefix: string }): Promise<void> {
    assertScopedKey(params.key, params.expectedPrefix);
    this.objects.delete(params.key);
  }

  hasKey(key: string): boolean {
    return this.objects.has(key);
  }

  count(): number {
    return this.objects.size;
  }
}
