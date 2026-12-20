import test from "node:test";
import assert from "node:assert/strict";
import { ClientRequestCache } from "./clientApiCache";

test("ClientRequestCache deduplicates concurrent in-flight requests and caches TTL hits", async () => {
  const cache = new ClientRequestCache(10);
  let calls = 0;

  const loader = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 15));
    return { rate: 4.321 };
  };

  const [a, b] = await Promise.all([
    cache.fetchDeduplicated("nbp:eur", 60_000, loader),
    cache.fetchDeduplicated("nbp:eur", 60_000, loader),
  ]);

  assert.equal(calls, 1);
  assert.equal(a.rate, 4.321);
  assert.equal(b.rate, 4.321);

  const c = await cache.fetchDeduplicated("nbp:eur", 60_000, loader);
  assert.equal(calls, 1);
  assert.equal(c.rate, 4.321);
});

test("ClientRequestCache evicts oldest entry beyond maxEntries", () => {
  const cache = new ClientRequestCache(8);
  for (let i = 0; i < 10; i++) {
    cache.set(`k${i}`, i, 60_000, 1000);
  }
  assert.equal(cache.size(), 8);
  assert.equal(cache.get("k0", 1000), undefined);
  assert.equal(cache.get("k9", 1000), 9);
});
