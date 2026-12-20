/**
 * Bounded in-memory TTL cache for server-side API route handlers.
 * Prevents redundant upstream calls (NBP, MF VAT White List) while keeping memory strictly capped.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  createdAt: number;
}

export interface ServerCacheStats {
  size: number;
  maxEntries: number;
  hits: number;
  misses: number;
}

export class BoundedTtlCache<T = unknown> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  private hits = 0;
  private misses = 0;

  constructor(maxEntries = 500) {
    this.maxEntries = Math.max(10, maxEntries);
  }

  get(key: string, nowMs = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }
    if (nowMs >= entry.expiresAt) {
      this.store.delete(key);
      this.misses += 1;
      return undefined;
    }
    // Refresh recency (Map preserves insertion order)
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number, nowMs = Date.now()): void {
    if (ttlMs <= 0) return;
    if (this.store.has(key)) {
      this.store.delete(key);
    }
    // Sweep expired entries first when approaching capacity
    if (this.store.size >= this.maxEntries) {
      for (const [k, entry] of this.store.entries()) {
        if (nowMs >= entry.expiresAt) {
          this.store.delete(k);
        }
      }
    }
    // Evict oldest LRU entry if still at capacity
    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
    this.store.set(key, {
      value,
      createdAt: nowMs,
      expiresAt: nowMs + ttlMs,
    });
  }

  async getOrCompute(
    key: string,
    ttlMs: number,
    compute: () => Promise<T | null>
  ): Promise<{ value: T | null; hit: boolean }> {
    const cached = this.get(key);
    if (cached !== undefined) {
      return { value: cached, hit: true };
    }
    const fresh = await compute();
    if (fresh !== null) {
      this.set(key, fresh, ttlMs);
    }
    return { value: fresh, hit: false };
  }

  stats(): ServerCacheStats {
    return {
      size: this.store.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
    };
  }

  clear(): void {
    this.store.clear();
    this.hits = 0;
    this.misses = 0;
  }
}

export const nbpServerCache = new BoundedTtlCache<unknown>(300);
export const vatServerCache = new BoundedTtlCache<unknown>(400);
