import test from "node:test";
import assert from "node:assert/strict";
import { BoundedTtlCache } from "./serverCache";

test("BoundedTtlCache stores, hits, expires, and evicts LRU cleanly", () => {
  const cache = new BoundedTtlCache<string>(10);
  const t0 = 1_000_000;

  cache.set("k1", "v1", 5_000, t0);
  assert.equal(cache.get("k1", t0 + 1_000), "v1");
  assert.equal(cache.get("k1", t0 + 5_001), undefined);

  // Fill beyond maxEntries=10 and verify bounded capacity
  for (let i = 0; i < 14; i++) {
    cache.set(`item-${i}`, `val-${i}`, 60_000, t0);
  }
  const st = cache.stats();
  assert.equal(st.size, 10);
  assert.equal(cache.get("item-0", t0 + 100), undefined);
  assert.equal(cache.get("item-13", t0 + 100), "val-13");
});

test("BoundedTtlCache getOrCompute avoids recomputing on cache hit", async () => {
  const cache = new BoundedTtlCache<number>(20);
  let calls = 0;
  const first = await cache.getOrCompute("nbp:EUR", 60_000, async () => {
    calls += 1;
    return 4.321;
  });
  const second = await cache.getOrCompute("nbp:EUR", 60_000, async () => {
    calls += 1;
    return 9.999;
  });
  assert.equal(first.hit, false);
  assert.equal(first.value, 4.321);
  assert.equal(second.hit, true);
  assert.equal(second.value, 4.321);
  assert.equal(calls, 1);
});
