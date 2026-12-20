/**
 * Lightweight client-side TTL memory cache with in-flight Promise deduplication.
 * Prevents duplicate network requests when multiple widgets request the same NBP/VAT URL.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class ClientRequestCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();
  private readonly maxEntries: number;

  constructor(maxEntries = 100) {
    this.maxEntries = Math.max(8, maxEntries);
  }

  get<T>(key: string, now = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number, now = Date.now()): void {
    if (this.store.has(key)) this.store.delete(key);
    this.store.set(key, { value, expiresAt: now + Math.max(1000, ttlMs) });
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest === undefined) break;
      this.store.delete(oldest);
    }
  }

  async fetchDeduplicated<T>(
    key: string,
    ttlMs: number,
    loader: () => Promise<T>,
    now = Date.now()
  ): Promise<T> {
    const cached = this.get<T>(key, now);
    if (cached !== undefined) return cached;

    const existing = this.inflight.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    const promise = loader()
      .then((val) => {
        this.set(key, val, ttlMs);
        return val;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }

  size(): number {
    return this.store.size;
  }
}

export const clientApiCache = new ClientRequestCache(80);
