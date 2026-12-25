import test from "node:test";
import assert from "node:assert/strict";
import { fetchWithTimeout } from "./cloudflareFetch";

test("fetchWithTimeout sets redirect: follow and passes an AbortSignal", async () => {
  let seenRedirect: RequestRedirect | undefined;
  let seenSignal: AbortSignal | null | undefined;
  let seenUrl = "";

  const res = await fetchWithTimeout(
    "https://api.nbp.pl/api/exchangerates/rates/a/eur/?format=json",
    {
      method: "GET",
      headers: { Accept: "application/json" },
      timeoutMs: 5000,
    },
    async (input, init) => {
      seenUrl = typeof input === "string" ? input : input.toString();
      seenRedirect = init?.redirect;
      seenSignal = init?.signal;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
  );

  assert.equal(res.status, 200);
  assert.equal(seenUrl, "https://api.nbp.pl/api/exchangerates/rates/a/eur/?format=json");
  assert.equal(seenRedirect, "follow");
  assert.ok(seenSignal instanceof AbortSignal);
  assert.equal(seenSignal.aborted, false);
});

test("fetchWithTimeout aborts stalled upstream fetches after timeoutMs", async () => {
  await assert.rejects(
    async () => {
      await fetchWithTimeout(
        "https://api.nbp.pl/slow",
        { method: "GET", timeoutMs: 250 },
        (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("Aborted", "AbortError"));
            });
          })
      );
    },
    (err: unknown) => err instanceof Error && err.name === "AbortError"
  );
});
